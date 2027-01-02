/* Steer with nobody behind it, for trying out. It's the real page and the real player, on three made-up apps. This stands in for the server: it has three cards, remembers what's said until the page is refreshed, and one thing it can really do. Anything else comes back as what an agent would have been told. */
(() => {
  const real = window.fetch, here = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, ''), app = (q, at = 'app') => ({ url: here + at + '/' + (q ? '?' + q : ''), plays: true }), now = Date.now();
  const words = import(here + 'spots.mjs'), nights = [['press', '"16 June"'], ['press', '"20 June"'], ['look', '#book']], play = [['wait', '400'], ['press', '#bar'], ['wait', '1500'], ['look', '#in']];
  const card = (id, o) => ({ id, state: 'ready', choices: ['Happy'], ends: { Happy: 'done' }, again: false, at: now, pic: 1, url: 'app', phone: 'app', ...o, ...(o.show && { showPhone: o.show }), ...(o.live && { livePhone: o.live }) });
  const S = { n: 1, set: { name: 'Steer', real: 'Open the real one', agent: true }, items: [
    card('nights', { title: 'Pick your nights on a calendar', what: 'It was two boxes to fill in. Now you press the day you arrive and the day you leave, or drag from one to the other, and the price keeps up.', show: nights, live: { ...app(), before: app('was=dates') }, guess: ['Make the button the colour of the sea'] }),
    card('player', { title: 'The little player opens into the big one', what: 'Press the bar and it opens out from where it is, and the cover fills the page with its colour. It used to jump to a plain page.', show: play, live: { ...app('', 'music'), before: app('was', 'music') }, guess: ['Lovely, a bit slower'] }),
    card('timer', { title: 'Which timer is nicest to set?', what: 'All three work, so drag them. I’d pick the ring, because you can see how much of the hour it takes.', choices: ['The ring', 'The block', 'The ruler'], ends: {}, live: app('', 'timer') }),
  ] };
  const find = id => S.items.find(x => x.id === id), held = new Map(), nap = ms => new Promise(r => setTimeout(r, ms)), change = (x, o) => { Object.assign(x, o); for (const k in o) if (o[k] === undefined) delete x[k]; S.n++; };
  const told = async p => { const { withSpots } = await words; return withSpots([p.choice && `They pressed "${p.choice}".`, p.text && `They wrote:\n${p.text}`].filter(Boolean).join('\n\n'), p.spots).replace(/`/g, ''); };
  async function work(x, p) {
    const end = p.text || p.spots.length || p.shots.length ? '' : x.ends[p.choice], { at } = await words; delete x.to; if (end) return change(x, { state: end, at: Date.now() });
    change(x, { state: 'making', at: Date.now() }); await nap(3200); const say = at([p.choice, p.text].filter(Boolean).join('. '), p.spots), back = { state: 'ready', at: Date.now(), again: true, guess: undefined, choices: ['Happy'], ends: { Happy: 'done' }, words: say };
    if (x.id === 'nights' && x.pic === 1 && /\bsea\b|blue|colou?r/i.test(p.text)) return change(x, { ...back, pic: 2, what: 'The button’s taken its colour from the water beside it. Nothing else has moved.', points: [{ t: 'The colour of the sea', ok: true }], show: [['point', '#go'], ['look', '#go']], showPhone: [['point', '#go'], ['look', '#go']], ...Object.fromEntries(['live', 'livePhone'].map(k => [k, { ...app('sea'), before: app('was=dates'), goes: [{ ...app(), name: 'First go' }] }])) });
    if (x.id === 'timer' && p.choice && !p.text && !p.spots.length) return change(x, { state: 'done', at: Date.now() });
    change(x, { ...back, url: undefined, phone: undefined, live: undefined, livePhone: undefined, show: undefined, showPhone: undefined, title: 'What your agent would get', what: `Nobody’s behind this demo, so nothing’s changed. Yours would be told this, and the card would come back with it done:\n\n${await told(p)}` });
  }
  const out = (o, code = 200) => new Response(JSON.stringify(o), { status: code, headers: { 'Content-Type': 'application/json' } });
  const DO = {
    items: () => S,
    answer(b) { const x = find(b.id); if (x?.state !== 'ready') return null; const p = { choice: b.choice || '', text: b.text || '', shots: b.shots || [], spots: b.spots || [] }; change(x, { state: 'sent', pending: { ...p, at: Date.now() }, to: p.text || p.spots.length || p.shots.length ? 'making' : x.ends[p.choice] || 'making' }); held.set(b.id, setTimeout(() => { held.delete(b.id); delete x.pending; work(x, p); }, 3800)); return S; },
    undo(b) { const x = find(b.id); if (!held.has(b.id)) return null; clearTimeout(held.get(b.id)); held.delete(b.id); const p = x.pending; change(x, { state: 'ready', pending: undefined, to: undefined, draft: p.text, ...(p.spots.length && { spots: p.spots }) }); return S; },
    back(b) { change(find(b.id), { state: 'ready', at: Date.now(), choices: ['Happy'], ends: { Happy: 'done' } }); return S; },
    ask(b) { const t = b.text || 'A picture', x = { id: 'ask' + Date.now(), ask: true, title: t.length > 60 ? t.slice(0, 58) + '…' : t, what: '', choices: ['Happy'], ends: { Happy: 'done' }, state: 'making', at: Date.now() }; S.items.push(x); S.n++; setTimeout(() => change(x, { ask: undefined, state: 'ready', at: Date.now(), what: 'Nobody’s behind this demo, so nothing’s been made. Yours would split this up if it’s more than one thing, do each part, and put it here to look at when it’s ready.' }), 3200); return S; },
    shot: () => ({ name: Math.random().toString(16).slice(2, 18) + '.png' }),
  };
  window.fetch = async (u, o) => { const m = /^\/api\/(\w+)/.exec(String(u)); if (!m) return real(u, o); const r = DO[m[1]]?.(typeof o?.body === 'string' ? JSON.parse(o.body) : {}); return r ? out(r) : out({}, 409); };
  if (!location.hash && innerWidth > 760) history.replaceState(null, '', '#nights');
  addEventListener('DOMContentLoaded', () => { const small = matchMedia('(max-width:760px)'), p = document.createElement('p'), put = () => document.getElementById(small.matches ? 'side' : 'app').append(p); p.id = 'demo'; p.innerHTML = 'A demo, with made-up apps.<a href="https://github.com/sheawilson0/steer" target="_blank" rel="noopener">Get Steer</a>'; put(); small.addEventListener('change', put); });
})();
