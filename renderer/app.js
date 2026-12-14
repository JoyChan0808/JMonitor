/* JMonitor 渲染层 */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const api = window.jm;

let snap = null;
let cfg = { currency: 'USD', usdToCny: 6.7 };
let calMonth = null;
let calSel = null;
let calMetric = 'cost';
let sessFilter = 'all';

const IDS = ['claude', 'codex', 'antigravity'];
const NAMES = { claude: 'Claude', codex: 'Codex', antigravity: 'Gemini' };
const ICONS = { claude: 'icons/claude-glyph.png', codex: 'icons/codex-glyph.png', antigravity: 'icons/gemini-glyph.svg' };
const SHADES = {
  claude: ['#e2805a', '#b9583a', '#f2b096', '#8f4430'],
  codex: ['#3cc8a8', '#24907a', '#86e3cf', '#1b6b5b'],
  antigravity: ['#7d8cff', '#5361d8', '#b1baff', '#3d48a8'],
};

/* ---------- 格式化 ---------- */
function fmtTok(n) {
  n = n || 0;
  if (n >= 1e8) return (n / 1e8).toFixed(1) + ' 亿';
  if (n >= 1e4) return Math.round(n / 1e4).toLocaleString() + ' 万';
  return String(Math.round(n));
}
function fmtTokSplit(n) {
  n = n || 0;
  if (n >= 1e8) return [(n / 1e8).toFixed(1), '亿'];
  if (n >= 1e4) return [Math.round(n / 1e4).toLocaleString(), '万'];
  return [String(Math.round(n)), ''];
}
function money(usd, digits) {
  const cny = cfg.currency !== 'USD';
  const v = (usd || 0) * (cny ? cfg.usdToCny || 7.1 : 1);
  const d = digits !== undefined ? digits : v >= 1000 ? 0 : v >= 100 ? 1 : 2;
  return (cny ? '¥' : '$') + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}
