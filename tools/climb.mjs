// 山登りで最高点を探す。node tools/climb.mjs [type|all] [iters]
import { runAll, report, canPlace, ROWS } from '../js/sim.js'
import { ORDER } from '../js/items.js'
export function climb(types, iters = 1500, seed0 = 1) {
  let seed = seed0; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
  const pick = a => a[Math.floor(rnd() * a.length)]
  const val = L => { const r = report(runAll(L), L); return r.ok ? r.score : -r.vLeft * 10 - (r.why === 'wreck' ? 500 : 0) }
  let L = [], best = val(L)
  for (let i = 0; i < iters; i++) {
    const N = JSON.parse(JSON.stringify(L)), m = rnd()
    if (m < 0.4 || !N.length) { const t = pick(types), r = Math.floor(rnd() * 20), l = Math.floor(rnd() * 3); if (canPlace(N, t, r, l)) continue; N.push({ type: t, row: r, lane: l }) }
    else if (m < 0.6) N.splice(Math.floor(rnd() * N.length), 1)
    else if (m < 0.85) { const k = Math.floor(rnd() * N.length), p = N[k], r = Math.max(0, Math.min(ROWS - 1, p.row + Math.floor(rnd() * 7) - 3)), l = Math.floor(rnd() * 3); if (canPlace(N, p.type, r, l, k)) continue; p.row = r; p.lane = l }
    else { const k = Math.floor(rnd() * N.length), t = pick(types); const o = N[k].type; N[k].type = t; if (canPlace(N, t, N[k].row, N[k].lane, k)) { continue } }
    const v = val(N); if (v >= best) { best = v; L = N }
  }
  return { best: Math.round(best), L }
}
if (import.meta.url === 'file://' + process.argv[1]) {
  const arg = process.argv[2] || 'all', it = +(process.argv[3] || 1500)
  const sets = arg === 'singles' ? ORDER.map(t => [t]) : [arg === 'all' ? ORDER : arg.split(',')]
  for (const s of sets) { let top = null; for (const sd of [1, 2, 3]) { const r = climb(s, it, sd); if (!top || r.best > top.best) top = r } const m = {}; for (const p of top.L) m[p.type] = (m[p.type] || 0) + 1; console.log((s.length > 3 ? 'all' : s.join(',')).padEnd(14), top.best, JSON.stringify(m)) }
}
