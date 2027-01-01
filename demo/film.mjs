// Films the demo being used, for the README: node demo/film.mjs http://localhost:7900/ docs/steer.webp. It needs img2webp (brew install webp). The pointer's drawn in, because a Chrome that's out of sight hasn't got one.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chrome } from '../skills/steer/lib/chrome.mjs';

const [, , at, out] = process.argv, dir = mkdtempSync(join(tmpdir(), 'steer-film-')), c = await chrome({ width: 1280, height: 800 }), L = []; let on = false, x = 700, y = 860;
const many = setInterval(async () => { if (!on || many.busy) return; many.busy = true; const t = performance.now(), b = await c.shot({ type: 'jpeg' }).catch(() => null); if (b && on) { const f = join(dir, String(L.length).padStart(5, '0') + '.jpg'); writeFileSync(f, b); L.push({ f, t }); } many.busy = false; }, 20);
const cut = () => { if (L.length) L.at(-1).cut = true; on = true; }, mouse = (type, o = {}) => c.send('Input.dispatchMouseEvent', { type, x, y, button: 'none', ...o });
const mid = (q, f) => c.run(`(() => { const F = ${f ? 'document.querySelector("iframe")' : 'null'}, R = F?.getBoundingClientRect(), k = F ? R.width / F.offsetWidth : 1, r = (F ? F.contentDocument : document).querySelector(${JSON.stringify(q)}).getBoundingClientRect(); return [(R?.x || 0) + (r.x + r.width / 2) * k, (R?.y || 0) + (r.y + r.height / 2) * k]; })()`);
const to = async (q, f, ms = 750) => { const [X, Y] = await mid(q, f), x0 = x, y0 = y, t = performance.now(); for (let p = 0; p < 1;) { p = Math.min(1, (performance.now() - t) / ms); const e = p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2; x = x0 + (X - x0) * e; y = y0 + (Y - y0) * e; await mouse('mouseMoved'); await c.run(`hand(${x}, ${y})`); await c.nap(12); } };
const press = async () => { await c.run('hand(0, 0, true)'); await mouse('mousePressed', { button: 'left', clickCount: 1 }); await c.nap(90); await mouse('mouseReleased', { button: 'left', clickCount: 1 }); await c.run('hand(0, 0, false)'); };
try {
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }); await c.go(at); await c.until('panes[0]?.ready'); await c.run(`(() => { const p = document.createElement('div'); p.style.cssText = 'position:fixed;z-index:99;left:0;top:0;width:26px;height:30px;pointer-events:none;transform-origin:3px 3px;filter:drop-shadow(0 2px 3px #0005)'; p.innerHTML = '<svg viewBox="0 0 26 30" width="26" height="30"><path d="M3 2.500v21l5.300-4.900 3.700 8.300 4-1.800-3.700-8.100 7.200-.5z" fill="#111" stroke="#fff" stroke-width="1.800" stroke-linejoin="round"/></svg>'; document.body.append(p); let X = 700, Y = 860, d = false; window.hand = (x, y, down) => { if (down === undefined) { X = x; Y = y; } else d = down; p.style.transform = 'translate(' + (X - 3) + 'px,' + (Y - 3) + 'px) scale(' + (d ? .86 : 1) + ')'; }; hand(X, Y); })()`);
  cut(); await c.until('+document.body.dataset.played >= 1'); await c.nap(700);
  await to('#point'); await press(); await c.nap(250); await to('#go', true); await c.nap(350); await press(); await c.nap(650);
  for (const k of 'Make this the colour of the sea') { await c.send('Input.insertText', { text: k }); await c.nap(38); } await c.nap(450); await to('#say #go', false, 600); await press(); await c.nap(1300); on = false;
  await c.until("item('nights').state === 'ready' && item('nights').again", 15000); await c.run("location.hash = '#nights'"); await c.until('cur === "nights" && panes[0]?.ready'); await c.nap(500); cut(); await c.nap(2600);
  await to('#two'); await press(); await c.nap(4600); on = false;
  const args = L.flatMap((l, i) => ['-lossy', '-q', '68', '-m', '4', '-d', String(l.cut || !L[i + 1] ? 900 : Math.max(20, Math.round(L[i + 1].t - l.t))), l.f]);
  execFileSync('img2webp', ['-loop', '0', '-min_size', ...args, '-o', out]); console.log(L.length, 'pictures');
} finally { clearInterval(many); await c.close(); rmSync(dir, { recursive: true, force: true }); }
