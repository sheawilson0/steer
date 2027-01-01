// Gets an answer to an agent. In T3 Code it goes straight to the thread that made the thing, or to a fresh one. In Codex it goes into the conversation that made it. Anywhere else an agent waits for it with `steer wait`.
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { HOME, settings } from './settings.mjs';
import { change, find, handed, kin, read } from './store.mjs';

const env = process.env, T = settings.t3, CMD = settings.command;
export const t3 = (() => {
  const own = env.STEER_T3 ?? T.path; if (own) return existsSync(own) ? own : '';
  return [env.T3CODE_CLI_PATH, join(homedir(), '.t3/bin/t3')].find(p => p && existsSync(p)) || '';
})();
const sh = (cmd, args, { input = '', cwd } = {}) => new Promise((ok, no) => {
  const p = execFile(cmd, args, { cwd, timeout: 60000, maxBuffer: 32e6 }, (e, out, err) => e ? no(new Error(String(err || e.message).trim().split('\n').pop().slice(0, 200))) : ok(out));
  p.stdin.on('error', () => {}); p.stdin.end(input);
});
export const thread = id => t3 ? sh(t3, ['thread', 'show', id, '--json']).then(s => JSON.parse(s).thread).catch(() => null) : Promise.resolve(null);
const working = t => !t.pendingRequestCount && (['queued', 'preparing', 'starting', 'running', 'waiting'].includes(t.status) || t.pendingBackgroundTasks?.length > 0);
export const root = (dir = process.cwd()) => { if (settings.dir) return settings.dir; try { return execFileSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return dir; } };
const t3Has = x => t3 && (x.thread || !x.codex && x.dir && !listening(x.dir));   // one made outside T3 Code belongs to whoever's waiting for it

// The Codex conversation this is running in, when an answer can be put into it from outside. One that only runs once (`codex exec`) is gone by then
export function codex() {
  const id = env.CODEX_THREAD_ID; if (!id || env.T3CODE_THREAD_ID || process.platform === 'win32') return null;
  const bin = env.STEER_CODEX || (env.PATH || '').split(delimiter).map(d => join(d, 'codex')).find(existsSync); if (!bin) return null;
  try {
    execFileSync(bin, ['queue', '--help'], { stdio: 'ignore', timeout: 5000 });
    if (!env.STEER_CODEX) for (let pid = process.ppid, i = 0; pid > 1 && i < 12; i++) { const [, up, what] = /^\s*(\d+)\s+(.*)/.exec(execFileSync('ps', ['-o', 'ppid=,args=', '-p', String(pid)], { encoding: 'utf8' })) || []; if (/(^|\/)codex(\.js)?\s(.*\s)?exec\s/.test(what + ' ')) return null; pid = +up || 0; }
  } catch { return null; }
  return { id, bin };
}

