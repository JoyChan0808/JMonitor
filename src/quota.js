// 官方额度拉取：
//  Codex   → `codex app-server` 的 account/rateLimits/read（不调用模型、不耗额度）
//  反重力  → `agy usage --json`
//  Claude  → Claude Code 状态栏脚本写入的 %APPDATA%/jmonitor/claude-rate.json（tools/claude-statusline.js）
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

function run(cmd, args, input, timeoutMs, onLine) {
  return new Promise((resolve) => {
    let out = '';
    let done = false;
    const p = spawn([cmd, ...args].join(' '), { shell: true, windowsHide: true });
    const finish = (v) => {
      if (done) return;
      done = true;
      clearTimeout(t);
      try {
        p.kill();
      } catch (_) {}
      resolve(v);
    };
    const t = setTimeout(() => finish(onLine ? null : out), timeoutMs);
    p.on('error', () => finish(null));
    p.stdout.on('data', (d) => {
      out += d;
      if (!onLine) return;
      let i;
      while ((i = out.indexOf('\n')) >= 0) {
        const line = out.slice(0, i);
        out = out.slice(i + 1);
        const r = onLine(line, (o) => p.stdin.write(JSON.stringify(o) + '\n'));
        if (r !== undefined) return finish(r);
      }
    });
    p.on('close', () => finish(onLine ? null : out));
    if (input) p.stdin.write(input);
  });
}

async function codexQuota() {
  const res = await run('codex', ['app-server'], JSON.stringify({ id: 1, method: 'initialize', params: { clientInfo: { name: 'jmonitor', version: '1.0.0' } } }) + '\n', 25000, (line, send) => {
    let o;
    try {
      o = JSON.parse(line);
    } catch (_) {
      return;
    }
    if (o.id === 1) {
      send({ method: 'initialized' });
      send({ id: 2, method: 'account/rateLimits/read' });
    }
    if (o.id === 2) return o.result || null;
  });
  const rl = res?.rateLimits;
  if (!rl) return null;
  const w = (x) => x && { pct: x.usedPercent ?? 0, resetAt: x.resetsAt ? x.resetsAt * 1000 : null, windowMin: x.windowDurationMins };
  return {
    t: Date.now(),
    source: 'codex app-server',
    plan: rl.planType,
    fiveHour: w(rl.primary),
    week: w(rl.secondary),
    resetCredits: (res.rateLimitResetCredits?.credits || []).filter((c) => c.status === 'available').length,
  };
}

async function agyQuota() {
  const out = await run('agy', ['usage', '--json'], null, 40000);
  if (!out) return null;
  let o;
  try {
    o = JSON.parse(out.slice(out.indexOf('{')));
  } catch (_) {
    return null;
  }
  const groups = o.command?.data?.groups || [];
  const pick = (g, win) => {
    const b = (g?.buckets || []).find((x) => x.window === win);
    if (!b) return null;
    const reset = Date.parse(b.reset_time);
    return { pct: Math.round((1 - (b.remaining_fraction ?? 1)) * 1000) / 10, resetAt: reset > 0 ? reset : null };
  };
  // 主看 Gemini 组；其他组（第三方模型）一并返回
  const main = groups.find((g) => /gemini/i.test(g.name)) || groups[0];
  if (!main) return null;
  return {
    t: Date.now(),
    source: 'agy usage',
    fiveHour: pick(main, '5h'),
    week: pick(main, 'weekly'),
    groups: groups.map((g) => ({ name: g.name, fiveHour: pick(g, '5h'), week: pick(g, 'weekly') })),
  };
}

function claudeQuota(file) {
  try {
    const o = JSON.parse(fs.readFileSync(file, 'utf8'));
    const r = o.rate_limits;
    if (!r) return null;
    const w = (x) => {
      if (!x) return null;
      let reset = x.resets_at;
      if (typeof reset === 'number' && reset < 1e12) reset *= 1000;
      else if (typeof reset === 'string') reset = Date.parse(reset);
      return { pct: x.used_percentage ?? x.utilization ?? 0, resetAt: reset || null };
    };
    return { t: o.t, source: 'Claude Code 状态栏', fiveHour: w(r.five_hour), week: w(r.seven_day) };
  } catch (_) {
    return null;
  }
}

function findClaudeHistoryFile() {
  const cands = [];
  if (process.platform === 'win32') {
    const localApp = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    const pkgDir = path.join(localApp, 'Packages');
    try {
      for (const e of fs.readdirSync(pkgDir, { withFileTypes: true })) {
        if (e.isDirectory() && /^Claude_/i.test(e.name)) {
          cands.push(path.join(pkgDir, e.name, 'LocalCache', 'Roaming', 'Claude', 'plan-usage-history.json'));
        }
      }
    } catch (_) {}
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    cands.push(path.join(appData, 'Claude', 'plan-usage-history.json'));
  } else if (process.platform === 'darwin') {
    cands.push(path.join(os.homedir(), 'Library', 'Application Support', 'Claude', 'plan-usage-history.json'));
  } else {
    const xdg = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
    cands.push(path.join(xdg, 'Claude', 'plan-usage-history.json'));
  }
  let best = null;
  let bestMtime = 0;
  for (const f of cands) {
    try {
      const st = fs.statSync(f);
      if (st.mtimeMs > bestMtime) {
        bestMtime = st.mtimeMs;
        best = f;
      }
    } catch (_) {}
  }
  return best;
}