function dur(ms) {
  if (ms <= 0) return '0 分';
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  if (d) return `${d} 天 ${h} 小时`;
  if (h) return `${h} 小时 ${mm} 分`;
  return `${mm} 分`;
}
function durShort(ms) {
  if (ms <= 0) return '0m';
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${mm}m`;
  return `${mm}m`;
}
function ago(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return '刚刚';
  if (s < 3600) return Math.floor(s / 60) + ' 分钟前';
  if (s < 86400) return Math.floor(s / 3600) + ' 小时前';
  return Math.floor(s / 86400) + ' 天前';
}
const pad = (n) => String(n).padStart(2, '0');
const hhmm = (ts) => {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
function when(ts) {
  if (Date.now() - ts < 3600000) return ago(ts);
  const d = new Date(ts);
  return d.toDateString() === new Date().toDateString() ? hhmm(ts) : `${d.getMonth() + 1}/${d.getDate()} ${hhmm(ts)}`;
}
function dateLabel(ts) {
  const d = new Date(ts);
  const tm = new Date(Date.now() + 86400000);
  if (d.toDateString() === new Date().toDateString()) return '今天 ' + hhmm(ts);
  if (d.toDateString() === tm.toDateString()) return '明天 ' + hhmm(ts);
  return `${d.getMonth() + 1}/${d.getDate()} 周${'日一二三四五六'[d.getDay()]} ${hhmm(ts)}`;
}
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const img = (id, cls = 'ico') => `<img class="${cls}" src="${ICONS[id]}" alt=""/>`;
const planName = (p) => (p ? String(p)[0].toUpperCase() + String(p).slice(1) : '');

/* ---------- 画布 ---------- */
function prep(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight || +canvas.getAttribute('height');
  canvas.width = Math.max(1, w * dpr);
  canvas.height = Math.max(1, h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}
// 今日累计走势线（冰蓝渐变填充 + 发光端点）
function drawSpark(canvas, data, color) {
  const { ctx, w, h } = prep(canvas);
  if (!data.length || !w) return;
  let acc = 0;
  const cum = data.map((v) => (acc += v));
  const max = Math.max(...cum, 1);
  const pts = cum.map((v, i) => [(i / (cum.length - 1)) * (w - 8) + 4, h - 5 - (v / max) * (h - 12)]);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    ctx.bezierCurveTo(mx, y0, mx, y1, x1, y1);
  }
  // 柔和冰蓝底雾渐变
  const area = new Path2D();
  area.moveTo(pts[0][0], h - 2);
  area.lineTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    area.bezierCurveTo(mx, y0, mx, y1, x1, y1);
  }
  area.lineTo(pts[pts.length - 1][0], h - 2);
  area.closePath();
  const fillG = ctx.createLinearGradient(0, 0, 0, h);
  fillG.addColorStop(0, 'rgba(110, 188, 255, 0.28)');
  fillG.addColorStop(1, 'rgba(110, 188, 255, 0)');
  ctx.fillStyle = fillG;
  ctx.fill(area);

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  const [lx, ly] = pts[pts.length - 1];
  ctx.beginPath();
  ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#d6edff';
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.fill();
}
function drawBars(canvas, data, color, labels) {
  const { ctx, w, h } = prep(canvas);
  if (!w) return;
  const max = Math.max(...data, 1);
  const n = data.length;
  const gap = 3;
  const bw = (w - gap * (n - 1)) / n;
  const base = h - (labels ? 13 : 0);
  data.forEach((v, i) => {
    const bh = v ? Math.max(2.5, (v / max) * (base - 2)) : 1.5;
    if (v) {
      const g = ctx.createLinearGradient(0, base - bh, 0, base);
      g.addColorStop(0, '#9bd2ff');
      g.addColorStop(0.35, color);
      g.addColorStop(1, 'rgba(65, 132, 235, 0.45)');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = 'rgba(210, 232, 255, 0.1)';
    }
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(i * (bw + gap), base - bh, bw, bh, 2.5);
    else ctx.rect(i * (bw + gap), base - bh, bw, bh);
    ctx.fill();
  });
  if (labels) {
    ctx.fillStyle = 'rgba(195, 218, 245, 0.46)';
    ctx.font = '10px "Segoe UI Variable Text", "Segoe UI", "Noto Sans SC", sans-serif';
    labels.forEach(([i, t]) => ctx.fillText(t, Math.min(i * (bw + gap), w - ctx.measureText(t).width), h - 1));
  }
}

/* ---------- 额度条 ---------- */
function quotaBlock(p, w, key, label) {
  const span = key === '5h' ? 5 * 3600000 : 7 * 86400000;
  const pace = w.resetAt ? 1 - (w.resetAt - Date.now()) / span : null;
  const pct = Math.max(0, Math.min(100, w.pct || 0));
  const tick = pace != null && pace > 0 && pace < 1 ? `<span class="tick" style="left:calc(${(pace * 100).toFixed(1)}% - 1px)"></span>` : '';
  const tip = [
    `<b>${p.name} · ${label}</b>`,
    w.official
      ? `官方数据（${esc(w.source || '')}）${w.updatedAt ? '，' + ago(w.updatedAt) + '更新' : ''}`
      : w.anchorAt
        ? `官方锚点 ${Math.round(w.anchor?.pct || 0)}%（${ago(w.anchorAt)}）+ 增量估算`
        : `估算：API 等值费用 ÷ 额度 ${money(w.limitUSD || 0, 0)}`,
    w.resetAt ? `重置时间：${dateLabel(w.resetAt)}` : '窗口未开始',
    pace != null ? `白色刻度 = 时间已过 ${Math.round(pace * 100)}%，已用 ${Math.round(pct)}%` : '',
    `窗口内 ${fmtTok(w.tokens)} tokens · ${money(w.cost)}`,
  ]
    .filter(Boolean)
    .join('<br>');
  return `<div class="q" data-tip="${esc(tip)}">
    <div class="top-l"><span>${label}</span><b>${Math.round(pct)}%</b></div>
    <div class="bar ${pct >= 90 ? 'hot' : ''}"><i style="width:${pct}%"></i>${tick}</div>
    <div class="rs ${w.resetAt ? '' : 'none'}">${w.resetAt ? dur(w.resetAt - Date.now()) + '后重置' : '尚未开始计时'}</div></div>`;
}

/* ---------- 总览列 ---------- */
function renderOverview() {
  const t = snap.totals.today;
  const [n, u] = fmtTokSplit(t.tok);
  const b = snap.background;
  const week = IDS.reduce((a, id) => a + snap.providers[id].week7.cost, 0);
  $('#overview').innerHTML = `
    <div class="head"><span class="ttl">AI 用量</span><span class="right" style="font-family:var(--font)">今日</span></div>
    <div class="big"><span class="n">${n}<small>${u}<i>tokens</i></small></span><canvas id="spark"></canvas></div>
    <div class="line"><span><span class="dot ${snap.totals.running ? '' : 'idle'}"></span>${snap.totals.running} 个会话进行中</span><span>今日共 ${snap.totals.sessionsToday} 个</span></div>
    <div class="subhead">费用<span class="r">按 API 价折算</span></div>
    <div class="kv2"><span>今日</span><b>${money(t.cost)}</b><span>近 7 天</span><b>${money(week, 0)}</b>
      <span>缓存命中</span><b>${Math.round(t.hit * 100)}%</b><span>缓存省下</span><b>${money(t.save, 0)}</b></div>
    <div class="subhead">后台任务<span class="r">${b.today.running ? b.today.running + ' 个运行中' : '无运行中'}</span></div>
    <div class="kv2"><span>今日</span><b>${b.today.count} 个</b><span>消耗</span><b>${money(b.today.cost)}</b>
      <span>Tokens</span><b>${fmtTok(b.today.tok)}</b><span>平均耗时</span><b>${b.today.avgDur ? dur(b.today.avgDur) : '—'}</b></div>`;
  drawSpark($('#spark'), snap.totals.spark, '#3d8bff');
}

function cacheWarnMs(tier) {
  return tier === '1h' || tier === '30m' ? 5 * 60000 : 60000;
}
function cacheState(exp, warnMs, compact, prefix = '缓存 ') {
  const rem = exp - Date.now();
  if (rem <= 0) return { cls: 'expired', txt: compact ? '已过期' : '缓存已过期' };
  const s = Math.ceil(rem / 1000);
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return { cls: rem <= warnMs ? 'hot' : '', txt: `${prefix}${pad(mm)}:${pad(ss)}` };
}
function cacheBadge(p, compact) {
  const c = p.cacheTtl;
  if (!c || !c.expiresAt) return '';
  const warnMs = cacheWarnMs(c.tier);
  const prefix = compact ? '' : '缓存 ';
  const st = cacheState(c.expiresAt, warnMs, compact, prefix);
  const d = new Date(c.expiresAt);
  const expStr = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const tip = [
    `<b>${p.name} · Prompt 缓存倒计时</b>`,
    c.note ? esc(c.note) : `档位：${esc(c.tier || '')}`,
    `过期时刻：${expStr}`,
    c.title ? `会话：${esc(c.title)}` : '',
  ].filter(Boolean).join('<br>');
  return `<span class="cache-ttl ${st.cls}" data-cache-exp="${c.expiresAt}" data-cache-warn="${warnMs}" data-cache-compact="${compact ? 1 : 0}" data-cache-prefix="${prefix}" data-tip="${esc(tip)}">${st.txt}</span>`;
}
function tickCacheTtl() {
  $$('[data-cache-exp]').forEach((el) => {
    const st = cacheState(+el.dataset.cacheExp, +el.dataset.cacheWarn, el.dataset.cacheCompact === '1', el.dataset.cachePrefix ?? '缓存 ');
    el.textContent = st.txt;
    el.classList.toggle('hot', st.cls === 'hot');
    el.classList.toggle('expired', st.cls === 'expired');
  });
}

function fmtK(n) {
  if (!n) return '0';
  if (n >= 10000) return Math.round(n / 1000) + 'K';
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(Math.round(n));
}
function ctxTip(name, c) {
  return [
    `<b>${name} · 当前上下文</b>`,
    `已用：${fmtK(c.used)} / ${fmtK(c.limit)}（${Math.round(c.pct)}%）`,
    c.model ? `模型：${esc(c.model)}` : '',
    c.title ? `会话：${esc(c.title)}` : '',
    c.lastTs ? `更新：${when(c.lastTs)}` : '',
  ].filter(Boolean).join('<br>');
}
function ctxBadge(p, ultraCompact) {
  const c = p.context;
  if (!c || !c.used) return '';
  const pct = Math.round(c.pct || 0);
  const cls = pct >= 85 ? 'hot' : pct >= 70 ? 'warn' : '';
  const label = ultraCompact ? `${fmtK(c.used)}·${pct}%` : `上 ${fmtK(c.used)}·${pct}%`;
  return `<span class="ctx-pill ${cls}" data-tip="${esc(ctxTip(p.name, c))}">${label}</span>`;
}

/* ---------- 三家列 ---------- */
function renderProvider(id) {
  const p = snap.providers[id];
  const t = p.today;
  const plan = planName(p.plan);
  const models = p.models.slice(0, 4);
  const tot = models.reduce((a, m) => a + m.tok, 0) || 1;
  const stack = models.map((m, i) => `<i style="flex:${m.tok / tot};background:${SHADES[id][i]}"></i>`).join('');
  const rows = models.length
    ? models
        .slice(0, 3)
        .map((m, i) => `<div class="mrow" data-tip="${esc(`${m.label}<br>今日 ${fmtTok(m.tok)} tokens · ${money(m.cost)}`)}"><span class="sq" style="background:${SHADES[id][i]}"></span><span class="nm">${esc(m.label)}</span><b>${fmtTok(m.tok)}</b></div>`)
        .join('')
    : '<div class="empty">今日暂无调用</div>';
  const ancAt = p.fiveHour.anchorAt || p.week.anchorAt;
  let src = p.fiveHour.official
    ? `官方额度${p.fiveHour.updatedAt ? ' · ' + ago(p.fiveHour.updatedAt) + '更新' : ''}`
    : ancAt
      ? `官方锚点 + 增量 · ${ago(ancAt)}同步`
      : `<span class="warn">估算额度</span> · 已按官方校准`;
  if (p.resetCredits) src += ` · 重置卡 ${p.resetCredits} 张可用`;
  if (p.resetDetected) src += ` · <span class="warn">检测到额度被重置</span>`;
  if (p.resetMark) src += ` · ${when(p.resetMark)} 用了重置卡`;
  const el = $(`#p-${id}`);
  el.className = `col prov c-${id}`;
  el.innerHTML = `
    <div class="head">${img(id)}<span class="ttl">${p.name}</span>${plan ? `<span class="plan">${esc(plan)}</span>` : ''}${cacheBadge(p, false)}<span class="right">${fmtTok(t.tok)}</span></div>
    <div class="quota">${quotaBlock(p, p.fiveHour, '5h', '5 小时')}${quotaBlock(p, p.week, 'wk', '每周')}</div>
    <div class="mstack">${stack}</div>
    ${rows}
    <div class="meta"><span>今日<b>${money(t.cost)}</b></span><span>缓存<b>${Math.round(t.hit * 100)}%</b></span>${p.context ? `<span class="ctx-meta ${p.context.pct >= 85 ? 'hot' : p.context.pct >= 70 ? 'warn' : ''}" data-tip="${esc(ctxTip(p.name, p.context))}">上下文<b>${fmtK(p.context.used)} (${Math.round(p.context.pct)}%)</b></span>` : ''}<span>会话<b>${p.sessionsToday}</b></span>${p.running ? `<span style="color:var(--live)">${p.running} 进行中</span>` : ''}</div>
    <div class="src">${src}</div>`;
}

