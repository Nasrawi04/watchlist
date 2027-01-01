/* ═══════════════════════════════════════════════════════════════
   focus-view.js — MSSFocus: Focus view, the third way to see titles beside Grid and List (owner, 3 Dec 2026)

   One big poster at a time. The page hands over its titles (already sorted and filtered) and how to open one;
   everything else is here, the same on every page with the view switch: the Library and category pages, both profile
   Library tabs (library-view.js), a list (list-view.html), the Discover lists, Browse Results and the Ratings curve's page.

     Pointer   hover (or keyboard focus) → a glass panel on the poster: title, year, TMDB, MSF, a short overview · click → its panel
     Touch     first tap → the preview (bigger, with the same info); tap the poster again → its page; ✕, Back, Esc, a swipe down
               or a tap beside it closes
     Moving    computers and tablets: a part of the one before / after at the screen's edges — press it (owner, 3 Dec 2026, instead of
               ‹ › buttons; nothing there at the first / last) · ← → · swipe, or hold the mouse and drag: one by one, following the hand ·
               two fingers sideways on a trackpad: a small scroll moves one, a big one glides past several and settles. Phones: just the poster and the swipe. It stops at both ends.

     MSSFocus.mount(box, {
       id,                   // one per place ('lib:queue', 'lv:<list>'): remembers where you are in it
       items,                // the titles, in order
       item(x, i),           // → { key, title, sub, year, poster, type: 'movie' | 'tv', tmdb_id, tmdb, msf, overview, rank, age: [type, id, hide],
                             //     mine: { v, who, off } }   their own rating, shown instead of TMDB's and MSF's (off: dropped, never gold)
                             //   tmdb / msf / overview left undefined are looked up for the title on show
       open(x),              // its side panel / page
       sig,                  // sort + filters + search: when it changes, back to the first title
       total,                // how many there are in all (a number, or text like "900+"), when more than items; null = unknown
       more,                 // loads the next titles and mounts again; asked a few titles before the end
     })
     MSSFocus.go(id, key)    → shows that title (true when it's in there)
     MSSFocus.reveal(id)     → scrolls just enough to show the whole poster (after switching to this view)
     MSSFocus.list(card)     → for the panel's ‹ › (title-view.js)
     MSSFocus.skelHTML()     → the loading placeholder
   Nothing is fetched to move: TMDB's score / overview come from tmdbFetch (kept on the device) once a title has been on
   show for a moment, MSF averages for the titles around it in one request, and the next posters are loaded ahead.
   Requires config.js, nav.js (tmdbFetch), db.js (getTmdbAvgScores). Styles: css/focus-view.css.
═══════════════════════════════════════════════════════════════ */

