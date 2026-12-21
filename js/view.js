// 3D の画面。編集中の線路と道具、実験中の列車と飛び散る物（Rapier）、カメラ
import * as THREE from 'three'
import { setupLook, createFx } from './look.js'
import { makeCar, makeItem, makeCanopy, makeFacility, makeSky, MAT, setOyajiFactory } from './models.js'
import { loadPeople, peopleReady, acquireMan, releaseAll, poseMan, makeRagdoll, readRagdoll, lodMan } from './people.js'
import { TRACK, CAR, ROWS, cellX } from './sim.js'
import { ITEMS } from './items.js'

const LW = TRACK.laneW
export const laneXw = l => (l - 1) * LW
const lerp = (a, b, k) => a + (b - a) * k

export function createView(canvas, o = {}) {
  const lowEnd = o.low
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowEnd, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.25 : 2))
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0xcfdbe4, 140, 820)
  const camera = new THREE.PerspectiveCamera(52, 1, 0.2, 2500)
  const L = setupLook(renderer, scene, { sunPos: [30, 60, 20], sun: 2.6, hemi: 0.85, sky: 0xe8f1ff, ground: 0x7a7465, env: true, envIntensity: 0.55, exposure: 1.05 })
  L.sun.castShadow = true; L.sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048)
  const sc = L.sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 200; L.sun.shadow.bias = -0.0005
  makeSky(scene)
  const fac = makeFacility(scene, { end: TRACK.end, laneW: LW })
  const fx = createFx(scene, camera, renderer, { pool: lowEnd ? 160 : 260 })

  // 列車
  const train = new THREE.Group(); scene.add(train)
  const cars = []
  for (let i = 0; i < CAR.n; i++) { const c = makeCar(i); c.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } }); train.add(c); cars.push(c) }
  const canopies = [], ropes = new Map()
  const rocketPod = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.4, 16), MAT.white); b.rotation.x = Math.PI / 2; rocketPod.add(b); const n = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.6, 16), MAT.red); n.rotation.x = -Math.PI / 2; n.position.z = 1.0; rocketPod.add(n) }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.6, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }))
  flame.rotation.x = Math.PI / 2; flame.position.z = -1.9; rocketPod.add(flame); rocketPod.visible = false; rocketPod.position.set(0, 2.2, -0.6); cars[0].add(rocketPod)

  // 編集のマス目
  const cc = document.createElement('canvas'); cc.width = 64; cc.height = 128; { const x = cc.getContext('2d'); x.fillStyle = 'rgba(20,40,60,.28)'; x.fillRect(0, 0, 64, 128); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 4; x.strokeRect(4, 4, 56, 120); x.fillStyle = 'rgba(255,255,255,.9)'; for (const [u, v] of [[4, 4], [60, 4], [4, 124], [60, 124]]) { x.beginPath(); x.arc(u, v, 5, 0, 7); x.fill() } }
  const ct = new THREE.CanvasTexture(cc); ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(1, ROWS); ct.anisotropy = 4
  const grid = new THREE.Group(); scene.add(grid)
  for (let l = 0; l < TRACK.lanes; l++) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(LW - 0.08, ROWS * TRACK.cell), new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false })); pl.rotation.x = -Math.PI / 2; pl.position.set(laneXw(l), 0.43, -(TRACK.placeMin + ROWS * TRACK.cell / 2)); pl.renderOrder = 2; grid.add(pl) }
  const startLine = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.25), new THREE.MeshBasicMaterial({ color: 0x2f9e5a })); startLine.rotation.x = -Math.PI / 2; startLine.position.set(0, 0.45, -TRACK.placeMin); scene.add(startLine)
  // 置ける・置けないの印（色と形の両方）
  const mark = (ok) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = ok ? 'rgba(46,170,90,.45)' : 'rgba(220,50,40,.45)'; x.fillRect(0, 0, 128, 128); x.strokeStyle = ok ? '#e9ffef' : '#fff0ee'; x.lineWidth = 14; x.lineCap = 'round'; x.beginPath(); if (ok) { x.moveTo(34, 66); x.lineTo(56, 88); x.lineTo(96, 40) } else { x.moveTo(38, 38); x.lineTo(90, 90); x.moveTo(90, 38); x.lineTo(38, 90) } x.stroke(); x.strokeStyle = ok ? '#2eaa5a' : '#dc3228'; x.lineWidth = 8; x.strokeRect(4, 4, 120, 120); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
  const okTex = mark(true), ngTex = mark(false)
  const preview = new THREE.Mesh(new THREE.PlaneGeometry(LW - 0.1, TRACK.cell - 0.2), new THREE.MeshBasicMaterial({ map: okTex, transparent: true, depthWrite: false })); preview.rotation.x = -Math.PI / 2; preview.visible = false; preview.renderOrder = 5; scene.add(preview)
  const selRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.12, 32), new THREE.MeshBasicMaterial({ color: 0xffa21a, depthWrite: false, transparent: true, opacity: 0.95 })); selRing.rotation.x = -Math.PI / 2; selRing.visible = false; selRing.renderOrder = 6; scene.add(selRing)
  let ghost = null, ghostType = null

  // 置いた道具
  const itemsG = new THREE.Group(); scene.add(itemsG)
  let meshes = []
  const YAW = [0, 0.3, 0, -0.3]
  // 積んだ時の高さ（種類ごとに1回だけ測る）
  const hCache = {}, _bx = new THREE.Box3(), _sz = new THREE.Vector3()
  function itemH(type) { if (hCache[type] == null) { if (type === 'oyaji') return 1.75; const m = makeItem(type, { ghost: true }); _bx.setFromObject(m); _bx.getSize(_sz); hCache[type] = Math.max(0.3, Math.min(3.5, _sz.y)) } return hCache[type] }
  function stackY(layout, p) { let y = 0.4; for (const q of layout) if (q !== p && q.row === p.row && q.lane === p.lane && (q.lvl || 0) < (p.lvl || 0)) y += itemH(q.type) * 0.96; return y }
  function placeMesh(m, p, y) { m.position.set(laneXw(p.lane), y ?? 0.4, -(cellX(p.row) + 0.4)); m.rotation.set(0, 0, 0); const r = (p.rot || 0) % 4; if (m.userData.oyaji) m.userData.oyaji.rotation.y = r * Math.PI / 2; else m.rotation.y = YAW[r] }
  let curLayout = []
  function setLayout(layout) {
    curLayout = layout
    for (const m of meshes) itemsG.remove(m)
    releaseAll(); let nOy = 0
    meshes = layout.map(p => { const m = makeItem(p.type, { variant: nOy }); if (p.type === 'oyaji') nOy++; placeMesh(m, p, stackY(layout, p)); m.userData.base = { x: m.position.x, y: m.position.y, z: m.position.z }; m.userData.lp = p; itemsG.add(m); return m })
    poseIdle(0, true)
  }
  function setGhost(type, row, lane, ok) {
    if (type !== ghostType) { if (ghost) scene.remove(ghost); ghost = type ? makeItem(type, { ghost: true }) : null; ghostType = type; if (ghost) { ghost.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.55; m.castShadow = false } }); scene.add(ghost) } }
    const show = row != null && row >= 0
    preview.visible = show; if (ghost) ghost.visible = show && !!type
    if (!show) return
    preview.material.map = ok ? okTex : ngTex
    preview.position.set(laneXw(lane), 0.46, -(cellX(row) + TRACK.cell / 2))
    if (ghost) { const top = curLayout.filter(q => q.row === row && q.lane === lane); ghost.position.set(laneXw(lane), stackY(curLayout, { row, lane, lvl: top.length }), -(cellX(row) + 0.4)); const o = ghost.userData.oyaji; if (o && o.userData.man) poseMan(o, 'ready', 0) }
  }
  function setSelected(p) { selRing.visible = !!p; if (p) selRing.position.set(laneXw(p.lane), 0.47, -(cellX(p.row) + TRACK.cell / 2)) }

  // カメラ（編集）
  const ed = { focus: 0, zoom: 1, off: 0.1, ch: 40, cb: 0, ca: 30 }
  function edCam() {
    const z = ed.zoom, F = ed.focus
    // 線路の先から列車の方を見る（列車の顔が見える向き）。見える範囲は前と同じ所が真ん中
    const Lz = -F - ed.ca * z
    camera.position.set(-1.2 * z, ed.ch * z, Lz - ed.ca * z - ed.cb * z); camera.lookAt(0, 0, Lz); camera.fov = 50
    const w = canvas.clientWidth, h = canvas.clientHeight; camera.setViewOffset(w, h, 0, h * ed.off, w, h); camera.updateProjectionMatrix()
    L.sun.target.position.set(0, 0, -F - 30); L.sun.position.set(30, 60, -F - 50)
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4), hit = new THREE.Vector3()
  function pick(cx, cy) {
    const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1)
    ray.setFromCamera(ndc, camera)
    if (mode === 'edit') { const hs = ray.intersectObjects(meshes, true); for (const h of hs) { let o = h.object; while (o && !o.userData.lp) o = o.parent; if (o && o.userData.lp && o.visible) { const lp = o.userData.lp; return { row: lp.row, lane: lp.lane, sx: cellX(lp.row), idx: curLayout.indexOf(lp) } } } }
    if (!ray.ray.intersectPlane(plane, hit)) return null
    const sx = -hit.z, lane = Math.round(hit.x / LW) + 1, row = Math.floor((sx - TRACK.placeMin) / TRACK.cell)
    if (Math.abs(hit.x - laneXw(lane)) > LW * 0.62 || lane < 0 || lane >= TRACK.lanes) return { row: -1, lane: -1, sx }
    return { row, lane, sx }
  }
  function cellXY(row, lane) {
    const v = new THREE.Vector3(laneXw(lane), 0.4, -(cellX(row) + TRACK.cell / 2)).project(camera), r = canvas.getBoundingClientRect()
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, vis: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 }
  }

  // 実験の状態
  let mode = 'edit', camMode = 0, sim = null, R = null, world = null, debris = [], ttl = 0, shake = 0, lastEv = 0, onEvent = null
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3()
  // おっさん: 骨入りの人。読めたら道具の oyaji の中身をこれにする
  setOyajiFactory(null)
  const peopleP = loadPeople().then(() => { setOyajiFactory(opt => acquireMan(opt.variant || 0, !!opt.ghost)); return true }).catch(() => false)
  let idleN = 0, poseMs = 0
  const lodV = new THREE.Vector3()
  function poseIdle(t, all) {
    if (!peopleReady()) return
    idleN++
    const cz = camera.position.z
    camera.updateMatrixWorld()
    let nSh = 0
    const lod = o => { o.getWorldPosition(lodV); const d = Math.hypot(lodV.x - camera.position.x, lodV.z - camera.position.z); lodV.y += 0.9; lodV.project(camera); const vis = lodV.z < 1 && Math.abs(lodV.x) < 1.25 && Math.abs(lodV.y) < 1.3; const sh = vis && d < 30 && nSh < 12; if (sh) nSh++; lodMan(o, vis, sh, d < 22 && camera.position.y < 12); return vis }
    for (const d of debris) if (d.rag || d.man) lod(d.obj)
    for (let i = 0; i < meshes.length; i++) {
      const o = meshes[i].userData.oyaji; if (!o || !o.userData.man || o.userData.rag || o.userData.flying) continue
      if (!lod(o) && !all) continue
      const it = sim && sim.items[i]; if (it && it.state !== 'idle') continue
      // 遠い人は間引く（近い 70m は毎回、それより遠いと 6 回に 1 回）
      if (!all && Math.abs(meshes[i].position.z - cz) > 70 && (idleN + i) % 6) continue
      // 列車が近づいたら、腰を落として両手を前に出し、止める気で待ち構える
      const near = it && sim ? it.x - sim.X : 99
      if (near < 40) { o.rotation.y = 0; poseMan(o, 'push', t, { pitch: -0.45 + Math.max(0, near / 40) * 0.25 }) }
      else poseMan(o, 'ready', t)
    }
  }
  async function loadPhysics() {
    if (R) return R
    try { const mod = await import('../vendor/rapier.js'); await mod.default.init(); R = mod.default } catch (e) { R = false }
    return R
  }
  function newWorld() {
    if (!R) return null
    const w = new R.World({ x: 0, y: -9.81, z: 0 })
    w.createCollider(R.ColliderDesc.cuboid(200, 0.5, 400).setTranslation(0, -0.1, -150).setFriction(0.8))
    for (const x of [-9.3, 9.3]) w.createCollider(R.ColliderDesc.cuboid(0.15, 2.2, 200).setTranslation(x, 2.0, -150).setRestitution(0.05).setFriction(1.2))
    w.trainBodies = cars.map(() => { const b = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()); w.createCollider(R.ColliderDesc.cuboid(1.6, 2.1, 10).setTranslation(0, 2.2, 10), b); return b })
    return w
  }
  function startRun(s, layout) {
    sim = s; mode = 'run'; grid.visible = false; startLine.visible = false; preview.visible = false; selRing.visible = false; if (ghost) ghost.visible = false
    for (const d of debris) dropDebris(d); debris = []
    setLayout(layout)
    for (const c of canopies) train.remove(c.g); canopies.length = 0
    for (const [, r] of ropes) scene.remove(r); ropes.clear()
    for (const c of cars) { const cr = c.userData.crack; if (cr) cr.material.opacity = 0; if (c.userData.lights) for (const l of c.userData.lights) l.material.emissiveIntensity = 2.2; if (c.userData.skirt) c.userData.skirt.visible = true; if (c.userData.nose) c.userData.nose.scale.z = 1 }
    rocketPod.visible = layout.some(p => p.type === 'rocket'); flame.visible = false
    world = newWorld(); lastEv = 0; shake = 0
    syncTrain()
  }
  function endRun() { mode = 'edit'; grid.visible = true; startLine.visible = true; sim = null; for (const d of debris) dropDebris(d); debris = []; world = null; for (const c of canopies) train.remove(c.g); canopies.length = 0; for (const [, r] of ropes) scene.remove(r); ropes.clear(); resetTrain() }
  function resetTrain() { for (let i = 0; i < CAR.n; i++) cars[i].position.set(0, 0, i * (CAR.len + CAR.gap)); rocketPod.visible = false }
  resetTrain()
  function syncTrain() {
    if (!sim) return
    for (let i = 0; i < CAR.n; i++) {
      const c = cars[i], x = sim.cars[i].x
      c.position.z = -x
      const tilt = (sim.laneF[2] - sim.laneF[0]) / 3e6
      c.rotation.y = i === 0 ? tilt * 0.03 : 0; c.rotation.z = i === 0 ? tilt * 0.02 : 0
      c.position.y = Math.min(0.06, Math.abs(sim.decel) / 4000) * Math.sin(sim.t * 50 + i)
      const wr = sim.cars[i].v / 0.43 / 60
      for (const w of c.userData.wheels) w.rotation.x -= wr
    }
  }
  function toss(obj, v, why, lane) {
    // 外れた物を 3D の物理へ渡す（列車の結果には関係しない見た目だけ）
    const p = new THREE.Vector3(); obj.getWorldPosition(p)
    const side = lane === 0 ? -1 : lane === 2 ? 1 : (Math.sin(p.z * 7.1) > 0 ? 1 : -1)
    let vx = side * (3 + Math.abs(Math.sin(p.z * 3.3)) * 5), vy = 2 + Math.abs(Math.cos(p.z * 1.7)) * 4, vz = -v * 0.85
    if (why === 'net') { vx = side * 11; vy = 5.5; vz = -v * 0.55 }
    if (why === 'launch') { vy = 9 + v * 0.15; vz = -v * 0.7 }
    if (why === 'peel') { vx *= 0.3; vy = 1.5; vz = -v * 0.3 }
    const box3 = new THREE.Box3().setFromObject(obj), size = new THREE.Vector3(); box3.getSize(size)
    if (world) {
      const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y + 0.3, p.z).setLinvel(vx, vy, vz).setAngvel({ x: (Math.sin(p.z) * 6), y: side * 3, z: Math.cos(p.z) * 5 }).setLinearDamping(0.15).setAngularDamping(0.2))
      world.createCollider(R.ColliderDesc.cuboid(Math.max(0.15, size.x / 2), Math.max(0.15, size.y / 2), Math.max(0.15, size.z / 2)).setTranslation(0, size.y / 2 - 0.2, 0).setRestitution(why === 'scatter' ? 0.5 : 0.15).setFriction(0.7).setDensity(why === 'net' ? 0.2 : 0.5), b)
      debris.push({ obj, b, t: 0 })
    } else debris.push({ obj, v: new THREE.Vector3(vx, vy, vz), w: new THREE.Vector3(Math.sin(p.z) * 4, side * 2, Math.cos(p.z) * 3), t: 0 })
    obj.position.copy(p); scene.attach(obj)
    while (debris.length > 70) dropDebris(debris.shift())
  }
  let ragN = 0, camFix = null
  function tossMan(m, v, lane) {
    const o = m.userData.oyaji, p = new THREE.Vector3(); m.getWorldPosition(p)
    const side = lane === 0 ? -1 : lane === 2 ? 1 : (Math.sin(p.z * 7.1) > 0 ? 1 : -1)
    const vx = side * (7 + Math.abs(Math.sin(p.z * 2.3)) * 4), vy = 4.5 + Math.abs(Math.cos(p.z * 1.3)) * 2.5, vz = -v * 0.6
    scene.attach(o); itemsG.remove(m)
    if (world) {
      // 当たった所（胸）が強く押され、足は遅れる
      const bodies = makeRagdoll(R, world, o, (i, pp) => { const h = Math.min(1.25, Math.max(0.55, (pp.y - p.y) / 1.2 + 0.4)); return { x: vx * h, y: vy * (0.8 + 0.3 * h), z: vz * h } }, { x: -side * 2.5, y: side * 3, z: side * 4 })
      o.userData.rag = bodies
      debris.push({ obj: o, rag: bodies, t: 0 })
      // 同時に動かすのは 14 人まで。古い人から止める
      ragN++
      const live = debris.filter(d => d.rag && !d.frozen)
      if (live.length > 14) { const d = live[0]; for (const b of d.rag) world.removeRigidBody(b); d.frozen = true }
    } else { o.userData.flying = true; o.position.copy(p); debris.push({ obj: o, man: true, v: new THREE.Vector3(vx, vy, vz), w: new THREE.Vector3(side * 3, side * 2, side * 4), t: 0 }) }
  }
  function dropDebris(d) { scene.remove(d.obj); if (d.b && world) world.removeRigidBody(d.b); if (d.rag && !d.frozen && world) for (const b of d.rag) world.removeRigidBody(b); if (d.obj.userData) { d.obj.userData.rag = null; d.obj.userData.flying = false } }
  function handleEvents() {
    const evs = sim.events
    for (; lastEv < evs.length; lastEv++) {
      const e = evs[lastEv], m = meshes[e.id], front = new THREE.Vector3(laneXw(Math.max(0, e.lane)), 1.2, -e.x)
      if (onEvent) onEvent(e)
      if (e.type === 'hit') {
        const hard = m && ['concrete', 'car', 'spring'].includes(e.item)
        fx.burst(front, { count: hard ? 26 : 10, color: hard ? 0xffd27a : 0xe8e2d4, speed: hard ? 6 : 3, size: hard ? 0.18 : 0.3, life: 0.6, gravity: 6 })
        shake = Math.min(1, shake + (hard ? 0.6 : 0.25) * Math.min(1, e.v / 30))
        if (e.item === 'oyaji' && m && m.userData.oyaji && m.userData.oyaji.userData.body) m.userData.oyaji.userData.body.rotation.x = -0.35
      } else if (e.type === 'eject') {
        if (!m) continue
        if (e.why === 'pop') { fx.burst(front.setY(1.6), { count: 30, color: 0xe23a3a, speed: 8, size: 0.25, life: 0.5, gravity: 2 }); m.visible = false; continue }
        if (e.why === 'burst' || e.item === 'tank') fx.burst(front, { count: 60, color: 0x7cc8f0, speed: 9, size: 0.32, life: 1.0, gravity: 9, up: 0.9 })
        if (e.why === 'shatter') fx.burst(front, { count: 40, color: 0xb0aaa0, speed: 7, size: 0.22, life: 1.0, gravity: 9 })
        if (e.why === 'scatter') { const kids = m.children.filter(c => c.geometry && c.geometry.type === 'TorusGeometry'); for (const k of kids) toss(k, e.v, 'scatter', e.lane) }
        if (e.why === 'net' && m.userData.oyaji && !m.userData.oyaji.userData.man) { const wig = m.userData.oyaji.userData.wig; if (wig) { const wv = e.v; toss(wig, wv * 0.4 + 6, 'launch', e.lane) } }
        if (m.userData.oyaji && m.userData.oyaji.userData.man) tossMan(m, Math.max(0, e.v), e.lane)
        else toss(m, Math.max(0, e.v), e.why, e.lane)
      } else if (e.type === 'deploy') {
        const cg = makeCanopy(); cg.position.set(0, 2.8, CAR.len + 9); cg.scale.setScalar(0.05); cars[CAR.n - 1].add(cg); canopies.push({ g: cg, t: 0, id: e.id }); if (m) m.visible = false
      } else if (e.type === 'ignite') { flame.visible = true } else if (e.type === 'burnout') { flame.visible = false }
      else if (e.type === 'attach') {
        const isChain = e.item === 'chain'
        const r = new THREE.Mesh(new THREE.CylinderGeometry(isChain ? 0.07 : 0.05, isChain ? 0.07 : 0.05, 1, 8), isChain ? MAT.steel : new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 })); scene.add(r); ropes.set(e.id, r)
      } else if (e.type === 'snap') { const r = ropes.get(e.id); if (r) { scene.remove(r); ropes.delete(e.id) } fx.burst(front, { count: 20, color: 0xffe08a, speed: 7, size: 0.14, life: 0.4 }); shake = Math.min(1, shake + 0.5) }
      else if (e.type === 'burst') { fx.burst(front, { count: 60, color: 0x7cc8f0, speed: 9, size: 0.32, life: 1.0, gravity: 9, up: 0.9 }); if (m) for (const c of m.children) if (c.material === MAT.water || c.material === MAT.tankShell) c.visible = false }
    }
  }
  const tmpV = new THREE.Vector3()
  // 積んだ物の高さ: 下の物が外れたら落ちる
  function liveY(it) { let y = 0.4; for (const o of sim.items) if (o !== it && o.row === it.row && o.lane === it.lane && o.lvl < it.lvl && o.state !== 'spent') y += itemH(o.type) * 0.96; return y }
  function updateItems(dt) {
    const pile = [0, 0, 0]
    for (const it of sim.items) {
      const m = meshes[it.id]; if (!m || it.state === 'spent' && m.parent !== itemsG) continue
      const d = it.def, lx = laneXw(it.lane)
      if (it.state === 'spent') continue
      if (it.lvl > 0) { const ty = liveY(it); m.userData.vy = (m.userData.vy || 0) - 9.8 * dt; m.position.y = Math.max(ty, m.position.y + m.userData.vy * dt); if (m.position.y <= ty) m.userData.vy = 0 }
      const yy = m.position.y
      if (it.kind === 'crush' || (it.type === 'fan' && it.c > 0)) {
        if (it.state === 'plow') { const th = Math.max(0.35, d.len - d.stroke) * 0.6; m.position.set(lx, yy, -(it.pos + pile[it.lane])); if (!it.lvl) pile[it.lane] += th; m.scale.z = Math.max(0.25, th / d.len); if (Math.random() < 0.4) fx.burst(tmpV.set(lx, 0.5, -it.pos - 0.3), { count: 1, color: 0xcfc7b8, speed: 1.5, size: 0.5, life: 0.7, gravity: -0.5 }) }
        else if (it.c > 0) { m.position.z = -(it.x + it.c); m.scale.z = Math.max(0.2, 1 - it.c / (d.len + 0.4)) }
      } else if (it.kind === 'spring') {
        const k = Math.max(0.12, 1 - it.c / 3.9); if (m.userData.coil) { m.userData.coil.scale.z = 3.7 * k; m.userData.coil.position.z = -0.2 - (3.7 - 3.7 * k) } if (m.userData.plate) m.userData.plate.position.z = -0.12 - it.c
      } else if (it.kind === 'person' && it.state === 'active') {
        m.position.set(lx + Math.sin(it.id * 3.1) * 0.25, yy, -(it.pos + 0.25 + pile[it.lane])); if (!it.lvl) pile[it.lane] += 0.45
        const o = m.userData.oyaji; if (o && o.userData.man) { o.rotation.y = 0; m.position.z -= 0.5
          // 0〜0.25秒 沈む → 押し返す → 1.1〜1.5秒 片足が滑って踏み直す → また踏ん張る。限界が近いほど震える
          const tt = it.t, tired = Math.min(1, it.E / Math.max(1, it.cap)), ph = tt < 0.25 ? 'brace' : (tt > 1.1 && tt < 1.5) ? 'slip' : 'push'
          poseMan(o, ph, sim.t * (1 + tired * 1.5), { pitch: 0.12 + Math.sin(sim.t * 23 + it.id) * (0.04 + tired * 0.08) - Math.min(0.35, tt * 0.12) })
          if (ph === 'slip' && Math.random() < 0.5) fx.burst(tmpV.set(m.position.x, 0.45, m.position.z - 0.9), { count: 4, color: 0xffc860, speed: 6, size: 0.08, life: 0.3, gravity: 9 })
        } else if (o) { o.userData.body.rotation.x = -0.45 + Math.sin(sim.t * 30 + it.id) * 0.05; o.userData.body.position.y = Math.sin(sim.t * 40 + it.id) * 0.02 }
        if (Math.random() < 0.9) fx.burst(tmpV.set(m.position.x, yy + 0.1, m.position.z - 0.6), { count: 3, color: 0xcfc2ae, speed: 2.4, size: 0.5, life: 0.9, gravity: -0.6, up: 0.5 }); if (!it.lvl && Math.random() < 0.35) fx.burst(tmpV.set(m.position.x, 0.45, m.position.z - 0.7), { count: 2, color: 0xffc860, speed: 5, size: 0.07, life: 0.25, gravity: 9 })
      } else if (it.type === 'fan') { if (m.userData.blades) m.userData.blades.rotation.z += dt * 30; if (it.state === 'active' && Math.random() < 0.5) fx.burst(tmpV.set(lx + (Math.random() - 0.5) * 2, 1.4, m.position.z + 2), { count: 1, color: 0xffffff, speed: 0.1, size: 0.18, life: 0.6, gravity: 0, dir: [0, 0, 14] }) }
      else if (it.type === 'magnet' && it.state === 'active') { if (Math.random() < 0.7) fx.burst(tmpV.set(lx, 0.7, m.position.z - 0.5), { count: 3, color: 0x6ac8ff, speed: 3, size: 0.12, life: 0.3, gravity: 0 }) }
      else if (it.type === 'glue' && it.state === 'active') { if (Math.random() < 0.6) fx.burst(tmpV.set(lx, 0.5, -sim.X + 0.5), { count: 2, color: 0x9be03a, speed: 1.5, size: 0.22, life: 0.6, gravity: 3, up: 0.8 }) }
      else if (it.kind === 'tether' && it.state === 'active') {
        const r = ropes.get(it.id); if (r) { const a = tmpV.set(lx, 1.0, -(it.x + 0.4)), b = new THREE.Vector3(0, 0.9, -sim.X - 0.2); const len = a.distanceTo(b); r.position.copy(a).add(b).multiplyScalar(0.5); r.scale.set(1, Math.max(0.01, len), 1); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); r.material.color && it.type === 'rubber' && r.material.color.setHSL(0, Math.min(0.8, (it.F || 0) / 2.6e5), 0.18 + Math.min(0.3, (it.F || 0) / 6e5)) }
      }
    }
    for (const c of canopies) { const it = sim.items[c.id]; c.t += dt; const k = Math.min(1, c.t / 0.7); c.g.scale.setScalar(0.05 + 0.95 * k * k); c.g.position.z = CAR.len + 4 + 8 * k; c.g.rotation.z = Math.sin(sim.t * 3 + c.id) * 0.06 * Math.min(1, Math.abs(sim.V) / 10) }
  }
  function updateDamage() {
    const dmg = sim.dmg / 100, c0 = cars[0]
    if (c0.userData.crack) c0.userData.crack.material.opacity = Math.min(1, Math.max(0, (dmg - 0.15) * 1.6))
    if (c0.userData.lights) for (const [i, l] of c0.userData.lights.entries()) l.material.emissiveIntensity = dmg > (i ? 0.55 : 0.4) ? 0 : 2.2
    if (c0.userData.nose) c0.userData.nose.scale.z = 1 - Math.min(0.25, dmg * 0.25)
    if (c0.userData.skirt && c0.userData.skirt.visible && dmg > 0.5) { c0.userData.skirt.visible = false; const s = c0.userData.skirt.clone(); s.visible = true; c0.userData.nose.add(s); s.position.copy(c0.userData.skirt.position); toss(s, Math.max(0, sim.V), 'flop', 1) }
    if (dmg > 0.6 && Math.random() < 0.3) fx.burst(tmpV.set((Math.random() - 0.5) * 2, 2.5, -sim.X + 1), { count: 1, color: 0x55524e, speed: 1, size: 1.0, life: 1.6, gravity: -1.2 })
    const hardNow = sim.items.some(it => it.state === 'active' && (it.type === 'concrete' || it.type === 'chain' || it.type === 'car'))
    if (hardNow && Math.random() < 0.8) fx.burst(tmpV.set((Math.random() - 0.5) * 3, 0.8, -sim.X), { count: 4, color: 0xffc860, speed: 8, size: 0.1, life: 0.35, gravity: 9 })
  }
  function updateDebris(dt) {
    if (world) {
      for (let i = 0; i < CAR.n; i++) world.trainBodies[i].setNextKinematicTranslation({ x: 0, y: 0, z: cars[i].position.z })
      world.step()
      for (const d of debris) { if (d.rag) { if (!d.frozen) readRagdoll(d.obj, d.rag); continue } const t = d.b.translation(), q = d.b.rotation(); d.obj.position.set(t.x, t.y, t.z); d.obj.quaternion.set(q.x, q.y, q.z, q.w) }
    } else for (const d of debris) { if (d.man) { d.t += dt; d.v.y -= 9.8 * dt; d.obj.position.addScaledVector(d.v, dt); if (d.obj.position.y < 0) { d.obj.position.y = 0; d.v.multiplyScalar(0.5); d.v.y = Math.abs(d.v.y) * 0.25 } d.obj.rotation.z += d.w.z * dt * Math.min(1, d.v.length() / 4); poseMan(d.obj, 'flail', d.t, { pitch: -Math.min(1.4, d.t * 2) }); continue } d.v.y -= 9.8 * dt; d.obj.position.addScaledVector(d.v, dt); if (d.obj.position.y < 0.2) { d.obj.position.y = 0.2; d.v.multiplyScalar(0.6); d.v.y = Math.abs(d.v.y) * 0.3 } d.obj.rotation.x += d.w.x * dt; d.obj.rotation.z += d.w.z * dt }
  }
  // 1/60 秒ぶん（sim.step と同じ回数だけ呼ぶ）
  function simTick() { if (!sim) return; handleEvents(); syncTrain(); updateItems(1 / 60); updateDamage(); updateDebris(1 / 60) }

  function runCam(dt) {
    const fz = -(sim ? sim.X : 0), V = sim ? Math.abs(sim.V) : 0
    let p, l
    switch (camMode) {
      case 0: p = [-6.5, 8.5, fz - 22], l = [0.3, 1.4, fz + 3]; break
      case 1: p = [8.4, 3, fz + 3], l = [0, 1.1, fz - 5]; break
      case 2: p = [22, 36, fz + 34], l = [0, 0, fz - 18]; break
      case 3: p = [6.5, 9, fz + 11], l = [0, 0.6, fz - 20]; break
      default: p = [0.45, 3.1, fz - 0.35], l = [0.3, 2.4, fz - 30]
    }
    if (camFix) { p = [camFix.p[0], camFix.p[1], fz + camFix.p[2]]; l = [camFix.l[0], camFix.l[1], fz + camFix.l[2]] }
    const k = camMode === 4 || camFix ? 1 : 1 - Math.exp(-dt * 6)
    camPos.lerp(tmpV.set(...p), k); camLook.lerp(new THREE.Vector3(...l), k)
    if (camMode === 4 || camFix) { camPos.set(...p); camLook.set(...l) }
    const sh = shake * 0.35; shake *= Math.exp(-dt * 5)
    camera.position.copy(camPos).add(tmpV.set((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, 0)); camera.lookAt(camLook)
    camera.fov = camMode === 4 ? 70 : 52 + Math.min(10, V * 0.18); camera.updateProjectionMatrix()
    L.sun.target.position.set(0, 0, fz - 8); L.sun.position.set(30, 60, fz - 25)
  }
  function snapCam() { if (!sim) return; const s = camMode; runCam(1); camPos.copy(camera.position); for (let i = 0; i < 30; i++) runCam(1) }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix() }
  }
  let ledV = -1
  function frame(dt) {
    resize()
    if (mode !== 'edit' && camera.view && camera.view.enabled) camera.clearViewOffset()
    if (mode === 'run' && sim) { runCam(dt); const kmh = Math.round(Math.abs(sim.V) * 3.6); if (kmh !== ledV) { ledV = kmh; fac.setLed(String(kmh)) } }
    else if (mode === 'title') { const t = performance.now() / 1000; camera.position.set(3.6, 1.5, -24 + Math.sin(t * 0.2) * 0.3); camera.lookAt(-0.6, 2.6, 12); camera.fov = 48; camera.updateProjectionMatrix(); L.sun.target.position.set(0, 0, -20) }
    else { edCam(); if (ledV !== 150) { ledV = 150; fac.setLed('150') } }
    const tp = performance.now(); poseIdle(performance.now() / 1000, false); poseMs = poseMs * 0.9 + (performance.now() - tp) * 0.1
    fx.update(dt)
    renderer.render(scene, camera)
  }
  function setTitle(on) { mode = on ? 'title' : 'edit'; if (on) { resetTrain(); for (let i = 0; i < CAR.n; i++) cars[i].position.z = -i * 0 + i * (CAR.len + CAR.gap) - 0 } }

  return {
    renderer, scene, camera, ed, setLayout, setGhost, setSelected, pick, cellXY, startRun, endRun, simTick, frame, loadPhysics, setTitle,
    get mode() { return mode }, set camMode(v) { camMode = v; snapCam() }, get camMode() { return camMode },
    set onEvent(f) { onEvent = f }, meshes: () => meshes, physicsOn: () => !!R, worldOn: () => !!world, debrisN: () => debris.length, peopleP, poseMs: () => poseMs, set camFix(v) { camFix = v }, ragN: () => debris.filter(d => d.rag && !d.frozen).length, ragInfo: () => debris.filter(d => d.rag).map(d => { const o = d.obj.userData.parts; return [o[0].p.x, o[0].p.y, o[2].p.y].map(v => Math.round(v * 10) / 10) }),
  }
}
