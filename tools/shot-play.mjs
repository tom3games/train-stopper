// 遊んでいる所を決まった種で撮る。node tools/shot-play.mjs [幅] [高さ] [lang]
import '../mute-auto.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const ROOT = new URL('..', import.meta.url).pathname
mkdirSync(ROOT + 'shots', { recursive: true })
const W = +(process.argv[2] || 390), H = +(process.argv[3] || 844), LANG = process.argv[4] || 'ja'
const PORT = 5783
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'ja-JP', hasTouch: true })
const p = await ctx.newPage(); const errs = []
p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()) })
p.on('requestfailed', r => errs.push('reqfail ' + r.url()))
await p.goto(`http://localhost:${PORT}/?keep=1&lang=${LANG}`); await p.waitForFunction(() => window.__tsReady, null, { timeout: 30000 })
await p.waitForFunction(() => window.ts.physics, null, { timeout: 20000 }).catch(() => errs.push('physics not loaded'))
await p.waitForTimeout(600)
const tag = `${W}`
const shot = async n => { await p.waitForTimeout(250); await p.screenshot({ path: ROOT + `shots/p-${tag}-${n}.png` }) }
await shot('0-title')
await p.evaluate(() => { localStorage.setItem('ts_finger', '1'); sessionStorage.setItem('ts_how', '1') })
const GOOD = `g => { const f = g.flying().sort((a, b) => (a.tf - a.tw) - (b.tf - b.tw)); return f.length ? f[0].xL : g.mat.x }`
// 上手い人で通す
await p.evaluate(s => { window.ts.start(7); window.ts.dbg.pause(); window.ts.setBot(eval(s)) }, GOOD)
const until = async (cond, max = 4000) => p.evaluate(([c, max]) => { const f = eval(c); let n = 0; while (window.ts.game && !f(window.ts.game) && n < max) { window.ts.dbg.step(1); n++ } return window.ts.game ? Math.round(window.ts.game.t * 10) / 10 : -1 }, [cond, max])
await until('g => g.t > 1.2'); await shot('1-push')
console.log('fly t', await until(`g => g.men.some(m => m.st === 'fly' && m.tw > m.tf * 0.5)`)); await shot('2-fly')
console.log('catch t', await until(`g => g.men.some(m => m.st === 'back' && m.tw > 0.08)`)); await shot('3-catch')
console.log('back t', await until(`g => g.men.some(m => m.st === 'back' && m.tw > 0.45)`)); await shot('4-back')
console.log('surge t', await until(`g => g.surge && g.t - g.surgeT > 0.55`)); await shot('5-surge')
console.log('end t', await until(`g => g.done`, 6000)); await p.evaluate(() => window.ts.dbg.step(70)); await shot('6-stopped')
await p.evaluate(() => { window.ts.dbg.resume() }); await p.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 30000 }); await shot('7-result-ok')
console.log('ok', JSON.stringify(await p.evaluate(() => window.ts.last)))
// 何もしない人で失敗
await p.evaluate(() => { window.ts.start(11); window.ts.dbg.pause(); window.ts.setBot(() => 0) })
console.log('miss t', await until(`g => g.misses >= 1 && g.men.some(m => m.st === 'out')`)); await p.evaluate(() => window.ts.dbg.step(20)); await shot('8-miss')
console.log('fail t', await until(`g => g.done`, 6000)); await p.evaluate(() => window.ts.dbg.step(40)); await shot('9-fail-a')
await p.evaluate(() => window.ts.dbg.step(60)); await shot('9-fail-b')
await p.evaluate(() => { window.ts.dbg.resume() }); await p.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 30000 }); await shot('10-result-ng')
console.log('ng', JSON.stringify(await p.evaluate(() => window.ts.last)))
console.log('cam', JSON.stringify(await p.evaluate(() => window.ts.camInfo())))
console.log('errs', errs.slice(0, 10))
await b.close(); server.kill()