const MSSFocus = (() => {
  const esc = s => escHTML(s == null ? '' : String(s));
  const views = {};                                  // id → the view's state (its element is kept, so a redraw never reloads the poster)
  const rtl = () => document.documentElement.dir === 'rtl';
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SAVE = 'msf_focus_at', here = () => location.pathname.split('/').pop() + (new URLSearchParams(location.search).get('list') || '');

  /* ── What the info panel needs beyond the title itself ── */
  const tmdbMem = {}, msfMem = new Map(), hidden = new Set();   // hidden: above this account's age limit, left out (Discover)
  const tkey = it => (it.type === 'movie' || it.type === 'tv') && Number(it.tmdb_id) ? `${it.type}:${Number(it.tmdb_id)}` : '';
  function lookUp(it) {                                         // → Promise; tmdbMem[k] = { score, overview } once it's in
    const k = tkey(it);
    return tmdbMem[k] ||= tmdbFetch(`${TMDB_BASE}/${it.type}/${Number(it.tmdb_id)}?language=en-US`).then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(d => { tmdbMem[k] = { score: d.vote_count && d.vote_average ? d.vote_average : null, overview: d.overview || '' }; })
      .catch(() => { delete tmdbMem[k]; });                     // asked again next time it's on show
  }
  async function averages(V) {                                  // the titles around this one, in one request
    const at = Math.max(0, V.i - 10), ask = V.items.slice(at, V.i + 30).map((x, n) => V.o.item(x, at + n)).filter(it => it.msf === undefined && tkey(it) && !msfMem.has(tkey(it)));
    if (!ask.length) return;
    ask.forEach(it => msfMem.set(tkey(it), null));
    try { (await getTmdbAvgScores(ask.map(it => ({ tmdb_id: Number(it.tmdb_id), tmdb_type: it.type })))).forEach(r => msfMem.set(r.key, r.avg)); }
    catch (err) { console.warn('Focus view, MSF averages:', err); ask.forEach(it => msfMem.delete(tkey(it))); }
  }
  function info(it) {
    const d = tmdbMem[tkey(it)], got = d && !d.then ? d : null;
    return { tmdb: it.tmdb !== undefined ? it.tmdb : got?.score, msf: it.msf !== undefined ? it.msf : msfMem.get(tkey(it)), overview: (it.overview || got?.overview || '').trim() };
  }

  /* ── The poster's picture: only as big as it's shown on this screen; w92 stands in while it loads ── */
  const TMDB_IMAGE = /^(https:\/\/image\.tmdb\.org\/t\/p\/)(?:w\d+|original)(\/.+)$/;
  function src(it, width) {
    const u = safeURL(it.poster), m = u && TMDB_IMAGE.exec(u);
    return !u ? null : !m ? { src: u, small: u } : { src: `${m[1]}w500${m[2]}`, small: `${m[1]}w92${m[2]}`,
      srcset: [342, 500, 780].map(w => `${m[1]}w${w}${m[2]} ${w}w`).join(', '), sizes: `${width}px` };
  }
  const widthOf = V => Math.round(V.card.clientWidth) || 460;
  const ahead = new Set();
  function preload(V, i) {
    const x = V.items[i]; if (!x) return;
    const p = src(V.o.item(x, i), widthOf(V)); if (!p || ahead.has(p.src)) return;
    ahead.add(p.src);
    const im = new Image(); im.decoding = 'async';
    if (p.srcset) { im.sizes = p.sizes; im.srcset = p.srcset; }
    im.src = p.src;
    new Image().src = p.small;
  }

  /* ── The element, once per view ── */
  function make(id) {
    const root = document.createElement('section'), n = Object.keys(views).length;
    root.className = 'mfv';
    root.setAttribute('aria-label', 'Focus view');
    root.innerHTML = `<div class="mfv-track" aria-hidden="true"></div>
      <button type="button" class="mfv-side is-prev" aria-label="Previous title"></button>
      <div class="mfv-stage"><button type="button" class="mfv-card" aria-describedby="mfvOv${n}"><span class="mfv-info st-dark"><span class="mfv-t" translate="no"></span>
        <span class="mfv-sub" translate="no"></span><span class="mfv-meta"></span><span class="mfv-ov" id="mfvOv${n}" translate="no"></span></span></button></div>
      <button type="button" class="mfv-side is-next" aria-label="Next title"></button>
      <div class="mfv-pos" aria-hidden="true"><span></span><i><u></u></i></div>
      <span class="sr-only" aria-live="polite"></span>`;
    const $ = s => root.querySelector(s);
    const V = { id, root, i: 0, at: 0, vel: 0, gap: 600, key: null, items: [], slides: new Map(), card: $('.mfv-card'), track: $('.mfv-track'), stage: $('.mfv-stage'), prev: $('.mfv-side.is-prev'), next: $('.mfv-side.is-next'),
      pos: $('.mfv-pos'), live: $('.sr-only'), hold: document.createElement('div') };
    V.hold.className = 'mfv-hold';
    [[V.prev, -1], [V.next, 1]].forEach(([b, d]) => { b.onclick = () => { if (V.swiped) V.swiped = false; else step(V, d); }; });
    new ResizeObserver(() => measure(V)).observe(root);          // also when its tab is shown, and in / out of the preview
    V.card.addEventListener('click', () => {
      if (V.swiped) { V.swiped = false; return; }
      const tap = Date.now() - (V.touchAt || 0) < 1200;          // a finger; a mouse, a keyboard or a screen reader opens it straight away
      if (tap && !V.peek) openPeek(V); else openTitle(V);
    });
    // a redraw takes the element out and puts it back: the button you were on gets the keyboard again (mount)
    root.addEventListener('focusin', ev => { V.focused = ev.target; });
    root.addEventListener('focusout', ev => { if (root.isConnected && ev.relatedTarget) V.focused = null; });
    root.addEventListener('keydown', ev => {
      const to = ev.target === V.card ? { Home: 0, End: V.items.length - 1 }[ev.key] : undefined;
      if (to != null) { ev.preventDefault(); show(V, to); }
    });
    swipe(V);
    return V;
  }

  /* ── Drawing ── */
  function mount(box, o) {
    const V = views[o.id] ||= make(o.id), first = !V.o, sig = o.sig || '';
    const keyAt = i => o.item(V.items[i], i).key, find = k => V.items.findIndex((x, i) => keyAt(i) === k);
    const was = V.sig, wasI = V.i;
    V.o = o; V.sig = sig; V.drawn = null;
    V.items = hidden.size ? o.items.filter((x, i) => !hidden.has(o.item(x, i).key)) : o.items;
    if (first) {                                                // back from a title's page, or a reload: where you were
      const key = saved(V);
      V.i = key != null ? Math.max(0, find(key)) : 0;
    } else if (was !== sig) V.i = 0;
    else { const at = find(V.key); V.i = at >= 0 ? at : Math.min(V.i, V.items.length - 1); }   // it left this list: the one in its place
    if (V.peek) { V.hold.style.height = V.holdH; box.replaceChildren(V.hold); }
    else {
      box.replaceChildren(V.root);
      if (V.focused?.isConnected && document.activeElement === document.body && !MSSDialog.top()) V.focused.focus({ preventScroll: true });
    }
    V.at = V.raf && was === sig ? V.at + V.i - wasI : V.i;       // a redraw never moves the posters
    draw(V);
    if (V.want) { V.want = false; step(V, 1); }                 // › was pressed while these were loading
    // Discover leaves titles above this account's limit out (as its cards do)
    if (MSSAge.restricted() && V.items.some((x, i) => o.item(x, i).age?.[2])) {
      const all = V.items;
      MSSAge.filter(all, x => o.item(x, 0).age || []).then(ok => {
        if (ok.length === all.length || V.o !== o) return;
        const keep = new Set(ok); all.forEach(x => { if (!keep.has(x)) hidden.add(o.item(x, 0).key); });
        mount(V.peek ? V.hold.parentNode : V.root.parentNode, o);
      });
    }
  }
  function draw(V, dir = 0) {
    const x = V.items[V.i], it = x && V.o.item(x, V.i);
    V.root.hidden = !it; if (!it) return;                       // (the page shows its own "nothing here" for an empty list)
    if (it.key !== V.key || !V.it) ageOf(V.card, it);
    V.it = it; V.key = it.key; V.card.dataset.id = it.key;
    paintInfo(V); measure(V);
    const n = V.items.length, total = V.o.total === undefined ? n : V.o.total, more = !!V.o.more;
    V.root.classList.toggle('is-one', n < 2 && !more);
    const on = document.activeElement, side = on === V.prev || on === V.next;
    V.prev.hidden = V.i === 0; V.next.hidden = V.i >= n - 1;
    if (side && on.hidden) V.card.focus({ preventScroll: true });   // the last one: the side button you pressed is gone
    const of = total != null ? ` of ${typeof total === 'number' ? total.toLocaleString(MSSI18n.locale) : total}` : '';
    const place = it.rank === V.i + 1 ? `#${it.rank}${of}` : (it.rank ? `#${it.rank} · ` : '') + (V.i + 1) + of;
    V.pos.firstElementChild.textContent = place;
    V.pos.lastElementChild.hidden = typeof total !== 'number' || total < 2;
    V.pos.querySelector('u').style.transform = `scaleX(${typeof total === 'number' ? Math.min(1, (V.i + 1) / total) : 0})`;
    if (dir) V.live.textContent = [it.title, it.sub, it.year, place].filter(Boolean).join(', ');
    preload(V, V.i + (dir || 1));
    clearTimeout(V.settle); V.settle = setTimeout(() => settled(V), 250);
    if (more && V.i >= n - 6 && !V.loading) {
      V.loading = true;
      Promise.resolve(V.o.more()).catch(err => console.error('Focus view:', err)).finally(() => { V.loading = false; });
    }
  }
  // it's been on show for a moment (not while flicking through): its facts, the posters on both sides, your place
  function settled(V) {
    if (!V.root.isConnected) return;
    const it = V.it, again = () => { if (V.it?.key === it.key) paintInfo(V); };
    if (tkey(it) && (it.tmdb === undefined || !it.overview) && !tmdbMem[tkey(it)]) lookUp(it).then(again);
    averages(V).then(again);
    [1, -1, 2].forEach(d => preload(V, V.i + d));
    try { const all = JSON.parse(sessionStorage.getItem(SAVE) || '{}'); all[placeOf(V)] = V.key; sessionStorage.setItem(SAVE, JSON.stringify(all)); } catch {}
  }
  const placeOf = V => here() + '|' + V.id;
  function saved(V) {
    if (typeof _mssReturning === 'undefined' || !_mssReturning) return null;
    try { return JSON.parse(sessionStorage.getItem(SAVE) || '{}')[placeOf(V)] ?? null; } catch { return null; }
  }
  // an age-marked title: checked again for this one (MSSAge looks whenever something on the page changes)
  function ageOf(el, it) {
    el.classList.remove('age-ok', 'age-locked');
    ['data-age', 'data-age-badge', 'aria-disabled', 'title'].forEach(a => el.removeAttribute(a));
    const age = /data-age="([^"]+)"/.exec(it.age ? MSSAge.attr(it.age[0], it.age[1]) : '');
    if (age) el.dataset.age = age[1];
  }

  /* ── The row of posters: the one on show (i) and its neighbours, each at (its place − at) × gap from the middle.
     at follows i on a spring (or the finger), so a click, a key, the trackpad and a swipe are all the same movement. ── */
  const roomy = V => !V.peek && innerWidth >= 768;              // computers and tablets: the neighbours show at the edges
  function measure(V) {
    const w = V.stage.clientWidth; if (!w) return;
    const vw = document.documentElement.clientWidth, side = roomy(V) ? Math.max(56, Math.min(300, vw * .11)) : 0;
    V.small = side ? .86 : 1;
    // how far apart: the neighbour shows `side` px at the edge of the screen; on a phone (and in the preview) it waits just outside
    V.gap = side ? Math.max(vw / 2 + w * V.small / 2 - side, w * (1 + V.small) / 2 + 20) : Math.max(vw / 2 + w / 2, w) + 12;
    const st = V.root.style;
    st.setProperty('--mfv-out', `${-Math.round(V.root.getBoundingClientRect().left)}px`);
    st.setProperty('--mfv-vw', `${vw}px`);
    st.setProperty('--mfv-side', `${Math.round(Math.max(0, vw / 2 + w * V.small / 2 - V.gap))}px`);
    if (!V.raf && !V.drag) place(V);
  }
  function slide(V, i) {
    const x = V.items[i], it = x && V.o.item(x, i); if (!it) return null;
    const k = it.key + '|' + (it.poster || ''), had = V.slides.get(k);
    if (had) { had.i = i; return k; }
    const p = src(it, widthOf(V)), letter = esc((it.title || '?')[0].toUpperCase()), el = document.createElement('div');
    el.className = 'mfv-slide';
    el.innerHTML = `<span class="mfv-art${it.fav?.on ? ' is-fav' : ''}"${MSSFav.attr(it.fav)}>${p ? `<img src="${esc(p.src)}"${p.srcset ? ` srcset="${esc(p.srcset)}" sizes="${p.sizes}"` : ''} alt="" decoding="async" data-letter="${letter}" onerror="mssImgError(this)">` : `<span class="img-fallback">${letter}</span>`}</span>`;
    const art = el.firstElementChild, im = art.querySelector('img');
    ageOf(art, it);
    if (p && p.small !== p.src) art.style.backgroundImage = `url("${p.small}")`;   // the tiny picture fills in until the big one is here
    if (im) { const on = () => im.classList.add('in'); if (im.complete && im.naturalWidth) on(); else im.addEventListener('load', on); }
    V.track.appendChild(el);
    V.slides.set(k, { i, el });
    return k;
  }
  function place(V) {
    const mid = Math.round(V.at), way = rtl() ? -1 : 1;
    if (V.mid !== mid || V.drawn !== V.items) {                 // which five are needed (not asked again on every frame)
      const keep = new Set(); V.mid = mid; V.drawn = V.items;
      for (let i = mid - 2; i <= mid + 2; i++) { const k = slide(V, i); if (k) keep.add(k); }
      V.slides.forEach((s, k) => { if (!keep.has(k)) { s.el.remove(); V.slides.delete(k); } });
    }
    V.slides.forEach(s => {
      const d = s.i - V.at, far = Math.min(1, Math.abs(d));
      s.el.style.transform = `translate3d(${(d * way * V.gap).toFixed(2)}px,0,0) scale(${(1 - (1 - V.small) * far).toFixed(4)})`;
      s.el.style.setProperty('--far', far.toFixed(3));
      s.el.className = `mfv-slide${s.i === V.i ? ' is-cur' : s.i < V.i ? ' is-prev' : ' is-next'}`;
    });
    const d = V.i - V.at, rest = Math.abs(d) < .001;            // the info rides in with its poster
    V.card.style.transform = rest ? '' : `translate3d(${(d * way * V.gap).toFixed(2)}px,0,0)`;
    V.card.style.opacity = rest ? '' : Math.max(0, 1 - Math.abs(d) * 5).toFixed(3);
  }
  function glide(V) {
    if (still()) { V.at = V.i; V.vel = 0; return place(V); }
    if (Math.abs(V.i - V.at) > 2) V.at = V.i - Math.sign(V.i - V.at) * 2;   // a held key or a long jump: never far behind
    if (V.raf) return;
    let last = performance.now();
    const tick = now => {
      for (let t = Math.min(48, now - last) / 1000; t > 0; t -= .004) { const h = Math.min(t, .004); V.vel += (-130 * (V.at - V.i) - 22.8 * V.vel) * h; V.at += V.vel * h; }
      last = now;
      if (Math.abs(V.at - V.i) < .0006 && Math.abs(V.vel) < .01) { V.at = V.i; V.vel = 0; V.raf = 0; }
      else V.raf = requestAnimationFrame(tick);
      place(V);
    };
    V.raf = requestAnimationFrame(tick);
  }
  const halt = V => { cancelAnimationFrame(V.raf); V.raf = 0; };
  function paintInfo(V) {
    const it = V.it, f = info(it), $ = s => V.card.querySelector(s);
    const year = it.year ? String(it.year).slice(0, 4) : '', num = (v, l) => v == null || isNaN(v) || !Number(v) ? '' : `<span class="mfv-sc${mssTierCls(v)}"><b>${mssR1(Number(v))}</b> ${l}</span>`;
    $('.mfv-t').textContent = it.title || '';
    $('.mfv-sub').textContent = it.sub || '';
    $('.mfv-meta').innerHTML = (year ? `<span>${esc(year)}</span>` : '') 
      + (it.mine ? `<span class="mfv-sc${mssTierCls(it.mine.v, { dropped: it.mine.off })}"><b>${Number(it.mine.v).toFixed(2)}</b> <span translate="no">${esc(it.mine.who)}</span></span>` : num(f.tmdb, 'TMDB') + num(f.msf, 'MSF'));
    $('.mfv-ov').textContent = f.overview;
    if (it.fav) V.card.dataset.fav = it.fav.key; else delete V.card.dataset.fav;
    $('.fav-star')?.remove(); V.card.insertAdjacentHTML('beforeend', MSSFav.star(it.fav));
    V.card.classList.toggle('is-fav', !!it.fav?.on);
    V.card.setAttribute('aria-label', [it.rank ? `#${it.rank}` : '', it.title, it.sub, year, it.fav?.on ? MSSFav.NAME : '', it.mine ? `${it.mine.who === 'You' ? 'your' : it.mine.who + '’s'} score ${Number(it.mine.v).toFixed(2)}` : '', Number(f.tmdb) ? `TMDB ${mssR1(Number(f.tmdb))}` : '', Number(f.msf) ? `MyScreenFolio ${mssR1(Number(f.msf))}` : ''].filter(Boolean).join(', '));
  }

  /* ── Moving ── */
  function show(V, i) {
    if (i < 0 || i >= V.items.length || i === V.i) return false;
    const d = Math.sign(i - V.i);
    V.i = i; draw(V, d); glide(V);
    return true;
  }
  function step(V, d) {
    if (show(V, V.i + d)) return true;
    if (d > 0 && V.loading) V.want = true;                      // the next ones are on their way
    return false;
  }
  function openTitle(V) {
    const x = V.items[V.i], o = V.o;
    closePeek(V).then(() => o.open(x));
  }

  /* ── Swipe (or hold the mouse and drag): the posters follow the hand, one per swipe; up and down still scrolls the page (touch-action: pan-y). A start at
     the very edge of the screen is left to the browser (Safari's swipe back). ── */
  function swipe(V) {
    let s = null;
    const end = () => { s = null; V.drag = false; V.root.classList.remove('is-drag'); glide(V); };
    V.root.addEventListener('pointerdown', ev => {
      V.swiped = false;
      const mouse = ev.pointerType === 'mouse';
      V.touchAt = mouse ? 0 : Date.now();
      if (!ev.isPrimary || ev.button > 0 || (!mouse && (ev.clientX <= 24 || ev.clientX >= innerWidth - 24))) return;
      s = { x: ev.clientX, x0: ev.clientX, t0: ev.timeStamp, y: ev.clientY, id: ev.pointerId, dx: 0, dy: 0, way: '', px: ev.clientX, pt: ev.timeStamp, v: 0 };
    }, { passive: true });
    V.root.addEventListener('pointermove', ev => {
      if (!s || ev.pointerId !== s.id) return;
      const dx = ev.clientX - s.x, dy = ev.clientY - s.y;
      if (!s.way && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
        s.way = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
        if (s.way === 'x') { halt(V); V.drag = true; V.root.classList.add('is-drag'); s.x = ev.clientX; s.from = V.at; try { V.root.setPointerCapture(s.id); } catch {} return; }   // from here, so it doesn't jump
      }
      s.dy = dy;
      if (s.way !== 'x') return;
      const ms = ev.timeStamp - s.pt; if (ms > 0) { s.v = .6 * (ev.clientX - s.px) / ms + .4 * s.v; s.px = ev.clientX; s.pt = ev.timeStamp; }
      const way = rtl() ? 1 : -1; s.dx = dx;
      let at = s.from + way * dx / V.gap;
      const last = V.items.length - 1;                          // nothing that way: it gives a little, then springs back
      // motion pass (msf-v282): rubber banding whose resistance grows the further you pull. It gives about a third at first, then
      // less and less, and never more than ~0.3 of a poster (it was a flat 0.3, which kept following a long pull). glide() springs it back.
      const band = o => o * .35 / (1 + o * 1.2);
      if (at < 0) at = -band(-at); else if (at > last) at = last + band(at - last);
      V.at = Math.max(V.i - 1, Math.min(V.i + 1, at)); place(V);
    }, { passive: true });
    V.root.addEventListener('pointerup', ev => {
      if (!s || ev.pointerId !== s.id) return;
      if (s.way === 'y' && V.peek && s.dy > 90) { s = null; V.swiped = true; closePeek(V); return; }   // the preview: a swipe down closes it
      if (s.way) { V.swiped = true; setTimeout(() => { V.swiped = false; }, 60); }   // the click that follows isn't a press
      if (s.way !== 'x') { s = null; return; }
      const way = rtl() ? 1 : -1, dx = ev.clientX - s.x0, ms = ev.timeStamp - s.t0;
      const v = ms < 350 ? (Math.abs(s.v) > Math.abs(dx / ms) ? s.v : dx / Math.max(16, ms)) : ev.timeStamp - s.pt > 90 ? 0 : s.v;   // a quick flick, however short; held still before letting go: none
      V.vel = Math.max(-9, Math.min(9, way * v * 1000 / V.gap));
      const flick = Math.abs(v) > .2 && Math.abs(dx) > 12 && Math.sign(v) === Math.sign(dx), far = Math.abs(dx) > V.stage.clientWidth * .28 && (Math.abs(v) < .2 || Math.sign(v) === Math.sign(dx));
      end();
      if (flick || far) step(V, way * Math.sign(dx));
    }, { passive: true });
    V.root.addEventListener('pointercancel', () => { if (s) end(); }, { passive: true });
    // Trackpad, two fingers sideways (or a sideways wheel): the row scrolls with them, as far as they push, then settles on a poster
    let w = null, idle = 0, spent = false;
    const settle = () => {
      if (!w) return;
      const moved = V.at - w.from, to = Math.round(V.at) === w.from && Math.abs(moved) > .1 ? w.from + Math.sign(moved) : Math.round(V.at);
      w = null; V.drag = false;
      if (!show(V, Math.max(0, Math.min(V.items.length - 1, to)))) glide(V);
    };
    V.root.addEventListener('wheel', ev => {
      if (Math.abs(ev.deltaX) <= Math.abs(ev.deltaY) || ev.ctrlKey) return;
      ev.preventDefault();                                      // no browser back / forward while moving through the titles
      const dx = ev.deltaMode ? ev.deltaX * 16 : ev.deltaX, size = Math.abs(dx);
      clearTimeout(idle); idle = setTimeout(() => { settle(); spent = false; }, 110);
      if (spent) { if (size < spent * 2 + 8) { spent = Math.min(spent, size); return; } spent = false; }   // the tail of the last push; a new push goes on
      if (!w) { halt(V); V.vel = 0; V.drag = true; w = { from: V.i, top: 0 }; }
      w.top = Math.max(w.top, size);
      const last = V.items.length - 1, to = V.at + (rtl() ? -1 : 1) * dx / (V.stage.clientWidth * 1.15);
      V.at = to < 0 ? V.at + (to - V.at) * .2 : to > last ? V.at + (to - V.at) * .2 : to;
      V.at = Math.max(-.12, Math.min(last + .12, V.at));
      const i = Math.max(0, Math.min(last, Math.round(V.at)));
      if (i !== V.i) { const d = Math.sign(i - V.i); V.i = i; draw(V, d); }   // the counter and the info follow along
      place(V);
      if (w.top > 25 && size < w.top * .1) { spent = size; settle(); }        // the push has run out: settle now, not when its tail ends
    }, { passive: false });
  }
  // ← → while the poster is on screen: not while typing, on tabs / menus, or under a popup (the side panel has its own ‹ ›)
  document.addEventListener('keydown', ev => {
    if ((ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') || ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    const top = MSSDialog.top(), V = Object.values(views).find(v => top ? v.peek && top === peekEl : v.root.isConnected && v.root.offsetParent);
    if (!V || ev.target.closest?.('input, textarea, select, [contenteditable], [role="tab"], [role="tablist"], [role="radiogroup"], [role="menu"], [role="listbox"], [role="slider"], .msf-rail')) return;
    const r = V.stage.getBoundingClientRect();
    if (Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) < r.height * .4) return;
    ev.preventDefault();
    const on = document.activeElement; if (!V.peek && on !== document.body && on?.contains(V.root)) on.blur();   // Safari gives a click's focus to the whole tab: no ring around it
    step(V, (ev.key === 'ArrowRight') !== rtl() ? 1 : -1);
  });

  /* ── The preview (touch): the same poster, larger, over the page, with its info. It's one step in the browser's history,
     so Back closes it and stays on the page. ── */
  let peekEl = null;
  function openPeek(V) {
    if (!peekEl) {
      peekEl = document.createElement('div'); peekEl.className = 'mfv-peek';
      peekEl.innerHTML = `<div class="mfv-peek-in" role="dialog" aria-label="Preview"><button type="button" class="mfv-x" aria-label="Close preview">${icon('x', 20)}</button></div>`;
      const close = () => { const v = Object.values(views).find(x => x.peek); if (v) closePeek(v); };
      MSSDialog.bind(peekEl, close);
      peekEl.addEventListener('click', ev => { if (ev.target.closest('.mfv-x') || ev.target.matches('.mfv-peek-in, .mfv, .mfv-stage')) close(); });
      document.body.appendChild(peekEl);
    }
    V.holdH = V.root.offsetHeight + 'px'; V.hold.style.height = V.holdH;   // keeps its room on the page
    V.peek = true; V.focused = null;
    V.root.replaceWith(V.hold);
    peekEl.firstElementChild.appendChild(V.root);
    V.root.classList.add('is-peek'); measure(V);
    MSSDialog.open(peekEl, { focus: V.card });
    try { history.pushState({ ...history.state, mfvPeek: 1 }, ''); V.hist = true; } catch { V.hist = false; }
  }
  function endPeek(V) {
    if (!V.peek) return;
    V.peek = false;
    MSSDialog.close(peekEl);
    V.root.classList.remove('is-peek');
    if (V.hold.isConnected) V.hold.replaceWith(V.root); else V.root.remove();
    measure(V);
  }
  // → a Promise: its step in the history is gone too, so what opens next starts from the page itself
  function closePeek(V) {
    if (!V.peek) return Promise.resolve();
    endPeek(V);
    if (!V.hist) return Promise.resolve();
    V.hist = false;
    return new Promise(done => { const t = setTimeout(done, 600); addEventListener('popstate', () => { clearTimeout(t); setTimeout(done, 0); }, { once: true }); history.back(); });
  }
  addEventListener('popstate', () => Object.values(views).forEach(V => { if (V.peek) { V.hist = false; endPeek(V); } }));

  /* ── For the pages and the side panel ── */
  function go(id, key) {
    const V = views[id], i = V ? V.items.findIndex((x, n) => V.o.item(x, n).key === key) : -1;
    if (i < 0) return false;
    show(V, i);
    return true;
  }
  function reveal(id) { views[id]?.root.scrollIntoView({ block: 'nearest', behavior: still() ? 'instant' : 'smooth' }); }
  function list(card) {
    const V = Object.values(views).find(v => v.card === card);
    if (!V || V.items.length < 2) return null;
    return { i: V.i, n: V.o.total || V.items.length, label: '', go: d => { if (step(V, d)) V.o.open(V.items[V.i]); } };
  }
  const skelHTML = () => `<section class="mfv is-skel" aria-hidden="true"><div class="mfv-stage"><div class="mfv-card skel"></div></div></section>`;

  return { mount, go, reveal, list, skelHTML };
})();

/* One of your titles (or someone's) for MSSFocus: its saved synopsis and, once it's rated, that rating alone — “You”, or o.who
   (their @username) for someone else's (owner, 3 Dec 2026); not rated: TMDB's and MSF's scores, looked up.
   o.rank; o.fav: MSSFav.card(e), the Library only; o.age: someone else's, so it's locked above this account's age limit (as its card is); o.tmdb: a score already known */
function mssFocusItem(e, o = {}) {
  const type = e.tmdb_type || (mssIsMovieEntry(e) ? 'movie' : 'tv');
  const own = !e.user_id || e.user_id === window._navUser?.id, who = own ? 'You' : o.who;
  const v = who && ['completed', 'ongoing', 'dropped'].includes(e.status) ? liveScore(e) : null;
  return { key: e.id, title: e.title, year: e.year, poster: e.poster_url, fav: o.fav, type, tmdb_id: e.tmdb_id, overview: e.description, rank: o.rank || 0,
    mine: v != null ? { v, who, off: e.status === 'dropped' } : null, tmdb: v != null ? null : o.tmdb ?? undefined, msf: v != null ? null : undefined, age: o.age && e.tmdb_id ? [type, e.tmdb_id] : null };
}
