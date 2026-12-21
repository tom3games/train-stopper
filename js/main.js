// 画面の流れ（タイトル→遊び方→打ち返し→結果→もう一回）と操作
window.__jsUp = true
import { createStage } from './stage.js'
import { createGame, summary, G } from './game.js'
import { TXT } from './i18n.js'

const $ = id => document.getElementById(id)
const bar = $('ldBar'), setLoad = p => { bar.style.width = Math.round(p * 100) + '%' }
setLoad(0.35)
const Snd = window.Snd
const SND = s => ['snd/' + s + '.mp3']
Snd.def({ horn: ['snd/horn1.mp3', 'snd/horn2.mp3'], crash: ['snd/crash1.mp3', 'snd/crash2.mp3'], rock: ['snd/rock1.mp3', 'snd/rock2.mp3'], metal: ['snd/metal1.mp3', 'snd/metal2.mp3'], spring: ['snd/spring1.mp3', 'snd/spring2.mp3'], cloth: ['snd/cloth1.mp3', 'snd/cloth2.mp3'], thwack: ['snd/thwack1.mp3', 'snd/thwack2.mp3'], whoosh: SND('whoosh'), grunt: ['snd/grunt1.mp3', 'snd/grunt2.mp3', 'snd/grunt3.mp3'], ooh: SND('ooh'), win: SND('win'), lose: SND('lose'), select: SND('select'), rumble: SND('rumble') })

