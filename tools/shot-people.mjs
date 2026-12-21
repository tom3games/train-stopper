import '../mute-auto.mjs'
// おっさんの見え方を撮る（node tools/shot-people.mjs）。shots/p-*.png
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = new URL('..', import.meta.url).pathname, PORT = 5781
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }); const errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__tsReady, null, { timeout: 30000 })
await p.waitForFunction(() => window.ts.physics, null, { timeout: 20000 })
console.log('people', await p.evaluate(() => window.__tsPeople))
await p.evaluate(() => { sessionStorage.setItem('ts_how', '1'); document.getElementById('bStart').click() })
const L = [['oyaji', 0, 0], ['oyaji', 0, 1], ['oyaji', 0, 2], ['oyaji', 1, 0], ['oyaji', 1, 2], ['mattress', 2, 1], ['oyaji', 3, 0], ['oyaji', 3, 1], ['oyaji', 3, 2], ['tire', 5, 1], ['oyaji', 6, 0], ['oyaji', 6, 2]]
await p.evaluate(L => { for (const [t, r, l] of L) window.ts.place(t, r, l) }, L)
await p.waitForTimeout(700)
await p.screenshot({ path: ROOT + 'shots/p-edit.png' })
await p.evaluate(() => { document.getElementById('bRun').click(); window.ts.dbg.pause(); document.getElementById('cCam').click() })
for (const [n, name] of [[38, 'p-run1'], [12, 'p-run2'], [12, 'p-run3'], [30, 'p-run4']]) {
  await p.evaluate(n => window.ts.dbg.step(n), n); await p.waitForTimeout(500)
  await p.screenshot({ path: ROOT + `shots/${name}.png` })
  console.log(name, await p.evaluate(() => ({ X: Math.round(window.ts.sim.X), rag: window.ts.ragN && window.ts.ragN() })))
}
await p.evaluate(() => { for (let i = 0; i < 3; i++) document.getElementById('cCam').click() })
for (let k = 0; k < 6; k++) { await p.evaluate(() => window.ts.dbg.step(20)); await p.waitForTimeout(60) }
await p.waitForTimeout(400); await p.screenshot({ path: ROOT + 'shots/p-cab.png' })
await p.evaluate(() => { for (let i = 0; i < 3; i++) document.getElementById('cCam').click() }); await p.evaluate(() => window.ts.dbg.step(2)); await p.waitForTimeout(500); await p.screenshot({ path: ROOT + 'shots/p-wide.png' })
console.log('rag pelvis x,y / head y', JSON.stringify(await p.evaluate(() => window.ts.ragInfo())))
console.log('errs', errs.slice(0, 5))
await b.close(); server.kill()
