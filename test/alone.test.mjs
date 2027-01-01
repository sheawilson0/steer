// Without T3 Code, an agent waits for its answer
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.PRETEND = 'plain';
const { items, later, one, post, run, wait } = await import('./pretend.mjs');

test('an agent that waits is given the answer', async () => {
  assert.match(run('ready', 'a-thing', '--title', 'A', '--what', 'x'), /wait a-thing/); const said = later('wait', 'a-thing', '--minutes', '1'); await wait(900);
  await post('answer', { id: 'a-thing', text: 'rounder please' }); assert.match(await said, /They wrote:\nrounder please[\s\S]*ready a-thing/); const x = await one('a-thing'); assert.equal(x.state, 'making'); assert.ok(!x.alone);
  run('ready', 'a-thing', '--asked', 'Rounder=yes'); const end = later('wait', 'a-thing', '--minutes', '1'); await wait(900); await post('answer', { id: 'a-thing', choice: 'Happy' }); assert.match(await end, /happy with "a-thing"/);
});
test('with nobody waiting, the page says so, and the next to wait gets it', async () => {
  const set = async () => (await (await fetch(`http://127.0.0.1:${process.env.PORT || (await import('./pretend.mjs')).port}/api/items`)).json()).set; assert.equal(!!(await set()).agent, false);
  await post('ask', { text: 'make a poster' }); assert.equal((await items()).at(-1).alone, true); const said = await later('wait', '--minutes', '1'); assert.match(said, /make a poster/); assert.match(said, /do them yourself/); assert.ok(!(await items()).at(-1).alone);
  assert.match(run('start', 'poster', '--title', 'Poster', '--brief', 'a loud one'), /picks it up/); assert.match(await later('wait', '--minutes', '1'), /a loud one/);
});
test('it gives up after as long as it was told to', async () => { run('ready', 'b-thing', '--title', 'B', '--what', 'x'); const t = Date.now(); assert.match(await later('wait', 'b-thing', '--minutes', '0.03'), /No answer yet/); assert.ok(Date.now() - t < 6000); });
