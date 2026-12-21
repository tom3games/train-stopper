// 画面の流れ（タイトル→遊び方→編集→実験→結果→編集…）と操作
window.__jsUp = true
import { createView } from './view.js'
import { createSim, runAll, report, canPlace, layoutCost, TRACK, ROWS, RULES_VERSION, normalize, nextLvl } from './sim.js'
import { ITEMS, ORDER, CATS } from './items.js'
import { TXT } from './i18n.js'

const $ = id => document.getElementById(id)
const bar = $('ldBar'), setLoad = p => { bar.style.width = Math.round(p * 100) + '%' }
setLoad(0.35)
const Snd = window.Snd
const SND = s => ['snd/' + s + '.mp3']
Snd.def({ horn: ['snd/horn1.mp3', 'snd/horn2.mp3'], crash: ['snd/crash1.mp3', 'snd/crash2.mp3'], rock: ['snd/rock1.mp3', 'snd/rock2.mp3'], metal: ['snd/metal1.mp3', 'snd/metal2.mp3'], spring: ['snd/spring1.mp3', 'snd/spring2.mp3'], cloth: ['snd/cloth1.mp3', 'snd/cloth2.mp3'], whoosh: SND('whoosh'), grunt: ['snd/grunt1.mp3', 'snd/grunt2.mp3', 'snd/grunt3.mp3'], ooh: SND('ooh'), win: SND('win'), lose: SND('lose'), ok: SND('ok'), select: SND('select'), err: SND('err'), drop: SND('drop'), pop: SND('pop'), splash: SND('splash') })

