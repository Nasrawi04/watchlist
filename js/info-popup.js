/* ═══════════════════════════════════════════════════════════════
   info-popup.js — MSSInfo: adding a title to your library, and Discover

   A title itself opens in the title panel / page (title-view.js, MSSViews); the
   older names here lead there:
     MSSInfo.open(item) / MSSInfo.fromDiscover(item) → a TMDB title (MSSViews.openItem)
     MSSInfo.fromEntry(entry)                         → someone else's entry (MSSViews.open)

   What lives here:
     MSSInfo.addToLibrary(item, { status, extra, details, onAdded(entry) })
       the Add to Library panel: where it goes, what it is, its priority (Watchlist only), who can see it
     MSSInfo.quickAdd(item, { status }) → straight into your library: your Watchlist (Social → Recommendations),
                                   or Watched (Set up your folio's Top 5)
     A show with a new story every season (True Detective) asks first: the whole show, or just the seasons you pick —
                                   quickAdd opens the panel for it (the entry it returns then has _asked: the panel showed its own toast)
     MSSInfo.discover(entryOrItem, btn)
       a linked title opens its title page; an unlinked one searches TMDB and shows
       the "Which one is it?" picker

   Requires config.js, nav.js (tmdbFetch, TMDB_*, _tmdbSearch), db.js (quickCreate,
   getOwnEntryByTmdb, deleteEntry, getCurrentUser), panel.js (loaded when needed).
═══════════════════════════════════════════════════════════════ */

const INFO_POPUP_CONFIG = {
  addStatus: 'queue',      // where Add to Library starts (the panel lets you pick)
};

