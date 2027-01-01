// Pictures pasted in beside an answer. Each is kept as it lands, and the agent is given its path to open.
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HOME } from './settings.mjs';
import { read } from './store.mjs';

const DIR = join(HOME, 'shots'), NAME = /^[a-f0-9]{16}\.(png|jpg|webp|gif)$/, MONTH = 30 * 86400000;
export const TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' }, BIGGEST = 20e6, MOST = 10;

// what it is by its first bytes, not by what it says it is
function kind(b) {
  const hex = b.subarray(0, 8).toString('hex'), text = b.subarray(0, 12).toString('latin1');
  return hex === '89504e470d0a1a0a' ? 'png' : hex.startsWith('ffd8ff') ? 'jpg' : text.startsWith('GIF8') ? 'gif' : text.startsWith('RIFF') && text.endsWith('WEBP') ? 'webp' : '';
}
export const shot = n => typeof n === 'string' && NAME.test(n) && existsSync(join(DIR, n)) ? join(DIR, n) : '';
export const bytes = n => readFileSync(shot(n));
export function keep(b) {
  const k = kind(b); if (!k) return '';
  const n = `${randomBytes(8).toString('hex')}.${k}`;
  mkdirSync(DIR, { recursive: true }); writeFileSync(join(DIR, n), b, { mode: 0o600 });
  return n;
}
export function withShots(text, L) {
  if (!L?.length) return text;
  const many = L.length > 1;
  return `${text}${text ? '\n\n' : ''}Attached: ${many ? `${L.length} pictures. Open each one` : 'a picture. Open it'} and look before you do anything:\n${L.map(n => join(DIR, n)).join('\n')}`;
}
// one that no card mentions goes after a month, which leaves time for words that haven't been sent yet
export function tidyShots() {
  if (!existsSync(DIR)) return;
  const all = JSON.stringify(read());
  for (const n of readdirSync(DIR)) if (!all.includes(n) && Date.now() - statSync(join(DIR, n)).mtimeMs > MONTH) rmSync(join(DIR, n));
}
