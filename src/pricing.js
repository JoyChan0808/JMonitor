// 价格表：美元 / 百万 token。可在 config.json 的 pricing 中覆盖或追加。
// match 为模型名中的关键字（小写，按顺序匹配，先命中先用）。
const DEFAULT_PRICING = [
  // Claude（官方 API 价格用于费用展示；cacheReadQuota 为订阅限额实际权重，按历史官方样本拟合约 0.6× 缓存读价）
  { match: 'opus-5-5', label: 'Opus 5.5', input: 4, output: 20, cacheRead: 0.2, cacheReadQuota: 0.12, cacheWrite: 5 },
  { match: 'opus-5', label: 'Opus 5', input: 5, output: 25, cacheRead: 0.5, cacheReadQuota: 0.3, cacheWrite: 6.25 },
  { match: 'opus-4', label: 'Opus 4.x', input: 5, output: 25, cacheRead: 0.5, cacheReadQuota: 0.3, cacheWrite: 6.25 },
  { match: 'sonnet-5', label: 'Sonnet 5.x', input: 2, output: 10, cacheRead: 0.1, cacheReadQuota: 0.06, cacheWrite: 2.5 },
  { match: 'sonnet', label: 'Sonnet', input: 3, output: 15, cacheRead: 0.3, cacheReadQuota: 0.18, cacheWrite: 3.75 },
  { match: 'haiku-5', label: 'Haiku 5.5', input: 0.1, output: 0.5, cacheRead: 0.01, cacheReadQuota: 0.006, cacheWrite: 0.125 },
  { match: 'haiku', label: 'Haiku', input: 1, output: 5, cacheRead: 0.1, cacheReadQuota: 0.06, cacheWrite: 1.25 },
  { match: 'fable', label: 'Fable', input: 8, output: 40, cacheRead: 0.2, cacheReadQuota: 0.12, cacheWrite: 10 },
  // OpenAI / Codex（官方 API 价格；超 272K 上下文时输入/缓存 2×、输出 1.5×）
  { match: 'gpt-6.3', label: 'GPT-6.3 Astra', input: 8, output: 40, cacheRead: 0.4, cacheWrite: 10, longCtx: 272000 },
  { match: 'gpt-6.2', label: 'GPT-6.2 Sol', input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5, longCtx: 272000 },
  { match: 'gpt-6', label: 'GPT-6.x', input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5, longCtx: 272000 },
  { match: 'gpt-5', label: 'GPT-5.x', input: 1.25, output: 10, cacheRead: 0.125, cacheWrite: 1.25 },
  { match: 'gpt', label: 'GPT', input: 1.25, output: 10, cacheRead: 0.125, cacheWrite: 1.25 },
  // Gemini / Antigravity（按本机账本反推：Hydrogen 约 $1.5 / $7.5）
  { match: 'hydrogen', label: 'Gemini 4 Hydrogen', input: 1.5, output: 7.5, cacheRead: 0.15, cacheWrite: 1.5 },
  { match: 'gemini', label: 'Gemini', input: 1.5, output: 7.5, cacheRead: 0.15, cacheWrite: 1.5 },
  { match: '', label: '其他', input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 },
];

function makePricer(overrides) {
  const table = [...(overrides || []), ...DEFAULT_PRICING];
  const memo = new Map();
  function find(model) {
    const m = String(model || '').toLowerCase();
    if (memo.has(m)) return memo.get(m);
    const p = table.find((r) => m.includes(r.match)) || DEFAULT_PRICING[DEFAULT_PRICING.length - 1];
    memo.set(m, p);
    return p;
  }
  function cost(ev) {
    const p = find(ev.m);
    const cw = ev.cw || 0;
    const cw1 = Math.min(cw, ev.cw1 || 0);
    const cw5 = Math.max(0, cw - cw1);
    const cw1Price = p.cacheWrite1h !== undefined ? p.cacheWrite1h : p.input * 2;
    const promptTok = ev.ctx > 0 ? ev.ctx : (ev.i || 0) + (ev.cr || 0) + cw;
    const isLong = !!(p.longCtx && promptTok > p.longCtx);
    const inMul = isLong ? 2 : 1;
    const outMul = isLong ? 1.5 : 1;
    return (
      ((ev.i * p.input + ev.cr * p.cacheRead + cw5 * p.cacheWrite + cw1 * cw1Price) * inMul +
        ev.o * p.output * outMul) /
      1e6
    );
  }
  // 订阅限额等值成本：使用 cacheReadQuota（若模型定义了限额专用缓存读权重）
  function quotaCost(ev) {
    const p = find(ev.m);
    const cw = ev.cw || 0;
    const cw1 = Math.min(cw, ev.cw1 || 0);
    const cw5 = Math.max(0, cw - cw1);
    const cw1Price = p.cacheWrite1h !== undefined ? p.cacheWrite1h : p.input * 2;
    const crPrice = p.cacheReadQuota !== undefined ? p.cacheReadQuota : p.cacheRead;
    return (
      (ev.i * p.input + ev.o * p.output + ev.cr * crPrice + cw5 * p.cacheWrite + cw1 * cw1Price) / 1e6
    );
  }
  // 缓存命中节省的钱：如果这些缓存读按原价输入计费要多花多少
  function cacheSaving(ev) {
    const p = find(ev.m);
    return (ev.cr * (p.input - p.cacheRead)) / 1e6;
  }
  return { find, cost, quotaCost, cacheSaving };
}

module.exports = { makePricer, DEFAULT_PRICING };