// ───── 言語と保存
const LS = { get(k, d) { try { const v = localStorage.getItem('ts_' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set(k, v) { try { localStorage.setItem('ts_' + k, JSON.stringify(v)) } catch (e) {} } }
const qs = new URLSearchParams(location.search)
let lang = qs.get('lang') || LS.get('lang', null) || ((navigator.language || 'ja').startsWith('ko') ? 'ko' : (navigator.language || 'ja').startsWith('ja') ? 'ja' : 'en')
if (!TXT[lang]) lang = 'en'
let T = TXT[lang]
let muted = LS.get('mute', false); Snd.setMute(muted)

// ───── 道具の記号（白黒の線画）
const ICON = {
  tire: '<g fill="none" stroke="#222" stroke-width="3"><ellipse cx="24" cy="12" rx="15" ry="5"/><ellipse cx="24" cy="21" rx="15" ry="5"/><ellipse cx="24" cy="30" rx="15" ry="5"/><path d="M9 12v18M39 12v18"/></g>',
  mattress: '<rect x="6" y="9" width="36" height="22" rx="6" fill="#fff" stroke="#222" stroke-width="3"/><path d="M14 9v22M24 9v22M34 9v22" stroke="#3a64a8" stroke-width="2"/>',
  concrete: '<path d="M8 32l6-6 2-16h16l2 16 6 6z" fill="#bdb8ae" stroke="#222" stroke-width="3" stroke-linejoin="round"/><path d="M14 24h20" stroke="#e0b310" stroke-width="3"/>',
  spring: '<path d="M6 20h4l3-9 4 18 4-18 4 18 4-18 4 18 3-9" fill="none" stroke="#222" stroke-width="3" stroke-linejoin="round"/><rect x="38" y="9" width="5" height="22" fill="#c8261e"/>',
  chute: '<path d="M6 20a18 13 0 0 1 36 0z" fill="#f07a1a" stroke="#222" stroke-width="3"/><path d="M6 20l18 14 18-14M15 20l9 14 9-14" stroke="#222" stroke-width="1.6" fill="none"/>',
  oyaji: '<circle cx="24" cy="9" r="6" fill="#e2b08a" stroke="#222" stroke-width="2.5"/><path d="M18 7a6 4 0 0 1 12 0" fill="#222"/><path d="M17 16h14l2 11h-6l-1 9h-4l-1-9h-6z" fill="#3a3f4a" stroke="#222" stroke-width="2"/><path d="M31 18l11 4M17 18l-6 6" stroke="#222" stroke-width="3" stroke-linecap="round"/><path d="M24 16v8" stroke="#b01e2a" stroke-width="2.5"/>',
  car: '<path d="M4 27v-6l6-2 6-7h14l7 7 6 2v6z" fill="#e9e4d6" stroke="#222" stroke-width="3" stroke-linejoin="round"/><circle cx="13" cy="28" r="4" fill="#222"/><circle cx="35" cy="28" r="4" fill="#222"/>',
  tank: '<rect x="10" y="6" width="28" height="26" rx="3" fill="#cfe9f7" stroke="#222" stroke-width="3"/><path d="M10 16h28" stroke="#4aa6d8" stroke-width="3"/><path d="M10 33h28" stroke="#8a6a46" stroke-width="4"/>',
  balloon: '<ellipse cx="24" cy="15" rx="12" ry="13" fill="#e23a3a" stroke="#222" stroke-width="3"/><path d="M24 28q-3 4 0 8" stroke="#222" stroke-width="2" fill="none"/>',
  rubber: '<rect x="6" y="14" width="8" height="20" fill="#f2c21b" stroke="#222" stroke-width="2.5"/><path d="M14 20q8-12 14 0t14 0" fill="none" stroke="#222" stroke-width="3.5"/>',
  chain: '<rect x="6" y="14" width="8" height="20" fill="#f2c21b" stroke="#222" stroke-width="2.5"/><g fill="none" stroke="#222" stroke-width="3"><ellipse cx="20" cy="20" rx="5" ry="3.5"/><ellipse cx="28" cy="20" rx="5" ry="3.5"/><ellipse cx="36" cy="20" rx="5" ry="3.5"/></g>',
  suction: '<path d="M30 6a16 16 0 0 0 0 28z" fill="#d2222a" stroke="#222" stroke-width="3"/><path d="M30 20H8" stroke="#222" stroke-width="4"/>',
  glue: '<path d="M6 28q4-8 10-5t12-3 14 4q2 6-8 7t-28-3z" fill="#9be03a" stroke="#222" stroke-width="2.5"/><path d="M30 6h10v10H30z" fill="#fff" stroke="#222" stroke-width="2.5"/>',
  magnet: '<path d="M10 8v14a14 14 0 0 0 28 0V8h-8v14a6 6 0 0 1-12 0V8z" fill="#c8261e" stroke="#222" stroke-width="2.5"/><path d="M10 8h8v5h-8zM30 8h8v5h-8z" fill="#ddd" stroke="#222" stroke-width="2"/>',
  fan: '<circle cx="24" cy="17" r="13" fill="none" stroke="#222" stroke-width="3"/><path d="M24 17l-3-10h6zM24 17l10 4-3 5zM24 17l-10 4 3 5z" fill="#4f8fc0" stroke="#222" stroke-width="1.5"/><path d="M24 30v6M16 36h16" stroke="#222" stroke-width="3"/>',
  rocket: '<path d="M8 20l8-7h18l6 7-6 7H16z" fill="#fff" stroke="#222" stroke-width="3" stroke-linejoin="round"/><path d="M40 20h4M8 20l-4-5M8 20l-4 5" stroke="#e8612c" stroke-width="3"/><circle cx="22" cy="20" r="3" fill="#c8261e"/>',
}
const svg = (inner, vb = '0 0 48 40') => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`
const TOOLI = {
  undo: '<path d="M8 9H4V5M4 9a8 8 0 1 1 2 7" fill="none" stroke="#222" stroke-width="2.2" stroke-linecap="round"/>',
  redo: '<path d="M16 9h4V5M20 9a8 8 0 1 0-2 7" fill="none" stroke="#222" stroke-width="2.2" stroke-linecap="round"/>',
  rot: '<path d="M12 4a8 8 0 1 1-7 4M5 3v5h5" fill="none" stroke="#222" stroke-width="2.2" stroke-linecap="round"/>',
  dup: '<rect x="4" y="8" width="11" height="12" fill="none" stroke="#222" stroke-width="2"/><rect x="9" y="4" width="11" height="12" fill="#fff" stroke="#222" stroke-width="2"/>',
  del: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" fill="none" stroke="#222" stroke-width="2.2"/>',
  clear: '<path d="M4 20h16M6 16l10-10 3 3-10 10H6z" fill="none" stroke="#222" stroke-width="2.2"/>',
  slots: '<path d="M5 4h11l3 3v13H5z" fill="none" stroke="#222" stroke-width="2.2"/><path d="M8 4v5h7V4M8 20v-6h8v6" fill="none" stroke="#222" stroke-width="2"/>',
  pause: '<path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="#222"/>', play: '<path d="M7 5l12 7-12 7z" fill="#222"/>',
  sndOn: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16 8a5 5 0 0 1 0 8M18 5a9 9 0 0 1 0 14" stroke="#fff" stroke-width="2" fill="none"/>',
  sndOff: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16 9l6 6M22 9l-6 6" stroke="#fff" stroke-width="2"/>',
}
const tsvg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${TOOLI[k]}</svg>`

// ───── 画面
const views = ['vTitle', 'vHow', 'vEdit', 'vRun', 'vResult']
let cur = null
function show(id) { for (const v of views) $(v).hidden = v !== id; cur = id; document.body.dataset.view = id }

const canvas = $('cv')
const view = createView(canvas, { low: /Android|iPhone|iPad/.test(navigator.userAgent) && (navigator.hardwareConcurrency || 4) <= 4, keep: qs.has('keep') })
setLoad(0.7)

// ───── 編集の状態
let layout = (LS.get('layout', null) || { v: RULES_VERSION, items: [] }).items.filter(p => ORDER.includes(p.type) && p.row >= 0 && p.row < ROWS)
normalize(layout)
let hist = [], fut = [], selType = null, selIdx = -1, cat = 'all', msg = null
const snap = () => JSON.stringify(layout)
function commit(prev) { hist.push(prev); if (hist.length > 80) hist.shift(); fut = []; LS.set('layout', { v: RULES_VERSION, items: layout }); refresh() }
function place(type, row, lane) {
  const why = canPlace(layout, type, row, lane)
  if (why) { say(T.why[why], true); Snd.play('err', { vol: 0.5 }); return false }
  const prev = snap(); layout.push({ type, row, lane, rot: 0, lvl: nextLvl(layout, row, lane) }); selIdx = -1; commit(prev); Snd.play('drop', { vol: 0.7 }); view.setLayout(layout); return true
}
function moveTo(idx, row, lane) {
  const p = layout[idx]; if (!p) return false
  const why = canPlace(layout, p.type, row, lane, idx)
  if (why) { say(T.why[why], true); Snd.play('err', { vol: 0.5 }); return false }
  const prev = snap(); const lv = nextLvl(layout, row, lane, idx); p.row = row; p.lane = lane; p.lvl = lv + 0.5; normalize(layout); commit(prev); view.setLayout(layout); Snd.play('drop', { vol: 0.6 }); return true
}
function removeAt(idx) { if (idx < 0) return; const prev = snap(); layout.splice(idx, 1); normalize(layout); selIdx = -1; commit(prev); view.setLayout(layout) }
function say(t, bad) { msg = { t, bad }; renderMsg(); clearTimeout(say.tm); say.tm = setTimeout(() => { msg = null; renderMsg() }, 1800) }
const idxAt = (row, lane, at) => { let best = -1; layout.forEach((p, i) => { if (p.row === row && p.lane === lane && (at == null ? (best < 0 || (p.lvl || 0) > (layout[best].lvl || 0)) : (p.lvl || 0) === at)) best = i }); return best }

function renderMsg() {
  const el = $('eMsg')
  if (msg) { el.className = 'eMsg' + (msg.bad ? ' bad' : ''); el.textContent = msg.t; return }
  el.className = 'eMsg'
  const t = selIdx >= 0 ? layout[selIdx].type : selType
  if (t) el.innerHTML = `<b>${T.names[t]}</b>${ITEMS[t].cost}pt ・ ${T.desc[t]}`
  else el.textContent = T.place
}
function renderTray() {
  $('cats').hidden = true
  const left = TRACK.budget - layoutCost(layout)
  $('tray').innerHTML = ORDER.map(t => `<button class="card${t === selType ? ' on' : ''}${ITEMS[t].cost > left ? ' no' : ''}" data-t="${t}"><span class="pr">${ITEMS[t].cost}</span>${svg(ICON[t])}<span class="nm">${T.names[t]}</span></button>`).join('')
}
function refresh() {
  const used = layoutCost(layout), left = TRACK.budget - used
  $('eBud').textContent = left; $('eBudBar').style.width = (left / TRACK.budget * 100) + '%'; $('eBud').parentElement.classList.toggle('low', left < 10)
  $('eCnt').textContent = layout.length + T.items
  $('tUndo').disabled = !hist.length; $('tRedo').disabled = !fut.length
  for (const k of ['tRot', 'tDup', 'tDel']) $(k).disabled = selIdx < 0
  $('tClear').disabled = !layout.length
  view.setSelected(selIdx >= 0 ? layout[selIdx] : null)
  renderTray(); renderMsg()
}
function applyLang() {
  T = TXT[lang]; document.documentElement.lang = lang; LS.set('lang', lang)
  $('tTitle').innerHTML = T.title.split('|').map(x => `<span class="tl">${x}</span>`).join(''); $('tSub').textContent = T.sub; $('tTag').textContent = T.tag; $('bStart').textContent = T.start
  $('tLang').textContent = $('rLang').textContent = lang.toUpperCase()
  $('eBudL').textContent = T.budget; $('eV0').textContent = T.speed0 + ' 150km/h'; $('eLim').textContent = T.limit + ' 300m'
  for (const [id, k] of [['tUndo', 'undo'], ['tRedo', 'redo'], ['tRot', 'rot'], ['tDup', 'dup'], ['tDel', 'del'], ['tClear', 'clear'], ['tSlots', 'slots']]) $(id).innerHTML = tsvg(k) + `<span>${T.tools[k]}</span>`
  $('bRun').textContent = T.run; $('rRemL').textContent = T.hud.remain; $('rDmgL').textContent = T.hud.dmg; $('rGL').textContent = T.hud.g; $('rTL').textContent = T.hud.t
  $('cStop').textContent = T.stopRun; $('cCam').textContent = T.cam[view.camMode]
  $('bAgain').textContent = T.again; $('bReplay').textContent = T.replay; $('ldTxt').textContent = T.loading
  $('tSnd').innerHTML = tsvg(muted ? 'sndOff' : 'sndOn')
  refresh(); if (cur === 'vResult' && lastRep) renderResult(lastRep, lastRec)
  if (cur === 'vHow') renderHow()
}

// ───── 遊び方（3ページ・下に広告の場所）
let howPage = 0, howFrom = 'start'
const HOWPIC = [
  '<rect x="0" y="70" width="220" height="40" fill="#b7b2a8"/><path d="M30 92h160M30 100h160" stroke="#555" stroke-width="3"/><rect x="60" y="76" width="28" height="12" rx="3" fill="#fff" stroke="#222" stroke-width="2"/><rect x="100" y="76" width="28" height="12" fill="#2e9e5a" opacity=".6" stroke="#2e9e5a" stroke-width="2"/><circle cx="118" cy="56" r="11" fill="#fff" stroke="#222" stroke-width="3"/><path d="M118 67v8" stroke="#222" stroke-width="3"/><g transform="translate(150 14)" fill="#f2c21b" stroke="#111" stroke-width="2"><rect width="50" height="26" rx="4"/><text x="25" y="18" font-size="13" font-weight="900" text-anchor="middle" fill="#111" stroke="none">100</text></g>',
  '<rect x="0" y="70" width="220" height="40" fill="#b7b2a8"/><path d="M0 92h220M0 100h220" stroke="#555" stroke-width="3"/><path d="M10 88V56q2-10 16-11h52q14 2 18 20v23z" fill="#d7dbe0" stroke="#222" stroke-width="3"/><rect x="10" y="74" width="86" height="5" fill="#e8612c"/><path d="M104 60h26M108 68h30M104 76h22" stroke="#1b2a3a" stroke-width="3" stroke-linecap="round"/><rect x="150" y="72" width="22" height="18" rx="4" fill="#fff" stroke="#222" stroke-width="2"/><rect x="200" y="60" width="8" height="40" fill="#d0342a"/>',
  '<rect x="18" y="12" width="184" height="88" rx="4" fill="#f6f3ea" stroke="#222" stroke-width="2"/><path d="M34 34h100M34 50h80M34 66h90" stroke="#999" stroke-width="5" stroke-linecap="round"/><g transform="rotate(-10 160 62)"><rect x="128" y="44" width="64" height="30" rx="5" fill="none" stroke="#2e9e5a" stroke-width="4"/><text x="160" y="66" font-size="16" font-weight="900" text-anchor="middle" fill="#2e9e5a">OK</text></g>',
]
function renderHow() {
  const [h, p] = T.how[howPage]
  $('howNo').textContent = (howPage + 1) + '/' + T.how.length; $('howH').textContent = h; $('howP').textContent = p; $('howPic').innerHTML = HOWPIC[howPage]
  $('howNext').textContent = howPage < T.how.length - 1 ? T.next : T.go
}
function openHow(from) { howPage = 0; howFrom = from; show('vHow'); renderHow() }

// ───── 実験
let sim = null, speedMul = 1, paused = false, acc = 0, endWait = 0, replaying = false, lastRep = null, lastRec = null, runLayout = null
const SPEEDS = [1, 2, 0.25]
function startRun(replay = false) {
  if (!replay && !layout.length) { /* 何も置かなくても試せる（失敗が分かる） */ }
  runLayout = JSON.parse(JSON.stringify(layout)); replaying = replay
  sim = createSim(runLayout); view.startRun(sim, runLayout); acc = 0; endWait = 0; paused = false; speedMul = 1
  $('cSpeed').textContent = 'x1'; $('cPause').innerHTML = tsvg('pause'); $('cCam').textContent = T.cam[view.camMode]
  show('vRun'); Snd.play('horn', { vol: 0.9 }); Snd.loop('run', 'snd/run.mp3', 0.5); Snd.loop('wind', 'snd/wind.mp3', 0.0001)
  window.__tsRuns = (window.__tsRuns || 0) + 1
}
const ITEM_SND = { concrete: ['rock', 'crash'], car: ['crash', 'metal'], spring: ['spring'], mattress: ['cloth'], tire: ['cloth', 'metal'], tank: ['splash'], balloon: ['cloth'], oyaji: ['grunt'], suction: ['cloth'], fan: ['metal'] }
view.onEvent = e => {
  const vol = Math.min(1, 0.35 + Math.abs(e.v) / 40)
  if (e.type === 'hit') { for (const s of ITEM_SND[e.item] || []) Snd.play(s, { vol, jitter: 0.08 }) }
  else if (e.type === 'eject') { if (e.why === 'pop') Snd.play('pop', { vol: 1 }); else if (e.why === 'net') { Snd.play('grunt', { vol: 0.8, rate: 1.2 }); if (Math.random() < 0.25) Snd.play('ooh', { vol: 0.35 }) } else if (e.why === 'shatter') Snd.play('rock', { vol }); else if (e.why === 'launch') Snd.play('spring', { vol: 1, rate: 0.7 }) }
  else if (e.type === 'deploy' || e.type === 'ignite') Snd.play('whoosh', { vol: 0.8 })
  else if (e.type === 'snap') Snd.play('metal', { vol: 1 })
  else if (e.type === 'rebound') Snd.play('spring', { vol: 1, rate: 0.8 })
  else if (e.type === 'burst') Snd.play('splash', { vol: 1 })
}
function hud() {
  const s = sim; if (!s) return
  $('rSpd').textContent = Math.round(Math.abs(s.V) * 3.6)
  $('rRem').textContent = Math.max(0, Math.round(TRACK.end - s.X)) + 'm'
  $('rDmg').textContent = Math.round(s.dmg) + '%'
  $('rG').textContent = (Math.max(0, s.decel) / 9.8).toFixed(1) + 'G'
  $('rT').textContent = s.t.toFixed(1) + 's'
  const chute = s.items.some(it => it.kind === 'chute' && it.state === 'active')
  if (Snd.loops.run && Snd.loops.run.g) Snd.loops.run.g.gain.value = 0.08 + Math.min(0.55, Math.abs(s.V) / 70)
  if (Snd.loops.wind && Snd.loops.wind.g) Snd.loops.wind.g.gain.value = chute ? Math.min(0.5, Math.abs(s.V) / 60) : 0.0001
}
function finishRun() {
  Snd.loop('run', null); Snd.loop('wind', null)
  const rep = report(sim, runLayout)
  Snd.play(rep.ok ? 'win' : 'lose', { vol: 0.9 })
  let rec = LS.get('rec', {}), nb = false
  if (!replaying && rep.ok) {
    const upd = (k, v, better) => { if (rec[k] == null || better(v, rec[k])) { rec[k] = v; if (k === 'hi') nb = true } }
    upd('hi', rep.score, (a, b) => a > b); upd('cheap', rep.used, (a, b) => a < b); upd('short', Math.round(rep.stop), (a, b) => a < b); upd('safe', Math.round(rep.dmg), (a, b) => a < b)
    LS.set('rec', rec)
  }
  const prevHi = lastRec && lastRec.hi
  lastRep = rep; lastRec = { ...rec, nb, prevHi }
  renderResult(rep, lastRec); show('vResult')
  window.__tsLast = rep
}
function renderResult(r, rec) {
  const R = T.res, f1 = v => (Math.round(v * 10) / 10).toFixed(1)
  const nm = p => T.names[p.type]
  const uniq = arr => { const m = {}; for (const p of arr) m[p.type] = (m[p.type] || 0) + 1; const e = Object.entries(m).sort((a, b) => b[1] - a[1]); return e.slice(0, 2).map(([k, n]) => T.names[k] + (n > 1 ? '×' + n : '')).join(lang === 'en' ? ', ' : '、') + (e.length > 2 ? ' …' : '') || R.none }
  const best = rec.hi
  $('paper').innerHTML = `
    <h3><span>${R.report}</span><span>No.${String(window.__tsRuns || 1).padStart(3, '0')}</span></h3>
    <div class="stamp ${r.ok ? 'ok' : 'ng'}">${r.ok ? R.okT : R.ngT}</div>
    <div class="hero"><b>${Math.round(r.stop)}</b><span>m</span></div>
    <div class="whyL">${R.why[r.why] || ''}</div>
    <dl class="rows">
      <dt>${R.v0}</dt><dd>150 km/h</dd>
      <dt>${R.left}</dt><dd>${Math.round(r.left)} m</dd>
      ${r.ok ? '' : `<dt>${R.vLeft}</dt><dd>${Math.round(r.vLeft * 3.6)} km/h</dd>`}
      <dt>${R.dmg}</dt><dd>${Math.round(r.dmg)}%</dd>
      <dt>${R.used}</dt><dd>${r.used} / 100</dd>
      <dt>${R.count}</dt><dd>${r.count}</dd>
      <dt>${R.top}</dt><dd>${r.top ? nm(r.top) + ' ' + Math.round(r.top.E) + '%' : R.none}</dd>
      <dt>${R.broken}</dt><dd>${uniq(r.broken)}</dd>
      <dt>${R.idle}</dt><dd>${uniq(r.idle)}</dd>
    </dl>
    ${r.hint ? `<div class="hintL">${T.hint[r.hint]}</div>` : ''}
    <div class="scoreL"><span>${R.score} <b>${r.ok ? r.score : '-'}</b></span><small>${rec.nb ? R.newBest : best != null ? R.best + ' ' + best + (r.ok ? ` (${R.diff} ${r.score - best >= 0 ? '+' : ''}${r.score - best})` : '') : ''}</small></div>`
}

// ───── ループ
let last = performance.now()
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now
  if (cur === 'vRun' && sim) {
    // 道具を使い切って終点まで遠い間は早送り（残り40mで戻す）。計算の刻みは同じなので結果は変わらない
    const coast = !sim.done && sim.X < TRACK.end - 40 && sim.items.every(it => it.state === 'spent' || it.kind === 'chute' || (it.state === 'idle' && it.x < sim.X - 2))
    if (!paused) { acc += dt * speedMul * (coast ? 4 : 1); let n = 0; while (acc >= 1 / 60 && n < 48) { acc -= 1 / 60; n++; if (!sim.done) sim.step(); view.simTick() } }
    hud()
    if (sim.done) { endWait += dt; if (endWait > (sim.done.ok ? 1.6 : 1.4)) finishRun() }
  }
  view.frame(dt)
  requestAnimationFrame(loop)
}

// ───── 指の操作（編集）
const ptrs = new Map(); let drag = null
canvas.addEventListener('pointerdown', e => {
  if (cur !== 'vEdit') return
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY })
  if (ptrs.size === 1) { const c = view.pick(e.clientX, e.clientY); const i = c ? (c.idx != null ? c.idx : idxAt(c.row, c.lane)) : -1; drag = { moved: false, item: i >= 0 && i === selIdx ? i : -1, focus: view.ed.focus } }
  else { const [a, b] = [...ptrs.values()]; drag = { pinch: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.ed.zoom, my: (a.y + b.y) / 2, focus: view.ed.focus, moved: true } }
})
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p || !drag) return
  p.x = e.clientX; p.y = e.clientY
  if (drag.pinch) { const [a, b] = [...ptrs.values()]; if (!b) return; const d = Math.hypot(a.x - b.x, a.y - b.y); view.ed.zoom = Math.min(2.2, Math.max(0.55, drag.zoom * drag.pinch / Math.max(20, d))); view.ed.focus = clampF(drag.focus - ((a.y + b.y) / 2 - drag.my) * 0.12 * view.ed.zoom); return }
  if (Math.hypot(p.x - p.x0, p.y - p.y0) > 9) drag.moved = true
  if (!drag.moved) return
  if (drag.item >= 0) { const c = view.pick(p.x, p.y); if (c && c.row >= 0) view.setGhost(layout[drag.item].type, c.row, c.lane, !canPlace(layout, layout[drag.item].type, c.row, c.lane, drag.item)); return }
  view.ed.focus = clampF(drag.focus - (p.y - p.y0) * 0.11 * view.ed.zoom)
})
const clampF = f => Math.max(-15, Math.min(TRACK.end - 40, f))
function endPtr(e) {
  const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId); if (!p || !drag) return
  if (drag.pinch) { if (!ptrs.size) drag = null; return }
  const d = drag; drag = null
  if (d.item >= 0 && d.moved) { const c = view.pick(p.x, p.y); view.setGhost(selType, null); if (c && c.row >= 0) moveTo(d.item, c.row, c.lane); return }
  if (d.moved) return
  tapAt(p.x, p.y)
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr)
canvas.addEventListener('wheel', e => { if (cur !== 'vEdit') return; if (e.ctrlKey) view.ed.zoom = Math.min(2.2, Math.max(0.55, view.ed.zoom * (1 + e.deltaY * 0.01))); else view.ed.focus = clampF(view.ed.focus - e.deltaY * 0.05) }, { passive: true })
function tapAt(x, y) {
  const c = view.pick(x, y); if (!c || c.row < 0) { selIdx = -1; refresh(); return }
  const i = c.idx != null ? c.idx : idxAt(c.row, c.lane)
  if (i >= 0 && selType && selIdx < 0 && !canPlace(layout, selType, c.row, c.lane)) { place(selType, c.row, c.lane); view.setGhost(selType, c.row, c.lane, !canPlace(layout, selType, c.row, c.lane)); return }
  if (i >= 0) { selIdx = i === selIdx ? -1 : i; selType = null; view.setGhost(null); Snd.play('select', { vol: 0.6 }); refresh(); return }
  if (selIdx >= 0) { selIdx = -1; refresh(); return }
  if (selType) { place(selType, c.row, c.lane); view.setGhost(selType, c.row, c.lane, !canPlace(layout, selType, c.row, c.lane)) }
  else say(T.place)
}

