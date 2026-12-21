// 攻略の分布を見る（node tools/sim.mjs）
import { runAll, report, ROWS, layoutCost, canPlace } from '../js/sim.js'
import { ITEMS, ORDER } from '../js/items.js'
const fill = (types, start = 0, lanes = [0, 1, 2]) => { const L = []; let row = start; for (const t of types) { let ok = false; while (!ok && row < ROWS) { for (const ln of lanes) { if (!canPlace(L, t, row, ln)) { L.push({ type: t, row, lane: ln }); ok = true; break } } if (!ok) row++ } } return L }
const spam = (t, start = 0, lanes) => { const L = []; for (let r = start; r < ROWS; r++) for (const ln of (lanes || [0, 1, 2])) if (!canPlace(L, t, r, ln)) L.push({ type: t, row: r, lane: ln }); return L }
const rep = (n, t) => Array(n).fill(t)
export const PLANS = {
  nothing: [],
  mix_best: [['concrete', 12, 0], ['suction', 0, 2], ['glue', 3, 2], ['mattress', 4, 2], ['concrete', 12, 1], ['glue', 4, 0], ['glue', 0, 1], ['glue', 1, 1], ['glue', 0, 0], ['tire', 4, 1], ['tire', 6, 2]].map(([type, row, lane]) => ({ type, row, lane })),
  mattress10: fill(rep(10, 'mattress')),
  concrete12: spam('concrete'),
  concrete7: fill(rep(7, 'concrete')),
  oyaji50: spam('oyaji'),
  tire20: spam('tire'),
  balloon16: spam('balloon'),
  car7: spam('car'),
  tank11: spam('tank'),
  spring8: spam('spring'),
  suction14: spam('suction'),
  glue16: spam('glue'),
  magnet6: spam('magnet'),
  chute2_matt6: [...fill(rep(2, 'chute')), ...fill(rep(6, 'mattress'), 20)],
  spring_matt: [...fill(['spring']), ...fill(rep(8, 'mattress'), 3)],
  conc_matt: [...fill(rep(4, 'concrete')), ...fill(rep(6, 'mattress'), 4)],
  oyaji_conc: [...fill(rep(20, 'oyaji')), ...fill(rep(7, 'concrete'), 10)],
  rubber_chain: [...fill(['chain']), ...fill(['rubber']), ...fill(rep(7, 'mattress'), 3)],
  rocket_matt: [...fill(['rocket']), ...fill(rep(7, 'mattress'), 4)],
  fan_chute: [...fill(['chute', 'chute'], 0), ...fill(['fan', 'fan', 'fan'], 30), ...fill(rep(2, 'mattress'), 40)],
  magnet_glue: [...fill(rep(2, 'magnet')), ...fill(rep(6, 'glue'), 3), ...fill(rep(3, 'mattress'), 6)],
  spring_last: [...fill(rep(8, 'mattress')), ...fill(['spring'], 10)],
}
const pad = (s, n) => String(s).padEnd(n)
if (import.meta.url === 'file://' + process.argv[1]) {
  for (const [k, L] of Object.entries(PLANS)) {
    const S = runAll(L), r = report(S, L)
    console.log(pad(k, 14), pad(r.ok ? 'OK' : r.why, 9), 'cost', pad(layoutCost(L), 4), 'stop', pad(r.stop.toFixed(0), 4), 'v', pad(r.vLeft.toFixed(1), 5), 'dmg', pad(r.dmg.toFixed(0), 4), 'abs', pad(r.absorbed.toFixed(0), 4), 'score', pad(r.score, 5), 't', r.t.toFixed(1), 'top', r.top && r.top.type)
  }
}
