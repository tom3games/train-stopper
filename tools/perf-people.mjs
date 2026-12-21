import '../mute-auto.mjs'
// 人50人の重さを測る（node tools/perf-people.mjs）
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = new URL('..', import.meta.url).pathname, PORT = 5782
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const p = await b.newPage({ viewport: { width: 390, height: 844 } })
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__tsReady, null, { timeout: 30000 })
await p.evaluate(() => { sessionStorage.setItem('ts_how', '1'); document.getElementById('bStart').click() })
const r = await p.evaluate(async process_T => {
  const L = []; for (let r = 0; r < 17; r++) for (const l of [0, 1, 2]) if (L.length < 50) L.push({ type: process_T, row: r, lane: l, rot: 0 })
  const t0 = performance.now(); window.ts.layout = L; const tFirst = performance.now() - t0
  const t1 = performance.now(); window.ts.layout = L.slice(); const tAgain = performance.now() - t1
  // 描画1回あたり（編集）
  const fr = async n => { const ts = []; let last = performance.now(); for (let i = 0; i < n; i++) { await new Promise(r => requestAnimationFrame(r)); const now = performance.now(); ts.push(now - last); last = now } ts.sort((a, b) => a - b); return Math.round(ts[Math.floor(n / 2)]) }
  const edit = await fr(40); const editCalls = window.__tsCalls(); const editPose = window.ts.poseMs()
  document.getElementById('bRun').click(); window.ts.setSpeed(1)
  const run = await fr(90); const runPose = window.ts.poseMs()
  const info = window.ts.renderer ? 0 : 0
  return { tFirst: Math.round(tFirst), tAgain: Math.round(tAgain), editFrameMs: edit, runFrameMs: run, editCalls, editPose: +editPose.toFixed(2), runPose: +runPose.toFixed(2), rag: window.ts.ragN() }
}, process.argv[2] || 'oyaji')
console.log(JSON.stringify(r))
const calls = await p.evaluate(() => window.__tsCalls && window.__tsCalls())
console.log('drawcalls', calls)
await b.close(); server.kill()
