// Shows anything running on this computer inside the page, and adds the player that does Replay, so nothing has to change in the project itself.
// Each app (http://localhost:3000, or a folder of files) gets a port of its own here. Links to other sites are shown as they are, with no Replay.
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import http from 'node:http';
import https from 'node:https';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { HOME, ROOT, settings } from './settings.mjs';

const PORTS = join(HOME, 'ports.json'), PLAYER = '/__steer/player.js', open = new Map();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.pdf': 'application/pdf', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8' };

const PIC = /\.(png|jpe?g|webp|gif|svg)$/i, FILM = /\.(mp4|webm|mov)$/i, OTHER = /\.(png|jpe?g|webp|gif|svg|ico|mp4|webm|mov|mp3|wav|pdf|txt|json|glb|zip)$/i;
// a picture or a film by itself, in a page, so it can be pointed at
const alone = (name, film) => `<!doctype html><html><head>${tag()}<style>:root{color-scheme:light dark}html,body{height:100%;margin:0}body{display:grid;place-items:center;background:light-dark(#f4f5f8,#1f2126)}img,video{display:block;max-width:100%;max-height:100vh}</style></head><body><${film ? 'video controls playsinline' : 'img alt=""'} src="${encodeURIComponent(name)}">${film ? '</video>' : ''}</body></html>`;

const loopback = h => /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|.+\.localhost)$/.test(h);
const here = req => loopback(String(req.headers.host || '').replace(/:\d+$/, ''));   // a page elsewhere can't reach in by pointing its own name at this computer
export const local = url => { try { const u = new URL(url); return u.protocol === 'file:' || /^https?:$/.test(u.protocol) && loopback(u.hostname); } catch { return false; } };
// a link, or a path to a file
export const asLink = s => /^(https?|file):\/\//.test(s) ? s : /^(localhost|127\.0\.0\.1)(:|\/|$)/.test(s) ? 'http://' + s : pathToFileURL(resolve(s)).href;

