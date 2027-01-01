// Every card lives in items.json. The page's server and the command both change it, so each change takes a short lock.
import { mkdirSync, readFileSync, renameSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HOME, settings } from './settings.mjs';

const FILE = join(HOME, 'items.json'), LOCK = join(HOME, '.lock'), DAYS = 3 * 86400000;
const nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

export function read() {
  let all; try { all = JSON.parse(readFileSync(FILE, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return { n: 0, items: [] }; throw e; }
  if (settings.dir) for (const x of all.items) x.dir ||= settings.dir;
  return all;
}
export function change(fn) {
  mkdirSync(HOME, { recursive: true });
  for (let i = 0; ; i++) {
    try { mkdirSync(LOCK); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      try { if (Date.now() - statSync(LOCK).mtimeMs > 5000) { rmdirSync(LOCK); continue; } } catch {}
      if (i > 700) throw new Error('The list is busy. Try again.');
      nap(10);
    }
  }
  const open = () => { try { rmdirSync(LOCK); } catch {} }; process.once('exit', open);   // a command that stops half way, over a mistake in it, mustn't leave it shut
  try {
    const all = read(), out = fn(all);
    all.n++;
    writeFileSync(FILE + '.new', JSON.stringify(all, null, 1));
    renameSync(FILE + '.new', FILE);
    return out;
  } finally { open(); process.off('exit', open); }
}

// by its name, or by the name of one that was joined to it
export const find = (all, id) => all.items.find(x => x.id === id) || all.items.find(x => x.also?.includes(id));

// what's been asked for since the card was last shown. Happy and the like aren't asking
export function asks(x) {
  const said = (x?.said || []).filter(s => s.who !== 'note');
  return said.slice(said.findLastIndex(s => s.who === 'shown') + 1).filter(s => !s.end).map(s => s.text);
}

// the ticks are for the last thing asked, so they go once an agent has the next
export function handed(x) {
  delete x.points;
  if (x.saying !== undefined) x.words = x.saying;
  if (!x.words) delete x.words;
  delete x.saying;
}

// others on the same part of the same project, lately or still open. Two cards on one subject get two different answers
export const kin = (all, x) => x.part ? all.items.filter(y => y.id !== x.id && !y.ask && y.part === x.part && y.dir === x.dir && (y.state !== 'done' || Date.now() - y.at < DAYS)) : [];
