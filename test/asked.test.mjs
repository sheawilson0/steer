import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cli, dir, items, one, post, run, told, tries, wait } from './pretend.mjs';

test('what was asked for comes back ticked or not, and nothing goes up without it', async () => {
  writeFileSync(join(dir, 'ann'), '10 running'); cli('ready', 't-thing', '--title', 'T', '--what', 'x', '--thread', 'ann'); await post('answer', { id: 't-thing', text: 'bigger, and can it be red' }); await wait(900);
  assert.equal((await one('t-thing')).words, 'bigger, and can it be red'); assert.match(tries('ready', 't-thing', '--what', 'y'), /bigger, and can it be red[\s\S]*--asked/); assert.equal((await one('t-thing')).state, 'making');
  assert.match(tries('ready', 't-thing', '--asked', 'Bigger'), /needs =yes/); assert.match(tries('ready', 't-thing', '--asked', 'Red=no'), /Say why not/);
  cli('ready', 't-thing', '--what', 'y', '--asked', 'Bigger=yes|Red=no, red means broken'); assert.deepEqual((await one('t-thing')).points, [{ t: 'Bigger', ok: true }, { t: 'Red', ok: false, why: 'red means broken' }]);
  cli('ready', 't-thing', '--what', 'z'); assert.equal((await one('t-thing')).points.length, 2, 'twice is fine');
  writeFileSync(join(dir, 'fail'), ''); await post('answer', { id: 't-thing', text: 'rounder' }); await wait(900); let x = await one('t-thing'); assert.equal(x.points.length, 2, 'it never left, so the last ones stay'); assert.equal(x.words, 'bigger, and can it be red'); assert.equal(x.draft, 'rounder'); execFileSync('rm', [join(dir, 'fail')]);
  await post('answer', { id: 't-thing', text: 'rounder' }); await wait(900); x = await one('t-thing'); assert.equal(x.points, undefined); assert.equal(x.words, 'rounder');
  cli('ready', 't-thing', '--asked', 'Rounder=yes'); await post('answer', { id: 't-thing', choice: 'Happy' }); await wait(900); await post('back', { id: 't-thing' }); cli('ready', 't-thing', '--what', 'again'); assert.equal((await one('t-thing')).words, 'rounder', 'Happy asks for nothing');
});
test('a new card says which part it is, and that it isn\'t one that\'s there', async () => {
  assert.match(tries('ready', 'u-one', '--title', 'U', '--what', 'x'), /Which part/); assert.match(tries('ready', 'u-one', '--title', 'U', '--what', 'x', '--part', 'footers'), /no part called/);
  run('ready', 'u-one', '--title', 'Footers fold', '--what', 'Three dots', '--part', 'reading'); assert.match(tries('start', 'u-two', '--title', 'U2', '--brief', 'b', '--part', 'reading'), /u-one +Footers fold   \(waiting to be looked at\)/);
  run('start', 'u-two', '--title', 'U2', '--brief', 'the word signature', '--part', 'reading', '--separate', 'this one is about words'); await wait(4600); const t = told().split('START').at(-1); assert.match(t, /Other cards on this part[\s\S]*"Footers fold" \(u-one, waiting to be looked at\): Three dots/); assert.match(t, /--title U2 /);
});
test('two cards on one thing become one, and nothing said is lost', async () => {
  assert.match(tries('join', 'u-one', 'u-two'), /Another agent is making/); cli('done', 'u-two'); run('join', 'u-one', 'u-two'); assert.equal(await one('u-two'), undefined); assert.deepEqual((await one('u-one')).also, ['u-two']);
  const all = JSON.parse(readFileSync(join(dir, 'data/items.json'))).items.find(x => x.id === 'u-one').said.map(s => s.text); assert.ok(all.includes('the word signature')); assert.match(tries('drop', 'u-two'), /take that off too/); assert.match(run('ready', 'u-two', '--what', 'Both'), /joined to "u-one"/); assert.equal((await one('u-one')).what, 'Both');
  // one that's waiting its turn hands over what was asked for
  writeFileSync(join(dir, 'maker'), '10 running'); run('making', 'i-one', '--title', 'I', '--part', 'icons'); run('start', 'i-two', '--title', 'I2', '--part', 'icons', '--brief', 'a rounder cog', '--separate', 'x'); assert.match(run('join', 'i-one', 'i-two'), /do it too:\n\na rounder cog/); assert.match(tries('ready', 'i-one', '--what', 'x'), /a rounder cog/); run('ready', 'i-one', '--what', 'x', '--asked', 'Rounder cog=yes');
});
test('more about something being made goes to whoever is making it', async () => {
  run('making', 'i-one'); run('start', 'i-one', '--brief', 'and a flatter tray'); assert.match(tries('ready', 'i-one', '--what', 'x', '--asked', 'a=yes'), /flatter tray/); await wait(4600); assert.ok(told().split('TO maker').at(-1).includes('flatter tray')); assert.match(tries('ready', 'i-one', '--what', 'x'), /flatter tray/);
});
test('the thread is given the card\'s name, unless it\'s made more than one', () => {
  writeFileSync(join(dir, 'solo'), '10 running'); writeFileSync(join(dir, 'name-solo'), 'Old name'); const say = run('ready', 'n-thing', '--title', 'New name', '--what', 'x', '--part', 'none', '--thread', 'solo'); assert.match(say.trim().split('\n').at(-1), /^Rename thread "solo" to "New name" \(t3_thread_update/, 'last, where it gets read');
  assert.doesNotMatch(run('ready', 'n-two', '--title', 'Another', '--what', 'x', '--part', 'none', '--thread', 'solo'), /rename/);
});
