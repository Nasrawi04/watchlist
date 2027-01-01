/* ══════════════════════════════════════════
   db.js — Async Supabase data layer
   All functions require `sb` from config.js
══════════════════════════════════════════ */

/* ── Every row, however many ──
   The database gives at most 1,000 rows an answer: this asks again until it has them all. ask() → a fresh request in a fixed
   order that ends with a unique column (rows saved in the same second would be skipped or doubled without it). Throws if one fails. */
async function mssAllRows(ask) {
  const rows = [];
  for (;;) {
    const { data, error } = await ask().range(rows.length, rows.length + 999);
    if (error) throw error;
    rows.push(...(data || []));
    if ((data || []).length < 1000) return rows;
  }
}

/* ── Fetch entries ── */
/* Friends / Private notes (069) aren't in entries.notes — fetch their text for the
   ones you're allowed to read (the database decides) and put it back on the rows.
   Rows need id + note_visibility. Mutates and returns rows. */
async function mssWithPrivateNotes(rows) {
  const need = (rows || []).filter(e => e && e.note_visibility && e.note_visibility !== 'anyone' && !e.notes);
  if (!need.length) return rows;
  try {
    const by = {};
    for (let i = 0; i < need.length; i += 300) {
      const { data, error } = await sb.from('entry_private_notes').select('entry_id, notes').in('entry_id', need.slice(i, i + 300).map(e => e.id));
      if (error) throw error;
      data.forEach(r => { by[r.entry_id] = r.notes; });
    }
    need.forEach(e => { if (by[e.id]) e.notes = by[e.id]; });
  } catch (err) { console.warn('Private notes:', err); }
  return rows;
}

/* A note for every watch (msf-v257, sql/165): every note an entry has, oldest watch first —
   the earlier watches' notes (entry_note_history, readable where the note is) + the current one.
   → { entryId: [{ watch, notes, spoiler, at, current }] } — only entries with 2+ notes are in it.
   Rows need id, notes (already with their private text: mssWithPrivateNotes) and ratings.
   Before sql/165 runs (no table) → {} and every title keeps its one note. Kept for the visit. */
const _mssNoteWatchMemo = {};
async function mssNoteWatches(rows) {
  const out = {}, list = (rows || []).filter(e => e && e.id && e.notes && String(e.notes).trim());
  const need = list.filter(e => !(e.id in _mssNoteWatchMemo)).map(e => e.id);
  for (let i = 0; i < need.length; i += 200) {
    const ids = need.slice(i, i + 200);
    try {
      const { data, error } = await sb.from('entry_note_history').select('entry_id, watch_no, notes, spoiler, written_at').in('entry_id', ids);
      if (error) throw error;
      ids.forEach(id => { _mssNoteWatchMemo[id] = []; });
      (data || []).forEach(r => _mssNoteWatchMemo[r.entry_id]?.push(r));
    } catch (err) { if (err?.code !== '42P01' && err?.code !== 'PGRST205') console.warn('Earlier notes:', err); return out; }
  }
  list.forEach(e => {
    const cur = mssNoteWatchOf(e);
    const past = (_mssNoteWatchMemo[e.id] || []).filter(r => r.watch_no !== cur && r.notes && r.notes.trim())
      .map(r => ({ watch: r.watch_no, notes: r.notes, spoiler: !!r.spoiler, at: r.written_at }));
    if (past.length) out[e.id] = [...past, { watch: cur, notes: e.notes, spoiler: mssIsSpoiler(e), at: e.updated_at, current: true }]
      .sort((a, b) => a.watch - b.watch);
  });
  return out;
}
// forget what was read for these entries (after their note changed)
const mssNoteWatchesForget = ids => [].concat(ids || []).forEach(id => { delete _mssNoteWatchMemo[id]; delete _mssWatchDayMemo[id]; });
/* Each watch's day (msf-v267): the latest finishing watch of every watch in your Diary → { entryId: { watch: { date, at } } }.
   Rewatched titles only; the Diary is private, so a friend's titles get nothing (their notes fall back — MSSNote.watchItems). */
const _mssWatchDayMemo = {};
async function mssWatchDays(rows) {
  const list = (rows || []).filter(e => e?.id && mssRewatchCount(e) > 1), out = {};
  const need = list.filter(e => !(e.id in _mssWatchDayMemo)).map(e => e.id);
  for (let i = 0; i < need.length; i += 200) {
    const ids = need.slice(i, i + 200);
    try {
      const { data, error } = await sb.from('diary_watches').select('entry_id, rewatch_no, watched_date, watched_at')
        .in('entry_id', ids).eq('completes_title', true).not('watched_date', 'is', null)
        .order('watched_date', { ascending: false }).order('watched_at', { ascending: false, nullsFirst: false });
      if (error) throw error;
      ids.forEach(id => { _mssWatchDayMemo[id] = {}; });
      (data || []).forEach(r => { const m = _mssWatchDayMemo[r.entry_id]; if (m && !m[r.rewatch_no]) m[r.rewatch_no] = { date: r.watched_date, at: r.watched_at }; });
    } catch (err) { console.warn('Watch days:', err); break; }
  }
  list.forEach(e => { if (_mssWatchDayMemo[e.id]) out[e.id] = _mssWatchDayMemo[e.id]; });
  return out;
}
// every note of one entry by watch → { watch: { notes, spoiler, at, current } } (the current one included, 1 note too)
async function mssNoteWatchMap(e) {
  const out = {};
  if (e?.notes && String(e.notes).trim()) out[mssNoteWatchOf(e)] = { notes: e.notes, spoiler: mssIsSpoiler(e), at: e.updated_at, current: true };
  if (!e?.id) return out;
  try {
    const { data, error } = await sb.from('entry_note_history').select('watch_no, notes, spoiler, written_at').eq('entry_id', e.id);
    if (error) throw error;
    (data || []).forEach(r => { if (!out[r.watch_no] && r.notes && r.notes.trim()) out[r.watch_no] = { notes: r.notes, spoiler: !!r.spoiler, at: r.written_at, current: false }; });
  } catch (err) { if (err?.code !== '42P01' && err?.code !== 'PGRST205') console.warn('Earlier notes:', err); }
  return out;
}
/* One watch's note, written / changed / cleared on its own (msf-v262, sql/167) — the other watches' notes are never
   touched. The current note (the latest watch with a note) stays entries.notes, so:
     · this watch is the current note's, or a later one (or there's no note) → the title's note (165 keeps an
       earlier current note under its watch; clearing the current note brings the latest earlier one back)
     · an earlier watch → its own row in entry_note_history (insert / update / delete)
   o: { spoiler, visibility } (visibility: who can read the title's notes — the same for every watch).
   → the entry's new { notes, ratings, note_visibility } (already applied to e). */
async function mssSaveWatchNote(e, watch, text, o = {}) {
  const uid = window._navUser?.id || (await getCurrentUser()).id;
  const body = String(text || '').trim(), has = !!(e.notes && e.notes.trim()), cur = has ? mssNoteWatchOf(e) : 0;
  watch = Math.max(1, Number(watch) || 1);
  mssNoteWatchesForget(e.id);
  // clearing a watch that has no note: nothing to do (never the current note by mistake)
  if (!body && (!has || watch > cur)) return { notes: e.notes, ratings: e.ratings, note_visibility: e.note_visibility };
  if (!has || watch >= cur) {
    const ratings = { ...(e.ratings || {}), _notes_spoiler: !!o.spoiler && !!body };
    if (body) ratings._note_watch = watch;
    const upd = { notes: body, ratings };
    if (o.visibility) upd.note_visibility = o.visibility;
    const { data: row, error } = await sb.from('entries').update(upd).eq('id', e.id).eq('user_id', uid).select('id, notes, ratings, note_visibility, updated_at').maybeSingle();
    if (error) throw error;
    // a Friends / Private note's text lives apart (069); an earlier note that came back (165) too
    const back = row ? (await mssWithPrivateNotes([row]))[0] : null;
    Object.assign(e, back ? { notes: back.notes || '', ratings: back.ratings, note_visibility: back.note_visibility, updated_at: back.updated_at } : upd);
  } else if (body) {
    const { error } = await sb.from('entry_note_history').upsert({ entry_id: e.id, user_id: uid, watch_no: watch, notes: body, spoiler: !!o.spoiler },
      { onConflict: 'entry_id,watch_no' });
    if (error) throw error;
    if (o.visibility && o.visibility !== (e.note_visibility || 'anyone')) {
      const { error: err } = await sb.from('entries').update({ note_visibility: o.visibility }).eq('id', e.id).eq('user_id', uid);
      if (err) throw err;
      e.note_visibility = o.visibility;
    }
  } else {
    const { error } = await sb.from('entry_note_history').delete().eq('entry_id', e.id).eq('watch_no', watch);
    if (error) throw error;
  }
  return { notes: e.notes, ratings: e.ratings, note_visibility: e.note_visibility };
}

/* The same for episode and season notes (108): a Friends / Only me note's text lives in
   episode_private_notes. Rows need user_id, entry_id, season_number, episode_number, note_visibility. */
async function mssWithEpNotes(rows) {
  const need = (rows || []).filter(r => r && r.note == null && r.note_visibility && r.note_visibility !== 'anyone');
  if (!need.length) return rows || [];
  try {
    const k = r => `${r.user_id}:${r.entry_id}:${r.season_number}:${r.episode_number}`, by = {}, ids = [...new Set(need.map(r => r.entry_id))];
    for (let i = 0; i < ids.length; i += 300) {
      const list = await mssAllRows(() => sb.from('episode_private_notes').select('user_id, entry_id, season_number, episode_number, note')
        .in('entry_id', ids.slice(i, i + 300)).order('entry_id').order('user_id').order('season_number').order('episode_number'));
      list.forEach(x => { by[k(x)] = x.note; });
    }
    need.forEach(r => { if (by[k(r)] != null) r.note = by[k(r)]; });
  } catch (err) { console.warn('Episode notes:', err); }
  return rows;
}

async function getEntries(userId, filters = {}) {
  // your own library: from this device's copy, brought up to date in the background (msf-store.js)
  const mine = typeof MSFStore !== 'undefined' ? await MSFStore.entries(userId).catch(err => { console.warn('Library copy:', err); return null; }) : null;
  if (mine) {
    const gone = MSSPendingDelete.ids();
    return mine.filter(e => !gone.has(e.id) && (!filters.cat || e.cat === filters.cat) && (!filters.status || e.status === filters.status));
  }
  let data;
  try {
    data = await mssAllRows(() => {
      let q = sb.from('entries').select('*').eq('user_id', userId);
      if (filters.cat)    q = q.eq('cat', filters.cat);
      if (filters.status) q = q.eq('status', filters.status);
      return q.order('created_at', { ascending: false }).order('id');
    });
  } catch (error) { console.error('getEntries:', error); return []; }
  const gone = MSSPendingDelete.ids();                 // deleted, with Undo still on screen
  return mssWithPrivateNotes(data.filter(e => !gone.has(e.id)));
}

async function getPublicEntries(userId) {
  try {
    const rows = await mssOthersEntries('pv:' + userId, q => q.eq('user_id', userId), 5000);
    return rows.sort((a, b) => (Number(b.final_score) || -1) - (Number(a.final_score) || -1));   // highest first, as before
  } catch (error) { console.error('getPublicEntries:', error); return []; }
}

/* Someone else's titles — a friend's profile, everyone's on the Friends pages (owner, 27 Nov 2026 — Supabase egress).
   They used to be downloaded whole (every column) on every visit (~1 MB a profile). Now a copy is kept on this device
   (with "Faster pages" — MSFStore's database, deleted with it; the last 8 profiles you looked at, plus your friends'),
   and each visit asks only which titles you can see and when each last changed, then fetches just the new or changed
   ones. Those ids come through the same rules as everything else, so a title they hide or delete leaves at once.
   Their synopsis isn't fetched (the title view fetches it when one is opened), and a Friends / Only me note's text
   is never kept on the device — it's asked for each time.
     key   the copy's name: 'friends' or 'pv:<their id>'   scope   q => q.eq('user_id', id) / q.in('user_id', ids)   max   how many */
