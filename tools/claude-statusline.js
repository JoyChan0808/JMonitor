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
  process.stdout.write(`${o.model?.display_name || 'Claude'} · 5h ${pct(r.five_hour)} · 周 ${pct(r.seven_day)}`);
});
