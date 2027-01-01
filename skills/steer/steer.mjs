#!/usr/bin/env node
// How an agent puts something on the page. Run it with no words after it for help.
import { spawn } from 'node:child_process';
import { mkdirSync, openSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { asLink, wrong } from './lib/live.mjs';
import { HOME, ROOT, settings, VERSION } from './lib/settings.mjs';
import { asks, change, find, handed, kin, read } from './lib/store.mjs';
import { beside, codex, root, state, t3, thread, waitFor, words } from './lib/work.mjs';

const HELP = `${settings.name}: one page in the browser where somebody looks at finished work, a card at a time, and answers it. It's at ${settings.address} and opens by itself.

  ready <id> --title "…" --what "…" --url <link or file>     it's finished, and you've used it yourself
         [--asked "Words stay still=yes|Tab opens the box=no, it would hide the suggestion"]   what they asked for last time, each thing on its own in a few words, and what came of it: =yes, or =no and why. They see each one ticked or not, so it's needed whenever they've asked for something. Count them in their own words. A question counts too
         [--show "press .new | type Owen | key Enter | look .to-row"]   the page does this for them on the real thing, then lights up what changed. Give one whenever there's something to see
         [--choices "Use the first|Use the second"]   when there's a decision. The first is your pick. Without it there's one button, Happy. Add =ok to one that needs nothing doing ("Feels right=ok"), or =later to one that parks it ("Not yet=later")
         [--guess "Lovely, keep it=ok|Make the gap smaller"]   what they're likely to say, likeliest first, the way they'd say it. It waits in grey and Tab puts it in
         [--before <link>]         how it was, for Before and after. Left out, it's the picture \`making\` took. Each go after that is kept beside it by itself
         [--phone <link>] [--show-phone "…"]   a phone version, and its steps if they differ. Shown when they're on a phone
         [--real <link>]           a second link, on a button that opens its own tab
         [--pic ".the-thing"]      what the small picture in the list is of, when there's no --show
         [--part <part>]           which part of the project it is. Cards on one part are kept together
         [--note "…"]              for the next agent, who may not be you. They never see it
         --url none takes the link off, for something that's only words
  making <id> --title "…" [--url <link>] [--show "…"]   you're starting on it. With a link, it takes a picture of how things look now, after the steps, so do it before you change anything
  try    <id>                     plays it the way they'll see it and saves pictures for you to look at
  wait   [<id>] [--minutes 9]     waits for their answer and prints it. Two hours is the most
  start  <id> --title "…" --brief "…"   gives it to an agent of its own. On a card that's being made, it's passed on to whoever's making it
  join   <id> <other>             the other is about the same thing, so its history moves into <id>. Its name still works
  later  <id> --title "…" [--what "…"]   it's for another day
  done   <id>                     nothing left to look at
  drop   <id>                     takes it off altogether
  list                            what's there, and what was said
  open                            opens the page

One subject on each card, and one card for each subject. Title: what it is, in six words. What: one sentence on what they'll notice.
A link is an address on this computer, a file, or any page that lets itself be shown inside another. Replay works on the first two.
Steps for --show, with | between them: press X, point X (moves there), type words, key Enter (or Meta+Enter), wait 800, swipe X left, drop X (a made-up file), look X (what changed, last). X is a CSS selector, or the words on a button in quotes: press "New email".${settings.help ? '\n\n' + settings.help : ''}`;

const TAKES = ['asked', 'separate', 'title', 'what', 'url', 'phone', 'real', 'before', 'choices', 'thread', 'show', 'show-phone', 'pic', 'guess', 'note', 'was', 'part', 'brief', 'dir', 'minutes'];
const argv = process.argv.slice(2), cmd = argv.shift(); let id = argv[0]?.startsWith('--') ? '' : argv.shift(); const other = cmd === 'join' ? argv.shift() : '', o = {};
function stop(why) { console.error(why); process.exit(1); }
const bad = why => stop(why + '\n\n' + HELP);
for (let i = 0; i < argv.length; i += 2) {
  const k = argv[i].replace(/^--/, ''); if (!argv[i].startsWith('--') || !TAKES.includes(k) || argv[i + 1] === undefined) bad(`I don't know "${argv[i]}".`);
  o[k] = argv[i + 1].trim();
}
const list = s => s.split('|').map(x => x.trim()).filter(Boolean);
const steps = s => list(s).map(l => { const m = /^(press|point|type|key|wait|swipe|drop|look)\s+(.+)$/.exec(l); if (!m) bad(`"${l}" isn't a step.`); return [m[1], m[2]]; });
const marked = L => L.slice(0, 4).map(s => s.match(/^(.*?)(?:=(ok|later))?$/)), ends = C => Object.fromEntries(C.filter(m => m[2]).map(m => [m[1], m[2] === 'ok' ? 'done' : 'later']));
const ticks = s => list(s).map(l => {
  const m = /^(.+?)\s*=\s*(yes|no)(?:\s*,\s*(.+))?$/.exec(l); if (!m) stop(`"${l}" in --asked needs =yes, or =no and why, after it.`);
  if (m[2] === 'no' && !m[3]) stop(`Say why not, in a few words: "${m[1]}=no, because…"`); if (m[1].length > 60) stop(`"${m[1]}" is long for a tick. Say it in a few words.`);
  return { t: m[1], ok: m[2] === 'yes', ...(m[3] && { why: m[3] }) };
});
const me = process.env.T3CODE_THREAD_ID, dir = o.dir ? resolve(o.dir) : root(), mine = ['ready', 'making', 'start', 'open'].includes(cmd) ? codex() : null;

// ---- the page itself ----
const GOES = 6, nap = ms => new Promise(r => setTimeout(r, ms));
const hello = () => fetch(`http://127.0.0.1:${settings.port}/api/hello`, { signal: AbortSignal.timeout(2000) }).then(r => r.json()).catch(e => e.cause?.code === 'ECONNREFUSED' ? null : { other: true });
const browse = () => { if (process.env.STEER_BROWSE === '0') return; const [c, ...a] = { darwin: ['open'], win32: ['cmd', '/c', 'start', ''] }[process.platform] || ['xdg-open']; spawn(c, [...a, settings.address], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); };
const where = all => { all.dir = dir; if (mine) all.codex = mine; else delete all.codex; };
const here = () => { if (read().dir !== dir || mine) change(where); };   // where something asked for on the page goes, until a card says otherwise
async function up() {
  if (settings.managed) return; const h = await hello();
  if (h && h.home !== HOME) stop(`Something else is using port ${settings.port}. Put another in ${join(HOME, 'settings.mjs')}: export default { port: 7900 }`);
  if (h?.steer === VERSION) return; if (h) { await fetch(`http://127.0.0.1:${settings.port}/api/bye`, { method: 'POST', headers: { Origin: settings.address, 'X-Steer': '1' } }).catch(() => {}); await nap(500); }   // an older one is still running
  mkdirSync(HOME, { recursive: true }); const log = openSync(join(HOME, 'log.txt'), 'a');
  spawn(process.execPath, [join(ROOT, 'serve.mjs')], { detached: true, stdio: ['ignore', log, log], cwd: HOME }).unref();
  for (let i = 0; i < 50; i++) { await nap(100); if ((await hello())?.steer) { if (!h) browse(); return; } }
  stop(`The page didn't start. ${join(HOME, 'log.txt')} says why. If you're in a sandbox, ask to run this outside it: it needs to keep a small server going on this computer.`);
}

// The sidebar in T3 Code and the page call the same thing by the same name. Only an agent can rename a thread, and agents often read just the end of what's printed, so this goes last. A thread that's made several cards keeps its own
async function name(x) {
  if (!x?.thread || read().items.filter(y => y.thread === x.thread).length > 1) return; const t = await thread(x.thread); if (!t?.title || t.pinned || t.title === x.title) return;
  console.log(`Rename ${x.thread === me ? 'this thread' : `thread "${x.thread}"`} to "${x.title}" (t3_thread_update, action rename), so it's found in T3 Code by the name on the page.`);
}
// how the answer gets back to whoever's asking
const claude = process.env.CLAUDECODE && process.env.CLAUDE_CODE_ENTRYPOINT !== 'sdk-cli';
const next = x => t3 && x.thread || x.codex ? `The answer comes back to this ${x.codex ? 'conversation' : 'thread'} by itself, so finish here without waiting for it.`
  : claude ? `Now run \`${settings.command} wait ${x.id} --minutes 115\` in the background (run_in_background, with a timeout of 7200000), then finish your turn. It ends when they answer, and that wakes you. Without it they'd be answering nobody.`
  : `Now run \`${settings.command} wait ${x.id}\` and keep running it until there's an answer. Nothing else can wake you, so if you finish now they'll be answering nobody. If a command you leave in the background wakes you when it ends, run it there with \`--minutes 115\` and finish your turn instead.`;

const known = find(read(), id);
if (known && known.id !== id && cmd !== 'drop') { console.log(`"${id}" was joined to "${known.id}", so that's the one this is about.`); id = known.id; }

const DO = {
  list() {
    for (const s of ['ready', 'sent', 'making', 'later', 'done']) for (const x of read().items.filter(x => x.state === s)) {
      const w = x.said?.filter(y => !y.who).at(-1); console.log(`${s.padEnd(7)}${x.id.padEnd(22)}${(x.part || '').padEnd(12)}${x.title}${x.todo ? '   (waiting its turn)' : ''}${w ? `   they said: ${w.text}` : ''}`);
    }
  },
  async open() { here(); await up(); browse(); console.log(settings.address); },
  async try() {
    if (!known) bad(`There's no "${id}".`); await up(); const { browser } = await import('./lib/chrome.mjs'); if (!browser()) stop('There\'s no Chrome here to play it in, or this Node is older than 22. Open the page and look at it yourself.');
    const wrong = await (await import('./lib/camera.mjs')).tryIt(id); await name(find(read(), id)); process.exit(wrong);
  },
  async wait() {
    here(); await up(); if (id && !known) bad(`There's no "${id}".`); const said = await waitFor(id, dir, Math.min(120, +o.minutes || 9));
    console.log(said || 'No answer yet. Run this again to keep waiting.');
    process.exit(0);
  },
  join() {
    const a = known, b = find(read(), other); if (!a || !b) bad(`There's no "${a ? other : id}".`); if (a === b || a.id === b.id) stop('They\'re one card already.');
    if (a.ask || b.ask) stop('One of those is still being sorted into cards.'); if (a.state === 'sent' || b.state === 'sent') stop('One of those has just been answered. Try again in ten seconds.');
    if (b.state === 'making' && !b.todo && b.thread && b.thread !== a.thread && b.thread !== me) stop(`Another agent is making "${b.id}" now. Join them when it's back.`);
    const left = change(all => {
      const x = find(all, a.id), y = find(all, b.id), now = Date.now(), todo = y.todo;
      // what was shown and answered over there is history here. What's still waited for counts as just said
      const due = new Set(todo ? asks(y) : []), theirs = (y.said || []).map(s => s.who === 'shown' ? { ...s, who: 'note', text: `On "${y.title}" they were shown: ${s.text}` } : s.who ? s : due.has(s.text) ? { ...s, at: now } : { ...s, end: true });
      x.said = [...(x.said || []), ...theirs, { at: now, who: 'note', text: `"${y.title}" (${y.id}) was joined to this one, because it's about the same thing. It said: ${y.what || ''}` }].sort((p, q) => p.at - q.at);
      x.also = [...(x.also || []), y.id, ...(y.also || [])]; if (!x.part && y.part) x.part = y.part; all.items = all.items.filter(z => z !== y); if (!todo) return '';
      if (x.state === 'making' && !x.todo && x.thread === me) return todo;   // whoever's asking is making it, so they're told here
      if (x.state === 'making' && !x.todo) x.more = true; else if (!x.more) x.saying = [x.todo && x.saying, y.saying].filter(Boolean).join('\n\n');
      x.todo = x.todo ? `${x.todo}\n\n${todo}` : todo; x.raw = x.todo; x.state = 'making'; x.at = now; return '';
    });
    console.log(left ? `Joined. This was still waited for over there, so do it too:\n\n${left}` : `Joined. "${b.id}" is off the list and its history is in "${a.id}".${b.state === 'ready' ? ` It hadn't been answered, so put "${a.id}" up again saying both.` : ''}`);
  },
};
for (const c of ['ready', 'start', 'making', 'later', 'done', 'drop']) DO[c] = card;

async function card() {
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(id || '')) bad('Give it a short name first, like "file-drop".');
  for (const k of ['url', 'phone', 'real', 'before']) if (o[k] && o[k] !== 'none') { o[k] = asLink(o[k]); const no = settings.refuse(o[k]); if (no) bad(no); }
  if (cmd === 'start' && !o.brief) bad('Give the agent a --brief.');
  if (cmd === 'drop' && known && known.id !== id) stop(`"${id}" was joined to "${known.id}". Dropping it would take that off too.`);
  const working = ['ready', 'start', 'making'].includes(cmd), P = settings.parts(), part = o.part || known?.part || (known?.noPart ? 'none' : ''), asked = o.asked && ticks(o.asked);
  if (working && P) {
    if (!part) stop(`Which part is it? Two agents never change one part at once, so the page has to know. Add --part with one of these, or none: ${P.join(', ')}.`);
    if (o.part && part !== 'none' && !P.includes(part)) stop(`There's no part called "${part}". It's one of these, or none: ${P.join(', ')}.`);
  }
  if (working && !known && !o.separate) { const K = kin(read(), { id, part, dir }).slice(-8); if (K.length) stop(`There are cards on "${part}" already:\n${K.map(y => `  ${y.id.padEnd(22)}${y.title}   (${state[y.state]})`).join('\n')}\n\nIf yours is about the same thing as one of them, use its id instead of "${id}". If it isn't, run this again with --separate "why it isn't".`); }
  if (cmd === 'ready' && known?.todo) stop(`There's more been said about this, and it's waiting for an agent:\n\n${known.todo}\n\nIf it's yours, run "making ${id}", do it, then put it up.`);
  if (cmd === 'ready' && !asked) { const A = asks(known); if (A.length) stop(`Something was asked for, and they'll want to see what came of each part. Here's what was said:\n\n${A.join('\n\n').slice(0, 6000)}\n\nRun this again with --asked: each thing in a few words, with =yes, or =no and why. For example --asked "Words stay still=yes|Tab opens the box=no, it would hide the suggestion"`); }
  if (cmd === 'ready') for (const u of new Set([o.url || known?.url, o.phone || known?.phone].filter(u => u && u !== 'none'))) { const w = await wrong(u); if (w?.stop) stop(w.say); if (w) console.log(w.say + '\n'); }
  const now = Date.now(), show = o.show && steps(o.show), phone = o['show-phone'] && steps(o['show-phone']), was = ['making', 'ready'].includes(cmd) ? await settings.was?.({ dir }) : '';
  change(all => {
    let x = find(all, id); where(all);
    if (cmd === 'drop') { all.items = all.items.filter(y => y !== x); return; }
    if (!x) { if (!o.title || cmd === 'done') bad(cmd === 'done' ? `There's no "${id}".` : 'It needs a --title.'); all.items.push(x = { id, said: [] }); }
    if (cmd === 'ready' && !(o.what || x.what)) bad('Say what they\'ll notice, with --what.');
    const before = x.state, more = cmd === 'start' && before === 'making';   // somebody's on it, so it's passed on to them
    x.dir = o.dir ? dir : x.dir || dir;
    for (const k of ['title', 'what', 'url', 'phone', 'real', 'before', 'part', 'was']) if (o[k]) x[k] = o[k];
    if (o.separate) x.said.push({ at: now, who: 'note', text: `Not one of the other cards on this part: ${o.separate}` });
    for (const k of ['was', 'url', 'phone', 'real', 'before', 'part']) if (o[k] === 'none') delete x[k];
    if (o.pic) x.picOf = o.pic; if (o.url === 'none') { delete x.show; delete x.picOf; } if (o.phone === 'none') delete x.showPhone;
    if (o.part) { if (o.part === 'none') x.noPart = true; else delete x.noPart; }
    if (show) x.show = show; if (phone) x.showPhone = phone;
    if (cmd === 'start') { x.said.push({ at: now, text: o.brief }); if (more) x.more = x.more || !x.todo; else x.saying = ''; x.todo = more && x.todo ? `${x.todo}\n\n${o.brief}` : o.brief; x.raw = x.todo; delete x.rawShots; delete x.rawSpots; if (o.thread) x.thread = o.thread; }
    else { if (x.todo) handed(x); if (asked) x.points = asked; x.thread = o.thread || x.thread || me; for (const k of ['more', 'todo', 'quiet', 'asked', 'gave', 'codex']) delete x[k]; if (!x.thread) delete x.thread; }
    if (mine && !x.thread) x.codex = mine;
    if (cmd === 'making' && was && before !== 'making' && !x.goes?.length) x.was = was;
    if (cmd === 'ready') {
      const C = marked(list(o.choices || 'Happy=ok')); x.choices = C.map(m => m[1]); x.ends = ends(C);
      if (o.guess) { const G = marked(list(o.guess)); x.guess = G.map(m => m[1]); x.guessEnds = ends(G); } else if (before !== 'ready') { delete x.guess; delete x.guessEnds; }
      // every go is kept, so they can flick between them. Putting it up twice before they've answered is still the same go
      const G = before === 'ready' ? (x.goes || []).slice(0, -1) : x.goes || [], over = Math.max(0, G.length - GOES + 1); if (over) x.gone = (x.gone || 0) + over;
      x.goes = [...G.slice(over), { at: now, ...(was && { was }) }];
      x.again = before === 'ready' ? !!x.again : before === 'making' && x.said.some(s => s.who === 'shown'); delete x.pending; delete x.error; if (o.what || before !== 'ready') x.said.push({ at: now, who: 'shown', text: x.what });
    }
    if (o.note) x.said.push({ at: now, who: 'note', text: o.note });
    x.state = cmd === 'start' ? 'making' : cmd; x.at = now;
    if (before !== x.state) { all.items = all.items.filter(y => y !== x); all.items.push(x); }
  });
  await up(); const x = find(read(), id);
  if (cmd === 'making') return begin(x);
  if (cmd !== 'ready') return console.log(cmd === 'start' ? t3 ? 'An agent has it, or will as soon as nobody else is on that.' : `It's on the list. An agent running \`${settings.command} wait\` in that project picks it up, and that can be you.` : 'Done.');
  for (const l of settings.hints?.(x) || (x.url && !x.show ? ['There\'s no --show, so they have to find the change themselves. If there\'s something to see, run ready again with one.'] : [])) console.log(l + '\n');
  console.log(`It's on ${settings.address}.${x.url || x.phone ? ` Run \`${settings.command} try ${id}\` and look at the pictures it makes.` : ''}`); console.log(next(x)); await name(x);
}
// a picture of how it is now, for Before and after. Nobody's asked to wait for one that can't be taken
async function begin(x) {
  const say = beside(x).trim(); if (say) console.log(say + '\n'); const u = x.url || x.phone; if (!u || settings.before?.(x, u) || x.before || x.goes?.length || process.env.STEER_PICTURE) return console.log('It says you\'re on it.');
  const { browser } = await import('./lib/chrome.mjs'), { asItWas } = await import('./lib/camera.mjs'), w = await wrong(u);
  if (!browser() || w) return console.log(`It says you're on it, without a picture of how it was.${w ? ' ' + w.say : ''}`);
  try { const p = await asItWas(id); change(all => { const y = find(all, id); if (y) y.beforeAt = Date.now(); }); console.log(`It says you're on it, and this is how it was: ${p}`); } catch (e) { console.log(`It says you're on it. The picture of how it was didn't work: ${e.message}`); }
}

if (Object.hasOwn(DO, cmd || '')) await DO[cmd](); else { console.log(HELP); process.exit(cmd && !/help/.test(cmd) ? 1 : 0); }