/* ---------- 会话 ---------- */
function sessRow(s) {
  const noLocalTok = !s.tok && s.calls === 0;
  const statLine = noLocalTok
    ? '云端会话（无本地 token 明细，额度已计入官方配额）'
    : `调用 ${s.calls} 次 · 缓存命中 ${Math.round(s.hit * 100)}%<br>${fmtTok(s.tok)} tokens · ${money(s.cost)}`;
  const ctxPct = s.ctxUsed && s.ctxMax ? Math.min(100, Math.round((s.ctxUsed / s.ctxMax) * 100)) : null;
  const ctxCls = ctxPct == null ? '' : ctxPct >= 85 ? 'hot' : ctxPct >= 70 ? 'warn' : '';
  const ctxInline = ctxPct != null ? ` · <i class="sctx ${ctxCls}">上 ${fmtK(s.ctxUsed)}(${ctxPct}%)</i>` : '';
  const hitPct = !noLocalTok ? Math.round((s.hit || 0) * 100) : null;
  const hitInline = hitPct != null ? ` · <i class="shit">缓 ${hitPct}%</i>` : '';
  let ttlInline = '';
  let ttlTip = '';
  if (s.cacheExp) {
    const warnMs = cacheWarnMs(s.cacheTier);
    const st = cacheState(s.cacheExp, warnMs, true, '');
    const d = new Date(s.cacheExp);
    const expStr = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    ttlInline = ` · <i class="scache ${st.cls}" data-cache-exp="${s.cacheExp}" data-cache-warn="${warnMs}" data-cache-compact="1" data-cache-prefix="">${st.txt}</i>`;
    ttlTip = `<br>缓存保底：${esc(s.cacheNote || s.cacheTier)} · 至 ${expStr}`;
  }
  const ctxLine = ctxPct != null ? `<br>上下文：${fmtK(s.ctxUsed)} / ${fmtK(s.ctxMax)}（${ctxPct}%）` : '';
  const tip = `<b>${esc(s.title)}</b><br>${NAMES[s.provider]} · ${esc(s.modelLabel)}${s.kind ? ' · ' + esc(s.kind) : ''}<br>项目：${esc(s.project || '—')}<br>开始 ${dateLabel(s.firstTs)} · 时长 ${dur(s.lastTs - s.firstTs)}<br>${statLine}${ctxLine}${ttlTip}`;
  return `<div class="srow" data-tip="${esc(tip)}">${img(s.provider, 'ic')}
    <div class="t"><div>${esc(s.title)}</div><span>${esc(s.modelLabel)} · ${s.running ? '<em>进行中</em>' : when(s.lastTs)}${s.background ? ' · 后台' : ''}${ctxInline}${hitInline}${ttlInline}</span></div>
    <b>${noLocalTok ? '云端' : fmtTok(s.tok)}</b></div>`;
}
function renderSessions() {
  let list = snap.sessions;
  if (sessFilter === 'bg') list = snap.background.list;
  else if (sessFilter !== 'all') list = snap.sessionsByProvider?.[sessFilter] || list.filter((s) => s.provider === sessFilter);
  $('#sessList').innerHTML = list.length ? list.slice(0, 30).map(sessRow).join('') : '<div class="empty">暂无会话</div>';
}

