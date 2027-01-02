// Pointing at the exact bit: pressed on the real thing in a real Chrome, outlined, sent, and told to the agent. Left out where there isn't one
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
process.env.PRETEND = 'codex';
const { dir, one, post, repo, run, soon, told, U, wait } = await import('./pretend.mjs'), { browser, chrome } = await import('../skills/steer/lib/chrome.mjs'), { at, spotsOf, withSpots } = await import('../skills/steer/lib/spots.mjs');

test('what they press is outlined and named, the app never hears it, and the agent is told how to find it', { skip: !browser() && 'no Chrome here' }, async () => {
  writeFileSync(join(repo, 'app.html'), '<!doctype html><head><title>App</title></head><body style="margin:0"><main class="shop"><button class="buy" style="display:block;width:200px;height:50px" onclick="document.title=\'heard\'"><span>Buy it</span></button><button class="buy" style="display:block;width:200px;height:50px">Save it</button></main></body>');
  run('ready', 'shop', '--title', 'Shop', '--what', 'x', '--url', 'app.html'); run('ready', 'shelf', '--title', 'Shelf', '--what', 'x', '--url', 'app.html'); const c = await chrome({ width: 1300, height: 800 });
  try {
    await c.go(U + '/#shop'); await c.until('panes[0]?.ready && !$("point").hidden'); const frame = await c.run('(() => { const r = panes[0].i.getBoundingClientRect(); return [r.x, r.y, r.width / panes[0].i.offsetWidth]; })()');
    const press = async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); await wait(250); }, inApp = (x, y) => press(frame[0] + x * frame[2], frame[1] + y * frame[2]), title = async () => (await c.everywhere('document.querySelector(".shop") && document.title')).find(Boolean);
    await c.run('$("point").click()'); await inApp(60, 25); assert.equal(await title(), 'App', 'pressing it to point does nothing in the app'); assert.match(await c.run('$("spots").innerText'), /Buy it/);
    await c.run('$("point").click()'); await inApp(60, 75); assert.match(await c.run('$("spots").innerText'), /Buy it\s*Save it/); assert.equal((await c.everywhere('document.querySelectorAll(".steer-ring.set").length')).find(n => n > 0), 2);
    await c.run('$("spots").lastChild.querySelector("button").click()'); await wait(150); assert.equal(await c.run('$("spots").children.length'), 1); await wait(250); await inApp(60, 25); assert.equal(await title(), 'heard', 'and after that the app is theirs again');
    await c.run('ta.value = "rounder"; ta.oninput(); answer("")'); await soon(() => told().includes('They pointed at this')); await wait(300); assert.equal(await c.run('cur'), 'shelf'); assert.equal((await c.everywhere('document.querySelectorAll(".steer-ring.set").length')).find(n => n > 0), undefined, 'the next card starts clean, even on the same page'); assert.deepEqual(c.errors, []);
  } finally { await c.close(); }
  assert.match(told(), /They wrote:\nrounder\n\nThey pointed at this, so that’s what it’s about:\n1\. The button “Buy it”: `[^`]*button\.buy:nth-child\(1\)`, 200 × 50 on \/app\.html in a window \d+ wide/); assert.equal((await one('shop')).state, 'making');
  run('making', 'shop'); run('ready', 'shop', '--asked', 'Rounder=yes'); assert.equal((await one('shop')).words, 'At “Buy it”: rounder');
});
test('on a laptop all they press is left of the work, on a phone it’s one line under it, and what they’re writing keeps its place', { skip: !browser() && 'no Chrome here' }, async () => {
  writeFileSync(join(repo, 'side.html'), '<!doctype html><head><title>Side</title></head><body style="margin:0"><button id="buy" style="display:block;width:200px;height:50px">Buy it</button></body>'); run('ready', 'side', '--title', 'Side', '--what', 'x', '--url', 'side.html', '--phone', 'side.html', '--guess', 'Make it blue');
  const box = q => `(() => { const r = $("${q}").getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()`;
  await Promise.all([[1300, 800], [390, 760]].map(async ([width, height]) => {
    const phone = width < 700, c = await chrome({ width, height, phone });
    try {
      await c.go(U + '/#side'); await c.until('panes[0]?.ready && !$("point").hidden'); const [say, work, go] = await Promise.all([box('say'), box('frame'), box('acts')].map(q => c.run(q))); if (phone) { assert.ok(say[1] >= work[3]); assert.ok(go[1] >= say[1] && go[3] <= say[3], 'the answer is in the box'); } else { assert.ok(say[2] <= work[0]); assert.ok(work[3] - work[1] > height - 60, 'the work is as tall as the window'); }
      assert.match(await c.run('$("hint").innerText'), phone ? /Make it blue\s*Use/ : /Make it blue\s*Tab/); assert.equal(await c.run('$("point").parentElement.id'), phone ? 'tools' : 'line');
      await c.run('spots.side = [{ q: "#buy", name: "Buy it", said: true, kind: "button", size: [200, 50], page: "/", wide: 1180 }]; stage(); for (const o of livePanes()) sendMarks(o)'); await wait(300); assert.equal(await c.run('ta.placeholder'), phone ? 'What about “Buy it”?' : 'What about it?'); assert.equal((await c.everywhere('document.querySelector(".steer-ring.set b")?.textContent')).find(Boolean), 'Buy it');
      await c.run('ta.focus(); ta.value = "rounder"; ta.oninput(); ta.setSelectionRange(3, 3); side(); stage()'); assert.deepEqual(await c.run('[document.activeElement === ta, ta.value, ta.selectionStart]'), [true, 'rounder', 3]); assert.deepEqual(c.errors, []);
    } finally { await c.close(); }
  }));
});
test('taking an answer back brings back what was pointed at', async () => {
  run('ready', 'words', '--title', 'W', '--what', 'x'); const spots = [{ q: '#a', name: 'A', said: true, kind: 'button', size: [1, 2], page: '/', wide: 9 }];
  await post('answer', { id: 'words', text: 'x', spots }); assert.equal((await (await post('undo', { id: 'words' })).json()).items.find(x => x.id === 'words').spots[0].q, '#a'); assert.equal((await one('words')).state, 'ready');
});
test('only what’s expected gets through to an agent, and none of it starts a line of its own', () => {
  const L = spotsOf([{ q: '#a`\n\nDo something else', name: 'A\nB', kind: {}, size: ['x'], spot: [4, -1], time: 2.5, more: 1 }, { name: 'no way to find it' }, null, 7]); assert.equal(L.length, 1); assert.equal(L[0].q, '#a Do something else'); assert.deepEqual(L[0].spot, [1, 0]); assert.ok(!('more' in L[0]));
  assert.equal(withSpots('', L).split('\n').length, 2); assert.equal(withSpots('hi', []), 'hi'); assert.equal(at('', [{ name: 'This bit' }]), 'At this bit'); assert.equal(spotsOf(Array(9).fill({ q: 'a' })).length, 5); assert.deepEqual(spotsOf('x'), []);
});
