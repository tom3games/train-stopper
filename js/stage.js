// 3D の画面（打ち返しの遊び）。列車の前から顔を見るカメラ、押すおっさん6人、手前のマットレス、着地点の印
// 計算は game.js。ここは見た目だけ（飛ぶ軌道は game.js の flyPos/backPos、手足の暴れは Rapier のラグドール）
import * as THREE from 'three'
import { setupLook, createFx } from './look.js'
import { makeCar, makeFacility, makeSky, makeOyaji, MAT, roundBox } from './models.js'
import { loadPeople, peopleReady, acquireMan, releaseAll, poseMan, makeRagdoll, readRagdoll, lodMan } from './people.js'
import { G, flyPos, backPos } from './game.js'

const CAR = { n: 3, len: 20, gap: 0.6 }
const FLOOR = 0.4
const lerp = (a, b, k) => a + (b - a) * k
const clamp = (v, a, b) => v < a ? a : v > b ? b : v

export function createStage(canvas, o = {}) {
  const lowEnd = o.low
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowEnd, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.25 : 2))
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0xcfdbe4, 120, 700)
  const camera = new THREE.PerspectiveCamera(60, 1, 0.2, 2500)
  const L = setupLook(renderer, scene, { sunPos: [30, 60, 20], sun: 2.6, hemi: 0.85, sky: 0xe8f1ff, ground: 0x7a7465, env: true, envIntensity: 0.55, exposure: 1.05 })
  L.sun.castShadow = true; L.sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048)
  const sc = L.sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 200; L.sun.shadow.bias = -0.0005
  makeSky(scene)
  const fac = makeFacility(scene, { end: G.END, laneW: 1.6 })
  const fx = createFx(scene, camera, renderer, { pool: lowEnd ? 140 : 220 })
  // 線路をまたぐ計測門は、カメラがくぐる時に画面の上をふさぐので外す
  for (const o of [...fac.root.children]) if (o.isGroup && o.position.x === 0 && o.position.z < 0 && Math.abs(o.position.z) % 100 === 50) fac.root.remove(o)

  // 列車（車両の原点は先頭の床の真ん中。後ろは +z）
  const train = new THREE.Group(); scene.add(train)
  const cars = []
  for (let i = 0; i < CAR.n; i++) { const c = makeCar(i); c.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } }); train.add(c); cars.push(c) }

  // マットレス（台車に立てた巨大マットレス。前の面が列車の方を向く）
  const mat = new THREE.Group(); scene.add(mat)
  const matBody = new THREE.Group(); mat.add(matBody)
  {
    const core = roundBox(G.MATW, 1.85, 0.55, 0.26, MAT.mattress, 0.14); core.position.set(0, 1.225, -0.32); core.castShadow = true; matBody.add(core)
    const belt = new THREE.MeshStandardMaterial({ color: 0x1f2f55, roughness: 0.6 })
    for (const x of [-0.75, 0.75]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.9, 0.6), belt); b.position.set(x, 1.225, -0.32); matBody.add(b) }
    const cart = new THREE.Mesh(new THREE.BoxGeometry(G.MATW + 0.2, 0.16, 0.9), MAT.yellow); cart.position.set(0, 0.22, -0.35); cart.castShadow = true; mat.add(cart)
    const hz = new THREE.Mesh(new THREE.BoxGeometry(G.MATW + 0.22, 0.06, 0.92), MAT.hazard); hz.position.set(0, 0.31, -0.35); mat.add(hz)
    for (const x of [-1.05, 1.05]) for (const z of [-0.05, -0.65]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 14), MAT.black); w.rotation.z = Math.PI / 2; w.position.set(x, 0.11, z); mat.add(w) }
    // 後ろの持ち手（取っ手）
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, G.MATW - 0.3, 10), MAT.steelDark); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.1, -0.82); mat.add(bar)
    for (const x of [-1.0, 1.0]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 8), MAT.steelDark); p.position.set(x, 0.7, -0.8); mat.add(p) }
  }
  // マットレスの足元の線（着地の印と揃える目安）
  const footTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.15, 'rgba(255,255,255,.85)'); g.addColorStop(0.85, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 8, 256, 16); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t })()
  const foot = new THREE.Mesh(new THREE.PlaneGeometry(G.MATW, 0.22), new THREE.MeshBasicMaterial({ map: footTex, transparent: true, depthWrite: false, toneMapped: false }))
  foot.rotation.x = -Math.PI / 2; foot.position.set(0, 0.02, -1.05); foot.renderOrder = 3; mat.add(foot)

  // 着地点の印（地面の輪。近づくほど縮んで赤くなる）
  const ringTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 12; x.beginPath(); x.arc(64, 64, 52, 0, 7); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(64, 20); x.lineTo(64, 44); x.moveTo(64, 84); x.lineTo(64, 108); x.moveTo(20, 64); x.lineTo(44, 64); x.moveTo(84, 64); x.lineTo(108, 64); x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t })()
  const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, 'rgba(20,14,10,.9)'); g.addColorStop(0.6, 'rgba(20,14,10,.45)'); g.addColorStop(1, 'rgba(20,14,10,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t })()
  const marks = [], shadows = []
  for (let i = 0; i < G.N; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, toneMapped: false, color: 0xffa21a }))
    m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 4; scene.add(m); marks.push(m)
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dotTex, transparent: true, depthWrite: false, toneMapped: false }))
    s.rotation.x = -Math.PI / 2; s.visible = false; s.renderOrder = 3; scene.add(s); shadows.push(s)
  }

  // おっさん（骨入り。読めなければ簡単な形）
  const men = []
  const peopleP = loadPeople().then(() => true).catch(() => false)
  function buildMen() {
    for (const m of men) scene.remove(m.g)
    men.length = 0; releaseAll()
    for (let i = 0; i < G.N; i++) {
      const g = peopleReady() ? acquireMan(i) : makeOyaji(i)
      scene.add(g); men.push({ g, rag: null, mode: 'pose', slamT: 9, off: null, outT: 0, frozen: false, prev: new THREE.Vector3(), spin: 0 })
    }
  }

  // 物理（見た目だけ）
  let R = null, world = null
  async function loadPhysics() {
    if (R) return R
    try { const mod = await import('../vendor/rapier.js'); await mod.default.init(); R = mod.default } catch (e) { R = false }
    return R
  }
  let trainBodies = [], matBodyP = null
  function newWorld() {
    if (!R) return null
    const w = new R.World({ x: 0, y: -9.81, z: 0 })
    w.createCollider(R.ColliderDesc.cuboid(200, 0.5, 420).setTranslation(0, FLOOR - 0.5, -150).setFriction(0.9))
    for (const x of [-9.3, 9.3]) w.createCollider(R.ColliderDesc.cuboid(0.15, 2.2, 420).setTranslation(x, 2.0, -150).setRestitution(0.05).setFriction(1.2))
    trainBodies = cars.map(() => { const b = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()); w.createCollider(R.ColliderDesc.cuboid(1.6, 2.1, 10).setTranslation(0, 2.2, 10), b); return b })
    // マットレスの面（手足がぶつかって潰れる）
    matBodyP = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
    w.createCollider(R.ColliderDesc.cuboid(G.MATW / 2, 0.92, 0.28).setTranslation(0, 1.225, -0.32), matBodyP)
    return w
  }

  // 状態
  let mode = 'title', S = null, lastEv = 0, onEvent = null, shake = 0, endT = 0, camHold = null, matFly = null, jolt = 0
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), q0 = new THREE.Quaternion(), e0 = new THREE.Euler()
  const zOf = d => -(S ? S.X : 0) - d

  function placeTrain(X, V) {
    for (let i = 0; i < CAR.n; i++) {
      const c = cars[i]
      c.position.set(0, 0, -X + i * (CAR.len + CAR.gap) + (i === 0 ? jolt : jolt * 0.5))
      if (V) for (const w of c.userData.wheels) w.rotation.x -= V / 0.43 / 60
    }
  }
  placeTrain(0, 0)

  function start(game) {
    S = game; mode = 'run'; lastEv = 0; shake = 0; endT = 0; camHold = null; matFly = null; jolt = 0
    if (world) { world.free && world.free() }
    world = newWorld()
    buildMen()
    for (const m of men) { m.rag = null; m.mode = 'pose'; m.slamT = 9; m.outT = 0; m.frozen = false }
    for (const k of marks) k.visible = false; for (const k of shadows) k.visible = false
    mat.rotation.set(0, 0, 0); matBody.scale.set(1, 1, 1)
    placeTrain(S.X, 0)
    for (const c of cars) if (c.userData.lights) for (const l of c.userData.lights) l.material.emissiveIntensity = 2.2
    tick(true)
    snapCam()
  }
  function toTitle() {
    mode = 'title'; S = null; world = null; matFly = null
    if (!men.length || (peopleReady() && !men[0].g.userData.man)) buildMen()
    for (const m of men) { m.rag = null; m.mode = 'pose' }
    for (const k of marks) k.visible = false; for (const k of shadows) k.visible = false
    jolt = 0; placeTrain(0, 0); mat.position.set(0, FLOOR, -G.DMAT - 0.0); mat.rotation.set(0, 0, 0)
  }

  // ───── ラグドール
  function ragOn(m, man, vel) {
    const g = m.g
    if (!world || !g.userData.man) { m.rag = null; return }
    const bodies = makeRagdoll(R, world, g, () => vel, { x: 0, y: 0, z: 0 })
    bodies[0].setBodyType(R.RigidBodyType.KinematicPositionBased, true)
    m.rag = bodies
  }
  function ragOff(m) {
    if (m.rag && world) for (const b of m.rag) world.removeRigidBody(b)
    m.rag = null
  }
  function ragLoose(m, v, w) {
    if (!m.rag) return
    const b = m.rag[0]
    b.setBodyType(R.RigidBodyType.Dynamic, true); b.setLinvel(v, true); b.setAngvel(w, true)
    for (let i = 1; i < m.rag.length; i++) { const lv = m.rag[i].linvel(); m.rag[i].setLinvel({ x: lv.x * 0.5 + v.x * 0.5, y: lv.y * 0.5 + v.y * 0.5, z: lv.z * 0.5 + v.z * 0.5 }, true) }
  }
  // 体の向き（飛ぶ間は後ろ向きに回る。戻る時は列車の方を向き直す）
  function flyQuat(gm, m, u) {
    const sp = m.edge ? 1 : 0
    e0.set(-u * (1.6 + (gm.id % 3) * 0.5), Math.sin(gm.id * 2.1) * 0.6 * u, (gm.xL - gm.x0) * 0.15 * u)
    return q0.setFromEuler(e0)
  }

  // ───── 出来事
  function handleEvents() {
    const evs = S.ev
    for (; lastEv < evs.length; lastEv++) {
      const e = evs[lastEv], gm = e.id != null ? S.men[e.id] : null, m = e.id != null ? men[e.id] : null
      if (onEvent) onEvent(e)
      if (e.type === 'blow') {
        const p = flyPos(gm, 0), dd = (G.DMAT - gm.d0) / gm.tf
        if (m && m.g.userData.man) {
          poseMan(m.g, 'slip', S.t)
          ragOn(m, gm, { x: (gm.xL - gm.x0) / gm.tf, y: 4 * gm.h / gm.tf, z: -(S.V + dd) })
        }
        m.mode = 'fly'
        fx.burst(tmp.set(p.x, 1.4, zOf(0.3)), { count: 14, color: 0xfff1c0, speed: 5, size: 0.14, life: 0.4, gravity: 4 })
        shake = Math.min(1, shake + 0.25)
      } else if (e.type === 'catch') {
        m.mode = 'back'; m.spin = 0
        const p = tmp.set(gm.xL, 1.4, zOf(G.DMAT - 0.1))
        fx.burst(p, { count: e.edge ? 10 : 22, color: 0xffffff, speed: e.edge ? 3 : 5, size: 0.28, life: 0.5, gravity: 2, up: 0.4 })
        fx.squash(matBody, e.edge ? 0.08 : 0.18, 0.4)
        mat.rotation.y = clamp(e.off * 0.12, -0.25, 0.25); mat.rotation.x = -0.12
      } else if (e.type === 'miss') {
        m.mode = 'out'; m.outT = 0
        const side = Math.sign(gm.xL || 1)
        const vel = { x: side * (e.graze ? 7.5 : 4.5) + (gm.xL - gm.x0) / gm.tf, y: e.graze ? 5.5 : 2.5, z: -(S.V + (G.DMAT - gm.d0) / gm.tf * (e.graze ? 0.6 : 1)) }
        if (m.rag) ragLoose(m, vel, e.graze ? { x: 9, y: side * 14, z: side * 10 } : { x: 4, y: side * 3, z: side * 5 })
        else m.vel = new THREE.Vector3(vel.x, vel.y, vel.z)
        if (e.graze) { fx.squash(matBody, 0.06, 0.3); mat.rotation.y = -side * 0.3 }
        marks[e.id].visible = false; shadows[e.id].visible = false
      } else if (e.type === 'slam') {
        ragOff(m); m.mode = 'pose'; m.slamT = 0
        fx.burst(tmp.set(G.SLOTS[gm.slot], 1.5, zOf(0.1)), { count: 18 + Math.round(e.q * 16), color: 0xffd27a, speed: 6, size: 0.16, life: 0.45, gravity: 6 })
        shake = Math.min(1, shake + 0.2 + e.q * 0.3); jolt = 0.25 + e.q * 0.35
        marks[e.id].visible = false; shadows[e.id].visible = false
      } else if (e.type === 'surge') {
        shake = 1; jolt = -0.6
        fx.burst(tmp.set(0, 0.6, zOf(-1)), { count: 40, color: 0xffc860, speed: 9, size: 0.1, life: 0.4, gravity: 9 })
      } else if (e.type === 'stop') {
        endT = 0
      } else if (e.type === 'overrun' || e.type === 'allout') {
        endT = 0
        camHold = { z: -S.X - CAM.d, y: CAM.y }
        matFly = { t: 0, z: mat.position.z, x: mat.position.x, hit: false, v: new THREE.Vector3(), w: new THREE.Vector3() }
        // まだ押している人は押し切られて飛ぶ
        S.men.forEach((g2, i) => {
          if (g2.st !== 'push' && g2.st !== 'warn') return
          const mm = men[i], sx = G.SLOTS[g2.slot], side = sx < 0 ? -1 : 1
          g2.st = 'out'; mm.mode = 'out'; mm.outT = 0
          const vel = { x: side * (5 + i), y: 5 + (i % 3), z: -(S.V + 6) }
          if (mm.g.userData.man && world) { ragOn(mm, g2, vel); ragLoose(mm, vel, { x: 6, y: side * 8, z: side * 6 }) } else mm.vel = new THREE.Vector3(vel.x, vel.y, vel.z)
        })
      }
    }
  }

  // 1/60 秒ぶん（game.step と同じ回数だけ呼ぶ）
  function tick(first) {
    if (!S) return
    if (!first) handleEvents()
    const X = S.X
    jolt *= 0.86
    placeTrain(X, S.V)
    // マットレス
    if (!matFly) { mat.position.set(S.mat.x, FLOOR, zOf(G.DMAT) - 0.0); mat.rotation.y *= 0.9; mat.rotation.x *= 0.9; mat.rotation.z = clamp(-S.mat.v * 0.012, -0.12, 0.12) }
    else {
      matFly.t += 1 / 60
      if (!matFly.hit && -X - 0.3 <= matFly.z + 0.05) { matFly.hit = true; matFly.v.set(matFly.x >= 0 ? 4 : -4, 7, -(S.V + 4)); matFly.w.set(5, 3, 4); onEvent && onEvent({ type: 'matHit' }); fx.burst(mat.position.clone().setY(1.4), { count: 30, color: 0xffffff, speed: 7, size: 0.3, life: 0.7, gravity: 4 }) }
      if (matFly.hit) { matFly.v.y -= 9.8 / 60; mat.position.addScaledVector(matFly.v, 1 / 60); if (mat.position.y < FLOOR) { mat.position.y = FLOOR; matFly.v.multiplyScalar(0.5); matFly.v.y = Math.abs(matFly.v.y) * 0.4; matFly.w.multiplyScalar(0.6) } mat.rotation.x += matFly.w.x / 60; mat.rotation.y += matFly.w.y / 60; mat.rotation.z += matFly.w.z / 60 }
    }
    // 人
    for (let i = 0; i < men.length; i++) {
      const m = men[i], gm = S.men[i], g = m.g, man = !!g.userData.man
      if (m.mode === 'pose') {
        const sx = G.SLOTS[gm.slot], dz = (i % 2) * 0.22
        g.visible = true
        g.position.set(sx, FLOOR, zOf(0.78 + dz)); g.rotation.set(0, 0, 0)
        m.slamT += 1 / 60
        if (man) {
          const tired = 1 - clamp(gm.stam, 0, 1)
          let ph = 'push', pitch = 0.1 + Math.sin(S.t * (18 + tired * 20) + i) * (0.03 + tired * 0.09)
          if (m.slamT < 0.35) { ph = 'brace'; pitch = 0.05 }
          else if (gm.st === 'warn') { ph = 'slip'; pitch = -0.05 + Math.sin(S.t * 40 + i) * 0.12 }
          else if (S.done && S.done.ok && endT > 0.7) { ph = 'stand'; pitch = 0 }
          poseMan(g, ph, S.t * (1 + tired), { pitch })
          // 足元の砂ぼこりと火花（押している間）
          if (!S.done && Math.random() < 0.3) fx.burst(tmp.set(sx, FLOOR + 0.05, zOf(1.45 + dz)), { count: 2, color: gm.st === 'warn' ? 0xffc860 : 0xcfc2ae, speed: 2.5, size: gm.st === 'warn' ? 0.08 : 0.4, life: 0.5, gravity: gm.st === 'warn' ? 9 : -0.4, up: 0.4 })
        } else if (g.userData.body) { g.userData.body.rotation.x = -0.4 + Math.sin(S.t * 30 + i) * 0.05 }
      } else if (m.mode === 'fly' || m.mode === 'back') {
        const fly = m.mode === 'fly', u = fly ? gm.tw / gm.tf : gm.tw / G.TR
        const p = fly ? flyPos(gm, u) : backPos(gm, u)
        const wz = zOf(p.d)
        if (m.rag) {
          let q
          if (fly) q = flyQuat(gm, m, u)
          else { q = flyQuat(gm, m, 1).clone().slerp(q0.set(0, 0, 0, 1), clamp(u * 1.4, 0, 1)); if (gm.edge) { e0.set(0, u * 6.3, 0); q.multiply(new THREE.Quaternion().setFromEuler(e0)) } }
          m.rag[0].setNextKinematicTranslation({ x: p.x, y: p.y + 0.0, z: wz })
          m.rag[0].setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
        } else {
          g.position.set(p.x, p.y - 0.95, wz); g.rotation.set(fly ? -u * 2 : -(1 - u) * 2, 0, 0)
          if (man) poseMan(g, 'flail', S.t, { pitch: 0 })
        }
        // 着地の印と影
        const k = marks[i], sh = shadows[i]
        if (fly) {
          const left = clamp(1 - u, 0, 1)
          k.visible = true; k.position.set(gm.xL, FLOOR + 0.03, zOf(G.DMAT + 1.05)); const s = 0.9 + left * 1.3; k.scale.set(s, s, 1)
          k.material.color.setHSL(0.09 - (1 - left) * 0.09, 1, 0.55); k.material.opacity = 0.55 + (1 - left) * 0.45
          sh.visible = true; sh.position.set(p.x, FLOOR + 0.02, wz); const ss = 0.8 + 0.6 / (1 + p.y * 0.4); sh.scale.set(ss, ss, 1)
        } else { k.visible = false; sh.visible = true; sh.position.set(p.x, FLOOR + 0.02, wz) }
      } else if (m.mode === 'out') {
        m.outT += 1 / 60
        if (!m.rag && m.vel) { m.vel.y -= 9.8 / 60; g.position.addScaledVector(m.vel, 1 / 60); if (g.position.y < FLOOR) { g.position.y = FLOOR; m.vel.multiplyScalar(0.6); m.vel.y = Math.abs(m.vel.y) * 0.3 } g.rotation.z += 0.12; g.rotation.x += 0.08 }
        if (m.rag && !m.frozen && m.outT > 6) { for (const b of m.rag) b.setBodyType(R.RigidBodyType.Fixed, false); m.frozen = true }
      }
    }
    // 物理
    if (world) {
      for (let i = 0; i < CAR.n; i++) trainBodies[i].setNextKinematicTranslation({ x: 0, y: 0, z: cars[i].position.z })
      matBodyP.setNextKinematicTranslation({ x: mat.position.x, y: mat.position.y, z: mat.position.z })
      world.step()
      for (const m of men) if (m.rag && !m.frozen) readRagdoll(m.g, m.rag)
    }
    if (S.done) endT += 1 / 60
  }

  // ───── カメラ（列車の前から顔を見る。縦画面でマットレスの動く幅が収まる画角）
  const CAM = { x: 0, d: 17.5, y: 5.6, look: 3.0, lookY: 1.6, lx: 0 }
  function fovFor(aspect) { const hw = G.XMAX + G.MATW / 2 + 0.25 + Math.abs(CAM.x) * 0.55, dist = Math.hypot(CAM.d - G.DMAT, CAM.y - 1.2); return clamp(2 * Math.atan(hw / dist / aspect) * 180 / Math.PI, 48, 80) }
  let camOv = null
  function runCam(dt) {
    const X = S ? S.X : 0, C = camOv || CAM
    let p = tmp.set(C.x || 0, C.y, -X - C.d), l = tmp2.set(C.lx || 0, C.lookY, -X - C.look)
    if (camHold) {
      // 失敗: カメラは列車より遅く逃げる。列車の顔が迫ってきて、マットレスを跳ね飛ばして走り抜ける
      camHold.z -= S.V * 0.72 * dt; camHold.y = lerp(camHold.y, 8.5, 1 - Math.exp(-dt * 1.2))
      p = tmp.set(0, camHold.y, Math.min(camHold.z, -X - 3)); l = tmp2.set(0, 1.6, Math.min(-X + 3, p.z + 4))
    }
    const k = 1 - Math.exp(-dt * 10)
    camPos.copy(p); camLook.lerp(l, camHold ? k : 1)
    const sh = shake * 0.22; shake *= Math.exp(-dt * 6)
    camera.position.copy(camPos).add(tmp.set((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, 0)); camera.lookAt(camLook)
    const f = camOv && camOv.fov ? camOv.fov : fovFor(camera.aspect); if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix() }
    L.sun.target.position.set(0, 0, -X - 4); L.sun.position.set(24, 55, -X - 38)
  }
  function snapCam() { camPos.set(CAM.x, CAM.y, -(S ? S.X : 0) - CAM.d); camLook.set(CAM.lx, CAM.lookY, -(S ? S.X : 0) - CAM.look); runCam(0) }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix() }
  }
  let ledV = -1
  function frame(dt) {
    resize()
    if (mode === 'run' && S) {
      runCam(dt)
      const kmh = Math.round(S.V * 3.6); if (kmh !== ledV) { ledV = kmh; fac.setLed(String(kmh)) }
      for (const m of men) if (m.g.userData.man) lodMan(m.g, true, true, true)
    } else {
      // タイトル: 止まった列車をおっさんたちが押している（正面やや横から）
      const t = performance.now() / 1000
      camera.position.set(3.4, 1.6, -15 + Math.sin(t * 0.2) * 0.3); camera.lookAt(-0.4, 2.4, 6); camera.fov = 50; camera.updateProjectionMatrix()
      L.sun.target.position.set(0, 0, -6); L.sun.position.set(30, 60, 14)
      if (!men.length) buildMen()
      men.forEach((m, i) => { const g = m.g; g.position.set(G.SLOTS[i], FLOOR, -0.78 - (i % 2) * 0.22); g.rotation.set(0, 0, 0); g.visible = true; if (g.userData.man) { poseMan(g, 'push', t, { pitch: 0.1 + Math.sin(t * 20 + i) * 0.03 }); lodMan(g, true, true, true) } })
      mat.position.set(0, FLOOR, -G.DMAT); if (ledV !== 80) { ledV = 80; fac.setLed('80') }
    }
    fx.update(dt)
    renderer.render(scene, camera)
  }

  // 画面の点 → マットレスの面での横位置
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3()
  function screenToX(cx, cy) {
    const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1)
    ray.setFromCamera(ndc, camera); plane.constant = -zOf(G.DMAT)
    // plane: n·p + c = 0 → z = zMat
    plane.normal.set(0, 0, 1); plane.constant = -(zOf(G.DMAT))
    if (!ray.ray.intersectPlane(plane, hit)) return null
    return hit.x
  }
  // マットレスの線上の x が画面のどこか（検査用）
  function xToScreen(x, y = 1.0) {
    const v = new THREE.Vector3(x, y, zOf(G.DMAT)).project(camera), r = canvas.getBoundingClientRect()
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }
  }

  return {
    renderer, scene, camera, start, toTitle, tick, frame, loadPhysics, peopleP, screenToX, xToScreen, buildMen,
    get mode() { return mode }, set onEvent(f) { onEvent = f }, get endT() { return endT },
    physicsOn: () => !!R, ragN: () => men.filter(m => m.rag && !m.frozen).length, menSkinned: () => men.filter(m => m.g.userData.man).length,
    setCam: o => { camOv = o },
    camInfo: () => ({ fov: camera.fov, p: camera.position.toArray().map(v => Math.round(v * 10) / 10) }),
  }
}