/* ---------- 日历 ---------- */
function renderCalendar() {
  if (!calMonth) {
    const d = new Date();
    calMonth = new Date(d.getFullYear(), d.getMonth(), 1);
  }
  if (!calSel) calSel = snap.todayKey;
  const y = calMonth.getFullYear();
  const m = calMonth.getMonth();
  $('#calTitle').textContent = `${y} 年 ${m + 1} 月`;
  const startOff = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const val = (c) => (c ? (calMetric === 'cost' ? c.total.cost : c.total.tok) : 0);
  let max = 0;
  const sum = { cost: 0, tok: 0, active: 0 };
  for (let d = 1; d <= days; d++) {
    const c = snap.calendar[keyOf(new Date(y, m, d))];
    max = Math.max(max, val(c));
    if (c) {
      sum.cost += c.total.cost;
      sum.tok += c.total.tok;
      sum.active++;
    }
  }
  const cells = [];
  for (let i = 0; i < startOff; i++) cells.push('<div class="day other"></div>');
  for (let d = 1; d <= days; d++) {
    const k = keyOf(new Date(y, m, d));
    const c = snap.calendar[k];
    const v = val(c);
    const op = v ? 0.12 + 0.55 * Math.sqrt(v / max) : 0;
    cells.push(
      `<div class="day ${k === snap.todayKey ? 'today' : ''} ${k === calSel ? 'sel' : ''}" data-k="${k}"><div class="heat" style="opacity:${op}"></div><span class="d">${d}</span><span class="v">${c ? (calMetric === 'cost' ? money(c.total.cost, 0) : fmtTok(c.total.tok)) : ''}</span></div>`
    );
  }
  $('#calGrid').innerHTML = cells.join('');
  $('#calSum').innerHTML = `<span>本月<b>${money(sum.cost, 0)}</b></span><span>Tokens<b>${fmtTok(sum.tok)}</b></span><span>活跃<b>${sum.active} 天</b></span><span>日均<b>${money(sum.active ? sum.cost / sum.active : 0, 0)}</b></span>`;
  renderDayDetail();
}
function renderDayDetail() {
  const c = snap.calendar[calSel];
  const [, mm, dd] = calSel.split('-');
  if (!c) {
    $('#calDetail').innerHTML = `<h4>${+mm} 月 ${+dd} 日<b>${money(0)}</b></h4><div class="empty">这一天没有调用记录</div>`;
    return;
  }
  const maxC = Math.max(...IDS.map((p) => c[p].cost), 1e-9);
  const den = c.total.i + c.total.cr + c.total.cw;
  const hit = den ? c.total.cr / den : 0;
  $('#calDetail').innerHTML = `<h4>${+mm} 月 ${+dd} 日<b>${money(c.total.cost)}</b></h4>
    <div class="kv2"><span>Tokens</span><b>${fmtTok(c.total.tok)}</b><span>缓存命中</span><b>${Math.round(hit * 100)}%</b><span>会话</span><b>${c.sessions}</b><span>后台</span><b>${c.bg}</b></div>
    ${IDS.map((p) => `<div class="pline c-${p}">${img(p, '')}<span>${NAMES[p]}</span><div class="bar"><i style="width:${(c[p].cost / maxC) * 100}%"></i></div><span class="v">${fmtTok(c[p].tok)} · ${money(c[p].cost, 1)}</span></div>`).join('')}
    <div class="mini-title">按小时</div><canvas id="dayChart" height="50"></canvas>`;
  drawBars($('#dayChart'), c.hours, '#3d8bff', [[0, '0'], [6, '6'], [12, '12'], [18, '18'], [23, '23']]);
}