const MSSInfo = (() => {
  const detailCache = {};          // 'movie:123' → TMDB details (+ credits for movies)

  const isMovieType = t => t === 'movie';
  const entryIsMovie = e => e.cat === 'movies' || e.ratings?._media_type === 'movie';

  /* ── Category for a new library entry: Anime / Cartoons / Movie / TV ── */
  function guessCat(it, d) {
    const genreIds = (d?.genres || []).map(g => g.id).concat(it.genre_ids || []);
    const animated = genreIds.includes(16) || (it.genres || []).includes('Animation');
    if (animated) {
      const jp = (d?.origin_country || it.origin_country || []).includes('JP')
        || (d?.original_language || it.original_language) === 'ja';
      return jp ? 'anime' : 'cartoons';
    }
    return isMovieType(it.media_type) ? 'movies' : 'tv';
  }

  async function fetchDetails(it) {
    const key = `${it.media_type}:${it.tmdb_id}`;
    if (detailCache[key]) return detailCache[key];
    const extra = isMovieType(it.media_type) ? '&append_to_response=credits' : '';
    const res = await tmdbFetch(`${TMDB_BASE}/${it.media_type}/${it.tmdb_id}?language=en-US${extra}`);
    if (!res.ok) throw new Error('TMDB ' + res.status);
    return (detailCache[key] = await res.json());
  }

  // Builds the new-entry payload from TMDB details, or from the entry
  // being viewed when it isn't linked to TMDB. o: { status, cat, visibility } from the Add popup.
  function payloadFor(it, d, o = {}) {
    const movie = isMovieType(it.media_type), src = it.entry;
    const cat = o.cat || it.cat || guessCat(it, d), status = o.status || INFO_POPUP_CONFIG.addStatus, visibility = o.visibility || 'anyone';
    if (!d && src) {
      const r = src.ratings || {}, ratings = {};
      ['_season_breakdown', '_completion_year', '_media_type'].forEach(k => { if (r[k] != null) ratings[k] = r[k]; });
      return {
        title: src.title, cat, status, visibility, year: src.year || null,
        description: src.description || null, genres: src.genres || [], poster_url: src.poster_url || null,
        total_seasons: src.total_seasons || null, total_eps: src.total_eps || null,
        runtime_h: src.runtime_h || null, runtime_m: src.runtime_m || null,
        tmdb_id: src.tmdb_id || null, tmdb_type: src.tmdb_type || null, ratings,
      };
    }
    const payload = {
      title: it.title || (movie ? d?.title : d?.name),
      cat, status, visibility,
      year: it.year || ((movie ? d?.release_date : d?.first_air_date) || '').slice(0, 4) || null,
      description: d?.overview || it.overview || null,
      genres: d ? tmdbGenreNames(d.genres) : (it.genres || []),
      poster_url: d?.poster_path ? TMDB_FULL + d.poster_path : (it.poster_url || null),
      tmdb_id: Number(it.tmdb_id), tmdb_type: it.media_type,
    };
    if (movie) {
      payload.runtime_h = d?.runtime ? Math.floor(d.runtime / 60) : null;
      payload.runtime_m = d?.runtime ? d.runtime % 60 : null;
    } else if (d) {
      const aired = mssAired(d);                     // seasons / episodes that are out (not announced ones)
      payload.total_seasons = aired.seasons;
      payload.total_eps = aired.eps;
      payload.ratings = { _season_breakdown: aired.breakdown };
      if ((d.status === 'Ended' || d.status === 'Canceled') && d.last_air_date) payload.ratings._completion_year = d.last_air_date.slice(0, 4);
    }
    if (cat === 'anime' || cat === 'cartoons') payload.ratings = { ...(payload.ratings || {}), _media_type: it.media_type };
    return payload;
  }

  /* ── Add to Library: a popup — where it goes in your library, what it is, who can see it ──
     o: { status (where it starts), extra: { completed_date, season, episode } (the Diary), details, onAdded } */
  const ADD_WHERE = [
    ['queue', 'bookmark', 'Watchlist', 'Want to watch it'],
    ['up_next', 'skipForward', 'Up Next', 'Watching it soon'],
    ['watching', 'play', 'Watching', 'Started it'],
    ['completed', 'check', 'Watched', 'Finished it'],
    ['ongoing', 'clock', 'To Be Continued', 'Caught up — more to come', 'tv'],
  ];
  let addSt = null, addPanel = null;
  // The seasons of a show that's rated season by season ([1, 2, 3, 4]); [] for anything else
  async function seasonsOf(it, d) {
    if (it.media_type !== 'tv' || !it.tmdb_id || it._season) return [];
    const e = { title: it.title, tmdb_id: Number(it.tmdb_id), tmdb_type: 'tv', cat: 'tv', ratings: {} };
    if (!(await mssCheckAnthology(e))) return [];
    try { d = d || await fetchDetails({ media_type: 'tv', tmdb_id: it.tmdb_id }); } catch { return []; }
    e.ratings = { _anthology: true, _season_breakdown: mssAired(d).breakdown };
    const nums = mssAnthologyKind(e) === 'season' ? mssSeasonNums(e) : [];
    return nums.length > 1 ? nums : [];
  }
  async function addToLibrary(item, o = {}) {
    const user = window._navUser || await getCurrentUser();
    if (!user) { mssJoin('add titles to your library'); return; }
    const it = { ...item, media_type: item.media_type === 'movie' ? 'movie' : 'tv' };
    if (!(await MSSAge.guard(it.media_type, it.tmdb_id))) return;
    const d = o.details || it._details || null;
    addSt = { it, d, o, user, status: o.status || INFO_POPUP_CONFIG.addStatus, cat: it.cat || guessCat(it, d), seasons: [], pick: 'all', sel: new Set() };
    const st = addSt;
    await mssLoadScript('js/panel.js');
    const poster = d?.poster_path ? TMDB_IMG + d.poster_path : it.poster_url || it.entry?.poster_url || null;
    const h = MSSPanel.open({ size: 'S', kind: 'title', tallHero: true, poster, title: it.title || '', label: 'Add to Library',
      backdrop: it.tmdb_id ? { type: it.media_type, id: it.tmdb_id } : null, body: '<div id="mssAddBody"></div>',
      footer: { secondary: [{ label: 'Cancel', only: 'side', onClick: x => x.close() }], primary: { label: 'Add to Library', lead: icon('plus', 16), onClick: () => addGo() } },
      onClose: () => { if (addPanel === h) addPanel = null; if (!st.done) o.onCancel?.(); } });
    addPanel = h;
    renderAdd();
    // the whole show, or some of its seasons? (not from the Diary's "how far": that names the season)
    if (!o.extra?.episode) st.ask = seasonsOf(it, d).catch(() => []).then(s => { st.seasons = s; st.sel = new Set(s.slice(0, 1)); if (s.length && addSt === st) { if (st.status === 'ongoing') st.status = 'completed'; renderAdd(); } });
    // TMDB details fill in the poster / years / Anime-or-Cartoon guess once they arrive
    if (!d && it.tmdb_id) fetchDetails(it).then(x => {
      if (addSt?.it !== it) return;
      addSt.d = x; it._details = x;
      if (!it.cat) addSt.cat = guessCat(it, x);
      renderAdd();
    }).catch(() => {});
  }
  function renderAdd() {
    const { it, d } = addSt, movie = isMovieType(it.media_type), $ = id => document.getElementById(id);
    if (!addPanel) return;
    const sz = it._season ? mssSeasonItem({ ...it, id: it.tmdb_id, poster_url: '', year: '' }) : null;   // one season of an anthology: its poster and year
    const year = sz?.year || it.year || ((movie ? d?.release_date : d?.first_air_date) || '').slice(0, 4);
    addPanel.setTitle((it.title || d?.title || d?.name || '') + (it._season ? ` S${it._season}` : ''), ['Add to Library', movie ? 'Movie' : 'TV Show', year].filter(Boolean).join(' · '));
    addPanel.setPoster(sz?.poster_url ? sz.poster_url : d?.poster_path ? TMDB_IMG + d.poster_path : it.poster_url || it.entry?.poster_url || null);
    const vis = $('mssAddVis')?.value || 'anyone', prio = $('mssAddPrio') ? $('mssAddPrio').value : MSSPriority.DEFAULT;   // '' = cleared
    // where: the tiles of Add new entry (one per line, icon + hint); what it is: a segmented choice
    const where = ADD_WHERE.filter(w => (!w[4] || !movie) && !((it._season || addSt.seasons.length) && w[0] === 'ongoing')).map(([v, ic, l, h]) => { const on = addSt.status === v;
      return `<div class="lyr-choice${on ? ' is-on' : ''}"><button type="button" role="radio" class="lyr-choice-main" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-g="status" data-v="${v}">
        <span class="lyr-tile-ic" aria-hidden="true">${icon(ic, 17)}</span><span class="lyr-tile-txt"><b>${l}</b><small>${h}</small></span></button></div>`; }).join('');
    const S = addSt.seasons, one = addSt.pick === 'all';
    const which = !S.length ? '' : `<div class="lyr-sec"><h3 class="lyr-sec-h" id="mssAddSzL">What to add</h3>
        ${mssSegHTML({ labelledby: 'mssAddSzL', strong: true, value: addSt.pick, data: { g: 'pick' }, options: [['all', 'Whole show'], ['some', 'Pick seasons']] })}
        ${one ? '' : `<div class="add-szs" role="group" aria-label="Seasons to add">${S.map(n => `<button type="button" class="add-sz" data-g="sz" data-v="${n}" aria-pressed="${addSt.sel.has(n)}">Season ${n}</button>`).join('')}</div>`}
        <p class="add-sz-note" id="mssAddSzNote"></p></div>`;
    const day = typeof MSSWatchDay !== 'undefined' ? MSSWatchDay.raw('mssAddDay') : '';
    $('mssAddBody').innerHTML = `${which}
      <div class="lyr-sec"><h3 class="lyr-sec-h" id="mssAddWhereL">Where in your library</h3>
        <div class="lyr-choices is-tiles is-compact" role="radiogroup" aria-labelledby="mssAddWhereL">${where}</div></div>
      ${MSSWatchDay.html('mssAddDay', day)}
      <div class="lyr-sec"><h3 class="lyr-sec-h" id="mssAddCatL">What it is</h3>
        ${mssSegHTML({ labelledby: 'mssAddCatL', strong: true, value: addSt.cat, data: { g: 'cat' }, options: [[movie ? 'movies' : 'tv', movie ? 'Movie' : 'TV Show'], ['anime', 'Anime'], ['cartoons', 'Cartoon']] })}</div>
      <div class="lyr-sec" id="mssAddPrioSec"${addSt.status === 'queue' ? '' : ' hidden'}>${MSSPriority.pickerHTML('mssAddPrio', prio)}</div>
      <div class="lyr-sec">${mssTitleVisHTML('mssAddVis', vis)}</div>`;
    $('mssAddBody').onclick = ev => { const b = ev.target.closest('[data-g][data-v]'); if (b) addPick(b.dataset.g, b.dataset.v); };
    addNote();
    addDay();
  }
  // "When did you watch it?": finished titles only (not from the Diary, which knows the day; not several seasons at once)
  function addDay() { MSSWatchDay.show('mssAddDay', ['completed', 'ongoing'].includes(addSt.status) && !addSt.o.extra?.completed_date && !addSt.seasons.length); }
  // what those choices put in the library
  function addNote() {
    const el = document.getElementById('mssAddSzNote'); if (!el) return;
    const n = addSt.pick === 'all' ? addSt.seasons.length : addSt.sel.size, first = addSt.pick === 'all' ? addSt.seasons[0] : Math.min(...addSt.sel);
    el.textContent = !n ? 'Pick at least one season.' : n === 1 ? `Adds Season ${first}, with its own card in your Library.`
      : `Adds ${addSt.pick === 'all' ? 'all ' : ''}${n} seasons, each with its own card in your Library.` + (addSt.status === 'watching' || addSt.status === 'up_next' ? ` Season ${first} starts here; the others wait on your Watchlist.` : '');
  }
  function addPick(group, v) {
    if (!addSt) return;
    if (group === 'sz') {
      const n = Number(v), on = !addSt.sel.delete(n); if (on) addSt.sel.add(n);
      document.querySelector(`#mssAddBody [data-g="sz"][data-v="${n}"]`)?.setAttribute('aria-pressed', on);
      return addNote();
    }
    addSt[group] = v;
    if (group === 'pick') { renderAdd(); document.querySelector(`#mssAddBody [data-g="pick"][data-v="${v}"]`)?.focus({ preventScroll: true }); return; }
    addNote();
    document.querySelectorAll(`#mssAddBody [data-g="${group}"]`).forEach(b => {
      const on = b.dataset.v === v;
      b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; b.closest('.lyr-choice')?.classList.toggle('is-on', on);
    });
    if (group === 'status') addDay();
    if (group === 'status') { const p = document.getElementById('mssAddPrioSec'); if (p) p.hidden = v !== 'queue'; }   // a priority only on the Watchlist
  }
  function addClose() { addPanel?.closeNow(); }
  async function addGo() {
    const c = addSt;
    if (!c || c.busy) return;
    if (c.ask) { const had = c.seasons.length; c.busy = true; await c.ask; c.busy = false; if (c !== addSt || (!had && c.seasons.length)) return; }      // the question has only just appeared: answer it first
    const list = c.seasons.length ? c.pick === 'all' ? c.seasons : [...c.sel].sort((a, b) => a - b) : [];
    if (c.seasons.length && !list.length) { showToast('Pick at least one season.', 'err'); return; }
    const where = ADD_WHERE.find(w => w[0] === c.status)?.[2] || 'your library';
    if (!c.d && c.it.tmdb_id && !isMovieType(c.it.media_type)) { c.busy = true; c.d = await fetchDetails(c.it).catch(() => null); c.busy = false; if (c !== addSt) return; }   // its season sizes hadn't arrived
    const payload = payloadFor(c.it, c.d, { status: c.status, cat: c.cat, visibility: document.getElementById('mssAddVis')?.value });
    // From the Diary ("Add something for this day"): the day it was watched, and how far
    const x = c.o.extra || {};
    if (x.completed_date && (c.status === 'completed' || c.status === 'ongoing')) payload.completed_date = x.completed_date;
    else if (MSSWatchDay.day('mssAddDay')) payload.completed_date = MSSWatchDay.day('mssAddDay');
    if (x.episode && ['watching', 'paused', 'ongoing'].includes(c.status)) Object.assign(payload, { season: x.season, episode: x.episode });
    // Added from a friend's entry → let them know (notify_friend_queued)
    const src = c.it.entry, sn = c.it._season;
    if (src?.user_id && src.user_id !== c.user.id) {
      try { sessionStorage.setItem('mssQueuedFrom', JSON.stringify({ owner: src.user_id, entry: src.id, title: payload.title, t: Date.now() })); } catch {}
    }
    const whole = list.length && c.pick === 'all' && c.status === 'completed';      // every season watched: the show itself, marked Watched
    if (whole) payload.ratings = { ...(payload.ratings || {}), _anthology: true };
    c.busy = true;
    try {
      const one = list.length && !whole ? await addSeasons(c.it, list, { status: c.status, cat: c.cat, visibility: payload.visibility, completed_date: payload.completed_date || null, details: c.d })
        : sn ? await addSeason(c.it, sn, { status: c.status, cat: c.cat, visibility: payload.visibility, completed_date: payload.completed_date || null, details: c.d }) : null;
      const entry = one ? one.entry : await quickCreate(payload, c.user.id);
      if (typeof MSSHideFrom !== 'undefined' && !(await MSSHideFrom.commit('mssAddVis', entry.id))) showToast('Added — but who it’s hidden from didn’t save. Change it in Title Info.', 'err');
      const prio = c.status === 'queue' ? document.getElementById('mssAddPrio')?.value : null;
      c.done = true;
      addClose();
      if (prio) await MSSPriority.set(entry, prio).catch(err => { console.error('Watchlist priority:', err); showToast('Added — but its priority didn’t save. Set it from ⋯ Actions.', 'err'); });
      c.o.onAdded?.(entry);
      const name = list.length === 1 ? `“${payload.title} S${list[0]}”` : list.length ? `${list.length} seasons of “${payload.title}”` : `“${payload.title}${sn ? ` S${sn}` : ''}”`;
      showUndoToast(`Added ${name} to ${where}`, async () => {
        one ? await one.undo() : await deleteEntry(entry.id, c.user.id);
        c.o.onAdded?.(null); c.o.onUndo?.();
      });
    } catch (err) {
      c.busy = false;
      try { sessionStorage.removeItem('mssQueuedFrom'); } catch {}
      if (String(err?.message).startsWith('DUPLICATE:')) {
        const own = await getOwnEntryByTmdb(c.user.id, payload.tmdb_id, payload.tmdb_type, payload.title).catch(() => null);
        addClose();
        showToast('Already in your library.');
        if (own) c.o.onAdded?.(own);
      } else {
        console.error(err);
        showToast(isRateLimitError(err) ? RATE_LIMIT_MESSAGE : 'Could not add — try again.', 'err');
      }
    }
  }

  // Adds a TMDB title to your library without opening the popup — your Watchlist (Social → Recommendations),
  // or o.status (Set up your folio adds a Top 5 pick as Watched: 'completed')
  async function quickAdd(item, o = {}) {
    const user = window._navUser || await getCurrentUser();
    if (!user) { mssJoin('add titles to your Watchlist'); return null; }
    if (!(await MSSAge.guard(item.media_type === 'movie' ? 'movie' : 'tv', item.tmdb_id))) return null;
    let d = null;
    try { d = item.tmdb_id ? await fetchDetails(item) : null; } catch {}
    if (!o.status && (await seasonsOf(item, d).catch(() => [])).length) {      // the whole show, or some of its seasons?
      if (await getOwnEntryByTmdb(user.id, Number(item.tmdb_id), 'tv', item.title)) throw new Error('DUPLICATE: ' + item.title);
      return new Promise((ok, no) => addToLibrary(item, { details: d, onUndo: o.onUndo, onCancel: () => ok(null), onAdded: e => { if (e) ok({ ...e, _asked: true }); } }).catch(no));
    }
    return quickCreate(payloadFor(item, d, o), user.id);
  }

  /* One season of an anthology (True Detective S3) into your library; the show is added first when it isn't there.
     o: { status ('queue'), cat, visibility, completed_date, details } → { entry (the show), made, undo() } or null (a guest, too young, or
     that season is yours already: DUPLICATE) */
  async function addSeason(item, n, o = {}) {
    const user = window._navUser || await getCurrentUser();
    if (!user) { mssJoin('add titles to your Watchlist'); return null; }
    if (!(await MSSAge.guard('tv', item.tmdb_id))) return null;
    const status = o.status === 'ongoing' ? 'completed' : o.status || 'queue', patch = { status };
    if (status === 'completed' && o.completed_date) patch.completed_date = o.completed_date;
    let entry = await getOwnEntryByTmdb(user.id, Number(item.tmdb_id), 'tv', item.title), made = false;
    if (entry && mssSeasonState(entry, n)) throw new Error('DUPLICATE: ' + mssSeasonTitle(entry, n));
    if (!entry) {
      let d = o.details || null;
      if (!d) try { d = await fetchDetails({ media_type: 'tv', tmdb_id: item.tmdb_id }); } catch {}
      entry = await quickCreate({ ...payloadFor({ ...item, media_type: 'tv', year: '' }, d, { status: ['queue', 'up_next'].includes(status) ? status : 'queue', cat: o.cat, visibility: o.visibility }), season: n, episode: 0 }, user.id);
      made = true;
    }
    try { await mssSaveSeason(entry, n, patch); }
    catch (err) { if (made) await deleteEntry(entry.id, user.id).catch(() => {}); throw err; }
    return { entry, made, undo: async () => {
      if (made) return deleteEntry(entry.id, user.id);
      const { error } = await sb.rpc('remove_season', { p_entry: entry.id, p_season: n });
      if (error) throw error;
    } };
  }

  // Several seasons at once. Watching / Up Next: the first one, the others on the Watchlist (saved first, so the show ends on that one)
  async function addSeasons(item, nums, o = {}) {
    const line = ['watching', 'up_next'].includes(o.status), order = o.status === 'completed' ? nums : [...nums].reverse(), done = [];
    const undo = async () => { if (done[0]?.made) return done[0].undo(); for (const x of [...done].reverse()) await x.undo(); };
    try { for (const n of order) done.push(await addSeason(item, n, { ...o, status: line && n !== nums[0] ? 'queue' : o.status })); }
    catch (err) { await undo().catch(() => {}); throw err; }
    return { entry: done[done.length - 1].entry, made: done[0].made, undo };
  }

  /* ── Discover: linked → title page; unlinked → search + "Which one is it?" ── */
  async function discover(src, b) {
    if (!src) return;
    const tmdbId = src.tmdb_id, type = src.tmdb_type || src.media_type;
    if (tmdbId && (type === 'movie' || type === 'tv')) { goToTitle(type, tmdbId); return; }
    const label = b?.innerHTML;
    if (b) { b.disabled = true; b.innerHTML = 'Searching…'; }
    try {
      const want = (src.media_type === 'movie' || entryIsMovie(src)) ? 'movie' : 'tv';
      const results = (await _tmdbSearch(src.title)).slice()
        .sort((a, c) => (a.media_type === want ? 0 : 1) - (c.media_type === want ? 0 : 1));
      openPicker(results, src.title);
    } catch (err) {
      console.error(err);
      showToast('Error searching TMDB.', 'err');
    } finally {
      if (b) { b.disabled = false; b.innerHTML = label; }
    }
  }

  // "Which one is it?" — a side panel L (sheet on phones) with the TMDB matches as result rows
  let pickPanel = null;
  async function openPicker(results, entryTitle) {
    await mssLoadScript('js/panel.js');
    const rows = results.length ? `<ul class="lyr-rows">${results.map(r => {
      const movie = r.media_type === 'movie', year = ((movie ? r.release_date : r.first_air_date) || '').split('-')[0];
      return mssRowHTML({ img: r.poster_path ? TMDB_IMG + r.poster_path : null, title: (movie ? r.title : r.name) || '—', sub: (movie ? 'Movie' : 'TV Show') + (year ? ' · ' + year : ''),
        attrs: `onclick="MSSInfo._closePicker();goToTitle(${attrJSON(movie ? 'movie' : 'tv')}, ${Number(r.id)})"${MSSAge.attr(movie ? 'movie' : 'tv', r.id)}` });
    }).join('')}</ul>` : `<p class="lyr-rows-msg">No matches found on TMDB.</p>`;
    const h = MSSPanel.open({ size: 'L', kind: 'generic', title: 'Which one is it?', subtitle: `Matches for "${entryTitle}" — pick the right one`, body: rows,
      onClose: () => { if (pickPanel === h) pickPanel = null; } });
    pickPanel = h;
  }
  function closePicker() { pickPanel?.closeNow(); }

  /* ── The older ways in → the title panel / page (title-view.js) ── */
  const fromDiscover = x => MSSViews.openItem({ ...x, tmdb_id: x.tmdb_id || x.id });
  const fromEntry = e => MSSViews.open(e, {});

  return { open: fromDiscover, fromDiscover, fromEntry, discover, quickAdd, seasonsOf, addSeason, addToLibrary, _closePicker: closePicker };
})();
