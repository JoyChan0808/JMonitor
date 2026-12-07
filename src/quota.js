// 官方额度拉取：
//  Codex   → `codex app-server` 的 account/rateLimits/read（不调用模型、不耗额度）
//  反重力  → `agy usage --json`
//  Claude  → Claude Code 状态栏脚本写入的 %APPDATA%/jmonitor/claude-rate.json（tools/claude-statusline.js）
const { spawn } = require('child_process');
const fs = require('fs');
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

class QuotaPoller {
  constructor(dataDir, onChange) {
    this.claudeFile = path.join(dataDir, 'claude-rate.json');
    this.onChange = onChange;
    this.data = { claude: null, codex: null, antigravity: null };
    this.errors = {};
    try {
      Object.assign(this.data, JSON.parse(fs.readFileSync(path.join(dataDir, 'quota-cache.json'), 'utf8')));
    } catch (_) {}
    this.cacheFile = path.join(dataDir, 'quota-cache.json');
  }
  start(intervalSec = 60) {
    this.stop();
    const tick = () => this.poll();
    tick();
    this.timer = setInterval(tick, Math.max(30, intervalSec) * 1000);
    try {
      fs.watchFile(this.claudeFile, { interval: 2000 }, () => this.pollClaude());
    } catch (_) {}
  }
  stop() {
    clearInterval(this.timer);
    try {
      fs.unwatchFile(this.claudeFile);
    } catch (_) {}
  }
  pollClaude() {
    const c = claudeQuota(this.claudeFile);
    if (c && (!this.data.claude || c.t !== this.data.claude.t)) {
      this.data.claude = c;
      this.changed();
    }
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

module.exports = { QuotaPoller, codexQuota, agyQuota };