// ───── ボタン
$('tray').addEventListener('click', e => { const b = e.target.closest('.card'); if (!b) return; const t = b.dataset.t; selType = selType === t ? null : t; selIdx = -1; view.setGhost(selType, null); Snd.play('select', { vol: 0.6 }); refresh() })
$('cats').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; cat = b.dataset.c; renderTray() })
$('tUndo').onclick = () => { if (!hist.length) return; fut.push(snap()); layout = normalize(JSON.parse(hist.pop())); selIdx = -1; LS.set('layout', { v: RULES_VERSION, items: layout }); view.setLayout(layout); refresh() }
$('tRedo').onclick = () => { if (!fut.length) return; hist.push(snap()); layout = normalize(JSON.parse(fut.pop())); selIdx = -1; LS.set('layout', { v: RULES_VERSION, items: layout }); view.setLayout(layout); refresh() }
$('tRot').onclick = () => { if (selIdx < 0) return; const prev = snap(); layout[selIdx].rot = ((layout[selIdx].rot || 0) + 1) % 4; commit(prev); view.setLayout(layout) }
$('tDel').onclick = () => removeAt(selIdx)
$('tDup').onclick = () => {
  if (selIdx < 0) return; const p = layout[selIdx]
  for (let r = p.row; r < ROWS; r++) for (const ln of [p.lane, 0, 1, 2]) { const why = canPlace(layout, p.type, r, ln); if (!why) { const prev = snap(); layout.push({ type: p.type, row: r, lane: ln, rot: p.rot || 0, lvl: nextLvl(layout, r, ln) }); selIdx = layout.length - 1; commit(prev); view.setLayout(layout); Snd.play('drop'); return } if (why === 'budget' || why === 'max') { say(T.why[why], true); return } }
}
$('tClear').onclick = () => openSheet(`<h4>${T.clearQ}</h4><div class="row2"><button id="sNo" style="background:#fff">${T.no}</button><button id="sYes" style="background:#d0342a;color:#fff">${T.yes}</button></div>`, { sNo: closeSheet, sYes: () => { const prev = snap(); layout = []; selIdx = -1; commit(prev); view.setLayout(layout); closeSheet() } })
$('tSlots').onclick = () => {
  const slots = LS.get('slots', [null, null, null])
  const rows = slots.map((s, i) => `<div class="slotRow"><span>${T.slot}${i + 1}：${s ? s.items.length + T.items + ' / ' + layoutCost(s.items) + 'pt' : T.empty}</span><button data-s="${i}">${T.save}</button><button data-l="${i}" ${s ? '' : 'disabled'}>${T.load}</button></div>`).join('')
  openSheet(`<h4>${T.tools.slots}</h4>${rows}<div class="row2"><button id="sClose" style="background:#fff">${T.close}</button></div>`, { sClose: closeSheet })
  $('sheetIn').onclick = e => {
    const b = e.target.closest('button'); if (!b) return
    if (b.dataset.s != null) { slots[+b.dataset.s] = { v: RULES_VERSION, items: JSON.parse(snap()), at: Date.now() }; LS.set('slots', slots); closeSheet(); toast(T.saved) }
    if (b.dataset.l != null && slots[+b.dataset.l]) { const prev = snap(); layout = normalize(slots[+b.dataset.l].items.filter(p => ORDER.includes(p.type)).map(p => ({ ...p }))); selIdx = -1; commit(prev); view.setLayout(layout); closeSheet(); toast(T.loaded) }
  }
}
function openSheet(html, handlers) { $('sheetIn').innerHTML = html; $('sheet').hidden = false; $('sheetIn').onclick = null; for (const k in handlers) $(k).onclick = handlers[k] }
function closeSheet() { $('sheet').hidden = true }
$('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet() })
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.tm); toast.tm = setTimeout(() => el.hidden = true, 1300) }
$('bRun').onclick = () => { Snd.init(); selIdx = -1; view.setGhost(null); startRun(false) }
$('cPause').onclick = () => { paused = !paused; $('cPause').innerHTML = tsvg(paused ? 'play' : 'pause') }
$('cSpeed').onclick = () => { speedMul = SPEEDS[(SPEEDS.indexOf(speedMul) + 1) % SPEEDS.length]; $('cSpeed').textContent = 'x' + speedMul }
$('cCam').onclick = () => { view.camMode = (view.camMode + 1) % 5; $('cCam').textContent = T.cam[view.camMode] }
$('cStop').onclick = () => { Snd.loop('run', null); Snd.loop('wind', null); sim = null; view.endRun(); view.setLayout(layout); show('vEdit'); refresh() }
$('bAgain').onclick = () => { Snd.init(); view.endRun(); view.setLayout(layout); show('vEdit'); refresh() }
$('bReplay').onclick = () => { Snd.init(); layoutBackup = layout; layout = runLayout; startRun(true); layout = layoutBackup }
let layoutBackup = null
$('bShare').onclick = () => {
  const r = lastRep; if (!r) return
  const txt = T.shareText({ ok: r.ok, stop: Math.round(r.stop), used: r.used, dmg: Math.round(r.dmg), score: r.score, why: T.res.why[r.why] })
  const url = 'https://tom3games.com/play/train-stopper/'
  window.open('https://x.com/intent/tweet?text=' + encodeURIComponent(txt + '\n' + T.by + '\n#TrainStopper') + '&url=' + encodeURIComponent(url), '_blank', 'noopener')
}
$('bStart').onclick = () => { Snd.init(); if (!sessionStorage.getItem('ts_how')) { sessionStorage.setItem('ts_how', '1'); openHow('start') } else goEdit() }
$('bHelp').onclick = () => { Snd.init(); openHow('help') }
$('howNext').onclick = () => { Snd.play('select', { vol: 0.5 }); if (howPage < T.how.length - 1) { howPage++; renderHow() } else if (howFrom === 'help') { show('vTitle'); view.setTitle(true) } else goEdit() }
function goEdit() { view.setTitle(false); view.endRun(); view.setLayout(layout); show('vEdit'); refresh() }
const nextLang = () => { lang = { ja: 'en', en: 'ko', ko: 'ja' }[lang]; applyLang() }
$('tLang').onclick = nextLang; $('rLang').onclick = nextLang
$('tSnd').onclick = () => { muted = !muted; Snd.setMute(muted); LS.set('mute', muted); $('tSnd').innerHTML = tsvg(muted ? 'sndOff' : 'sndOn') }
window.addEventListener('keydown', e => {
  if (cur !== 'vEdit') return
  if ((e.metaKey || e.ctrlKey) && e.key === 'z') { (e.shiftKey ? $('tRedo') : $('tUndo')).click() }
  else if (e.key === 'Delete' || e.key === 'Backspace') $('tDel').click()
  else if (e.key === 'r') $('tRot').click()
})