const allowed = () => [settings.address, `http://127.0.0.1:${settings.port}`, ...settings.origins].join(' ');
const tag = () => `<script src="${PLAYER}" data-from="${allowed()}"></script>`;
const player = res => { res.writeHead(200, { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-store' }); res.end(readFileSync(join(ROOT, 'public/player.js'))); };

// Puts the player in at the top of a page as it goes past, without holding the rest of it up
function addPlayer(from, to) {
  let held = Buffer.alloc(0), done = false;
  const put = end => {
    const s = held.toString('latin1'), m = /<head[^>]*>/i.exec(s);
    if (!m && !end && held.length < 65536) return;
    const at = m ? m.index + m[0].length : /^\s*<!doctype[^>]*>/i.exec(s)?.[0].length || 0;
    to.write(held.subarray(0, at)); to.write(tag()); to.write(held.subarray(at)); done = true;
  };
  from.on('data', d => { if (done) return to.write(d); held = Buffer.concat([held, d]); put(false); });
  from.on('end', () => { if (!done) put(true); to.end(); });
  from.on('error', () => to.destroy());
}

function app(origin, mine) {
  const target = new URL(origin), lib = target.protocol === 'https:' ? https : http;
  const ask = (req, more) => {
    const headers = { ...req.headers, host: target.host, 'accept-encoding': 'identity', ...more };
    for (const k of ['origin', 'referer']) if (headers[k]?.startsWith(mine())) headers[k] = target.origin + headers[k].slice(mine().length);
    return lib.request({ hostname: target.hostname.replace(/^\[|\]$/g, '').replace('0.0.0.0', '127.0.0.1'), port: target.port || undefined, method: req.method, path: req.url, headers, rejectUnauthorized: false });
  };
  const server = createServer((req, res) => {
    if (!here(req)) return res.writeHead(403).end();
    if (req.url === PLAYER) return player(res);
    const up = ask(req);
    up.on('response', r => {
      const h = { ...r.headers }, html = /text\/html/.test(h['content-type'] || '') && req.method !== 'HEAD';
      for (const k of ['content-security-policy', 'content-security-policy-report-only', 'x-frame-options', 'cross-origin-opener-policy', 'cross-origin-embedder-policy']) delete h[k];
      if (h.location?.startsWith(target.origin)) h.location = mine() + h.location.slice(target.origin.length);
      if (h['set-cookie']) h['set-cookie'] = h['set-cookie'].map(c => c.replace(/;\s*domain=[^;]*/i, ''));
      h['content-security-policy'] = `frame-ancestors ${allowed()}`;
      if (!html) { res.writeHead(r.statusCode, h); return r.pipe(res); }
      delete h['content-length']; delete h.etag; h['cache-control'] = 'no-store';
      res.writeHead(r.statusCode, h); addPlayer(r, res);
    });
    up.on('error', () => { if (!res.headersSent) { res.writeHead(502, { 'Content-Type': TYPES['.html'] }); res.end(`<!doctype html><meta name="color-scheme" content="light dark"><body style="display:grid;place-items:center;height:96vh;margin:0;font:16px/1.5 system-ui,sans-serif;text-align:center"><p>Nothing’s running at ${target.host}.<br><span style="opacity:.65">Ask your agent to start it again.</span></p>`); } });
    req.pipe(up);
  });
  // what a dev server uses to refresh the page by itself
  server.on('upgrade', (req, socket, head) => {
    if (!here(req)) return socket.destroy();
    const up = ask(req); socket.on('error', () => up.destroy()); up.on('error', () => socket.destroy());
    up.on('response', () => socket.destroy());
    up.on('upgrade', (r, back, first) => {
      const H = []; for (let i = 0; i < r.rawHeaders.length; i += 2) H.push(`${r.rawHeaders[i]}: ${r.rawHeaders[i + 1]}`);
      socket.write(`HTTP/1.1 101 Switching Protocols\r\n${H.join('\r\n')}\r\n\r\n`);
      if (first.length) socket.write(first); if (head.length) back.write(head);
      back.on('error', () => socket.destroy()); back.pipe(socket).pipe(back);
    });
    up.end();
  });
  return server;
}

function folder(dir) {
  return createServer((req, res) => {
    const no = () => res.writeHead(404).end();
    if (!here(req)) return res.writeHead(403).end();
    if (req.url === PLAYER) return player(res);
    let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return no(); }
    if (!['GET', 'HEAD'].includes(req.method) || p.split('/').some(s => s.startsWith('.'))) return no();
    let f = join(dir, p); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) return no();
    if (new URL(req.url, 'http://x').searchParams.has('steer') && (PIC.test(f) || FILM.test(f))) { res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store', 'Content-Security-Policy': `frame-ancestors ${allowed()}` }); return res.end(req.method === 'HEAD' ? '' : alone(basename(f), FILM.test(f))); }
    const size = statSync(f).size, type = TYPES[extname(f).toLowerCase()] || 'application/octet-stream', h = { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': `frame-ancestors ${allowed()}` };
    if (type.startsWith('text/html')) { res.writeHead(200, h); return req.method === 'HEAD' ? res.end() : addPlayer(createReadStream(f), res); }
    const part = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');   // so a film can be moved about in
    const from = part ? part[1] ? +part[1] : Math.max(0, size - +part[2]) : 0, to = part?.[1] && part[2] ? Math.min(+part[2], size - 1) : size - 1;
    if (part && from > to) return res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end();
    res.writeHead(part ? 206 : 200, { ...h, 'Accept-Ranges': 'bytes', 'Content-Length': size ? to - from + 1 : 0, ...(part && { 'Content-Range': `bytes ${from}-${to}/${size}` }) });
    if (req.method === 'HEAD' || !size) return res.end();
    createReadStream(f, { start: from, end: to }).pipe(res);
  });
}

// the same app keeps the same port, so what it has saved in the browser is still there next time
const ports = () => { try { return JSON.parse(readFileSync(PORTS, 'utf8')); } catch { return {}; } };
function serve(key) {
  if (!open.has(key)) open.set(key, new Promise(ok => {
    let port; const mine = () => `http://localhost:${port}`, s = key.startsWith('file:') ? folder(fileURLToPath(key)) : app(key, mine), tried = new Set();
    const next = () => { const P = ports(), used = new Set([...Object.values(P), ...tried]); let n = settings.port + 1; while (used.has(n)) n++; return n; };
    const go = n => { port = n; s.listen(n, '127.0.0.1'); };
    s.on('error', () => { tried.add(port); if (tried.size < 40) go(next()); else ok(''); });
    s.on('listening', () => { writeFileSync(PORTS, JSON.stringify({ ...ports(), [key]: port }, null, 1)); ok(mine()); });
    go(ports()[key] || next());
  }));
  return open.get(key);
}

// where the page finds a link, and whether it can be played
export async function live(url) {
  const own = settings.live?.(url); if (own) return own;
  if (!local(url)) return { url, plays: false };
  const u = new URL(url), file = u.protocol === 'file:', path = file && fileURLToPath(u), at = await serve(file ? pathToFileURL(dirname(path) + '/').href : u.origin);
  const name = file && basename(path), by = file && (PIC.test(name) || FILM.test(name));
  return at ? { url: at + (file ? '/' + encodeURIComponent(name) + (by ? '?steer' : u.search) + u.hash : u.href.slice(u.origin.length)), plays: by || !OTHER.test(file ? name : u.pathname) } : { url, plays: false };
}

// why a link can't go up, before anybody sees it broken
export function refuses(headers, from = settings.address) {
  const who = /(?:^|;)\s*frame-ancestors([^;]*)/i.exec(headers.get('content-security-policy') || '')?.[1], host = new URL(from).host, root = host.split('.').slice(-2).join('.');
  if (who !== undefined) return !who.trim().split(/\s+/).some(w => w === '*' || w === 'https:' || w.replace(/^https?:\/\//, '') === host || w.replace(/^https?:\/\//, '') === '*.' + root);
  return /^(deny|sameorigin)/i.test(headers.get('x-frame-options') || '');
}
export async function wrong(url) {
  if (url.startsWith('file:')) return existsSync(fileURLToPath(url)) ? null : { stop: true, say: `There's no file at ${fileURLToPath(url)}.` };
  let r; try { r = await fetch(url, { signal: AbortSignal.timeout(8000) }); } catch { return { stop: local(url), say: `${url} didn't answer. ${local(url) ? 'Start it in a way that keeps going after you finish, then put this up again.' : 'Open it yourself before you leave.'}` }; }
  r.body?.cancel().catch(() => {});
  if (!local(url) && refuses(r.headers)) return { stop: true, say: `${url} won't open inside the page, so all they'd see is "refused to connect". Give it as --real, which is a button that opens it in its own tab, and make --url something that does open, like the same thing on this computer.` };
  if (r.status >= 400 && r.status < 500) return { stop: true, say: `${url} answers ${r.status}, so there's nothing there to see.` };
  return r.ok ? null : { say: `${url} answers ${r.status} just now. Open it yourself before you leave.` };
}
