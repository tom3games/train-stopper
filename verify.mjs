import './mute-auto.mjs'
// TRAIN STOPPER（打ち返し）の検査。node verify.mjs（無音）
import { chromium, webkit } from 'playwright'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { spawn, execSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { createGame, play, summary, G } from './js/game.js'
import { BOTS, measure } from './tools/bots.mjs'
const ROOT = import.meta.dirname
const PORT = +(process.env.VPORT || 5780)
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const URL0 = `http://localhost:${PORT}/`
let pass = 0, fail = 0; const out = []
async function t(name, fn) { try { const r = await fn(); if (r === false) throw new Error('false'); pass++; out.push(`ok   ${name}${r && r !== true ? '  ' + JSON.stringify(r) : ''}`) } catch (e) { fail++; out.push(`FAIL ${name}  ${String(e.message).split('\n')[0]}`) } }
const expect = (c, m) => { if (!c) throw new Error(m) }
const pct = s => parseInt(s, 10)

// ───── 遊びの計算（node）
const M = {}
for (const b of ['idle', 'random', 'good', 'late']) M[b] = measure(b, 300)
await t('何もしないと必ず失敗する', () => { expect(pct(M.idle.win) === 0, M.idle.win); return M.idle })
await t('でたらめに動かすと成功はほとんど無い（15%未満）', () => { expect(pct(M.random.win) < 15, M.random.win); return M.random })
await t('上手い人は多くが成功する（85%以上）', () => { expect(pct(M.good.win) >= 85, M.good.win); return M.good })
await t('反応0.3秒遅れの人は半分くらい成功する（30〜70%）', () => { expect(pct(M.late.win) >= 30 && pct(M.late.win) <= 70, M.late.win); return M.late })
await t('1回は20〜30秒（上手い人・遅れの人の成功）', () => { expect(M.good.tWin >= 18 && M.good.tWin <= 30 && M.late.tWin >= 18 && M.late.tWin <= 30, M.good.tWin + ' ' + M.late.tWin); return { good: M.good.tWin, late: M.late.tWin } })
await t('同じ種で同じ操作なら毎回同じ結果', () => { for (const s of [1, 5, 9]) { const a = summary(play(s, BOTS.good(s))), b = summary(play(s, BOTS.good(s))); expect(JSON.stringify(a) === JSON.stringify(b), s) } return true })
await t('最初の数秒で決まらない（上手い人でも10秒の時点で速さが半分以上残り、15秒より前に止まらない）', () => {
  let early = 0, fast = 0
  for (let s = 1; s <= 200; s++) { const S = createGame(s), c = BOTS.good(s); while (!S.done && S.t < 10) S.step(c(S)); if (S.V > G.V0 * 0.5) fast++; while (!S.done) S.step(c(S)); if (S.done.ok && S.t < 15) early++ }
  expect(fast >= 190 && early === 0, `fast ${fast} early ${early}`); return { fast, early }
})
await t('半分を過ぎると山場が来て、2〜3人が同時に違う向きへ飛ぶ', () => {
  let n = 0, multi = 0, spread = 0
  for (let s = 1; s <= 100; s++) { const S = createGame(s), c = BOTS.good(s); while (!S.done && !S.surge) S.step(c(S)); if (!S.surge) continue; n++; const f = S.men.filter(m => m.st === 'fly'); if (f.length >= 2) multi++; const xs = f.map(m => m.xL); if (Math.max(...xs) - Math.min(...xs) > 3) spread++ }
  expect(n >= 95 && multi >= 90 && spread >= 80, `${n} ${multi} ${spread}`); return { n, multi, spread }
})
await t('真ん中で受けるほど列車を大きく減速させる', () => {
  const run = off => { const S = createGame(3); let caught = null; while (!S.done && !caught) { const f = S.flying()[0]; S.step(f ? f.xL + off : S.mat.x); caught = S.ev.find(e => e.type === 'catch') } while (!S.ev.find(e => e.type === 'slam')) S.step(S.mat.x); return S.ev.find(e => e.type === 'slam').dv }
  const c = run(0), e = run(1.15); expect(c > e * 1.8, c + ' vs ' + e); return { center: +c.toFixed(2), edge: +e.toFixed(2) }
})
await t('取り逃した人は戻らない（退場）', () => { const S = play(2, () => 0); const outs = S.men.filter(m => m.st === 'out').length; expect(outs === 6 && S.done.why === 'allout', outs + ' ' + S.done.why); return true })
await t('上手い人なら必ず間に合う間隔で飛んでくる（取り逃しの平均 0.3 人以下）', () => { const r = []; for (let s = 1; s <= 200; s++) r.push(summary(play(s, BOTS.good(s))).misses); const avg = r.reduce((a, b) => a + b) / r.length; expect(avg <= 0.3, avg); return { avgMiss: avg } })
await t('正規表現の後読み・トップレベル await を使っていない', () => { for (const f of ['js/main.js', 'js/stage.js', 'js/game.js', 'js/i18n.js', 'js/people.js', 'js/skel.js', 'js/models.js', 'js/look.js']) { const s = readFileSync(ROOT + '/' + f, 'utf8'); expect(!/\(\?<[=!]/.test(s), 'lookbehind ' + f); expect(!/^await /m.test(s), 'top-level await ' + f) } return true })
await t('参照している音がすべて実在する', () => { const js = readFileSync(ROOT + '/js/main.js', 'utf8'); const names = [...js.matchAll(/snd\/([a-z0-9]+)\.mp3/g)].map(m => m[1]); const have = new Set(readdirSync(ROOT + '/snd').map(f => f.replace('.mp3', ''))); const miss = [...new Set(names)].filter(n => !have.has(n)); expect(!miss.length, miss.join()); return { n: names.length } })
await t('英語・韓国語の文字がそろっている（遊び方3ページ）', async () => { const { TXT } = await import('./js/i18n.js'); for (const l of ['en', 'ko']) { for (const k of Object.keys(TXT.ja)) expect(k in TXT[l], l + ':' + k); for (const k of Object.keys(TXT.ja.res)) expect(k in TXT[l].res, l + ':res.' + k); expect(TXT[l].how.length === 3, l + ' how') } return true })
await t('遊んでいる間に実況の文字を出す要素が無い（HUD は速さ・距離の帯・人の印だけ）', () => { const h = readFileSync(ROOT + '/index.html', 'utf8'); const a = h.indexOf('<section id="vRun"'); const run = h.slice(a, h.indexOf('</section>', a)); const txt = run.replace(/<[^>]+>/g, '').replace(/\s+/g, ''); expect(txt === '80km/h', txt); return true })

// ───── ブラウザ
const SIZES = [[360, 640], [390, 844], [430, 932]]
let wk = null
async function open(browser, o = {}) {
  const ctx = await browser.newContext({ locale: o.locale || 'ja-JP', viewport: { width: o.w || 390, height: o.h || 844 }, hasTouch: true, isMobile: browser === wk ? false : true, deviceScaleFactor: 1 })
  await muteContext(ctx)
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push('console ' + m.text()) })
  p.on('requestfailed', r => p.errs.push('reqfail ' + r.url()))
  await p.goto(URL0 + (o.q || '')); await p.waitForFunction(() => window.__tsReady, null, { timeout: 30000 })
  return p
}
const fit = p => p.evaluate(() => {
  const W = innerWidth, H = innerHeight, bad = []
  if (document.documentElement.scrollHeight > H + 1 || document.documentElement.scrollWidth > W + 1) bad.push('page')
  for (const el of document.querySelectorAll('section:not([hidden]) button, main:not([hidden]) button, section:not([hidden]) .paper, section:not([hidden]) .hud, main:not([hidden]) h1')) { const r = el.getBoundingClientRect(); if (!r.width) continue; if (r.bottom > H + 1 || r.top < -1 || r.right > W + 1 || r.left < -1) bad.push((el.id || el.className) + ':' + Math.round(r.top) + '-' + Math.round(r.bottom)) }
  return bad
})
const GOOD = `g => { const f = g.flying().sort((a, b) => (a.tf - a.tw) - (b.tf - b.tw)); return f.length ? f[0].xL : g.mat.x }`
// 結果まで早送り（f: 操作、extra: 終わった後に進める刻み）
const finishWith = (q, f = GOOD, extra = 0) => q.evaluate(([s, extra]) => { window.ts.dbg.pause(); const fn = eval(s); let k = 0; while (window.ts.game && !window.ts.game.done && k++ < 6000) window.ts.dbg.step(1, fn); if (extra) window.ts.dbg.step(extra, fn); window.ts.dbg.resume() }, [f, extra])
const chr = await chromium.launch({ ...MUTE_LAUNCH, args: [...(MUTE_LAUNCH.args || []), '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
wk = await webkit.launch()
let p = await open(chr)
await t('起動時にエラーが出ない', async () => { await p.waitForTimeout(600); expect(!p.errs.length, p.errs.join('|')); return true })
await t('拡大止め（viewport と touch-action）', async () => p.evaluate(() => /maximum-scale=1/.test(document.querySelector('meta[name=viewport]').content) && getComputedStyle(document.documentElement).touchAction.includes('manipulation')))
await t('OGP 一式', async () => p.evaluate(() => ['og:title', 'og:description', 'og:image', 'og:url'].every(k => document.querySelector(`meta[property="${k}"]`)) && !!document.querySelector('meta[name="twitter:card"]')))
await t('スタート→遊び方3ページ→すぐ遊ぶ画面（配置画面なし・次へボタンは同じ要素で動かない・広告の場所あり）', async () => {
  await p.waitForFunction(() => window.ts.physics, null, { timeout: 20000 })
  await p.tap('#bStart'); await p.waitForTimeout(200); expect(await p.evaluate(() => window.ts.view) === 'vHow', 'how')
  const ys = []; for (let i = 0; i < 3; i++) { await p.waitForTimeout(400); ys.push(await p.evaluate(() => Math.round(document.getElementById('howNext').getBoundingClientRect().top))); await p.tap('#howNext'); await p.waitForTimeout(120) }
  expect(await p.evaluate(() => window.ts.view) === 'vRun', 'run'); expect(new Set(ys).size === 1, 'next moved ' + ys)
  expect(!(await p.evaluate(() => document.getElementById('vEdit'))), 'edit view still exists')
  return await p.evaluate(() => !!document.getElementById('howAd'))
})
await t('おっさん6人は骨入りの人で、列車の前で押している（正面のカメラ）', async () => {
  const r = await p.evaluate(() => ({ skinned: window.ts.menSkinned(), cam: window.ts.camInfo(), X: window.ts.game.X }))
  expect(r.skinned === 6, JSON.stringify(r)); expect(r.cam.p[2] < -r.X - 10, 'camera not in front ' + JSON.stringify(r)); return r
})
await t('最初の1回だけ指のお手本が出て、触ると消える', async () => {
  const a = await p.evaluate(() => !document.getElementById('finger').hidden)
  const cdp = await p.context().newCDPSession(p)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 700 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await p.waitForTimeout(100)
  const b = await p.evaluate(() => document.getElementById('finger').hidden)
  await p.evaluate(() => window.ts.start(2)); await p.waitForTimeout(80)
  const c = await p.evaluate(() => document.getElementById('finger').hidden)
  expect(a && b && c, [a, b, c].join()); return true
})
await t('本物のタッチのドラッグでマットレスが左右に動き、飛んできた人を受けて打ち返せる', async () => {
  const cdp = await p.context().newCDPSession(p)
  await p.evaluate(() => window.ts.start(4))
  const y = 844 - 150
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y }] })
  for (let k = 0; k <= 10; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195 - k * 15, y }] }); await p.waitForTimeout(16) }
  // 画面の左右とマットレスの見える位置で比べる（世界の x はカメラから見て左が +）
  const matSX = () => p.evaluate(() => window.ts.xToScreen(window.ts.game.mat.x, 1).x)
  await p.waitForTimeout(300); const left = await matSX()
  for (let k = 0; k <= 20; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 45 + k * 15, y }] }); await p.waitForTimeout(16) }
  await p.waitForTimeout(300); const right = await matSX()
  expect(left < 110 && right > 280, `left ${left} right ${right}`)
  // 飛んできた人の着地点へ指を動かして受ける（指を離さずに追う）
  const t0 = Date.now()
  while (Date.now() - t0 < 12000) {
    const s = await p.evaluate(() => { const g = window.ts.game; if (!g) return null; const f = g.flying().sort((a, b) => (a.tf - a.tw) - (b.tf - b.tw))[0]; return { x: f ? window.ts.xToScreen(f.xL, 1).x : null, c: g.catches, done: !!g.done } })
    if (!s || s.done || s.c >= 3) break
    if (s.x != null) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.max(2, Math.min(388, s.x)), y }] })
    await p.waitForTimeout(30)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  const r = await p.evaluate(() => ({ catches: window.ts.game && window.ts.game.catches, slams: window.ts.game && window.ts.game.ev.filter(e => e.type === 'slam').length }))
  expect(r.catches >= 2, JSON.stringify(r)); return { left: Math.round(left), right: Math.round(right), ...r }
})
await t('飛んでいる人は手足が物理で暴れる（ラグドール）', async () => {
  const n = await p.evaluate(() => { window.ts.start(6); window.ts.dbg.pause(); let k = 0; while (!window.ts.game.flying().length && k++ < 600) window.ts.dbg.step(1, () => 0); window.ts.dbg.step(10, () => 0); const r = window.ts.ragN(); window.ts.dbg.resume(); return r })
  expect(n >= 1, n); return { rag: n }
})
await t('成功の通し: 止まった後も少し見せてから結果へ。共有に作者とタグ', async () => {
  await p.evaluate(() => window.ts.start(7)); await finishWith(p)
  const t0 = Date.now(); await p.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 15000 }); const wait = Date.now() - t0
  const r = await p.evaluate(() => ({ ok: window.ts.last.ok, txt: document.getElementById('paper').textContent }))
  const url = await p.evaluate(() => { let u = ''; const o = window.open; window.open = x => { u = x }; document.getElementById('bShare').click(); window.open = o; return decodeURIComponent(u) })
  expect(r.ok && /停止成功/.test(r.txt), r.txt.slice(0, 80)); expect(wait > 1800, 'result too soon ' + wait); expect(url.includes('@ktomo_dev') && url.includes('#TrainStopper'), url)
  return { wait }
})
await t('失敗の通し: 列車が迫ってマットレスを跳ね飛ばす所を見せてから結果へ（ヒントは出さない）', async () => {
  await p.evaluate(() => window.ts.start(11)); await finishWith(p, '() => 0')
  const t0 = Date.now(); await p.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 15000 }); const wait = Date.now() - t0
  const r = await p.evaluate(() => ({ ok: window.ts.last.ok, why: window.ts.last.why, txt: document.getElementById('paper').textContent, hint: !!document.querySelector('.hintL') }))
  expect(!r.ok && /停止失敗/.test(r.txt) && !r.hint, JSON.stringify(r).slice(0, 120)); expect(wait > 2400, 'result too soon ' + wait)
  return { why: r.why, wait }
})
await t('赤い線を越えた失敗も結果に出る', async () => {
  // 遅れて端で受ける人（速さが落ちきらない）
  await p.evaluate(() => window.ts.start(12)); await finishWith(p, `g => { const f = g.flying().sort((a, b) => (a.tf - a.tw) - (b.tf - b.tw)); return f.length ? f[0].xL + 1.05 : g.mat.x }`)
  await p.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 15000 })
  const r = await p.evaluate(() => ({ ok: window.ts.last.ok, why: window.ts.last.why, txt: document.getElementById('paper').textContent }))
  expect(!r.ok && r.why === 'overrun' && /赤い線を越えた/.test(r.txt), JSON.stringify(r).slice(0, 120)); return { why: r.why }
})
await t('もう一回はワンタップで遊び方を飛ばして最初から', async () => {
  await p.tap('#bAgain'); await p.waitForTimeout(150)
  const r = await p.evaluate(() => ({ v: window.ts.view, X: window.ts.game.X, live: window.ts.game.live() }))
  expect(r.v === 'vRun' && r.X < 5 && r.live === 6, JSON.stringify(r)); return r
})
await t('自己ベストが端末に残る（架空のランキングなし）', async () => {
  await finishWith(p)
  await p.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 15000 })
  const r = await p.evaluate(() => ({ best: JSON.parse(localStorage.getItem('ts_best') || 'null'), txt: document.getElementById('paper').textContent }))
  expect(r.best && r.best.best > 0 && !/ランキング|\d+位/.test(r.txt), JSON.stringify(r.best)); return r.best
})
await t('20回続けて遊び直しても重くならない（物の数・時間）', async () => {
  const ms = [], objs = []
  for (let i = 0; i < 20; i++) {
    const t0 = Date.now()
    await p.evaluate(i => { window.ts.start(100 + i); window.ts.dbg.pause(); window.ts.dbg.step(500, () => 0); window.ts.dbg.resume() }, i)
    ms.push(Date.now() - t0); objs.push(await p.evaluate(() => { let n = 0; window.ts.scene.traverse(() => n++); return n }))
  }
  const first = ms.slice(0, 5).reduce((a, b) => a + b) / 5, lastx = ms.slice(-5).reduce((a, b) => a + b) / 5
  expect(lastx < first * 1.8 + 60, `slower ${first}→${lastx}`); expect(objs[19] <= objs[2] + 5, 'objects grew ' + objs[2] + '→' + objs[19])
  return { first: Math.round(first), last: Math.round(lastx), objs: [objs[2], objs[19]] }
})
await t('音を鳴らす操作の後も無音', async () => p.evaluate(() => window.__muteOk ? window.__muteOk() : true))
await t('コンソールエラー 0（ここまで）', async () => { expect(!p.errs.length, p.errs.slice(0, 3).join('|')); return true })
await p.context().close()
await t('3サイズ×3言語の全画面で一画面に収まる・文字が切れない・エラーなし', async () => {
  const bad = []
  for (const lang of ['ja', 'en', 'ko']) for (const [w, h] of SIZES) {
    const q = await open(chr, { w, h, q: '?lang=' + lang })
    bad.push(...(await fit(q)).map(x => `${lang} ${w}x${h} title ${x}`))
    await q.tap('#bStart'); await q.waitForTimeout(100)
    for (let i = 0; i < 3; i++) { const cl = await q.evaluate(() => { const e = document.getElementById('howP'), h2 = document.getElementById('howH'); return Math.max(e.scrollHeight - e.clientHeight, h2.scrollHeight - h2.clientHeight) }); if (cl > 1) bad.push(`${lang} ${w}x${h} how${i + 1} clipped ${cl}px`); bad.push(...(await fit(q)).map(x => `${lang} ${w}x${h} how${i + 1} ${x}`)); if (w === 360 && i === 1) await q.screenshot({ path: ROOT + `/shots/v-how-${lang}-${w}.png` }); await q.tap('#howNext'); await q.waitForTimeout(60) }
    await q.waitForTimeout(150); bad.push(...(await fit(q)).map(x => `${lang} ${w}x${h} run ${x}`))
    await finishWith(q, GOOD, 200)
    await q.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 20000 }); await q.waitForTimeout(150)
    bad.push(...(await fit(q)).map(x => `${lang} ${w}x${h} result ${x}`))
    const clip = await q.evaluate(() => { const p = document.getElementById('paper'); return p.scrollHeight - p.clientHeight }); if (clip > 1) bad.push(`${lang} ${w}x${h} paper clipped ${clip}`)
    if (lang === 'ja' || w === 360) await q.screenshot({ path: ROOT + `/shots/v-result-${lang}-${w}.png` })
    if (q.errs.length) bad.push(`${lang} ${w}x${h} errs ${q.errs[0]}`)
    await q.context().close()
  }
  expect(!bad.length, bad.slice(0, 4).join(' | ')); return true
})
// WebKit（iPhone 相当・英語）で通し
await t('WebKit・英語で 起動→遊び方→遊ぶ（タップで動く）→結果・エラーなし・無音', async () => {
  const q = await open(wk, { locale: 'en-US', q: '?lang=en' })
  await q.waitForFunction(() => window.ts.physics, null, { timeout: 20000 })
  await q.tap('#bStart'); for (let i = 0; i < 3; i++) { await q.waitForTimeout(80); await q.tap('#howNext') }
  await q.waitForTimeout(200); expect(await q.evaluate(() => window.ts.view) === 'vRun', 'not run')
  await q.touchscreen.tap(30, 700); await q.waitForTimeout(400); const mx = await q.evaluate(() => window.ts.xToScreen(window.ts.game.mat.x, 1).x)
  await finishWith(q)
  await q.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 20000 })
  const txt = await q.evaluate(() => document.getElementById('paper').textContent); await q.screenshot({ path: ROOT + '/shots/v-wk-en.png' })
  expect(mx < 110, 'tap did not move mattress ' + mx); expect(/Experiment report/.test(txt), txt.slice(0, 60)); expect(!q.errs.length, q.errs.join('|'))
  const mute = await q.evaluate(() => window.__muteOk ? window.__muteOk() : true); expect(mute, 'sound'); await q.context().close(); return { mx: Math.round(mx) }
})
await chr.close(); await wk.close(); server.kill()
console.log(out.join('\n')); console.log(`\n${pass} ok / ${fail} fail`)
execSync(`node ${process.env.HOME}/.claude/skills/ship/scripts/linked-check.mjs ${ROOT} || true`, { stdio: 'inherit' })
process.exit(fail ? 1 : 0)
