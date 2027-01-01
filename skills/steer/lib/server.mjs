// The page, and what it talks to. Only this computer can reach it.
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { file, pictures, tidy } from './camera.mjs';
import { live } from './live.mjs';
import { HOME, ROOT, settings, VERSION } from './settings.mjs';
import { BIGGEST, bytes, keep, MOST, shot, tidyShots, TYPES, withShots } from './shots.mjs';
import { at, spotsOf, withSpots } from './spots.mjs';
import { change, find, read } from './store.mjs';
import { handOut, lookIn, reaches, t3 } from './work.mjs';

const ORIGINS = [settings.address, ...settings.origins, `http://127.0.0.1:${settings.port}`, `http://localhost:${settings.port}`], HOSTS = new Set(ORIGINS.map(o => new URL(o).host)), timers = new Map();
const PAGE = { '/': ['index.html', 'text/html; charset=utf-8'], '/dm.woff2': ['dm.woff2', 'font/woff2'], '/icon.svg': ['icon.svg', 'image/svg+xml'] };

// An answer waits a few seconds so it can be taken back, then an agent gets it (work.mjs). One that needs nothing doing, like Happy, wakes nobody
const said = p => withShots(withSpots([p.choice && `They pressed "${p.choice}".`, p.text && `They wrote:\n${p.text}`].filter(Boolean).join('\n\n'), p.spots), p.shots);
const endOf = (x, p) => p.shots?.length || p.spots?.length ? undefined : p.text ? !p.choice && x.guessEnds?.[p.text] : x.ends?.[p.choice];
function send(id) {
  timers.delete(id);
  change(all => {
    const x = find(all, id), p = x?.pending; if (!p) return; const end = endOf(x, p);
    x.said.push({ at: p.at, text: withShots(at([p.choice, p.text].filter(Boolean).join('. '), p.spots), p.shots), ...(end && { end: true }) });
    delete x.pending; delete x.error; x.at = Date.now();
    if (end) { x.state = end; return; }
    x.state = 'making'; x.todo = x.ask ? withShots(p.text || p.choice, p.shots) : said(p); x.raw = p.text; x.rawShots = p.shots; x.rawSpots = p.spots; x.saying = at([p.choice, p.text].filter(Boolean).join('. '), p.spots);
  });
  handOut();
}
const later = (id, ms = settings.undo) => { clearTimeout(timers.get(id)); timers.set(id, setTimeout(() => send(id), ms)); };

// What the page is told about a card. Who's on it, and what was said to them, stays here
const COLD = +(process.env.STEER_COLD || 60000);   // how long Codex can have an answer without starting on it, before they're told to open it
const KEYS = ['id', 'title', 'what', 'url', 'phone', 'real', 'state', 'choices', 'ends', 'again', 'at', 'error', 'draft', 'shots', 'spots', 'guess', 'show', 'showPhone', 'pending', 'ask', 'pic', 'points', 'words', 'also'];
const nth = i => `${['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth'][i] || i + 1 + 'th'} go`;
async function show(only) {
  const a = read(), L = only ? a.items.filter(x => x.id === only) : a.items, many = new Set(a.items.map(x => x.dir).filter(Boolean)).size > 1;
  const items = await Promise.all(L.map(async x => {
    const o = Object.fromEntries(KEYS.filter(k => x[k] !== undefined).map(k => [k, x[k]])); o.next = !!x.todo && !x.ask;
    if (x.todo && !reaches(x)) o.alone = true; if (x.state === 'making' && x.gave && Date.now() - x.gave > COLD) o.cold = true;
    if (many && x.dir) o.project = x.dir.split(/[\\/]/).pop();
    if (x.pending) o.to = endOf(x, x.pending) || 'making';
    const before = k => settings.before?.(x, x[k]) || (x.before?.startsWith('http') ? { url: x.before } : (k === 'url' || !x.url) && existsSync(file(x.id, 'before')) ? { pic: `/pic/${x.id}.before.webp?v=${x.beforeAt || 0}` } : null);
    // the goes before this one: the thing itself as it was then, where that can be had, or a picture
    const went = k => (x.goes || []).slice(0, -1).map((g, i) => { const b = g.was && settings.before?.({ ...x, was: g.was }, x[k]) || ((k === 'url' || !x.url) && existsSync(file(x.id, 'g' + g.at)) ? { pic: `/pic/${x.id}.g${g.at}.webp` } : null); return b && { ...b, name: nth(i + (x.gone || 0)) }; }).filter(Boolean);
    if (['ready', 'sent', 'done', 'later'].includes(x.state) || only) for (const [k, to] of [['url', 'live'], ['phone', 'livePhone']]) if (x[k]) { o[to] = await live(x[k]); const b = before(k); if (b) o[to].before = b.url && !settings.before ? { url: (await live(b.url)).url } : b; const w = went(k); if (w.length) o[to].goes = w; }
    if (only) Object.assign(o, { state: 'ready', choices: [], error: undefined, pending: undefined });   // for the camera: nothing on it can be answered
    return o;
  }));
  // the page draws again when n changes, and one going cold changes nothing in the file
  return { n: a.n + items.filter(x => x.cold).length * 1e7, items, set: { name: settings.name, real: settings.real, agent: reaches({ ask: true, dir: a.dir, codex: a.codex }) } };
}

