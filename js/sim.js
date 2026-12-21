// 列車と道具の物理（DOM なし。ブラウザと node の検査で同じ物を回す）
// 列車はレールに縛られて前後にだけ動く（3両を連結器のばねでつなぐ）。減速は道具から列車にかかる力だけで起きる。
// 外から別に速さを削る処理は無い（二重に引かない）。1回の step は 1/60 秒で、中を 10 回に刻む。倍速は step を呼ぶ回数だけで変える
import { ITEMS } from './items.js'

export const RULES_VERSION = 3
export const TRACK = { end: 300, placeMin: 20, placeMax: 290, cell: 5, lanes: 3, laneW: 1.6, v0: 150 / 3.6, budget: 100, timeLimit: 45 }
export const CAR = { n: 3, m: 10000, len: 20, gap: 0.6 }
const M = CAR.n * CAR.m, G = 9.8
export const E0 = 0.5 * M * TRACK.v0 * TRACK.v0
export const U = E0 / 100                  // 吸収量の単位（最初の運動エネルギー＝100）
const SUB = 10, H = 1 / 60 / SUB
const KC = 6e6, CC = 3.5e5, ROLL = 0.3    // 連結器のばね・減衰、転がり抵抗（m/s²）
const clamp = (v, a, b) => v < a ? a : v > b ? b : v

export const cellX = row => TRACK.placeMin + row * TRACK.cell
export const ROWS = Math.round((TRACK.placeMax - TRACK.placeMin) / TRACK.cell) + 1

export function layoutCost(layout) { return layout.reduce((s, p) => s + ITEMS[p.type].cost, 0) }

// 積める（同じマスに重ねられる）のは、つぶれる物とおっさん。下になれるのはつぶれる物だけ。3段まで
export const STACK_MAX = 3
const stackable = t => ITEMS[t].kind === 'crush' || ITEMS[t].kind === 'person'
export const stackAt = (layout, row, lane, ignoreIdx = -1) => layout.filter((p, i) => i !== ignoreIdx && p.row === row && p.lane === lane).sort((a, b) => (a.lvl || 0) - (b.lvl || 0))
// マスごとに段を 0,1,2… に詰め直す（下の物を撤去・移動したら上が落ちる）。つぶれる物を下に寄せる
export function normalize(layout) {
  const cells = new Map()
  for (const p of layout) { const k = p.row + ':' + p.lane; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p) }
  for (const arr of cells.values()) {
    arr.sort((a, b) => ((ITEMS[a.type].kind === 'crush' ? 0 : 1) - (ITEMS[b.type].kind === 'crush' ? 0 : 1)) || ((a.lvl || 0) - (b.lvl || 0)))
    arr.forEach((p, i) => { p.lvl = i })
  }
  return layout
}

// 置けるか（理由つき）。layout は {type,row,lane,lvl} の配列。置くのはそのマスの一番上
export function canPlace(layout, type, row, lane, ignoreIdx = -1) {
  const def = ITEMS[type]
  if (row < 0 || row >= ROWS || lane < 0 || lane >= TRACK.lanes) return 'range'
  const st = stackAt(layout, row, lane, ignoreIdx)
  if (st.length) {
    if (!stackable(type) || st.length >= STACK_MAX) return 'taken'
    const top = st[st.length - 1]
    if (ITEMS[top.type].kind !== 'crush') return 'taken'
  }
  const cost = layoutCost(layout.filter((_, i) => i !== ignoreIdx)) + def.cost
  if (cost > TRACK.budget) return 'budget'
  if (def.max && layout.filter((p, i) => i !== ignoreIdx && p.type === type).length >= def.max) return 'max'
  return null
}
export const nextLvl = (layout, row, lane, ignoreIdx = -1) => stackAt(layout, row, lane, ignoreIdx).length

