// The one that uses a real Chrome: a change is pictured before, played, lit and compared. Left out where there isn't one
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
process.env.PRETEND = 'plain';
const { dir, env, later, one, repo, run } = await import('./pretend.mjs'), { browser } = await import('../skills/steer/lib/chrome.mjs');
delete env.STEER_PICTURE;

test('a change is played on the real thing, beside how it was', { skip: !browser() && 'no Chrome here' }, async () => {
  const f = join(repo, 'app.html'), put = c => writeFileSync(f, `<!doctype html><head><title>App</title></head><body><button id="a" onclick="document.body.append(Object.assign(document.createElement('p'), { id: 'b', textContent: 'Added' }))">Add</button><style>#a{background:${c}}</style></body>`); put('grey');
  assert.match(await later('making', 'app', '--title', 'App', '--url', 'app.html', '--show', 'press "Add" | look #b'), /how it was: .*app\.before\.webp/); assert.ok(existsSync(join(dir, 'data/pics/app.before.webp')));
  put('red'); run('ready', 'app', '--what', 'It adds'); assert.match((await one('app')).live.before.pic, /app\.before\.webp/); const say = await later('try', 'app'); assert.match(say, /laptop-lit\.png[\s\S]*before-after\.png[\s\S]*Look at the pictures/); assert.doesNotMatch(say, /couldn't do|error/);
  run('ready', 'app', '--show', 'press "Nope" | look #c'); assert.match(await later('try', 'app'), /couldn't do "press "Nope""|couldn't do/);
});