// 读取 Claude 桌面版官方写入的 plan-usage-history.json，提取最新官方 (t, fh, sd) 锚点与当前 5h 窗口起点
function claudeDesktopHistory(file) {
  if (!file) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const list = (raw.samples || []).filter((s) => s && s.t && s.u && (s.u.fh != null || s.u.sd != null));
    if (!list.length) return null;
    list.sort((a, b) => a.t - b.t);
    const latest = list[list.length - 1];
    // 向前找本轮 5h 窗口起点（fh 下降或间隔超过 5h）
    const H5 = 5 * 3600000;
    let startIdx = list.length - 1;
    for (let k = list.length - 1; k > 0; k--) {
      const cur = list[k];
      const prev = list[k - 1];
      if ((cur.u.fh != null && prev.u.fh != null && cur.u.fh < prev.u.fh) || cur.t - prev.t > H5) {
        startIdx = k;
        break;
      }
      startIdx = k - 1;
    }
    const winSample = list[startIdx];
    return {
      t: latest.t,
      fh: latest.u.fh ?? null,
      sd: latest.u.sd ?? null,
      winStartT: winSample.t,
      winStartFh: winSample.u.fh ?? null,
      source: 'Claude 桌面版官方锚点',
    };
  } catch (_) {
    return null;
  }
}

class QuotaPoller {
  constructor(dataDir, onChange) {
    this.claudeFile = path.join(dataDir, 'claude-rate.json');
    this.claudeHistFile = findClaudeHistoryFile();
    this.onChange = onChange;
    this.data = { claude: null, claudeHistory: null, codex: null, antigravity: null };
    this.errors = {};
    try {
      Object.assign(this.data, JSON.parse(fs.readFileSync(path.join(dataDir, 'quota-cache.json'), 'utf8')));
    } catch (_) {}
    this.cacheFile = path.join(dataDir, 'quota-cache.json');
    // 构造时先同步读一次本地官方历史锚点，首帧就准
    const ch = claudeDesktopHistory(this.claudeHistFile);
    if (ch) this.data.claudeHistory = ch;
  }
  start(intervalSec = 60) {
    this.stop();
    const tick = () => this.poll();
    tick();
    this.timer = setInterval(tick, Math.max(30, intervalSec) * 1000);
    try {
      fs.watchFile(this.claudeFile, { interval: 2000 }, () => this.pollClaude());
    } catch (_) {}
    if (this.claudeHistFile) {
      try {
        fs.watchFile(this.claudeHistFile, { interval: 5000 }, () => this.pollClaude());
      } catch (_) {}
    }
  }
  stop() {
    clearInterval(this.timer);
    try {
      fs.unwatchFile(this.claudeFile);
    } catch (_) {}
    if (this.claudeHistFile) {
      try {
        fs.unwatchFile(this.claudeHistFile);
      } catch (_) {}
    }
  }
  pollClaude() {
    let dirty = false;
    const c = claudeQuota(this.claudeFile);
    if (c && (!this.data.claude || c.t !== this.data.claude.t)) {
      this.data.claude = c;
      dirty = true;
    }
    if (!this.claudeHistFile) this.claudeHistFile = findClaudeHistoryFile();
    const ch = claudeDesktopHistory(this.claudeHistFile);
    if (ch && (!this.data.claudeHistory || ch.t !== this.data.claudeHistory.t || ch.fh !== this.data.claudeHistory.fh || ch.sd !== this.data.claudeHistory.sd)) {
      this.data.claudeHistory = ch;
      dirty = true;
    }
    if (dirty) this.changed();
  }
  async poll() {
    if (this.busy) return;
    this.busy = true;
    this.pollClaude();
    const [cx, ag] = await Promise.all([codexQuota().catch(() => null), agyQuota().catch(() => null)]);
    if (cx) this.data.codex = cx;
    else this.errors.codex = Date.now();
    if (ag) this.data.antigravity = ag;
    else this.errors.antigravity = Date.now();
    this.busy = false;
    this.changed();
  }
  changed() {
    try {
      fs.writeFileSync(this.cacheFile, JSON.stringify(this.data));
    } catch (_) {}
    this.onChange && this.onChange(this.data);
  }
}

module.exports = { QuotaPoller, codexQuota, agyQuota, findClaudeHistoryFile, claudeDesktopHistory };
