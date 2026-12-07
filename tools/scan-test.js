const path = require('path');
const os = require('os');
const { Scanner } = require('../src/scanner');
const { claudeProvider, codexProvider, antigravityProvider } = require('../src/providers');
const { buildSnapshot } = require('../src/aggregate');
const { Config } = require('../src/config');
(async () => {
  const dir = process.argv[2] || path.join(os.tmpdir(), 'jmonitor-test');
  const cfg = new Config(path.join(dir, 'config.json')).data;
  const sc = new Scanner([claudeProvider(cfg), codexProvider(cfg), antigravityProvider(cfg)], path.join(dir, 'scan-cache.json'));
  let t = Date.now();
  await sc.scan();
  console.log('scan ms', Date.now() - t);
  t = Date.now();
  const snap = buildSnapshot(sc.collect(), cfg);
  console.log('agg ms', Date.now() - t, 'events', snap.eventCount);
  for (const p of Object.values(snap.providers)) {
    console.log(p.id, 'today tok', p.today.tok, 'cost$', p.today.cost.toFixed(2), 'hit', p.today.hit.toFixed(2),
      '| 5h', p.fiveHour.pct.toFixed(1) + '%', '$' + p.fiveHour.cost.toFixed(2), p.fiveHour.resetAt && new Date(p.fiveHour.resetAt).toLocaleString(), p.fiveHour.official ? 'official' : 'est',
      '| wk', p.week.pct.toFixed(1) + '%', '$' + p.week.cost.toFixed(2), p.week.resetAt && new Date(p.week.resetAt).toLocaleString(),
      '| models', p.models.map(m => m.label + ':' + m.tok).join(', '));
  }
  console.log('bg', JSON.stringify(snap.background.today), JSON.stringify(snap.background.byKind));
  console.log('sessions', snap.sessions.slice(0, 6).map(s => `${s.provider}|${s.title}|${s.kind}|${s.tok}`).join('\n'));
  console.log('days', Object.keys(snap.calendar).length, Object.entries(snap.calendar).slice(-5).map(([k, v]) => k + ':$' + v.total.cost.toFixed(1)).join(' '));
})();