const take = (req, most) => new Promise((ok, no) => { const L = []; let n = 0; req.on('data', d => { n += d.length; if (n <= most) L.push(d); else L.length = 0; }).on('end', () => ok(n > most ? null : Buffer.concat(L))).on('error', no); });
const MAX = 20000;

async function answer(req, res) {
  const out = (code, v) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(v)); };
  const send = (type, body) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' }); res.end(body); };
  if (!HOSTS.has(req.headers.host)) return out(403, {});
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  if (req.method === 'GET' || req.method === 'HEAD') {
    if (p === '/api/items') return out(200, await show(u.searchParams.get('only')));
    if (p === '/api/hello') return out(200, { steer: VERSION, home: HOME });
    const pic = /^\/pic\/([a-z0-9-]{2,60})(?:\.(clean|before|g\d+))?\.webp$/.exec(p); if (pic) { const f = file(pic[1], pic[2]); return existsSync(f) ? send('image/webp', readFileSync(f)) : out(404, {}); }   // asked for with ?v=, so a new one is a new address
    const mine = p.startsWith('/shot/') && p.slice(6); if (mine) return shot(mine) ? send(TYPES[mine.split('.')[1]], bytes(mine)) : out(404, {});
    const f = PAGE[p]; if (!f) return out(404, {});
    res.writeHead(200, { 'Content-Type': f[1], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': `default-src 'self'; img-src 'self' blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-src ${settings.frames}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'` });
    const body = readFileSync(join(ROOT, 'public', f[0]));
    return res.end(f[0] === 'index.html' ? body.toString().replace('<title>Steer<', `<title>${settings.name}<`) : body);
  }
  // What's written here starts agents that can change things, so only this page may send it
  if (req.method !== 'POST' || !ORIGINS.includes(req.headers.origin) || req.headers['x-steer'] !== '1') return out(403, {});
  if (p === '/api/bye' && !settings.managed) { out(200, {}); return setTimeout(() => process.exit(0), 50); }   // a newer one is about to take over
  if (p === '/api/shot') { const b = await take(req, BIGGEST); if (!b) return out(413, {}); const name = keep(b); return out(name ? 200 : 415, name ? { name } : {}); }
  let b = null; try { b = JSON.parse(await take(req, MAX)); } catch {}
  const text = typeof b?.text === 'string' ? b.text.trim().slice(0, 6000) : '', shots = Array.isArray(b?.shots) ? b.shots.slice(0, MOST) : [], spots = spotsOf(b?.spots);
  if (!shots.every(shot)) return out(409, {});   // words never go on without a picture they talk about
  const did = async ok => out(ok ? 200 : 409, await show());

  if (p === '/api/ask') {
    if (!text && !shots.length) return out(400, {});
    const at = Date.now(), line = text.replace(/\s+/g, ' ') || 'A picture', full = withShots(text, shots), title = line.length > 60 ? line.slice(0, 58).replace(/\s\S*$/, '') + '…' : line;
    change(all => { all.items.push({ id: 'ask-' + at.toString(36), ask: true, title, what: 'Being split into jobs.', said: [{ at, text: full }], todo: full, raw: text, rawShots: shots, state: 'making', at, dir: all.dir, ...(!t3 && all.codex && { codex: all.codex }) }); });
    handOut(); return did(true);
  }
  if (p === '/api/answer') {
    const ok = change(all => {
      const x = find(all, b?.id); if (!x || x.state !== 'ready') return false;
      const choice = x.choices.includes(b.choice) ? b.choice : ''; if (!choice && !text && !shots.length) return false;
      x.pending = { choice, text, ...(shots.length && { shots }), ...(spots.length && { spots }), at: Date.now() }; x.state = 'sent'; for (const k of ['error', 'draft', 'shots', 'spots']) delete x[k]; return true;
    });
    if (ok) later(b.id); return did(ok);
  }
  if (p === '/api/undo') return did(change(all => {
    const x = find(all, b?.id); if (!x?.pending || !timers.has(b.id)) return false; clearTimeout(timers.get(b.id)); timers.delete(b.id);
    x.draft = x.pending.text; for (const k of ['shots', 'spots']) if (x.pending[k]) x[k] = x.pending[k]; delete x.pending; x.state = 'ready'; return true;
  }));
  if (p === '/api/back') return did(change(all => {   // something finished with, or parked, that there's more to say about
    const x = find(all, b?.id); if (!x || !['done', 'later'].includes(x.state)) return false; x.state = 'ready'; x.choices = ['Happy']; x.ends = { Happy: 'done' }; x.at = Date.now(); return true;
  }));
  out(404, {});
}

export function start() {
  for (const x of read().items) if (x.pending) later(x.id, 500);
  createServer((req, res) => answer(req, res).catch(e => { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(); })).listen(settings.port, '127.0.0.1', () => console.log(`${settings.name} on ${settings.address}`));
  settings.began();
  const clean = () => { tidy(); tidyShots(); }; clean(); handOut();
  setInterval(handOut, 4000); setInterval(pictures, 2000); setInterval(clean, 3600000); setInterval(lookIn, +(process.env.STEER_LOOK || 60000));
}
