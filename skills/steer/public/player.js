/* Plays a change on the real thing. A pointer does the steps, then the part that changed is lit.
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
  addEventListener('message', e => {
    if (!ok(e.origin) || e.source !== parent || !e.data?.steer) return; home = e.origin; src = e.source;
    if (e.data.hello) return say({ here: true });
    if (e.data.stop) return stop();
    if (Array.isArray(e.data.play)) play(e.data.play.filter(s => Array.isArray(s) && Object.hasOwn(DO, s[0]) && typeof s[1] === 'string').slice(0, 30), !!e.data.hold);
  });
  for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(t, e => { if (e.isTrusted && hand) { stop(); say({ theirs: true }); } }, { capture: true, passive: true });
  /* something's showing, which can be well before the last of it has loaded */
  try { new PerformanceObserver(l => { if (l.getEntriesByName('first-contentful-paint').length) parent.postMessage({ steer: true, paint: true }, '*'); }).observe({ type: 'paint', buffered: true }); } catch {}
  /* ready once the page has loaded and stopped building itself */
  let last0 = performance.now(), told = false; const seeing = new MutationObserver(() => { last0 = performance.now(); }); seeing.observe(document.documentElement, { childList: true, subtree: true });
  const began = performance.now(), t = setInterval(() => { const now = performance.now(); if (told || document.readyState !== 'complete' || now - last0 < 350 && now - began < 6000) return; told = true; clearInterval(t); seeing.disconnect(); parent.postMessage({ steer: true, ready: true }, '*'); }, 100);
})();
