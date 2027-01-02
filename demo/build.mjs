// Makes the demo in demo/site, a folder of plain files that works anywhere: Steer's own page and player, with demo.js in place of the server. `--serve 7900` shows it too, and `--publish` puts it at https://sheawilson0.github.io/steer/.
import { execFileSync } from 'node:child_process';
import { cpSync, createReadStream, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), SKILL = join(HERE, '../skills/steer'), SITE = join(HERE, 'site');
export function build() {
  rmSync(SITE, { recursive: true, force: true }); mkdirSync(SITE, { recursive: true });
  for (const f of ['dm.woff2', 'icon.svg', 'player.js']) cpSync(join(SKILL, 'public', f), join(SITE, f)); cpSync(join(SKILL, 'lib/spots.mjs'), join(SITE, 'spots.mjs'));
  for (const f of ['app', 'music', 'timer', 'pic', 'demo.js']) cpSync(join(HERE, f), join(SITE, f), { recursive: true });
  const swap = (s, a, b) => { if (!s.includes(a)) throw new Error(`The page no longer has ${a}`); return s.replaceAll(a, b); };
  let s = readFileSync(join(SKILL, 'public/index.html'), 'utf8'); for (const [a, b] of [['/dm.woff2', 'dm.woff2'], ['/icon.svg', 'icon.svg'], ['`/pic/${x.id}', '`pic/${x.pic > 1 ? \'again-\' : \'\'}${x.id}'], ['<script>\nconst $', '<script src="demo.js"></script>\n<script>\nconst $'], ['</style></head>', '#demo{display:flex;justify-content:space-between;gap:10px;grid-area:5/1;padding:0 24px 14px;font-size:13.5px;color:var(--mid)}#demo a{color:var(--ink);font-weight:600;text-decoration:none}#demo a:hover{text-decoration:underline}</style><meta name="description" content="Your agents do the work. You look at it on one page, point at what you mean, and say what you think."></head>']]) s = swap(s, a, b);
  writeFileSync(join(SITE, 'index.html'), s); return SITE;
}
build();
/* the public one is a branch with only the built files on it */
if (process.argv[2] === '--publish') { writeFileSync(join(SITE, '.nojekyll'), ''); const git = (...a) => execFileSync('git', a, { cwd: SITE, encoding: 'utf8', env: { ...process.env, GIT_INDEX_FILE: join(SITE, '../.index') } }).trim(); try { git('--work-tree=' + SITE, 'add', '-Af', '.'); git('push', '-f', 'origin', git('commit-tree', git('write-tree'), '-m', 'The demo') + ':refs/heads/gh-pages'); } finally { rmSync(join(HERE, '.index'), { force: true }); } }
const port = process.argv[2] === '--serve' && +process.argv[3], TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
if (port) createServer((q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = join(SITE, p.endsWith('/') ? p + 'index.html' : p); if (!f.startsWith(SITE) || !existsSync(f) || statSync(f).isDirectory()) return r.writeHead(404).end(); r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); createReadStream(f).pipe(r); }).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
