// A Chrome of its own, out of sight, that takes the pictures. It uses whichever one is installed and needs nothing else. Without one, or on a Node before 22, there are just no pictures.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { settings } from './settings.mjs';

const nap = ms => new Promise(r => setTimeout(r, ms));
const mac = ['Google Chrome', 'Chromium', 'Microsoft Edge', 'Brave Browser', 'Google Chrome Canary'].flatMap(n => ['/Applications', join(homedir(), 'Applications')].map(d => `${d}/${n}.app/Contents/MacOS/${n}`));
const windows = ['Google/Chrome', 'Microsoft/Edge', 'BraveSoftware/Brave-Browser'].flatMap((n, i) => [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(d => join(d, n, 'Application', ['chrome.exe', 'msedge.exe', 'brave.exe'][i])));
const linux = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].map(n => '/usr/bin/' + n).concat('/snap/bin/chromium');
export const browser = () => typeof WebSocket === 'undefined' ? '' : [process.env.STEER_CHROME, ...({ darwin: mac, win32: windows }[process.platform] || linux)].find(p => p && existsSync(p)) || '';

// If Steer's stopped while one's open, the Chrome goes with it instead of staying behind out of sight
const opened = new Map(), ENDS = ['SIGTERM', 'SIGINT', 'SIGHUP'];
const closeAll = () => { for (const [p, dir] of opened) { p.kill('SIGKILL'); try { rmSync(dir, { recursive: true, force: true }); } catch {} } opened.clear(); };
const ended = s => { closeAll(); watch(false); if (!process.listenerCount(s)) process.kill(process.pid, s); };
const watch = on => { for (const s of ENDS) process[on ? 'on' : 'off'](s, ended); process[on ? 'on' : 'off']('exit', closeAll); };

export async function chrome({ width = 1440, height = 900, phone = false, dark = false } = {}) {
  const path = browser(); if (!path) throw new Error('There\'s no Chrome to take pictures with.');
  const dir = mkdtempSync(join(tmpdir(), 'steer-chrome-')), file = join(dir, 'DevToolsActivePort');
  // every frame in one process, so a picture can reach the app inside the page
  const p = spawn(path, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars', '--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process', 'about:blank'], { stdio: 'ignore' });
  if (!opened.size) watch(true); opened.set(p, dir); const left = () => { gone = true; if (opened.delete(p) && !opened.size) watch(false); };
  let gone = false; p.on('error', left); p.on('exit', left);
  const close = async () => { if (!gone) { p.kill(); for (let i = 0; i < 30 && !gone; i++) await nap(50); if (!gone) p.kill('SIGKILL'); } rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); };
  try {
    for (let i = 0; i < 200 && !existsSync(file) && !gone; i++) await nap(50);
    if (!existsSync(file)) throw new Error('Chrome wouldn\'t start. In a sandbox, run this outside it.');
    const port = readFileSync(file, 'utf8').split('\n')[0], page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
    const ws = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map(), frames = new Map(), errors = []; let n = 0;
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('Chrome didn\'t answer.')); });
    ws.onclose = () => { for (const w of waiting.values()) w.no(new Error('Chrome closed.')); waiting.clear(); };
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); return m.error ? w?.no(new Error(m.error.message)) : w?.ok(m.result); }
      if (m.method === 'Runtime.executionContextCreated') frames.set(m.params.context.id, m.params.context);
      if (m.method === 'Runtime.executionContextDestroyed') frames.delete(m.params.executionContextId);
      if (m.method === 'Runtime.executionContextsCleared') frames.clear();
      if (m.method === 'Runtime.exceptionThrown') errors.push(String(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n')[0]);
    };
    const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params })); });
    const run = async (code, contextId) => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, ...(contextId && { contextId }) }); if (r.exceptionDetails) throw new Error(String(r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0]); return r.result.value; };
    await send('Page.enable'); await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: phone });
    if (settings.setup) await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { ${settings.setup} } catch {}` });
    if (phone) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
    return {
      close, errors, nap, run, send, width, height,
      go: url => send('Page.navigate', { url }),
      everywhere: code => Promise.all([...frames.keys()].map(id => run(code, id).catch(() => {}))),   // in the page and everything it's showing
      async until(code, ms = 30000) { for (const end = Date.now() + ms; Date.now() < end; await nap(100)) { const v = await run(code).catch(() => null); if (v) return v; } throw new Error('It took too long.'); },
      // a picture of all of it, or one part, at the size it's wanted
      async shot({ clip, size, type = 'png' } = {}) {
        const c = clip || { x: 0, y: 0, width, height }, r = await send('Page.captureScreenshot', { format: type, ...(type === 'webp' && { quality: 88 }), clip: { ...c, scale: size ? size / c.width / 2 : 1 } });
        return Buffer.from(r.data, 'base64');
      },
    };
  } catch (e) { await close(); throw e; }
}
