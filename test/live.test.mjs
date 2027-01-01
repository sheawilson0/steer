import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { join } from 'node:path';
import { later, one, port, repo, run, tries, U } from './pretend.mjs';
import { refuses } from '../skills/steer/lib/live.mjs';

// an app that does everything it can not to be shown inside another page
const app = createServer((q, r) => {
  const H = { 'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'", 'X-Frame-Options': 'DENY' };
  if (q.url === '/go') return r.writeHead(302, { Location: `http://localhost:${app.address().port}/there` }).end();
  if (q.url === '/data') return r.writeHead(200, { ...H, 'Content-Type': 'application/json' }).end(JSON.stringify({ origin: q.headers.origin, host: q.headers.host }));
  r.writeHead(200, { ...H, 'Content-Type': 'text/html' }); r.write('<!doctype html><html><he'); setTimeout(() => r.end('ad lang="en"><title>App</title></head><body>hello</body></html>'), 30);
});
app.on('upgrade', (q, s) => { s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n'); s.on('data', d => s.write('back ' + d)); s.on('error', () => {}); });
test.before(() => new Promise(ok => app.listen(0, '127.0.0.1', ok))); test.after(() => { app.closeAllConnections(); app.close(); });
const at = () => `http://localhost:${app.address().port}`;

test('an app on this computer opens inside the page with the player in it, whatever it says about being framed', async () => {
  await later('ready', 'app-thing', '--part', 'none', '--title', 'App', '--what', 'x', '--url', at() + '/?tab=2#here'); const { live } = await one('app-thing'), r = await fetch(live.url), html = await r.text();
  assert.equal(live.plays, true); assert.match(live.url, /\?tab=2#here$/); assert.match(html, /<head lang="en"><script src="\/__steer\/player\.js" data-from="[^"]*"><\/script><title>/); assert.match(html, /hello/);
  assert.equal(r.headers.get('x-frame-options'), null); assert.match(r.headers.get('content-security-policy'), new RegExp(`^frame-ancestors http://localhost:${port} `));
  const on = new URL(live.url).origin; assert.match(await (await fetch(on + '/__steer/player.js')).text(), /steer/);
  assert.deepEqual(await (await fetch(on + '/data', { headers: { Origin: on } })).json(), { origin: at(), host: new URL(at()).host }, 'it can\'t tell it isn\'t being asked itself');
  assert.equal((await fetch(on + '/go', { redirect: 'manual' })).headers.get('location'), on + '/there');
});
test('what a dev server sends to refresh the page gets through', async () => {
  const on = new URL((await one('app-thing')).live.url), say = await new Promise((ok, no) => { const q = request({ port: on.port, host: '127.0.0.1', headers: { Host: on.host, Connection: 'Upgrade', Upgrade: 'websocket' } }); q.on('upgrade', (r, s) => { s.on('data', d => { ok(String(d)); s.destroy(); }); s.write('hi'); }); q.on('error', no); q.end(); });
  assert.equal(say, 'back hi');
});
test('nothing outside this computer can use it', async () => {
  const on = new URL((await one('app-thing')).live.url), as = Host => new Promise(ok => request({ port: on.port, host: '127.0.0.1', headers: { Host } }, r => { r.resume(); ok(r.statusCode); }).end());
  assert.equal(await as('evil.example'), 403); assert.equal(await as(on.host), 200);
});
test('a file opens too, with what sits beside it, and nothing hidden', async () => {
  mkdirSync(join(repo, 'art')); writeFileSync(join(repo, 'art/a poster.html'), '<h1>Poster</h1>'); writeFileSync(join(repo, 'art/film.mp4'), '0123456789'); writeFileSync(join(repo, 'art/.env'), 'secret'); writeFileSync(join(repo, 'above.txt'), 'above');
  run('ready', 'file-thing', '--title', 'File', '--what', 'x', '--part', 'none', '--url', 'art/a poster.html'); const { live } = await one('file-thing'), on = new URL(live.url).origin;
  assert.match(await (await fetch(live.url)).text(), /player\.js.*<h1>Poster/); const part = await fetch(on + '/film.mp4', { headers: { Range: 'bytes=2-4' } }); assert.equal(part.status, 206); assert.equal(await part.text(), '234'); assert.equal(part.headers.get('content-range'), 'bytes 2-4/10');
  for (const p of ['/.env', '/..%2fabove.txt', '/%2e%2e/above.txt', '/nope.html']) assert.equal((await fetch(on + p)).status, 404, p);
});
test('a link that wouldn\'t open is turned away before anybody sees it', () => {
  assert.match(tries('ready', 'gone', '--title', 'G', '--what', 'x', '--part', 'none', '--url', 'http://localhost:1/'), /didn't answer/); assert.match(tries('ready', 'gone', '--title', 'G', '--what', 'x', '--part', 'none', '--url', 'nope.html'), /no file at/);
  const h = o => new Headers(o), me = 'https://steer.example.com';
  for (const o of [{ 'content-security-policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'" }, { 'content-security-policy': "frame-ancestors 'self'" }, { 'x-frame-options': 'DENY' }]) assert.equal(refuses(h(o), me), true);
  for (const o of [{ 'content-security-policy': 'frame-ancestors https://steer.example.com' }, { 'content-security-policy': 'frame-ancestors https://*.example.com' }, { 'content-security-policy': "default-src 'self'" }, {}]) assert.equal(refuses(h(o), me), false);
});
test('the page only answers to its own name', async () => {
  const as = Host => new Promise(ok => request({ port, host: '127.0.0.1', path: '/api/items', headers: { Host } }, r => { r.resume(); ok(r.statusCode); }).end()); assert.equal(await as('evil.example'), 403); assert.equal((await fetch(U)).status, 200);
});
