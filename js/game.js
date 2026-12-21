// 遊びの計算（DOM なし。ブラウザと node の bot で同じ物を回す）
// 列車の前で6人のおっさんが押して減速させる。力尽きた人から手前（カメラ側）へ飛んでくる。
// 画面下のマットレスで受けると列車へ打ち返され、ぶつかって減速させてからまた押す。取り逃すと退場。
// 飛ぶ軌道と着地点はここで決める（物理の正確さより拾いやすさ）。見た目の手足だけ Rapier に任せる。
// 位置は列車の鼻先から手前への距離 d と横 x（m）。1回の step は 1/60 秒
export const G = {
  END: 300,              // 赤い線までの距離
  V0: 80 / 3.6,          // 最初の速さ
  ENG: 0.34,             // 暴走の加速（m/s²。押す人がいないと速くなる）
  PUSH: 0.12,            // 1人が押す減速（m/s²）
  LOWV: 8, LOWK: 1.3,    // 遅い列車ほど押す力が増える（V<LOWV で最大 1+LOWK 倍）
  N: 6,
  SLOTS: [-1.35, -0.81, -0.27, 0.27, 0.81, 1.35],
  DMAT: 5.5,              // マットレスの面（鼻先から手前へ）
  MATW: 2.2,             // マットレスの幅
  BODY: 0.22,            // 人の半幅（端で受けられる余り）
  XMAX: 2.8,             // マットレスの中心が動ける範囲
  MATV: 12,              // マットレスの最高速（m/s）
  LAND: 2.8,             // 着地点の横の範囲
  QK: 0.9, QP: 1,         // 受けた位置の良さ q = 1 - QK*(ずれ/幅)^QP
  SLAM: 1.03,            // 真ん中で受けて戻った時の減速（m/s）
  HOLD: [2.4, 4.2],      // 満タンから力尽きるまで（秒。速いほど短い）
  WARN: 0.5,             // 足が滑ってから飛ぶまで
  TF: [0.95, 0.012, 0.65], // 飛ぶ時間（速いほど短い: TF0 - V*TF1、最短 TF2）
  TR: 0.6,             // 打ち返されて列車へ戻るまで
  SURGE_X: 0.5,          // 山場（列車がぐっと加速して数人が同時に飛ぶ）が起きる位置（END の割合）
  SURGE_A: 1.4, SURGE_T: 1.0,
  TMAX: 90,
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
// 種つきの乱数（同じ種なら毎回同じ流れ）
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 } }

// 飛んでいる人の位置（列車の鼻先が原点。d は手前へ、y は高さ）
// 押している所 (x0, d0) から マットレスの面 (xL, DMAT) へ放物線。高さの頂点は h
export function flyPos(m, u, out = {}) {
  const k = clamp(u, 0, 1.6)
  out.x = m.x0 + (m.xL - m.x0) * k
  out.d = m.d0 + (G.DMAT - m.d0) * k
  out.y = 1.25 + 4 * m.h * k * (1 - k) + (k > 1 ? -(k - 1) * 3 : 0)
  return out
}
// 打ち返されて戻る途中（マットレスの面 → 自分の場所）
export function backPos(m, u, out = {}) {
  const k = clamp(u, 0, 1), sx = G.SLOTS[m.slot]
  out.x = m.xL + (sx - m.xL) * k
  out.d = G.DMAT + (0.75 - G.DMAT) * k
  out.y = 1.25 + 4 * (0.9 + m.q * 0.8) * k * (1 - k)
  return out
}

