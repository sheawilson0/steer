// A page of its own for each test file, with a pretend T3 Code and a pretend camera, so the files can run side by side and nothing real is touched.
import test from 'node:test';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SKILL = join(dirname(dirname(fileURLToPath(import.meta.url))), 'skills/steer'), codex = process.env.PRETEND === 'codex', plain = codex || process.env.PRETEND === 'plain';
export const dir = mkdtempSync(join(tmpdir(), 'steer-test-')), repo = join(dir, 'project'), port = 20000 + process.pid % 3000 * 10, U = `http://127.0.0.1:${port}`;
const log = join(dir, 'told'), t3 = join(dir, 't3');
mkdirSync(repo); mkdirSync(join(dir, 'data')); execFileSync('git', ['init', '-q', repo]);

// A file named after a thread says how long it is and what it's doing. One called `fail` stops anything getting through
writeFileSync(t3, `#!/bin/sh
[ -f ${dir}/fail ] && { echo nope >&2; exit 1; }
case $2 in
 show) n=$(cat ${dir}/name-$3 2>/dev/null); set -- $(cat ${dir}/$3 2>/dev/null || echo 10 running); echo "{\\"thread\\":{\\"title\\":\\"$n\\",\\"itemCount\\":$1,\\"status\\":\\"$2\\",\\"providerInstanceId\\":\\"codex\\",\\"model\\":\\"the-one-picked\\"}}";;
 start) shift 2; echo "START $*" >> ${log}; cat >> ${log}; echo '{"threadId":"fresh-one"}';;
 send) echo "TO $3" >> ${log}; cat >> ${log}; echo >> ${log};;
esac
`); chmodSync(t3, 0o755);
// Codex, with an open conversation called `chat`. Each message put into it is written down
const cx = join(dir, 'codex'); writeFileSync(cx, `#!/bin/sh
[ "$2" = --help ] && exit 0
[ -f ${dir}/fail ] && { echo nope >&2; exit 1; }
echo "CODEX $3" >> ${log}; echo "$5" >> ${log}
`); chmodSync(cx, 0o755);
writeFileSync(join(dir, 'camera.mjs'), `import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
export default id => { appendFileSync('${dir}/shots', id + '\\n'); if (id === 'dark-thing') throw new Error('dark'); mkdirSync('${dir}/data/pics', { recursive: true }); writeFileSync('${dir}/data/pics/' + id + '.webp', 'picture of ' + id); };`);
// with parts, and a folder for each job, unless a file asks for it as it comes
if (!plain) writeFileSync(join(dir, 'data/settings.mjs'), `export default { parts: () => ['list', 'reading', 'icons'], t3: { worktree: true, start: x => x.ask ? [] : ['--worktree', 'main'] } };`);

export const env = { ...process.env, STEER_HOME: join(dir, 'data'), STEER_PORT: String(port), STEER_T3: plain ? 'none' : t3, STEER_UNDO: '400', STEER_PICTURE: process.env.PRETEND_CAMERA === 'no' ? '' : join(dir, 'camera.mjs'), STEER_LOOK: '150', STEER_QUIET: '300', STEER_BROWSE: '0', STEER_COLD: '700', T3CODE_THREAD_ID: plain ? '' : 'maker', CODEX_THREAD_ID: codex ? 'chat' : '', STEER_CODEX: cx, CLAUDECODE: '' };
const STEER = join(SKILL, 'steer.mjs'), how = { env, cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] };
export const run = (...a) => execFileSync(process.execPath, [STEER, ...a], how);
export const later = (...a) => new Promise(ok => execFile(process.execPath, [STEER, ...a], { env, cwd: repo, encoding: 'utf8' }, (e, out, err) => ok(out + err)));
// the ones that aren't about parts say there isn't one
export const cli = (...a) => run(...a, ...(!plain && ['ready', 'start', 'making'].includes(a[0]) && !a.includes('--part') ? ['--part', 'none'] : []));
export const tries = (...a) => { try { run(...a); return ''; } catch (e) { return String(e.stderr); } };
export const wait = ms => new Promise(r => setTimeout(r, ms));
/* A busy computer takes longer, so wait for the thing itself and not for a time */
export const soon = async f => { for (const end = Date.now() + 10000; Date.now() < end && !await f(); ) await new Promise(r => setTimeout(r, 60)); };
const ONCE = { Connection: 'close' };   // a command run in between can hold everything up for longer than a connection's kept open
export const post = (p, b, h = {}) => fetch(U + '/api/' + p, { method: 'POST', headers: { Origin: U, 'X-Steer': '1', ...ONCE, ...h }, body: JSON.stringify(b) });
export const items = async () => (await (await fetch(U + '/api/items', { headers: ONCE })).json()).items, one = async id => (await items()).find(x => x.id === id);
export const told = () => existsSync(log) ? readFileSync(log, 'utf8') : '';

let s;
test.before(async () => { s = spawn(process.execPath, [join(SKILL, 'serve.mjs')], { env, stdio: 'ignore' }); for (let i = 0; i < 50; i++) { try { await fetch(U); return; } catch { await wait(60); } } });
test.after(() => { s.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
