// In an ordinary Codex conversation the answer goes straight into it, the way it does in T3 Code
import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
process.env.PRETEND = 'codex';
const { dir, one, items, post, run, told, wait } = await import('./pretend.mjs');

test('an answer goes into the conversation that made it, which doesn\'t have to wait', async () => {
  const said = run('ready', 'a-thing', '--title', 'A', '--what', 'x'); assert.match(said, /by itself, so finish here/); assert.doesNotMatch(said, /wait a-thing/);
  await post('answer', { id: 'a-thing', text: 'rounder please' }); await wait(1000); assert.match(told(), /CODEX chat\n[\s\S]*rounder please[\s\S]*Start with `.*making a-thing`/); assert.ok(!(await one('a-thing')).alone);
  run('making', 'a-thing'); run('ready', 'a-thing', '--asked', 'Rounder=yes'); await post('answer', { id: 'a-thing', choice: 'Happy' }); await wait(900); assert.equal((await one('a-thing')).state, 'done'); assert.equal(told().match(/CODEX/g).length, 1);
});
test('one that\'s closed says to open it, and it picks up from there', async () => {
  run('ready', 'b-thing', '--title', 'B', '--what', 'x'); await post('answer', { id: 'b-thing', text: 'bigger' }); await wait(700); assert.ok(!(await one('b-thing')).cold); await wait(1000); assert.equal((await one('b-thing')).cold, true);
  run('making', 'b-thing'); assert.ok(!(await one('b-thing')).cold);
});
test('something new goes to the last conversation that used the page', async () => {
  await post('ask', { text: 'make a poster' }); await wait(600); const x = (await items()).find(x => x.ask); assert.ok(!x.alone); assert.match(told(), /make a poster[\s\S]*comes to you here, one at a time/);
});
test('when it can\'t get through, the words are kept', async () => {
  run('ready', 'c-thing', '--title', 'C', '--what', 'x'); writeFileSync(join(dir, 'fail'), ''); await post('answer', { id: 'c-thing', text: 'keep these' }); await wait(1000); rmSync(join(dir, 'fail')); const x = await one('c-thing'); assert.equal(x.state, 'ready'); assert.match(x.error, /didn’t reach Codex/); assert.equal(x.draft, 'keep these');
});