const MSS_OTHER_COLS = 'id,user_id,title,cat,status,year,genres,poster_url,season,episode,total_seasons,total_eps,watched,completed_date,notes,ratings,final_score,created_at,updated_at,runtime_h,runtime_m,tmdb_id,tmdb_type,completed_at,progress_at,note_visibility,visibility';
async function mssOthersEntries(key, scope, max = 3000) {
  const me = window._navUser?.id || (typeof getCurrentUser === 'function' ? (await getCurrentUser())?.id : null);
  const idx = [];
  for (let from = 0; from < max; from += 1000) {                     // 1,000 a request (the database's limit)
    const { data, error } = await scope(sb.from('entries').select('id,updated_at,favorite_at,favorite_seasons')).order('updated_at', { ascending: false }).range(from, Math.min(max, from + 1000) - 1);
    if (error) throw error;
    idx.push(...(data || []));
    if ((data || []).length < 1000) break;
  }
  const store = typeof MSFStore !== 'undefined' && me ? MSFStore : null;
  const kept = store ? await store.side(me, key).catch(() => null) : null;
  const have = new Map((Array.isArray(kept) ? kept : []).map(r => [r.id, r]));
  const need = idx.filter(r => have.get(r.id)?.updated_at !== r.updated_at).map(r => r.id);
  for (let i = 0; i < need.length; i += 300) {
    const { data, error } = await sb.from('entries').select(MSS_OTHER_COLS).in('id', need.slice(i, i + 300));
    if (error) throw error;
    (data || []).forEach(r => have.set(r.id, r));
  }
  const priv = e => e.note_visibility && e.note_visibility !== 'anyone';
  // (their Favorites come with that first question: turning one on or off doesn't touch updated_at, sql/203)
  const rows = idx.map(r => have.has(r.id) && { ...have.get(r.id), favorite_at: r.favorite_at, favorite_seasons: r.favorite_seasons }).filter(Boolean).map(e => priv(e) ? { ...e, notes: null } : { ...e });   // only what you can see now, in order
  if (store) {
    store.putSide(me, key, rows).catch(() => {});                    // never a Friends / Only me note on the device
    if (key.startsWith('pv:')) {                                     // the last 8 profiles you looked at
      const recent = ((await store.side(me, 'pv-recent').catch(() => null)) || []).filter(k => k !== key);
      recent.unshift(key);
      recent.slice(8).forEach(k => store.putSide(me, k, null).catch(() => {}));
      store.putSide(me, 'pv-recent', recent.slice(0, 8)).catch(() => {});
    }
  }
  return mssWithPrivateNotes(rows);
}

/* ── Upsert entry ── */
async function saveEntry(payload, userId, existingId) {
  // An imported rating has no criteria behind it yet (105): it stays until the title is scored properly
  const score = calcFinal(payload.ratings, payload.cat) ?? payload.ratings?._imported?.score ?? null;
  const record = {
    title:          payload.title,
    cat:            payload.cat,
    status:         payload.status,
    year:           payload.year || null,
    description:    payload.description || null,
    genres:         mssGenreList(payload.genres),
    poster_url:     payload.poster_url || null,
    season:         payload.season || null,
    episode:        payload.episode || null,
    total_seasons:  payload.total_seasons || null,
    total_eps:      payload.total_eps || null,
    watched:        payload.watched || 0,
    completed_date: payload.completed_date || null,
    notes:          payload.notes != null ? payload.notes : null,   // '' deletes a note; NULL leaves a Friends / Private one as it is (069) — but CLEARS an Anyone one
    ratings:        payload.ratings || {},
    final_score:    score,
    runtime_h:      payload.runtime_h || null,
    runtime_m:      payload.runtime_m || null,
    tmdb_id:        payload.tmdb_id || null,
    tmdb_type:      payload.tmdb_type || null,
  };
  if (payload.note_visibility) record.note_visibility = payload.note_visibility;
  // notes left out (undefined): the saved note isn't touched at all — whoever can see it (msf-v267; NULL would clear an Anyone note, 069)
  if (payload.notes === undefined && existingId) delete record.notes;
  if (payload.completed_date === undefined && existingId) delete record.completed_date;   // left out: the saved day stays (the Edit page, sql/200)
  if (payload.visibility) record.visibility = payload.visibility;               // who can see this title (073)

  if (existingId) {
    const { data, error } = await sb.from('entries')
      .update(record)
      .eq('id', existingId)
      .eq('user_id', userId)
      .select()
      .single();
    if (error) throw error;
    mssResortLists(userId, existingId);   // its scores / dates may have moved it in a sorted list
    mssDiaryNoticed(existingId, record.status === 'completed');
    return _mssWatched(data);
  } else {
    await _mssAgeCheck(record);
    const { data, error } = await sb.from('entries')
      .insert({ ...record, user_id: userId })
      .select()
      .single();
    if (error) throw error;
    mssDiaryNoticed(data.id, record.status === 'completed');
    return _mssWatched(data);
  }
}

// The Diary logs watches by itself (112): after a save that can log one, diary.js says what it logged
// ("Logged · Today 9:42 PM · Change") or asks which day for several at once. Loaded the first time.
const _MSS_DIARY_KEYS = ['season', 'episode', 'watched', 'status', 'completed_date'];
function mssDiaryNoticed(id, finished) {
  mssLoadScript('js/diary.js').then(() => { if (typeof MSSDiary !== 'undefined') MSSDiary.noticed(id, finished).catch(() => {}); });
}

// Age restrictions (088): before a title goes into a restricted account's library, its rating is
// looked up (which also saves it for the database's own check) — above their limit → refused here.
async function _mssAgeCheck(record) {
  if (!record?.tmdb_id || !MSSAge.restricted()) return;
  if (await MSSAge.guard(record.tmdb_type, record.tmdb_id)) return;
  const err = new Error('AGE_RESTRICTED'); err.hint = MSSAge.MSG; err.ageBlocked = true;
  throw err;
}

// A title just saved as Watched → 'mss:watched' (nav.js asks "Does this count?" for
// "Let me choose" challenges — 061). Returns the entry so callers stay unchanged.
function _mssWatched(entry) {
  if (entry && entry.status === 'completed') document.dispatchEvent(new CustomEvent('mss:watched', { detail: entry }));
  return entry;
}