// ───── 起動
view.setLayout(layout); view.setTitle(true); applyLang(); show('vTitle')
requestAnimationFrame(t => { last = t; loop(t) })
const hideLoad = () => { setLoad(1); $('load').style.transition = 'opacity .35s'; $('load').style.opacity = '0'; setTimeout(() => $('load').hidden = true, 380) }
view.loadPhysics()

// 検査用の窓口
window.ts = {
  get view() { return cur }, get layout() { return layout }, set layout(v) { layout = v; view.setLayout(layout); refresh() },
  place, moveTo, removeAt, canPlace: (t, r, l) => canPlace(layout, t, r, l), cost: () => layoutCost(layout), left: () => TRACK.budget - layoutCost(layout),
  cellXY: (r, l) => view.cellXY(r, l), get sim() { return sim }, get rep() { return lastRep }, runAll: L => report(runAll(L), L),
  setSpeed: v => { speedMul = v }, focus: f => { view.ed.focus = f }, ed: view.ed, ragN: () => view.ragN(), meshesSkinned: () => view.meshes().filter(m => m.userData.oyaji && m.userData.oyaji.userData.man).length, camFix: v => { view.camFix = v }, poseMs: () => view.poseMs(), ragInfo: () => view.ragInfo(), debrisN: () => view.debrisN(), get physics() { return view.physicsOn() }, selType: t => { selType = t; refresh() }, get selIdx() { return selIdx },
  dbg: { pause: () => { paused = true }, step: n => { for (let i = 0; i < n; i++) { if (sim && !sim.done) sim.step(); view.simTick() } } },
}
// 人のモデルを読み終えてから始める（読めなければ 10 秒で前の絵のまま始める）
Promise.race([view.peopleP, new Promise(r => setTimeout(() => r(false), 10000))]).then(ok => {
  window.__tsPeople = !!ok
  view.setLayout(layout); hideLoad(); window.__tsReady = true
})
window.__tsCalls = () => [view.renderer.info.render.calls, view.renderer.info.render.triangles]