export function createSim(layout) {
  const cars = []
  for (let i = 0; i < CAR.n; i++) cars.push({ x: -i * (CAR.len + CAR.gap), v: TRACK.v0, f: 0 })
  const items = layout.map((p, id) => {
    const d = ITEMS[p.type]
    const lvl = p.lvl || 0
    return { id, type: p.type, kind: d.kind, def: d, lane: p.lane, row: p.row, lvl, mul: 1, x: cellX(p.row) + 0.4, state: 'idle', c: 0, E: 0, t: 0, F: 0, pos: cellX(p.row) + 0.4, slack: d.slack || 0, plast: 0 }
  })
  const S = {
    t: 0, cars, items, dmg: 0, events: [], done: null, hold: 0, xmax: 0, vmax: TRACK.v0, laneF: [0, 0, 0], decel: 0, lastV: TRACK.v0, steps: 0,
    get X() { return cars[0].x }, get V() { return cars[0].v },
    lineV: null,
  }
  const ev = (type, it, extra) => S.events.push({ t: S.t, type, id: it ? it.id : -1, item: it ? it.type : null, lane: it ? it.lane : -1, x: cars[0].x, v: cars[0].v, ...extra })
  const absorb = (it, dE) => {
    if (dE <= 0) return
    it.E += dE
    const hard = it.def.hard || 0
    S.dmg += hard * (dE / U) * (0.4 + 0.6 * clamp(Math.abs(cars[0].v) / TRACK.v0, 0, 1))
  }
  // 積んだ物は下から順に働く。下の物がつぶれ切る（押されて滑る・外れる）までは上は待つ
  const below = it => it.lvl > 0 && S.items.some(o => o !== it && o.row === it.row && o.lane === it.lane && o.lvl < it.lvl && (o.state === 'idle' || o.state === 'active'))
  const eject = (it, why) => { if (it.state === 'spent') return; it.state = 'spent'; ev('eject', it, { why: why || it.def.eject || 'flop' }) }

  function sub() {
    const f = cars[0], X = f.x, v = f.v, push = clamp(v / 0.3, 0, 1)
    for (const c of cars) c.f = 0
    S.laneF[0] = S.laneF[1] = S.laneF[2] = 0
    const front = [X, X, X]
    const thick = new Map()
    for (const it of S.items) if (it.state === 'plow' && it.lane >= 0) { const k = it.lane * 1000 + it.row, th = Math.max(0.3, it.def.len - it.def.stroke) * 0.6; thick.set(k, Math.max(thick.get(k) || 0, th)) }
    for (const [k, th] of thick) front[Math.floor(k / 1000)] += th
    S.front = front
    for (const it of S.items) {
      if (it.state === 'spent') continue
      const d = it.def
      let F = 0
      if (it.kind === 'crush' || (it.kind === 'field' && d.field === 'fan' && front[it.lane] >= it.x)) {
        const Xl = front[it.lane]
        if (it.state === 'plow') {
          // 押されて一緒に滑る（床をこすって吸収）。吸収しきったら外れる
          F = d.Fp * push * it.mul; absorb(it, F * Math.max(0, v) * H); it.pos = Xl
          if (it.E >= it.cap) { F = 0; eject(it, d.eject) }
        } else if (Xl > it.x + it.c) {
          if (it.state === 'idle') { if (below(it)) continue; it.state = 'active'; const f = clamp(v / TRACK.v0, 0, 1); it.cap = d.cap * U * ((d.slow ?? 1.15) + ((d.fast ?? 1) - (d.slow ?? 1.15)) * f) * it.mul; if (it.lvl) { it.x = Xl - it.c; } ev('hit', it) }
          const nc = Xl - it.x
          const Fy = (d.Fy0 + (d.Fy1 - d.Fy0) * clamp(nc / d.stroke, 0, 1)) * push * it.mul
          absorb(it, Fy * Math.max(0, nc - it.c)); it.c = nc; F = Fy
          if (it.c >= d.stroke) {
            if (d.Fp && it.E < it.cap) { it.state = 'plow'; it.pos = Xl; ev(d.burstAt === 'crush' ? 'burst' : 'plow', it) }
            else { F = 0; eject(it, d.field === 'fan' ? 'smash' : d.eject) }
          }
        }
      } else if (it.kind === 'spring') {
        const Xs = front[it.lane]
        if (Xs > it.x) {
          if (it.state === 'idle') { it.state = 'active'; const f = clamp(v / TRACK.v0, 0, 1); it.cap = d.cap * U * (1.15 + ((d.fast ?? 1) - 1.15) * f); ev('hit', it) }
          const nc = Xs - it.x, dc = nc - it.c
          if (dc >= 0) { F = d.k * nc; absorb(it, F * dc * (1 - d.back)); it.store = (it.store || 0) + F * dc * d.back }
          else { F = d.back * d.k * nc; it.store = Math.max(0, (it.store || 0) + F * dc); if (v < -0.05 && it.c > 0.05 && !it.boing) { it.boing = 1; ev('rebound', it) } }
          it.c = nc
          if (it.c >= d.stroke) { absorb(it, it.store || 0); it.store = 0; F = 0; eject(it, 'launch'); S.dmg += 4 * clamp(v / TRACK.v0, 0, 1) }
        } else if (it.c > 0) { it.c = 0; it.store = 0 }
      } else if (it.kind === 'person') {
        if (it.state === 'idle' && front[it.lane] >= it.x && !below(it)) { it.state = 'active'; it.t = 0; it.cap = d.cap * U * (1 + clamp((d.vLow - v) / d.vLow, 0, 1) * (d.lowMul - 1)) * it.mul; ev('hit', it) }
        if (it.state === 'active') {
          it.t += H; it.pos = front[it.lane]
          // 踏ん張る: 吸える量は同じで、速いほど力を抑えて最低 tmin 秒は粘る（すぐ飛ばされない）
          F = Math.min(d.F, it.cap / (Math.max(1, v) * d.tmin)) * clamp(it.t / 0.15, 0, 1) * push
          absorb(it, F * Math.max(0, v) * H)
          if (it.E >= it.cap || (it.t >= d.tmax && Math.abs(v) > 1.5)) { F = 0; eject(it, 'net') }
        }
      } else if (it.kind === 'field') {
        if (d.field === 'glue' && X >= it.x && X <= it.x + d.range) { if (it.state === 'idle') { it.state = 'active'; ev('hit', it) } F = d.c * v; absorb(it, F * v * H) }
        else if (d.field === 'glue' && it.state === 'active' && X > it.x + d.range) { it.state = 'spent'; ev('peel', it) }
        if (d.field === 'magnet' && Math.abs(X - (it.x + 1)) < d.range) { if (it.state === 'idle') { it.state = 'active'; ev('hit', it) } F = d.c * v; absorb(it, F * v * H) }
        else if (d.field === 'magnet' && it.state === 'active' && X > it.x + 1 + d.range) { it.state = 'spent' }
        if (d.field === 'fan' && X >= it.x - d.range && X < it.x) { if (it.state === 'idle') { it.state = 'active'; ev('wind', it) } F = d.F * clamp(Math.abs(v) / 1, 0, 1) * Math.sign(v || 1); absorb(it, F * v * H) }
      } else if (it.kind === 'chute') {
        if (it.state === 'idle' && X >= it.x) { it.state = 'active'; it.t = 0; ev('deploy', it) }
        if (it.state === 'active') {
          it.t += H
          let w = 0
          for (const o of S.items) if (o.type === 'fan' && o.state !== 'spent' && X >= o.x - o.def.range && X < o.x) w = Math.max(w, o.def.wind)
          const vr = v + w * clamp(v / 2, 0, 1)
          const Fd = d.cd * clamp(it.t / d.open, 0, 1) * vr * Math.abs(vr)
          cars[CAR.n - 1].f -= Fd; absorb(it, Fd * v * H); it.F = Fd
        }
        continue
      } else if (it.kind === 'rocket') {
        if (it.state === 'idle' && X >= it.x) { it.state = 'active'; it.t = 0; ev('ignite', it) }
        if (it.state === 'active') {
          it.t += H
          const Fr = d.thrust; f.f -= Fr; absorb(it, Fr * v * H); it.F = Fr
          if (it.t >= d.burn) { it.state = 'spent'; it.F = 0; ev('burnout', it) }
        }
        continue
      } else if (it.kind === 'tether') {
        if (it.state === 'idle' && X >= it.x) { it.state = 'active'; ev('attach', it) }
        if (it.state === 'active') {
          const s = X - it.x - it.slack, ds = s - (it.s || 0)
          if (s > 0) {
            let T = d.k * s
            if (d.plastic && T > d.plastic) { const over = (T - d.plastic) / d.k; it.slack += over; it.plast += over; T = d.plastic; absorb(it, T * over) }
            if (ds >= 0) { absorb(it, T * ds * (1 - d.back)); it.store = (it.store || 0) + T * ds * d.back; F = T }
            else { F = (d.back || 0.01) * T; it.store = Math.max(0, (it.store || 0) + F * ds) }
            if (T >= d.breakF || it.plast > (d.plastMax || 4)) { absorb(it, it.store || 0); it.store = 0; it.state = 'spent'; F = 0; ev('snap', it); S.dmg += it.type === 'chain' ? 3 : 1 }
          }
          it.s = Math.max(0, s)
        }
        it.F = F; f.f -= F
        continue
      }
      // 列車の鼻先の道具（つぶれる物・ばね・おっさん）が同じ列の次の物とぶつかったら、おっさんは押し出される
      it.F = F
      if (F && it.lane >= 0) S.laneF[it.lane] += F
      f.f -= F
    }
    // おっさんが前の道具とはさまれたら外へ
    for (const it of S.items) if (it.kind === 'person' && it.state === 'active') {
      for (const o of S.items) if (o !== it && o.lane === it.lane && o.row !== it.row && o.state === 'active' && (o.kind === 'crush' || o.kind === 'spring')) { eject(it, 'squeeze'); break }
    }
    // 連結器と転がり抵抗
    for (let i = 0; i < CAR.n - 1; i++) {
      const a = cars[i], b = cars[i + 1], dx = (a.x - b.x) - (CAR.len + CAR.gap), dv = a.v - b.v
      const Fc = KC * dx + CC * dv
      a.f -= Fc; b.f += Fc
    }
    for (const c of cars) c.f -= ROLL * CAR.m * clamp(c.v / 0.05, -1, 1)
    for (const c of cars) { c.v += c.f / CAR.m * H; c.x += c.v * H }
    S.t += H
  }

  S.step = function () {
    if (S.done) return
    const v0 = (cars[0].v + cars[1].v + cars[2].v) / 3
    for (let i = 0; i < SUB; i++) sub()
    S.steps++
    S.decel = (v0 - (cars[0].v + cars[1].v + cars[2].v) / 3) * 60
    const X = cars[0].x, V = cars.reduce((s, c) => s + c.v, 0) / CAR.n
    S.vc = V
    S.xmax = Math.max(S.xmax, X)
    if (S.dmg >= 100) { S.dmg = 100; return finish(false, 'wreck') }
    if (X >= TRACK.end) { S.lineV = V; return finish(false, 'overrun') }
    S.back = V < -3 ? (S.back || 0) + 1 / 60 : 0
    if (S.back > 0.4 || S.xmax - X > 15) return finish(false, 'rebound')
    const still = cars.every(c => Math.abs(c.v) < 0.3)
    if (still && reboundE() < 0.5 * U) { S.hold += 1 / 60; if (S.hold >= 1.5) return finish(true, 'stopped') } else S.hold = 0
    if (S.t >= TRACK.timeLimit) return finish(false, 'timeout')
  }
  function reboundE() { let e = 0; for (const it of S.items) if (it.state === 'active' && (it.kind === 'spring' || it.kind === 'tether')) e += it.store || 0; return e }
  S.reboundE = reboundE
  function finish(ok, why) { S.done = { ok, why, t: S.t, X: cars[0].x, V: cars[0].v } ; ev(ok ? 'success' : 'fail', null, { why }) }
  S.trainKE = () => cars.reduce((s, c) => s + 0.5 * CAR.m * c.v * c.v, 0)
  return S
}

