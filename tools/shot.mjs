import '../mute-auto.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const ROOT = new URL('..', import.meta.url).pathname
mkdirSync(ROOT + 'shots', { recursive: true })
const PORT = 5781
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'ja-JP', hasTouch: true })
const p = await ctx.newPage(); const errs = []
p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()) })
p.on('requestfailed', r => errs.push('reqfail ' + r.url()))
await p.goto(`http://localhost:${PORT}/?keep=1`); await p.waitForFunction(() => window.__tsReady, null, { timeout: 20000 })
await p.waitForTimeout(800)
const only = process.argv[2] || 'all'
await p.screenshot({ path: ROOT + 'shots/1-title.png' })
await p.evaluate(() => { sessionStorage.setItem('ts_how', '1') })
await p.click('#bStart'); await p.waitForTimeout(300)
const L = [['mattress', 0, 0], ['mattress', 0, 1], ['mattress', 0, 2], ['tire', 1, 0], ['concrete', 1, 1], ['spring', 2, 1], ['oyaji', 1, 2], ['oyaji', 2, 2], ['oyaji', 3, 1], ['oyaji', 3, 1], ['tire', 4, 0], ['tire', 4, 0], ['tire', 4, 0], ['tank', 4, 1], ['oyaji', 4, 1], ['chute', 3, 0], ['balloon', 3, 2], ['car', 5, 1]]
await p.evaluate(L => { for (const [t, r, l] of L) window.ts.place(t, r, l) }, L)
await p.evaluate(() => window.ts.selType('tank'))
await p.waitForTimeout(400)
await p.screenshot({ path: ROOT + 'shots/2-edit.png' })
await p.waitForFunction(() => window.ts.physics, null, { timeout: 15000 }).catch(() => errs.push('physics not loaded'))
await p.click('#bRun'); await p.waitForTimeout(500)
await p.screenshot({ path: ROOT + 'shots/3a-run.png' }); await p.waitForTimeout(500)
await p.screenshot({ path: ROOT + 'shots/3-run.png' }); await p.waitForTimeout(400)
await p.screenshot({ path: ROOT + 'shots/3b-run.png' })
await p.click('#cCam'); await p.waitForTimeout(900)
await p.screenshot({ path: ROOT + 'shots/4-run.png' })
console.log('world', await p.evaluate(() => window.ts && document.querySelector('#cCam').textContent))
await p.waitForFunction(() => window.ts.view === 'vResult', null, { timeout: 60000 })
await p.waitForTimeout(500)
await p.screenshot({ path: ROOT + 'shots/5-result.png' })
console.log(JSON.stringify(await p.evaluate(() => ({ rep: { ok: window.ts.rep.ok, why: window.ts.rep.why, stop: window.ts.rep.stop, dmg: window.ts.rep.dmg } }))))
console.log('errs', errs.slice(0, 10))
await b.close(); server.kill()
