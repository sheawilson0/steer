/* Plays a change on the real thing. A pointer does the steps, then the part that changed is lit. It's also how they point at something: they press it, and the page is told how to find it.
   Steer adds this to whatever it shows. Only Steer's own page may ask it to play, it does nothing outside that page, and the first thing anybody does themselves stops it. The steps are listed in steer.mjs. */
(() => {
  if (window === top || window.steerPlayer) return; window.steerPlayer = true;
  const from = (document.currentScript?.dataset.from || '').split(' '), ok = o => from.includes(o);
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches || innerWidth < 600, EASE = 'cubic-bezier(.3,.7,.1,1)';
  let run = 0, home = null, src = null, hand, lamp, at = [innerWidth * .62, innerHeight * .7];
  const say = m => src?.postMessage({ steer: true, ...m }, home), nap = ms => new Promise(r => setTimeout(r, ms));
  const seen = e => { if (!e?.isConnected) return false; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && (e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true); };
  const words = e => ((e.getAttribute('aria-label') || e.placeholder || '') + ' ' + (e.innerText || e.textContent || '')).replace(/\s+/g, ' ').trim().toLowerCase();
  function find(q) {
    const m = /^["“](.+)["”]$/.exec(q); let L;
    if (m) { const w = m[1].toLowerCase(); L = [...document.querySelectorAll('button,a,[role=button],[role=option],[role=menuitem],label,summary,input,textarea,h1,h2,h3,p,span,b,small')].filter(e => words(e).includes(w)).sort((a, b) => words(a).length - words(b).length); }
    else try { L = [...document.querySelectorAll(q)]; } catch { L = []; }
    return L.find(seen) || (L[0]?.isConnected ? (L[0].scrollIntoView?.({ block: 'center' }), seen(L[0]) ? L[0] : null) : null);
  }
  async function wait(q, me, ms = 4000) { const end = Date.now() + ms; for (;;) { const e = find(q); if (e || me !== run) return e; if (Date.now() > end) return null; await nap(80); } }
  function put() {
    if (hand?.isConnected) return; document.head.insertAdjacentHTML('beforeend', '<style>.steer-hand,.steer-lamp{position:fixed;left:0;top:0;pointer-events:none;z-index:2147483647}.steer-hand svg{display:block;filter:drop-shadow(0 2px 5px #0006)}.steer-hand.tap{width:44px;height:44px;margin:-22px;border-radius:50%;background:#7a8090a0;border:2px solid #fffc;box-shadow:0 2px 8px #0005}.steer-lamp{border-radius:14px;box-shadow:0 0 0 200vmax rgba(12,14,20,.46);opacity:0;transition:opacity .35s}.steer-lamp.on{opacity:1}</style>');
    hand = document.createElement('div'); hand.className = 'steer-hand' + (touch ? ' tap' : ''); if (!touch) hand.innerHTML = '<svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2.500v20.200c0 1 1.200 1.500 1.900.8l4.800-4.700 3.300 7.500c.3.700 1 1 1.700.7l2.600-1.100c.7-.3 1-1.100.7-1.700l-3.300-7.400h6.600c1 0 1.500-1.200.8-1.900L5 1.700C4.200 1 3 1.500 3 2.500z" fill="#111318" stroke="#fff" stroke-width="1.700" stroke-linejoin="round"/></svg>';
    hand.style.transform = `translate(${at[0]}px,${at[1]}px)`; hand.style.opacity = 0; document.documentElement.append(hand);
  }
  const mid = e => { const r = e.getBoundingClientRect(); return [Math.min(innerWidth - 8, Math.max(8, r.left + Math.min(r.width / 2, r.width > 420 ? 160 : 1e4))), Math.min(innerHeight - 8, Math.max(8, r.top + r.height / 2))]; };
  async function go([x, y]) {
    put(); const far = Math.hypot(x - at[0], y - at[1]), ms = still ? 1 : Math.min(800, 260 + far * .7), was = at; at = [x, y];
    hand.animate([{ opacity: 1 }], { duration: 160, fill: 'forwards' }); const a = hand.animate([{ transform: `translate(${was[0]}px,${was[1]}px)` }, { transform: `translate(${x}px,${y}px)` }], { duration: ms, easing: EASE, fill: 'forwards' }); await Promise.race([a.finished.catch(() => {}), nap(ms + 200)]);
  }
  const at0 = (type, e, [x, y], more) => e.dispatchEvent(new (type.startsWith('pointer') ? PointerEvent : MouseEvent)(type, { bubbles: !/enter|leave/.test(type), cancelable: true, composed: true, view: window, clientX: x, clientY: y, button: 0, pointerId: 1, isPrimary: true, pointerType: touch ? 'touch' : 'mouse', ...more }));
  function over(e, p) { for (const t of ['pointerover', 'pointerenter', 'mouseover', 'mouseenter', 'pointermove', 'mousemove']) at0(t, e, p); }
  /* two side by side share one cursor, so the one without it remembers where it was */
  let last = null; const writes = e => e && e.isConnected && (/^(INPUT|TEXTAREA)$/.test(e.tagName) || e.isContentEditable), field = () => { const e = document.activeElement; return writes(e) ? e : writes(last) && seen(last) ? last : null; };
  addEventListener('focusin', e => { last = e.target; }, true); const focus0 = HTMLElement.prototype.focus; HTMLElement.prototype.focus = function (o) { last = this; return focus0.call(this, o); };
  const KEYS = { Space: ' ', Esc: 'Escape', Return: 'Enter' };
  const DO = {
    async press(q, me) {
      const e = await wait(q, me); if (!e) return false; const p = mid(e); await go(p); if (me !== run) return true; over(e, p); await nap(still ? 0 : 130);
      if (!still) hand.firstChild?.animate?.([{ scale: 1 }, { scale: .82 }, { scale: 1 }], 220); const to = document.elementFromPoint(...p), hit = to && (e.contains(to) || to.contains(e)) ? (e.contains(to) ? to : e) : e;
      at0('pointerdown', hit, p, { buttons: 1 }); at0('mousedown', hit, p, { buttons: 1, detail: 1 }); (hit.closest('button,a,input,textarea,select,[tabindex],[contenteditable]') || document.body).focus?.({ preventScroll: true }); await nap(60); at0('pointerup', hit, p); at0('mouseup', hit, p); hit.click ? hit.click() : at0('click', hit, p); await nap(420); return true;
    },
    async point(q, me) { const e = await wait(q, me); if (!e) return false; const p = mid(e); await go(p); over(e, p); await nap(700); return true; },
    async type(s, me) {
      const e = field(); if (!e) return false; if (document.activeElement !== e) focus0.call(e, { preventScroll: true });
      for (const c of s) { if (me !== run) return true; e.dispatchEvent(new KeyboardEvent('keydown', { key: c, bubbles: true, cancelable: true })); if (e.isContentEditable) document.execCommand('insertText', false, c); else { e.setRangeText(c, e.selectionStart, e.selectionEnd, 'end'); e.dispatchEvent(new InputEvent('input', { data: c, inputType: 'insertText', bubbles: true })); } await nap(still ? 0 : 38); }
      await nap(450); return true;
    },
    async key(k) {
      const P = k.split('+'), key = KEYS[P.at(-1)] || P.at(-1), o = { key, code: key.length === 1 ? 'Key' + key.toUpperCase() : key, bubbles: true, cancelable: true, composed: true, metaKey: P.includes('Meta'), shiftKey: P.includes('Shift'), altKey: P.includes('Alt'), ctrlKey: P.includes('Ctrl') };
      const e = field() || document.activeElement || document.body; e.dispatchEvent(new KeyboardEvent('keydown', o)); await nap(60); e.isConnected && e.dispatchEvent(new KeyboardEvent('keyup', o)); await nap(600); return true;
    },
    async wait(ms) { await nap(Math.min(5000, +ms || 500)); return true; },
    async swipe(q, me) {
      const m = /^(.*)\s+(left|right)$/.exec(q), e = m && await wait(m[1], me); if (!e) return false; const p = mid(e); await go(p); const d = m[2] === 'left' ? 1 : -1;
      if (touch) { const t = (type, x) => { const T = new Touch({ identifier: 1, target: e, clientX: x, clientY: p[1] }); e.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [T], changedTouches: [T], targetTouches: type === 'touchend' ? [] : [T] })); at0({ touchstart: 'pointerdown', touchmove: 'pointermove', touchend: 'pointerup' }[type], e, [x, p[1]]); }; t('touchstart', p[0]); for (let i = 1; i < 16; i++) { t('touchmove', p[0] - d * i * 14); await nap(14); } t('touchend', p[0] - d * 210); }
      else for (let i = 0; i < 24; i++) { e.dispatchEvent(new WheelEvent('wheel', { deltaX: d * 26 * Math.sin((i + 1) / 25 * Math.PI), deltaY: 0, clientX: p[0], clientY: p[1], bubbles: true, cancelable: true })); await nap(16); }
      await nap(900); return true;
    },
    async drop(q, me) {
      const e = await wait(q, me); if (!e) return false; const p = mid(e); put(); at = [innerWidth * .55, innerHeight - 20]; const dt = new DataTransfer(); dt.items.add(new File(['%PDF-1.4 made up'], 'March menu.pdf', { type: 'application/pdf' }));
      const d = t => (document.elementFromPoint(...p) || e).dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, composed: true, dataTransfer: dt, clientX: p[0], clientY: p[1] })); const paper = document.createElement('i'); paper.style.cssText = 'position:absolute;left:18px;top:20px;width:38px;height:48px;border-radius:7px;background:#fff;box-shadow:0 3px 12px #0005,inset 0 0 0 1px #0002'; hand.append(paper);
      const moving = go(p); d('dragenter'); for (let i = 0; i < 28 && me === run; i++) { d('dragover'); await nap(70); } await moving; if (me === run) d('drop'); else d('dragleave'); paper.remove(); await nap(900); return true;
    },
    async look(q, me, last) {
      const e = await wait(q, me); if (!e) return false; if (me !== run) return true;
      /* in a phone's small frame its top can be behind the app's own bar */
      const b = e.getBoundingClientRect(), top = document.elementFromPoint(Math.min(innerWidth - 8, b.left + 24), Math.max(1, b.top + 10)); if (touch && top && !e.contains(top) && !top.contains(e) && !e.parentElement?.contains(top)) { e.scrollIntoView({ block: 'center' }); await nap(350); if (me !== run) return true; }
      const r = e.getBoundingClientRect(), g = 8, s = { x: Math.max(4, r.left - g), y: Math.max(4, r.top - g) }; s.w = Math.min(innerWidth - 4, r.right + g) - s.x; s.h = Math.min(innerHeight - 4, r.bottom + g) - s.y;
      say({ spot: s, last }); if (hold) return true; put(); hand.animate([{ opacity: 0 }], { duration: 250, fill: 'forwards' });
      lamp?.remove(); lamp = document.createElement('div'); lamp.className = 'steer-lamp'; lamp.style.cssText = `width:${s.w}px;height:${s.h}px;transform:translate(${s.x}px,${s.y}px);border-radius:${Math.min(22, g + (parseFloat(getComputedStyle(e).borderTopLeftRadius) || 8))}px`; document.documentElement.append(lamp); lamp.offsetWidth; lamp.classList.add('on');
      for (let i = 0; i < 24 && me === run; i++) await nap(100); lamp?.classList.remove('on'); await nap(300); return true;
    },
  };
  let hold = false;
  function stop() { run++; lamp?.remove(); lamp = null; hand?.remove(); hand = null; }
  async function play(steps, held) {
    stop(); const me = run; hold = held; const lost = [];
    for (let i = 0; i < steps.length && me === run; i++) { const [v, a] = steps[i]; let good = false; try { good = await DO[v]?.(a, me, i === steps.length - 1); } catch (e) { console.error(e); } if (!good && me === run) { lost.push(`${v} ${a}`); if (v === 'press') break; } }
    if (me !== run) return; if (!hold) stop(); else hand?.animate([{ opacity: 0 }], { duration: 250, fill: 'forwards' }); say({ done: true, lost });
  }

  /* Pointing. What's under the pointer gets a ring, a press picks it, and the app never hears about either. The page keeps the list and says which ones to keep an outline on. What each is called shows when it's pointed at */
  const BLUE = '#2f78ee', SMALL = 'button,a,input,textarea,select,label,summary,[role=button],[role=option],[role=menuitem],[role=tab],[role=switch]', MEDIA = /^(img|video|canvas|picture|svg)$/;
  let picking = false, ring = null, aim = null, down = null, deaf = 0, marks = [], beat = 0;
  const tidy = (t, n) => { t = (t || '').replace(/[\s`]+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : t; };
  function look0() { if (document.getElementById('steer-point')) return; const c = document.createElement('style'); c.id = 'steer-point'; c.textContent = `html.steer-pick,html.steer-pick *{cursor:crosshair!important}.steer-ring{all:initial;position:fixed;inset:auto;left:0;top:0;margin:0;pointer-events:none;z-index:2147483647;overflow:visible;background:${BLUE}1a;box-shadow:0 0 0 2px ${BLUE},0 0 0 3px #fffc}.steer-ring.near{transition:transform .14s cubic-bezier(.2,.8,0,1),width .14s cubic-bezier(.2,.8,0,1),height .14s cubic-bezier(.2,.8,0,1)}.steer-ring.set{background:none}.steer-ring.dot{box-shadow:none}.steer-ring.dot:before{content:'';position:absolute;left:-8px;top:-8px;width:16px;height:16px;border-radius:50%;background:${BLUE};box-shadow:0 0 0 2px #fff,0 2px 6px #0004}.steer-ring b{all:initial;position:absolute;left:50%;bottom:calc(100% + 9px);translate:-50%;max-width:280px;padding:0 12px;border-radius:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#fff;color:#15171c;font:600 15px/34px system-ui,sans-serif;box-shadow:0 0 0 1px #1b203014,0 8px 24px #1b203040;opacity:0;transition:opacity .15s}.steer-ring.dot b{bottom:16px}.steer-ring.low b{bottom:auto;top:calc(100% + 9px)}.steer-ring.over b{opacity:1;transition-delay:.25s}@media(prefers-color-scheme:dark){.steer-ring b{background:#33363f;color:#f4f4f6;box-shadow:0 0 0 1px #ffffff24,0 8px 24px #0009}}`; document.head.append(c); }
  /* in the top layer, so it's above an open dialog too */
  function draw(c) { const e = document.createElement('div'); e.className = 'steer-ring ' + c; e.setAttribute('aria-hidden', 'true'); document.documentElement.append(e); try { e.popover = 'manual'; e.showPopover(); } catch {} return e; }
  function around(o, e, spot) {
    const r = e.getBoundingClientRect(); if (spot) { Object.assign(o.style, { width: '0px', height: '0px', transform: `translate(${r.left + r.width * spot[0]}px,${r.top + r.height * spot[1]}px)` }); return; }
    const g = 3, x = Math.max(3, r.left - g), y = Math.max(3, r.top - g), w = Math.min(innerWidth - 3, r.right + g) - x, h = Math.min(innerHeight - 3, r.bottom + g) - y;
    Object.assign(o.style, { width: Math.max(0, w) + 'px', height: Math.max(0, h) + 'px', transform: `translate(${x}px,${y}px)`, borderRadius: Math.min(30, g + (parseFloat(getComputedStyle(e).borderTopLeftRadius) || 5)) + 'px', visibility: w > 0 && h > 0 ? 'visible' : 'hidden' });
  }
  /* the smallest thing that means something: the button rather than the words in it, but never a whole row because it happens to be a link */
  function under(x, y) {
    let e = document.elementFromPoint(x, y); while (e?.shadowRoot) { const i = e.shadowRoot.elementFromPoint(x, y); if (!i || i === e) break; e = i; } if (!e) return null;
    e = e.closest('svg') || e; const b = e.closest(SMALL); if (b && b !== e && b.getBoundingClientRect().height <= 72 && words(b).length <= 40) return b;
    while (e.parentElement && e.parentElement !== document.body && /^(span|b|i|em|strong|small|tspan)$/.test(e.localName) && words(e) && words(e) === words(e.parentElement)) e = e.parentElement; return e;
  }
  function way(e) {
    if (e === document.body || e === document.documentElement) return 'body'; const one = s => { try { return document.querySelectorAll(s).length === 1; } catch { return false; } }; let s = '';
    for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
      const t = x.localName, k = ['data-testid', 'data-id', 'name'].find(k => x.getAttribute(k)), c = [...x.classList].filter(c => /^[a-z][a-z-]{1,30}$/i.test(c) && !/^(on|in|open|active|hover|selected|focus|current)$/.test(c)).slice(0, 2);
      let p = x.id && /^[a-z][\w-]*$/i.test(x.id) && !/\d{3}/.test(x.id) ? '#' + x.id : k ? `${t}[${k}=${JSON.stringify(x.getAttribute(k))}]` : t + c.map(c => '.' + c).join('');
      if (!p.startsWith('#') && x.parentElement) { const like = [...x.parentElement.children].filter(y => { try { return y.matches(p); } catch { return false; } }); if (like.length > 1) p += `:nth-child(${[...x.parentElement.children].indexOf(x) + 1})`; }
      s = s ? p + ' > ' + s : p; if (one(s)) return s;
    } return s;
  }
  /* what an agent can search the code for, when the project was built in a way that says */
  function made(e) { for (let x = e, i = 0; x && i < 6; x = x.parentElement, i++) { const k = Object.keys(x).find(k => k.startsWith('__reactFiber$')); for (let f = k && x[k], n = 0; f && n < 20; f = f.return, n++) { const c = f.type?.displayName || f.type?.name; if (c?.length > 2 && /^[A-Z]/.test(c)) return c; } const v = x.__vueParentComponent?.type; if (v?.__file || v?.__name) return v.__file || v.__name; } return ''; }
  const KINDS = { a: 'link', img: 'picture', svg: 'icon', video: 'film', canvas: 'picture', input: 'box', textarea: 'box', select: 'menu' };
  function about(e, x, y) {
    const r = e.getBoundingClientRect(), t = e.localName, media = MEDIA.test(t) && r.width > 90 && r.height > 90, kind = e.closest('button,[role=button]') === e ? 'button' : /^h[1-6]$/.test(t) ? 'heading' : t === 'svg' && media ? 'picture' : KINDS[t] || '', T = tidy(e.getAttribute('aria-label') || e.getAttribute('alt') || e.placeholder || e.innerText || e.getAttribute('title'), 48);
    if (t === 'video') e.pause();
    return { q: way(e).slice(0, 300), name: T || (kind ? kind[0].toUpperCase() + kind.slice(1) : 'This bit'), ...(T && { said: true }), kind, size: [Math.round(r.width), Math.round(r.height)], ...(media && { spot: [(x - r.left) / r.width, (y - r.top) / r.height].map(n => Math.round(n * 1000) / 1000) }), ...(t === 'video' && { time: Math.round(e.currentTime * 10) / 10 }), from: made(e), page: (location.pathname + location.search + location.hash).slice(0, 300), wide: innerWidth };
  }
  function pick(on) { if (on) { stop(); look0(); } picking = on; aim = null; document.documentElement.classList.toggle('steer-pick', on); ring?.remove(); ring = null; }
  function follow() { beat = 0; for (const m of marks) { if (!m.e?.isConnected) try { m.e = document.querySelector(m.q); } catch {} m.o.style.display = m.e ? 'block' : 'none'; if (m.e) around(m.o, m.e, m.spot); } if (marks.length) beat = requestAnimationFrame(follow); }
  function mark(L) { for (const m of marks) m.o.remove(); if (L.length) look0(); marks = L.map(m => { const o = draw('set' + (m.spot ? ' dot' : '')), b = document.createElement('b'); b.textContent = m.name || ''; if (m.name) o.append(b); return { ...m, o, b }; }); if (marks.length && !beat) follow(); }
  /* the name sits above it, or below when there's no room, and never runs off the side */
  addEventListener('pointermove', e => {
    if (!marks.length || e.pointerType === 'touch') return; for (const m of marks) { const r = m.o.getBoundingClientRect(), g = m.spot ? 14 : 5, on = !picking && m.o.style.display !== 'none' && e.clientX >= r.left - g && e.clientX <= r.right + g && e.clientY >= r.top - g && e.clientY <= r.bottom + g; if (on === m.o.classList.contains('over')) continue;
      m.o.classList.toggle('over', on); if (!on) continue; m.o.classList.toggle('low', r.top < 52); m.b.style.translate = '-50%'; const b = m.b.getBoundingClientRect(); m.b.style.translate = `calc(-50% + ${Math.max(0, 8 - b.left) - Math.max(0, b.right - innerWidth + 8)}px)`; }
  }, { capture: true, passive: true });
  document.addEventListener('mouseleave', () => { for (const m of marks) m.o.classList.remove('over'); });
  function hover(e) { const t = under(e.clientX, e.clientY); if (!t) return; if (!ring) ring = draw(''); if (t !== aim) { ring.classList.toggle('near', !!aim); aim = t; } around(ring, t); }
  const gone = () => { ring?.remove(); ring = null; aim = null; };
  for (const t of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'touchstart', 'touchend', 'mouseover', 'mouseenter', 'pointerover', 'pointerenter', 'dragstart']) addEventListener(t, e => {
    if (!picking && Date.now() > deaf) return; e.stopImmediatePropagation(); if (!t.startsWith('touch')) e.preventDefault(); if (!picking) return;
    if (t === 'pointermove' && e.pointerType !== 'touch') hover(e); if (t === 'pointerdown') { down = [e.clientX, e.clientY]; hover(e); }
    if (t === 'pointerup' && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 12) { const x = under(e.clientX, e.clientY); down = null; if (!x) return; const m = about(x, e.clientX, e.clientY); deaf = Date.now() + 350; pick(false); say({ point: m }); }
  }, { capture: true, passive: false });
  document.addEventListener('mouseleave', () => picking && gone()); addEventListener('pointercancel', gone); addEventListener('scroll', () => picking && gone(), true);
  addEventListener('keydown', e => { if (!picking || e.key !== 'Escape') return; e.stopImmediatePropagation(); e.preventDefault(); pick(false); say({ unpoint: true }); }, true);

  addEventListener('message', e => {
    if (!ok(e.origin) || e.source !== parent || !e.data?.steer) return; home = e.origin; src = e.source;
    if (e.data.hello) return say({ here: true });
    if (e.data.stop) return stop();
    if (typeof e.data.pick === 'boolean') return pick(e.data.pick);
    if (Array.isArray(e.data.marks)) return mark(e.data.marks.filter(m => typeof m?.q === 'string').slice(0, 9));
    if (Array.isArray(e.data.play)) play(e.data.play.filter(s => Array.isArray(s) && Object.hasOwn(DO, s[0]) && typeof s[1] === 'string').slice(0, 30), !!e.data.hold);
  });
  for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(t, e => { if (e.isTrusted && hand) { stop(); say({ theirs: true }); } }, { capture: true, passive: true });
  /* something's showing, which can be well before the last of it has loaded */
  try { new PerformanceObserver(l => { if (l.getEntriesByName('first-contentful-paint').length) parent.postMessage({ steer: true, paint: true }, '*'); }).observe({ type: 'paint', buffered: true }); } catch {}
  /* ready once the page has loaded and stopped building itself. Words changing isn't building, and nor is a part that keeps changing, or a page with a clock on it would never be ready */
  let last0 = performance.now(), told = false; const ticks = new WeakMap(), seeing = new MutationObserver(L => { const now = performance.now(); for (const m of L) { if (![...m.addedNodes, ...m.removedNodes].some(n => n.nodeType === 1)) continue; const k = ticks.get(m.target) || { n: 0, at: -1e4 }; if (now - k.at > 150) { k.n++; k.at = now; } ticks.set(m.target, k); if (k.n < 5) last0 = now; } }); seeing.observe(document.documentElement, { childList: true, subtree: true });
  const began = performance.now(), t = setInterval(() => { const now = performance.now(); if (told || document.readyState !== 'complete' || now - last0 < 350 && now - began < 6000) return; told = true; clearInterval(t); seeing.disconnect(); parent.postMessage({ steer: true, ready: true }, '*'); }, 100);
})();