/* ---------- 后台任务 ---------- */
function renderBackground() {
  const b = snap.background;
  $('#bgRunning').textContent = `累计 ${b.totalCount} 个`;
  $('#bgStats').innerHTML = `<div>今日任务<b>${b.today.count}</b></div><div class="hl">运行中<b>${b.today.running}</b></div><div>Tokens<b>${fmtTok(b.today.tok)}</b></div><div>费用<b>${money(b.today.cost, 1)}</b></div><div>平均耗时<b>${b.today.avgDur ? dur(b.today.avgDur) : '—'}</b></div>`;
  const maxK = Math.max(...b.byKind.map((k) => k.cost), 1e-9);
  $('#bgKinds').innerHTML = b.byKind.length
    ? b.byKind
        .map((k) => `<div class="pline c-${k.provider}">${img(k.provider, '')}<span>${esc(k.kind.replace(k.provider + ' · ', ''))}</span><div class="bar"><i style="width:${(k.cost / maxK) * 100}%"></i></div><span class="v">${k.count} 个 · ${money(k.cost, 1)}</span></div>`)
        .join('')
    : '<div class="empty">今天还没有后台任务（Claude 子代理、codex exec、agy CLI）</div>';
  drawBars($('#bgChart'), b.hourly, '#3d8bff', [[0, '24 小时前'], [11, '12 小时前'], [23, '现在']]);
}

