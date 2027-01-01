import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cli, dir, items, post, run, told, wait } from './pretend.mjs';

test('something new gets an agent that only sorts it', async () => {
  run('open'); assert.equal((await post('ask', { text: 'make the list wider' })).status, 200); assert.equal((await items()).at(-1).state, 'making'); await wait(500);
  const t = told().split('START').at(-1); assert.match(t, /Sorting: make the list wider/); assert.doesNotMatch(t, /--worktree/); assert.match(t, /You only sort it/);
});
test('a long thread hands over to a fresh one, which gets the whole story and the same model', async () => {
  writeFileSync(join(dir, 'maker'), '900 completed'); cli('ready', 'e-thing', '--title', 'E', '--what', 'It slides', '--part', 'list', '--note', 'the ease is in tidy.js', '--choices', 'Good');
  await post('answer', { id: 'e-thing', text: 'too fast' }); await wait(1000);
  const t = told().split('START').at(-1); assert.match(t, /--model the-one-picked/); assert.match(t, /--worktree main/); for (const w of [/They were shown: It slides/, /the ease is in tidy\.js/, /Now:\nThey wrote:\ntoo fast/, /before you was maker/]) assert.match(t, w);
  const x = (await items()).find(x => x.id === 'e-thing'); assert.equal(x.state, 'making');
});
test('two agents never change the same part at once', async () => {
  cli('start', 'f-thing', '--title', 'F', '--part', 'list', '--brief', 'wider please', '--separate', 'e slides, this is width'); await wait(200); await post('ask', { text: 'nudge' }); await wait(500);
  assert.equal((await items()).find(x => x.id === 'f-thing').next, true); assert.doesNotMatch(told(), /wider please/);
  cli('done', 'e-thing'); await wait(4600); assert.equal((await items()).find(x => x.id === 'f-thing').next, false); assert.match(told(), /wider please/);
});
test('an agent that stops is asked once, then they\'re told', async () => {
  writeFileSync(join(dir, 'fresh-one'), '20 completed'); for (let i = 0; i < 20 && !/\(f-thing\) still says/.test(told()); i++) await wait(100); assert.match(told(), /"F" \(f-thing\) still says/);
  for (let i = 0; i < 20 && (await items()).find(x => x.id === 'f-thing').state === 'making'; i++) await wait(100);
  const x = (await items()).find(x => x.id === 'f-thing'); assert.equal(x.state, 'ready'); assert.match(x.error, /stopped/); assert.equal(told().match(/\(f-thing\) still says/g).length, 1);
});