/* ── Delete entry ── */
async function deleteEntry(id, userId) {
  const { error } = await sb.from('entries').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

/* ── Update episode progress ── */
async function updateProgress(id, userId, updates) {
  const { data, error } = await sb.from('entries')
    .update(updates)
    .eq('id', id)
    .eq('user_id', userId)
    .select()
    .single();
  if (error) throw error;
  if (_MSS_ORDER_KEYS.some(k => k in updates)) mssResortLists(userId, id);
  if (_MSS_DIARY_KEYS.some(k => k in updates)) mssDiaryNoticed(id, updates.status === 'completed');
  return _mssWatched(data);
}

/* ── One episode forward (+1) or back (−1) — the same steps everywhere (category cards, the
   header's Library menu). A season breakdown steps season by season; at the last aired episode
   TMDB is asked once for a newer one first. Saves it (the Diary logs it by itself, 112) and
   updates `entry` in place. Returns:
     'progress'   — saved; a step forward also asks for the episode's rating (MSSEp, when loaded)
     'movie_done' — a movie ran out of minutes/parts → marked Watched today
     'finish'     — a show's last episode: progress saved, the caller asks Watched or To Be Continued
                    (then mssFinishShow) */
async function mssStepEpisode(entry, delta, userId, rechecked) {
  // a season anthology: the season you're on is an entry of its own (mssStepSeason)
  if (mssBySeason(entry) && !entry.ratings?._is_rewatching) return mssStepSeason(entry, Number(entry.season) || 1, delta, userId);
  const breakdown = Array.isArray(entry.ratings?._season_breakdown)
    ? entry.ratings._season_breakdown.filter(n => parseInt(n) > 0).map(Number) : [];
  let season = entry.season || 1, ep = entry.episode ?? 0, watched, finished = false;
  const anth = mssIsAnthology(entry);
  if (breakdown.length) {
    if (delta > 0) {
      const max = breakdown[season - 1] || 0;
      // end of a season / the series — an anthology's every season is an end: the caller asks (mssFinishShowChoice)
      if (max > 0 && ep >= max) { if (season < breakdown.length && !anth) { season++; ep = 1; } else finished = true; }   // the next season's first episode (not “E0”, a tap that did nothing)
      else ep++;
    } else if (ep === 1 && season > 1 && !anth) { season--; ep = breakdown[season - 1] || 0; }   // …and back the same way
    else if (ep > 0) ep--;
    else if (season > 1) { season--; ep = breakdown[season - 1] || 0; }
    watched = breakdown.slice(0, season - 1).reduce((a, b) => a + b, 0) + ep;   // from the season positions
    entry.total_eps = breakdown.reduce((a, b) => a + b, 0);
  } else {
    watched = Math.max(0, (entry.watched || 0) + delta);
    ep = Math.max(0, (entry.episode ?? 0) + delta);
    if (entry.total_eps && watched >= entry.total_eps && delta > 0) finished = true;
  }
  // At the end of what's aired: a new episode may have come out since (counts only include aired ones)
  if (finished && !rechecked && season >= breakdown.length && entry.tmdb_id && entry.tmdb_type === 'tv' && typeof _refreshTmdbSeasonData === 'function') {
    const before = JSON.stringify(entry.ratings?._season_breakdown || []);
    await _refreshTmdbSeasonData(entry, userId);
    if (JSON.stringify(entry.ratings?._season_breakdown || []) !== before) return mssStepEpisode(entry, delta, userId, true);
  }
  const pos = { watched, episode: ep, season };
  if (!finished) {
    await updateProgress(entry.id, userId, pos);
    Object.assign(entry, pos);
    if (delta > 0 && ep > 0 && typeof MSSEp !== 'undefined') MSSEp.afterWatch(entry, season, ep);
    return 'progress';
  }
  if (entry.cat === 'movies' || entry.ratings?._media_type === 'movie') {
    const done = { ...pos, status: 'completed', completed_date: mssToday() };
    await updateProgress(entry.id, userId, done);
    Object.assign(entry, done);
    return 'movie_done';
  }
  try { await updateProgress(entry.id, userId, pos); Object.assign(entry, pos); } catch { /* the finish choice saves it again */ }
  return 'finish';
}
// A show you'd caught up on, about to be watched again: its place (mssPlace) saved as a season · episode — most have none. Saved while it's
// Up next: in any other status the Diary logs a move forward as watched today (_diary_from_entry)
async function mssSavePlace(e, userId) {
  if (e.episode == null && e.status === 'ongoing') await mssSyncShows([e], userId).catch(() => false);
  const p = mssPlace(e);
  if (!p.n || (Number(e.season) === p.s && Number(e.episode) === p.n && Number(e.watched) === p.seen)) return;
  const at = { status: 'up_next', season: p.s, episode: p.n, watched: p.seen };
  await updateProgress(e.id, userId, at);
  Object.assign(e, at);
}
// A show's last episode: Watched ('completed') or To Be Continued ('ongoing'), today
async function mssFinishShow(entry, userId, status) {
  const done = { status, watched: entry.watched, episode: entry.episode, season: entry.season, completed_date: mssToday() };
  await updateProgress(entry.id, userId, done);
  Object.assign(entry, done);
}

/* ── Season by season (config.js mssBySeason, sql/175) ──
   mssSaveSeason(e, n, patch, move)   saves one season of a show — e is the show or one of its season cards. patch holds only
       what changed: { status, episode, ratings, score, notes, started_date, completed_date }. move: the whole show's score
       becomes this season's. The show's row comes back with every season on it and is updated in place.
   mssRemoveSeason(v, o)   takes one season out of the library (asks first); its last one → the usual Delete
   mssStepSeason(e, n, ±1, uid)   one episode forward or back in a season → 'progress' | 'finish' (it's at its last one)
   mssFinishSeason(e, n, o)   Watched today, then "Rate it" when it has no score
   mssSeasonForm(e, n, o)     the season on the Edit page (goToSeason, config.js). o.focus 'ratings' | 'note': the tab it opens on;
                              o.finished: just marked Watched → "Rate it" or Later first, as for any title */
const _mssShowOf = e => e?._show || e;
function _mssSeasonSaved(show, data) {
  const { notes, ...row } = data || {};
  Object.assign(show, row);                                     // a private note's text isn't on the row: keep the one here
  if (row.note_visibility === 'anyone') show.notes = notes;
  return show;
}
async function mssSaveSeason(e, n, patch = {}, move = false) {
  const show = _mssShowOf(e), p = { ...patch }, pic = mssSeasonPoster(show, n);
  if (!('poster_url' in p) && pic && !show.ratings?._seasons?.[n]?.poster) p.poster_url = pic;
  const { data, error } = await sb.rpc('save_season', { p_entry: show.id, p_season: n, p_patch: p, p_move: move });
  if (error) throw error;
  _mssSeasonSaved(show, data);
  if ('score' in p || 'status' in p || move) mssResortLists(show.user_id, show.id);
  if ('status' in p || 'episode' in p) mssDiaryNoticed(show.id, p.status === 'completed');
  if (p.status === 'completed') _mssWatched(show);
  return show;
}
async function mssRemoveSeason(v, o = {}) {
  const show = _mssShowOf(v), n = v._season;
  if (!(await showConfirm({ title: `Remove "${mssSeasonTitle(show, n)}"?`, message: 'Its rating, review and progress go. Your other seasons and your Diary stay as they are.', confirmText: 'Remove', iconName: 'trash' }))) return false;
  try {
    const { data, error } = await sb.rpc('remove_season', { p_entry: show.id, p_season: n });
    if (error) throw error;
    _mssSeasonSaved(show, data);
    mssResortLists(show.user_id, show.id);
    o.onChange?.(show);
    showToast(`Removed ${mssSeasonTitle(show, n)}.`);
    return true;
  } catch (err) {
    if (!String(err?.message || '').includes('LAST_SEASON')) { console.error(err); showToast('Error removing the season.', 'err'); return false; }
    const diary = await mssConfirmDelete(show);                 // the only one you have: the show goes with it
    if (!diary) return false;
    try { await MSSPendingDelete.run(show, { diary, carry: o.carry, onHide: x => o.onDelete?.(x) }); return true; }
    catch (e2) { console.error(e2); showToast('Error deleting entry.', 'err'); return false; }
  }
}
async function mssStepSeason(e, n, delta, userId, rechecked) {
  const show = _mssShowOf(e), st = mssSeasonState(show, n) || { status: 'watching', episode: 0 }, size = _mssSizes(show)[n - 1] || 0, ep = st.episode;
  if (delta > 0 && size && ep >= size) {
    if (rechecked || typeof _refreshTmdbSeasonData !== 'function') return 'finish';
    await _refreshTmdbSeasonData(show, userId);                 // a new episode may have aired since
    return mssStepSeason(show, n, delta, userId, true);
  }
  const to = Math.max(0, ep + delta);
  if (to === ep) return 'progress';
  await mssSaveSeason(show, n, { status: st.status === 'paused' ? 'paused' : 'watching', episode: to });
  if (delta > 0 && typeof MSSEp !== 'undefined') MSSEp.afterWatch(show, n, to);
  return 'progress';
}
async function mssFinishSeason(e, n, o = {}) {
  const show = _mssShowOf(e);
  await mssSaveSeason(show, n, { status: 'completed', completed_date: mssToday() });
  o.onChange?.(show);
  if (show.ratings?._seasons?.[n]?.score == null) mssSeasonForm(show, n, { finished: true, onChange: o.onChange });
  return show;
}
async function mssSeasonForm(e, n, o = {}) {
  const show = _mssShowOf(e), go = tab => goToSeason(show, n, tab);
  if (o.finished) return mssWatchedPopup(mssSeasonCard(show, n), { onRate: () => go('ratings') });
  return go(o.focus === 'note' ? 'notes' : o.focus);
}

/* ── Anthology shows (config.js mssIsAnthology): finishing a season ──
   mssFinishShowChoice(e) asks, for any show, what finishing it means and resolves
     'completed' | 'ongoing'        — an ordinary show: Watched or To Be Continued
     'season'                       — an anthology: Watched, with the season you're on (mssAnthologySave)
     'next'                         — an anthology: keep watching, on to the next season
     null                           — cancelled
   The same question everywhere: the title page, the Library's ⋯, the header's +1 (nav.js). */
async function mssFinishShowChoice(e) {
  if (!mssIsAnthology(e)) return showConfirm({ title: `Finished "${e.title}"`, message: 'Is the show fully finished, or are there more seasons coming?',
    choices: [['completed', 'Watched', 'The show has ended'], ['ongoing', 'To Be Continued', 'More seasons coming']],
    confirmText: 'Save', iconName: 'trophy', danger: false });
  const s = Number(e.season) || 1, sizes = _mssSizes(e), last = s >= sizes.length || !sizes.slice(s).some(n => n > 0);
  const ok = await showConfirm({ title: `Finished Season ${s} of "${e.title}"`,
    message: 'Every season of this show is its own story, so one season is enough to count it as Watched.',
    choices: [['season', 'Watched', `Counts the show as Watched, with Season ${s}. You can add more seasons any time.`],
              ...(last ? [] : [['next', `Keep watching`, `Go on to Season ${s + 1}`]])],
    confirmText: 'Save', iconName: 'trophy', danger: false });
  return ok || null;
}
// Saves an anthology's seasons in one write (the Diary and medals read them: sql/173):
//   how 'season' → Watched today, with the season you're on added (to its end, when you stopped part-way)
//   how 'next'   → the season you're on added, on to the start of the next one (still Watching)
async function mssAnthologySave(e, userId, how) {
  if (mssBySeason(e) && !e.ratings?._is_rewatching) {           // each season is its own entry: finish this one (and start the next)
    const n = Number(e.season) || 1;
    await mssSaveSeason(e, n, { status: 'completed', completed_date: mssToday() });
    if (how === 'next') await mssSaveSeason(e, n + 1, { status: 'watching', episode: 0 });
    if (e.ratings?._seasons?.[n]?.score == null) mssSeasonForm(e, n, { finished: true, onChange: x => document.dispatchEvent(new CustomEvent('mss:progress', { detail: { entry: x } })) });
    return;
  }
  const sizes = _mssSizes(e), s = Number(e.season) || 1;
  const list = [...new Set([...mssSeasonsWatched(e), s])].sort((a, b) => a - b);
  const at = (ss, ee) => sizes.slice(0, ss - 1).reduce((a, b) => a + b, 0) + ee;   // the episode position, as mssStepEpisode counts it
  const ratings = { ...(e.ratings || {}), _seasons_watched: list };
  const u = how === 'next'
    ? { ratings, season: s + 1, episode: 0, watched: at(s + 1, 0) }
    : { ratings, status: 'completed', completed_date: mssToday(), season: s, episode: sizes[s - 1] || e.episode || 0, watched: at(s, sizes[s - 1] || e.episode || 0) };
  await updateProgress(e.id, userId, u);
  Object.assign(e, u);
}
// "Seasons I watched": tick the seasons you saw; a Watched show stays Watched, with just those. At least one
// has to be ticked. Never deletes anything from the Diary. Resolves true when it saved.
// o.save false (the Edit page, which saves with its own Save): resolves the seasons ticked ([1, 3]) without saving.
async function mssPickSeasonsWatched(e, userId, o = {}) {
  const sizes = _mssSizes(e), mine = mssSeasonsWatched(e);
  const seasons = sizes.map((n, i) => n > 0 ? i + 1 : 0).filter(Boolean);
  if (!seasons.length) { showToast('No seasons found for this show yet.', 'err'); return false; }
  // a title marked Watched before this existed counts every season: start from none ticked, so you choose
  const picked = await showConfirm({ title: 'Seasons I watched', multi: true,
    message: `Tick the seasons of "${e.title}" you've seen. Only those count toward your stats and Diary.`,
    choices: seasons.map(s => [String(s), `Season ${s}`, `${sizes[s - 1]} ${sizes[s - 1] === 1 ? 'episode' : 'episodes'}`, mine.includes(s)]),
    confirmText: 'Save', iconName: 'check', danger: false });
  if (!Array.isArray(picked)) return false;
  const list = picked.map(Number).filter(n => n > 0).sort((a, b) => a - b);
  if (!list.length) { showToast('Tick at least one season.', 'err'); return false; }
  if (o.save === false) return list;
  const ratings = { ...(e.ratings || {}), _anthology: true, _seasons_watched: list };   // chosen by season: an anthology from now on
  const u = { ratings };
  // Watched / To Be Continued: where you are moves to the end of the last season you ticked
  if (e.status === 'completed' || e.status === 'ongoing') {
    const s = list[list.length - 1];
    Object.assign(u, { season: s, episode: sizes[s - 1], watched: sizes.slice(0, s).reduce((a, b) => a + b, 0) });
  }
  try { await updateProgress(e.id, userId, u); } catch (err) { console.error(err); showToast('Error saving.', 'err'); return false; }
  Object.assign(e, u);
  showToast(`Saved: ${mssSeasonsLabel(list)}.`);
  return true;
}
// "Watch another season": a Watched anthology back to Watching, at the start of the season you pick
async function mssWatchAnotherSeason(e, userId) {
  const sizes = _mssSizes(e), mine = mssSeasonsWatched(e);
  const left = sizes.map((n, i) => n > 0 ? i + 1 : 0).filter(s => s && !mine.includes(s));
  if (!left.length) { showToast('You’ve watched every season.'); return false; }
  const s = Number(left.length === 1 ? left[0] : await showConfirm({ title: 'Watch another season', message: `Which season of "${e.title}"?`,
    choices: left.map(n => [String(n), `Season ${n}`, `${sizes[n - 1]} ${sizes[n - 1] === 1 ? 'episode' : 'episodes'}`]),
    confirmText: 'Start', iconName: 'play', danger: false }));
  if (!s) return false;
  const u = { status: 'watching', season: s, episode: 0, watched: sizes.slice(0, s - 1).reduce((a, b) => a + b, 0) };
  if (mssBySeason(e)) {
    try { await mssSaveSeason(e, s, { status: 'watching', episode: 0 }); } catch (err) { console.error(err); showToast('Error updating.', 'err'); return false; }
    showToast(`Started ${mssSeasonTitle(e, s)}!`);
    return true;
  }
  try { await updateProgress(e.id, userId, u); } catch (err) { console.error(err); showToast('Error updating.', 'err'); return false; }
  Object.assign(e, u);
  showToast(`Started Season ${s}!`);
  return true;
}
// A rewatch just reached Watched / To Be Continued (msf-v256): clear the "rewatching" flag (after the
// status save, so friends' "finished rewatching" ping still sees it) and show "Rewatch complete" in place
// of the Rate-it popup. Update Rating / Update Note → the Edit page on that section (o.onGo(to) instead,
// on the Edit page itself). Returns true when it was a rewatch (the caller then skips its own popup / toast).
function mssRewatchFinished(e, o = {}) {
  if (!e?.ratings?._is_rewatching || !(e.status === 'completed' || e.status === 'ongoing')) return false;
  const ratings = { ...e.ratings, _is_rewatching: false };
  e.ratings = ratings;
  if (!o.saved) sb.from('entries').update({ ratings }).eq('id', e.id).then(({ error }) => { if (error) console.error('Rewatch finish:', error); });
  const page = location.pathname.split('/').pop() || 'index.html';
  const go = to => {
    if (o.onGo) return o.onGo(to);
    sessionStorage.setItem('detailId', e.id);
    sessionStorage.setItem('detailFrom', page + location.search);
    sessionStorage.setItem('detailScrollTo', to);
    if (to === 'ratings') sessionStorage.setItem('detailWatch', String(mssCurrentWatch(e)));   // rate the watch just finished (msf-v262)
    window.location.href = 'detail.html';
  };
  mssRewatchDonePopup(e, { onRating: () => go('ratings'), onNote: () => go('notes'), onClose: o.onClose });
  return true;
}
// A title you already have, added again (Add new entry, 17 Dec 2026): log it as watch n+1.
// to 'watching' → a rewatch starts, as Rewatch does (js/rewatch.js). 'completed' / 'ongoing' → a rewatch you've finished,
// on `day` ('YYYY-MM-DD' or null for no date): through Taking a Break first, so the Diary logs watch n+1 on that day
// and friends get "finished rewatching" (sql/112, 164) without a "started rewatching" ping. Returns the updated entry.
async function mssLogRewatch(e, { to = 'completed', day = null } = {}) {
  const ratings = { ...(e.ratings || {}) };
  if (liveScore(e) != null && !(parseInt(ratings._rating_watch) > 0)) ratings._rating_watch = mssRatingWatchOf(e);   // the score so far keeps its watch
  ratings._rewatch_count = mssRewatchCount(e) + 1;
  ratings._is_rewatching = true;
  const movie = e.cat === 'movies' || e.tmdb_type === 'movie' || e.ratings?._media_type === 'movie';
  const save = async u => { const { error } = await sb.from('entries').update(u).eq('id', e.id); if (error) throw error; Object.assign(e, u); };
  if (to === 'watching') {
    await save(movie ? { status: 'watching', ratings } : { status: 'watching', ratings, season: e.season || 1, episode: 0, watched: 0 });
    return e;
  }
  const was = { status: e.status, ratings: e.ratings };
  await save({ status: 'paused', ratings });
  try {
    await save({ status: to, completed_date: day, ratings: { ...ratings, _is_rewatching: false } });
  } catch (err) {   // put it back as it was
    await sb.from('entries').update(was).eq('id', e.id);
    Object.assign(e, was);
    throw err;
  }
  e.ratings = { ...e.ratings, _is_rewatching: true };   // so mssRewatchFinished shows "Rewatch complete" (already saved)
  return e;
}
function mssToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* ── A title's progress actions, in one place ──
   Start · Up Next · Back to Watchlist · Taking a Break · Resume · ±1 episode · Mark as done (a movie) ·
   finish a show (Watched / To Be Continued). The category pages' buttons under a card and the title
   panel / page (title-view.js) both use these. Each changes the entry object in place, then calls
   onChange(entry) — the page re-draws what it shows. Just finished → "Rate it" (mssWatchedPopup). */
const MSSProgress = (() => {
  const uid = async () => window._navUser?.id || (await getCurrentUser())?.id;
  const here = () => location.pathname.split('/').pop() || 'index.html';
  // a season's card while you rewatch the show: the rewatch is the show's, so its buttons work on the show
  const real = e => e?._season && e.ratings?._is_rewatching ? e._show : e;
  async function set(e, updates, msg, onChange) {
    e = real(e);
    try {
      if (e._season) {                                          // one season of an anthology: just that one changes
        const { status, episode, completed_date } = updates, p = { status };
        if (episode != null) p.episode = episode;
        if (completed_date) p.completed_date = completed_date;
        await mssSaveSeason(e, e._season, p);
        onChange?.(e._show);
        if (msg) showToast(msg);
        return true;
      }
      await updateProgress(e.id, await uid(), updates);
      Object.assign(e, updates);
      onChange?.(e);
      if (msg) showToast(msg);
      return true;
    } catch (err) { console.error(err); showToast('Error updating. Please try again.', 'err'); return false; }
  }
  const refresh = async (e, onChange) => { if (typeof _refreshTmdbSeasonData === 'function') _refreshTmdbSeasonData(_mssShowOf(e), await uid(), () => onChange?.(_mssShowOf(e))); };
  // Watchlist → Watching (a show starts from its first episode); Up Next → Watching where it was
  async function start(e, onChange) {
    if (e.status === 'up_next') return resume(e, onChange);
    const u = { status: 'watching' };
    if (!mssIsMovieEntry(e)) Object.assign(u, { season: e.season || 1, episode: 0, watched: 0 });
    if (await set(e, u, 'Moved to Currently Watching!', onChange)) refresh(e, onChange);
  }
  async function resume(e, onChange) {
    const was = e.status;
    // a show you'd caught up on: from where you really are, not episode 1
    if ((was === 'ongoing' || mssBack(e)) && !e._season && !mssIsMovieEntry(e) && !mssIsAnthology(e) && !e.ratings?._is_rewatching) {
      try { await mssSavePlace(e, await uid()); }
      catch (err) { console.error(err); showToast('Error updating. Please try again.', 'err'); return; }
    }
    const re = e.ratings?._is_rewatching && was !== 'paused';   // a rewatch lined up in Up Next (On This Day)
    if (await set(e, { status: 'watching' }, re ? `Started rewatching “${e.title}”!` : was === 'up_next' || was === 'ongoing' || was === 'completed' ? 'Started watching!' : 'Resumed!', onChange)) refresh(e, onChange);
  }
  const upNext = (e, onChange) => set(e, { status: 'up_next' }, 'Added to Up Next!', onChange);
  // To Be Continued → Watched: the show has ended after all (keeps the date it was finished)
  const ended = (e, onChange) => set(e, { status: 'completed' }, 'Moved to Watched.', onChange);
  // a Watched show that came back with a new season: you've seen that too
  async function seenBack(e, onChange) {
    try { await mssSeenBack(e, await uid()); } catch (err) { console.error(err); showToast('Error updating. Please try again.', 'err'); return; }
    onChange?.(e);
    showToast(`${e.title} stays in Watched.`);
  }
  const toWatchlist = (e, onChange) => set(e, { status: 'queue' }, 'Back on your Watchlist.', onChange);
  const pause = (e, onChange) => set(e, { status: 'paused' }, 'Taking a break!', onChange);
  async function step(e, delta, onChange) {
    e = real(e);
    if (e._season) {
      try {
        const how = await mssStepSeason(e, e._season, delta, await uid());
        if (how === 'finish') return finishOne(e, onChange);
        onChange?.(e._show); showToast('Progress updated');
      } catch (err) { console.error(err); showToast('Error updating progress.', 'err'); }
      return;
    }
    let r;
    try { r = await mssStepEpisode(e, delta, await uid()); }
    catch { showToast('Error updating progress.', 'err'); return; }
    if (r === 'progress') { onChange?.(e); showToast('Progress updated'); }
    else if (r === 'movie_done') { onChange?.(e); if (!mssRewatchFinished(e)) showToast(`"${e.title}" marked as watched!`); }
    else if (!mssIsAnthology(e) && await stillRunning(e)) {   // an anthology always asks (finishShow)
      // Caught up on a show that's still airing → back to To Be Continued without asking (it waits in Watched)
      try { await mssFinishShow(e, await uid(), 'ongoing'); } catch { showToast('Error updating.', 'err'); return; }
      onChange?.(e);
      if (!mssRewatchFinished(e)) showToast(`${e.title}: all caught up — it waits in Watched until new episodes air.`);
    }
    else finishShow(e, onChange);
  }
  // Is a show still running on TMDB (in production / Returning Series)? Its schedule's details (tv-schedule.js,
  // kept 12 h on the device). Ended, cancelled, not on TMDB or unknown → false (the Watched / TBC question).
  async function stillRunning(e) {
    if (!e.tmdb_id || e.tmdb_type !== 'tv' || mssIsMovieEntry(e)) return false;
    try {
      if (typeof MSSSchedule === 'undefined') await mssLoadScript('js/tv-schedule.js');
      const d = await MSSSchedule.details(e.tmdb_id);
      return !!d && !['Ended', 'Canceled'].includes(d.status) && (d.inProd || d.status === 'Returning Series');
    } catch { return false; }
  }
  async function doneMovie(e, onChange) {
    if (await set(e, { status: 'completed', completed_date: mssToday() }, '', onChange)) rateNow(e);
  }
  // Finished one season: Watched, then "Rate it" ("True Detective S1") — already rated: just a toast
  async function finishOne(e, onChange) {
    try { const show = await mssFinishSeason(e, e._season, { onChange }); if (show.ratings?._seasons?.[e._season]?.score != null) showToast(`Added ${e.title} to Watched.`); }
    catch (err) { console.error(err); showToast('Error updating.', 'err'); }
  }
  // Finished a show: Watched or To Be Continued? — the shared confirm with two choices
  async function finishShow(e, onChange) {
    e = real(e);
    if (e._season) return finishOne(e, onChange);
    if (mssIsAnthology(e)) return finishSeason(e, onChange);
    const status = await mssFinishShowChoice(e);
    if (!status) return;
    try { await mssFinishShow(e, await uid(), status); } catch { showToast('Error updating.', 'err'); return; }
    onChange?.(e);
    rateNow(e);
  }
  // An anthology: one season is enough — Watched with it, or on to the next (mssFinishShowChoice)
  async function finishSeason(e, onChange) {
    const how = await mssFinishShowChoice(e);
    if (!how) return;
    try { await mssAnthologySave(e, await uid(), how); } catch { showToast('Error updating.', 'err'); return; }
    onChange?.(e);
    if (how === 'next') { showToast(`On to Season ${e.season}!`); return; }
    if (mssBySeason(e) && !e.ratings?._is_rewatching) { showToast('Added to Watched.'); return; }   // its season's form is open (mssAnthologySave)
    rateNow(e);
  }
  // "Seasons I watched" / "Watch another season" (an anthology's ⋯ and its title page)
  async function seasons(e, onChange) {
    // an older title may not have its season sizes yet: TMDB first
    if (!_mssSizes(e).some(n => n > 0) && typeof _refreshTmdbSeasonData === 'function') await _refreshTmdbSeasonData(e, await uid());
    if (await mssPickSeasonsWatched(e, await uid())) onChange?.(e);
  }
  async function anotherSeason(e, onChange) { if (await mssWatchAnotherSeason(e, await uid())) onChange?.(e); }
  // Just finished → "Added to Watched" with Rate it (straight to the ratings on its Edit page) · Later.
  // Already rated (e.g. a rewatch) → just a toast.
  function rateNow(e) {
    if (mssRewatchFinished(e)) return;                       // a rewatch → "Rewatch complete" instead
    const anth = mssAnthologyDoneLabel(e);
    if (liveScore(e) != null) { showToast(`Added to ${e.status === 'ongoing' ? 'To Be Continued' : 'Watched'}${anth ? ` · ${anth}` : ''}.`); return; }
    mssWatchedPopup(e, { onRate: () => {
      sessionStorage.setItem('detailId', e.id);
      sessionStorage.setItem('detailFrom', here() + location.search);
      sessionStorage.setItem('detailScrollTo', 'ratings');
      window.location.href = 'detail.html';
    } });
  }
  return { start, resume, upNext, toWatchlist, pause, step, doneMovie, finishShow, ended, seenBack, seasons, anotherSeason };
})();

/* ── A title's ⋯ Actions on the Library / category page cards ──
   mssEntryActions(e, { onChange, onDelete, open, newEp, skip, btn }) → MSSPopover items (panel.js).
   btn: the ⋯ button (a Watchlist title's Priority chooser opens from it).
   Every item runs an action that already exists (MSSProgress, MSSDrop, MSSEp, MSSList, rewatch,
   the shared delete with Undo) — nothing new happens here. skip: keys already on the card as
   buttons ('start', 'resume', 'done', 'pause', 'minus', 'pickup'), so nothing shows twice.
   newEp: a To Be Continued show with a new episode out (it's in Up next: Start / Rate episodes). */
function mssEntryActions(e, o = {}) {
  if (e._season) return mssSeasonActions(e, o);
  const items = [], skip = new Set(o.skip || []), ch = o.onChange, st = e.status, show = !mssIsMovieEntry(e);
  const add = (key, label, ic, fn, danger) => { if (!skip.has(key)) items.push({ label, icon: ic, onSelect: fn, danger }); };
  const eps = show && typeof MSSEp !== 'undefined';
  const rate = label => add('rate', label, 'ratingStar', () => MSSEp.rate(e, e.season || 1, Math.max(1, e.episode || 1)));
  if (st === 'watching') {
    if (show) {
      if (eps) rate('Rate episode');
      add('minus', '−1 episode', 'minus', () => MSSProgress.step(e, -1, ch));
      add('pause', 'Taking a break', 'pause', () => MSSProgress.pause(e, ch));
      add('done', 'Mark watched', 'check', () => MSSProgress.finishShow(e, ch));
    } else {
      add('done', 'Mark watched', 'check', () => MSSProgress.doneMovie(e, ch));
      add('watchlist', 'Back to Watchlist', 'bookmark', () => MSSProgress.toWatchlist(e, ch));
    }
  } else if (st === 'up_next') {
    add('start', 'Start watching', 'play', () => MSSProgress.start(e, ch));
    if (!show) add('done', 'Mark watched', 'check', () => MSSProgress.doneMovie(e, ch));
    add('watchlist', 'Back to Watchlist', 'bookmark', () => MSSProgress.toWatchlist(e, ch));
  } else if (st === 'paused') {
    add('resume', 'Resume', 'play', () => MSSProgress.resume(e, ch));
    if (eps) rate('Rate episodes');
  } else if (st === 'ongoing') {
    add(o.newEp ? 'start' : 'continue', o.newEp ? 'Start watching' : 'Continue watching', 'play', () => MSSProgress.resume(e, ch));
    if (eps) rate('Rate episodes');
    add('ended', 'Mark as fully watched', 'check', () => MSSProgress.ended(e, ch));
  } else if (st === 'queue') {
    add('start', 'Start watching', 'play', () => MSSProgress.start(e, ch));
    add('upnext', 'Up next', 'skipForward', () => MSSProgress.upNext(e, ch));
    if (o.btn && !skip.has('priority')) items.push(MSSPriority.menuItem(o.btn, e, ch));   // Must Watch · Want to Watch · Eventually (sql/144)
  } else if (st === 'dropped') {
    add('pickup', 'Pick back up', 'play', () => MSSDrop.pickUp(e, { onChange: ch }));
  } else if (st === 'completed' && mssBack(e)) {                // it came back with a new season
    add('start', 'Start watching', 'play', () => MSSProgress.resume(e, ch));
    add('seenBack', 'I’ve seen the new season', 'check', () => MSSProgress.seenBack(e, ch));
    if (eps) rate('Rate episodes');
  } else if (st === 'completed' && typeof rewatchEntry === 'function') {
    add('rewatch', 'Rewatch', 'refresh-cw', () => rewatchEntry(e.id));
  }
  // an anthology (True Detective, Black Mirror): each season is its own story
  if (mssIsAnthology(e) && (st === 'completed' || st === 'ongoing')) {
    if (!mssAllSeasonsWatched(e)) add('anotherSeason', 'Watch another season', 'play', () => MSSProgress.anotherSeason(e, ch));
    add('seasons', 'Seasons I watched', 'check', () => MSSProgress.seasons(e, ch));
  } else if (mssIsAnthology(e) && ['watching', 'paused', 'dropped'].includes(st)) add('seasons', 'Seasons I watched', 'check', () => MSSProgress.seasons(e, ch));
  if (MSSFav.here(e)) items.push(MSSFav.menuItem(e));
  if (typeof MSSList !== 'undefined') add('list', 'Add to list', 'layers', () => MSSList.addTo(e));
  if (st === 'queue' && e.tmdb_id && typeof mssRecommend === 'function')
    add('recommend', 'Recommend', 'send', () => mssRecommend({ tmdb_id: e.tmdb_id, media_type: e.tmdb_type || (show ? 'tv' : 'movie'), title: e.title, poster_url: e.poster_url, year: e.year }));
  if (o.open) add('open', 'Open title', 'info', () => o.open(e));
  if (['watching', 'up_next', 'paused'].includes(st)) add('drop', 'Drop', 'drop', () => MSSDrop.drop(e, { onChange: ch }));
  items.push({ divider: true });
  add('delete', 'Delete', 'trash', async () => {
    const diary = await mssConfirmDelete(e);
    if (!diary) return;
    try { await MSSPendingDelete.run(e, { diary, onHide: x => o.onDelete?.(x) }); }
    catch (err) { console.error(err); showToast('Error deleting entry.', 'err'); }
  }, true);
  return items;
}

// …and one season's (True Detective S1): only that season changes
function mssSeasonActions(v, o = {}) {
  const items = [], skip = new Set(o.skip || []), ch = o.onChange, st = v.status, show = v._show, n = v._season, whole = mssWholeScore(show);
  const add = (key, label, ic, fn, danger) => { if (!skip.has(key)) items.push({ label, icon: ic, onSelect: fn, danger }); };
  const form = focus => mssSeasonForm(show, n, { focus, onChange: ch });
  if (st !== 'queue' && st !== 'up_next') add('rateSeason', v.final_score != null ? 'Edit rating' : 'Rate this season', 'ratingStar', () => form('ratings'));
  if (whole != null && st === 'completed') add('move', `Use the show’s ${mssR1(whole)} for this season`, 'ratingStar', () => mssMoveScore(show, n, ch));
  if (['watching', 'up_next', 'queue'].includes(st)) add(st === 'watching' ? 'done' : 'start', st === 'watching' ? 'Mark watched' : 'Start watching', st === 'watching' ? 'check' : 'play', () => st === 'watching' ? MSSProgress.finishShow(v, ch) : MSSProgress.start(v, ch));
  if (st === 'watching') { add('minus', '−1 episode', 'minus', () => MSSProgress.step(v, -1, ch)); add('pause', 'Taking a break', 'pause', () => MSSProgress.pause(v, ch)); }
  if (st === 'paused') add('resume', 'Resume', 'play', () => MSSProgress.resume(v, ch));
  if (st === 'queue') { add('upnext', 'Up next', 'skipForward', () => MSSProgress.upNext(v, ch)); add('doneQ', 'Mark watched', 'check', () => MSSProgress.finishShow(v, ch)); }
  if (st === 'up_next') add('watchlist', 'Back to Watchlist', 'bookmark', () => MSSProgress.toWatchlist(v, ch));
  if (st === 'dropped') add('pickup', 'Pick back up', 'play', () => MSSDrop.pickUp(v, { onChange: ch }));
  add('details', 'Status, dates and review', 'edit', () => form());
  if (['watching', 'paused'].includes(st) && typeof MSSEp !== 'undefined') add('rateEp', 'Rate episodes', 'episodes', () => MSSEp.rate(show, n, Math.max(1, v.episode || 1)));
  if (MSSFav.here(v)) items.push(MSSFav.menuItem(v));
  if (typeof MSSList !== 'undefined') add('list', 'Add to list', 'layers', () => MSSList.addTo(mssSeasonCard(show, n)));
  if (o.open) add('open', 'Open title', 'info', () => o.open(v));
  if (['watching', 'up_next', 'paused'].includes(st)) add('drop', 'Drop', 'drop', () => MSSDrop.drop(v, { onChange: ch }));
  items.push({ divider: true });
  add('delete', 'Remove this season', 'trash', () => mssRemoveSeason(v, { onChange: ch, onDelete: o.onDelete }), true);
  return items;
}
// The score a show had before its seasons were rated → one season's (one tap; the show then follows its seasons)
async function mssMoveScore(show, n, onChange) {
  try { await mssSaveSeason(show, n, {}, true); onChange?.(show); showToast(`Moved to ${mssSeasonTitle(show, n)}.`); return true; }
  catch (err) { console.error(err); showToast('Couldn’t move the score. Try again.', 'err'); return false; }
}
// The one season a whole-show score can go to in one tap: you've watched just one (0: none, or several)
const mssMoveSeason = e => { const seen = mssWholeScore(e) != null ? mssSeasonsSeen(e) : []; return seen.length === 1 ? seen[0] : 0; };

/* ── Lists that keep an order stay in it ──
   A list set to an order (sort_mode: Ratings Highest / Lowest, a specific rating, Date
   Watched, Release Date, A–Z) used to sort itself only when a title was added — change a
   score afterwards and it stayed where it was. Now, whenever one of your titles changes
   in a way an order can use, every list of yours holding it is put back in its order
   (MSSOrder, config.js) and saved, so it's right everywhere: the list page, popups,
   exports, other people looking at it. Titles added straight from Discover keep their
   places if this page can't look them up. Runs in the background; never blocks a save. */
const _MSS_ORDER_KEYS = ['ratings', 'final_score', 'completed_date', 'completed_at', 'status', 'title', 'year'];
async function mssResortLists(userId, entryId) {
  try {
    const { data: lists, error } = await sb.from('favorite_lists').select('id, items, sort_mode')
      .eq('user_id', userId).overlaps('items', [entryId, ...Array.from({ length: 40 }, (_, i) => `${entryId}~s${i + 1}`)]);   // (the title, or one of its seasons)
    if (error) throw error;
    const sorted = (lists || []).filter(l => l.sort_mode && l.sort_mode !== 'picked' && (l.items || []).length > 1);
    if (!sorted.length) return;
    const ids = [...new Set(sorted.flatMap(l => l.items).filter(id => !String(id).startsWith('tmdb:')))];
    const { data: ents } = await mssEntriesById(ids);
    const map = Object.fromEntries((ents || []).map(e => [e.id, e]));
    const discover = id => typeof MSSList !== 'undefined' && MSSList.isTmdbId(id) ? MSSList.tmdb(id) : null;
    for (const l of sorted) {
      if (!MSSOrder.reorder(l, l.sort_mode, id => map[id] || discover(id))) continue;
      const { error: e2 } = await sb.from('favorite_lists').update({ items: l.items }).eq('id', l.id).eq('user_id', userId);
      if (e2) throw e2;
      document.dispatchEvent(new CustomEvent('mss:list-resorted', { detail: { id: l.id, items: l.items } }));
    }
  } catch (err) { console.warn('Keeping lists in order:', err); }
}

/* ── Dropped (071): drop a title / pick it back up ──
   MSSDrop.drop(e, { onChange, onDropped })  asks first ("Drop it?"; a movie can note where you
                                    stopped, optional) on top of whatever is open, saves from inside the
                                    confirm (a failed save shows there with the buttons kept), then
                                    onDropped() and a toast with Undo
   MSSDrop.pickUp(e, { onChange }) back to Watching, right where you stopped */
const MSSDrop = (() => {
  let ov = null;
  function dialog() {
    if (ov) return ov;
    ov = document.createElement('div');
    ov.className = 'confirm-overlay'; ov.id = 'mssDropOverlay';
    ov.innerHTML = `<div class="confirm-card is-confirm is-safe" role="alertdialog" aria-modal="true" aria-labelledby="mssDropTitle" aria-describedby="mssDropMsg">
        <span class="cf-handle" aria-hidden="true"></span>
        <div class="cf-head">
          <div class="confirm-icon" aria-hidden="true">${icon('drop', 20)}</div>
          <div class="cf-text"><div class="confirm-title" id="mssDropTitle"></div><div class="confirm-msg" id="mssDropMsg"></div></div>
        </div>
        <div class="cf-banner" id="mssDropErr" role="alert" hidden></div>
        <fieldset class="drop-at" id="mssDropAt" hidden>
          <legend>Where did you stop? <small>optional</small></legend>
          <label><input type="number" id="mssDropH" min="0" max="9" inputmode="numeric" placeholder="0"><span>h</span></label>
          <label><input type="number" id="mssDropM" min="0" max="59" inputmode="numeric" placeholder="0"><span>m</span></label>
        </fieldset>
        <div class="confirm-actions">
          <button type="button" class="confirm-cancel" id="mssDropNo">Keep watching</button>
          <button type="button" class="confirm-ok is-safe" id="mssDropYes">Drop it</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', ev => { if (ev.target === ov) ov._mssClose?.(); });
    return ov;
  }
  // Asks, and saves when you say Drop it (still inside the confirm) → true once dropped, false if not
  function ask(e, o) {
    return new Promise(resolve => {
      const el = dialog(), $ = id => el.querySelector('#' + id), movie = mssIsMovieEntry(e);
      const at = mssDroppedAt(e);
      $('mssDropTitle').textContent = `Drop “${e.title || 'this'}”?`;
      $('mssDropMsg').textContent = movie
        ? 'It moves to Dropped. You can still rate it — that score won’t count toward your averages.'
        : `It moves to Dropped${at ? `, at ${at}` : ''}. You can pick it back up any time — a score you give it won’t count toward your averages.`;
      $('mssDropAt').hidden = !movie;
      $('mssDropErr').hidden = true;
      const m0 = Number(e.ratings?._dropped_at) || 0;
      $('mssDropH').value = m0 ? Math.floor(m0 / 60) : ''; $('mssDropM').value = m0 ? m0 % 60 : '';
      let busy = false;
      const done = v => { el._mssClose = null; mssConfirmClose(el, () => resolve(v)); };
      $('mssDropNo').onclick = () => { if (!busy) done(false); };
      $('mssDropYes').onclick = async () => {
        if (busy) return;
        const h = Math.max(0, Math.min(9, parseInt($('mssDropH').value) || 0)), m = Math.max(0, Math.min(59, parseInt($('mssDropM').value) || 0));
        const ratings = { ...(e.ratings || {}) };
        if (movie && (h || m)) ratings._dropped_at = h * 60 + m; else delete ratings._dropped_at;
        busy = true; $('mssDropErr').hidden = true;
        const yes = $('mssDropYes'), no = $('mssDropNo');
        yes.classList.add('btn-busy'); yes.setAttribute('aria-busy', 'true'); no.disabled = true;
        try {
          const { uid, prev } = await save(e, 'dropped', ratings, o);
          done(true);
          // "Why did you drop it?" → the title's Review (title-view.js), so you can say what made you stop
          if (!o.noWhy) mssDroppedPopup(e, { onWhy: async () => {
            if (typeof MSSViews === 'undefined') await mssLoadScript('js/title-view.js').catch(() => {});
            if (typeof MSSViews !== 'undefined') MSSViews.open(e._show && e._season ? e._show : e, { own: true, start: 'note', edit: true, ...(e._season ? { season: e._season } : {}) });
            else goToDetail(e.id, location.pathname.split('/').pop() || 'index.html', 'notes');
          } });
          showUndoToast('Moved to Dropped', async () => {
            if (e._season) { await mssSaveSeason(e, e._season, { status: prev.status }); return o.onChange?.(e._show); }
            await updateProgress(e.id, uid, prev);
            Object.assign(e, prev);
            o.onChange?.(e);
          });
        } catch (err) {
          console.error('MSSDrop.drop:', err);
          $('mssDropErr').innerHTML = `${icon('info', 16)}<span>Couldn’t drop it — check your connection and try again.</span>`;
          $('mssDropErr').hidden = false;
          yes.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(2px)' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(0)' }], { duration: 150, iterations: 2 });
        } finally { busy = false; yes.classList.remove('btn-busy'); yes.removeAttribute('aria-busy'); no.disabled = false; }
      };
      el._mssClose = () => { if (!busy) done(false); };
      mssConfirmOpen(el, { focus: movie ? '#mssDropH' : '#mssDropNo' });
    });
  }
  async function save(e, status, ratings, o) {
    const uid = window._navUser?.id || (await getCurrentUser()).id;
    const prev = { status: e.status, ratings: e.ratings };
    if (e._season) { await mssSaveSeason(e, e._season, { status }); o.onChange?.(e._show); return { uid, prev }; }   // just this season
    await updateProgress(e.id, uid, { status, ratings });
    Object.assign(e, { status, ratings });
    o.onChange?.(e);
    return { uid, prev };
  }
  async function drop(e, o = {}) {
    const ok = await ask(e, o);
    if (ok) o.onDropped?.();
    return ok;
  }
  async function pickUp(e, o = {}) {
    const ratings = { ...(e.ratings || {}) };
    delete ratings._dropped_at;
    try {
      await save(e, 'watching', ratings, o);
      showToast(`Picked “${e.title}” back up`);
      return true;
    } catch (err) { console.error('MSSDrop.pickUp:', err); showToast('Couldn’t update it — try again.', 'err'); return false; }
  }
  return { drop, pickUp };
})();

/* Titles by id, for lists and favourites: "<title id>~s1" gives that season's card (mssSeasonCard), anything else its entry.
   → { data, error } like a query; what you can't see, or a season that was removed, is left out. */
async function mssEntriesById(ids, cols = '*') {
  const want = [...new Set((ids || []).filter(Boolean).map(String))].filter(id => !id.startsWith('tmdb:')), shows = [...new Set(want.map(mssShowId))], by = {};
  for (let i = 0; i < shows.length; i += 300) {
    const { data, error } = await sb.from('entries').select(cols).in('id', shows.slice(i, i + 300));
    if (error) return { data: null, error };
    (data || []).forEach(e => { by[e.id] = e; });
  }
  const sz = want.filter(id => mssSeasonOfId(id) && by[mssShowId(id)]);
  if (sz.length) await mssLoadSeasonPosters([...new Set(sz.map(mssShowId))].map(id => by[id])).catch(() => {});
  return { data: want.map(id => { const e = by[mssShowId(id)], n = mssSeasonOfId(id);
    return !e || !n ? e : mssSeasonState(e, n) ? mssSeasonCard(e, n) : null; }).filter(Boolean), error: null };
}

/* ── Lists (073): a title you can't see still shows — name + poster only ──
   For the list item ids missing from map after the normal entries read, ask
   get_hidden_list_items (only ids in a list you can see) and add stand-ins:
   no score, note or status, so the popups show just its Info. Returns how many. */
async function mssFillHiddenListItems(ids, map) {
  const missing = [...new Set(ids || [])].filter(id => id && !String(id).startsWith('tmdb:') && !map[id]);
  if (!missing.length) return 0;
  const { data } = await sb.rpc('get_hidden_list_items', { p_ids: [...new Set(missing.map(mssShowId))] }).then(r => r, () => ({ data: [] }));
  const hid = {};
  (data || []).forEach(r => {
    hid[r.id] = { id: r.id, user_id: r.user_id, title: r.title, year: r.year, cat: r.cat, poster_url: r.poster_url,
      tmdb_id: r.tmdb_id, tmdb_type: r.tmdb_type, ratings: r.media_type ? { _media_type: r.media_type } : {},
      final_score: null, notes: null, status: null, genres: [], _hidden: true };
  });
  missing.forEach(id => { const e = hid[mssShowId(id)], n = mssSeasonOfId(id); if (e) map[id] = n ? { ...e, id, _show: e, _season: n, title: mssSeasonTitle(e, n), poster_url: mssSeasonPoster(e, n) || e.poster_url } : e; });
  return (data || []).length;
}

/* ── Quick create (from modal) ── */
async function quickCreate(payload, userId) {
  await _mssAgeCheck(payload);                     // above this account's age limit → refused first (088)
  // Check for duplicates two ways: by tmdb_id+type when we have one (more
  // reliable — catches remakes/retitles), AND by title as a fallback.
  // The title fallback used to only run when there was no tmdb_id at all,
  // which missed a real case: an existing entry added without a TMDB link
  // (tmdb_id is null) never matches a new tmdb-linked attempt on tmdb_id,
  // so it slipped through as "not a duplicate" and created a second copy.
  // Now the title check always runs if the tmdb_id check didn't find one —
  // but for a TMDB-linked title it only matches entries WITHOUT a TMDB link:
  // two different shows can share a name (Accused 2010 vs Accused 2023).
  let dupe = null;

  if (payload.tmdb_id && payload.tmdb_type) {
    const { data } = await sb.from('entries')
      .select('id,title,cat')
      .eq('user_id', userId)
      .eq('tmdb_id', payload.tmdb_id)
      .eq('tmdb_type', payload.tmdb_type)
      .limit(1);
    if (data && data.length) dupe = data[0];
  }

  if (!dupe && payload.title) {
    let qy = sb.from('entries')
      .select('id,title,cat')
      .eq('user_id', userId)
      .eq('title', payload.title);
    if (payload.tmdb_id) qy = qy.is('tmdb_id', null);
    const { data } = await qy.limit(1);
    if (data && data.length) dupe = data[0];
  }

  if (dupe) {
    const err = new Error('DUPLICATE:' + JSON.stringify(dupe));
    throw err;
  }

  const record = {
    user_id: userId,
    title:   payload.title,
    cat:     payload.cat,
    status:  payload.status,
    year:          payload.year          || null,
    description:   payload.description   || null,
    genres:        mssGenreList(payload.genres),
    poster_url:    payload.poster_url    || null,
    total_seasons: payload.total_seasons || null,
    total_eps:     payload.total_eps     || null,
    runtime_h:     payload.runtime_h     || null,
    runtime_m:     payload.runtime_m     || null,
    tmdb_id:       payload.tmdb_id       || null,
    tmdb_type:     payload.tmdb_type     || null,
    visibility:    payload.visibility    || 'anyone',   // who can see this title (073) — the Add to Library popup
    // Was hardcoded to {} — silently discarding anything the caller
    // passed here (completion year for ended shows, the detailed
    // per-season episode breakdown, the anime/cartoons Movie/TV
    // sub-type marker) regardless of whether TMDB actually had that
    // data. Every quick-created entry lost these fields permanently
    // unless the person happened to also edit it via the full detail
    // page afterward.
    ratings:       payload.ratings || {},
    watched:       0,
    // From the Diary: the day it was watched, or how far into a show (the Diary logs from these, 112)
    completed_date: payload.completed_date || null,
    season:        payload.season        || null,
    episode:       payload.episode       || null,
  };
  const { data, error } = await sb.from('entries').insert(record).select().single();
  if (error) throw error;
  _notifyQueuedFrom(data);
  mssDiaryNoticed(data.id, record.status === 'completed');
  return _mssWatched(data);
}

// If this title was added via "Add to Queue" on a friend's profile, tell
// that friend (see notify_friend_queued in 022 SQL). Fire-and-forget.
function _notifyQueuedFrom(entry) {
  try {
    const src = JSON.parse(sessionStorage.getItem('mssQueuedFrom') || 'null');
    if (!src || !entry) return;
    sessionStorage.removeItem('mssQueuedFrom');
    if (entry.visibility === 'private') return;   // added as Only me — nobody hears about it (the server checks too, 145)
    const fresh = Date.now() - src.t < 30 * 60 * 1000;
    const same = (src.title || '').trim().toLowerCase() === (entry.title || '').trim().toLowerCase();
    if (fresh && same) sb.rpc('notify_friend_queued', { p_owner: src.owner, p_entry: src.entry }).then(() => {}, () => {});
  } catch (_) {}
}

/* ── Poster upload (Cloudinary, signed by our Edge Function) ── */
async function uploadPoster(file, userId, entryId) {
  // Compress image before upload — converts PNG/large files to JPEG
  const compressed = await compressImage(file, 800, 0.85);
  // Picture check (config.js): refused pictures never upload, borderline ones go to the admins' review
  const verdict = await MSSImageCheck.allowed(compressed, 'poster');
  if (!verdict) throw Object.assign(new Error('PICTURE_REFUSED'), { refused: true });
  const data = await mssCloudinaryUpload(compressed);
  const url = data.secure_url.replace('/upload/', '/upload/w_500,q_auto,f_auto/');
  MSSImageCheck.review(verdict, 'poster', url);
  return url;
}
// One picture to your own Cloudinary folder (msf/posters/<your id>) → Cloudinary's answer ({ secure_url, … }).
// Posters (above) and your own title backdrops (mssTitleBackdropUpload, config.js) use it.
async function mssCloudinaryUpload(blob) {
  // Signed upload: our Edge Function (supabase/functions/cloudinary-sign) checks you're
  // signed in and signs this one upload with the Cloudinary secret, which never leaves
  // the server — so nobody can upload to the account without being a signed-in user.
  const { data: sig, error: sigErr } = await sb.functions.invoke('cloudinary-sign', { body: {} });
  if (sigErr || !sig?.signature) throw new Error('Couldn’t start the upload — try again.');
  const formData = new FormData();
  formData.append('file', blob);
  // public_id: the file's signed name (each signature makes one file) — sent only when the function gives one
  ['api_key', 'timestamp', 'signature', 'folder', 'public_id', 'allowed_formats'].forEach(k => { if (sig[k] != null) formData.append(k, sig[k]); });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(sig.cloud_name)}/image/upload`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Upload failed');
    return data;
  } catch(e) {
    clearTimeout(timeout);
    if (e.name === 'AbortError') throw new Error('Upload timed out. Check your connection.');
    throw e;
  }
}

// Compress any image to JPEG before upload — fixes large PNGs
function compressImage(file, maxWidth = 800, quality = 0.85) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement('canvas');
      let w = img.width, h = img.height;
      if (w > maxWidth) { h = Math.round(h * maxWidth / w); w = maxWidth; }
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      canvas.toBlob(blob => resolve(blob || file), 'image/jpeg', quality);
    };
    img.onerror = () => resolve(file);
    img.src = url;
  });
}

