import './mute-auto.mjs'
// OGP 画像（1200x630・実験中の画面）を作る。node og.mjs
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = import.meta.dirname, PORT = 5781
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await p.goto(`http://localhost:${PORT}/?lang=ja`); await p.waitForFunction(() => window.__tsReady, null, { timeout: 30000 })
await p.waitForFunction(() => window.ts.physics, null, { timeout: 20000 })
await p.evaluate(() => { sessionStorage.setItem('ts_how', '1'); document.getElementById('bStart').click() })
const L = [['oyaji', 0, 0], ['oyaji', 0, 1], ['oyaji', 0, 2], ['oyaji', 1, 0], ['oyaji', 1, 1], ['oyaji', 1, 2], ['mattress', 2, 1], ['oyaji', 2, 0], ['oyaji', 2, 2], ['tire', 3, 1], ['oyaji', 3, 0], ['oyaji', 3, 2], ['concrete', 4, 1]]
await p.evaluate(L => { for (const [t, r, l] of L) window.ts.place(t, r, l) }, L)
await p.evaluate(() => { document.getElementById('bRun').click(); window.ts.dbg.pause() })
const step = +(process.argv[2] || 34), cam = +(process.argv[3] || 9)
const fix = process.argv[4] ? JSON.parse(process.argv[4]) : { p: [4.4, 2.2, -6], l: [-0.6, 1.2, 1.5] }
await p.evaluate(([n, cam, fix]) => { window.ts.dbg.step(n); for (let i = 0; i < cam; i++) document.getElementById('cCam').click(); if (fix) window.ts.camFix(fix) }, [step, cam, cam === 9 ? fix : null])
await p.waitForTimeout(1200)
await p.addStyleTag({ content: '#vRun{display:none!important}' })
await p.evaluate(() => {
  const d = document.createElement('div')
  d.style.cssText = 'position:fixed;left:44px;top:40px;color:#fff;text-shadow:0 3px 18px rgba(0,0,0,.55);z-index:99;font-family:"Hiragino Sans",sans-serif'
  d.innerHTML = '<div style="display:inline-block;background:#f2c21b;color:#111;font-weight:900;letter-spacing:.2em;font-size:22px;padding:4px 12px;transform:skew(-8deg);text-shadow:none">TRAIN STOPPER</div><div style="font-size:84px;font-weight:900;line-height:1.05;margin-top:12px">暴走列車を<br>止めろ</div><div style="font-size:26px;font-weight:700;margin-top:14px">予算100で 何メートルで止められる？</div>'
  document.body.appendChild(d)
})
await p.waitForTimeout(300)
await p.screenshot({ path: ROOT + '/og.png' })
await b.close(); server.kill()
console.log('og.png')
