// Takes the pictures: the small one beside a card, a bigger one for when it's done, and how things looked before. It opens the page itself with only that card on it, so what it sees is what they'll see.
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browser, chrome } from './chrome.mjs';
import { wrong } from './live.mjs';
import { HOME, settings } from './settings.mjs';
import { change, find, read } from './store.mjs';

const DIR = join(HOME, 'pics'), RATIO = 4 / 3, WIDE = { width: 1180, height: 760 }, PHONE = { width: 390, height: 700, phone: true };
// a picture of each card: as it's lit, or `clean` without the dark round it, or `before`, or each go at it (`g` and when)
export const file = (id, kind) => { const f = join(DIR, `${id}${kind ? '.' + kind : ''}.webp`); return kind === 'clean' && !existsSync(f) ? join(DIR, id + '.webp') : f; };
const save = (id, kind, b) => { const to = join(DIR, `${id}${kind ? '.' + kind : ''}.webp`); mkdirSync(DIR, { recursive: true }); writeFileSync(to + '.new', b); renameSync(to + '.new', to); return to; };
const at = (x, more = '') => `${settings.address}/?only=${encodeURIComponent(x.id)}${more}#${x.id}`;

// the change with a little of what's round it, never past the edge of what's showing
function round(s, b) {
  const width = Math.min(b.width, b.height * RATIO, Math.max(s.width * 1.25, s.height * 1.25 * RATIO, 260)), height = width / RATIO;
  const put = (mid, size, from, room) => Math.max(from, Math.min(from + room - size, mid - size / 2));
  return { x: put(s.x + s.width / 2, width, b.x, b.width), y: put(s.y + s.height / 2, height, b.y, b.height), width, height };
}
const SEE = `(() => { const o = panes[0]; if (!o) return {}; const r = e => { const { x, y, width, height } = e.getBoundingClientRect(); return { x, y, width, height }; }, i = r(o.i), k = i.width / o.i.offsetWidth; return { over: !!o.over, ready: !!o.loaded, box: r(o.box), spot: o.spot && { x: i.x + o.spot.x * k, y: i.y + o.spot.y * k, width: o.spot.w * k, height: o.spot.h * k }, key: JSON.stringify(o.spot) }; })()`;
// the biggest picture near the top, for something with no steps to play
const BIGGEST = q => `(() => { const r = e => { const { x, y, width, height } = e.getBoundingClientRect(); return { x, y, width, height }; }; if (window === top) return null; const q = ${JSON.stringify(q || '')}; if (q) { const e = document.querySelector(q); if (e) { e.scrollIntoView({ block: 'center' }); return r(e); } return null; }
  const area = b => Math.min(b.width, innerWidth) * Math.max(0, Math.min(innerHeight, b.y + b.height) - Math.max(0, b.y)); return [...document.querySelectorAll('img,canvas,video,iframe,picture,svg')].map(r).filter(b => b.width > 240 && b.height > 140 && b.y < innerHeight * .8).sort((a, b) => area(b) - area(a))[0] || null; })()`;
const LAMP = on => `for (const l of document.querySelectorAll('.steer-lamp,.rvl')) l.style.visibility = '${on ? '' : 'hidden'}'`;

export async function picture(id) {
  const x = find(read(), id); if (!x?.url && !x?.phone) throw new Error('There\'s nothing to take a picture of.');
  const no = await wrong(x.url || x.phone); if (no?.stop) throw new Error(no.say);
  const c = await chrome(x.url ? { width: 1440, height: 1000 } : PHONE);
  try {
    let lit, clean, last = ''; await c.go(at(x)); await c.until('typeof panes !== "undefined" && panes.length > 0', 15000);
    const plays = await c.run('canPlay(item(cur))');
    for (const end = Date.now() + 45000; plays && Date.now() < end; await c.nap(120)) {
      const s = await c.run(SEE); if (s.over) break; if (!s.spot || s.key === last) continue;
      await c.nap(950); const t = await c.run(SEE); if (t.key !== s.key) continue; last = t.key;   // once it has stopped moving in
      const clip = round(t.spot, t.box); lit = await c.shot({ clip, size: 320, type: 'webp' }); await c.everywhere(LAMP(false)); clean = await c.shot({ clip, size: 480, type: 'webp' }); await c.everywhere(LAMP(true));
    }
    if (!lit) {
      await c.until(`(${SEE}).ready`, 20000); await c.nap(2500); const found = (await c.everywhere(BIGGEST(x.picOf))).find(Boolean); if (x.picOf) await c.nap(900);
      const { box } = await c.run(SEE), k = found && await c.run('panes[0].i.getBoundingClientRect().width / panes[0].i.offsetWidth'), b = found && { x: Math.max(box.x, box.x + found.x * k), y: Math.max(box.y, box.y + found.y * k) };
      if (b) { b.width = Math.min(box.x + box.width, box.x + (found.x + found.width) * k) - b.x; b.height = Math.min(box.y + box.height, box.y + (found.y + found.height) * k) - b.y; }
      const s = b?.width > 40 && b?.height > 40 ? b : box, width = Math.min(s.width, s.height * RATIO), height = width / RATIO, clip = { x: s.x + (s.width - width) / 2, y: b ? s.y + (s.height - height) / 2 : s.y, width, height };
      lit = await c.shot({ clip, size: 320, type: 'webp' }); clean = await c.shot({ clip, size: 480, type: 'webp' });
    }
    save(id, 'clean', clean); return save(id, '', lit);
  } finally { await c.close(); }
}

