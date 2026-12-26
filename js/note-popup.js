/* ═══════════════════════════════════════════════════════════════
   note-popup.js — note cards, the featured note and the pinned note (Notes redesign)

   One card for every note list — the Notes page (Mine, Friends, Community), the Notes tab on
   profile.html / profile-view.html and a title page's Community notes:

     MSSNote.cardHTML(note, { open, counts, blur, author, react: { mine, fn }, replies })
       → the nc-card: poster, title + year, score, "Watched … · genres" + Spoiler, 3 lines of the
         note, words · 👍 · 👎 (or live buttons) and Read →
       open: JS run on click / Enter · counts: { like, dislike } · blur: someone else's spoiler
       author: { username, avatar_url } (Friends / Community) · react: live like / dislike, and Save on someone else's —
       mine ('like' | 'dislike' | undefined) and fn(entryId, isLike) · replies: fn(entryId, username)
     MSSNote.featuredHTML(entry, { open, pinned, blur }) → the big note over the title's backdrop
       (the Library's Watching card look), with the Edit page's score ring
     MSSNote.featured(list, pinId) → the entry to feature: the pinned one, else the latest
     MSSNote.reactionCounts(entryIds) → { entryId: { like, dislike } }
     MSSNote.pinnedId(userId) / setPin(entry | null) / pinOrAsk(entry) → one pinned note per person
       (profiles.pinned_note_id, sql/123; this device until it runs). 'mss:notepin' fires on a change.
     MSSNote.more(n) → the View more button (20 at a time) · MSSNote.PAGE
     A note for every watch (msf-v257): cardHTML / featuredHTML take watches — mssNoteWatches(…)[id], the
       title's notes oldest watch first. 2+ → still one card, the latest note showing, and a First Watch ·
       Third Watch … switch inside it (tap, ← →, or swipe the card sideways on a phone).
       MSSNote.watchSel(id) → the watch picked on its card (the title panel opens on it).

   Small helpers: MSSNote.words · date · watchedDate · newer · rpc · readMins
   Styles: nc-* and nf-* in style.css. A note is read and written in the title's panel / page (title-view.js).
═══════════════════════════════════════════════════════════════ */