/* ---------- 迷你窗（超紧凑半透明玻璃） ---------- */
function miniQuotaBlock(p, w, key, label) {
  const span = key === '5h' ? 5 * 3600000 : 7 * 86400000;
  const pace = w.resetAt ? 1 - (w.resetAt - Date.now()) / span : null;
  const pct = Math.max(0, Math.min(100, w.pct || 0));
  const tick = pace != null && pace > 0 && pace < 1 ? `<span class="tick" style="left:calc(${(pace * 100).toFixed(1)}% - 1px)"></span>` : '';
  const tip = [
    `<b>${p.name} · ${key === '5h' ? '5 小时' : '每周'}</b>`,
    w.resetAt ? `重置：${dateLabel(w.resetAt)}` : '窗口未开始',
    `${fmtTok(w.tokens)} · ${money(w.cost)}${w.official ? ' · 官方' : ` / ${money(w.limitUSD || 0, 0)}`}`,
  ].join('<br>');
  return `<div class="mq" data-tip="${esc(tip)}">
    <div class="mq-top"><span>${label}</span><b>${Math.round(pct)}%</b><em class="${w.resetAt ? '' : 'none'}">${w.resetAt ? durShort(w.resetAt - Date.now()) : '—'}</em></div>
    <div class="bar ${pct >= 90 ? 'hot' : ''}"><i style="width:${pct}%"></i>${tick}</div>
  </div>`;
}
function renderMini() {
  const t = snap.totals.today;
  const [n, u] = fmtTokSplit(t.tok);
  const st = $('#miniSum');
  if (st) st.innerHTML = `<b>${n}${u}</b><span>${money(t.cost, 0)}</span>`;
  $('#miniView').innerHTML = IDS.map((id) => {
    const p = snap.providers[id];
    const plan = planName(p.plan);
    const hasLiveCache = !!(p.cacheTtl && p.cacheTtl.expiresAt > Date.now());
    return `<div class="mprov c-${id}"><div class="head">${img(id)}<span class="ttl">${p.name}</span>${plan ? `<span class="plan">${esc(plan)}</span>` : ''}${cacheBadge(p, true)}${ctxBadge(p, hasLiveCache)}<span class="right">${fmtTok(p.today.tok)}</span></div>
      <div class="mquota">${miniQuotaBlock(p, p.fiveHour, '5h', '5h')}${miniQuotaBlock(p, p.week, 'wk', '周')}</div></div>`;
  }).join('');
}

function renderAll() {
  if (!snap) return;
  renderOverview();
  IDS.forEach(renderProvider);
  renderSessions();
  renderCalendar();
  renderBackground();
  renderMini();
  if (window.jmPet) {
    const P = snap.providers;
    window.jmPet.setRunning(snap.totals.running);
    window.jmPet.setSummary(`C ${Math.round(P.claude.fiveHour.pct)}% · X ${Math.round(P.codex.fiveHour.pct)}% · G ${Math.round(P.antigravity.fiveHour.pct)}%`);
  }
  $('#status').textContent = `更新于 ${hhmm(snap.now)}`;
}