// All of it as it looks now, after the same steps: before anybody changes it, and again each time it's put up. Before and after puts these beside the real thing
export async function asItWas(id, kind = 'before') {
  const x = find(read(), id), c = await chrome(x.url ? WIDE : PHONE);
  try {
    await c.go(at(x, '&flat')); await c.until('typeof panes !== "undefined" && panes.length > 0', 15000);
    if (await c.run('canPlay(item(cur))')) await c.until('panes[0].over || panes[0].spot', 40000); else await c.until(`(${SEE}).ready`, 20000);
    await c.nap(700); return save(id, kind, await c.shot({ type: 'webp' }));
  } finally { await c.close(); }
}

// Plays a card the way they'll see it and saves pictures: the moment the change is lit, and before and after. Presses no answers
export async function tryIt(id) {
  const x = find(read(), id), dir = join(tmpdir(), 'steer-try'); mkdirSync(dir, { recursive: true }); let bad = 0;
  const one = async (name, size, steps, was) => {
    const c = await chrome({ ...size, dark: process.env.STEER_DARK === '1' }), lost = new Set(), snap = async f => { const p = join(dir, `${id}-${f}.jpg`); writeFileSync(p, await c.shot({ type: 'jpeg' })); console.log(p); };   // not a PNG: Node won't take more than 4 MB from Chrome at once, and a page full of photos is
    const state = () => c.run('panes.map(o => ({ old: o.old, name: o.name, lost: o.lost || [] }))');
    try {
      await c.go(at(x)); await c.until('typeof panes !== "undefined" && panes.length > 0', 15000);
      if (!steps || !await c.run('canPlay(item(cur))')) { await c.until(`(${SEE}).ready`, 20000); await c.nap(1200); await snap(name); } else {
        await c.until('panes[0]?.spot || +document.body.dataset.played'); await c.nap(900); await snap(`${name}-lit`); await c.until('+document.body.dataset.played >= 1');
        for (const o of await state()) for (const l of o.lost) lost.add(l);
      }
      if (was && await c.run('canTwo(item(cur))')) { await c.run('compare(true)'); await c.until(steps ? '+document.body.dataset.played >= 2' : 'panes.length > 1'); await c.nap(900); await snap(`${name}-before-after`); for (const o of await state()) for (const l of o.lost) o.old ? console.log(`${name}: ${o.name} has no "${l}", which is fine if it's new.`) : lost.add(l); }
    } catch (e) { bad = 1; console.log(`${name}: ${e.message}`); await snap(`${name}-stuck`).catch(() => {}); }
    for (const l of lost) { bad = 1; console.log(`${name}: couldn't do "${l}"`); }
    for (const e of new Set(c.errors)) console.log(`${name}: an error in the page: ${e.slice(0, 160)}`);
    await c.close();
  };
  await Promise.all([x.url && one('laptop', { width: 1440, height: 900 }, x.show, true), x.phone && one('phone', { ...PHONE, height: 844 }, x.showPhone, true)]);
  if (!x.url && !x.phone) console.log('It\'s only words, so there\'s nothing to play.'); else if (!x.show && !x.showPhone) console.log('It has no --show, so nothing plays by itself.');
  console.log(bad ? 'Something\'s wrong. Fix the steps with ready, and try again.' : 'Look at the pictures: is the right thing lit, and is the difference plain?');
  return bad;
}

// Takes the picture for anything that needs looking at and hasn't one since it was put up. One at a time, three goes each
const goes = new Map(); let busy = false;
export async function pictures() {
  const other = process.env.STEER_PICTURE;   // the tests have a pretend camera
  if (busy || !other && !browser()) return;
  const x = read().items.find(x => x.state === 'ready' && (x.url || x.phone) && x.pic !== x.at && (goes.get(x.id + x.at) || 0) < 3); if (!x) return;
  busy = true; const k = x.id + x.at; goes.set(k, (goes.get(k) || 0) + 1);
  try { await (other ? (await import(other)).default : picture)(x.id); change(all => { const y = find(all, x.id); if (y) y.pic = x.at; }); if (!other && x.goes?.length && !settings.before?.(x, x.url || x.phone)) await asItWas(x.id, 'g' + x.goes.at(-1).at); } catch (e) { console.error(new Date().toISOString(), 'picture', x.id, e.message); } finally { busy = false; }
}
// a card that's been taken off takes its pictures with it
export function tidy() {
  if (!existsSync(DIR)) return; const ids = new Set(read().items.map(x => x.id));
  const goes = new Set(read().items.flatMap(x => (x.goes || []).map(g => `${x.id}.g${g.at}.webp`)));
  for (const f of readdirSync(DIR)) if (!ids.has(f.split('.')[0]) || /\.g\d+\.webp$/.test(f) && !goes.has(f)) rmSync(join(DIR, f));
}