/* ── Profile helpers ── */
// What anyone may read of someone's profile — the columns a profile page shows. Signed out, it's all there is (131:
// account settings like time zone, language and notification choices are private to signed-out visitors).
const MSS_PUBLIC_PROFILE_BASE = 'id, username, display_name, bio, avatar_url, is_public, is_private, is_official, created_at, updated_at, '
  + 'top_picks, recommended, fav_tv, fav_movies, fav_anime, fav_cartoons, fav_actors, fav_directors, showcase, profile_layout, pinned_note_id';
const MSS_PUBLIC_PROFILE_MORE = [', fav_seasons, fav_episodes, fav_characters', ', location, pronouns_public'];   // 149 · 153
// run(cols) → a profiles query. Columns whose migration hasn't run don't exist yet: asked again without them.
async function mssPublicProfileQuery(run) {
  let more = MSS_PUBLIC_PROFILE_MORE, r;
  for (;;) {
    r = await run(MSS_PUBLIC_PROFILE_BASE + more.join(''));
    const gone = r.error && more.find(cols => cols.split(', ').some(c => c && (r.error.message || '').includes(c)));
    if (!gone) return r;
    more = more.filter(x => x !== gone);
  }
}
/* Who may be named on a title's page (Ratings, Notes, Friends) → { id: profile }. A private account isn't, not even to
   people who follow it, unless it turned on Settings › Privacy › Show me on title pages (155); its score still counts,
   unnamed. You always see yourself. Until 155 has run every private account stays hidden. A failed check names nobody. */
