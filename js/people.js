// おっさん（MakeHuman CC0 のスーツの男性・骨入り）。見た目だけで、列車の結果には関係しない
// 体は skel.js の11部位。部位の世界の位置と向きを決めて、骨をそれに合わせる（office-bowling と同じ作り）
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js'
import { PARTS, NPART, S, J, P, makePose, fk, newParts, hingeAxis } from './skel.js'

const DRIVE = [['pelvis', 0], ['spine_02', 1], ['head', 2], ['upperarm_l', 3], ['lowerarm_l', 4], ['upperarm_r', 5], ['lowerarm_r', 6], ['thigh_l', 7], ['calf_l', 8], ['thigh_r', 9], ['calf_r', 10]]
// 色違い: 紺のスーツ・灰のスーツ・茶のスーツ（白は元の色）
const TINTS = [0xb8c8f0, 0x9a9ca4, 0xe0b48c, 0xffffff]
let src = null, off = null, loading = null
const matCache = new Map(), pool = [], used = new Set()

export function loadPeople(url = 'models/man_staff.glb?v=1') {
  if (loading) return loading
  loading = new Promise((res, rej) => new GLTFLoader().load(url, g => {
    src = g.scene
    src.traverse(o => {
      if (!o.isMesh) return
      o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false
      const m = o.material; if (!m) return
      const hairy = /eyebrow|short|hair|eyelash/i.test(m.name)
      m.transparent = false; m.alphaTest = hairy ? 0.4 : 0; m.depthWrite = true
    })
    // 休みの姿勢で、部位の中心から骨までのずれを覚える
    const r = skClone(src); r.scale.setScalar(S); r.updateMatrixWorld(true)
    const bones = {}; r.traverse(o => { if (o.isBone) bones[o.name] = o })
    off = DRIVE.map(([bn, pi]) => { const c = PARTS[pi].c; return new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z).multiply(bones[bn].matrixWorld) })
    res(true)
  }, undefined, rej))
  return loading
}
export const peopleReady = () => !!off

function tintMat(m, k) {
  const key = m.uuid + k; let c = matCache.get(key)
  if (!c) { c = m.clone(); c.color.setHex(TINTS[k]); matCache.set(key, c) }
  return c
}
function build() {
  const root = skClone(src); root.scale.setScalar(S)
  const bones = {}, suits = [], ms = [], detail = []
  root.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isMesh) { ms.push(o); if (/eyebrow|low-poly/i.test(o.material.name)) detail.push(o) } if (o.isMesh && /suit/i.test(o.material.name)) suits.push({ o, base: o.material }) })
  const g = new THREE.Group(); g.add(root)
  g.userData = { man: true, root, bones, suits, ms, detail, lod: '', parts: newParts(), ph: Math.random() * 6, pose: 'ready' }
  return g
}
// 道具の oyaji の中身。配置を作り直すたびに使い回す（50人を毎回複製しない）
export function acquireMan(variant = 0, fresh = false) {
  let g = fresh ? null : pool.find(x => !used.has(x))
  if (!g) { g = build(); if (!fresh) pool.push(g) }
  if (!fresh) used.add(g)
  if (g.parent) g.parent.remove(g)
  g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.visible = true; g.userData.pose = 'ready'
  const k = variant % TINTS.length
  for (const s of g.userData.suits) s.o.material = k === TINTS.length - 1 ? s.base : tintMat(s.base, k)
  return g
}
export function releaseAll() { used.clear() }
// 遠い人は影を落とさず、眉と目を省く。画面の外は描かない
export function lodMan(g, vis, shadow, detail) {
  const u = g.userData, key = (vis ? 1 : 0) + '' + (shadow ? 1 : 0) + (detail ? 1 : 0)
  if (u.lod === key) return; u.lod = key
  u.root.visible = vis
  for (const m of u.ms) m.castShadow = shadow
  for (const m of u.detail) m.visible = detail
}

// 姿勢をつける。g の世界の位置・向きを足元として、腰の高さは足首が床に着くように合わせる
const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _gq = new THREE.Quaternion(), _gp = new THREE.Vector3(), _gs = new THREE.Vector3()
const PITCH = { ready: 0.08, push: 0.72, brace: 0.62, slip: 0.82 }
export function poseMan(g, name, t = 0, extra = {}) {
  const u = g.userData; u.pose = name
  g.updateWorldMatrix(true, false); g.matrixWorld.decompose(_gp, _gq, _gs)
  _q.copy(_gq).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (PITCH[name] || 0) + (extra.pitch || 0)))
  _p.set(0, PARTS[0].c.y, PARTS[0].c.z).applyQuaternion(_gq).add(_gp)
  fk(_p, _q, makePose(name, t, u.ph), u.parts)
  // 低い方の足首を床（g の高さ）へ
  let low = Infinity
  for (const [pi, an] of [[P.shL, 'anL'], [P.shR, 'anR']]) { const o = u.parts[pi]; _a.copy(J[an]).sub(PARTS[pi].c).applyQuaternion(o.q).add(o.p); low = Math.min(low, _a.y) }
  const dy = _gp.y + 0.07 * S - low
  for (const o of u.parts) o.p.y += dy
  applyParts(g)
}
const _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _one = new THREE.Vector3(1, 1, 1)
export function applyParts(g) {
  const u = g.userData
  for (let k = 0; k < DRIVE.length; k++) {
    const [bn, pi] = DRIVE[k], b = u.bones[bn], o = u.parts[pi]
    _w.compose(o.p, o.q, _one).multiply(off[k])
    b.parent.updateWorldMatrix(true, false)
    _inv.copy(b.parent.matrixWorld).invert()
    _m.multiplyMatrices(_inv, _w)
    _m.decompose(b.position, b.quaternion, b.scale)
    b.updateMatrixWorld(true)
  }
}

