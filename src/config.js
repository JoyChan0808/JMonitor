const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  refreshSeconds: 10,
  onlineQuota: true, // 联网拉取官方额度（codex app-server / agy usage）
  quotaSeconds: 60,
  plans: {}, // 手动标注套餐名：{ claude: 'Pro' }
  historyDays: 120, // 只扫描最近 N 天修改过的日志
  usdToCny: 7.1,
  currency: 'CNY', // CNY 或 USD
  // 估算额度（美元等值 API 成本）。Claude / 反重力没有本地官方额度数据，
  // 用“校准”按钮输入官方页面显示的百分比即可自动换算。
  limits: {
    claude: { fiveHourUSD: 40.8, weeklyUSD: 330 },
    antigravity: { fiveHourUSD: 25, weeklyUSD: 200 },
  },
  // 周额度重置锚点（任一历史重置时刻，ISO 字符串）。为空时按“首次使用起 7 天”分块估算。
  weeklyAnchor: { claude: '', antigravity: '' },
  // 手动标记“用了重置卡”的时刻：此刻之前的用量不再计入估算额度
  resetMarks: { claude: '', antigravity: '' },
  pricing: [], // 自定义价格：[{ match:'gpt-6', input:1.25, output:10, cacheRead:0.125, cacheWrite:1.25 }]
  paths: {}, // 自定义数据目录：{ claude, codex, antigravity }
  alwaysOnTop: false,
};

function merge(a, b) {
  if (Array.isArray(a) || typeof a !== 'object' || a === null) return b === undefined ? a : b;
  const out = { ...a };
  for (const k of Object.keys(b || {})) out[k] = merge(a[k], b[k]);
  return out;
}

class Config {
  constructor(file) {
    this.file = file;
    this.data = DEFAULTS;
    this.load();
  }
  load() {
    try {
      this.data = merge(DEFAULTS, JSON.parse(fs.readFileSync(this.file, 'utf8')));
    } catch (_) {
      this.data = merge(DEFAULTS, {});
      this.save();
    }
    return this.data;
  }
  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2), 'utf8');
  }
  update(patch) {
    this.data = merge(this.data, patch);
    this.save();
    return this.data;
  }
}

module.exports = { Config };