async function mssTitlePeople(ids, me) {
  const out = {}, all = [...new Set(ids)].filter(Boolean);
  let more = me ? ', show_on_titles' : '';   // signed out: a private account's titles never reach the page anyway
  for (let i = 0; i < all.length; i += 200) {
    const ask = () => sb.from('profiles').select('id, username, display_name, avatar_url, is_private' + more).in('id', all.slice(i, i + 200));
    let r = await ask();
    if (r.error && more) { more = ''; r = await ask(); }
    if (r.error) throw r.error;
    (r.data || []).forEach(p => { if (!p.is_private || p.show_on_titles === true || p.id === me) out[p.id] = p; });
  }
  return out;
}
// every column when signed in (your own settings), the public ones when signed out
const _profileSignedIn = async () => !!(await sb.auth.getSession()).data?.session;
async function getProfileByUsername(username) {
  const q = cols => sb.from('profiles').select(cols).eq('username', username).single();
  const { data, error } = await (await _profileSignedIn() ? q('*') : mssPublicProfileQuery(q));
  if (error) return null;
  return data;
}

async function getProfile(userId) {
  const q = cols => sb.from('profiles').select(cols).eq('id', userId).single();
  const { data, error } = await (await _profileSignedIn() ? q('*') : mssPublicProfileQuery(q));
  if (error) return null;
  return data;
}

