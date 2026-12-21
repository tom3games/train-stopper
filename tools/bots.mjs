// 遊びの難しさを bot で測る。node tools/bots.mjs [回数]
// 何もしない／でたらめ／上手い人（全部見えていて真ん中で受ける）／0.3秒遅れの人（見えるのが遅く、狙いもぶれる）
import { play, summary, G } from '../js/game.js'

const N = +(process.argv[2] || 300)
function gauss(r) { return Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r()) }
function lcg(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 }

export const BOTS = {
  idle: () => () => 0,
  random: seed => { const r = lcg(seed * 7 + 3); let tx = 0, next = 0; return S => { if (S.t >= next) { tx = (r() * 2 - 1) * G.XMAX; next = S.t + 0.3 + r() * 0.6 } return tx } },
  good: () => S => { const f = S.flying().sort((a, b) => (a.tf - a.tw) - (b.tf - b.tw)); return f.length ? f[0].xL : S.mat.x },
  // 人の真似: 飛んだのが見えるのは 0.3 秒後。着地点の読みは ±0.45m ぶれる。指は 0.1 秒ほど遅れて付いてくる
  late: (seed, delay = 0.3, aim = 0.45) => {
    const r = lcg(seed * 13 + 5), noise = new Map(); let fx = 0
    return S => {
      const f = S.flying().filter(m => m.tw >= delay).sort((a, b) => (a.tf - a.tw) - (b.tf - b.tw))
      let tx = fx
      if (f.length) { const m = f[0]; const key = m.id + ':' + m.n + ':' + m.xL; if (!noise.has(key)) noise.set(key, gauss(r) * aim); tx = m.xL + noise.get(key) }
      fx += (tx - fx) * (1 - Math.exp(-1 / 60 / 0.1))
      return fx
    }
  },
}

export function measure(name, n = N, ...args) {
  const rs = []
  for (let s = 1; s <= n; s++) rs.push(summary(play(s, BOTS[name](s, ...args))))
  const ok = rs.filter(x => x.ok), avg = (a, k) => a.length ? Math.round(a.reduce((s, x) => s + x[k], 0) / a.length * 10) / 10 : '-'
  const why = {}; for (const x of rs) why[x.why] = (why[x.why] || 0) + 1
  return { bot: name + (args.length ? '(' + args.join(',') + ')' : ''), win: Math.round(ok.length / n * 100) + '%', t: avg(rs, 't'), tWin: avg(ok, 't'), stopWin: avg(ok, 'stop'), catches: avg(rs, 'catches'), best: avg(rs, 'best'), perfect: Math.round(rs.filter(x => x.perfect).length / n * 100) + '%', why }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const b of ['idle', 'random', 'good', 'late']) console.log(JSON.stringify(measure(b)))
  console.log(JSON.stringify(measure('late', N, 0.45, 0.6)))
}
