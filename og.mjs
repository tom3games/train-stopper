import './mute-auto.mjs'
// OGP 画像（1200x630・おっさんが吹っ飛んでマットレスで受ける所）を作る。node og.mjs
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = import.meta.dirname, PORT = 5781
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await p.goto(`http://localhost:${PORT}/?lang=ja`); await p.waitForFunction(() => window.__tsReady, null, { timeout: 30000 })
await p.waitForFunction(() => window.ts.physics, null, { timeout: 20000 })
await p.evaluate(() => { localStorage.setItem('ts_finger', '1'); window.ts.start(+(new URLSearchParams(location.search).get('seed') || 7)); window.ts.dbg.pause(); window.ts.setBot(g => { const f = g.flying().sort((a, b) => (a.tf - a.tw) - (b.tf - b.tw)); return f.length ? f[0].xL : g.mat.x }) })
// 山場（数人が同時に飛ぶ）の途中
const at = +(process.argv[2] || 0.5)
await p.evaluate(at => { let n = 0; while (window.ts.game && !(window.ts.game.surge && window.ts.game.t - window.ts.game.surgeT > at) && n++ < 5000) window.ts.dbg.step(1) }, at)
await p.evaluate(() => { window.ts.setCam({ x: -2.2, d: 11, y: 3.6, look: 0, lookY: 2.0, fov: 46 }); window.ts.dbg.step(1) })
await p.waitForTimeout(800)
await p.addStyleTag({ content: '#vRun{display:none!important}' })
await p.evaluate(() => {
  const d = document.createElement('div')
  d.style.cssText = 'position:fixed;left:44px;top:40px;color:#fff;text-shadow:0 3px 18px rgba(0,0,0,.6);z-index:99;font-family:"Hiragino Sans",sans-serif'
  d.innerHTML = '<div style="display:inline-block;background:#f2c21b;color:#111;font-weight:900;letter-spacing:.2em;font-size:22px;padding:4px 12px;transform:skew(-8deg);text-shadow:none">TRAIN STOPPER</div><div style="font-size:84px;font-weight:900;line-height:1.05;margin-top:12px">暴走列車を<br>止めろ</div><div style="font-size:28px;font-weight:800;margin-top:14px">吹っ飛んだおっさんを<br>マットレスで打ち返せ</div>'
  document.body.appendChild(d)
})
await p.waitForTimeout(300)
await p.screenshot({ path: ROOT + '/og.png' })
await b.close(); server.kill()
console.log('og.png')