/* ── Pronouns, and who takes followers (153) ──
   The one place MSF's sentences get "their / her / his" from. Never write they / their about one person by hand:
     const p = MSSPeople.pro(person or id)
     `added it to ${p.their} watchlist`   `${p.They} ${p.v('haven’t', 'hasn’t')} rated it yet`
   p = { they, them, their, theirs, They, Them, Their, Theirs, v(plural verb, singular verb) } — safe to put in HTML.
   Know them first: await MSSPeople.load([ids]) beside the page's other requests (one small request; never fails).
   Unknown, missing or broken → they / them / their. In the other languages the site always says "they": their
   translations are written for it, and swapping an English word can't make them agree.

     MSSPeople.PRESETS        [['they/them', 'They/Them'], …]        MSSPeople.custom(they, them, their) → 'fae/faer/faer' | null
     MSSPeople.label(v)       'She/Her', 'Fae/Faer'                  MSSPeople.closed(person or id) → true: takes no new followers */
const MSSPeople = (() => {
  // value → [they, them, their, theirs]. Two sets (she/they): the first is the one sentences use.
  const THEY = ['they', 'them', 'their', 'theirs'], HE = ['he', 'him', 'his', 'his'], SHE = ['she', 'her', 'her', 'hers'];
  const FORMS = { 'they/them': THEY, 'he/him': HE, 'he/his': HE, 'he/her': ['he', 'her', 'her', 'hers'], 'she/her': SHE, 'she/they': SHE, 'they/he': THEY, 'they/she': THEY,
    'it/its': ['it', 'it', 'its', 'its'], 'ze/zir': ['ze', 'zir', 'zir', 'zirs'], 'xe/xem': ['xe', 'xem', 'xyr', 'xyrs'] };
  const WORD = /^[\p{L}\p{M}’-]{1,12}$/u;                    // letters only: these words go straight into the page
  const cap = w => w.charAt(0).toUpperCase() + w.slice(1);
  const label = v => String(v || '').split('/').slice(0, 2).map(cap).join('/');
  const PRESETS = Object.keys(FORMS).map(v => [v, label(v)]);
  const clean = w => String(w || '').trim().toLowerCase().replace(/['‘]/g, '’');
  function custom(...words) { const w = words.map(clean); return w.length === 3 && w.every(x => WORD.test(x)) ? w.join('/') : null; }
  const valid = v => !!v && (Object.hasOwn(FORMS, v) || custom(...String(v).split('/')) === v);
  function forms(v) {
    let f = THEY;
    if ((typeof MSSI18n === 'undefined' || MSSI18n.lang === 'en') && valid(v)) f = FORMS[v] || (w => [...w, /s$/.test(w[2]) ? w[2] : w[2] + 's'])(v.split('/'));
    const [they, them, their, theirs] = f, many = they === 'they';
    return { they, them, their, theirs, They: cap(they), Them: cap(them), Their: cap(their), Theirs: cap(theirs), v: (plural, one) => many ? plural : one };
  }

  const know = new Map(), asked = new Map();   // id → { pronouns, closed } · id → the request it's in
  let off = false;                             // 153 hasn't run
  async function ask(ids) {
    const inn = await _profileSignedIn();      // signed out: only pronouns people show on their profile
    const { data, error } = await sb.from('profiles').select(inn ? 'id, pronouns, allow_followers' : 'id, pronouns_public').in('id', ids);
    if (error) { off = /pronouns|allow_followers/.test(error.message || ''); ids.forEach(id => asked.delete(id)); return; }
    data.forEach(p => know.set(p.id, { pronouns: p.pronouns || p.pronouns_public || null, closed: p.allow_followers === false }));
  }
  async function load(ids) {
    if (off) return;
    const want = [...new Set(ids)].filter(Boolean), fresh = want.filter(id => !asked.has(id));
    for (let i = 0; i < fresh.length; i += 100) {
      const part = fresh.slice(i, i + 100), p = ask(part).catch(() => part.forEach(id => asked.delete(id)));
      part.forEach(id => asked.set(id, p));
    }
    await Promise.all(want.map(id => asked.get(id)));
  }
  const of = (who, key) => (who && typeof who === 'object' ? who[key] ?? know.get(who.id)?.[key] : know.get(who)?.[key]);
  return { PRESETS, label, custom, valid, forms, load, pro: who => forms(of(who, 'pronouns')), raw: id => know.get(id)?.pronouns || null, closed: who => of(who, 'closed') === true };
})();

/* Who you can't reply to (153): reply_limits → { id: 'friends' | 'nobody' } — nobody in it: you may. The database checks
   again when you post. Until sql/153 runs, everyone may. */
async function mssReplyLimits(ids) {
  const want = [...new Set(ids)].filter(Boolean);
  if (!want.length || !(await _profileSignedIn())) return {};
  const { data, error } = await sb.rpc('reply_limits', { p_users: want });
  return error ? {} : (data || {});
}
// why: 'friends' | 'nobody' → the line shown instead of the box to write in
const mssReplyLimitText = (why, username) => why === 'nobody' ? `@${username || 'user'} has turned replies off.` : `Only @${username || 'user'}’s friends can reply.`;
const mssReplyOffHTML = (why, username) => `<p class="mss-reply-off">${icon('lock', 14)}<span>${escHTML(mssReplyLimitText(why, username))}</span></p>`;
// refused when posting (they changed the setting while the page was open)
const mssReplyRefused = err => /REPLIES_LIMITED|row-level security/i.test(err?.message || '');

async function updateProfile(userId, updates) {
  const { data, error } = await sb.from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function checkUsernameAvailable(username, currentUserId) {
  // maybeSingle() returns null (not an error) when 0 rows found
  const { data } = await sb.from('profiles')
    .select('id')
    .eq('username', username)
    .neq('id', currentUserId || '00000000-0000-0000-0000-000000000000')
    .maybeSingle();
  if (data) return false;
  // Someone's old username stays reserved for 14 days (104). The database has the last word on saving.
  const { data: held } = await sb.rpc('username_held', { p_name: username }).then(r => r, () => ({}));
  return !held; // true = available
}

// Old profile links: who an old username belongs to now, for 14 days after the change (104)
async function mssUsernameNow(oldName) {
  const { data } = await sb.rpc('username_now', { p_name: oldName }).then(r => r, () => ({}));
  return data || null;
}

async function isUsernameTaken(username) {
  const { data } = await sb.from('profiles')
    .select('id')
    .eq('username', username)
    .maybeSingle();
  return !!data;
}

/* ══════════════════════════════════════════
   FRIENDS
══════════════════════════════════════════ */

async function getFriendships(userId) {
  const { data: rows, error } = await sb.from('friendships')
    .select('*')
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
    .order('created_at', { ascending: false });
  if (error) { console.error('getFriendships:', error); return []; }
  if (!rows?.length) return [];

  // Collect all friend user IDs
  const friendIds = rows.map(f => f.requester_id === userId ? f.addressee_id : f.requester_id);
  const { data: profiles } = await sb.from('profiles').select('id,username,display_name,avatar_url,top_picks,profile_layout').in('id', friendIds);

  return rows.map(f => ({
    ...f,
    friendId:      f.requester_id === userId ? f.addressee_id : f.requester_id,
    iRequested:    f.requester_id === userId,
    friendProfile: profiles?.find(p => p.id === (f.requester_id === userId ? f.addressee_id : f.requester_id)) || null,
  }));
}

/* ── Following (083): you follow people; following each other = friends.
   A private account's followers are let in one by one (follow requests).
   Friendships (above) are kept in step by the database — read-only here. ── */
const _rpcOr = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw error; return data; };
// → 'following' | 'requested'
function followUser(userId)               { return _rpcOr('follow_user', { p_user: userId }); }
function unfollowUser(userId)             { return _rpcOr('unfollow_user', { p_user: userId }); }
function respondFollowRequest(userId, ok) { return _rpcOr('respond_follow_request', { p_user: userId, p_accept: !!ok }); }
function removeFollower(userId)           { return _rpcOr('remove_follower', { p_user: userId }); }
// Blocking (098): you stop following each other, and neither of you can follow or message the other
function blockUser(userId)                { return _rpcOr('block_user', { p_user: userId }); }
function unblockUser(userId)              { return _rpcOr('unblock_user', { p_user: userId }); }
function getMyBlocks()                    { return _rpcOr('my_blocks', {}); }
function setAccountPrivate(on)            { return _rpcOr('set_account_private', { p_on: !!on }); }
// Members by @username or display name (135) — the header search. Leaves out you, blocks either way, banned accounts.
// Until sql/135 runs: profiles directly, leaving out only the people you've blocked.
// → [{ id, username, display_name, avatar_url, is_private, is_official }]
async function searchUsers(q, limit = 8) {
  const s = String(q || '').trim().replace(/^@/, '').toLowerCase();
  if (s.length < 2) return [];
  const { data, error } = await sb.rpc('search_users', { p_q: s, p_limit: limit });
  if (!error) return data || [];
  if (error.code !== 'PGRST202' && error.code !== '42883') throw error;
  const me = window._navUser?.id, safe = s.replace(/[^a-z0-9_ -]/g, '');   // keeps the PostgREST or() filter well-formed
  if (safe.length < 2) return [];
  let qy = sb.from('profiles').select('id, username, display_name, avatar_url, is_private, is_official')
    .or(`username.ilike."*${safe}*",display_name.ilike."*${safe}*"`).not('username', 'is', null).limit(limit);
  if (me) qy = qy.neq('id', me);
  const [{ data: rows }, blocks] = await Promise.all([qy, me ? getMyBlocks().catch(() => []) : []]);
  const out = new Set((blocks || []).map(b => b.id)), rank = p => { const u = p.username.toLowerCase(); return u === s ? 0 : u.startsWith(s) ? 1 : 2; };
  return (rows || []).filter(p => !out.has(p.id)).sort((a, b) => rank(a) - rank(b) || a.username.localeCompare(b.username));
}
// { i_follow, follows_me ('none'|'pending'|'accepted'), is_private, can_see, followers, following, friends, requests (yours) }
function getFollowState(userId)           { return _rpcOr('get_follow_state', { p_user: userId }); }
// kind: 'followers' | 'following' | 'friends' | 'requests' (yours) | 'sent' (yours)
// → the people; someone else's list they keep private (130) → an empty list with .hidden = 'friends' | 'nobody'.
async function getFollowList(userId, kind, offset = 0) {
  const { data, error } = await sb.rpc('get_follow_list_v2', { p_user: userId, p_kind: kind, p_offset: offset });
  if (error) throw error;
  return data?.hidden ? Object.assign([], { hidden: data.hidden }) : (data || []);
}
// How you and someone stand, as one word — for buttons
function followRelation(st) {
  if (!st) return 'none';
  if (st.i_follow === 'accepted' && st.follows_me === 'accepted') return 'friends';
  if (st.i_follow === 'accepted') return 'following';
  if (st.i_follow === 'pending') return 'requested';
  if (st.follows_me === 'accepted') return 'follows_you';
  return 'none';
}

/* ── Reports (086): one per person per thing; admins read them in Admin → Safety ── */
// → 'ok' | 'already'
function reportContent(kind, id, reason, details) { return _rpcOr('report_content', { p_kind: kind, p_target: id, p_reason: reason, p_details: details || null }); }
async function adminReports(status = 'open') { return (await _rpcOr('admin_reports', { p_status: status })) || []; }
async function adminReportCount() { try { return Number(await _rpcOr('admin_report_count', {})) || 0; } catch { return 0; } }
// action ('removed' | 'banned') → the reporters and the owner are told (087)
function adminResolveReport(id, status, action) { return _rpcOr('admin_resolve_report', { p_id: id, p_status: status, p_action: action || null }); }

// Follow requests waiting for you (a private account) — the nav's badge
async function countPendingRequests(userId) {
  const { count } = await sb.from('follows')
    .select('follower_id', { count: 'exact', head: true })
    .eq('followee_id', userId)
    .eq('status', 'pending');
  return count || 0;
}

async function getFriendEntries(friendUserId) {
  const { data, error } = await sb.from('entries')
    .select('*')
    .eq('user_id', friendUserId)
    .order('created_at', { ascending: false });
  if (error) { console.error('getFriendEntries:', error); return []; }
  return data || [];
}

/* ── Comments ── */
// ext: a reply to an item from another source in a title's Comments tab — { src: 'note' | 'list' | 'ep', id } (120)
async function addComment(entryId, content, replyTo = null, ext = null) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Not authenticated');
  const record = { entry_id: entryId, author_id: user.id, content: content.trim() };
  if (replyTo) record.reply_to = replyTo;
  if (ext) { record.reply_src = ext.src; record.reply_ext = ext.id; }
  const { data, error } = await sb
    .from('comments')
    .insert(record)
    .select('id, content, created_at, author_id, reply_to, profiles(username, avatar_url)')
    .single();
  if (error) throw error;
  return data;
}

/* ══════════════════════════════════════════
   TMDB TITLE DETAIL PAGE — social stats + own-entry lookup
══════════════════════════════════════════ */

/* Site-wide counts of how many users have this exact TMDB title in their
   library, broken down by status. No user identity is fetched — just status
   values — since this is only ever shown as an aggregate count. */
async function getTmdbLibraryStats(tmdbId, tmdbType) {
  const { data, error } = await sb.from('entries')
    .select('status')
    .eq('tmdb_id', tmdbId)
    .eq('tmdb_type', tmdbType);
  if (error) { console.error('getTmdbLibraryStats:', error); return { total: 0, queue: 0, watching: 0, completed: 0 }; }
  const rows = data || [];
  const count = s => rows.filter(r => r.status === s).length;
  return {
    total:     rows.length,
    queue:     count('queue') + count('up_next'),
    watching:  count('watching') + count('paused'),
    completed: count('completed') + count('ongoing'),
  };
}

/* Site-wide average final_score for this TMDB title (the "MyScreenFolio rating") —
   only pulls the score column, no user identity. */
async function getTmdbAvgScore(tmdbId, tmdbType, title, year) {
  const { data, error } = await sb.rpc('get_tmdb_avg_score', { p_tmdb_id: tmdbId, p_tmdb_type: tmdbType, p_title: title || null, p_year: year ? Number(year) : null });
  if (error) { console.error('getTmdbAvgScore:', error); return { avg: null, count: 0 }; }
  const row = Array.isArray(data) ? data[0] : data;
  const count = row ? Number(row.rating_count) || 0 : 0;
  if (!count) return { avg: null, count: 0 };
  return { avg: Number(row.avg_score), count };
}

/* The same for many titles in one request (get_tmdb_avg_scores, sql/122; at most 200): [{ tmdb_id, tmdb_type }]
   → [{ key: 'movie:550', avg, count }], only those somebody has rated. */
async function getTmdbAvgScores(items) {
  if (!items.length) return [];
  const { data, error } = await sb.rpc('get_tmdb_avg_scores', { p_items: items.slice(0, 200) });
  if (error) throw error;
  return (data || []).map(r => ({ key: `${r.tmdb_type}:${r.tmdb_id}`, avg: Number(r.avg_score), count: Number(r.rating_count) || 0 }));
}

/* The signed-in user's own entry for this TMDB title, if they've already added it */
async function getOwnEntryByTmdb(userId, tmdbId, tmdbType, title) {
  // Uses limit(1) + take-the-first-row instead of .maybeSingle() —
  // maybeSingle() throws if more than one row matches, which silently
  // broke this check (returning null, i.e. "not owned") for any title
  // that already had duplicate entries from a past race-condition bug —
  // which then let the page think it was safe to add yet another one.
  // No TMDB id (an unlinked title) → go straight to the title match below
  if (tmdbId) {
    const { data, error } = await sb.from('entries')
      .select('*')
      .eq('user_id', userId)
      .eq('tmdb_id', tmdbId)
      .eq('tmdb_type', tmdbType)
      .order('created_at', { ascending: true })
      .limit(1);
    if (error) { console.error('getOwnEntryByTmdb:', error); return null; }
    if (data && data[0]) return data[0];
  }

  // Fall back to a title match — catches entries that were added without
  // a TMDB link (tmdb_id/tmdb_type are null there), which the check above
  // can never match against a real numeric tmdb_id. Without this, a title
  // already in the library under a manually-created entry would still show
  // "Add to Library" instead of "In your library".
  // With a TMDB id, only UNLINKED entries count: a linked entry with the same
  // name is a different title (Accused 2010 vs Accused 2023).
  if (title) {
    let qy = sb.from('entries')
      .select('*')
      .eq('user_id', userId)
      .eq('title', title);
    if (tmdbId) qy = qy.is('tmdb_id', null);
    const { data: byTitle, error: err2 } = await qy
      .order('created_at', { ascending: true })
      .limit(1);
    if (err2) { console.error('getOwnEntryByTmdb (title fallback):', err2); return null; }
    if (byTitle && byTitle[0]) return byTitle[0];
  }
  return null;
}

/* ── Recently Viewed (home page section) ──
   Capped to the 20 most recent per user — each row is tiny (id/title/
   poster URL/timestamp), so even at the cap this is a few KB total,
   not a real storage concern. Re-viewing a title removes its old row
   first so it moves to the top instead of appearing twice. ── */
async function recordRecentlyViewed(userId, tmdbId, tmdbType, title, posterUrl) {
  if (!userId || !tmdbId || !tmdbType) return;
  try {
    await sb.from('recently_viewed').delete()
      .eq('user_id', userId).eq('tmdb_id', tmdbId).eq('tmdb_type', tmdbType);
    await sb.from('recently_viewed').insert({
      user_id: userId, tmdb_id: tmdbId, tmdb_type: tmdbType,
      title: title || '', poster_url: posterUrl || null,
    });
    const { data: all } = await sb.from('recently_viewed')
      .select('id').eq('user_id', userId).order('viewed_at', { ascending: false });
    if (all && all.length > 20) {
      const staleIds = all.slice(20).map(r => r.id);
      await sb.from('recently_viewed').delete().in('id', staleIds);
    }
  } catch (e) { console.error('recordRecentlyViewed:', e); }
}

async function getRecentlyViewed(userId, limit = 12) {
  const { data, error } = await sb.from('recently_viewed')
    .select('*').eq('user_id', userId).order('viewed_at', { ascending: false }).limit(limit);
  if (error) { console.error('getRecentlyViewed:', error); return []; }
  return data || [];
}

/* ── Pinned friend (one at a time — setting a new pin naturally replaces
   any previous one, since it's a single column, not a list) ── */
async function setPinnedFriend(userId, friendId) {
  const { error } = await sb.from('profiles').update({ pinned_friend_id: friendId }).eq('id', userId);
  if (error) { console.error('setPinnedFriend:', error); throw error; }
}

/* ── Stats helper ── */
function computeStats(entries) {
  const completed = entries.filter(e => e.status === 'completed' || e.status === 'ongoing');
  const watching  = entries.filter(e => e.status === 'watching');
  const queue     = entries.filter(e => e.status === 'queue' || e.status === 'up_next');   // Up Next = planned, part of the watchlist
  const rated     = completed.filter(e => liveScore(e) != null);
  const avgScore  = rated.length
    ? (rated.reduce((s, e) => s + Number(liveScore(e)), 0) / rated.length).toFixed(2)
    : null;
  // a film is a film in any category (an anime or cartoon film too: mssIsMovieEntry)
  const isFilm = e => mssIsMovieEntry(e);
  // episodes and time count every rewatch (mssEpsWatched / mssMovieMinsWatched, config.js); the title counts don't
  const epsOf = mssEpsWatched;
  const shows = entries.filter(e => !isFilm(e) && epsOf(e) > 0);
  const totalEps  = shows.reduce((sum, e) => sum + epsOf(e), 0);
  // episode time: the episodes you've watched × the show's usual episode length (TMDB's, kept as ratings._ep_runtime)
  const epMins = shows.reduce((sum, e) => sum + epsOf(e) * (Number(e.ratings?._ep_runtime) || 0), 0);
  const epUnknown = shows.filter(e => epsOf(e) > 0 && !(Number(e.ratings?._ep_runtime) > 0)).length;   // shows without a length yet
  const movieMins = entries.filter(isFilm).reduce((sum, e) => sum + mssMovieMinsWatched(e), 0);
  const wtH = Math.floor(movieMins / 60);
  const wtM = movieMins % 60;
  const watchTime = movieMins ? (wtH ? `${wtH}h ${wtM}m` : `${wtM}m`) : null;
  const dropped = entries.filter(e => e.status === 'dropped').length;
  return { total: entries.length, completed: completed.length, watching: watching.length, queue: queue.length, dropped, avgScore, totalEps: totalEps || 0, watchTime, movieMins, epMins, epUnknown };
}

/* Episode lengths for Episode time / Total time: each show you've watched episodes of keeps TMDB's usual episode
   length in ratings._ep_runtime (0 = TMDB doesn't say). New and refreshed shows get it from _refreshTmdbSeasonData
   (nav.js); this fills in the ones from before, up to `max` per call, a few at a time. Your own entries only.
   Resolves to how many it filled (the caller counts again when it's > 0). */
async function mssFillEpRuntimes(entries, userId, max = 40) {
  if (!userId || typeof tmdbFetch !== 'function') return 0;
  const todo = (entries || []).filter(e => e.user_id === userId && e.tmdb_id && e.tmdb_type === 'tv' && !mssIsMovieEntry(e)
    && e.status !== 'queue' && e.status !== 'up_next' && e.ratings?._ep_runtime == null).slice(0, max);
  let filled = 0;
  for (let i = 0; i < todo.length; i += 5) {
    await Promise.all(todo.slice(i, i + 5).map(async e => {
      try {
        const res = await tmdbFetch(`${TMDB_BASE}/tv/${e.tmdb_id}?language=en-US`);
        if (!res.ok) return;
        const d = await res.json(), len = Number(d.episode_run_time?.[0] || d.last_episode_to_air?.runtime || 0) || 0;
        const ratings = { ...(e.ratings || {}), _ep_runtime: len };
        const { error } = await sb.from('entries').update({ ratings }).eq('id', e.id).eq('user_id', userId);
        if (error) return;
        e.ratings = ratings; if (len) filled++;
      } catch {}
    }));
  }
  return filled;
}