// What they pointed at on the real thing, beside what they said. Each one is numbered, as it was for them, and says how to find it.
export const POINTS = 5;
const text = (s, n) => typeof s === 'string' ? s.replace(/[\s`]+/g, ' ').trim().slice(0, n) : '', num = n => Number.isFinite(n) ? n : 0;
// an app says what was pressed, so only what's expected is kept, and none of it can run on into the next line
export function spotsOf(L) {
  return (Array.isArray(L) ? L : []).slice(0, POINTS).filter(s => s && typeof s.q === 'string').map(s => ({
    q: text(s.q, 300), name: text(s.name, 60) || 'This bit', ...(s.said === true && { said: true }), kind: text(s.kind, 12), size: [0, 1].map(i => Math.round(num(s.size?.[i]))), page: text(s.page, 300), wide: Math.round(num(s.wide)),
    ...(Array.isArray(s.spot) && { spot: [0, 1].map(i => Math.min(1, Math.max(0, num(s.spot[i])))) }), ...(num(s.time) > 0 && { time: num(s.time) }), ...(text(s.from, 120) && { from: text(s.from, 120) }), ...(s.old === true && { old: true }),
  }));
}
const pc = n => Math.round(n * 100) + '%', call = s => s.said ? `“${s.name}”` : s.name.toLowerCase();
const line = (s, i) => `${i + 1}. ${s.said ? `${s.kind ? `The ${s.kind} ` : ''}“${s.name}”` : s.name}: \`${s.q}\`${s.spot ? `, ${pc(s.spot[0])} across and ${pc(s.spot[1])} down it` : ''}${s.time ? `, ${s.time}s in` : ''}, ${s.size[0]} × ${s.size[1]} on ${s.page || '/'} in a window ${s.wide} wide${s.from ? `, made by ${s.from}` : ''}${s.old ? '. That’s on the one before, beside how it is now' : ''}`;
export const withSpots = (say, L) => L?.length ? `${say}${say ? '\n\n' : ''}They pointed at ${L.length > 1 ? 'these. A number in what they wrote means that one' : 'this, so that’s what it’s about'}:\n${L.map(line).join('\n')}` : say;
// the same in a few words, for what was said and when
export const at = (say, L) => L?.length ? `At ${L.map((s, i) => (L.length > 1 ? `${i + 1} ` : '') + call(s)).join(', ')}${say ? `: ${say}` : ''}` : say;
