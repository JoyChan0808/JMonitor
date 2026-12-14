// 把原始事件汇总成界面需要的快照
const { makePricer } = require('./pricing');

const H = 3600000;
const D = 24 * H;
const TZ_OFF = new Date().getTimezoneOffset() * 60000;
const dayKey = (t) => new Date(t - TZ_OFF).toISOString().slice(0, 10);
const PROVIDERS = {
  claude: { name: 'Claude', sub: 'Claude Code' },
  codex: { name: 'Codex', sub: 'OpenAI' },
  antigravity: { name: 'Gemini', sub: 'Antigravity · Gemini' },
};
const RUNNING_MS = 3 * 60000;

function defaultCacheTtl(provider, model) {
  const m = String(model || '').toLowerCase();
  if (provider === 'codex') {
    // OpenAI 官方 Responses API：GPT-5.6 / GPT-6.x 默认保底 30 分钟；旧模型内存缓存约 5-10 分钟
    if (/gpt-6|gpt-5\.[6-9]|codex-auto/.test(m)) return { tier: '30m', ttlMs: 30 * 60000, note: 'OpenAI 官方保底 30 分钟（命中续期，超时后集群尽力保留）' };
    return { tier: '10m', ttlMs: 10 * 60000, note: 'OpenAI 内存缓存约 5–10 分钟（命中续期）' };
  }
  if (provider === 'antigravity') {
    // Google Gemini 4 隐式缓存：官方保底 5 分钟，超时后集群按负载尽力保留
    return { tier: '5m', ttlMs: 5 * 60000, note: 'Gemini 4 隐式缓存官方保底 5 分钟（超时后集群尽力保留）' };
  }
  return { tier: '5m', ttlMs: 5 * 60000, note: 'Claude 5 分钟缓存 (ephemeral_5m)' };
}

function contextLimit(provider, model, extras) {
  const m = String(model || '').toLowerCase();
  if (provider === 'claude') {
    const ms = extras?.claudeModelSettings || {};
    for (const [k, v] of Object.entries(ms)) {
      if (v?.autoCompactWindow && m.includes(k.toLowerCase())) return v.autoCompactWindow;
    }
    if (/opus-5|sonnet-5/.test(m)) return 1000000;
    return 200000;
  }
  if (provider === 'codex') {
    if (/gpt-6/.test(m)) return 475000;
    return 272000;
  }
  // Gemini / Antigravity
  return 1000000;
}