/* ---------- 设置 ---------- */
function field(label, name, value, type = 'number', extra = '') {
  return `<label class="field">${label}<input name="${name}" type="${type}" value="${esc(value ?? '')}" ${extra}/></label>`;
}
function toLocalInput(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function openSettings() {
  const L = cfg.limits || {};
  const prov = (id) => {
    const p = snap?.providers[id];
    const anchor = cfg.weeklyAnchor?.[id] || '';
    const mark = cfg.resetMarks?.[id];
    return `<div class="fs"><h4>${img(id, '')}${NAMES[id]} 估算额度</h4>
      <p>${id === 'claude' ? 'Claude 桌面版拿不到官方百分比，这里按 API 等值费用估算。' : '只在拉不到官方数据（断网 / 关闭联网）时使用。'}对不上时，把官方页面显示的百分比填进校准框，点“校准”。</p>
      <div class="fgrid">
        ${field('5 小时额度（美元等值）', `lim.${id}.fiveHourUSD`, L[id]?.fiveHourUSD, 'number', 'step="0.1"')}
        ${field('每周额度（美元等值）', `lim.${id}.weeklyUSD`, L[id]?.weeklyUSD, 'number', 'step="1"')}
        <label class="field">校准 5 小时（官方 %）<div class="cal-row"><input id="cal-${id}-fiveHour" type="number" placeholder="${p ? '当前 ' + Math.round(p.fiveHour.pct) + '%' : ''}"/><button class="btn small" data-cal="${id}|fiveHour">校准</button></div></label>
        <label class="field">校准每周（官方 %）<div class="cal-row"><input id="cal-${id}-week" type="number" placeholder="${p ? '当前 ' + Math.round(p.week.pct) + '%' : ''}"/><button class="btn small" data-cal="${id}|week">校准</button></div></label>
        ${field('周额度重置时间（任一次）', `anchor.${id}`, anchor ? toLocalInput(anchor) : '', 'datetime-local')}
        <label class="field">重置卡<div class="cal-row"><button class="btn small warn" data-reset="${id}">我刚用了重置卡</button>${mark ? `<button class="btn small" data-unreset="${id}">撤销</button>` : ''}</div><span style="font-size:11px;color:var(--t3)">${mark ? '已记录：' + dateLabel(Date.parse(mark)) : '用完点一下，5 小时和每周估算从此刻清零'}</span></label>
      </div></div>`;
  };
  $('#settingsBody').innerHTML = `
    <div class="fs"><h4>常规</h4><div class="fgrid">
      <label class="field">显示币种<select name="currency"><option value="CNY" ${cfg.currency !== 'USD' ? 'selected' : ''}>人民币 ¥</option><option value="USD" ${cfg.currency === 'USD' ? 'selected' : ''}>美元 $</option></select></label>
      ${field('美元兑人民币汇率', 'usdToCny', cfg.usdToCny, 'number', 'step="0.01"')}
      ${field('刷新间隔（秒）', 'refreshSeconds', cfg.refreshSeconds)}
      <label class="field">官方额度<select name="onlineQuota"><option value="1" ${cfg.onlineQuota !== false ? 'selected' : ''}>联网拉取（推荐）</option><option value="0" ${cfg.onlineQuota === false ? 'selected' : ''}>仅本地估算</option></select></label>
      ${field('官方额度拉取间隔（秒）', 'quotaSeconds', cfg.quotaSeconds || 60)}
      ${field('扫描最近 N 天日志', 'historyDays', cfg.historyDays)}
    </div></div>
    <div class="fs"><h4>官方额度来源</h4><p>Codex：本机 <code>codex app-server</code>（不调用模型、不耗额度），重置卡用了会自动反映。<br>Gemini：本机 <code>agy usage</code>。<br>Claude：终端版 Claude Code 的状态栏脚本（已配置），只在终端里对话时同步；当前${snap?.quotaInfo?.claudeStatusline ? '<b style="color:var(--live)">已收到官方数据</b>' : '<b style="color:var(--warn)">未收到，使用估算</b>'}。</p></div>
    ${prov('claude')}${prov('antigravity')}
    <div class="fs"><h4>数据目录（留空用默认）</h4><div class="fgrid">
      ${field('Claude projects 目录', 'paths.claude', cfg.paths?.claude, 'text', 'placeholder="~/.claude/projects"')}
      ${field('Codex 主目录', 'paths.codex', cfg.paths?.codex, 'text', 'placeholder="~/.codex"')}
      ${field('Gemini 主目录', 'paths.antigravity', cfg.paths?.antigravity, 'text', 'placeholder="~/.gemini"')}
    </div></div>
    <div class="fs"><h4>自定义价格（JSON，美元 / 百万 token）</h4><p>例：[{"match":"gpt-6","input":1.25,"output":10,"cacheRead":0.125,"cacheWrite":1.25}]</p>
      <label class="field"><input name="pricing" type="text" value="${esc(JSON.stringify(cfg.pricing || []))}"/></label></div>`;
  $('#settings').hidden = false;
}
async function saveSettings() {
  const patch = { limits: {}, weeklyAnchor: {}, paths: {} };
  for (const el of $$('#settingsBody [name]')) {
    const n = el.name;
    const v = el.value.trim();
    if (n.startsWith('lim.')) {
      const [, id, k] = n.split('.');
      patch.limits[id] = patch.limits[id] || {};
      if (v) patch.limits[id][k] = +v;
    } else if (n.startsWith('anchor.')) patch.weeklyAnchor[n.split('.')[1]] = v ? new Date(v).toISOString() : '';
    else if (n.startsWith('paths.')) patch.paths[n.split('.')[1]] = v || undefined;
    else if (n === 'pricing') {
      try {
        patch.pricing = JSON.parse(v || '[]');
      } catch (_) {
        alert('自定义价格不是合法 JSON，已忽略');
      }
    } else if (n === 'currency') patch.currency = v;
    else if (n === 'onlineQuota') patch.onlineQuota = v === '1';
    else if (n === 'usdToCny') {
      const r = +v;
      if (r > 0 && r < 50) patch.usdToCny = r;
      else alert('汇率应在 0~50 之间（例如 6.70），已忽略');
    } else if (v) patch[n] = +v;
  }
  cfg = api ? await api.setConfig(patch) : { ...cfg, ...patch };
  $('#settings').hidden = true;
  renderAll();
}

/* ---------- 提示框 ---------- */
function bindTooltip() {
  const tip = $('#tip');
  document.addEventListener('mousemove', (e) => {
    const t = e.target.closest('[data-tip]');
    if (!t) return tip.classList.remove('show');
    tip.innerHTML = t.dataset.tip;
    tip.classList.add('show');
    const r = tip.getBoundingClientRect();
    let x, y;
    if (document.body.classList.contains('mini')) {
      x = Math.max(7, Math.min(innerWidth - r.width - 7, e.clientX - r.width / 2));
      // 避开光标所在行：光标在上半区就把提示放下面，在下半区就放上面
      y = e.clientY < innerHeight / 2 ? e.clientY + 14 : e.clientY - r.height - 12;
      y = Math.max(7, Math.min(innerHeight - r.height - 7, y));
    } else {
      x = e.clientX + 14;
      y = e.clientY + 14;
      if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
      if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14;
      x = Math.max(8, Math.min(innerWidth - r.width - 8, x));
      y = Math.max(8, Math.min(innerHeight - r.height - 8, y));
    }
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  });
  document.addEventListener('mouseleave', () => tip.classList.remove('show'));
}

/* ---------- 事件 ---------- */
function bind() {
  $$('[data-act]').forEach((b) =>
    b.addEventListener('click', () => {
      const a = b.dataset.act;
      if (a === 'snow') return window.jmWinter && window.jmWinter.toggleSnow();
      if (a === 'refresh') return api && api.refresh();
      if (a === 'settings') return openSettings();
      if (a === 'mini' && !api) return document.body.classList.toggle('mini');
      if (api) api.win(a);
    })
  );
  $('[data-close]').addEventListener('click', () => ($('#settings').hidden = true));
  $('#saveSettings').addEventListener('click', saveSettings);
  $('#settingsBody').addEventListener('click', async (e) => {
    const cal = e.target.closest('[data-cal]');
    const rs = e.target.closest('[data-reset]');
    const un = e.target.closest('[data-unreset]');
    if (!cal && !rs && !un) return;
    e.preventDefault();
    if (cal) {
      const [provider, win] = cal.dataset.cal.split('|');
      const pct = +$(`#cal-${provider}-${win}`).value;
      if (!pct) return;
      if (api) cfg = await api.calibrate({ provider, window: win, pct });
      cal.textContent = '已校准 ✓';
    }
    if (rs && api) cfg = await api.setConfig({ resetMarks: { [rs.dataset.reset]: new Date().toISOString() } });
    if (un && api) cfg = await api.setConfig({ resetMarks: { [un.dataset.unreset]: '' } });
    setTimeout(openSettings, 500);
  });
  $('#calPrev').onclick = () => ((calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1)), renderCalendar());
  $('#calNext').onclick = () => ((calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1)), renderCalendar());
  $('#calGrid').addEventListener('click', (e) => {
    const d = e.target.closest('.day[data-k]');
    if (d) {
      calSel = d.dataset.k;
      renderCalendar();
    }
  });
  $('#calMetric').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    calMetric = b.dataset.m;
    $$('#calMetric button').forEach((x) => x.classList.toggle('on', x === b));
    renderCalendar();
  });
  $('#sessFilter').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    sessFilter = b.dataset.f;
    $$('#sessFilter button').forEach((x) => x.classList.toggle('on', x === b));
    renderSessions();
  });
  let rz;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(renderAll, 120);
  });
  // Prompt 缓存每秒实时倒数；配额重置倒计时每 30 秒刷新
  setInterval(tickCacheTtl, 1000);
  setInterval(() => snap && (IDS.forEach(renderProvider), renderMini()), 30000);
}

async function init() {
  bind();
  bindTooltip();
  if (!api) return;
  api.on('snapshot', (s) => {
    snap = s;
    renderAll();
  });
  api.on('config', (c) => {
    cfg = c;
    $('#pinBtn').classList.toggle('on', !!c.alwaysOnTop);
    if (snap) renderAll();
  });
  api.on('mode', (m) => {
    document.body.classList.toggle('mini', m === 'mini');
    document.body.classList.toggle('pet', m === 'pet');
    if (m !== 'mini') $('#tip').classList.remove('show');
    if (window.jmPet) window.jmPet.setActive(m === 'pet');
    if (window.jmWinter) setTimeout(() => window.jmWinter.resize(), 60);
    if (snap && m !== 'pet') renderAll();
  });
  api.on('progress', (p) => !snap && ($('#status').textContent = `正在读取 ${NAMES[p.provider]} 日志 ${p.done}/${p.total}…`));
  cfg = await api.getConfig();
}
init();
