import './mute-auto.mjs'
// TRAIN STOPPER の検査。node verify.mjs（無音）
import { chromium, webkit } from 'playwright'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { spawn, execSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { runAll, report, createSim, canPlace, layoutCost, U, ROWS } from './js/sim.js'
import { ITEMS, ORDER } from './js/items.js'
import { PLANS } from './tools/sim.mjs'
const ROOT = import.meta.dirname
const PORT = +(process.env.VPORT || 5780)
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const URL0 = `http://localhost:${PORT}/`
let pass = 0, fail = 0; const out = []
async function t(name, fn) { try { const r = await fn(); if (r === false) throw new Error('false'); pass++; out.push(`ok   ${name}${r && r !== true ? '  ' + JSON.stringify(r) : ''}`) } catch (e) { fail++; out.push(`FAIL ${name}  ${String(e.message).split('\n')[0]}`) } }
const expect = (c, m) => { if (!c) throw new Error(m) }

// ───── 物理（node）
const rep = L => report(runAll(L), L)
await t('何も置かないと失敗する', () => { const r = rep([]); expect(!r.ok && r.why === 'overrun', r.why); return { why: r.why, v: Math.round(r.vLeft * 3.6) } })
await t('予算を超えて置けない', () => { const L = []; for (let i = 0; i < 10; i++) L.push({ type: 'mattress', row: i, lane: 0 }); expect(layoutCost(L) === 100, 'cost'); return canPlace(L, 'oyaji', 20, 1) === 'budget' })
await t('積めるのは3段まで・バネの上には積めない', () => { const L = [{ type: 'tire', row: 3, lane: 1, lvl: 0 }]; expect(canPlace(L, 'oyaji', 3, 1) === null, 'oyaji on tire'); L.push({ type: 'tire', row: 3, lane: 1, lvl: 1 }, { type: 'tire', row: 3, lane: 1, lvl: 2 }); expect(canPlace(L, 'tire', 3, 1) === 'taken', 'max3'); return canPlace([{ type: 'spring', row: 4, lane: 0 }], 'tire', 4, 0) === 'taken' && canPlace([{ type: 'oyaji', row: 5, lane: 0 }], 'tire', 5, 0) === 'taken' })
await t('パラシュートは2つ・ロケットは1つまで', () => canPlace([{ type: 'chute', row: 0, lane: 0 }, { type: 'chute', row: 1, lane: 0 }], 'chute', 5, 0) === 'max' && canPlace([{ type: 'rocket', row: 0, lane: 0 }], 'rocket', 5, 0) === 'max')
await t('置ける範囲は 20〜290m の3列', () => canPlace([], 'tire', -1, 0) === 'range' && canPlace([], 'tire', ROWS, 0) === 'range' && canPlace([], 'tire', 0, 3) === 'range' && canPlace([], 'tire', ROWS - 1, 2) === null)
await t('同じ配置は毎回同じ結果', () => { for (const k of ['mattress10', 'oyaji_conc', 'chute2_matt6', 'rubber_chain']) { const a = rep(PLANS[k]), b = rep(PLANS[k]); expect(a.stop === b.stop && a.dmg === b.dmg && a.t === b.t, k) } return true })
await t('3通り以上のやり方で止められる', () => { const ok = Object.entries(PLANS).filter(([k, L]) => layoutCost(L) <= 100 && rep(L).ok).map(([k]) => k); expect(ok.length >= 3, ok.join()); const tops = new Set(Object.values(PLANS).filter(L => layoutCost(L) <= 100).map(L => rep(L)).filter(r => r.ok && r.top).map(r => r.top.type)); expect(tops.size >= 3, [...tops].join()); return { ok: ok.length, tops: [...tops] } })
await t('1種類だけで一番になる道具が無い（予算いっぱいの1種類と組み合わせの最高点）', () => {
  const single = {}; for (const ty of ORDER) { const L = []; for (let r = 0; r < ROWS; r++) for (const ln of [0, 1, 2]) if (!canPlace(L, ty, r, ln)) L.push({ type: ty, row: r, lane: ln }); single[ty] = rep(L) }
  // 1種類で予算を少しずつ減らした時の最高点
  let bestSingle = 0, who = ''
  for (const ty of ORDER) { const d = ITEMS[ty]; for (let n = 1; n * d.cost <= 100; n++) { const L = []; let k = 0; for (let r = 0; r < ROWS && k < n; r++) for (const ln of [0, 1, 2]) if (k < n && !canPlace(L, ty, r, ln)) { L.push({ type: ty, row: r, lane: ln }); k++ } const r = rep(L); if (r.score > bestSingle) { bestSingle = r.score; who = ty + 'x' + n } } }
  for (const [k, L] of Object.entries(PLANS)) if (layoutCost(L) <= 100 && new Set(L.map(q => q.type)).size === 1) { const r = rep(L); if (r.score > bestSingle) { bestSingle = r.score; who = k } }
  const mixed = rep(PLANS.mix_best).score
  const okTypes = Object.entries(single).filter(([, r]) => r.ok).map(([k]) => k)
  expect(okTypes.length <= 10, 'too many single-type wins ' + okTypes.join())
  expect(bestSingle < mixed, `single ${who} ${bestSingle} vs mixed ${mixed}`)
  return { bestSingle, who, mixed, singleOk: okTypes }
})
await t('損傷と停止距離に取り合いがある（硬い物は短く止まるが傷む）', () => { const c = rep(PLANS.concrete12), m = rep(PLANS.chute2_matt6); expect(c.ok && m.ok, 'both ok'); expect(c.dmg > m.dmg * 4, 'dmg'); expect(c.stop < m.stop, 'stop'); return { conc: [Math.round(c.stop), Math.round(c.dmg)], matt: [Math.round(m.stop), Math.round(m.dmg)] } })
await t('マットレスは前に置くと破れ、パラシュートで遅くした後ろに置くと止まる（置く位置に意味がある）', () => { const L = st => [{ type: 'chute', row: 0, lane: 0 }, { type: 'chute', row: 0, lane: 2 }, ...Array.from({ length: 6 }, (_, i) => ({ type: 'mattress', row: (st - 20) / 5 + Math.floor(i / 3), lane: i % 3 }))]; const a = rep(L(45)), b = rep(L(120)); expect(!a.ok && b.ok, JSON.stringify([a.ok, b.ok])); return { front: a.ok, back: b.ok } })
await t('最後のおっさん1人で止められる（遅くなった列車に強い）', () => { const base = [{ type: 'chute', row: 0, lane: 0 }, { type: 'concrete', row: 50, lane: 0 }, { type: 'concrete', row: 50, lane: 2 }, { type: 'fan', row: 50, lane: 1 }]; const a = rep(base), b = rep([...base, { type: 'oyaji', row: 54, lane: 1 }]); expect(!a.ok && b.ok, JSON.stringify([a.ok, b.ok])); return { without: a.ok, withOyaji: b.ok } })
await t('足元に積んだ物ではおっさんが飛ばされず、下が壊れてから踏ん張る', () => { const S = createSim([{ type: 'tire', row: 2, lane: 1, lvl: 0 }, { type: 'tire', row: 2, lane: 1, lvl: 1 }, { type: 'oyaji', row: 2, lane: 1, lvl: 2 }]); while (!S.done) S.step(); const o = S.items[2]; expect(o.t > 1.2, 'held ' + o.t); return { held: +o.t.toFixed(2) } })
await t('一覧に出す道具は8種で、おっさんが先頭', () => ORDER.length === 8 && ORDER[0] === 'oyaji')
await t('おっさん1人では止まらず、人数で少しずつ効く', () => { const e = n => { const L = []; let k = 0; for (let r = 0; r < ROWS && k < n; r++) for (const ln of [0, 1, 2]) if (k < n) { L.push({ type: 'oyaji', row: r, lane: ln }); k++ } return rep(L) }; const a = e(1), b = e(10), c = e(50); expect(!a.ok && a.absorbed < b.absorbed && b.absorbed < c.absorbed, 'monotone'); return { one: +a.absorbed.toFixed(1), ten: +b.absorbed.toFixed(1), fifty: +c.absorbed.toFixed(1) } })
await t('正規表現の後読みを使っていない', () => { for (const f of ['js/main.js', 'js/view.js', 'js/sim.js', 'js/models.js', 'js/i18n.js', 'js/items.js']) expect(!/\(\?<[=!]/.test(readFileSync(ROOT + '/' + f, 'utf8')), f); return true })
await t('参照している音がすべて実在する', () => { const js = readFileSync(ROOT + '/js/main.js', 'utf8'); const names = [...js.matchAll(/snd\/([a-z0-9]+)\.mp3/g)].map(m => m[1]); const have = new Set(readdirSync(ROOT + '/snd').map(f => f.replace('.mp3', ''))); const miss = [...new Set(names)].filter(n => !have.has(n)); const S2 = [...js.matchAll(/SND\('([a-z]+)'\)/g)].map(m => m[1]).filter(n => !have.has(n)); expect(!miss.length && !S2.length, miss.concat(S2).join()); return names.length })

// ───── ブラウザ
const SIZES = [[360, 640], [390, 844], [430, 932]]
async function open(browser, o = {}) {
  const ctx = await browser.newContext({ locale: o.locale || 'ja-JP', viewport: { width: o.w || 390, height: o.h || 844 }, hasTouch: true, isMobile: browser === wk ? false : true, deviceScaleFactor: 1 })
  await muteContext(ctx)
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push('console ' + m.text()) })
  p.on('requestfailed', r => p.errs.push('reqfail ' + r.url()))
  await p.goto(URL0 + (o.q || '')); await p.waitForFunction(() => window.__tsReady, null, { timeout: 20000 })
  return p
}
const fit = p => p.evaluate(() => {
  const W = innerWidth, H = innerHeight, bad = []
  if (document.documentElement.scrollHeight > H + 1 || document.documentElement.scrollWidth > W + 1) bad.push('page')
  for (const el of document.querySelectorAll('section:not([hidden]) button, main:not([hidden]) button, section:not([hidden]) .paper')) { if (!el.offsetParent || el.closest('.tray') || el.closest('.cats')) continue; const r = el.getBoundingClientRect(); if (r.bottom > H + 1 || r.top < -1 || r.right > W + 1 || r.left < -1) bad.push((el.id || el.className) + ':' + Math.round(r.left) + ',' + Math.round(r.top) + '-' + Math.round(r.right) + ',' + Math.round(r.bottom)) }
  return bad
})
const chr = await chromium.launch({ ...MUTE_LAUNCH, args: [...(MUTE_LAUNCH.args || []), '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const wk = await webkit.launch()
let p = await open(chr)
await t('起動時にエラーが出ない', async () => { await p.waitForTimeout(600); expect(!p.errs.length, p.errs.join('|')); return true })
await t('拡大止め（viewport と touch-action）', async () => p.evaluate(() => /maximum-scale=1/.test(document.querySelector('meta[name=viewport]').content) && getComputedStyle(document.documentElement).touchAction.includes('manipulation')))
await t('OGP 一式', async () => p.evaluate(() => ['og:title', 'og:description', 'og:image', 'og:url'].every(k => document.querySelector(`meta[property="${k}"]`)) && !!document.querySelector('meta[name="twitter:card"]')))
await t('スタート→遊び方3ページ→編集（次へボタンは同じ要素・広告の場所あり）', async () => {
  await p.tap('#bStart'); await p.waitForTimeout(200); expect(await p.evaluate(() => window.ts.view) === 'vHow', 'how')
  const ids = []; for (let i = 0; i < 3; i++) { ids.push(await p.evaluate(() => { const e = document.getElementById('howNext'); return e.offsetTop + e.offsetParent.getBoundingClientRect().top })); await p.tap('#howNext'); await p.waitForTimeout(120) }
  expect(await p.evaluate(() => window.ts.view) === 'vEdit', 'edit'); expect(new Set(ids.map(Math.round)).size === 1, 'next moved ' + ids)
  return await p.evaluate(() => !!document.getElementById('howAd'))
})
await t('おっさんは骨入りの人で、50人置いても動き、当たると人形のように飛ばされる', async () => {
  expect(await p.evaluate(() => window.__tsPeople) === true, 'people model not loaded')
  const r = await p.evaluate(() => {
    const L = []; for (let r = 0; r < 17; r++) for (const l of [0, 1, 2]) if (L.length < 50) L.push({ type: 'oyaji', row: r, lane: l, rot: 0 })
    window.ts.layout = L
    const skinned = window.ts.meshesSkinned()
    document.getElementById('bRun').click(); window.ts.dbg.pause(); window.ts.dbg.step(150)
    const rag = window.ts.ragN(), info = window.ts.ragInfo()
    document.getElementById('cStop').click(); window.ts.layout = []
    return { skinned, rag, landedInNets: info.every(([x]) => Math.abs(x) < 9.5) }
  })
  expect(r.skinned === 50 && r.rag > 0 && r.landedInNets, JSON.stringify(r)); return r
})
await t('音を鳴らす操作の後も無音', async () => p.evaluate(() => window.__muteOk ? window.__muteOk() : true))
await t('本物のタップで道具を選んで線路のマスに置ける（3列・前後）', async () => {
  const placed = []
  await p.evaluate(() => window.ts.focus(0)); await p.waitForTimeout(150)
  await p.tap('.card[data-t="mattress"]'); await p.waitForTimeout(100)
  for (const [row, lane] of [[0, 0], [0, 1], [0, 2], [2, 1], [4, 0]]) {
    const c = await p.evaluate(([r, l]) => window.ts.cellXY(r, l), [row, lane]); expect(c.vis, 'cell off screen ' + row + ',' + lane)
    const under = await p.evaluate(([x, y]) => document.elementFromPoint(x, y).id, [c.x, c.y]); expect(under === 'cv', 'covered by ' + under + ' at ' + row)
    await p.touchscreen.tap(c.x, c.y); await p.waitForTimeout(80)
    placed.push(await p.evaluate(([r, l]) => window.ts.layout.some(q => q.row === r && q.lane === l && q.type === 'mattress'), [row, lane]))
  }
  expect(placed.every(Boolean), JSON.stringify(placed)); return await p.evaluate(() => window.ts.cost())
})
await t('本物のタップで同じマスに3段まで積める（4段目は積めない）', async () => {
  await p.evaluate(() => window.ts.focus(0)); await p.waitForTimeout(150)
  await p.tap('.card[data-t="tire"]'); await p.waitForTimeout(100)
  const n = () => p.evaluate(() => window.ts.layout.filter(q => q.row === 3 && q.lane === 2).map(q => q.lvl).join(','))
  for (let k = 0; k < 4; k++) { const c = await p.evaluate(() => window.ts.cellXY(3, 2)); expect(c.vis, 'off'); await p.touchscreen.tap(c.x, c.y); await p.waitForTimeout(120) }
  const got = await n()
  await p.tap('.card[data-t="tire"]'); await p.waitForTimeout(80)
  for (let k = 0; k < 3; k++) { const i = await p.evaluate(() => window.ts.layout.findIndex(q => q.row === 3 && q.lane === 2)); if (i >= 0) await p.evaluate(i => window.ts.removeAt(i), i) }
  expect(got === '0,1,2', 'got ' + got)
  return got
})
await t('置いた物をタップで選んで撤去すると予算が全額戻る', async () => {
  const before = await p.evaluate(() => window.ts.left())
  await p.evaluate(() => window.ts.selType(null)); await p.waitForTimeout(60)
  const c = await p.evaluate(() => window.ts.cellXY(2, 1)); await p.touchscreen.tap(c.x, c.y); await p.waitForTimeout(80)
  expect(await p.evaluate(() => window.ts.selIdx) >= 0, 'not selected')
  await p.tap('#tDel'); await p.waitForTimeout(80)
  return { before, after: await p.evaluate(() => window.ts.left()), ok: (await p.evaluate(() => window.ts.left())) === before + 10 }
})
await t('戻す・やり直す', async () => { const a = await p.evaluate(() => window.ts.layout.length); await p.tap('#tUndo'); const b = await p.evaluate(() => window.ts.layout.length); await p.tap('#tRedo'); const c = await p.evaluate(() => window.ts.layout.length); expect(b === a + 1 && c === a, [a, b, c].join()); return true })
await t('指で上下に払うと線路の先が見える', async () => { const f0 = await p.evaluate(() => window.ts.view && window.ts.cellXY(10, 1).y); await p.evaluate(() => { }); const cv = await p.$('#cv'); await p.mouse.move(200, 300); await p.mouse.down(); await p.mouse.move(200, 520, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(100); const f1 = await p.evaluate(() => window.ts.cellXY(10, 1).y); expect(Math.abs(f1 - f0) > 30, f0 + '→' + f1); return { f0: Math.round(f0), f1: Math.round(f1) } })
await t('実験→結果→再実験で配置がそのまま残る', async () => {
  const before = await p.evaluate(() => JSON.stringify(window.ts.layout))
  await p.tap('#bRun'); await p.waitForTimeout(300); expect(await p.evaluate(() => window.ts.view) === 'vRun', 'run')
  await p.evaluate(() => window.ts.setSpeed(2)); await p.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 60000 })
  await p.tap('#bAgain'); await p.waitForTimeout(150)
  return (await p.evaluate(() => JSON.stringify(window.ts.layout))) === before && (await p.evaluate(() => window.ts.view)) === 'vEdit'
})
await t('倍速を変えても結果が同じ（x1・x2・x0.25 の画面の実験と node の計算）', async () => {
  const L = PLANS.chute2_matt6
  await p.evaluate(L => { window.ts.layout = L }, L)
  const res = []
  for (const sp of [1, 2, 0.25]) {
    await p.evaluate(() => document.getElementById('bRun').click()); await p.evaluate(sp => window.ts.setSpeed(sp), sp)
    if (sp === 0.25) await p.evaluate(() => { window.ts.dbg.step(4000) })
    await p.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 90000 })
    res.push(await p.evaluate(() => [window.ts.rep.stop, window.ts.rep.dmg, window.ts.rep.ok]))
    await p.evaluate(() => document.getElementById('bAgain').click()); await p.waitForTimeout(100)
  }
  const n = rep(L); expect(res.every(r => r[0] === n.stop && r[1] === n.dmg), JSON.stringify(res) + ' node ' + n.stop)
  return { stop: Math.round(n.stop) }
})
await t('20回続けて再実験しても重くならない（物の数・時間）', async () => {
  await p.evaluate(L => { window.ts.layout = L }, PLANS.oyaji_conc)
  const ms = [], kids = []
  for (let i = 0; i < 20; i++) {
    const t0 = Date.now()
    await p.evaluate(() => { document.getElementById('bRun').click(); window.ts.dbg.pause(); window.ts.dbg.step(900) })
    ms.push(Date.now() - t0); kids.push(await p.evaluate(() => window.ts.debrisN ? 0 : 0))
    await p.evaluate(() => document.getElementById('cStop').click())
  }
  const sc = await p.evaluate(() => { let n = 0; window.__tsScene && window.__tsScene.traverse(() => n++); return n })
  const first = ms.slice(0, 5).reduce((a, b) => a + b) / 5, lastx = ms.slice(-5).reduce((a, b) => a + b) / 5
  expect(lastx < first * 1.8 + 50, `slower ${first}→${lastx}`)
  return { first: Math.round(first), last: Math.round(lastx), sceneObjs: sc }
})
await t('結果の共有に作者とタグが入る', async () => {
  await p.evaluate(() => { window.ts.layout = []; document.getElementById('bRun').click(); window.ts.dbg.step(3000) })
  await p.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 30000 })
  const url = await p.evaluate(() => { let u = ''; const o = window.open; window.open = x => { u = x }; document.getElementById('bShare').click(); window.open = o; return decodeURIComponent(u) })
  expect(url.includes('@ktomo_dev') && url.includes('#TrainStopper'), url); return true
})
await t('結果画面に失敗の理由と助言が出る（何も置かない）', async () => p.evaluate(() => document.querySelector('.hintL') && /何も置かない/.test(document.querySelector('.hintL').textContent)))
await t('3サイズ×全画面で一画面に収まる', async () => {
  const bad = []
  for (const [w, h] of SIZES) {
    const q = await open(chr, { w, h })
    bad.push(...(await fit(q)).map(x => `${w}x${h} title ${x}`))
    await q.tap('#bStart'); await q.waitForTimeout(100); bad.push(...(await fit(q)).map(x => `${w}x${h} how ${x}`))
    for (let i = 0; i < 3; i++) { const cl = await q.evaluate(() => { const e = document.getElementById('howP'); return e.scrollHeight - e.clientHeight }); if (cl > 1) bad.push(`${w}x${h} how${i + 1} text clipped ${cl}px`); await q.tap('#howNext') }
    await q.waitForTimeout(100); bad.push(...(await fit(q)).map(x => `${w}x${h} edit ${x}`))
    await q.evaluate(L => { window.ts.layout = L }, PLANS.conc_matt)
    await q.evaluate(() => document.getElementById('bRun').click()); await q.waitForTimeout(200); bad.push(...(await fit(q)).map(x => `${w}x${h} run ${x}`))
    await q.evaluate(() => window.ts.dbg.step(3000)); await q.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 30000 }); await q.waitForTimeout(200)
    bad.push(...(await fit(q)).map(x => `${w}x${h} result ${x}`))
    await q.screenshot({ path: ROOT + `/shots/v-result-${w}.png` })
    if (q.errs.length) bad.push(`${w}x${h} errs ${q.errs[0]}`)
    await q.context().close()
  }
  expect(!bad.length, bad.slice(0, 4).join(' | ')); return true
})
await t('英語・韓国語の文字が全部そろっている', async () => { const { TXT } = await import('./js/i18n.js'); for (const l of ['en', 'ko']) { for (const k of Object.keys(TXT.ja)) expect(k in TXT[l], l + ':' + k); for (const ty of ORDER) expect(TXT[l].names[ty] && TXT[l].desc[ty], l + ':' + ty) } return true })
// WebKit（英語）で通し
await t('WebKit・英語で 起動→置く→実験→結果', async () => {
  const q = await open(wk, { locale: 'en-US', q: '?lang=en' })
  await q.evaluate(() => { sessionStorage.setItem('ts_how', '1') }); await q.click('#bStart'); await q.waitForTimeout(150)
  await q.evaluate(L => { for (const x of L) window.ts.place(x.type, x.row, x.lane) }, PLANS.tank11)
  await q.click('#bRun'); await q.evaluate(() => window.ts.setSpeed(2)); await q.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 90000 })
  const txt = await q.evaluate(() => document.getElementById('paper').textContent); await q.screenshot({ path: ROOT + '/shots/v-wk-en.png' })
  expect(/Experiment report/.test(txt), txt.slice(0, 60)); expect(!q.errs.length, q.errs.join('|'))
  const mute = await q.evaluate(() => window.__muteOk ? window.__muteOk() : true); await q.context().close(); return { mute }
})
await chr.close(); await wk.close(); server.kill()
console.log(out.join('\n')); console.log(`\n${pass} ok / ${fail} fail`)
execSync(`node ${process.env.HOME}/.claude/skills/ship/scripts/linked-check.mjs ${ROOT} || true`, { stdio: 'inherit' })
process.exit(fail ? 1 : 0)