// ---- what agents are told. Any of these can be replaced in settings.words, which gets the same card and the same pieces ----
export const state = { ready: 'waiting to be looked at', sent: 'just answered', making: 'being made', later: 'parked', done: 'done' };
const last = x => (x.said || []).filter(s => !s.who).at(-1), cut = s => s.replace(/\s+/g, ' ').slice(0, 300);
export function beside(x) {
  const L = kin(read(), x).filter(y => y.state !== 'later').slice(-6); if (!L.length) return '';
  return `\n\nOther cards on this part lately. Leave what they changed as it is; where two disagree, the last thing that was asked for wins. If one is about the same thing as yours, join it to yours with \`${CMD} join ${x.id} <its id>\` and settle both in one go:\n${L.map(y => `- "${y.title}" (${y.id}, ${state[y.state]}): ${cut(y.what || '')}${last(y) ? ` They said: ${cut(last(y).text)}` : ''}`).join('\n')}`;
}
export const story = x => (x.said || []).slice(0, -1).map(s => `- ${{ shown: 'They were shown', note: 'Note from the agent before you' }[s.who] || 'They said'}: ${s.text.replace(/\s*\n\s*/g, ' ')}`).join('\n');
const back = x => `Then put it back with \`${CMD} ready ${x.id}\`, with --asked for what came of each thing they asked for, --show so the page plays the change for them, and --guess for what they're likely to say. Run \`${CMD} try ${x.id}\` and look at the pictures it makes. If there's nothing left to see, use done. They read the page, not this conversation.`;
const bits = (x, before = '') => ({ cmd: CMD, back: back(x), beside: beside(x), story: story(x), before });
export const words = {
  // to the agent that made it
  again: (x, { back, beside }) => `An answer from the page where your work is looked at, about "${x.title}" (${x.id}).\n\n${x.todo}\n\nDo it, then use it yourself the way they will. If part of it is about something else, give that a card of its own with start. ${back}${beside}`,
  // to one that's never seen it
  fresh: (x, { back, beside, story, before }) => `One job, in a short conversation of its own. The person looks at finished work on a page called Steer, never at this conversation.\n\n"${x.title}" (${x.id})\n${[x.url, x.phone].filter(Boolean).join('\n')}\n${story ? `\nSo far, oldest first:\n${story}\n` : ''}\nNow:\n${x.todo}${beside}\n\n1. Read what the project says about how it works, then only the code you need.${before ? ` If something's still unclear, the thread before you was ${before}.` : ''}\n2. If it's something on screen, run \`${CMD} making ${x.id} --url <link>\` before you change anything, so there's a picture of how it was.\n3. Do this one thing and nothing beside it. They may be dictating, so read for what they mean.\n4. Use it yourself the way they will. ${back} Add --note with anything the next agent needs.\n\nRun \`${CMD}\` alone for how the page works. If you need something from them, ask there: the question in --what, the answers in --choices.`,
  // to the one that splits up something new
  sort: x => `The person asked for this on Steer, the page where they look at finished work:\n\n${x.todo}\n\nYou only sort it. Change no code.\n\n1. They may be dictating, so read for what they mean. See what's already there with \`${CMD} list\`.\n2. Split it into subjects, one card for each, so they can say yes to one and not the next. If there's a card about that subject already, use its id, even if it's done.\n3. Start each one: \`${CMD} start <id> --title "…" --brief "…"\`, with --dir when it's for a project other than ${x.dir || 'this one'}${dirs(x)}. The brief is their own words about it, plus the full path of any picture that goes with it. Each gets an agent of its own.\n4. A question gets its answer on the page: \`${CMD} ready <id> --title "…" --what "the answer, in a sentence or two"\`. Look it up properly first.\n5. When every part is a card, run \`${CMD} drop ${x.id}\` and finish.`,
  // to one that's stopped
  nudge: (x, { back }) => `"${x.title}" (${x.id}) still says it's being made, but you've stopped. If it's finished: ${x.ask ? `\`${CMD} drop ${x.id}\`` : back.replace(/^Then p/, 'P')}\nIf it isn't, carry on. If you need something from them, ask there with ready: the question in --what, the answers in --choices.`,
  ...settings.words,
};
function dirs(x) { const L = [...new Set(read().items.map(y => y.dir).filter(d => d && d !== x.dir))]; return L.length ? ` (the others are ${L.join(', ')})` : ''; }

// ---- T3 Code ----
async function give(x) {
  const t = x.ask || !x.thread ? null : await thread(x.thread); let to = x.thread;
  if (t && !t.archived && (x.more || t.itemCount < T.long)) await sh(t3, ['thread', 'send', x.thread, '-', '--json'], { input: words.again(x, bits(x)) });
  else {
    if (!x.dir) throw new Error('nobody knows which project it\'s for');
    const more = T.start(x, t), model = t?.model && !more.includes('--model') ? ['--provider', t.providerInstanceId, '--model', t.model] : [];
    to = JSON.parse(await sh(t3, ['thread', 'start', x.dir, '-', '--title', (x.ask ? 'Sorting: ' : '') + x.title.slice(0, 100), ...model, ...more, '--json'], { input: x.ask ? words.sort(x, bits(x)) : words.fresh(x, bits(x, t ? x.thread : '')) })).threadId;
    if (!to) throw new Error('T3 gave no thread');
  }
  const was = x.ask ? '' : await settings.was?.(x);
  change(all => { const y = find(all, x.id); if (!y) return; y.thread = to; if (was && !y.more && !y.goes?.length) y.was = was; taken(y); });
}
function taken(y) { if (!y.more) handed(y); for (const k of ['more', 'todo', 'asked', 'quiet', 'error']) delete y[k]; y.at = Date.now(); }
const failed = (id, why) => change(all => {
  const y = find(all, id); if (!y) return; y.state = 'ready'; y.error = why;
  if (y.todo) { y.draft = y.raw || ''; if (y.rawShots?.length) y.shots = y.rawShots; if (y.rawSpots?.length) y.spots = y.rawSpots; y.said.pop(); delete y.saying; delete y.more; }
  if (!y.choices || y.ask) y.choices = []; delete y.todo; y.at = Date.now();
});

