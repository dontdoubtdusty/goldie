// Opens headless Edge as a phone for the checks. Plain Node, no packages. The throwaway profile is always deleted.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function openPhone({ port = 9345, width = 412, height = 915, dark = false } = {}) {
  const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'goldie-check-'));
  const edge = spawn(exe, ['--headless=new', '--disable-features=msWindowTabManagerPublic', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
  process.on('exit', () => { edge.kill(); for (let i = 0; i < 40 && fs.existsSync(prof); i++) { try { fs.rmSync(prof, { recursive: true, force: true }); } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); } } });
  let list; for (let i = 0; i < 60 && !list; i++) { await sleep(150); try { list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch (e) {} }
  const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl), wait = new Map(), errors = []; let id = 0, answer = true;
  await new Promise(r => { ws.onopen = r; });
  const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id) { wait.get(d.id)?.(d.result ?? d); wait.delete(d.id); }
    else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    else if (d.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: answer });
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  const size = (w, h, scale = 2) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: true });
  await size(width, height); await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const scheme = d => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: d ? 'dark' : 'light' }] }); await scheme(dark);
  // Runs a script in the page and gives its value; an error in it stops the check
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.exceptionDetails) throw new Error(x.slice(0, 80) + ' -> ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };
  const until = async (x, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(40)) if (await ev(x).catch(() => false)) return true; throw new Error('never happened: ' + x); };
  const goto = async url => { await send('Page.navigate', { url }); await until(`document.readyState==='complete'`); };
  // Taps where a finger would: scrolls to the element, checks nothing covers it, then touches its middle
  const tap = async sel => {
    const p = await ev(`(async()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return 'missing';e.scrollIntoView({block:'center'});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2,h=document.elementFromPoint(x,y);return h&&(e.contains(h)||h.contains(e)||h.closest('label')?.contains(e))?[x,y]:'covered by '+(h&&h.outerHTML.slice(0,80))})()`);
    if (!Array.isArray(p)) throw new Error(`cannot tap ${sel}: ${p}`);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1] }] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(90);
  };
  const type = async (sel, text) => { await ev(`document.querySelector(${JSON.stringify(sel)}).focus()`); await send('Input.insertText', { text }); };
  const shot = async (file, full = true) => { const s = await send('Page.getLayoutMetrics'); const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full, ...(full ? { clip: { x: 0, y: 0, width: s.cssLayoutViewport.clientWidth, height: Math.min(s.cssContentSize.height, 4000), scale: 1 } } : {}) }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); };
  return { send, ev, until, goto, tap, type, shot, size, scheme, errors, dialogs: a => { answer = a; }, close: () => ws.close() };
}