function prettyModel(m) {
  m = String(m || '');
  const c = m.match(/^claude-([a-z]+)-(\d+)(?:-(\d+))?/);
  if (c) return c[1][0].toUpperCase() + c[1].slice(1) + ' ' + c[2] + (c[3] && c[3].length <= 2 ? '.' + c[3] : '');
  return m.replace(/^models\//, '');
}

function blank() {
  return { tok: 0, i: 0, o: 0, cr: 0, cw: 0, cost: 0, qcost: 0, save: 0, n: 0 };
}
function add(acc, e) {
  acc.tok += e.i + e.o + e.cr + e.cw;
  acc.i += e.i;
  acc.o += e.o;
  acc.cr += e.cr;
  acc.cw += e.cw;
  acc.cost += e.cost;
  acc.qcost += e.qcost != null ? e.qcost : e.cost;
  acc.save += e.save;
  acc.n++;
  return acc;
}
function hitRate(a) {
  const denom = a.i + a.cr + a.cw;
  return denom ? a.cr / denom : 0;
}

// 估算窗口：没有锚点时按“首次使用开始计时，持续 dur”分块（与官方 5 小时窗口逻辑一致）
function estimateWindow(evs, dur, now, anchor) {
  if (anchor) {
    const a = Date.parse(anchor);
    if (!isNaN(a)) {
      const k = Math.floor((now - a) / dur);
      const start = a + k * dur;
      return { start, end: start + dur, active: true };
    }
  }
  let cur = null;
  for (const e of evs) {
    if (!cur || e.t >= cur.end) {
      const start = Math.floor(e.t / 60000) * 60000;
      cur = { start, end: start + dur };
    }
  }
  if (cur && now < cur.end) return { ...cur, active: true };
  return { start: now, end: null, active: false };
}

function sumRange(evs, from, to) {
  const acc = blank();
  for (const e of evs) if (e.t >= from && e.t <= to) add(acc, e);
  return acc;
}

function buildSnapshot(raw, cfg, quota = {}) {
  const now = Date.now();
  const pricer = makePricer(cfg.pricing);
  const todayKey = dayKey(now);
  const dayStart = Date.parse(todayKey + 'T00:00:00') ;
  const { sessions: sessMeta, extras } = raw;

  const events = raw.events.filter((e) => e.t && !isNaN(e.t) && e.t <= now + 60000);
  events.sort((a, b) => a.t - b.t);
  for (const e of events) {
    e.cost = pricer.cost(e);
    e.qcost = pricer.quotaCost ? pricer.quotaCost(e) : e.cost;
    e.save = pricer.cacheSaving(e);
  }

  const byProv = { claude: [], codex: [], antigravity: [] };
  for (const e of events) (byProv[e.p] = byProv[e.p] || []).push(e);

  /* ---------- 会话 ---------- */
  const sess = {};
  for (const e of events) {
    let s = sess[e.s];
    if (!s) {
      const m = sessMeta[e.s] || {};
      s = sess[e.s] = {
        key: e.s,
        provider: e.p,
        title: m.title || '(无标题)',
        project: m.project || '',
        background: !!m.background,
        kind: m.kind || '',
        firstTs: e.t,
        lastTs: e.t,
        model: e.m,
        total: blank(),
        today: blank(),
      };
    }
    s.lastTs = e.t;
    s.model = e.m;
    const ctxUsed = e.ctx > 0 ? e.ctx : e.i + e.cr + (e.cw || 0);
    if (ctxUsed > 0) {
      s.ctxUsed = ctxUsed;
      s.ctxMax = e.ctxMax || contextLimit(e.p, e.m, extras);
    }
    // 跟踪每个会话的 Prompt 缓存过期时间
    if (e.p === 'claude') {
      if (e.cw1 > 0) {
        s.cacheTier = '1h';
        s.cacheTtlMs = 3600000;
        s.cacheNote = 'Claude 1 小时缓存 (ephemeral_1h，命中续期)';
      } else if (e.cw > 0) {
        s.cacheTier = '5m';
        s.cacheTtlMs = 300000;
        s.cacheNote = 'Claude 5 分钟缓存 (ephemeral_5m，命中续期)';
      } else if (!s.cacheTtlMs && e.cr > 0) {
        s.cacheTier = '5m';
        s.cacheTtlMs = 300000;
        s.cacheNote = 'Claude 5 分钟缓存 (ephemeral_5m，命中续期)';
      }
      if (e.cw1 > 0 || e.cw > 0 || e.cr > 0) s.cacheExp = e.t + (s.cacheTtlMs || 300000);
    } else if (e.cr > 0 || e.cw > 0 || e.i > 0) {
      const def = defaultCacheTtl(e.p, e.m);
      s.cacheTier = def.tier;
      s.cacheTtlMs = def.ttlMs;
      s.cacheNote = def.note;
      s.cacheExp = e.t + def.ttlMs;
    }
    add(s.total, e);
    if (e.t >= dayStart) add(s.today, e);
  }
  // 合并 Codex 桌面版 sqlite/codex.db 中的交互对话会话（含云端/ChatGPT 对话）
  for (const c of extras.codexCatalog || []) {
    if (!c.sid || !c.lastTs) continue;
    const key = 'codex:' + c.sid;
    const existing = sess[key];
    if (existing) {
      if (c.title && (existing.title === '(无标题)' || !existing.title)) existing.title = c.title;
      if (c.running) existing.forceRunning = true;
      continue;
    }
    sess[key] = {
      key,
      provider: 'codex',
      title: c.title || '(无标题)',
      project: c.project || '',
      background: false,
      kind: c.sourceKind === 'chatgpt' ? '云端对话' : '桌面对话',
      firstTs: c.firstTs || c.lastTs,
      lastTs: c.lastTs,
      model: c.sourceKind === 'chatgpt' ? 'Codex 对话' : 'Codex',
      forceRunning: !!c.running,
      total: blank(),
      today: blank(),
    };
  }
  const sessList = Object.values(sess).map((s) => ({
    ...s,
    modelLabel: prettyModel(s.model),
    running: (!!s.forceRunning && now - s.lastTs < 30 * 60000) || now - s.lastTs < RUNNING_MS,
  }));
  sessList.sort((a, b) => b.lastTs - a.lastTs);

  /* ---------- 每家 ---------- */
  const providers = {};
  for (const id of Object.keys(PROVIDERS)) {
    const evs = byProv[id] || [];
    const today = blank();
    const week = blank();
    const hourly = new Array(24).fill(0);
    const hourlyCost = new Array(24).fill(0);
    const models = {};
    const weekStart = now - 7 * D;
    for (const e of evs) {
      if (e.t >= dayStart) {
        add(today, e);
        const mm = (models[e.m] = models[e.m] || { model: e.m, label: prettyModel(e.m), ...blank() });
        add(mm, e);
      }
      if (e.t >= weekStart) add(week, e);
      const h = Math.floor((now - e.t) / H);
      if (h >= 0 && h < 24) {
        hourly[23 - h] += e.i + e.o + e.cr + e.cw;
        hourlyCost[23 - h] += e.cost;
      }
    }
    const lim = cfg.limits?.[id] || {};
    let five, wk, plan;
    const q = quota[id];
    const DUR = { fiveHour: 5 * H, week: 7 * D };
    const official = (w, key) => {
      if (!w) return null;
      const expired = w.resetAt && w.resetAt < now;
      const start = w.resetAt ? w.resetAt - DUR[key] : now - DUR[key];
      const used = expired ? blank() : sumRange(evs, start, now);
      return {
        pct: expired ? 0 : w.pct || 0,
        resetAt: expired ? null : w.resetAt,
        start,
        tokens: used.tok,
        cost: used.cost,
        official: true,
        source: q?.source,
        updatedAt: q?.t,
      };
    };
    if (q) {
      five = official(q.fiveHour, 'fiveHour');
      wk = official(q.week, 'week');
      plan = q.plan;
    } else if (id === 'codex' && extras.codexRate) {
      // 退路：Codex 日志里最后一次上报的官方额度
      const r = extras.codexRate;
      plan = r.plan;
      const conv = (w) => w && { pct: w.used_percent, resetAt: w.resets_at ? w.resets_at * 1000 : null };
      const qq = { source: 'Codex 日志', t: r.t };
      const o2 = (w, k) => {
        const v = official(conv(w), k);
        return v && { ...v, source: qq.source, updatedAt: qq.t };
      };
      five = o2(r.primary, 'fiveHour');
      wk = o2(r.secondary, 'week');
    }
    if (cfg.plans?.[id]) plan = cfg.plans[id];
    // 重置卡：标记之后才重新计算估算窗口
    const resetMark = Date.parse(cfg.resetMarks?.[id] || '') || null;
    const estEvs = resetMark ? evs.filter((e) => e.t >= resetMark) : evs;
    const ch = id === 'claude' ? quota.claudeHistory : null;
    if (!five) {
      const w = estimateWindow(estEvs, 5 * H, now, null);
      let anchored = false;
      if (ch && ch.fh != null && (!resetMark || resetMark <= ch.t)) {
        let winStart = null;
        if (ch.winStartFh === 0) {
          const firstEv = estEvs.find((e) => e.t >= ch.winStartT - 60000);
          if (firstEv) {
            winStart = firstEv.t - ch.winStartT <= 5 * 60000
              ? Math.floor(ch.winStartT / 60000) * 60000
              : Math.floor(firstEv.t / 60000) * 60000;
          }
        } else {
          winStart = w.active && w.start <= ch.t && ch.t < w.end ? w.start : Math.floor(ch.winStartT / 60000) * 60000;
        }
        if (winStart && now < winStart + 5 * H && ch.t >= winStart - 60000) {
          const used = sumRange(estEvs, winStart, now);
          const delta = sumRange(estEvs, ch.t + 1, now);
          const pct = Math.min(100, ch.fh + (lim.fiveHourUSD ? (delta.qcost / lim.fiveHourUSD) * 100 : 0));
          five = {
            pct,
            resetAt: winStart + 5 * H,
            start: winStart,
            tokens: used.tok,
            cost: used.cost,
            qcost: used.qcost,
            anchor: { t: ch.t, pct: ch.fh, deltaQCost: delta.qcost },
            anchorAt: ch.t,
            source: ch.source,
            official: false,
            limitUSD: lim.fiveHourUSD,
          };
          anchored = true;
        }
      }
      if (!anchored) {
        const used = w.active ? sumRange(estEvs, w.start, now) : blank();
        five = {
          pct: lim.fiveHourUSD ? (used.qcost / lim.fiveHourUSD) * 100 : 0,
          resetAt: w.active ? w.end : null,
          start: w.start,
          tokens: used.tok,
          cost: used.cost,
          qcost: used.qcost,
          official: false,
          limitUSD: lim.fiveHourUSD,
        };
      }
    }
    if (!wk) {
      const w = estimateWindow(estEvs, 7 * D, now, cfg.weeklyAnchor?.[id]);
      const used = w.active ? sumRange(estEvs, w.start, now) : blank();
      if (ch && ch.sd != null && w.active && ch.t >= w.start && ch.t <= now) {
        const delta = sumRange(estEvs, ch.t + 1, now);
        const pct = Math.min(100, ch.sd + (lim.weeklyUSD ? (delta.qcost / lim.weeklyUSD) * 100 : 0));
        wk = {
          pct,
          resetAt: w.end,
          start: w.start,
          tokens: used.tok,
          cost: used.cost,
          qcost: used.qcost,
          anchor: { t: ch.t, pct: ch.sd, deltaQCost: delta.qcost },
          anchorAt: ch.t,
          source: ch.source,
          official: false,
          limitUSD: lim.weeklyUSD,
        };
      } else {
        wk = {
          pct: lim.weeklyUSD ? (used.qcost / lim.weeklyUSD) * 100 : 0,
          resetAt: w.active ? w.end : null,
          start: w.start,
          tokens: used.tok,
          cost: used.cost,
          qcost: used.qcost,
          official: false,
          limitUSD: lim.weeklyUSD,
        };
      }
    }
    const provSess = sessList.filter((s) => s.provider === id);
    // 取各家最近活跃的非后台本地会话的缓存倒计时（优先未过期的）
    const cachePool = provSess.filter((s) => s.cacheExp > 0 && !s.background);
    const cacheFallback = cachePool.length ? cachePool : provSess.filter((s) => s.cacheExp > 0);
    const cacheSrc = cacheFallback.find((s) => s.cacheExp > now) || cacheFallback[0] || null;
    const cacheTtl = cacheSrc
      ? {
          tier: cacheSrc.cacheTier,
          ttlMs: cacheSrc.cacheTtlMs,
          note: cacheSrc.cacheNote,
          lastAt: cacheSrc.lastTs,
          expiresAt: cacheSrc.cacheExp,
          title: cacheSrc.title,
        }
      : null;
    // 当前活跃会话的上下文占用（优先取最近有本地 token 记录的非后台会话）
    const ctxPool = provSess.filter((s) => s.ctxUsed > 0 && !s.background);
    const ctxSrc = ctxPool[0] || provSess.find((s) => s.ctxUsed > 0) || null;
    const context = ctxSrc
      ? {
          used: ctxSrc.ctxUsed,
          limit: ctxSrc.ctxMax || contextLimit(id, ctxSrc.model, extras),
          pct: Math.min(100, (ctxSrc.ctxUsed / (ctxSrc.ctxMax || contextLimit(id, ctxSrc.model, extras))) * 100),
          model: ctxSrc.modelLabel,
          title: ctxSrc.title,
          lastTs: ctxSrc.lastTs,
        }
      : null;
    providers[id] = {
      id,
      ...PROVIDERS[id],
      plan,
      resetCredits: q?.resetCredits || 0,
      resetMark: !five.official && resetMark ? resetMark : null,
      fiveHour: five,
      week: wk,
      cacheTtl,
      context,
      today: { ...today, hit: hitRate(today) },
      week7: { ...week, hit: hitRate(week) },
      models: Object.values(models).sort((a, b) => b.tok - a.tok),
      hourly,
      hourlyCost,
      lastTs: evs.length ? evs[evs.length - 1].t : null,
      running: provSess.filter((s) => s.running).length,
      sessionsToday: provSess.filter((s) => s.lastTs >= dayStart).length,
      hasData: evs.length > 0,
    };
  }

  /* ---------- 今日总计 + 24h ---------- */
  const total = blank();
  for (const e of events) if (e.t >= dayStart) add(total, e);
  const spark = new Array(48).fill(0); // 最近 24h，每 30 分钟
  for (let k = events.length - 1; k >= 0; k--) {
    const e = events[k];
    const idx = Math.floor((now - e.t) / (H / 2));
    if (idx >= 48) break;
    if (idx >= 0) spark[47 - idx] += e.i + e.o + e.cr + e.cw;
  }

  /* ---------- 日历 ---------- */
  const calendar = {};
  const calSess = {};
  for (const e of events) {
    const k = dayKey(e.t);
    const c = (calendar[k] = calendar[k] || { total: blank(), claude: blank(), codex: blank(), antigravity: blank(), sessions: 0, bg: 0, hours: new Array(24).fill(0), models: {} });
    add(c.total, e);
    add(c[e.p], e);
    c.hours[new Date(e.t).getHours()] += e.i + e.o + e.cr + e.cw;
    const mk = e.p + '|' + e.m;
    c.models[mk] = (c.models[mk] || 0) + e.cost;
    const sk = k + e.s;
    if (!calSess[sk]) {
      calSess[sk] = 1;
      c.sessions++;
      if (sessMeta[e.s]?.background) c.bg++;
    }
  }

  /* ---------- 后台任务 ---------- */
  const bgList = sessList.filter((s) => s.background);
  const bgToday = blank();
  const bgByProv = {};
  const bgByKind = {};
  let bgTodayCount = 0;
  const bgHourly = new Array(24).fill(0);
  for (const s of bgList) {
    if (s.lastTs >= dayStart) {
      bgTodayCount++;
      const bp = (bgByProv[s.provider] = bgByProv[s.provider] || { count: 0, tok: 0, cost: 0, running: 0 });
      bp.count++;
      bp.tok += s.today.tok;
      bp.cost += s.today.cost;
      if (s.running) bp.running++;
      const kk = s.provider + ' · ' + (s.kind || '后台');
      const bk = (bgByKind[kk] = bgByKind[kk] || { kind: kk, provider: s.provider, count: 0, tok: 0, cost: 0 });
      bk.count++;
      bk.tok += s.today.tok;
      bk.cost += s.today.cost;
      bgToday.tok += s.today.tok;
      bgToday.cost += s.today.cost;
    }
  }
  const bgKeys = new Set(bgList.map((s) => s.key));
  for (const e of events) {
    if (!bgKeys.has(e.s)) continue;
    const h = Math.floor((now - e.t) / H);
    if (h >= 0 && h < 24) bgHourly[23 - h]++;
  }
  // 平均耗时（今日完成的后台任务）
  const doneToday = bgList.filter((s) => s.lastTs >= dayStart && !s.running);
  const avgDur = doneToday.length ? doneToday.reduce((a, s) => a + (s.lastTs - s.firstTs), 0) / doneToday.length : 0;

  // 按各家分别保留会话（优先保留对话会话，避免被大量 exec 后台挤出列表）
  const sessionsByProvider = {};
  for (const id of Object.keys(PROVIDERS)) {
    const allP = sessList.filter((s) => s.provider === id);
    const chats = allP.filter((s) => !s.background).slice(0, 18);
    const seen = new Set(chats.map((s) => s.key));
    const rest = allP.filter((s) => !seen.has(s.key)).slice(0, Math.max(0, 30 - chats.length));
    const merged = [...chats, ...rest].sort((a, b) => b.lastTs - a.lastTs);
    sessionsByProvider[id] = merged.map(slim);
  }

  return {
    now,
    todayKey,
    currency: cfg.currency,
    usdToCny: cfg.usdToCny,
    totals: {
      today: { ...total, hit: hitRate(total) },
      sessionsToday: sessList.filter((s) => s.lastTs >= dayStart).length,
      running: sessList.filter((s) => s.running).length,
      spark,
    },
    providers,
    calendar,
    sessions: sessList.slice(0, 60).map(slim),
    sessionsByProvider,
    background: {
      today: { count: bgTodayCount, tok: bgToday.tok, cost: bgToday.cost, running: bgList.filter((s) => s.running).length, avgDur },
      totalCount: bgList.length,
      byProvider: bgByProv,
      byKind: Object.values(bgByKind).sort((a, b) => b.cost - a.cost),
      hourly: bgHourly,
      list: bgList.slice(0, 40).map(slim),
    },
    eventCount: events.length,
  };
}

function slim(s) {
  return {
    key: s.key,
    provider: s.provider,
    title: s.title,
    project: s.project,
    background: s.background,
    kind: s.kind,
    firstTs: s.firstTs,
    lastTs: s.lastTs,
    modelLabel: s.modelLabel,
    running: s.running,
    tok: s.total.tok,
    cost: s.total.cost,
    hit: hitRate(s.total),
    todayTok: s.today.tok,
    calls: s.total.n,
    ctxUsed: s.ctxUsed || 0,
    ctxMax: s.ctxMax || 0,
    cacheExp: s.cacheExp || 0,
    cacheTier: s.cacheTier || '',
    cacheNote: s.cacheNote || '',
  };
}

module.exports = { buildSnapshot, prettyModel };
