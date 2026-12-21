// 乱択で配置を探し、1種類だけの最高点と混ぜた最高点を比べる（node tools/search.mjs 3000）
import { runAll, report, canPlace, ROWS } from '../js/sim.js'
import { ORDER } from '../js/items.js'
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
const N = +(process.argv[2] || 2000), best = {}
for (let i = 0; i < N; i++) {
  const kinds = 1 + Math.floor(rnd() * 3), types = Array.from({ length: kinds }, () => ORDER[Math.floor(rnd() * ORDER.length)])
  const L = []; const maxRow = 2 + Math.floor(rnd() * 30)
  for (let k = 0; k < 40; k++) { const t = types[Math.floor(rnd() * kinds)], r = Math.floor(rnd() * maxRow), l = Math.floor(rnd() * 3); if (!canPlace(L, t, r, l)) L.push({ type: t, row: r, lane: l }) }
  const rep = report(runAll(L), L); if (!rep.ok) continue
  const key = [...new Set(L.map(p => p.type))].sort().join('+')
  if (!best[key] || rep.score > best[key].score) best[key] = { score: rep.score, stop: Math.round(rep.stop), dmg: Math.round(rep.dmg), used: rep.used }
}
const rows = Object.entries(best).sort((a, b) => b[1].score - a[1].score)
console.log(rows.slice(0, 15).map(([k, v]) => `${v.score}  ${k}  stop${v.stop} dmg${v.dmg} used${v.used}`).join('\n'))
const single = rows.filter(([k]) => !k.includes('+')); console.log('\nsingle best:', single.slice(0, 5).map(([k, v]) => k + ' ' + v.score).join(', '))
