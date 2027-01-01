// Everything that can differ from one person to the next. None of it is needed: a settings.mjs in ~/.steer can change any of these.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const env = process.env;
export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const HOME = env.STEER_HOME || join(homedir(), '.steer');
// what's in it, not a number somebody has to remember to change, so a page that's still running an older one is swapped for this
export const VERSION = readdirSync(join(ROOT, 'lib')).sort().reduce((h, f) => h.update(readFileSync(join(ROOT, 'lib', f))), createHash('sha1')).digest('hex').slice(0, 10);
const file = env.STEER_SETTINGS || join(HOME, 'settings.mjs');
const theirs = existsSync(file) ? (await import(pathToFileURL(file).href)).default : {};
const port = +(env.STEER_PORT || theirs.port || 7833);

export const settings = {
  name: 'Steer',
  address: `http://localhost:${port}`,
  origins: [],                        // other addresses the page is opened at
  managed: false,                     // true when something else keeps the page running
  command: `node "${join(ROOT, 'steer.mjs')}"`,
  undo: +(env.STEER_UNDO || 6000),    // how long an answer can be taken back
  frames: 'http: https:',             // what the page may show
  refuse: () => '',                   // (link) => why it can't go up, or nothing
  live: null,                         // (link) => { url, plays } for an app that loads the player itself
  before: null,                       // (card, link) => the app as it was, for Before and after
  real: 'Open the real one',          // the button for --real
  dir: '',                            // the one project every card is for. Left out, it's the one the agent is in
  setup: '',                          // a script to run in the app before a picture's taken, say to skip its welcome
  parts: () => null,                  // the parts of a project, when every card has to say which it's on
  words: {},                          // what agents are told: again, fresh, sort (see work.mjs)
  help: '',                           // added to what the command prints
  began() {},                         // runs once with the page's server
  ...theirs,
  port,
  t3: {
    path: '',
    long: 500,                        // items in a thread. Over this, the next job starts a fresh one
    atOnce: 4,                        // agents working at the same time
    quiet: +(env.STEER_QUIET || 150000), // how long an agent can be stopped, with its card not back, before it's asked about it
    start: () => [],                  // (card, thread before) => more for `t3 thread start`
    worktree: false,                  // true when `start` gives each job a folder of its own, so only the part is kept to one agent
    ...theirs.t3,
  },
};