// 11部位のラグドール（Rapier）。vel(i) → 部位ごとの初速
const UP = new THREE.Vector3(0, 1, 0)
function capsuleFrom(a, b, r) { const d = b.clone().sub(a), L = d.length(); return { hh: Math.max(0.01, L / 2 - r), r, mid: a.clone().add(b).multiplyScalar(0.5), q: new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()) } }
export function makeRagdoll(R, world, g, vel, spin) {
  const parts = g.userData.parts, bodies = []
  for (let i = 0; i < NPART; i++) {
    const pt = PARTS[i], o = parts[i], v = vel(i, o.p)
    const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(o.p.x, o.p.y, o.p.z).setRotation({ x: o.q.x, y: o.q.y, z: o.q.z, w: o.q.w })
      .setLinvel(v.x, v.y, v.z).setAngvel(spin).setAngularDamping(1.2).setLinearDamping(0.06))
    const sh = pt.shape, descs = []
    if (sh.box) descs.push(R.ColliderDesc.cuboid(...sh.box))
    if (sh.ball) descs.push(R.ColliderDesc.ball(sh.ball))
    if (sh.cap) { const c = capsuleFrom(J[sh.cap[0]], J[sh.cap[1]], sh.cap[2]); descs.push(R.ColliderDesc.capsule(c.hh, c.r).setTranslation(c.mid.x - pt.c.x, c.mid.y - pt.c.y, c.mid.z - pt.c.z).setRotation(c.q)) }
    if (sh.hand) { const w = J[sh.hand]; descs.push(R.ColliderDesc.ball(0.05).setTranslation(w.x - pt.c.x, w.y - pt.c.y, w.z - pt.c.z)) }
    if (sh.foot) { const a = J[sh.foot[0]], tt = J[sh.foot[1]]; descs.push(R.ColliderDesc.cuboid(0.05, 0.035, 0.12).setTranslation((a.x + tt.x) / 2 - pt.c.x, 0.04 - pt.c.y, (a.z + tt.z) / 2 + 0.02 - pt.c.z)) }
    const per = pt.m / descs.length
    // 人どうしは当たらない（重なって弾け飛ばないように）。地面・ネット・列車とは当たる
    for (const d of descs) world.createCollider(d.setMass(per).setFriction(0.7).setRestitution(0.05).setCollisionGroups(0x00020001), b)
    bodies.push(b)
  }
  for (let i = 1; i < NPART; i++) {
    const pt = PARTS[i], pp = PARTS[pt.parent], jp = J[pt.joint]
    const a1 = { x: jp.x - pp.c.x, y: jp.y - pp.c.y, z: jp.z - pp.c.z }, a2 = { x: jp.x - pt.c.x, y: jp.y - pt.c.y, z: jp.z - pt.c.z }
    let jd
    if (pt.hinge) { const ax = hingeAxis(i); jd = R.JointData.revolute(a1, a2, { x: ax.x, y: ax.y, z: ax.z }); jd.limitsEnabled = true; jd.limits = pt.hinge === 'leg' ? [-0.05, 2.5] : [-0.7, 1.7] }
    else jd = R.JointData.spherical(a1, a2)
    const jt = world.createImpulseJoint(jd, bodies[pt.parent], bodies[i], true)
    jt.setContactsEnabled(false)
    if (!pt.hinge) {
      const k = pt.name === 'head' ? 6 : pt.name === 'chest' ? 30 : pt.name.startsWith('th') ? 6 : 1.5
      for (const ax of [R.JointAxis.AngX, R.JointAxis.AngY, R.JointAxis.AngZ]) jt.rawSet.jointConfigureMotorPosition(jt.handle, ax, 0, k, k * 0.25)
      const L = LIM[pt.name]
      if (L) { const axes = [R.JointAxis.AngX, R.JointAxis.AngY, R.JointAxis.AngZ]; for (let k2 = 0; k2 < 3; k2++) jt.rawSet.jointSetLimits(jt.handle, axes[k2], L[k2][0], L[k2][1]) }
    }
  }
  return bodies
}
const LIM = { chest: [[-0.45, 1.2], [-0.5, 0.5], [-0.4, 0.4]], head: [[-0.7, 0.8], [-1.1, 1.1], [-0.5, 0.5]], thL: [[-2.0, 0.6], [-0.6, 0.6], [-0.35, 1.0]], thR: [[-2.0, 0.6], [-0.6, 0.6], [-1.0, 0.35]] }
export function readRagdoll(g, bodies) {
  const parts = g.userData.parts
  for (let i = 0; i < NPART; i++) { const t = bodies[i].translation(), r = bodies[i].rotation(); parts[i].p.set(t.x, t.y, t.z); parts[i].q.set(r.x, r.y, r.z, r.w) }
  applyParts(g)
}
