import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cli, dir, items, port, post, soon, told, U, wait } from './pretend.mjs';

test('what needs looking at gets a picture by itself, a new one when it changes, and none when it is only words', async () => {
  const mine = async id => (await items()).find(x => x.id === id), shots = id => (existsSync(join(dir, 'shots')) ? readFileSync(join(dir, 'shots'), 'utf8') : '').split('\n').filter(x => x === id).length, U0 = 'http://localhost:' + port + '/icon.svg', until = async f => { for (let i = 0; i < 160 && !await f(); i++) await wait(100); };
  cli('later', 'x-thing', '--title', 'X'); const put = o => { const f = join(dir, 'data/items.json'), all = JSON.parse(readFileSync(f)); all.items = all.items.filter(x => x.id !== o.id).concat({ state: 'ready', title: o.id, what: 'x', choices: ['Happy'], ends: {}, said: [], ...o }); all.n++; writeFileSync(f, JSON.stringify(all)); };
  put({ id: 'dark-thing', url: U0, at: 1 }); put({ id: 'seen-thing', url: U0, at: 5 }); put({ id: 'word-thing', at: 1 });
  await until(async () => (await mine('seen-thing')).pic === 5); assert.equal((await mine('seen-thing')).pic, 5); assert.equal(await (await fetch(U + '/pic/seen-thing.webp?v=5')).text(), 'picture of seen-thing');
  // the one without the dark round it, or the usual one for anything pictured before there were two
  const clean = () => fetch(U + '/pic/seen-thing.clean.webp?v=5').then(r => r.text()); assert.equal(await clean(), 'picture of seen-thing'); writeFileSync(join(dir, 'data/pics/seen-thing.clean.webp'), 'clean one'); assert.equal(await clean(), 'clean one'); assert.equal((await fetch(U + '/pic/nope.clean.webp')).status, 404);
  put({ id: 'seen-thing', url: U0, at: 6, pic: 5 }); await until(async () => (await mine('seen-thing')).pic === 6); assert.equal((await mine('seen-thing')).pic, 6); assert.equal(shots('seen-thing'), 2);
  await until(() => shots('dark-thing') === 3); await wait(2300); assert.equal(shots('dark-thing'), 3, 'it stops trying'); assert.equal(shots('word-thing'), 0);
  for (const p of ['/pic/nope.webp', '/pic/..%2fitems.json', '/pic/../items.json']) assert.equal((await fetch(U + p)).status, 404);
});
test('a pasted picture goes to the agent with their words, comes back with undo, and only pictures get in', async () => {
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from('rest')]), up = (b, h = {}) => fetch(U + '/api/shot', { method: 'POST', headers: { Origin: U, 'X-Steer': '1', ...h }, body: b }), mine = async () => (await items()).find(x => x.id === 's-thing');
  assert.equal((await up('<svg onload=alert(1)>', { 'Content-Type': 'image/png' })).status, 415); assert.equal((await up(png, { Origin: 'https://evil.example' })).status, 403); assert.equal((await up(Buffer.alloc(20e6 + 1))).status, 413);
  const { name } = await (await up(png)).json(), path = join(dir, 'data/shots', name); assert.ok(existsSync(path)); const r = await fetch(`${U}/shot/${name}`); assert.equal(r.headers.get('content-type'), 'image/png'); assert.deepEqual(Buffer.from(await r.arrayBuffer()), png);
  for (const p of ['/shot/nope.png', '/shot/..%2f..%2fitems.json']) assert.equal((await fetch(U + p)).status, 404);
  writeFileSync(join(dir, 'pal'), '10 running'); cli('ready', 's-thing', '--title', 'S', '--what', 'x', '--thread', 'pal'); assert.equal((await post('answer', { id: 's-thing', text: 'x', shots: ['0123456789abcdef.png'] })).status, 409, 'one that isn\'t there');
  await post('answer', { id: 's-thing', choice: 'Happy', shots: [name] }); assert.equal((await mine()).to, 'making', 'a picture always reaches somebody'); await post('undo', { id: 's-thing' }); assert.deepEqual((await mine()).shots, [name]);
  await post('answer', { id: 's-thing', text: 'like this', shots: [name] }); await soon(() => told().split('TO pal').at(-1).includes(path)); assert.ok(told().split('TO pal').at(-1).includes(path)); assert.match(told(), /like this\n\nAttached: a picture\. Open it/); assert.equal((await mine()).shots, undefined);
  cli('ready', 's-thing', '--asked', 'Like the picture=yes'); writeFileSync(join(dir, 'fail'), ''); await post('answer', { id: 's-thing', shots: [name] }); await soon(async () => (await mine()).shots); assert.deepEqual((await mine()).shots, [name]); execFileSync('rm', [join(dir, 'fail')]);
  assert.equal((await post('ask', { shots: [name] })).status, 200); await soon(() => told().split('START').at(-1).includes(path)); assert.ok(told().split('START').at(-1).includes(path));
});
test('a link can be taken off', async () => {
  cli('ready', 'g-thing', '--title', 'G', '--what', 'x', '--show', 'look .a'); const f = join(dir, 'data/items.json'), all = JSON.parse(readFileSync(f)); Object.assign(all.items.find(x => x.id === 'g-thing'), { url: 'http://localhost:9/', phone: 'http://localhost:9/' }); all.n++; writeFileSync(f, JSON.stringify(all));
  cli('ready', 'g-thing', '--url', 'none', '--phone', 'none'); const x = (await items()).find(x => x.id === 'g-thing'); assert.deepEqual([x.url, x.phone, x.show], [undefined, undefined, undefined]);
});
