/* ═══════════════════════════════════════════════════════════════
   title-compare.js — Compare titles (the Library, Movies / TV Shows / Anime / Cartoons and the Library tab of every profile; owner, 26 Dec 2026)

   2–6 titles of one library side by side — yours, or on someone's profile theirs, with their ratings — to look at and compare. On your own titles a small pencil
   changes a rating right there (owner, 26 Dec 2026). Loaded the first time the toolbar's Compare titles button is pressed (library-view.js _libCompare).
   Social › Compare opens a shared title in the same view: one tower per person (people(), compare.html _cmpOpen).

     1 · Picking   every card in the open status gets a tick, in Grid, List and Focus view; a bar at the bottom holds the
                   picks. They stay through a search, a filter, a sort, another view and another status tab.
     2 · Skyline   the site's podium (.pf-pd-*, style.css): posters on towers, the highest score on the tallest one. The
                   chips choose what the towers show: the final score or one rating. A rating a title doesn't have: "—".
     3 · Edit      your own titles: rate-form.js in a panel beside the towers, which move as you rate; under each rating are the
                   other titles' values. Saving writes only ratings + final_score (never notes: null would wipe a review), on the
                   entry as it is in the database now, for the watch the rating belongs to: what the Edit page shows.
                   A show rated season by season: one season.
═══════════════════════════════════════════════════════════════ */
const MSSTitleCompare = (() => {
  const theirs = () => LIB_READONLY && !LIB_GUEST;                   // someone else's library: their titles, their ratings
  const MIN = 2, MAX = 6, FINAL = 'final';
  const TICK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
  const esc = s => escHTML(s == null ? '' : String(s));
  const entry = id => _libEntry(id);
  const whole = e => !!e && !e._season && mssBySeason(e);            // a show whose seasons are rated on their own
  const canPick = e => !!e && liveScore(e) != null;                  // nothing to compare without a score
  let picks = [], picking = false, bar = null, watch = null, seen = null, ownActions = false;
  const tidy = () => { picks = picks.filter(id => entry(id)); };

  /* ── 1 · Picking ── */
  const cards = () => [...document.querySelectorAll('#libPanel [data-id]')].filter(c => c.dataset.id && !c.parentElement.closest('#libPanel [data-id]'));
  function paint() {
    if (!picking) return;
    tidy();
    cards().forEach(c => {
      const e = entry(c.dataset.id); if (!e) return;
      const ok = canPick(e), on = picks.includes(e.id);
      c.classList.add('tc-card'); c.classList.toggle('is-picked', on); c.classList.toggle('is-off', !ok);
      let t = c.querySelector(':scope > .tc-tick');
      if (!t) { t = document.createElement('button'); t.type = 'button'; t.className = 'tc-tick'; t.innerHTML = TICK; c.append(t); }
      const s = liveScore(e), label = e.title + (s != null ? ', ' + Number(s).toFixed(2) : '');
      if (t.getAttribute('aria-label') !== label) t.setAttribute('aria-label', label);
      if (t.getAttribute('aria-pressed') !== String(on)) t.setAttribute('aria-pressed', on);
      if (t.getAttribute('aria-disabled') !== String(!ok)) t.setAttribute('aria-disabled', !ok);
      [...c.children].forEach(k => { if (k !== t && !k.inert) { k.inert = true; k.dataset.tcInert = ''; } });      // the card's own buttons rest while you pick
    });
    const b = document.querySelector('.lib-cmp-btn'); if (b) { b.classList.add('is-on'); b.setAttribute('aria-pressed', 'true'); }
  }
  function unpaint() {
    document.querySelectorAll('.tc-card').forEach(c => { c.classList.remove('tc-card', 'is-picked', 'is-off'); c.querySelector(':scope > .tc-tick')?.remove(); });
    document.querySelectorAll('[data-tc-inert]').forEach(k => { k.inert = false; delete k.dataset.tcInert; });
    const b = document.querySelector('.lib-cmp-btn'); if (b) { b.classList.remove('is-on'); b.setAttribute('aria-pressed', 'false'); }
  }
  function drawBar() {
    if (!bar) {
      bar = document.createElement('section'); bar.className = 'tc-bar'; bar.setAttribute('aria-label', 'Compare titles');
      bar.innerHTML = `<div class="tc-slots"></div><p class="tc-bar-t" role="status"></p>
        <div class="tc-bar-b"><button type="button" class="lc-btn" data-tc="cancel"><span>Cancel</span></button><button type="button" class="lc-btn is-primary" data-tc="go">${icon('compare', 15)}<span>Compare</span></button></div>`;
      bar.addEventListener('click', ev => {
        const x = ev.target.closest('[data-tc]'); if (!x) return;
        if (x.dataset.tc === 'cancel') stop();
        else if (x.dataset.tc === 'go') open();
        else { const next = x.nextElementSibling || x.previousElementSibling; toggle(x.dataset.tc); (next?.isConnected && next.matches('button') ? next : bar.querySelector('[data-tc="cancel"]')).focus({ preventScroll: true }); }
      });
      document.body.append(bar);
    }
    const box = bar.querySelector('.tc-slots'), had = new Map([...box.querySelectorAll('button')].map(b => [b.dataset.tc, b]));
    box.replaceChildren(...Array.from({ length: MAX }, (_, i) => {
      const e = entry(picks[i]);
      if (!e) { const s = document.createElement('span'); s.className = 'tc-slot'; return s; }
      if (had.has(e.id)) return had.get(e.id);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tc-slot is-full'; b.dataset.tc = e.id;
      b.setAttribute('aria-label', 'Remove ' + e.title); b.title = e.title;
      b.innerHTML = posterHTML(e, '', '40px') + `<span class="tc-slot-x" aria-hidden="true">${icon('x', 12)}</span>`;
      return b;
    }));
    const t = bar.querySelector('.tc-bar-t'), say = picks.length < MIN ? 'Pick 2 to 6 titles' : `${picks.length} of ${MAX} picked`;
    if (t.textContent !== say) t.textContent = say;
    bar.querySelector('[data-tc="go"]').disabled = picks.length < MIN;
  }
  function toggle(id) {
    const e = entry(id); if (!e) return;
    if (picks.includes(id)) picks = picks.filter(x => x !== id);
    else if (!canPick(e)) return showToast(theirs() ? 'Only titles with a score can be compared.' : 'You can only compare titles you’ve rated.');
    else if (picks.length >= MAX) return showToast('You can compare up to 6 titles. Take one out first.');
    else picks.push(id);
    drawBar(); paint();
  }
  // a press on a card picks it, whatever the card does by itself; a swipe (Focus view) stays a swipe
  let down = null;
  const onDown = ev => { down = [ev.clientX, ev.clientY]; };
  const onClick = ev => {
    const c = ev.target.closest?.('#libPanel .tc-card'); if (!c) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    if (ev.detail && down && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 8) return;
    toggle(c.dataset.id);
  };
  const onKey = ev => {
    const c = ev.target.closest?.('#libPanel .tc-card');
    if (c && ev.target === c && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); ev.stopImmediatePropagation(); return toggle(c.dataset.id); }
    if (ev.key !== 'Escape' || ev.defaultPrevented || MSSDialog.top() || ev.target.closest?.('input, textarea')?.value) return;
    stop();
  };
  function start() {
    if (picking) return stop();
    picking = true; tidy();
    document.body.classList.add('tc-picking');
    ownActions = !('ownActions' in document.body.dataset); if (ownActions) document.body.dataset.ownActions = '';   // phones: no Create button over the bar
    document.addEventListener('pointerdown', onDown, true); document.addEventListener('click', onClick, true); document.addEventListener('keydown', onKey, true);
    watch = new MutationObserver(paint);                              // a search, "Show more", another tab, a swipe in Focus: the new cards get their ticks before they show
    watch.observe(document.getElementById('libraryContent'), { childList: true, subtree: true, attributes: true, attributeFilter: ['data-id'] });
    // a profile: another tab (Diary, Lists…) hides the Library, and the bar goes with it
    seen = new ResizeObserver(() => { if (picking && !document.getElementById('libraryContent').getClientRects().length) stop(); });
    seen.observe(document.getElementById('libraryContent'));
    paint(); drawBar();
  }
  function leave() {
    if (!picking) return;
    picking = false; watch.disconnect(); watch = null; seen.disconnect(); seen = null;
    document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('click', onClick, true); document.removeEventListener('keydown', onKey, true);
    document.body.classList.remove('tc-picking'); if (ownActions) delete document.body.dataset.ownActions;
    bar?.remove(); bar = null; unpaint();
  }
  function stop() { leave(); picks = []; document.querySelector('.lib-cmp-btn')?.focus({ preventScroll: true }); }

  /* ── 2 · The skyline ── */
  // view = what stands on the towers. rows() → [{ id, e, pic, name, sub, you }]; score(e): another final score than liveScore;
  // people: faces on the towers, each with its gap to yours; more: what comes under the skyline
  // edit: a pencil on every poster
  let ov = null, by = FINAL, view = null, opener = null, draft = null;      // draft: { id, season, ratings } while a rating is being edited
  // a title as it should show now: with the changes being made in the Edit panel
  function now(id) {
    const e = entry(id); if (!e || !draft || mssShowId(id) !== mssShowId(draft.id)) return e;
    if (whole(e) && draft.season) {
      const s = { ...(e.ratings._seasons || {}) }, sc = scoreOf(draft.ratings, e);
      s[draft.season] = { ...(s[draft.season] || {}), r: draft.ratings, score: sc ?? s[draft.season]?.score ?? null };
      return { ...e, ratings: { ...e.ratings, _seasons: s } };
    }
    return (e._season || 0) === (draft.season || 0) ? { ...e, ratings: draft.ratings } : e;
  }
  const titles = () => ({ title: 'Compare titles', sub: `${theirs() ? _libPro().Their : 'Your'} ratings, highest first`, change: true, edit: !LIB_READONLY, back: () => document.querySelector('.lib-cmp-btn'),
    rows: () => { tidy(); return picks.map(now).map(e => ({ id: e.id, e, name: e.title, pic: posterHTML(e, 'big', '(max-width:700px) 34vw, 340px'),
      sub: [mssTypeOf(e.cat, mssIsMovieEntry(e)).label, e.year ? String(e.year).slice(0, 4) : ''].filter(Boolean).join(' · ') })); } });
  const shown = (e, key) => key === FINAL && view.score ? view.score(e) : value(e, key);
  const value = (e, key) => key === FINAL ? liveScore(e) : mssRatingValue(whole(e) ? { ...e, ratings: mssSeasonsCats(e) } : e, key);
  const text = (e, key, v) => key !== FINAL && !whole(e) && mssEleven(e.ratings, key) ? '11' : key === FINAL ? Number(v).toFixed(2) : mssR1(v);
  // the ratings at least one of them has, each once (Acting and Action are two keys with one name)
  function choices(list) {
    const seen = new Set(), out = { core: [], bonus: [] };
    MSS_RATING_GROUPS.forEach(g => g.items.forEach(x => {
      if (seen.has(x.label) || !list.some(e => value(e, x.key) != null)) return;
      seen.add(x.label); out[g.kind].push(x);
    }));
    return out;
  }
  function ringHTML(e, v) {
    const h = mssRingHTML(v, 's', e.status === 'dropped');
    return v == null || by === FINAL ? h : h.replace(/(<b aria-hidden="true">)[^<]*/, '$1' + text(e, by, v));
  }
  function chipsHTML(list) {
    const c = choices(list), chip = (k, l) => `<button type="button" class="tc-chip" data-by="${k}" aria-pressed="${by === k}">${esc(l)}</button>`;
    const group = (name, items) => items.length ? `<div class="tc-group" role="group" aria-label="${name}"><span class="tc-group-t" aria-hidden="true">${name}</span><div class="tc-chips">${items.map(x => chip(x.key, x.label)).join('')}</div></div>` : '';
    return group('Overall', [{ key: FINAL, label: 'Final score' }]) + group('Core ratings', c.core) + group('Bonus ratings', c.bonus);
  }
  function draw() {
    if (!ov) return;
    const people = view.rows(), list = people.map(r => r.e), all = choices(list);
    if (by !== FINAL && ![...all.core, ...all.bonus].some(x => x.key === by)) by = FINAL;
    const nav = ov.querySelector('.tc-by'), html = chipsHTML(list), on = nav.contains(document.activeElement);
    if (nav.innerHTML !== html) { nav.innerHTML = html; if (on) nav.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true }); }

    const rows = people.map((r, i) => ({ ...r, i, v: shown(r.e, by) })).sort((a, b) => (b.v ?? -1) - (a.v ?? -1) || a.i - b.i);
    const mine = rows.find(r => r.you)?.v;
    const vals = rows.filter(r => r.v != null).map(r => r.v), top = Math.max(...vals), low = Math.min(...vals, top - 2);   // close scores keep close towers
    const box = ov.querySelector('.tc-sky'), had = new Map([...box.querySelectorAll('.tc-col')].map(c => [c.dataset.tcId, c]));
    const was = new Map([...had].map(([id, c]) => [id, c.getBoundingClientRect()]));
    box.style.setProperty('--n', rows.length); box.dataset.n = rows.length;
    const cols = rows.map(({ id, e, v, pic, name, sub, you }) => {
      let c = had.get(id);
      if (!c) {
        c = document.createElement('article'); c.className = 'tc-col'; c.dataset.tcId = id;
        c.innerHTML = `<span class="pf-pd-img">${pic}<span class="cg-rank-badge" aria-hidden="true"></span>${view.edit ? `<button type="button" class="tc-edit" data-edit title="Edit rating" aria-label="${esc('Edit rating: ' + name)}">${icon('edit', 15)}</button>` : ''}</span>
          <div class="pf-pd-b"><span class="pf-pd-ring"></span><h3 class="pf-pd-t"${you ? '' : ' translate="no"'}>${esc(name)}</h3>${view.people ? '<p class="tc-gap"></p>' : ''}<p class="tc-sub">${esc(sub)}</p></div>`;
      }
      const rank = v == null ? 0 : 1 + vals.filter(x => x > v).length, badge = c.querySelector('.cg-rank-badge');
      c.className = 'tc-col' + (v != null ? mssTierCls(v, { dropped: e.status === 'dropped' }) : ' is-none') + (draft && mssShowId(draft.id) === mssShowId(id) && (!e._season || e._season === draft.season) ? ' is-editing' : '');
      c.style.setProperty('--f', v == null ? 0 : Math.max(0, (v - low) / (top - low || 1)).toFixed(4));
      badge.hidden = !rank; badge.textContent = rank || ''; badge.className = 'cg-rank-badge ' + (rank && rank <= 3 ? 'cg-rank-' + rank : 'cg-rank-other');
      c.querySelector('.pf-pd-ring').innerHTML = ringHTML(e, v);
      const gap = c.querySelector('.tc-gap'), d = you || v == null || mine == null ? null : v - mine;
      if (gap) { gap.className = 'tc-gap' + (d == null || Math.abs(d) < .5 ? '' : d > 0 ? ' is-up' : ' is-down');
        gap.textContent = d == null ? (you ? (by === FINAL ? 'Your score' : 'Your rating') : '') : Math.abs(d) < .5 ? 'In sync with you' : `${d > 0 ? '+' : '−'}${by === FINAL ? Math.abs(d).toFixed(2) : mssR1(Math.abs(d))} vs you`; }
      return c;
    });
    if (cols.some((c, i) => box.children[i] !== c) || box.children.length !== cols.length) {
      const f = document.activeElement;
      box.replaceChildren(...cols);
      if (f && box.contains(f)) f.focus({ preventScroll: true });
      if (!mssReducedMotion()) cols.forEach(c => { const a = was.get(c.dataset.tcId), z = c.getBoundingClientRect(); if (a && (Math.abs(a.left - z.left) > 1))
        c.animate([{ transform: `translate(${a.left - z.left}px, ${Math.abs(a.bottom - z.bottom) > 1 ? a.bottom - z.bottom : 0}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.9,.25,1)' }); });
    }
    backdrop(view.of || rows[0]?.e);
  }
  // behind them: the backdrop of the one in front
  async function backdrop(e) {
    const el = ov?.querySelector('.pf-fav-bg'); if (!el || !e || el.dataset.of === e.id) return;
    el.dataset.of = e.id;
    let u = null; try { u = await MSSBackdrop.url(e, el); } catch {}
    if (el.dataset.of !== e.id || !el.isConnected) return;
    u = safeURL(u || e.poster_url); if (!u) return el.classList.remove('in');
    const im = new Image(); im.onload = () => { if (el.dataset.of === e.id) { el.style.backgroundImage = `url("${u}")`; el.classList.add('in'); } }; im.src = u;
  }
  function open() { if (!ov && picks.length >= MIN) { leave(); show(titles()); } }
  function show(v) {
    if (ov) return;
    view = v; by = FINAL; opener = document.activeElement;
    ov = document.createElement('div'); ov.className = 'tc' + (view.people ? ' is-people' : '');
    ov.innerHTML = `<section class="tc-page" role="dialog" aria-modal="true" aria-labelledby="tcT" tabindex="-1"><div class="tc-in">
        <header class="tc-head">${view.pic ? `<span class="tc-head-p" aria-hidden="true">${view.pic}</span>` : ''}<div class="tc-head-t"><h2 class="lyr-title" id="tcT"${view.people ? ' translate="no"' : ''}>${esc(view.title)}</h2><p class="lyr-sub">${view.sub}</p></div>
          ${view.change ? `<button type="button" class="lc-btn" data-act="change">${icon('plus', 15)}<span>Change titles</span></button>` : ''}<button type="button" class="lyr-x" data-act="close" aria-label="Close">${icon('x', 18)}</button></header>
        <div class="tc-main"><div class="tc-by" role="group" aria-label="What the towers show"></div>
          <div class="tc-stage"><span class="pf-hc-art" aria-hidden="true"><span class="pf-fav-bg"></span></span><div class="tc-sky"></div></div></div>${view.more ? `<div class="tc-more">${view.more}</div>` : ''}
      </div></section>`;
    ov.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.by) { by = b.dataset.by; draw(); const c = ov.querySelector('.tc-chip[aria-pressed="true"]'); c?.focus({ preventScroll: true }); c?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }
      else if (b.dataset.act === 'close') away();
      else if (b.dataset.act === 'change') away(true);
      else if ('edit' in b.dataset) edit(b.closest('.tc-col').dataset.tcId, b);
    });
    document.body.append(ov);
    MSSDialog.bind(ov, () => away());
    history.pushState({ ...(history.state || {}), msfCmp: 1 }, '');      // the phone's Back closes the comparison, not the page. Before the popup pins the page: the browser keeps the place it had here
    MSSDialog.open(ov);
    draw();
  }
  let again = false;
  function away(change = false) { again = change; if (history.state?.msfCmp) history.back(); else shut(); }
  function shut() {
    if (!ov) return;
    const o = ov; ov = null; draft = null;
    MSSDialog.close(o); o.remove();
    if (again) start(); else { const b = view.back?.() || opener; picks = []; setTimeout(() => { if (!MSSDialog.top() && b?.isConnected) b.focus({ preventScroll: true }); }, 0); }
    again = false;
  }
  addEventListener('popstate', ev => { if (ov && !ev.state?.msfCmp && !ev.state?.mssPanel) shut(); });

  /* ── 3 · Edit rating ── */
  const catsOf = r => { const c = mssRatingCats(r); delete c._score; return c; };
  const scoreOf = (r, e) => Object.keys(catsOf(r)).length ? calcFinal({ ...catsOf(r), _media_type: e.ratings?._media_type, _eleven: r._eleven }, e.cat) : null;
  const same = (a, b) => { const k = o => JSON.stringify(Object.entries(catsOf(o)).map(([n, v]) => [n, Number(v)]).sort()); return k(a) === k(b); };
  async function edit(id, btn) {
    const e = entry(id); if (!e) return;
    await Promise.all([mssLoadScript('js/panel.js'), mssLoadScript('js/rate-form.js')]);
    if (!ov) return;
    if (!whole(e)) return form(id);
    // rated season by season: which one
    const ns = mssSeasonNums(e).filter(n => { const s = mssSeasonState(e, n); return s && !['queue', 'up_next'].includes(s.status); });
    if (ns.length === 1) return form(`${e.id}~s${ns[0]}`);
    MSSPopover.open(btn, { title: e.title, label: 'Which season?', subtitle: 'Which season?', items: ns.map(n => {
      const s = liveScore(mssSeasonCard(e, n));
      return { label: `Season ${n}` + (s != null ? ` · ${Number(s).toFixed(2)}` : ''), icon: 'layers', onSelect: () => ov && form(`${e.id}~s${n}`) }; }) });
  }
  const miniHTML = (e, v, key) => `<span class="tc-mini${v != null ? mssTierCls(v) : ''}" title="${esc(e.title)}">${posterHTML(e, '', '24px')}<span class="sr-only" translate="no">${esc(e.title)}: </span><b>${v == null ? '—' : text(e, key, v)}</b></span>`;
  function form(id) {
    const e = entry(id); if (!e || !ov) return;
    const R = { ...(e.ratings || {}) }, was = liveScore(e), others = picks.filter(p => mssShowId(p) !== mssShowId(id) || (mssSeasonOfId(p) && p !== id));
    draft = { id, season: e._season || 0, ratings: R };
    const body = document.createElement('div'); body.className = 'tc-form';
    body.innerHTML = `<div class="tc-now"><span class="tc-now-r"></span><div class="tc-now-t"><b>Your score</b><small></small></div><div class="tc-strip"></div></div><div class="tc-rf"></div>`;
    const rf = body.querySelector('.tc-rf'), changed = () => !same(R, e.ratings || {}), good = () => scoreOf(R, e) != null;
    const score = () => scoreOf(R, e) ?? (Object.keys(catsOf(R)).length ? null : was);
    // under each rating: what the others got for it
    const peers = () => rf.querySelectorAll('.rf-row').forEach(row => {
      if (row.querySelector('.tc-peers')) return;
      const p = document.createElement('div'); p.className = 'tc-peers';
      p.innerHTML = others.map(o => { const x = entry(o); return miniHTML(x, value(x, row.dataset.key), row.dataset.key); }).join('');
      row.append(p);
    });
    const paintNow = () => {
      const s = score();
      body.querySelector('.tc-now-r').innerHTML = mssRingHTML(s, 's', e.status === 'dropped');
      body.querySelector('.tc-now small').textContent = !changed() ? (was == null ? 'Not rated yet' : 'Change a rating to see it move') : !good() ? 'Rate at least one core rating' : was != null ? `Was ${Number(was).toFixed(2)}` : 'New rating';
      body.querySelector('.tc-strip').innerHTML = others.map(o => { const x = entry(o); return miniHTML(x, liveScore(x), FINAL); }).join('');
      peers(); draw();
      h?.setPrimary?.({ disabled: !changed() || !good() });
    };
    let h = null;
    h = MSSPanel.open({ kind: 'title', size: 'S', sheet: 'tall', title: e.title, subtitle: was == null ? 'Rate it' : 'Edit rating', poster: e.poster_url, backdrop: e, body,
      dirty: changed, footer: { primary: { label: 'Save rating', disabled: true, onClick: async () => {
        const undo = await save(id, R, body);
        draft = null; h.closeNow(); _libChanged(e._show || e); draw(); undo();
      } } },
      onClose: () => { if (draft?.ratings === R) { draft = null; draw(); } } });
    const lyr = body.closest('.lyr'); lyr?.classList.add('tc-lyr');
    lyr?.querySelectorAll('.lyr-title').forEach(t => t.setAttribute('translate', 'no'));      // a title's own name (“Your Name” is also a label)
    MSSRateForm.mount(rf, { cat: e.cat, isMovie: mssIsMovieEntry(e), genres: e.genres, ratings: R, onChange: paintNow });
    new MutationObserver(peers).observe(rf, { childList: true, subtree: true });      // the form draws itself again when a bonus rating is added
    paintNow();
  }
  // Saves the ratings on the entry as it is in the database now (another device may have changed it) → a function that says so
  async function save(id, R) {
    const e = entry(id), show = e._show || e, uid = show.user_id, cats = catsOf(R);
    const { data: fresh, error } = await sb.from('entries').select('id,status,ratings,final_score').eq('id', show.id).eq('user_id', uid).single();
    if (error) throw error;
    const before = { ...show, ratings: show.ratings, final_score: show.final_score };
    let undo;
    if (e._season) {
      const n = e._season, row = fresh.ratings?._seasons?.[n] || {}, keep = {};
      Object.keys(row.r || {}).forEach(k => { if (k.startsWith('_') && k !== '_imported' && k !== '_score') keep[k] = row.r[k]; });
      if (R._animEnabled) keep._animEnabled = true;
      await mssSaveSeason(show, n, { ratings: { ...keep, ...cats }, score: scoreOf(R, e) });
      undo = async () => { await mssSaveSeason(show, n, { ratings: row.r || {}, score: row.score ?? null }); };
    } else {
      const f = { ...show, ...fresh }, map = mssWatchRatingMap(f);
      map[mssRatingWatchOf(f)] = cats;
      const ratings = mssApplyWatchRatings(fresh.ratings, map, e.cat);
      if (R._animEnabled) ratings._animEnabled = true;
      const put = async u => { const d = await updateProgress(show.id, uid, u); show.ratings = d.ratings; show.final_score = d.final_score; };
      await put({ ratings, final_score: calcFinal(ratings, e.cat) ?? ratings._imported?.score ?? null });
      undo = () => put({ ratings: fresh.ratings, final_score: fresh.final_score });
    }
    return () => mssEntrySaved(show, { kind: 'rating', msg: 'Rating saved!', tx: mssTxCheck(show, before), undo: async () => { await undo(); _libChanged(show); draw(); } });
  }

  return { start, people: v => show({ ...v, people: true }) };
})();