// ───── 言語と保存
const LS = { get(k, d) { try { const v = localStorage.getItem('ts_' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set(k, v) { try { localStorage.setItem('ts_' + k, JSON.stringify(v)) } catch (e) {} } }
const qs = new URLSearchParams(location.search)
let lang = qs.get('lang') || LS.get('lang', null) || ((navigator.language || 'ja').startsWith('ko') ? 'ko' : (navigator.language || 'ja').startsWith('ja') ? 'ja' : 'en')
if (!TXT[lang]) lang = 'en'
let T = TXT[lang]
let muted = LS.get('mute', false); Snd.setMute(muted)

const TOOLI = {
  sndOn: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16 8a5 5 0 0 1 0 8M18 5a9 9 0 0 1 0 14" stroke="#fff" stroke-width="2" fill="none"/>',
  sndOff: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16 9l6 6M22 9l-6 6" stroke="#fff" stroke-width="2"/>',
}
const tsvg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${TOOLI[k]}</svg>`
// 残っているおっさんの印（白い人の形）
const MAN_ICON = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 22"><circle cx="9" cy="4.5" r="3.6" fill="#fff" stroke="#16202b" stroke-width="1.2"/><path d="M3.5 9.5h11l1 7h-3.5l-.6 5H6.6l-.6-5H2.5z" fill="#fff" stroke="#16202b" stroke-width="1.2"/><path d="M9 9.5v4" stroke="#b01e2a" stroke-width="1.6"/></svg>') + '")'

// ───── 画面
const views = ['vTitle', 'vHow', 'vRun', 'vResult']
let cur = null
function show(id) { for (const v of views) $(v).hidden = v !== id; cur = id; document.body.dataset.view = id }

const canvas = $('cv')
const stage = createStage(canvas, { low: /Android|iPhone|iPad/.test(navigator.userAgent) && (navigator.hardwareConcurrency || 4) <= 4, keep: qs.has('keep') })
setLoad(0.7)

function applyLang() {
  T = TXT[lang]; document.documentElement.lang = lang; LS.set('lang', lang)
  $('tTitle').innerHTML = T.title.split('|').map(x => `<span class="tl">${x.trim()}</span>`).join(lang === 'ja' ? '' : ' '); $('tSub').textContent = T.sub; $('tTag').textContent = T.tag; $('bStart').textContent = T.start
  $('tLang').textContent = $('rLang').textContent = lang.toUpperCase()
  $('bAgain').textContent = T.again; $('ldTxt').textContent = T.loading
  $('tSnd').innerHTML = tsvg(muted ? 'sndOff' : 'sndOn')
  if (cur === 'vResult' && lastSum) renderResult(lastSum, lastRec)
  if (cur === 'vHow') renderHow()
}

// ───── 遊び方（3ページ・下に広告の場所）
let howPage = 0, howFrom = 'start'
const MAN = (x, y, s = 1, r = 0, c = '#3a3f4a') => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><circle cx="0" cy="-15" r="5" fill="#e2b08a" stroke="#222" stroke-width="1.6"/><path d="M-6 -9h12l1 10h-4l-1 9h-4l-1-9h-4z" fill="${c}" stroke="#222" stroke-width="1.4"/></g>`
const TRAIN = '<path d="M70 70V30q2-14 16-16h48q14 2 16 16v40z" fill="#e9e4d6" stroke="#222" stroke-width="3"/><rect x="82" y="24" width="56" height="18" rx="3" fill="#1b2a3a"/><circle cx="86" cy="58" r="4" fill="#fff6c8" stroke="#222" stroke-width="1.5"/><circle cx="134" cy="58" r="4" fill="#fff6c8" stroke="#222" stroke-width="1.5"/><rect x="70" y="62" width="80" height="5" fill="#e8612c"/>'
const MATT = (x, y) => `<g transform="translate(${x} ${y})"><rect x="-26" y="-20" width="52" height="24" rx="6" fill="#f3f1ec" stroke="#222" stroke-width="2.5"/><path d="M-14 -20v24M0 -20v24M14 -20v24" stroke="#3a64a8" stroke-width="1.6"/><rect x="-28" y="4" width="56" height="5" fill="#f2c21b" stroke="#222" stroke-width="1.5"/></g>`
const HOWPIC = [
  '<rect x="0" y="72" width="220" height="38" fill="#b7b2a8"/>' + TRAIN + MAN(82, 86) + MAN(100, 88) + MAN(118, 86) + MAN(136, 88) + MAN(168, 58, 1, -40) + '<path d="M150 70q14-24 30-26" stroke="#e8612c" stroke-width="2.5" fill="none" stroke-dasharray="4 4"/>',
  '<rect x="0" y="62" width="220" height="48" fill="#b7b2a8"/>' + MAN(150, 34, 1, -150) + '<path d="M148 44q-14 30-30 44" stroke="#e8612c" stroke-width="2.5" fill="none" stroke-dasharray="4 4"/><ellipse cx="112" cy="104" rx="20" ry="5" fill="none" stroke="#ffa21a" stroke-width="3"/>' + MATT(112, 88) + '<path d="M60 102h-30M30 102l8-6M30 102l8 6M164 102h30M194 102l-8-6M194 102l-8 6" stroke="#222" stroke-width="3" stroke-linecap="round"/>',
  '<rect x="0" y="66" width="220" height="44" fill="#b7b2a8"/><path d="M0 90h220M0 98h220" stroke="#555" stroke-width="2"/><g transform="translate(-30 4) scale(.8)">' + TRAIN + '</g>' + MAN(58, 88, 0.8) + MAN(72, 88, 0.8) + '<rect x="176" y="70" width="8" height="38" fill="#d8221c"/><text x="180" y="60" font-size="15" font-weight="900" text-anchor="middle" fill="#d8221c">300m</text><path d="M130 84h36" stroke="#222" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 5"/>',
]
function renderHow() {
  const [h, p] = T.how[howPage]
  $('howNo').textContent = (howPage + 1) + '/' + T.how.length; $('howH').textContent = h; $('howP').textContent = p; $('howPic').innerHTML = HOWPIC[howPage]
  $('howNext').textContent = howPage < T.how.length - 1 ? T.next : T.go
}
function openHow(from) { howPage = 0; howFrom = from; show('vHow'); renderHow() }

// ───── 遊ぶ
let game = null, acc = 0, target = 0, paused = false, bot = null, lastSum = null, lastRec = null, runs = 0, fingerT = -1
function goRun(seed) {
  Snd.init()
  game = createGame(seed ?? ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0))
  target = 0; acc = 0; paused = false
  stage.start(game); show('vRun'); renderCrew()
  Snd.play('horn', { vol: 0.8 }); Snd.loop('run', 'snd/run.mp3', 0.45)
  // 最初の1回だけ、指のお手本（触ったら消える）
  fingerT = LS.get('finger', 0) ? -1 : 0; $('finger').hidden = fingerT < 0
  runs++; window.__tsRuns = runs
}
function renderCrew() {
  const el = $('rCrew'); if (!el.children.length) el.innerHTML = Array.from({ length: G.N }, () => `<i style='background-image:${MAN_ICON}'></i>`).join('')
  if (!game) return
  game.men.forEach((m, i) => el.children[i].classList.toggle('out', m.st === 'out'))
}
function hud() {
  $('rSpd').textContent = Math.round(game.V * 3.6)
  $('rPos').style.width = Math.min(100, game.X / G.END * 100) + '%'
  renderCrew()
  if (Snd.loops.run && Snd.loops.run.g) Snd.loops.run.g.gain.value = 0.06 + Math.min(0.5, game.V / 45)
}
stage.onEvent = e => {
  if (e.type === 'warn') Snd.play('grunt', { vol: 0.3, rate: 1.2, jitter: 0.08 })
  else if (e.type === 'blow') { Snd.play('whoosh', { vol: 0.7, jitter: 0.1 }); Snd.play('grunt', { vol: 0.9, rate: 0.85 + Math.random() * 0.35 }) }
  else if (e.type === 'catch') { Snd.play('cloth', { vol: 1, jitter: 0.1 }); Snd.play('spring', { vol: 0.35 + e.q * 0.5, rate: 0.7 + e.q * 0.5 }) }
  else if (e.type === 'slam') { Snd.play('thwack', { vol: 0.5 + e.q * 0.5, jitter: 0.08 }); Snd.play('metal', { vol: 0.25 + e.q * 0.35, rate: 0.9 }) }
  else if (e.type === 'miss') { Snd.play('ooh', { vol: 0.5 }); setTimeout(() => Snd.play('rock', { vol: 0.6, jitter: 0.1 }), 380) }
  else if (e.type === 'surge') { Snd.play('horn', { vol: 1 }); Snd.play('crash', { vol: 0.8 }); Snd.play('rumble', { vol: 0.7 }) }
  else if (e.type === 'matHit') Snd.play('crash', { vol: 1 })
  else if (e.type === 'stop') { Snd.loop('run', null); Snd.play('win', { vol: 0.8 }) }
  else if (e.type === 'overrun' || e.type === 'allout') { Snd.play('lose', { vol: 0.8 }); Snd.play('horn', { vol: 1 }) }
}
function finish() {
  Snd.loop('run', null)
  const s = summary(game)
  let rec = LS.get('best', {}), nb = []
  if (!bot) {
    if (s.ok && (rec.stop == null || s.stop < rec.stop)) { rec.stop = s.stop; nb.push('stop') }
    if (rec.best == null || s.best > rec.best) { rec.best = s.best; if (s.best > 0) nb.push('best') }
    if (s.ok) rec.clears = (rec.clears || 0) + 1
    if (s.perfect) rec.perfect = (rec.perfect || 0) + 1
    LS.set('best', rec)
  }
  lastSum = s; lastRec = { ...rec, nb }
  renderResult(s, lastRec); show('vResult')
  window.__tsLast = s
  game = null
}
function renderResult(r, rec) {
  const R = T.res
  $('paper').innerHTML = `
    <h3><span>${R.report}</span><span>No.${String(runs || 1).padStart(3, '0')}</span></h3>
    <div class="stamp ${r.ok ? 'ok' : 'ng'}">${r.ok ? R.okT : R.ngT}</div>
    <div class="hero">${r.ok ? `<b>${r.stop}</b><span>m</span>` : `<b>${r.kmh}</b><span>km/h</span>`}</div>
    <div class="whyL">${r.ok ? R.stopAt : R.vLeft} ・ ${R.why[r.why] || ''}${r.perfect ? ' ・ ' + R.perfect : ''}</div>
    <dl class="rows">
      <dt>${R.catches}</dt><dd>${r.catches}</dd>
      <dt>${R.best}</dt><dd>${r.best}</dd>
      <dt>${R.misses}</dt><dd>${r.misses}</dd>
      <dt>${R.left}</dt><dd>${r.left} / ${G.N}</dd>
      <dt>${R.time}</dt><dd>${r.t.toFixed(1)} s</dd>
    </dl>
    <div class="recL"><span>${R.recs}</span><span>${R.recStop} <b>${rec.stop != null ? rec.stop + 'm' : '-'}</b>${rec.nb.includes('stop') ? ` <span class="nb">${R.newBest}</span>` : ''}</span><span>${R.recBest} <b>${rec.best ?? '-'}</b>${rec.nb.includes('best') ? ` <span class="nb">${R.newBest}</span>` : ''}</span><span>${R.perfect} <b>${rec.perfect || 0}${R.times}</b></span></div>`
}

// ───── ループ
let last = performance.now()
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now
  if (cur === 'vRun' && game) {
    if (!paused) {
      acc += dt; let n = 0
      while (acc >= 1 / 60 && n < 8) { acc -= 1 / 60; n++; game.step(bot ? bot(game) : target); stage.tick() }
    }
    hud()
    if (fingerT >= 0) { fingerT += dt; if (fingerT > 4.5) hideFinger() }
    if (game.done && stage.endT > (game.done.ok ? 2.4 : 3.0)) finish()
  }
  stage.frame(dt)
  requestAnimationFrame(loop)
}
function hideFinger() { if (fingerT < 0) return; fingerT = -1; $('finger').hidden = true; LS.set('finger', 1) }

// ───── 指の操作（画面のどこでも、指の横位置にマットレス）
function aim(e) { if (cur !== 'vRun' || !game) return; const x = stage.screenToX(e.clientX, e.clientY); if (x != null) target = Math.max(-G.XMAX, Math.min(G.XMAX, x)) }
canvas.addEventListener('pointerdown', e => { if (cur !== 'vRun') return; try { canvas.setPointerCapture(e.pointerId) } catch (er) {} hideFinger(); aim(e) })
canvas.addEventListener('pointermove', e => { if (cur !== 'vRun') return; if (e.pointerType === 'mouse' && !e.buttons) return; aim(e) })

// ───── ボタン
$('bStart').onclick = () => { Snd.init(); if (!sessionStorage.getItem('ts_how')) { sessionStorage.setItem('ts_how', '1'); openHow('start') } else goRun() }
$('bHelp').onclick = () => { Snd.init(); openHow('help') }
$('howNext').onclick = () => { Snd.play('select', { vol: 0.5 }); if (howPage < T.how.length - 1) { howPage++; renderHow() } else if (howFrom === 'help') { show('vTitle'); stage.toTitle() } else goRun() }
$('bAgain').onclick = () => goRun()
$('bShare').onclick = () => {
  const r = lastSum; if (!r) return
  const url = 'https://tom3games.com/play/train-stopper/'
  window.open('https://x.com/intent/tweet?text=' + encodeURIComponent(T.shareText(r) + '\n' + T.by + '\n#TrainStopper') + '&url=' + encodeURIComponent(url), '_blank', 'noopener')
}
const nextLang = () => { lang = { ja: 'en', en: 'ko', ko: 'ja' }[lang]; applyLang() }
$('tLang').onclick = nextLang; $('rLang').onclick = nextLang
$('tSnd').onclick = () => { muted = !muted; Snd.setMute(muted); LS.set('mute', muted); $('tSnd').innerHTML = tsvg(muted ? 'sndOff' : 'sndOn') }
document.addEventListener('visibilitychange', () => { if (document.hidden) acc = 0 })

// ───── 起動
stage.toTitle(); applyLang(); show('vTitle')
requestAnimationFrame(t => { last = t; loop(t) })
const hideLoad = () => { setLoad(1); $('load').style.transition = 'opacity .35s'; $('load').style.opacity = '0'; setTimeout(() => $('load').hidden = true, 380) }
stage.loadPhysics()

// 検査用の窓口
window.ts = {
  get view() { return cur }, get game() { return game }, get last() { return lastSum }, G,
  start: seed => goRun(seed), setTarget: x => { target = x }, xToScreen: (x, y) => stage.xToScreen(x, y),
  // bot に操作させる（'good' など。null で指に戻す）
  setBot: f => { bot = f },
  get scene() { return stage.scene },
  get physics() { return stage.physicsOn() }, ragN: () => stage.ragN(), menSkinned: () => stage.menSkinned(), camInfo: () => stage.camInfo(), setCam: o => stage.setCam(o),
  dbg: { pause: () => { paused = true }, resume: () => { paused = false }, step: (n, ctl) => { for (let i = 0; i < n && game; i++) { game.step(ctl ? ctl(game) : bot ? bot(game) : target); stage.tick() } } },
}
// 人のモデルを読み終えてから始める（読めなければ 10 秒で簡単な形のまま始める）
Promise.race([stage.peopleP, new Promise(r => setTimeout(() => r(false), 10000))]).then(ok => {
  window.__tsPeople = !!ok
  stage.buildMen(); hideLoad(); window.__tsReady = true
})
window.__tsCalls = () => [stage.renderer.info.render.calls, stage.renderer.info.render.triangles]