export function createGame(seed = 1) {
  const r = rng(seed)
  const S = {
    t: 0, X: 0, V: G.V0, a: 0, done: null, seed,
    mat: { x: 0, v: 0 },
    men: G.SLOTS.map((x, i) => ({ id: i, slot: i, st: 'push', stam: 0.5 + 0.5 * r(), hold: G.HOLD[0] + (G.HOLD[1] - G.HOLD[0]) * r(), tw: 0, x0: x, d0: 0.75, xL: 0, tf: 1, h: 2, q: 0, edge: false, n: 0 })),
    catches: 0, misses: 0, streak: 0, best: 0, centers: 0, edges: 0, surge: 0, surgeT: -1, maxV: G.V0, ev: [],
  }
  S.men[0].stam = 0.32; S.men[3].stam = 0.55     // 最初の1人は2秒ほどで飛ぶ
  const ev = (type, o = {}) => S.ev.push({ type, t: S.t, ...o })
  const live = () => S.men.filter(m => m.st !== 'out')
  const pushing = () => S.men.filter(m => m.st === 'push' || m.st === 'warn')
  // 着地点: 今のマットレスから少し離れた所（動かさないと受けられない）。同時に飛んでいる人とは重ねすぎない
  function pickLand() {
    for (let k = 0; k < 12; k++) {
      const x = (r() * 2 - 1) * G.LAND
      if (Math.abs(x - S.mat.x) < 1.0 && k < 10) continue
      if (S.men.some(o => o.st === 'fly' && Math.abs(o.xL - x) < 0.5) && k < 10) continue
      return x
    }
    return (r() * 2 - 1) * G.LAND
  }
  function launch(m, xL, tf) {
    m.st = 'fly'; m.tw = 0; m.x0 = G.SLOTS[m.slot]; m.d0 = 0.75
    m.xL = xL ?? pickLand()
    m.tf = tf ?? clamp(G.TF[0] - S.V * G.TF[1], G.TF[2], G.TF[0]) + r() * 0.15
    // 上手い人なら必ず間に合う間隔にする（同時に着くなら近くに落として2人まとめて受けられるように）
    if (xL == null) for (let k = 0; k < 4; k++) {
      let bad = null
      for (const o of S.men) { if (o === m || o.st !== 'fly') continue; const need = Math.abs(m.xL - o.xL) / G.MATV + 0.12; if (Math.abs((m.tf) - (o.tf - o.tw)) < need && Math.abs(m.xL - o.xL) > 0.6) bad = o }
      if (!bad) break
      if (r() < 0.35) m.xL = clamp(bad.xL + (r() - 0.5) * 0.9, -G.LAND, G.LAND)
      else m.tf = (bad.tf - bad.tw) + Math.abs(m.xL - bad.xL) / G.MATV + 0.15
    }
    m.h = 1.2 + r() * 1.6
    ev('blow', { id: m.id, x: m.xL, tf: m.tf })
  }
  function step(targetX = S.mat.x) {
    const dt = 1 / 60
    S.t += dt
    // マットレス（最高速つき）
    const tx = clamp(targetX, -G.XMAX, G.XMAX), dx = tx - S.mat.x, mv = G.MATV * dt
    S.mat.v = Math.abs(dx) <= mv ? dx / dt : Math.sign(dx) * G.MATV
    S.mat.x = Math.abs(dx) <= mv ? tx : S.mat.x + Math.sign(dx) * mv
    // 列車
    if (!S.done || !S.done.ok) {
      let a = G.ENG
      if (S.surgeT >= 0 && S.t - S.surgeT < G.SURGE_T) a += G.SURGE_A
      if (!S.done) { const f = 1 + G.LOWK * Math.max(0, 1 - S.V / G.LOWV); a -= pushing().length * G.PUSH * f }
      S.a = a
      S.V = Math.max(0, S.V + a * dt)
      S.X += S.V * dt
      S.maxV = Math.max(S.maxV, S.V)
    }
    if (!S.done && S.V <= 0) { S.V = 0; S.done = { ok: true, why: 'stopped' }; ev('stop') }
    if (!S.done && S.X >= G.END) { S.done = { ok: false, why: 'overrun' }; ev('overrun') }
    // 山場: 半分を過ぎたら列車がぐっと押し込み、押している人の2〜3人が同時に違う向きへ飛ぶ
    if (!S.done && !S.surge && S.X >= G.END * G.SURGE_X) {
      S.surge = 1; S.surgeT = S.t
      const ps = pushing().sort((a, b) => Math.abs(G.SLOTS[b.slot]) - Math.abs(G.SLOTS[a.slot]))
      const n = Math.min(ps.length, ps.length >= 4 ? 3 : 2)
      const side = r() < 0.5 ? -1 : 1
      const xs = [side * (2.2 + r() * 0.9), -side * (2.0 + r() * 0.9), (r() - 0.5) * 0.8]
      for (let k = 0; k < n; k++) launch(ps[k], xs[k], 0.95 + k * 0.5)
      ev('surge', { n })
    }
    // 人
    for (const m of S.men) {
      if (m.st === 'push') {
        if (S.done) continue
        m.stam -= dt / m.hold * (0.45 + S.V / 22)
        if (m.stam <= 0) { m.st = 'warn'; m.tw = G.WARN; ev('warn', { id: m.id }) }
      } else if (m.st === 'warn') {
        if (S.done && S.done.ok) { m.st = 'push'; continue }
        m.tw -= dt; if (m.tw <= 0) launch(m)
      } else if (m.st === 'fly') {
        m.tw += dt
        if (m.tw >= m.tf) {
          const off = Math.abs(m.xL - S.mat.x), lim = G.MATW / 2 + G.BODY
          if (off <= lim) {
            m.q = 1 - G.QK * (off / lim) ** G.QP; m.edge = off > G.MATW / 2 * 0.75
            m.st = 'back'; m.tw = 0; m.n++
            S.catches++; S.streak++; S.best = Math.max(S.best, S.streak); if (m.edge) S.edges++; else if (off < 0.35) S.centers++
            ev('catch', { id: m.id, q: m.q, off: (m.xL - S.mat.x), edge: m.edge })
          } else {
            m.st = 'out'; m.tw = 0; S.misses++; S.streak = 0
            ev('miss', { id: m.id, off: (m.xL - S.mat.x), graze: off < lim + 0.5 })
            if (!S.done && !live().length) { S.done = { ok: false, why: 'allout' }; ev('allout') }
          }
        }
      } else if (m.st === 'back') {
        m.tw += dt
        if (m.tw >= G.TR) {
          m.st = 'push'; m.tw = 0
          const dv = S.done ? 0 : Math.min(S.V, G.SLAM * m.q * (0.75 + Math.min(1, S.V / G.V0) * 0.25))
          S.V -= dv; m.stam = 0.65 + 0.35 * m.q
          ev('slam', { id: m.id, q: m.q, dv })
          if (!S.done && S.V <= 0) { S.V = 0; S.done = { ok: true, why: 'stopped' }; ev('stop') }
        }
      }
    }
    if (!S.done && S.t >= G.TMAX) { S.done = { ok: false, why: 'overrun' }; ev('overrun') }
    if (S.done && !S.snap) S.snap = { X: S.X, V: S.V, t: S.t, catches: S.catches, best: S.best, misses: S.misses, live: live().length, centers: S.centers }
  }
  S.step = step
  S.live = () => live().length
  S.flying = () => S.men.filter(m => m.st === 'fly')
  return S
}

// 結果の数字
export function summary(S) {
  const ok = !!(S.done && S.done.ok)
  const n = S.snap || S
  // 止まった（決まった）瞬間の数字。その後に飛んでいる人の受け損ねは数えない
  const c = S.snap || { catches: S.catches, best: S.best, misses: S.misses, live: S.live(), centers: S.centers }
  return { ok, why: S.done ? S.done.why : 'overrun', stop: Math.round(n.X), t: Math.round(n.t * 10) / 10, kmh: Math.round(n.V * 3.6), catches: c.catches, best: c.best, misses: c.misses, left: c.live, perfect: ok && c.misses === 0, centers: c.centers }
}
// 最後まで回す（bot 用）。ctrl(S) → マットレスの狙う x
export function play(seed, ctrl, max = 60 * G.TMAX + 10) {
  const S = createGame(seed)
  for (let i = 0; i < max && !S.done; i++) S.step(ctrl(S))
  return S
}