const MSSNote = (() => {
  const esc = s => escHTML(s == null ? '' : String(s));
  const PAGE = 20;
  /* ── Helpers ── */
  const words = t => MSSRich.plain(t).trim().split(/\s+/).filter(Boolean).length;     // markers (**, > …) aren't words
  const readMins = t => Math.max(1, Math.round(words(t) / 220));
  // Date the title was watched (finished), falling back to when it was added
  const watchedDate = e => e.completed_date || e.created_at || e.updated_at;
  // Newest first: the watched day, then the exact moment it was marked watched (completed_at), so notes
  // from the same day keep the order they were saved in (owner, 6 Dec 2026)
  const at = e => new Date(e.completed_at || e.created_at || 0);
  const newer = (a, b) => (new Date(watchedDate(b) || 0) - new Date(watchedDate(a) || 0)) || (at(b) - at(a));
  // Community notes (sql/160 adds completed_at): the _v2 function, the old one until 160 has run
  async function rpc(name, args) {
    const r = await sb.rpc(name + '_v2', args);
    if (!r.error || (r.error.code !== 'PGRST202' && r.error.code !== '42883')) return r;
    const old = await sb.rpc(name, args), rows = old.data || [];
    if (old.error || !rows.length) return old;
    // the old functions have no completed_at: read it from the entries (all public notes, so readable)
    const { data: when } = await sb.from('entries').select('id, completed_date, completed_at').in('id', rows.map(n => n.entry_id)).then(x => x, () => ({}));
    const by = {}; (when || []).forEach(w => { by[w.id] = w; });
    rows.forEach(n => { const w = by[n.entry_id]; if (w) { n.completed_at = w.completed_at; n.completed_date = w.completed_date; } });
    return old;
  }
  // the notes' status (the community functions don't return it): a dropped title's note is tagged Dropped.
  // All public notes, so their entries can be read. Changes the notes in place; a failed read leaves them untagged.
  async function withStatus(notes) {
    const ids = (notes || []).filter(n => n.entry_id && n.status === undefined).map(n => n.entry_id);
    for (let i = 0; i < ids.length; i += 300) {
      const { data } = await sb.from('entries').select('id, status').in('id', ids.slice(i, i + 300)).then(r => r, () => ({}));
      const by = {}; (data || []).forEach(x => { by[x.id] = x.status; });
      notes.forEach(n => { if (by[n.entry_id]) n.status = by[n.entry_id]; });
    }
    return notes;
  }
  const has = e => !!(e && e.notes && String(e.notes).trim());
  function date(d, withDay) {
    if (!d) return '';
    const dt = new Date(String(d).length <= 10 ? d + 'T12:00:00' : d);
    return isNaN(dt) ? '' : dt.toLocaleDateString(MSSI18n.locale, withDay ? { day: 'numeric', month: 'short', year: 'numeric' } : { month: 'short', year: 'numeric' });
  }
  // the card's few lines — CSS clamps them to three; the full note is in the panel
  const excerpt = t => { const w = MSSRich.plain(t).trim().split(/\s+/); return w.length > 70 ? w.slice(0, 70).join(' ') + '…' : w.join(' '); };
  const year = n => String(n.year || '').slice(0, 4);
  function poster(n, cls) {
    const u = safeURL(n.poster_url);
    return `<div class="${cls}" aria-hidden="true">${u ? `<img src="${u}" loading="lazy" alt="" data-letter="${esc((n.title || '?')[0])}" onerror="mssImgError(this)">` : esc((n.title || '?')[0].toUpperCase())}</div>`;
  }
  const avatar = p => { const u = safeURL(p?.avatar_url); return `<span class="snote-avatar">${u ? `<img src="${u}" alt="" loading="lazy">` : esc((p?.username || '?')[0].toUpperCase())}</span>`; };
  const enterKey = `onkeydown="if((event.key==='Enter'||event.key===' ')&&event.target===this){event.preventDefault();this.click()}"`;

  async function reactionCounts(ids) {
    const out = {};
    if (!ids.length) return out;
    const { data } = await sb.from('note_reactions').select('entry_id, is_like').in('entry_id', ids);
    (data || []).forEach(r => {
      const c = out[r.entry_id] ||= { like: 0, dislike: 0 };
      if (r.is_like) c.like++; else c.dislike++;
    });
    return out;
  }

  /* ── A note for every watch (msf-v257): one card, a switch between its watches ──
     ws: [{ watch, notes, spoiler, at, current }] oldest first; the current (latest) note is showing.
     Every watch's few lines are in the card already (hidden but one) — switching is instant, spoilers stay blurred. */
  const sel = {};                                         // entry id → the watch picked on its card
  const watchSel = id => sel[id] ?? null;
  function switchHTML(ws, id, big) {
    const short = ws.length > 3;                          // 4+ watches: 1st · 2nd · 3rd · 4th (full name on hover)
    return `<div class="nw-switch${big ? ' is-big' : ''}" role="tablist" aria-label="Reviews by watch" onclick="event.stopPropagation()" onkeydown="MSSNote._watchKey(event)">
      ${ws.map((x, i) => `<button type="button" role="tab" class="nw-tab" data-wi="${i}" data-watch="${x.watch}" aria-selected="${!!x.current}" tabindex="${x.current ? 0 : -1}"
        title="${esc(mssWatchLabel(x.watch))}${x.current ? ' · latest' : ''}" onclick="MSSNote._pickWatch(this)">${x.current ? '<i class="nw-dot" aria-hidden="true"></i>' : ''}${esc(short ? mssWatchLabel(x.watch, true) : mssWatchLabel(x.watch))}</button>`).join('')}
    </div>`;
  }
  function watchTexts(ws, id, n, cls, blur) {
    return `<div class="nw-texts">${ws.map((x, i) => {
      const p = `<p class="${cls}" translate="no">${esc(excerpt(x.notes))}</p>`;
      return `<div class="nw-text" data-wi="${i}" data-words="${words(x.notes)}" data-sp="${x.spoiler ? 1 : 0}"${x.current ? '' : ' hidden'}>${blur && x.spoiler ? mssSpoilerHTML(p, { compact: true, id: `${id}:${x.watch}`, e: n }) : p}</div>`;
    }).join('')}</div>`;
  }
  // show watch i on this card
  function show(card, i, dir) {
    const tabs = [...card.querySelectorAll('.nw-tab')], tab = tabs[i];
    if (!tab || tab.getAttribute('aria-selected') === 'true') return;
    const from = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    card.querySelectorAll('.nw-text').forEach(el => {
      const on = Number(el.dataset.wi) === i;
      el.hidden = !on;
      if (on) {
        el.classList.remove('nw-in-l', 'nw-in-r'); void el.offsetWidth;            // replay the slide
        el.classList.add((dir ?? (i > from ? 1 : -1)) > 0 ? 'nw-in-r' : 'nw-in-l');
        const w = Number(el.dataset.words) || 0;
        card.querySelectorAll('[data-nw-words]').forEach(b => { b.textContent = w; });
        card.querySelectorAll('[data-nw-wl]').forEach(b => { b.textContent = w === 1 ? 'word' : 'words'; });
        const sp = card.querySelector('.nw-sp'); if (sp) sp.hidden = el.dataset.sp !== '1';
      }
    });
    // remember it for the title panel (the latest one is what opens anyway)
    if (card.dataset.nid) { if (tab.querySelector('.nw-dot')) delete sel[card.dataset.nid]; else sel[card.dataset.nid] = Number(tab.dataset.watch); }
    card.dispatchEvent(new CustomEvent('nw:pick', { bubbles: true, detail: { watch: Number(tab.dataset.watch) } }));
  }
  const cardOf = el => el.closest('.nc-card, .nf-card, .nw-host');
  function _pickWatch(tab) { const c = cardOf(tab); if (c) show(c, Number(tab.dataset.wi)); }
  function _watchKey(ev) {
    const k = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[ev.key]; if (!k) return;
    ev.preventDefault(); ev.stopPropagation();
    const c = cardOf(ev.target), tabs = [...c.querySelectorAll('.nw-tab')];
    const at = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
    const i = Math.max(0, Math.min(tabs.length - 1, at + k));
    show(c, i, k); tabs[i].focus();
  }
  // Phones: swipe a card sideways for the watch before / after (a swipe never opens the card)
  let sw = null;
  document.addEventListener('touchstart', ev => {
    const c = ev.target.closest?.('.has-watches'); if (!c || ev.touches.length !== 1 || ev.target.closest('.nw-switch, button, a')) { sw = null; return; }
    sw = { c, x: ev.touches[0].clientX, y: ev.touches[0].clientY };
  }, { passive: true });
  document.addEventListener('touchend', ev => {
    if (!sw) return;
    const t = ev.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y, c = sw.c; sw = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const tabs = [...c.querySelectorAll('.nw-tab')], at = tabs.findIndex(x => x.getAttribute('aria-selected') === 'true');
    const i = at + (dx < 0 ? 1 : -1);
    if (i < 0 || i >= tabs.length) return;
    show(c, i, dx < 0 ? 1 : -1);
    c._nwSwiped = Date.now();
  }, { passive: true });
  document.addEventListener('click', ev => {             // the tap that ends a swipe isn't a click on the card
    const c = ev.target.closest?.('.has-watches');
    if (c && c._nwSwiped && Date.now() - c._nwSwiped < 400) { ev.stopPropagation(); ev.preventDefault(); }
  }, true);

  /* ── The card ── */
  function cardHTML(n, { open = '', counts, blur, author, react, replies, watches, watchTag, watchCurrent } = {}) {
    const id = n.entry_id || n.id, ws = watches?.length > 1 ? watches : null, w = words(n.notes), sp = mssIsSpoiler(n);
    // one watch's note (cardsHTML): its watch on the card, its own score (the latest one on the current note's card)
    const tagged = watchTag != null, spId = tagged && !watchCurrent ? `${id}:${watchTag}` : id;
    const sc = tagged ? (mssScoreAtWatch(n, watchTag) ?? (watchCurrent && mssRewatchCount(n) < 2 ? liveScore(n) : null)) : liveScore(n);
    // a dropped title's note (owner, 17 Dec 2026): tagged Dropped — often the why — instead of "Watched <day>"
    const drop = n.status === 'dropped';
    const meta = [!drop && (n.completed_date || n.created_at) ? `${n._nwWritten ? 'Written' : 'Watched'} ${date(watchedDate(n), true)}` : '', mssGenreList(n.genres).slice(0, 2).join(', ')].filter(Boolean).join(' · ');
    const text = ws ? watchTexts(ws, id, n, 'nc-excerpt', blur) : `<p class="nc-excerpt" translate="no">${esc(excerpt(n.notes))}</p>`;
    // someone else's note on a title above your age limit is left out (088)
    const age = n.user_id && n.user_id !== window._navUser?.id ? MSSAge.attr(n.tmdb_type, n.tmdb_id, true) : '';
    const c = react ? { like: Number(n.like_count) || 0, dislike: Number(n.dislike_count) || 0 } : counts || { like: 0, dislike: 0 };
    const btn = like => { const on = react.mine === (like ? 'like' : 'dislike'), k = like ? c.like : c.dislike;
      return `<button type="button" class="snote-react-btn ${on ? (like ? 'active-like' : 'active-dislike') : ''}"${like ? ' data-like' : ''} aria-label="${like ? 'Like' : 'Dislike'}: ${k}" aria-pressed="${on}" onclick="event.stopPropagation();${react.fn}(${attrJSON(id)}, ${like})">${icon(like ? (on ? 'thumbsUpFilled' : 'thumbsUp') : (on ? 'thumbsDownFilled' : 'thumbsDown'), 14)} <span>${k}</span></button>`; };
    const stats = react
      ? `<span class="nc-reacts">${btn(true)}${btn(false)}${MSSSaves.btnHTML('note', id, n.user_id, { cls: 'snote-react-btn' })}${replies ? `<button type="button" class="snote-react-btn" onclick='event.stopPropagation();${replies}(${attrJSON(id)}, ${attrJSON(n.username || '')})'>${icon('reply', 14)} Replies</button>` : ''}</span>`
      : `<span class="nc-count" aria-label="${c.like} likes, ${c.dislike} dislikes">${icon('thumbsUp', 13)}<b>${c.like}</b>${icon('thumbsDown', 13)}<b>${c.dislike}</b></span>`;
    const by = author ? `<div class="nc-author">${avatar(author)}<span translate="no">@${esc(author.username || 'user')}</span></div>` : '';
    return `<article class="nc-card${ws ? ' has-watches' : ''}" onclick="${open}" role="button" tabindex="0" ${enterKey} aria-label="Read ${author ? '@' + esc(author.username || 'user') + '’s' : 'the'} ${tagged ? esc(mssWatchLabel(watchTag)) + ' ' : ''}review of ${esc(n.title)}"${react ? ' data-dbl-like' : ''}${age}${ws ? ` data-nid="${esc(id)}"` : ''}${tagged ? ` data-watch="${watchTag}"` : ''}>
      ${poster(n, 'nc-poster')}
      <div class="nc-main">
        ${by}
        <div class="nc-top"><h3 class="nc-title" translate="no">${esc(n.title)}${year(n) ? ` <span class="nc-year">${year(n)}</span>` : ''}</h3>${mssScoreHTML(sc, { cls: 'nc-score' })}</div>
        <div class="nc-meta">${drop ? mssDroppedTagHTML(n, false) : ''}${tagged ? `<span class="nc-watch">${icon('refresh', 11)}${esc(mssWatchLabel(watchTag))}</span>` : ''}${meta ? `<span>${esc(meta)}</span>` : ''}${ws ? `<span class="nw-sp"${sp ? '' : ' hidden'}>${mssSpoilerTag(n)}</span>` : sp ? mssSpoilerTag(n) : ''}</div>
        ${ws ? switchHTML(ws, id) + text : blur && sp ? mssSpoilerHTML(text, { compact: true, id: spId, e: n }) : text}
        <div class="nc-foot"><span class="nc-stats"><span class="nc-words"><b data-nw-words>${w}</b> <span data-nw-wl>${w === 1 ? 'word' : 'words'}</span></span>${stats}</span><span class="nc-read" aria-hidden="true">Read →</span></div>
      </div>
    </article>`;
  }

  /* A note for every watch, each its own card (msf-v262): the Notes page, friends' notes and profile Notes tabs.
     o.watches — mssNoteWatches(…)[id] (2+ notes): one card per watch, latest first, each labelled with its real
     watch (First Watch, Third Watch …) and showing that watch's own rating. One note on a rewatched title → its
     watch on the card. o.skipCurrent: leave out the latest note (it's the featured card above). Opening a card
     opens the title panel on that watch. */
  function cardsHTML(n, o = {}) {
    const id = n.entry_id || n.id, ws = o.watches?.length > 1 ? o.watches : null;
    const go = w => `MSSNote._sel(${attrJSON(id)}, ${w == null ? 'null' : Number(w)});${o.open || ''}`;
    if (!ws) {
      if (o.skipCurrent) return '';
      const tag = mssRewatchCount(n) > 1 ? mssNoteWatchOf(n) : null;
      return cardHTML(n, { ...o, watches: null, watchTag: tag, watchCurrent: true, open: go(null) });
    }
    return [...ws].reverse().filter(x => !(o.skipCurrent && x.current)).map(x => cardHTML(
      { ...n, notes: x.notes, ratings: { ...(n.ratings || {}), _notes_spoiler: !!x.spoiler } },
      { ...o, watches: null, watchTag: x.watch, watchCurrent: !!x.current, open: go(x.current ? null : x.watch) })).join('');
  }
  /* Every watch's note as its own item (msf-v267) — sorted, filtered and searched one by one, so each sits by the day
     you watched it: days = mssWatchDays(…) (your Diary). Without a Diary day (a friend's, or a watch with no date) the
     latest watch keeps the title's Watched on and an earlier one goes by when its note was written (_nwWritten).
     Items keep the title's id; _nw = its watch (null: a title watched once), _nwCurrent = the title's current note. */
  function watchItems(list, watches, days) {
    const out = [];
    (list || []).forEach(e => {
      const ws = watches?.[e.id], d = days?.[e.id] || {}, n = mssRewatchCount(e);
      const last = e.status === 'completed' || e.status === 'ongoing' ? n : n - 1;
      const item = (w, x) => {
        const day = d[w], own = day?.date || (w === last ? e.completed_date : null);
        const written = x.at ? String(x.at).slice(0, 10) : null;
        return { ...e, notes: x.notes, ratings: { ...(e.ratings || {}), _notes_spoiler: !!x.spoiler }, _nw: w, _nwCurrent: !!x.current,
          completed_date: own || written || e.completed_date, completed_at: day?.at || (own ? (w === last ? e.completed_at : null) : x.at || null), _nwWritten: !own && !!written };
      };
      if (ws?.length > 1) ws.forEach(x => out.push(item(x.watch, x)));
      else if (n > 1) out.push(item(mssNoteWatchOf(e), { notes: e.notes, spoiler: mssIsSpoiler(e), at: e.updated_at, current: true }));
      else out.push(e);
    });
    return out;
  }
  // one item's card (watchItems): its watch on it; opening it opens the title panel on that watch
  function itemHTML(it, o = {}) {
    const id = it.entry_id || it.id, cur = it._nw == null || it._nwCurrent;
    return cardHTML(it, { ...o, watches: null, watchTag: it._nw ?? null, watchCurrent: cur,
      open: `MSSNote._sel(${attrJSON(id)}, ${cur ? 'null' : Number(it._nw)});${o.open || ''}` });
  }
  // an item's own score: its watch's rating (sorting and the score filter)
  const itemScore = it => it._nw != null ? mssScoreAtWatch(it, it._nw) : liveScore(it);
  // the featured note's item (left out of the grid below it)
  const isFeatured = (it, top) => !!top && it.id === top.id && (top._nw != null ? it._nw === top._nw : (it._nw == null || it._nwCurrent));
  // the watch a card opens on (the title panel reads it with watchSel)
  function _sel(id, w) { if (w == null) delete sel[id]; else sel[id] = Number(w); }
  // how many notes these titles hold, every watch's counted
  const noteCount = (list, watches) => list.reduce((t, e) => t + (watches?.[e.entry_id || e.id]?.length || 1), 0);

  /* ── The featured note: pinned, else the latest (owner: the Library's Watching card look, the Edit page's ring) ── */
  const featured = (list, pinId) => (pinId && list.find(e => e.id === pinId && has(e)))
    || [...list].filter(has).sort(newer)[0] || null;
  function featuredHTML(e, { open = '', pinned, blur, watches } = {}) {
    const ws = watches?.length > 1 ? watches : null, w = words(e.notes), s = itemScore(e), sp = mssIsSpoiler(e);
    const bd = e.tmdb_id || e.ratings?._backdrop ? MSSBackdrop.key(e) : '', art = safeURL(e.poster_url) ? safeURL(e.poster_url).replace(/\/(w\d+|original)\//, '/w342/') : '';
    const frame = MSSBackdrop.style(e, false, 'big');
    const text = ws ? watchTexts(ws, e.id, e, 'nf-text', blur) : `<p class="nf-text" translate="no">${esc(excerpt(e.notes))}</p>`;
    const ring = s != null && typeof MSSViews !== 'undefined' ? MSSViews.ring(s, '', e.status === 'dropped') : s != null ? mssScoreHTML(s, { cls: 'nf-score' }) : '';
    return `<article class="nf-card${ws ? ' has-watches' : ''}" onclick="${open}" role="button" tabindex="0" ${enterKey} aria-label="Read the ${pinned ? 'pinned' : 'latest'} review of ${esc(e.title)}"${ws ? ` data-nid="${esc(e.id)}"` : ''}>
      ${bd || art ? `<span class="msf-row__art nf-art${bd ? ' is-bd' : ''}"${bd ? ` data-bd="${esc(bd)}"` : ''}${art ? ` data-poster="${esc(art)}"` : ''}${!bd && art ? ` style="background-image:url('${art}')"` : frame ? ` style="${esc(frame)}"` : ''} aria-hidden="true"></span>` : ''}
      <span class="nf-shade" aria-hidden="true"></span>
      ${poster(e, 'nf-poster')}
      <div class="nf-body">
        <p class="nf-label">${pinned ? `${icon('pin', 11)} Pinned review` : 'Latest review'}${!ws && mssRewatchCount(e) > 1 ? ` · ${esc(mssWatchLabel(e._nw ?? mssNoteWatchOf(e)))}` : ''}${watchedDate(e) ? ` · ${esc(date(watchedDate(e), true))}` : ''}</p>
        <h2 class="nf-title" translate="no">${esc(e.title)}</h2>
        ${ws ? switchHTML(ws, e.id, true) + text : blur && sp ? mssSpoilerHTML(text, { compact: true, id: e.id, e }) : text}
        <span class="nf-link">Read the full review · <span data-nw-words>${w}</span> <span data-nw-wl>${w === 1 ? 'word' : 'words'}</span> <span aria-hidden="true">→</span></span>
      </div>
      ${ring ? `<div class="nf-ring">${ring}</div>` : ''}
    </article>`;
  }

  /* ── View more: 20 at a time ── */
  const more = (left, fn) => left > 0 ? `<div class="nc-more"><button type="button" class="btn-secondary nc-more-btn" onclick="${fn}">View more <span class="nc-more-n">${left} more</span></button></div>` : '';

  /* ── The pinned note: one per person (profiles.pinned_note_id, sql/123 — this device until it runs) ──
     A rewatched title has a note per watch: which one is pinned is profiles.pinned_note_watch (sql/170, msf-v268;
     NULL = the title's current note). Until 170 runs, the watch is kept on this device. */
  const pins = {}, LOCAL = uid => 'msf_pinned_note_' + uid, LOCALW = uid => 'msf_pinned_note_w_' + uid;
  const local = uid => { try { return localStorage.getItem(LOCAL(uid)) || null; } catch { return null; } };
  const localW = (uid, id) => { try { const x = JSON.parse(localStorage.getItem(LOCALW(uid)) || 'null'); return x && x.id === id ? Number(x.w) || null : null; } catch { return null; } };
  const noCol = err => /pinned_note_watch/.test(err?.message || '') || err?.code === '42703' || err?.code === 'PGRST204';
  // { id, watch } — watch null: the title's current note
  function pinInfo(uid) {
    if (!uid) return Promise.resolve({ id: null, watch: null });
    const me = uid === window._navUser?.id;
    return pins[uid] ||= (async () => {
      let r = await sb.from('profiles').select('pinned_note_id, pinned_note_watch').eq('id', uid).maybeSingle();
      if (r.error && noCol(r.error)) r = await sb.from('profiles').select('pinned_note_id').eq('id', uid).maybeSingle();
      if (r.error) { const id = me ? local(uid) : null; return { id, watch: me ? localW(uid, id) : null }; }
      const id = r.data?.pinned_note_id || null;
      return { id, watch: Number(r.data?.pinned_note_watch) || (me ? localW(uid, id) : null) };
    })().catch(() => ({ id: null, watch: null }));
  }
  const pinnedId = uid => pinInfo(uid).then(x => x.id);
  async function setPin(e, watch) {
    const uid = window._navUser?.id || (await getCurrentUser())?.id; if (!uid) return;
    const id = e ? e.id : null, w = id && watch ? Number(watch) : null;
    let { error } = await sb.from('profiles').update({ pinned_note_id: id, pinned_note_watch: w }).eq('id', uid);
    if (error && noCol(error)) {                                                       // sql/170 not run yet: the watch on this device
      ({ error } = await sb.from('profiles').update({ pinned_note_id: id }).eq('id', uid));
      try { w ? localStorage.setItem(LOCALW(uid), JSON.stringify({ id, w })) : localStorage.removeItem(LOCALW(uid)); } catch {}
    }
    if (error) { try { id ? localStorage.setItem(LOCAL(uid), id) : localStorage.removeItem(LOCAL(uid)); } catch {} }   // sql/123 not run yet
    pins[uid] = Promise.resolve({ id, watch: w });
    document.dispatchEvent(new CustomEvent('mss:notepin', { detail: { id, watch: w } }));
  }
  /* Pin a note. A title with a note on more than one watch → asks which one (o.prefer: the watch showing, offered
     first); another title's note already pinned → asks which one stays. */
  async function pinOrAsk(e, o = {}) {
    const uid = window._navUser?.id;
    let watch = o.watch ?? null;
    const notes = typeof mssNoteWatchMap === 'function' ? await mssNoteWatchMap(e).catch(() => ({})) : {};
    const ws = Object.keys(notes).map(Number).sort((a, b) => b - a);
    if (watch == null && ws.length > 1) {
      const first = ws.includes(Number(o.prefer)) ? Number(o.prefer) : ws[0], order = [first, ...ws.filter(w => w !== first)];
      const pick = await showConfirm({ title: 'Which review do you want to pin?', danger: false, iconName: 'pin', confirmText: 'Pin this review', cancelText: 'Cancel',
        message: `You reviewed ${ws.length} watches of ${e.title || 'this title'}.`,
        choices: order.map(w => [String(w), mssWatchLabel(w) + (notes[w].current ? ' · latest review' : ''), excerpt(notes[w].notes).slice(0, 90)]) });
      if (!pick) return false;
      watch = Number(pick);
    }
    const pin = watch != null && notes[watch] && !notes[watch].current ? watch : (ws.length > 1 && watch != null ? watch : null);
    const cur = await pinInfo(uid);
    if (cur.id && cur.id !== e.id) {
      const { data: old } = await sb.from('entries').select('title, notes, note_visibility').eq('id', cur).maybeSingle();
      // a Friends / Private note's text lives elsewhere (069), so its entries.notes is empty
      if (old && (has(old) || old.note_visibility !== 'anyone') && !(await showConfirm({ title: `Pin ${e.title || 'this review'} instead?`, danger: false, iconName: 'pin',
        message: `Your review of ${old.title || 'another title'} is pinned now. Only one review can be pinned at a time.`,
        confirmText: `Pin ${e.title || 'this review'}`, cancelText: `Keep ${old.title || 'the current pin'}` }))) return false;
    }
    await setPin(e, pin);
    showToast(`${pin ? mssWatchLabel(pin) + ' review' : 'Review'} pinned. It’s at the top of your Reviews.`);
    return true;
  }
  // a note's text was deleted: it can't stay pinned
  async function unpinIfGone(e) {
    if (!has(e) && (await pinnedId(window._navUser?.id)) === e.id) await setPin(null);
  }
  /* The featured note as an item (msf-v268): the pinned watch's note when one is pinned, else the title's current
     note — o.watches / o.days as for watchItems. pin: { id, watch } or an id. */
  function featuredItem(list, pin, o = {}) {
    const pid = pin && typeof pin === 'object' ? pin.id : pin, pw = pin && typeof pin === 'object' ? pin.watch : null;
    const e = featured(list, pid);
    if (!e) return null;
    const its = watchItems([e], o.watches, o.days);
    return (e.id === pid && pw && its.find(x => x._nw === pw)) || its.find(x => x._nw == null || x._nwCurrent) || e;
  }

  return { watchItems, itemHTML, itemScore, isFeatured, featuredItem, pinInfo, cardHTML, featuredHTML, featured, reactionCounts, more, PAGE, pinnedId, setPin, pinOrAsk, unpinIfGone, words, readMins, date, watchedDate, newer, rpc, withStatus,
    switchHTML, watchSel, _pickWatch, _watchKey, cardsHTML, _sel, noteCount };
})();
