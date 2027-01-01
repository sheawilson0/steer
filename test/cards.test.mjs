import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cli, dir, items, port, post, told, tries, U, wait } from './pretend.mjs';

test('happy is the end of it, and nobody is messaged', async () => {
  cli('ready', 'a-thing', '--title', 'A thing', '--what', 'It moves', '--url', `http://localhost:${port}/`);
  assert.equal((await post('answer', { id: 'a-thing', choice: 'Happy' })).status, 200); await wait(900);
  assert.equal((await items())[0].state, 'done'); assert.equal(told(), '');
});
test('a change goes to whoever made it, and comes back marked as changed', async () => {
  cli('ready', 'b-thing', '--title', 'B thing', '--what', 'It opens', '--choices', 'Yes, drop it|Keep it');
  await post('answer', { id: 'b-thing', choice: 'Keep it', text: 'but "smaller" $(echo no)' }); await wait(900);
  assert.match(told(), /TO maker/); assert.match(told(), /pressed "Keep it"/); assert.match(told(), /but "smaller" \$\(echo no\)/);
  let x = (await items()).find(x => x.id === 'b-thing'); assert.equal(x.state, 'making'); for (const k of ['thread', 'said', 'todo']) assert.equal(x[k], undefined);
  cli('ready', 'b-thing', '--what', 'It opens smaller', '--asked', 'Smaller=yes'); x = (await items()).find(x => x.id === 'b-thing'); assert.equal(x.again, true); assert.deepEqual(x.choices, ['Happy']);
});
test('a choice that needs nothing doing wakes nobody, and can park it', async () => {
  const before = told(); cli('ready', 'd-thing', '--title', 'D', '--what', 'x', '--choices', 'Put it live|Feels right=ok|Not yet=later'); assert.deepEqual((await items()).at(-1).choices, ['Put it live', 'Feels right', 'Not yet']);
  await post('answer', { id: 'd-thing', choice: 'Not yet' }); await wait(700); assert.equal((await items()).find(x => x.id === 'd-thing').state, 'later'); assert.equal(told(), before);
  cli('ready', 'd-thing', '--choices', 'Feels right=ok'); assert.equal((await items()).find(x => x.id === 'd-thing').points, undefined, 'parking it asks for nothing'); await post('answer', { id: 'd-thing', choice: 'Feels right', text: 'but slower' }); await wait(700); assert.equal((await items()).find(x => x.id === 'd-thing').state, 'making'); assert.match(told(), /but slower/);
});
test('while an answer can still be undone, the page knows where it\'s going', async () => {
  cli('ready', 'p-thing', '--title', 'P', '--what', 'x', '--choices', 'Yes|Feels right=ok|Not yet=later'); const p = async () => (await items()).find(x => x.id === 'p-thing');
  for (const [b, to] of [[{ choice: 'Feels right' }, 'done'], [{ choice: 'Not yet' }, 'later'], [{ choice: 'Yes' }, 'making'], [{ choice: 'Feels right', text: 'but bigger' }, 'making']]) { await post('answer', { id: 'p-thing', ...b }); assert.deepEqual([(await p()).state, (await p()).to], ['sent', to]); await post('undo', { id: 'p-thing' }); assert.equal((await p()).to, undefined); }
});
test('undo sends nothing and keeps their words', async () => {
  const before = told(); await post('answer', { id: 'b-thing', text: 'no wait' }); assert.equal((await post('undo', { id: 'b-thing' })).status, 200); await wait(700);
  const x = (await items()).find(x => x.id === 'b-thing'); assert.equal(x.state, 'ready'); assert.equal(x.draft, 'no wait'); assert.equal(told(), before);
});
test('if it doesn\'t reach the agent it comes back with their words', async () => {
  writeFileSync(join(dir, 'fail'), ''); await post('answer', { id: 'b-thing', text: 'bigger' }); await wait(900);
  const x = (await items()).find(x => x.id === 'b-thing'); assert.equal(x.state, 'ready'); assert.equal(x.draft, 'bigger'); assert.ok(x.error);
  assert.equal((await post('ask', { text: 'hi there' })).status, 200); await wait(500); const a = (await items()).find(x => x.ask); assert.equal(a.state, 'ready'); assert.equal(a.draft, 'hi there'); assert.ok(a.error); assert.deepEqual(a.choices, []);
  execFileSync('rm', [join(dir, 'fail')]); await post('answer', { id: a.id, text: 'hi there again' }); await wait(900); assert.match(told(), /START[^\n]*Sorting[\s\S]*hi there again/); cli('drop', a.id);
});
test('a mistake doesn\'t shut the list', () => { assert.match(tries('done', 'nope'), /There's no "nope"/); const t = Date.now(); cli('ready', 'm-thing', '--title', 'M', '--what', 'x'); assert.ok(Date.now() - t < 2000); });
test('steps are checked, and guesses go once they\'ve been used', async () => {
  assert.throws(() => cli('ready', 'g-thing', '--title', 'G', '--what', 'x', '--show', 'explode .a'));
  cli('ready', 'g-thing', '--title', 'G', '--what', 'x', '--show', 'press .a > b | look "Send it"', '--guess', 'Lovely|Smaller'); let x = (await items()).find(x => x.id === 'g-thing'); assert.deepEqual(x.show, [['press', '.a > b'], ['look', '"Send it"']]); assert.deepEqual(x.guess, ['Lovely', 'Smaller']);
  cli('making', 'g-thing'); cli('ready', 'g-thing'); x = (await items()).find(x => x.id === 'g-thing'); assert.equal(x.guess, undefined); assert.ok(x.show);
});
test('a guess that needs nothing doing wakes nobody', async () => {
  cli('ready', 'h-thing', '--title', 'H', '--what', 'x', '--guess', 'Love it=ok|Bigger'); const n = told(); await post('answer', { id: 'h-thing', text: 'Love it' }); await wait(800);
  assert.equal((await items()).find(x => x.id === 'h-thing').state, 'done'); assert.equal(told().includes('Love it'), n.includes('Love it'));
});
test('putting something up twice still says they asked for it', async () => {
  cli('ready', 'r-thing', '--title', 'R', '--what', 'x'); const again = async () => (await items()).find(x => x.id === 'r-thing').again; assert.equal(await again(), false);
  cli('making', 'r-thing'); cli('ready', 'r-thing'); assert.equal(await again(), true); cli('ready', 'r-thing', '--what', 'y'); assert.equal(await again(), true);
  assert.equal((await (await fetch(U + '/api/items?only=r-thing')).json()).items[0].again, true, 'and in the pictures the agent looks at');
});
test('only the page can answer, and only with what was offered', async () => {
  for (const h of [{ Origin: 'https://evil.example' }, { Origin: 'http://localhost:3000' }, { 'X-Steer': '' }]) assert.equal((await post('ask', { text: 'x' }, h)).status, 403);
  assert.equal((await post('answer', { id: 'b-thing', choice: 'rm -rf' })).status, 409); assert.equal((await post('answer', { id: 'nope', text: 'x' })).status, 409);
  assert.equal((await fetch(U + '/../store.mjs')).status, 404);
});
test('each go is counted once, however often it is put up before they answer, and the oldest are let go of by name', async () => {
  const go = async n => { for (let i = 0; i < n; i++) { await post('answer', { id: 'go-thing', text: 'again' }); await wait(450); cli('making', 'go-thing'); cli('ready', 'go-thing', '--asked', 'Again=yes'); } }, kept = () => JSON.parse(readFileSync(join(dir, 'data/items.json'))).items.find(x => x.id === 'go-thing');
  cli('ready', 'go-thing', '--title', 'G', '--what', 'x'); cli('ready', 'go-thing', '--what', 'y'); assert.equal(kept().goes.length, 1); await go(2); assert.equal(kept().goes.length, 3); await go(5); assert.deepEqual([kept().goes.length, kept().gone], [6, 2]);
});