// Hands out what's waiting. Two agents never change the same thing at once, so the second waits for the first
const same = (x, y) => T.worktree ? !!y.part && y.part === x.part && y.dir === x.dir : y.dir === x.dir && y.thread !== x.thread;
let busy = false;
export async function handOut() {
  if (busy) return; busy = true;
  try {
    for (const x of read().items.filter(x => x.state === 'making' && x.todo && x.codex && !t3Has(x))) {
      const say = `${x.ask ? alone(x) : words.again(x, bits(x))}\n\nStart with \`${CMD} making ${x.id}\`, so the page knows you have it.`;
      try { await sh(x.codex.bin, ['queue', '--thread', x.codex.id, '--message', say]); change(all => { const y = find(all, x.id); if (y) { taken(y); y.gave = y.at; } }); }
      catch (e) { console.error(new Date().toISOString(), x.id, e.message); failed(x.id, 'That didn’t reach Codex. Your words are still here.'); }
    }
    if (!t3) return;
    const seen = new Set();
    for (;;) {
      const M = read().items.filter(x => x.state === 'making'), on = M.filter(x => !x.todo && x.thread && !x.ask);
      const x = M.find(x => x.todo && t3Has(x) && !seen.has(x.id) && (x.ask || x.more || !on.some(y => same(x, y)) && (new Set(on.map(y => y.thread)).size < T.atOnce || on.some(y => y.thread === x.thread))));
      if (!x) return; seen.add(x.id);
      try { await give(x); } catch (e) { console.error(new Date().toISOString(), x.id, e.message); failed(x.id, 'That didn’t reach an agent. Your words are still here.'); }
    }
  } finally { busy = false; }
}
// An agent that stopped without putting its card back is asked once, then they're told, so nothing sits there "being made" for ever
let looking = false; const HOUR = 3600000;
export async function lookIn() {
  if (looking) return; looking = true;
  try {
    for (const x of read().items.filter(x => x.state === 'making' && !x.todo && !x.thread && Date.now() - x.at > HOUR)) failed(x.id, 'Nothing’s been heard from the agent for an hour. Say “carry on”, or what you’d change.');
    if (!t3) return;
    for (const x of read().items.filter(x => x.state === 'making' && !x.todo && x.thread)) {
      const t = await thread(x.thread); if (!t) continue;
      const set = o => change(all => { const y = find(all, x.id); if (y?.state === 'making' && !y.todo && y.thread === x.thread) Object.assign(y, o); });
      if (working(t)) { if (x.quiet) set({ quiet: 0 }); continue; }
      if (!x.quiet) { set({ quiet: Date.now() }); continue; }
      if (Date.now() - x.quiet < T.quiet) continue;
      if (x.asked || t.archived || t.status === 'interrupted') { failed(x.id, 'The agent stopped before this was finished. Say “carry on”, or what you’d change.'); continue; }
      set({ asked: true, quiet: 0 });
      await sh(t3, ['thread', 'send', x.thread, '-', '--json'], { input: words.nudge(x, bits(x)) }).catch(e => console.error(new Date().toISOString(), x.id, e.message));
    }
  } finally { looking = false; }
}

// given to one agent to sort and then do, when there's no T3 Code to give each job an agent of its own
const alone = (x, more = 'Each one then comes to you here, one at a time.') => words.sort(x, bits(x)).replace('Each gets an agent of its own.', more);

// ---- anywhere else: an agent that waits ----
const EARS = join(HOME, 'waiting');
export const listening = dir => existsSync(EARS) && readdirSync(EARS).some(f => { try { const e = JSON.parse(readFileSync(join(EARS, f), 'utf8')); return Date.now() - e.at < 8000 && (!dir || e.dir === dir); } catch { return false; } });
// whether anybody will pick this up
export const reaches = x => !!t3Has(x) || !!x.codex || listening(x.dir);
export async function waitFor(id, dir, minutes) {
  const me = join(EARS, process.pid + '.json'), end = Date.now() + minutes * 60000; mkdirSync(EARS, { recursive: true });
  const stop = () => rmSync(me, { force: true }); process.on('exit', stop); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(0));
  const mine = x => id ? x.id === id || x.ask && x.dir === dir : x.dir === dir || !x.dir;
  for (let n = 0; Date.now() < end; n++) {
    if (n % 3 === 0) writeFileSync(me, JSON.stringify({ at: Date.now(), dir }));
    const all = read(), x = all.items.find(x => x.state === 'making' && x.todo && mine(x));
    if (x) { const say = x.ask ? alone(x, 'Then do them yourself, one at a time: `wait` hands you the next.') : words.again(x, bits(x)); change(all => { const y = find(all, x.id); if (y) taken(y); }); return say; }
    const one = id && find(all, id); if (id && (!one || ['done', 'later'].includes(one.state))) return one?.state === 'later' ? `They've parked "${id}" for later. There's nothing to do on it now.` : `They're happy with "${id}". There's nothing left to do on it.`;
    await new Promise(r => setTimeout(r, 1000));
  }
  return '';
}
