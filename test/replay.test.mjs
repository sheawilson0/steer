// The one that uses a real Chrome: a change is pictured before, played, lit and compared. Left out where there isn't one
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
process.env.PRETEND = 'plain'; process.env.PRETEND_CAMERA = 'no';
const { dir, later, one, post, repo, run, U, wait } = await import('./pretend.mjs'), { browser } = await import('../skills/steer/lib/chrome.mjs');

test('a change is played on the real thing, beside how it was', { skip: !browser() && 'no Chrome here' }, async () => {
  const f = join(repo, 'app.html'), put = c => writeFileSync(f, `<!doctype html><head><title>App</title></head><body><button id="a" onclick="document.body.append(Object.assign(document.createElement('p'), { id: 'b', textContent: 'Added' }))">Add</button><style>#a{background:${c}}</style></body>`); put('grey');
  assert.match(await later('making', 'app', '--title', 'App', '--url', 'app.html', '--show', 'press "Add" | look #b'), /how it was: .*app\.before\.webp/); assert.ok(existsSync(join(dir, 'data/pics/app.before.webp')));
  put('red'); run('ready', 'app', '--what', 'It adds'); assert.match((await one('app')).live.before.pic, /app\.before\.webp/); const say = await later('try', 'app'); assert.match(say, /laptop-lit\.png[\s\S]*before-after\.png[\s\S]*Look at the pictures/); assert.doesNotMatch(say, /couldn't do|error/);
  // when it comes back, the go before is kept beside it, and how it was to begin with stays as it was
  const pics = join(dir, 'data/pics'), first = () => readdirSync(pics).filter(f => /^app\.g\d+\.webp$/.test(f)); for (let i = 0; i < 80 && !first().length; i++) await wait(150); assert.equal(first().length, 1); const was = readFileSync(join(pics, 'app.before.webp'));
  await post('answer', { id: 'app', text: 'blue' }); await wait(700); assert.match(await later('making', 'app'), /on it/); put('blue'); run('ready', 'app', '--asked', 'Blue=yes'); const { live } = await one('app'); assert.deepEqual(live.goes.map(g => g.name), ['First go']); assert.ok((await fetch(U + live.goes[0].pic)).ok); assert.deepEqual(readFileSync(join(pics, 'app.before.webp')), was);
  run('ready', 'app', '--show', 'press "Nope" | look #c'); assert.match(await later('try', 'app'), /couldn't do "press "Nope""|couldn't do/);
});