// 走らせ切る（検査・bot 用）
export function runAll(layout, maxSteps = 60 * 50) {
  const S = createSim(layout)
  while (!S.done && S.steps < maxSteps) S.step()
  return S
}

export function score(S, layout) {
  if (!S.done || !S.done.ok) return 0
  const used = layoutCost(layout), d = clamp(S.done.X, 0, TRACK.end), dm = clamp(S.dmg, 0, 100)
  return Math.round(10000 * (0.4 * (1 - used / TRACK.budget) + 0.3 * (1 - d / TRACK.end) + 0.3 * (1 - dm / 100)))
}

// 結果の中身（報告書と助言）
export function report(S, layout) {
  const used = layoutCost(layout)
  const per = S.items.map(it => ({ id: it.id, type: it.type, lane: it.lane, row: it.row, E: it.E / U, broken: it.state === 'spent' && ['crush', 'spring', 'tether'].includes(it.kind), reached: it.state !== 'idle' }))
  const top = per.slice().sort((a, b) => b.E - a.E)[0] || null
  const idle = per.filter(p => p.E < 0.3)
  const unreached = per.filter(p => !p.reached)
  const done = S.done || { ok: false, why: 'timeout', X: S.X, V: S.V }
  const restKE = S.trainKE() / U
  let hint = null
  if (!done.ok) {
    if (done.why === 'wreck') hint = 'wreck'
    else if (done.why === 'rebound') hint = S.items.some(it => it.kind === 'tether' && it.state === 'active') ? 'reboundTie' : 'rebound'
    else if (done.why === 'overrun') hint = (S.lineV != null && S.lineV < 9) ? 'almost' : (per.length === 0 ? 'nothing' : 'slow')
    else hint = 'timeout'
  } else if (unreached.length) hint = 'unused'
  return {
    ok: done.ok, why: done.why, t: done.t ?? S.t, stop: clamp(done.X, 0, TRACK.end), left: Math.max(0, TRACK.end - done.X),
    vLeft: Math.abs(S.lineV != null ? S.lineV : done.V), dmg: S.dmg, used, count: layout.length, per, top: top && top.E > 0.3 ? top : null,
    idle, unreached, broken: per.filter(p => p.broken), restKE, hint, score: score(S, layout), absorbed: per.reduce((s, p) => s + p.E, 0),
  }
}
