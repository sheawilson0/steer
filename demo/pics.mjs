// Takes the demo's small pictures off the app itself, into demo/pic. Run it after changing demo/app: node demo/pics.mjs http://localhost:7900/app/
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chrome } from '../skills/steer/lib/chrome.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), 'pic'), at = process.argv[2]; mkdirSync(DIR, { recursive: true });
const days = 'for (const d of [16, 20]) document.querySelector(`[data-d="${d}"]`).click()';
await Promise.all([
  ['nights', '', days, { x: 786, y: 224, width: 384, height: 288 }], ['again-nights', '?sea', days, { x: 786, y: 490, width: 384, height: 288 }],
  ['photos', '', 'document.querySelector("#more [aria-label=Zakynthos]").click()', { x: 14, y: 176, width: 762, height: 571.5 }], ['name', '?pick', '', { x: 26, y: 26, width: 553, height: 414.75 }],
].map(async ([name, q, js, clip]) => { const c = await chrome({ width: 1180, height: 760 }); try { await c.go(at + q); await c.nap(1500); if (js) await c.run(js); await c.nap(1400); for (const k of ['', '.clean']) writeFileSync(join(DIR, name + k + '.webp'), await c.shot({ clip, size: k ? 480 : 320, type: 'webp' })); } finally { await c.close(); } }));
