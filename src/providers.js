// 三个数据源：Claude Code / Codex / Antigravity（反重力）
// 每条事件：{ t: 毫秒时间戳, m: 模型, i: 非缓存输入, o: 输出, cr: 缓存读, cw: 缓存写 }
const fs = require('fs');
const path = require('path');
const os = require('os');

const HOME = os.homedir();

function walk(dir, test, out = [], depth = 0, maxDepth = 8) {
  let ents;
  try {
    ents = fs.readdirSync(dir, { withFileTypes: true });
  } catch (_) {
    return out;
  }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory() || (e.isSymbolicLink() && safeIsDir(p))) {
      if (depth < maxDepth) walk(p, test, out, depth + 1, maxDepth);
    } else if (test(p, e.name)) out.push(p);
  }
  return out;
}
function safeIsDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch (_) {
    return false;
  }
}
function recent(files, days) {
  if (!days) return files;
  const since = Date.now() - days * 86400000;
  return files.filter((f) => {
    try {
      return fs.statSync(f).mtimeMs >= since;
    } catch (_) {
      return false;
    }
  });
}
function clip(s, n = 48) {
  s = String(s || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > n ? s.slice(0, n) + '…' : s;
}
function has(buf, str) {
  return buf.indexOf(str) !== -1;
}

/* ---------------- 路径自动识别 ---------------- */
function resolvePaths(cfg = {}) {
  const p = cfg.paths || {};
  const claudeHome = process.env.CLAUDE_CONFIG_DIR || path.join(HOME, '.claude');
  const codexHome = p.codex || process.env.CODEX_HOME || path.join(HOME, '.codex');
  const agyHome = p.antigravity || process.env.GEMINI_HOME || path.join(HOME, '.gemini');
  return {
    claude: p.claude || path.join(claudeHome, 'projects'),
    codex: codexHome,
    antigravity: agyHome,
  };
}

/* ---------------- Claude Code ---------------- */
function claudeProvider(cfg) {
  const root = resolvePaths(cfg).claude;
  return {
    id: 'claude',
    listFiles: async () => recent(walk(root, (p, n) => n.endsWith('.jsonl')), cfg.historyDays),
    keyFor: (file) => 'claude:' + path.basename(file, '.jsonl'),
    initState: (file) => ({ ids: {}, sub: /[\\/]subagents[\\/]/.test(file) }),
    quickFilter: (b) =>
      has(b, '"usage"') || has(b, '"custom-title"') || has(b, '"ai-title"') || (has(b, '"type":"user"') && b.length < 20000),
    parse(o, rec) {
      const st = rec.state;
      const meta = rec.meta;
      if (o.type === 'custom-title' && o.customTitle) meta.title = clip(o.customTitle);
      if (o.type === 'ai-title' && o.aiTitle && !meta.titleLocked) meta.title = clip(o.aiTitle);
      if (o.type === 'custom-title') meta.titleLocked = true;
      if (o.cwd && !meta.project) meta.project = path.basename(o.cwd);
      if (st.sub || o.isSidechain) {
        meta.background = true;
        meta.kind = '子代理';
      } else if (o.entrypoint && !/desktop|cli/.test(o.entrypoint)) {
        meta.background = true;
        meta.kind = o.entrypoint;
      }
      if (o.type === 'user' && !meta.title && typeof o.message?.content === 'string' && !o.isMeta) {
        const c = o.message.content;
        if (!c.startsWith('<') && !c.startsWith('Caveat')) meta.title = clip(c);
      }
      if (o.type !== 'assistant' || !o.message?.usage) return;
      const m = o.message;
      if (!m.model || m.model === '<synthetic>') return;
      const u = m.usage;
      const id = m.id || o.requestId || o.uuid;
      const ev = {
        id: m.id || o.requestId || undefined,
        t: Date.parse(o.timestamp),
        m: m.model,
        i: u.input_tokens || 0,
        o: u.output_tokens || 0,
        cr: u.cache_read_input_tokens || 0,
        cw: u.cache_creation_input_tokens || 0,
        cw1: u.cache_creation?.ephemeral_1h_input_tokens || 0,
      };
      // 同一条消息会写多行，保留最后一次
      if (id && st.ids[id] !== undefined) rec.events[st.ids[id]] = ev;
      else {
        if (id) st.ids[id] = rec.events.length;
        rec.events.push(ev);
      }
    },
  };
}

/* ---------------- Codex ---------------- */
function codexProvider(cfg) {
  const home = resolvePaths(cfg).codex;
  const roots = [path.join(home, 'sessions'), path.join(home, 'archived_sessions')];
  let titles = {};
  let titlesMtime = 0;
  function loadTitles() {
    const f = path.join(home, 'session_index.jsonl');
    try {
      const st = fs.statSync(f);
      if (st.mtimeMs === titlesMtime) return;
      titlesMtime = st.mtimeMs;
      titles = {};
      for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
        try {
          const o = JSON.parse(line);
          if (o.id && o.thread_name) titles[o.id] = o.thread_name;
        } catch (_) {}
      }
    } catch (_) {}
  }
  return {
    id: 'codex',
    titles: () => titles,
    listFiles: async () => {
      loadTitles();
      const all = [];
      for (const r of roots) walk(r, (p, n) => n.startsWith('rollout-') && n.endsWith('.jsonl'), all);
      return recent(all, cfg.historyDays);
    },
    keyFor: (file) => 'codex:' + path.basename(file, '.jsonl').slice(-36),
    initState: () => ({ prev: null, model: '' }),
    quickFilter: (b) => has(b, '"token_count"') || has(b, '"session_meta"') || has(b, '"turn_context"') || ((has(b, '"user_message"') || has(b, '"role":"user"')) && b.length < 400000),
    parse(o, rec) {
      const st = rec.state;
      const meta = rec.meta;
      const p = o.payload || {};
      if (o.type === 'session_meta') {
        meta.sid = p.id || p.session_id;
        meta.project = p.cwd ? path.basename(p.cwd) : '';
        const orig = p.originator || '';
        const isSub = !!(p.source && typeof p.source === 'object' && p.source.subagent);
        meta.background = orig === 'codex_exec' || p.source === 'exec' || isSub;
        meta.kind = isSub ? '子代理' : meta.background ? 'exec 后台' : orig.replace('codex_', '');
        return;
      }
      if (o.type === 'turn_context') {
        if (p.model) st.model = p.model;
        return;
      }
      if (o.type === 'event_msg' && p.type === 'user_message' && !meta.title) {
        meta.title = clip(p.message);
        return;
      }
      if (o.type === 'response_item' && p.role === 'user' && !meta.title && Array.isArray(p.content)) {
        const c = p.content.find((x) => x.text && !/^\s*(# AGENTS\.md|<)/.test(x.text));
        if (c) meta.title = clip(c.text.replace(/^\s*#+\s*/, ''));
        return;
      }
      if (o.type !== 'event_msg' || p.type !== 'token_count') return;
      const t = Date.parse(o.timestamp);
      if (p.rate_limits) {
        const rl = p.rate_limits;
        if (!meta.rate || meta.rate.t <= t)
          meta.rate = { t, primary: rl.primary, secondary: rl.secondary, plan: rl.plan_type, credits: rl.credits };
      }
      const tot = p.info?.total_token_usage;
      if (!tot) return;
      if (p.info?.model_context_window) meta.ctxMax = p.info.model_context_window;
      const lastIn = p.info?.last_token_usage?.input_tokens;
      const prev = st.prev || { input_tokens: 0, cached_input_tokens: 0, output_tokens: 0, cache_write_input_tokens: 0 };
      const dIn = (tot.input_tokens || 0) - (prev.input_tokens || 0);
      const dCached = (tot.cached_input_tokens || 0) - (prev.cached_input_tokens || 0);
      const dOut = (tot.output_tokens || 0) - (prev.output_tokens || 0);
      const dCw = (tot.cache_write_input_tokens || 0) - (prev.cache_write_input_tokens || 0);
      st.prev = tot;
      if (dIn <= 0 && dOut <= 0) return; // 重复上报
      rec.events.push({
        t,
        m: st.model || 'gpt',
        i: Math.max(0, dIn - dCached - Math.max(0, dCw)),
        o: Math.max(0, dOut),
        cr: Math.max(0, dCached),
        cw: Math.max(0, dCw),
        ctx: lastIn > 0 ? lastIn : undefined,
        ctxMax: p.info?.model_context_window || undefined,
      });
    },
    extra(rec, extras) {
      if (rec.meta.sid && titles[rec.meta.sid]) rec.meta.title = clip(titles[rec.meta.sid]);
      const r = rec.meta.rate;
      if (r && (!extras.codexRate || extras.codexRate.t < r.t)) extras.codexRate = r;
    },
    catalog(extras) {
      // 读取 ~/.claude/settings.json 里的 autoCompactWindow（若有）供上下文上限参考
      try {
        const sf = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(HOME, '.claude'), 'settings.json');
        if (fs.existsSync(sf)) {
          const j = JSON.parse(fs.readFileSync(sf, 'utf8'));
          if (j.modelSettings) extras.claudeModelSettings = j.modelSettings;
        }
      } catch (_) {}
      // 读取 Codex 桌面版 sqlite/codex.db 的 local_thread_catalog，补齐云端/桌面交互对话会话
      const dbFile = path.join(home, 'sqlite', 'codex.db');
      if (!fs.existsSync(dbFile)) return;
      try {
        const { DatabaseSync } = require('node:sqlite');
        const db = new DatabaseSync(dbFile, { readOnly: true });
        try {
          const rows = db
            .prepare(
              `SELECT thread_id, display_title, source_created_at, source_updated_at, source_kind, chatgpt_async_status, cwd
               FROM local_thread_catalog
               WHERE display_title IS NOT NULL AND display_title != ''
                 AND source_kind IN ('chatgpt', 'vscode', 'cli')
               ORDER BY source_updated_at DESC
               LIMIT 60`
            )
            .all();
          extras.codexCatalog = rows.map((r) => ({
            sid: r.thread_id,
            title: clip(r.display_title),
            firstTs: Math.round((r.source_created_at || r.source_updated_at || 0) * 1000),
            lastTs: Math.round((r.source_updated_at || r.source_created_at || 0) * 1000),
            sourceKind: r.source_kind,
            running: Number(r.chatgpt_async_status) === 3,
            project: r.cwd ? path.basename(r.cwd) : '',
          }));
        } finally {
          db.close();
        }
      } catch (_) {}
    },
  };
}

/* ---------------- Antigravity（Gemini） ---------------- */
function antigravityProvider(cfg) {
  const base = resolvePaths(cfg).antigravity;
  const roots = [
    { dir: path.join(base, 'antigravity', 'brain'), bg: false },
    { dir: path.join(base, 'antigravity-cli', 'brain'), bg: true },
  ];
  return {
    id: 'antigravity',
    listFiles: async () => {
      const out = [];
      for (const r of roots) {
        let ids = [];
        try {
          ids = fs.readdirSync(r.dir);
        } catch (_) {}
        for (const id of ids) {
          const f = path.join(r.dir, id, '.system_generated', 'logs', 'transcript_full.jsonl');
          if (fs.existsSync(f)) out.push(f);
        }
      }
      return recent(out, cfg.historyDays);
    },
    keyFor: (file) => 'agy:' + path.basename(path.resolve(file, '..', '..', '..')),
    initState: (file) => ({ steps: {}, bg: /antigravity-cli/.test(file) }),
    quickFilter: (b) => has(b, '"input_tokens"') || has(b, '"USER_INPUT"'),
    parse(o, rec) {
      const st = rec.state;
      const meta = rec.meta;
      meta.background = st.bg;
      meta.kind = st.bg ? 'agy CLI' : '桌面端';
      if (o.type === 'USER_INPUT' && !meta.title && o.content) {
        const c = String(o.content).replace(/<\/?USER_REQUEST>/g, '');
        meta.title = clip(c);
      }
      if (o.input_tokens === undefined && o.output_tokens === undefined) return;
      const ev = {
        t: Date.parse(o.created_at),
        m: o.model || 'gemini',
        i: o.input_tokens || 0,
        o: o.output_tokens || 0,
        cr: o.cache_read_tokens || 0,
        cw: 0,
      };
      const k = o.step_index;
      if (k !== undefined && st.steps[k] !== undefined) rec.events[st.steps[k]] = ev;
      else {
        if (k !== undefined) st.steps[k] = rec.events.length;
        rec.events.push(ev);
      }
    },
  };
}

module.exports = { claudeProvider, codexProvider, antigravityProvider, resolvePaths };
