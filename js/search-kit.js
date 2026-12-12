/* ══════════════════════════════════════════════════════════════════════
   search-kit.js — MSSFind: what every search box shares (loaded by nav.js on every page)

   1. Forgiving matching (the Library, Settings, lists, Help…): accents, case and punctuation ignored, words in any
      order, and a small typo forgiven — one wrong letter in a 4–6 letter word, two from 7 letters ("intersteller",
      "godfahter"). Short words and numbers must be exact, so "a" or "2019" never match noise.
        MSSFind.score(query, text) → 0 (no match) … 1000 (the same). 650+ is a plain match (the words are there);
                                     below that it only matched by forgiving a typo — callers put those after.
        MSSFind.matches(query, text) → true / false
        MSSFind.rank(items, query, textOf) → the matching items, plain matches first, the order kept within each
        MSSFind.norm(text) · MSSFind.dist(a, b, max)

   2. A TMDB search that finds nothing (nav.js _tmdbSearch) tries once more with the words cut short and keeps only
      titles close to what was typed — MSSFind.retry(q, fetch) → { q: the title it found, results } or null.
      The results carry .didYouMean, so a page can say "Showing results for …".

   3. Recent searches, on this device and per account: any <input data-recents="key"> gets the list (the
      .hero-recent dropdown, css/style.css — the one Discover has had) when it's focused and empty: tap one to search
      again, × removes one, Clear all. ↓ from the box moves into the list, Esc closes it. A search counts once you
      settle on it — Enter, opening a result, or leaving the box — so half-typed words stay out.
      data-recents="titles" shares Discover's own list (mss_recent_search:…), so the title searches are one list.
        MSSFind.recents.get(key) · add(key, q) · remove(key, q) · clear(key)
   Requires config.js (icon, escHTML) at use, not at load.
══════════════════════════════════════════════════════════════════════ */
const MSSFind = (() => {
  /* ── Matching ── */
  const norm = t => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  // how many letters may be wrong in a word this long
  const allow = n => n < 4 ? 0 : n < 7 ? 1 : 2;
  // edit distance (a swap of two letters counts once), giving up past max
  function dist(a, b, max = 2) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p2 = null, p = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const c = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c[j] = v; if (v < low) low = v;
      }
      if (low > max) return max + 1;
      p2 = p; p = c;
    }
    return p[b.length];
  }
  // one typed word against the words of the text: 3 the same · 2.5 the start of one · 2 inside one · ≤1.5 a typo away
  function wordFit(w, words, flat) {
    let best = 0;
    const num = /^\d+$/.test(w), t = num ? 0 : allow(w.length);
    for (const h of words) {
      if (h === w) return 3;
      if (h.startsWith(w)) { best = Math.max(best, 2.5); continue; }
      if (!num && w.length >= 3 && h.includes(w)) { best = Math.max(best, 2); continue; }
      if (!t || best >= 1.5) continue;
      const d = dist(w, h, t);
      if (d <= t) { best = Math.max(best, 1.5 - d * .3); continue; }
      // still typing: "interstel" against the start of "interstellar"
      if (h.length > w.length) { const d2 = dist(w, h.slice(0, w.length), t); if (d2 <= t) best = Math.max(best, 1.2 - d2 * .3); }
    }
    if (!best && !num && w.length >= 3 && flat.includes(w)) best = 2;   // "spiderman" in "spider man"
    return best;
  }
  function score(query, text) {
    const q = norm(query);
    if (!q) return 1;
    const h = norm(text);
    if (!h) return 0;
    if (h === q) return 1000;
    if (h.startsWith(q)) return 900;
    if ((' ' + h).includes(' ' + q)) return 800;
    if (h.includes(q)) return 700;
    const flat = h.replace(/ /g, '');
    if (q.length >= 3 && flat.includes(q.replace(/ /g, ''))) return 690;
    const qw = q.split(' '), hw = h.split(' ');
    let sum = 0, exact = true;
    for (const w of qw) {
      const f = wordFit(w, hw, flat);
      if (!f) return 0;
      if (f < 2) exact = false;
      sum += f;
    }
    // every word is there (any order) → a plain match; otherwise it needed a typo forgiven
    return (exact ? 650 : 100) + Math.round(sum / qw.length * 10);
  }
  const matches = (query, text) => score(query, text) > 0;
  function rank(items, query, textOf) {
    if (!norm(query)) return items.slice();
    const scored = [];
    items.forEach((it, i) => { const s = score(query, textOf(it)); if (s) scored.push({ it, i, plain: s >= 650 }); });
    return scored.sort((a, b) => (b.plain - a.plain) || (a.i - b.i)).map(x => x.it);
  }

  /* ── TMDB: one more try when nothing came back ── */
  async function retry(q, fetch) {
    const words = norm(q).split(' ').filter(Boolean);
    if (!words.some(w => w.length >= 5)) return null;
    const cut = words.map(w => w.length >= 5 ? w.slice(0, Math.max(3, Math.ceil(w.length * .6))) : w).join(' ');
    const long = words.reduce((a, w) => w.length > a.length ? w : a, '');
    const tries = [...new Set([cut, words.length > 1 ? long.slice(0, Math.max(3, Math.ceil(long.length * .6))) : null].filter(Boolean))];
    for (const t of tries) {
      let res = [];
      try { res = await fetch(t); } catch {}
      const close = (res || []).map(r => {
        const name = r.title || r.name || '', orig = r.original_title || r.original_name || '';
        return { r, s: Math.max(score(q, name), score(q, orig)), name };
      }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
      if (close.length) return { q: close[0].name, results: close.map(x => x.r) };
    }
    return null;
  }

  /* ── Recent searches ── */
  const MAX = 8;
  const uid = () => window._navUser?.id || 'guest';
  const keyOf = k => k === 'titles' ? `mss_recent_search:${uid()}` : `msf_recent:${k}:${uid()}`;
  const read = k => { try { const a = JSON.parse(localStorage.getItem(keyOf(k)) || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : []; } catch { return []; } };
  const write = (k, a) => { try { localStorage.setItem(keyOf(k), JSON.stringify(a)); } catch {} };
  const recents = {
    get: k => read(k).slice(0, MAX),
    add(k, q) {
      q = String(q || '').trim().replace(/\s+/g, ' ');
      if (q.length < 2 || q.length > 80) return;
      const low = q.toLowerCase();
      write(k, [q, ...read(k).filter(x => x.toLowerCase() !== low)].slice(0, k === 'titles' ? 10 : MAX));
    },
    remove: (k, q) => write(k, read(k).filter(x => x !== q)),
    clear: k => write(k, []),
  };

  // One dropdown at a time, for whichever box is focused
  let box = null, cur = null, n = 0;
  const isClear = el => !!el?.closest?.('.sf-search-clear, .shs-clear, [data-search-clear], .lib-search-clear, [aria-label^="Clear"]');
  function el() {
    if (box) return box;
    box = document.createElement('div');
    box.className = 'hero-recent msf-recents';
    box.id = 'msfRecents';
    box.hidden = true;
    box.addEventListener('mousedown', e => e.preventDefault());           // a click keeps the box focused
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !cur) return;
      const k = cur.dataset.recents, input = cur;
      if (b.dataset.all != null) { recents.clear(k); hide(); input.focus(); announce('Recent searches cleared'); return; }
      if (b.dataset.x != null) { recents.remove(k, b.dataset.x); draw(input); input.focus(); announce(`Removed ${b.dataset.x}`); return; }
      pick(input, b.dataset.q);
    });
    box.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); const i = cur; hide(); i?.focus(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); move(e.target.closest('li')?.querySelector('.hero-recent-pick'), e.key === 'ArrowDown' ? 1 : -1); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && e.target.matches('.hero-recent-pick')) {
        e.preventDefault();
        const q = e.target.dataset.q, picks = [...box.querySelectorAll('.hero-recent-pick')], i = picks.indexOf(e.target);
        recents.remove(cur.dataset.recents, q); announce(`Removed ${q}`);
        draw(cur);
        const left = [...box.querySelectorAll('.hero-recent-pick')];
        (left[Math.min(i, left.length - 1)] || cur).focus();
      }
    });
    box.addEventListener('focusout', e => { if (e.relatedTarget !== cur && !box.contains(e.relatedTarget)) { remember(cur, e.relatedTarget); hide(); } });
    return box;
  }
  const live = () => document.getElementById('msfRecentsLive') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'msfRecentsLive', className: 'sr-only', ariaLive: 'polite' }));
  const announce = t => { const l = live(); l.setAttribute('aria-live', 'polite'); l.textContent = ''; setTimeout(() => { l.textContent = t; }, 30); };
  function move(from, dir) {
    const picks = [...box.querySelectorAll('.hero-recent-pick')], i = picks.indexOf(from) + dir;
    (i < 0 ? cur : picks[Math.min(i, picks.length - 1)])?.focus();
  }
  function pick(input, q) {
    hide();
    recents.add(input.dataset.recents, q);
    input.value = q;
    input.focus();
    input.dispatchEvent(new Event('input', { bubbles: true }));
    // boxes that search on Enter (the Friends search, the Library's TMDB add…) get one
    if (input.dataset.recentsEnter != null) input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    if (matchMedia('(pointer:coarse)').matches) input.blur();       // the phone keyboard goes, so the results show
  }
  function draw(input) {
    const list = recents.get(input.dataset.recents);
    const b = el();
    if (!list.length) { hide(); return; }
    const id = 'msfRecentsH' + (++n);
    const esc = typeof escHTML === 'function' ? escHTML : s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
    const ic = (name, s) => typeof icon === 'function' ? icon(name, s) : '';
    b.innerHTML = `<div class="hero-recent-h"><span id="${id}">Recent searches</span><button type="button" class="hero-recent-clear" data-all>Clear all</button></div>
      <ul aria-labelledby="${id}">${list.map(q => `<li><button type="button" class="hero-recent-pick" data-q="${esc(q)}" aria-keyshortcuts="Delete">${ic('clock', 14)}<span translate="no">${esc(q)}</span></button>
        <button type="button" class="hero-recent-x" data-x="${esc(q)}" aria-label="Remove ${esc(q)} from recent searches">${ic('x', 14)}</button></li>`).join('')}</ul>`;
    // inside a dialog it has to live in the dialog (the top layer); otherwise on the page, fixed under the box
    const host = input.closest('dialog') || document.body;
    if (b.parentElement !== host) host.appendChild(b);
    b.hidden = false;
    place(input);
    // the page may still be sliding in: stay under the box while the list is open
    const turn = n, follow = () => { if (b.hidden || cur !== input || turn !== n) return; place(input); requestAnimationFrame(follow); };
    requestAnimationFrame(follow);
    // screen readers hear that the list is there (a plain textbox can't say it's expanded)
    const hint = document.getElementById('msfRecentsHint') || document.body.appendChild(Object.assign(document.createElement('span'), { id: 'msfRecentsHint', className: 'sr-only', hidden: true }));
    hint.textContent = `${list.length} recent ${list.length === 1 ? 'search' : 'searches'}: press Down arrow to choose one.`;
    const ids = (input.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);
    if (!ids.includes('msfRecentsHint')) input.setAttribute('aria-describedby', [...ids, 'msfRecentsHint'].join(' '));
  }
  // the box as you see it: the header's and some others draw the border on a wrapper, with the icon beside the bare input
  function frame(input) {
    const known = input.closest('.shs-wrap, .sf-search, .set-search, .lyr-search, .nsh-search, .shs-page-field, .chat-search-wrap');
    if (known) return known;
    for (let p = input, i = 0; p && i < 3; p = p.parentElement, i++) if (parseFloat(getComputedStyle(p).borderTopWidth)) return p;
    return input;
  }
  // under the box, fixed; fits what's visible: above the phone's bottom bar and keyboard, scrolling inside if it must
  function place(input) {
    const anchor = frame(input);
    const r = anchor.getBoundingClientRect(), w = Math.min(Math.max(r.width, Math.min(280, innerWidth - 16)), innerWidth - 16);
    const vv = window.visualViewport, bar = document.querySelector('.bnav');
    const limit = Math.min(vv ? vv.offsetTop + vv.height : innerHeight, bar?.getClientRects().length ? bar.getBoundingClientRect().top : Infinity);
    // in front of the header and side panels for a box in one of them; a box on the page scrolls away under the header
    box.style.zIndex = input.closest('#mainNav, .lyr, #nsh, [role="dialog"]') ? 2060 : '';
    Object.assign(box.style, { position: 'fixed', left: Math.max(8, Math.min(r.left, innerWidth - 8 - w)) + 'px', top: r.bottom + 4 + 'px', width: w + 'px',
      maxHeight: Math.max(160, limit - r.bottom - 14) + 'px' });
  }
  function hide() {
    if (box) box.hidden = true;
    if (cur) {
      const ids = (cur.getAttribute('aria-describedby') || '').split(' ').filter(i => i && i !== 'msfRecentsHint');
      if (ids.length) cur.setAttribute('aria-describedby', ids.join(' ')); else cur.removeAttribute('aria-describedby');
    }
  }
  const sync = input => { if (!input.value && document.activeElement === input) draw(input); else if (box && !box.hidden) hide(); };
  // a search you settled on: Enter, leaving the box (not for its × or the list), or opening a result
  function remember(input, to) {
    if (!input || !input.dataset.recents || isClear(to) || box?.contains(to)) return;
    recents.add(input.dataset.recents, input.value);
  }

  function attach(input) {
    if (input._msfRecents) return;
    input._msfRecents = true;
    input.addEventListener('input', () => sync(input));
    input.addEventListener('click', () => sync(input));
    input.addEventListener('search', () => sync(input));      // the field's own ×
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' && box && !box.hidden && !input.value) { e.preventDefault(); e.stopImmediatePropagation(); box.querySelector('.hero-recent-pick')?.focus(); }
      else if (e.key === 'Escape' && box && !box.hidden) { e.stopImmediatePropagation(); hide(); }
      else if (e.key === 'Enter' && e.isTrusted) remember(input);
    }, true);
    input.addEventListener('blur', e => {
      if (box?.contains(e.relatedTarget)) return;
      remember(input, e.relatedTarget);
      hide();
    });
  }
  document.addEventListener('focusin', e => {
    const input = e.target;
    if (!(input instanceof HTMLInputElement) || input.dataset.recents == null) return;
    attach(input);
    cur = input;
    sync(input);
  });
  // opening a result: a click outside the box (not its ×) while it holds a search
  document.addEventListener('pointerdown', e => {
    const a = document.activeElement;
    if (a instanceof HTMLInputElement && a.dataset.recents != null && a.value && e.target !== a && !isClear(e.target) && !box?.contains(e.target)
      && e.target.closest?.('a, button, [role="option"], [onclick]')) remember(a, e.target);
  }, true);
  window.addEventListener('pagehide', () => { const a = document.activeElement; if (a instanceof HTMLInputElement && a.dataset.recents != null) remember(a); });
  const redraw = () => { if (box && !box.hidden && cur) place(cur); };
  window.addEventListener('resize', redraw, { passive: true });
  window.addEventListener('scroll', redraw, { passive: true, capture: true });
  window.visualViewport?.addEventListener('resize', redraw);

  return { norm, dist, score, matches, rank, retry, recents, attach };
})();
