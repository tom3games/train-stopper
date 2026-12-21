// 形を作る（列車・道具・おっさん・施設）。全部コードで組む。世界の向き: 線路は -z 方向へ進む（sim の x＝-z）
import * as THREE from 'three'
import { surfaceTex, createFace, makeFaceMesh } from './look.js'

const V2 = THREE.Vector2
export const MAT = {}
function mats() {
  if (MAT.steel) return MAT
  MAT.steel = new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 0.85, roughness: 0.32 })
  MAT.steelDark = new THREE.MeshStandardMaterial({ color: 0x5d636a, metalness: 0.7, roughness: 0.45 })
  MAT.black = new THREE.MeshStandardMaterial({ color: 0x1c1e21, roughness: 0.7, metalness: 0.2 })
  MAT.glass = new THREE.MeshStandardMaterial({ color: 0x1d2a33, metalness: 0.2, roughness: 0.06, transparent: true, opacity: 0.62 })
  MAT.glassFront = new THREE.MeshStandardMaterial({ color: 0x14202a, metalness: 0.3, roughness: 0.04 })
  MAT.stripe = new THREE.MeshStandardMaterial({ color: 0xe8612c, roughness: 0.4, metalness: 0.2 })
  MAT.navy = new THREE.MeshStandardMaterial({ color: 0x1f2f55, roughness: 0.45, metalness: 0.2 })
  MAT.seat = new THREE.MeshStandardMaterial({ color: 0x2f5d8c, roughness: 0.9 })
  MAT.interior = new THREE.MeshStandardMaterial({ color: 0xeae6dc, roughness: 0.8 })
  MAT.light = new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xfff2c8, emissiveIntensity: 2.2 })
  MAT.tail = new THREE.MeshStandardMaterial({ color: 0x661010, emissive: 0xff2010, emissiveIntensity: 1.2 })
  MAT.rubber = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.92 })
  MAT.yellow = new THREE.MeshStandardMaterial({ color: 0xf2c21b, roughness: 0.55, metalness: 0.15 })
  MAT.red = new THREE.MeshStandardMaterial({ color: 0xc8261e, roughness: 0.45, metalness: 0.1 })
  MAT.white = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.6 })
  MAT.skin = new THREE.MeshStandardMaterial({ color: 0xe2b08a, roughness: 0.7 })
  MAT.suit = new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.82 })
  MAT.pants = new THREE.MeshStandardMaterial({ color: 0x2d3038, roughness: 0.85 })
  MAT.shirt = new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.7 })
  MAT.tie = new THREE.MeshStandardMaterial({ color: 0xb01e2a, roughness: 0.5 })
  MAT.hair = new THREE.MeshStandardMaterial({ color: 0x24201d, roughness: 0.85 })
  MAT.water = new THREE.MeshStandardMaterial({ color: 0x4aa6d8, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.55 })
  MAT.tankShell = new THREE.MeshStandardMaterial({ color: 0xf4f4ef, roughness: 0.35, transparent: true, opacity: 0.5 })
  MAT.glue = new THREE.MeshStandardMaterial({ color: 0x9be03a, roughness: 0.08, metalness: 0.0, emissive: 0x1d3a05, emissiveIntensity: 0.4 })
  MAT.orange = new THREE.MeshStandardMaterial({ color: 0xf07a1a, roughness: 0.6 })
  const conc = surfaceTex({ base: '#a7a39b', noise: 0.12, grime: 0.12, seed: 4, draw(x, w, h, r) { for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(${r() < .5 ? 60 : 230},${r() < .5 ? 58 : 226},${r() < .5 ? 54 : 218},.18)`; x.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3) } } })
  MAT.concrete = new THREE.MeshStandardMaterial({ map: conc, roughness: 0.95 })
  const tick = surfaceTex({ base: '#f3f1ec', noise: 0.03, grime: 0.04, seed: 9, draw(x, w, h) {
    x.strokeStyle = 'rgba(40,80,150,.55)'; x.lineWidth = 3
    for (let i = 0; i < w; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke() }
    x.strokeStyle = 'rgba(120,130,150,.35)'; x.lineWidth = 2
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { x.beginPath(); x.arc(i * w / 6 + w / 12, j * h / 6 + h / 12, 3, 0, 7); x.stroke() }
  } })
  MAT.mattress = new THREE.MeshStandardMaterial({ map: tick, roughness: 0.95 })
  const tread = surfaceTex({ w: 256, h: 64, base: '#1b1c1e', noise: 0.05, grime: 0, draw(x, w, h) { x.fillStyle = '#0c0c0d'; for (let i = 0; i < w; i += 12) { x.fillRect(i, 0, 5, h * 0.45); x.fillRect(i + 6, h * 0.55, 5, h * 0.45) } } })
  tread.wrapS = tread.wrapT = THREE.RepeatWrapping; tread.repeat.set(6, 1)
  MAT.tread = new THREE.MeshStandardMaterial({ map: tread, roughness: 0.9 })
  const hz = document.createElement('canvas'); hz.width = 128; hz.height = 16; const hx = hz.getContext('2d')
  hx.fillStyle = '#f2c21b'; hx.fillRect(0, 0, 128, 16); hx.fillStyle = '#141414'; for (let i = -16; i < 128; i += 32) { hx.beginPath(); hx.moveTo(i, 16); hx.lineTo(i + 16, 0); hx.lineTo(i + 32, 0); hx.lineTo(i + 16, 16); hx.fill() }
  const hzt = new THREE.CanvasTexture(hz); hzt.colorSpace = THREE.SRGBColorSpace; hzt.wrapS = THREE.RepeatWrapping
  MAT.hazardTex = hzt
  MAT.hazard = new THREE.MeshStandardMaterial({ map: hzt, roughness: 0.6 })
  return MAT
}

const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
const cyl = (r1, r2, h, m, s = 20) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, s), m)
function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s
}
// 角の丸い箱（幅 w・高さ h・奥行き d）。中心が原点
export function roundBox(w, h, d, r, m, bevel = 0.06) {
  const g = new THREE.ExtrudeGeometry(roundRect(w - bevel * 2, h - bevel * 2, Math.min(r, (h - bevel * 2) / 2 - 0.001)), { depth: d - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 6 })
  g.translate(0, 0, -(d - bevel * 2) / 2); return new THREE.Mesh(g, m)
}

// ───────── 列車（1両 20m・幅 3.2m）。原点は車体の先頭の床の真ん中、後ろは +z
export function makeCar(i) {
  mats()
  const g = new THREE.Group(), L = 20, W = 3.2, floor = 1.15, H = 3.0
  // 車体の断面（すそが少しすぼまり、屋根が丸い）
  const s = new THREE.Shape()
  s.moveTo(-W / 2 + 0.12, 0); s.lineTo(W / 2 - 0.12, 0); s.quadraticCurveTo(W / 2, 0.05, W / 2, 0.5); s.lineTo(W / 2, H - 0.55)
  s.quadraticCurveTo(W / 2 - 0.05, H - 0.05, W / 2 - 0.7, H); s.lineTo(-W / 2 + 0.7, H); s.quadraticCurveTo(-W / 2 + 0.05, H - 0.05, -W / 2, H - 0.55); s.lineTo(-W / 2, 0.5); s.quadraticCurveTo(-W / 2, 0.05, -W / 2 + 0.12, 0)
  const bodyLen = i === 0 ? L - 2.2 : L
  const bg = new THREE.ExtrudeGeometry(s, { depth: bodyLen, bevelEnabled: false, curveSegments: 8 })
  const body = new THREE.Mesh(bg, MAT.steel); body.position.set(0, floor, i === 0 ? 2.2 : 0); g.add(body)
  // 帯・窓・扉（左右）
  for (const sd of [-1, 1]) {
    const x = sd * (W / 2 + 0.012)
    const st = box(0.02, 0.22, bodyLen, MAT.stripe); st.position.set(x, floor + 0.95, (i === 0 ? 2.2 : 0) + bodyLen / 2); g.add(st)
    const nv = box(0.02, 0.06, bodyLen, MAT.navy); nv.position.set(x, floor + 0.8, st.position.z); g.add(nv)
    const z0 = i === 0 ? 2.6 : 0.6
    for (let d = 0; d < 4; d++) {
      const dz = z0 + 1.4 + d * 4.6
      const door = box(0.03, 1.95, 1.3, MAT.steelDark); door.position.set(x, floor + 1.0, dz); g.add(door)
      const dw = box(0.04, 0.7, 0.42, MAT.glass); for (const o of [-0.3, 0.3]) { const w = dw.clone(); w.position.set(x, floor + 1.55, dz + o); g.add(w) }
      if (d < 3) { const win = box(0.03, 0.85, 2.6, MAT.glass); win.position.set(x, floor + 1.6, dz + 2.3); g.add(win) }
    }
  }
  // 車内（座席と天井の明かり）
  const inner = box(W - 0.3, 0.05, bodyLen - 0.4, MAT.interior); inner.position.set(0, floor + 2.55, (i === 0 ? 2.2 : 0) + bodyLen / 2); g.add(inner)
  for (const sd of [-1, 1]) { const seat = box(0.5, 0.45, bodyLen - 3, MAT.seat); seat.position.set(sd * (W / 2 - 0.45), floor + 0.45, (i === 0 ? 2.2 : 0) + bodyLen / 2); g.add(seat) }
  // 屋根の空調と台車・床下機器
  for (const z of [5, 15]) { const ac = roundBox(1.8, 0.4, 2.6, 0.15, MAT.steelDark, 0.04); ac.position.set(0, floor + H + 0.18, z); g.add(ac) }
  if (i === 1) {
    const pg = new THREE.Group(); const arm = box(0.06, 0.06, 1.6, MAT.black); arm.rotation.x = 0.7; arm.position.set(0, 0.5, 0); pg.add(arm); const arm2 = arm.clone(); arm2.rotation.x = -0.7; arm2.position.set(0, 1.0, 0.2); pg.add(arm2)
    const shoe = box(1.4, 0.05, 0.1, MAT.steel); shoe.position.set(0, 1.45, 0.6); pg.add(shoe); pg.position.set(0, floor + H, 10); g.add(pg)
  }
  g.userData.wheels = []
  for (const bz of [3.2, L - 3.2]) {
    const bog = new THREE.Group(); bog.position.set(0, 0.5, bz)
    const fr = box(2.2, 0.32, 2.6, MAT.black); fr.position.y = 0.05; bog.add(fr)
    for (const wz of [-0.95, 0.95]) for (const wx of [-0.75, 0.75]) {
      const wh = cyl(0.43, 0.43, 0.14, MAT.steelDark, 18); wh.rotation.z = Math.PI / 2; wh.position.set(wx, -0.07, wz); bog.add(wh); g.userData.wheels.push(wh)
      const fl = cyl(0.48, 0.48, 0.03, MAT.steel, 18); fl.rotation.z = Math.PI / 2; fl.position.set(wx * 0.92, -0.07, wz); bog.add(fl)
    }
    const spr = cyl(0.14, 0.14, 0.35, MAT.yellow, 10); spr.position.set(-0.9, 0.35, 0); bog.add(spr); const s2 = spr.clone(); s2.position.x = 0.9; bog.add(s2)
    g.add(bog)
  }
  for (const [z, w] of [[7, 1.4], [10, 1.8], [13, 1.2]]) { const eq = box(w, 0.6, 1.8, MAT.steelDark); eq.position.set(0, floor - 0.35, z); g.add(eq) }
  // 先頭の顔
  if (i === 0) {
    const nose = new THREE.Group()
    const p = new THREE.Shape(); p.moveTo(0, 0); p.lineTo(2.2, 0); p.lineTo(2.2, H); p.lineTo(1.3, H); p.quadraticCurveTo(0.45, H - 0.2, 0.25, 1.9); p.lineTo(0.05, 0.6); p.lineTo(0, 0)
    const ng = new THREE.ExtrudeGeometry(p, { depth: W - 0.24, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3, curveSegments: 8 })
    ng.translate(0, 0, -(W - 0.24) / 2); ng.rotateY(-Math.PI / 2)
    const nm = new THREE.Mesh(ng, MAT.steel); nm.position.set(0, floor, 0); nose.add(nm)
    const ws = box(W - 0.5, 1.15, 0.05, MAT.glassFront); ws.position.set(0, floor + 2.25, 0.62); ws.rotation.x = -0.36; nose.add(ws)
    const face = box(W - 0.2, 0.75, 0.06, MAT.stripe); face.position.set(0, floor + 1.05, 0.1); face.rotation.x = -0.07; nose.add(face)
    const led = box(1.3, 0.24, 0.05, new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff8a1a, emissiveIntensity: 1.6 })); led.position.set(0, floor + 2.92, 1.18); led.rotation.x = -0.5; nose.add(led)
    g.userData.lights = []
    for (const sd of [-1, 1]) { const hl = roundBox(0.5, 0.2, 0.1, 0.08, MAT.light.clone(), 0.03); hl.position.set(sd * 1.05, floor + 1.32, 0.05); nose.add(hl); g.userData.lights.push(hl) }
    const skirt = box(W - 0.3, 0.55, 0.3, MAT.black); skirt.position.set(0, floor - 0.25, 0.2); nose.add(skirt); g.userData.skirt = skirt
    const cp = box(0.35, 0.3, 0.5, MAT.steelDark); cp.position.set(0, floor - 0.05, -0.15); nose.add(cp)
    // ひびの板（損傷で濃くなる）
    const ct = document.createElement('canvas'); ct.width = ct.height = 256; const cx = ct.getContext('2d'); cx.strokeStyle = 'rgba(235,245,255,.9)'; cx.lineWidth = 1.6
    let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let k = 0; k < 14; k++) { cx.beginPath(); let x = 128 + (rnd() - .5) * 60, y = 128 + (rnd() - .5) * 40; cx.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (rnd() - .5) * 70; y += (rnd() - .5) * 60; cx.lineTo(x, y) } cx.stroke() }
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.6, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ct), transparent: true, opacity: 0, depthWrite: false }))
    crack.position.set(0, floor + 2.27, 0.58); crack.rotation.x = -0.36; crack.rotation.y = Math.PI; nose.add(crack); g.userData.crack = crack
    g.add(nose); g.userData.nose = nose
  } else {
    const gw = box(1.4, 2.2, 0.6, MAT.black); gw.position.set(0, floor + 1.2, -0.3); g.add(gw)
  }
  if (i === 2) { for (const sd of [-1, 1]) { const tl = box(0.3, 0.16, 0.05, MAT.tail); tl.position.set(sd * 1.05, floor + 1.3, L + 0.03); g.add(tl) } }
  return g
}

// ───────── おっさん（立って両手を前に突き出して踏ん張る）。原点は足元、前（列車の来る方）は +z
let _face = null
export function makeOyaji(seed = 0) {
  mats()
  if (!_face) _face = createFace({ skin: '#e2b08a', size: 128 })
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body)
  const leg = (x) => { const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.62, 4, 10), MAT.pants); l.position.set(x, 0.45, -0.12); l.rotation.x = -0.35; body.add(l); const sh = roundBox(0.16, 0.1, 0.3, 0.05, MAT.black, 0.03); sh.position.set(x, 0.05, -0.2); body.add(sh) }
  leg(-0.13); leg(0.13)
  const pts = [[0, 0], [0.24, 0.02], [0.31, 0.22], [0.33, 0.42], [0.28, 0.62], [0.24, 0.72], [0.1, 0.78], [0, 0.78]].map(([a, b]) => new V2(a, b))
  const torso = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), MAT.suit); torso.scale.set(1, 1, 0.85); torso.position.set(0, 0.82, 0.02); torso.rotation.x = 0.32; body.add(torso)
  const shirt = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.42), MAT.shirt); shirt.position.set(0, 1.3, 0.25); shirt.rotation.x = 0.32; body.add(shirt)
  const tie = box(0.06, 0.36, 0.02, MAT.tie); tie.position.set(0, 1.27, 0.27); tie.rotation.x = 0.32; body.add(tie)
  for (const sd of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.5, 4, 8), MAT.suit); arm.rotation.x = Math.PI / 2 - 0.25; arm.position.set(sd * 0.27, 1.38, 0.38); body.add(arm)
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), MAT.skin); hand.scale.set(1, 1.2, 0.6); hand.position.set(sd * 0.25, 1.45, 0.7); body.add(hand)
  }
  const head = new THREE.Group(); head.position.set(0, 1.72, 0.2); body.add(head)
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), MAT.skin); skull.scale.set(1, 1.12, 1.02); head.add(skull)
  const fm = makeFaceMesh(_face, 0.15, 0.168, 0.153, { span: 1.7 }); fm.material = new THREE.MeshStandardMaterial({ map: _face.texs.strain, transparent: true, roughness: 0.7 }); head.add(fm)
  const side = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 16, Math.PI * 1.2), MAT.hair); side.rotation.set(Math.PI / 2, 0, Math.PI * 0.4 + Math.PI); side.position.y = 0.02; head.add(side)
  const wig = new THREE.Mesh(new THREE.SphereGeometry(0.158, 14, 8, 0, Math.PI * 2, 0, 0.95), MAT.hair); wig.scale.set(1, 0.9, 1.04); wig.position.y = 0.035; head.add(wig)
  g.userData = { body, head, wig }
  g.rotation.y = 0
  return g
}

// ───────── 道具（原点は前の面の床。列車は +z 側から来る＝前の面は +z）
let OYAJI = null
export function setOyajiFactory(f) { OYAJI = f }
export function makeItem(type, opt = {}) {
  mats()
  const g = new THREE.Group(); g.userData.type = type
  const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m }
  switch (type) {
    case 'tire': {
      for (let k = 0; k < 3; k++) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.2, 10, 24), MAT.tread); t.rotation.x = Math.PI / 2; add(t, 0, 0.2 + k * 0.38, -0.7)
        const hub = cyl(0.3, 0.3, 0.05, MAT.black, 16); add(hub, 0, 0.2 + k * 0.38 - 0.1, -0.7)
      }
      const strap = box(0.06, 1.2, 1.36, MAT.yellow); add(strap, 0.45, 0.6, -0.7); g.userData.squash = 'y'
      break
    }
    case 'mattress': {
      const m = roundBox(1.45, 1.5, 2.3, 0.25, MAT.mattress, 0.12); m.rotation.y = Math.PI / 2; m.rotation.z = 0; add(m, 0, 0.78, -1.2)
      const lab = box(0.5, 0.22, 0.01, MAT.navy); add(lab, 0, 1.1, 0.06)
      g.userData.squash = 'z'; g.userData.core = m
      break
    }
    case 'concrete': {
      const p = new THREE.Shape(); p.moveTo(-0.32, 0); p.lineTo(0.32, 0); p.lineTo(0.3, 0.12); p.lineTo(0.14, 0.35); p.lineTo(0.12, 0.9); p.lineTo(-0.12, 0.9); p.lineTo(-0.14, 0.35); p.lineTo(-0.3, 0.12); p.lineTo(-0.32, 0)
      const gg = new THREE.ExtrudeGeometry(p, { depth: 1.45, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }); gg.translate(0, 0, -0.725); gg.rotateY(Math.PI / 2)
      for (let k = 0; k < 2; k++) { const b = new THREE.Mesh(gg, MAT.concrete); add(b, 0, 0, -0.35 - k * 0.65) }
      const tape = box(1.4, 0.12, 0.02, MAT.hazard); add(tape, 0, 0.7, 0.0)
      break
    }
    case 'spring': {
      const base = box(1.4, 0.18, 4.0, MAT.yellow); add(base, 0, 0.09, -2.1)
      for (const z of [-0.2, -4.0]) for (const x of [-0.55, 0.55]) add(cyl(0.05, 0.05, 0.08, MAT.steelDark, 8), x, 0.2, z)
      const back = box(1.3, 1.4, 0.2, MAT.steelDark); add(back, 0, 0.9, -4.0)
      const pts = []; const turns = 9
      for (let k = 0; k <= turns * 24; k++) { const a = k / 24 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * 0.5, Math.sin(a) * 0.5, -k / (turns * 24))) }
      const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 24, 0.06, 6), MAT.steel)
      const cg = new THREE.Group(); cg.add(coil); cg.position.set(0, 0.95, -0.2); cg.scale.z = 3.7; g.add(cg)
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 24), MAT.red); plate.rotation.x = Math.PI / 2; add(plate, 0, 0.95, -0.12)
      g.userData.coil = cg; g.userData.plate = plate
      break
    }
    case 'chute': case 'rocket': {
      const post = cyl(0.06, 0.06, 1.6, MAT.steel, 8); add(post, 0.62, 0.8, -0.5)
      const sign = box(0.05, 0.5, 0.7, type === 'chute' ? MAT.orange : MAT.red); add(sign, 0.62, 1.45, -0.5)
      if (type === 'chute') { const bag = roundBox(0.7, 0.45, 0.55, 0.15, MAT.orange, 0.06); add(bag, 0, 0.25, -0.5) }
      else { const r = cyl(0.18, 0.24, 1.0, MAT.white, 14); r.rotation.x = Math.PI / 2; add(r, 0, 0.3, -0.5); const n = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.35, 14), MAT.red); n.rotation.x = Math.PI / 2; add(n, 0, 0.3, 0.17) }
      const line = box(1.4, 0.02, 0.18, MAT.hazard); add(line, 0, 0.012, -0.1)
      break
    }
    case 'oyaji': { const o = OYAJI ? OYAJI(opt) : makeOyaji(); g.add(o); g.userData.oyaji = o; break }
    case 'car': {
      const s = new THREE.Shape(); s.moveTo(0, 0.25); s.lineTo(4.1, 0.25); s.lineTo(4.15, 0.75); s.lineTo(3.3, 0.9); s.lineTo(2.6, 1.42); s.lineTo(1.2, 1.42); s.lineTo(0.7, 0.92); s.lineTo(0.02, 0.82); s.lineTo(0, 0.25)
      const cg = new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 }); cg.translate(0, 0, -0.8); cg.rotateY(Math.PI / 2)
      const paint = new THREE.MeshStandardMaterial({ color: 0xe9e4d6, metalness: 0.4, roughness: 0.35 })
      const b = new THREE.Mesh(cg, paint); add(b, 0, 0, 0.0)
      const win = box(1.5, 0.42, 1.25, MAT.glassFront); add(win, 0, 1.14, -1.95)
      for (const z of [-0.8, -3.3]) for (const x of [-0.82, 0.82]) { const w = cyl(0.33, 0.33, 0.22, MAT.rubber, 16); w.rotation.z = Math.PI / 2; add(w, x, 0.33, z) }
      const mark = box(0.02, 0.4, 0.4, MAT.hazard); add(mark, 0.89, 0.6, -2.0); const m2 = mark.clone(); add(m2, -0.89, 0.6, -2.0)
      g.userData.squash = 'z'
      break
    }
    case 'tank': {
      const shell = roundBox(1.3, 1.25, 1.3, 0.12, MAT.tankShell, 0.05); add(shell, 0, 0.82, -0.8)
      const wat = box(1.18, 0.95, 1.18, MAT.water); add(wat, 0, 0.7, -0.8)
      const pal = box(1.4, 0.15, 1.4, new THREE.MeshStandardMaterial({ color: 0x8a6a46, roughness: 0.9 })); add(pal, 0, 0.08, -0.8)
      for (const x of [-0.66, 0.66]) for (const z of [-0.14, -1.46]) add(box(0.04, 1.3, 0.04, MAT.steel), x, 0.8, z)
      for (const y of [0.45, 0.9, 1.35]) { add(box(1.36, 0.03, 0.03, MAT.steel), 0, y, -0.14); add(box(1.36, 0.03, 0.03, MAT.steel), 0, y, -1.46); add(box(0.03, 0.03, 1.36, MAT.steel), 0.66, y, -0.8); add(box(0.03, 0.03, 1.36, MAT.steel), -0.66, y, -0.8) }
      break
    }
    case 'balloon': {
      const bm = new THREE.MeshStandardMaterial({ color: 0xe23a3a, roughness: 0.18, metalness: 0.05 })
      const b = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 18), bm); b.scale.set(1, 1.08, 1); add(b, 0, 1.35, -1.2)
      add(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 10), bm), 0, 0.2, -1.2)
      add(box(0.4, 0.25, 0.3, new THREE.MeshStandardMaterial({ color: 0xb59a6a, roughness: 1 })), 0, 0.12, -1.2)
      g.userData.squash = 'z'; g.userData.core = b
      break
    }
    case 'rubber': case 'chain': {
      const bol = cyl(0.16, 0.2, 0.9, MAT.yellow, 14); add(bol, 0, 0.45, -0.4)
      add(cyl(0.2, 0.2, 0.08, MAT.black, 14), 0, 0.9, -0.4)
      const base = box(0.7, 0.08, 0.7, MAT.steelDark); add(base, 0, 0.04, -0.4)
      if (type === 'rubber') { const coil = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 20), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 })); coil.rotation.x = Math.PI / 2; add(coil, 0, 0.15, -0.4); const c2 = coil.clone(); c2.position.y = 0.25; g.add(c2) }
      else for (let k = 0; k < 6; k++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 10), MAT.steel); l.rotation.set(Math.PI / 2, (k % 2) * Math.PI / 2, 0); add(l, 0, 0.1, -0.1 - k * 0.12) }
      break
    }
    case 'suction': {
      const st = box(0.5, 0.9, 0.5, MAT.steelDark); add(st, 0, 0.45, -0.9)
      const arm = cyl(0.08, 0.08, 0.8, MAT.steel, 10); arm.rotation.x = Math.PI / 2; add(arm, 0, 1.0, -0.5)
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 12, 0, Math.PI * 2, 0, 1.0), new THREE.MeshStandardMaterial({ color: 0xd2222a, roughness: 0.35, transparent: true, opacity: 0.92 })); cup.rotation.x = Math.PI / 2; add(cup, 0, 1.0, 0.2)
      break
    }
    case 'glue': {
      const s = new THREE.Shape(); for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 2, r = 1 + 0.12 * Math.sin(a * 5) + 0.08 * Math.cos(a * 3); const x = Math.cos(a) * 0.72 * r, y = Math.sin(a) * 2.3 * r; k ? s.lineTo(x, y) : s.moveTo(x, y) }
      const pg = new THREE.ShapeGeometry(s); pg.rotateX(-Math.PI / 2)
      const pd = new THREE.Mesh(pg, MAT.glue); add(pd, 0, 0.03, -2.5)
      const bucket = cyl(0.22, 0.18, 0.4, MAT.white, 14); add(bucket, 0.62, 0.2, -0.3)
      add(cyl(0.225, 0.225, 0.08, new THREE.MeshStandardMaterial({ color: 0x5fae22 }), 14), 0.62, 0.36, -0.3)
      break
    }
    case 'magnet': {
      const hm = new THREE.Group()
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.2, 10, 20, Math.PI), MAT.red); hm.add(arc)
      for (const sd of [-1, 1]) { const leg = box(0.4, 0.6, 0.4, MAT.red); leg.position.set(sd * 0.5, -0.3, 0); hm.add(leg); const tip = box(0.42, 0.22, 0.42, MAT.steel); tip.position.set(sd * 0.5, -0.66, 0); hm.add(tip) }
      hm.rotation.x = -Math.PI / 2; hm.position.set(0, 0.22, -0.6); g.add(hm)
      break
    }
    case 'fan': {
      const stand = cyl(0.08, 0.1, 1.4, MAT.steelDark, 10); add(stand, 0, 0.7, -0.6)
      add(box(1.2, 0.1, 0.9, MAT.steelDark), 0, 0.05, -0.6)
      const head = new THREE.Group(); head.position.set(0, 1.55, -0.5); g.add(head)
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.04, 8, 32), MAT.steel); head.add(ring)
      for (let k = 0; k < 8; k++) { const sp = box(0.02, 1.56, 0.02, MAT.steel); sp.rotation.z = k * Math.PI / 8; sp.position.z = 0.12; head.add(sp) }
      const blades = new THREE.Group(); head.add(blades)
      for (let k = 0; k < 3; k++) { const bl = box(0.26, 0.68, 0.02, new THREE.MeshStandardMaterial({ color: 0x4f8fc0, roughness: 0.4 })); bl.position.y = 0.38; bl.rotation.y = 0.4; const piv = new THREE.Group(); piv.rotation.z = k * Math.PI * 2 / 3; piv.add(bl); blades.add(piv) }
      add(cyl(0.16, 0.2, 0.3, MAT.steelDark, 12), 0, 1.55, -0.72).rotation.x = Math.PI / 2
      g.userData.blades = blades
      break
    }
  }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } })
  return g
}

// ───────── パラシュートの傘（開くと後ろへ広がる）
export function makeCanopy() {
  mats()
  const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d')
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f6f2ea' : '#f07a1a'; x.fillRect(i * 32, 0, 32, 32) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  const g = new THREE.Group()
  const shell = new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 10, 0, Math.PI * 2, 0, 1.25), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.8 }))
  shell.rotation.x = Math.PI / 2; g.add(shell)
  const pts = []; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * 3.0, Math.sin(a) * 3.0, -1.0), new THREE.Vector3(0, 0, -8)) }
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x444444 })); g.add(lines)
  return g
}

// ───────── 施設（地面・線路・目盛り・塔・ネット・計測門・終わりの線・電光板・空と山）
export function makeFacility(scene, { end = 300, laneW = 1.6 } = {}) {
  mats()
  const root = new THREE.Group(); scene.add(root)
  const ground = surfaceTex({ w: 512, h: 512, base: '#b7b2a8', noise: 0.09, grime: 0.1, seed: 11, repeat: [30, 60], draw(x, w, h, r) { x.strokeStyle = 'rgba(80,76,70,.35)'; x.lineWidth = 2; x.strokeRect(1, 1, w - 2, h - 2); for (let i = 0; i < 200; i++) { x.fillStyle = 'rgba(60,56,50,.12)'; x.fillRect(r() * w, r() * h, 2, 2) } } })
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(240, 520), new THREE.MeshStandardMaterial({ map: ground, roughness: 0.95 })); gm.rotation.x = -Math.PI / 2; gm.position.set(0, 0, -end / 2 + 40); gm.receiveShadow = true; root.add(gm)
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshStandardMaterial({ color: 0x7d9a5a, roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.05; root.add(grass)
  const bal = surfaceTex({ w: 256, h: 256, base: '#6d665c', noise: 0.35, grime: 0.05, seed: 2, repeat: [1, 80] })
  const bed = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.12, end + 80), new THREE.MeshStandardMaterial({ map: bal, roughness: 1 })); bed.position.set(0, 0.06, -end / 2 + 20); bed.receiveShadow = true; root.add(bed)
  // 枕木（並べて1回で描く）
  const n = Math.floor((end + 80) / 0.65), sl = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.14, 0.24), MAT.concrete, n), m4 = new THREE.Matrix4()
  for (let i = 0; i < n; i++) { m4.makeTranslation(0, 0.17, 40 - i * 0.65); sl.setMatrixAt(i, m4) } sl.receiveShadow = true; root.add(sl)
  for (const x of [-0.75, 0.75]) { const r = box(0.08, 0.16, end + 80, MAT.steel); r.position.set(x, 0.3, -end / 2 + 20); root.add(r); const hd = box(0.12, 0.05, end + 80, MAT.steel); hd.position.set(x, 0.39, -end / 2 + 20); root.add(hd) }
  // 黄色と黒の警告線（両側）
  for (const x of [-3.4, 3.4]) { const hl = new THREE.Mesh(new THREE.PlaneGeometry(0.4, end + 60), new THREE.MeshStandardMaterial({ map: (() => { const t = MAT.hazardTex.clone(); t.needsUpdate = true; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, (end + 60) / 1.2); t.rotation = Math.PI / 2; return t })(), roughness: 0.7 })); hl.rotation.x = -Math.PI / 2; hl.position.set(x, 0.013, -end / 2 + 10); root.add(hl) }
  // 距離の札（10m ごとに床、50m ごとに柱）
  const label = (txt, big) => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = big ? '#1b2a3a' : 'rgba(0,0,0,0)'; x.fillRect(0, 0, 256, 128); x.fillStyle = big ? '#fff' : '#232323'; x.font = `800 ${big ? 78 : 70}px system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
  for (let d = 0; d <= end; d += 10) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.0), new THREE.MeshBasicMaterial({ map: label(String(d), false), transparent: true, depthWrite: false })); p.rotation.set(-Math.PI / 2, 0, Math.PI); p.position.set(-4.7, 0.02, -d); root.add(p)
    const tk = box(1.0, 0.01, 0.08, MAT.white); tk.position.set(-3.9, 0.02, -d); root.add(tk)
    if (d % 50 === 0 && d > 0) { const post = box(0.12, 2.4, 0.12, MAT.steelDark); post.position.set(-4.4, 1.2, -d); root.add(post); const bd = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: label(d + 'm', true) })); bd.position.set(-4.4, 2.5, -d + 0.07); root.add(bd); const bk = bd.clone(); bk.rotation.y = Math.PI; bk.position.z = -d - 0.07; root.add(bk) }
  }
  // 終わりの赤い線と車止め
  const red = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.6), new THREE.MeshStandardMaterial({ color: 0xd8221c, emissive: 0x500000 })); red.rotation.x = -Math.PI / 2; red.position.set(0, 0.03, -end); root.add(red)
  const stop = box(6, 1.6, 1.2, MAT.concrete); stop.position.set(0, 0.8, -end - 14); root.add(stop); const stp = box(6.02, 0.3, 1.22, MAT.hazard); stp.position.set(0, 1.2, -end - 14); root.add(stp)
  // 安全ネット（両側）
  const nc = document.createElement('canvas'); nc.width = nc.height = 64; const nx = nc.getContext('2d'); nx.strokeStyle = 'rgba(240,240,240,.85)'; nx.lineWidth = 2; for (let i = 0; i <= 64; i += 16) { nx.beginPath(); nx.moveTo(i, 0); nx.lineTo(i, 64); nx.stroke(); nx.beginPath(); nx.moveTo(0, i); nx.lineTo(64, i); nx.stroke() }
  const ntex = new THREE.CanvasTexture(nc); ntex.wrapS = ntex.wrapT = THREE.RepeatWrapping; ntex.repeat.set(80, 4)
  for (const x of [-9, 9]) {
    const net = new THREE.Mesh(new THREE.PlaneGeometry(end + 40, 4), new THREE.MeshBasicMaterial({ map: ntex, transparent: true, side: THREE.DoubleSide, depthWrite: false })); net.rotation.y = Math.PI / 2; net.position.set(x, 2, -end / 2); root.add(net)
    for (let d = -10; d <= end + 20; d += 20) { const p = cyl(0.07, 0.07, 4.2, MAT.yellow, 8); p.position.set(x, 2.1, -d); root.add(p) }
  }
  // 監視塔
  const tower = new THREE.Group(); tower.position.set(14, 0, -150); root.add(tower)
  for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) { const l = box(0.25, 12, 0.25, MAT.steelDark); l.position.set(x, 6, z); tower.add(l) }
  const cab = box(4.2, 2.6, 4.2, MAT.white); cab.position.y = 13.3; tower.add(cab); const cw = box(4.3, 1.1, 4.3, MAT.glassFront); cw.position.y = 13.6; tower.add(cw); const roof = box(4.8, 0.25, 4.8, MAT.steelDark); roof.position.y = 14.7; tower.add(roof)
  // 計測門（50m ごと）
  for (let d = 50; d < end; d += 100) {
    const gt = new THREE.Group(); gt.position.set(0, 0, -d); root.add(gt)
    for (const x of [-5.6, 5.6]) { const p = box(0.35, 6.4, 0.35, MAT.steel); p.position.set(x, 3.2, 0); gt.add(p) }
    const beam = box(11.6, 0.5, 0.5, MAT.steel); beam.position.y = 6.4; gt.add(beam)
    for (const x of [-2, 0, 2]) { const s = box(0.5, 0.35, 0.4, MAT.navy); s.position.set(x, 6.0, 0); gt.add(s); const lens = cyl(0.08, 0.08, 0.05, MAT.light, 10); lens.rotation.x = Math.PI / 2; lens.position.set(x, 5.85, 0.22); gt.add(lens) }
  }
  // 電光の速度板（右手前）
  const lc = document.createElement('canvas'); lc.width = 512; lc.height = 192; const led = new THREE.CanvasTexture(lc); led.colorSpace = THREE.SRGBColorSpace
  const board = new THREE.Group(); board.position.set(8, 0, -20); board.rotation.y = -0.5; root.add(board)
  for (const x of [-1.6, 1.6]) { const p = box(0.2, 4.4, 0.2, MAT.steelDark); p.position.set(x, 2.2, 0); board.add(p) }
  const frame = box(4.2, 1.7, 0.3, MAT.black); frame.position.y = 4.2; board.add(frame)
  const face = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 1.46), new THREE.MeshBasicMaterial({ map: led, toneMapped: false })); face.position.set(0, 4.2, 0.16); board.add(face)
  const faceB = face.clone(); faceB.rotation.y = Math.PI; faceB.position.z = -0.16; board.add(faceB)
  const setLed = (txt) => { const x = lc.getContext('2d'); x.fillStyle = '#0b0b0b'; x.fillRect(0, 0, 512, 192); x.fillStyle = '#ff9a1f'; x.font = '800 120px ui-monospace,Menlo,monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#ff6a00'; x.shadowBlur = 18; x.fillText(txt, 256, 100); led.needsUpdate = true }
  setLed('150')
  // 遠くの山と街
  const far = new THREE.Group(); root.add(far)
  const mtn = (r, h, col, n, seed) => { const s = new THREE.Shape(); let sd = seed; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; s.moveTo(-r, 0); for (let i = 0; i <= n; i++) s.lineTo(-r + 2 * r * i / n, h * (0.35 + 0.65 * rnd())); s.lineTo(r, 0); return new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: col, fog: true })) }
  const m1 = mtn(900, 140, 0x8fa3b5, 40, 5); m1.position.set(0, -2, -900); far.add(m1)
  const m2 = mtn(700, 90, 0x7d93a6, 30, 9); m2.position.set(120, -2, -760); far.add(m2)
  const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xa9b8c6 }), 70)
  for (let i = 0; i < 70; i++) { const w = 8 + (i * 37) % 14, h = 12 + (i * 53) % 55; m4.compose(new THREE.Vector3(-300 + i * 9 + ((i * 13) % 5), h / 2, -760 - ((i * 29) % 80)), new THREE.Quaternion(), new THREE.Vector3(w, h, w)); city.setMatrixAt(i, m4) } far.add(city)
  return { root, setLed }
}

// 空（上が青く地平線が白っぽい）
export function makeSky(scene) {
  const g = new THREE.SphereGeometry(1500, 24, 12)
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(0x3d7cc9) }, mid: { value: new THREE.Color(0x9cc4e8) }, bot: { value: new THREE.Color(0xe9eef0) } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vp; void main(){ float h = vp.y; vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.6, h)) : mix(bot, mid, smoothstep(-0.02, 0.12, h)); gl_FragColor = vec4(c,1.); }' })
  const sky = new THREE.Mesh(g, m); scene.add(sky); return sky
}
