// Claude Code 状态栏脚本：把官方额度（rate_limits）写给 JMonitor，同时输出一行状态。
// 在 ~/.claude/settings.json 里加入（将路径替换为你本机的 JMonitor 目录）：
//   "statusLine": { "type": "command", "command": "node <JMonitor目录>/tools/claude-statusline.js" }
const fs = require('fs');
const os = require('os');
const path = require('path');

function userDataDir() {
  if (process.platform === 'win32') return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'jmonitor');
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'jmonitor');
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'jmonitor');
}

let raw = '';
process.stdin.on('data', (d) => (raw += d));
process.stdin.on('end', () => {
  let o = {};
  try { o = JSON.parse(raw); } catch (_) {}
  if (o.rate_limits) {
    try {
      const dir = userDataDir();
      fs.mkdirSync(dir, { recursive: true });
      const f = path.join(dir, 'claude-rate.json');
      fs.writeFileSync(f + '.tmp', JSON.stringify({ t: Date.now(), rate_limits: o.rate_limits }));
      fs.renameSync(f + '.tmp', f);
    } catch (_) {}
  }
  const r = o.rate_limits || {};
  const pct = (w) => (w && w.used_percentage != null ? Math.round(w.used_percentage) + '%' : '—');
  // 计算 Prompt 缓存过期时刻（自动识别 ephemeral_1h 还是 ephemeral_5m）
  let cacheStr = '';
  try {
    let ttlMs = 0;
    let baseTs = Date.now();
    const cu = o.context_window?.current_usage;
    if (cu) {
      if (cu.cache_creation?.ephemeral_1h_input_tokens > 0) ttlMs = 3600000;
      else if (cu.cache_creation?.ephemeral_5m_input_tokens > 0 || cu.cache_creation_input_tokens > 0) ttlMs = 300000;
    }
    if (!ttlMs && o.transcript_path && fs.existsSync(o.transcript_path)) {
      const st = fs.statSync(o.transcript_path);
      const sz = Math.min(st.size, 32768);
      const fd = fs.openSync(o.transcript_path, 'r');
      const buf = Buffer.alloc(sz);
      fs.readSync(fd, buf, 0, sz, st.size - sz);
      fs.closeSync(fd);
      const lines = buf.toString('utf8').split('\n').reverse();
      for (const ln of lines) {
        if (!ln.includes('"usage"')) continue;
        try {
          const item = JSON.parse(ln);
          if (item.type === 'assistant' && item.message?.usage) {
            const u = item.message.usage;
            if (u.cache_creation?.ephemeral_1h_input_tokens > 0) ttlMs = 3600000;
            else if (u.cache_creation_input_tokens > 0 || u.cache_read_input_tokens > 0) ttlMs = 300000;
            const ts = Date.parse(item.timestamp);
            if (!isNaN(ts)) baseTs = ts;
            break;
          }
        } catch (_) {}
      }
    }
    if (ttlMs) {
      const d = new Date(baseTs + ttlMs);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      cacheStr = ` · 缓存至 ${hh}:${mm}`;
    }
  } catch (_) {}
  process.stdout.write(`${o.model?.display_name || 'Claude'} · 5h ${pct(r.five_hour)} · 周 ${pct(r.seven_day)}${cacheStr}`);
});
