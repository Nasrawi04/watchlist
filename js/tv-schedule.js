/* ═══════════════════════════════════════════════════════════════
   tv-schedule.js — release dates from TMDB (MSSSchedule)

   For the shows you track (Watching, Up Next, Taking a Break, To Be
   Continued, Watchlist) it reads TMDB's schedule: where you are and what's
   next (progress), the next season (nextSeason). The pages that show it:
   releases.html and Discover (releases.js, release-guide.js, release-preview.js).

   Release notifications (nav.js runs this on every page, at most every
   3 hours per person — the database skips ones already sent, 042/044):
     • episodes that aired in the last 7 days of a show you track (and
       after you added it), one notification per show per release day
       → add_new_episode_notifications
     (A show you'd caught up on stays To Be Continued in the database; once newOut()
      finds an episode out past your progress, the Library pages show it in Watching's
      Up next with Start — library-view.js. Nothing is written until you press Start.)
     • a movie on your Watchlist / Up Next coming out in your country —
       in cinemas, then to stream / buy, in the last 14 days (TMDB
       release dates; MSSRegion)
       → add_release_notifications

     MSSSchedule.load(uid)            your tracked shows → [{ e: entry, d: details }]
     MSSSchedule.progress(e, d) / nextSeason(d)
     MSSSchedule.cameBack(e, d)       a Watched show with a new season since you finished it
     MSSSchedule.sync(items, uid)     counts and your place kept right by themselves
     MSSSchedule.checkReleases(uid)   records release notifications
     MSSSchedule.airings(id, d, from, to) / movieDay(id)   dated episodes / a movie's date where you are (releases.js)
   TMDB show details are cached for 12 hours on the device.
   Requires config.js, db.js, nav.js (tmdbFetch).
═══════════════════════════════════════════════════════════════ */

const MSSSchedule = (() => {
  const STORE = 'mss_tv_sched_v3',   // v3: fresh TMDB details for everyone (a stale schedule kept showing "new episodes")
        TTL = 12 * 36e5, DAY = 864e5;
  const TRACKED = ['watching', 'up_next', 'paused', 'ongoing', 'queue'];
  try { localStorage.removeItem('mss_tv_sched_v2'); Object.keys(localStorage).filter(k => k.startsWith('mss_ys_html_')).forEach(k => localStorage.removeItem(k)); } catch {}   // (old copies)
  const cache = (() => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { return {}; } })();
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

  async function details(id) {
    const hit = cache[id];
    // Kept 12 h — except when the episode it said was next has aired since: that's exactly when a show
    // you're waiting on gets something new, so it's asked again then (once; the fresh copy has a later "next")
    const nextAired = hit?.d?.next?.air && hit.d.next.air < ymd(new Date());
    if (hit && Date.now() - hit.t < TTL && !nextAired) return hit.d;
    try {
      // straight from TMDB (not the device's day-old copy) — the schedule is about what's out now
      const res = await tmdbFetch(`${TMDB_BASE}/tv/${id}?language=en-US`, { cache: 'reload' });
      if (!res.ok) return hit?.d || null;
      const x = await res.json();
      // Series-wide episode numbers (One Piece) → the episode's place in its season
      const before = sn => (x.seasons || []).filter(z => z.season_number > 0 && z.season_number < sn).reduce((a, z) => a + (z.episode_count || 0), 0);
      const ep = e => {
        if (!e) return null;
        const size = (x.seasons || []).find(z => z.season_number === e.season_number)?.episode_count || 0;
        const n = size && e.episode_number > size ? e.episode_number - before(e.season_number) : e.episode_number;
        return { s: e.season_number, n: n > 0 ? n : e.episode_number, name: e.name, air: e.air_date, still: e.still_path };
      };
      const d = {
        name: x.name, poster: x.poster_path, status: x.status, inProd: !!x.in_production, score: x.vote_average || null, votes: x.vote_count || 0,
        next: ep(x.next_episode_to_air), last: ep(x.last_episode_to_air),
        seasons: (x.seasons || []).filter(s => s.season_number > 0).map(s => ({ s: s.season_number, air: s.air_date, eps: s.episode_count, poster: s.poster_path })),
      };
      cache[id] = { t: Date.now(), d };
      const keys = Object.keys(cache);
      if (keys.length > 400) keys.sort((a, b) => cache[a].t - cache[b].t).slice(0, keys.length - 400).forEach(k => delete cache[k]);
      try { localStorage.setItem(STORE, JSON.stringify(cache)); } catch {}
      return d;
    } catch { return hit?.d || null; }
  }

  async function load(uid) {
    const data = await mssAllRows(() => sb.from('entries').select('id,title,cat,year,genres,status,poster_url,tmdb_id,tmdb_type,season,episode,watched,ratings,created_at,completed_date,completed_at,progress_at')
      .eq('user_id', uid).eq('tmdb_type', 'tv').not('tmdb_id', 'is', null).in('status', TRACKED).order('id'));
    const list = data.filter(e => !(e.ratings?._media_type === 'movie'));
    const out = [];
    for (let i = 0; i < list.length; i += 4) {
      const chunk = list.slice(i, i + 4);
      const ds = await Promise.all(chunk.map(e => details(e.tmdb_id)));
      chunk.forEach((e, j) => { if (ds[j]) out.push({ e, d: ds[j] }); });
    }
    return out;
  }

  // Aired episodes, season by season, from the kept details (mssAired's rule) → [6, 5, 5]
  function airedSizes(d) {
    const last = latest(d), out = [];
    if (last) for (const x of d.seasons) { if (x.s > last.s) break; out[x.s - 1] = x.s < last.s ? x.eps || 0 : Math.min(x.eps || last.n, last.n); }
    return Array.from(out, x => x || 0);
  }
  const latest = (d, before = '~') => [d.last, d.next].filter(x => x?.air && x.air <= ymd(new Date()) && x.air < before).sort((a, b) => b.s - a.s || b.n - a.n)[0];
  // The day you'd seen all there was: the day you finished, or the day you said so here if that's later (an old favourite added or
  // marked today with a 2020 date: everything out by today is seen). progress_at: the database's, when its status or place last changed
  const doneDay = e => [e.completed_at || e.completed_date, e.progress_at, e.created_at, e.ratings?._caught?.on].filter(Boolean).map(x => ymd(new Date(x))).sort().pop() || '';
  /* A Watched show with a new season since (owner, 18 Dec 2026) → { s, n, air: the latest episode, caught: { s, n } where you were,
     sizes: aired episodes by season, more: how many are new } or null. A season that started after doneDay; or, for shows TMDB
     keeps as one long season (anime), episodes after a break of 45 days or more — never just the last weeks of a season. */
  async function cameBack(e, d) {
    const last = d && latest(d, ymd(new Date())), day = doneDay(e);
    if (!last || !day || last.air <= day) return null;
    const bd = airedSizes(d), sum = k => bd.slice(0, k).reduce((a, b) => a + b, 0);
    const fresh = d.seasons.find(x => x.air && x.air > day && x.s <= last.s);
    let caught = null;
    if (fresh) { for (let s = fresh.s - 1; s > 0 && !caught; s--) if (bd[s - 1]) caught = { s, n: bd[s - 1] }; }
    else {
      const eps = (await seasonEps(e.tmdb_id, last.s)).filter(x => x.air && x.air <= last.air), i = eps.findIndex(x => x.air > day);
      if (i > 0 && (new Date(eps[i].air) - new Date(eps[i - 1].air)) / DAY >= 45) caught = { s: last.s, n: i };
    }
    return caught ? { ...last, caught, sizes: bd, more: sum(bd.length) - sum(caught.s - 1) - caught.n } : null;
  }
  /* Where you are in a show and what's next → { s, n: your next episode, seen: episodes behind you, behind: how many are out
     past where you are, air: when the next one to come airs (or null), over: it has ended }. (The Episode Guide, release-guide.js) */
  function progress(e, d) {
    const todayS = ymd(new Date()), size = s => d.seasons.find(x => x.s === s)?.eps || 0;
    const before = s => d.seasons.filter(x => x.s < s).reduce((a, x) => a + (x.eps || 0), 0);
    const last = latest(d), out = last ? before(last.s) + last.n : 0, p = mssPlace(e);
    let { s, n } = p;
    if (e.status === 'ongoing') {                       // caught up, unless something's out since (newOut knows)
      const fresh = newOut(e, d);
      if (!fresh && last) ({ s, n } = last);
      else if (fresh && p.guess) { s = fresh.s; n = (d.seasons.find(x => x.s === s)?.air || '') > doneDay(e) ? 0 : fresh.n - 1; }
    }
    const seen = before(s) + n, behind = Math.max(0, out - seen);
    n += 1;
    if (size(s) && n > size(s) && d.seasons.some(x => x.s > s)) { s = d.seasons.find(x => x.s > s).s; n = 1; }
    const next = d.next?.air && d.next.air > todayS ? d.next : null;
    if (!behind && next) ({ s, n } = next);
    return { s, n, seen, behind, air: next?.air || null, over: d.status === 'Ended' || d.status === 'Canceled' };
  }
  /* Keeps your shows' season and episode counts up to date by themselves, and your place with them (owner, 18 Dec 2026) —
     items: [{ e, d }] (load), uid. Runs where your shows are listed (Library, Home, the Episode Guide); writes only what changed:
       • new seasons / episodes out → the counts. A show you'd caught up on keeps your place: ratings._caught when no season ·
         episode is saved, and total_eps stays the episodes you've seen (stats and medals count those)
       • counts that included episodes not out yet → the aired ones; progress past the last aired episode → that one
       • an episode past its season's end → its real season · episode (mssPlace)
     Season · episode only ever move BACK here: the Diary logs a move forward as watched today.
     → true when anything changed */
  async function sync(items, uid) {
    let changed = false;
    if (!uid) return changed;
    for (const { e, d } of items) {
      if (!d || !['watching', 'up_next', 'paused', 'ongoing'].includes(e.status) || mssIsMovieEntry(e) || mssIsAnthology(e)) continue;
      const bd = airedSizes(d), old = Array.isArray(e.ratings?._season_breakdown) ? e.ratings._season_breakdown.map(n => Number(n) || 0) : [];
      if (!bd.some(Boolean)) continue;
      const place = mssPlace(e), same = JSON.stringify(old) === JSON.stringify(bd), end = bd.reduce((a, b) => a + b, 0), upd = {};
      // counts already right, but a show you'd caught up on has no place saved and more is out since: that's saved now
      const lost = e.status === 'ongoing' && place.guess && !!newOut(e, d);
      if (same && !place.fixed && !lost) continue;
      const ratings = { ...(e.ratings || {}), _season_breakdown: bd };
      upd.total_seasons = bd.length; upd.total_eps = end;
      if (e.status === 'ongoing') {
        const fresh = newOut(e, d);
        if (fresh && e.episode == null && !ratings._caught) {
          let c = { s: place.s, n: place.n };
          if (place.guess) {                            // only the day you finished is known: what was out by then
            const day = doneDay(e), was = d.seasons.filter(x => x.air && x.air <= day).pop();
            if (!was) continue;
            const eps = (await seasonEps(e.tmdb_id, was.s)).filter(x => x.air && x.air <= day).length;
            c = { s: was.s, n: Math.min(eps || bd[was.s - 1] || 0, bd[was.s - 1] || 0) };
          }
          ratings._caught = c;
        }
        if (fresh) { const now = mssPlace({ ...e, ratings }); upd.total_eps = now.seen; }
      }
      if (place.fixed) Object.assign(upd, { season: place.s, episode: place.n, watched: place.seen });
      else if (e.season != null && e.episode != null) {
        const ls = bd.length, ln = bd[ls - 1];
        if (place.s > ls || (place.s === ls && place.n > ln)) {        // walked into episodes not out yet
          Object.assign(upd, { season: ls, episode: ln, watched: end });
          if (e.status === 'watching') upd.status = 'ongoing';
        }
      }
      upd.ratings = ratings;
      try { await updateProgress(e.id, uid, upd); } catch (err) { console.warn('Show counts:', e.title, err); continue; }
      Object.assign(e, upd); changed = true;
      if (upd.status === 'ongoing') showToast(`${e.title}: you’re all caught up — it waits in Watched until new episodes air.`);
    }
    return changed;
  }
  // The next season still to start → { s, air (null: announced, no date), poster }, or null
  function nextSeason(d) {
    const todayS = ymd(new Date()), of = (s, air) => ({ s, air, poster: d.seasons.find(x => x.s === s)?.poster || null });
    if (d.next?.n === 1 && d.next.air >= todayS) return of(d.next.s, d.next.air);
    const future = d.seasons.find(x => x.air && x.air > todayS);
    if (future) return of(future.s, future.air);
    if (d.inProd && d.status === 'Returning Series' && !d.next && (!d.last || d.last.n >= (d.seasons.find(x => x.s === d.last.s)?.eps || 0))) return of((d.last?.s || 0) + 1, null);
    return null;
  }

  /* ── Release notifications ── */
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  // Small device caches for the extra TMDB lookups (episode lists 6 h, movie release dates 12 h)
  function store(key, ttl, max = 150) {
    let m = {};
    try { m = JSON.parse(localStorage.getItem(key) || '{}'); } catch {}
    return {
      get: k => (m[k] && Date.now() - m[k].t < ttl ? m[k].d : undefined),
      set(k, d) {
        m[k] = { t: Date.now(), d };
        const ks = Object.keys(m);
        if (ks.length > max) ks.sort((a, b) => m[a].t - m[b].t).slice(0, ks.length - max).forEach(x => delete m[x]);
        try { localStorage.setItem(key, JSON.stringify(m)); } catch {}
      },
    };
  }
  const seasonStore = store('mss_tv_season_v1', 6 * 36e5), movieStore = store('mss_movie_release_v1', TTL);
  async function seasonEps(id, s) {
    const k = id + ':' + s, hit = seasonStore.get(k);
    if (hit) return hit;
    try {
      const res = await tmdbFetch(`${TMDB_BASE}/tv/${id}/season/${s}?language=en-US`);
      if (!res.ok) return [];
      const eps = ((await res.json()).episodes || []).map(e => ({ n: e.episode_number, name: e.name || '', air: e.air_date || null, type: e.episode_type || '' }));
      seasonStore.set(k, eps);
      return eps;
    } catch { return []; }
  }
  // Series-wide episode numbers (One Piece) → the episode's place in its season
  function placeIn(d, s, n) {
    const size = d.seasons.find(x => x.s === s)?.eps || 0;
    const at = size && n > size ? n - d.seasons.filter(x => x.s < s).reduce((a, x) => a + (x.eps || 0), 0) : n;
    return at > 0 ? at : n;
  }
  /* A show's episodes dated from … to (both YYYY-MM-DD) → [{ s, n, name, air, type }] (the Release Calendar, releases.js) */
  async function airings(id, d, from, to) {
    const nums = new Set(), began = d.seasons.filter(x => x.air && x.air <= to);
    if (d.next?.air && d.next.air <= to) nums.add(d.next.s);
    if (d.last?.air && d.last.air >= from) nums.add(d.last.s);
    if (nums.size && began.length) nums.add(began[began.length - 1].s);   // the season running by then
    began.filter(x => x.air >= from).forEach(x => nums.add(x.s));
    const out = [];
    for (const s of nums) (await seasonEps(id, s)).filter(x => x.air && x.air >= from && x.air <= to).forEach(x => out.push({ ...x, s, n: placeIn(d, s, x.n) }));
    return out;
  }
  // A movie's release dates by country (TMDB types: 2 / 3 in cinemas, 4 to stream / buy, 6 on TV)
  async function movieInfo(id) {
    let d = movieStore.get(String(id));
    if (d === undefined) {
      try {
        const res = await tmdbFetch(`${TMDB_BASE}/movie/${id}?language=en-US&append_to_response=release_dates`);
        if (!res.ok) return null;
        const x = await res.json();
        d = { poster: x.poster_path, primary: x.release_date || null, score: x.vote_average || null, votes: x.vote_count || 0,
              byRegion: Object.fromEntries((x.release_dates?.results || []).map(r => [r.iso_3166_1, (r.release_dates || []).map(z => [z.type, (z.release_date || '').slice(0, 10)])])) };
        movieStore.set(String(id), d);
      } catch { return null; }
    }
    return d;
  }
  /* The day a movie comes out for you: your country's date, else the US one, else TMDB's own
     → { day, kind: 'cinema' | 'digital' | '', region } (region null: no country's date), or null */
  async function movieDay(id) {
    const d = await movieInfo(id);
    if (!d) return null;
    for (const region of [...new Set([MSSRegion.guess()[0], 'US'])]) {
      const first = types => (d.byRegion[region] || []).filter(([t, day]) => types.includes(t) && day).map(([, day]) => day).sort()[0];
      const cinema = first([2, 3]), day = cinema || first([4, 6]);
      if (day) return { day, kind: cinema ? 'cinema' : 'digital', region, score: d.score, votes: d.votes };
    }
    return d.primary ? { day: d.primary, kind: '', region: null, score: d.score, votes: d.votes } : null;
  }
  async function movieDates(id) {
    const d = await movieInfo(id);
    if (!d) return null;
    const first = (region, types) => ((d.byRegion[region] || []).filter(([t, day]) => types.includes(t) && day).map(([, day]) => day).sort()[0]) || null;
    const region = MSSRegion.guess().find(r => d.byRegion[r]) || null;
    return {
      poster: d.poster, region,
      cinema: (region && first(region, [2, 3])) || first('US', [2, 3]) || d.primary,
      digital: (region && first(region, [4])) || first('US', [4]),
    };
  }
  async function send(fn, items) {
    let added = 0;
    for (let i = 0; i < items.length; i += 50) {
      try { const { data } = await sb.rpc(fn, { items: items.slice(i, i + 50) }); added += Number(data) || 0; } catch {}
    }
    return added;
  }
  const CHECK_EVERY = 3 * 36e5;
  let checking = null;
  function checkReleases(uid) {
    if (!uid || checking) return checking || Promise.resolve(0);
    const KEY = 'mss_release_check_' + uid;
    try { if (Date.now() - Number(localStorage.getItem(KEY) || 0) < CHECK_EVERY) return Promise.resolve(0); localStorage.setItem(KEY, String(Date.now())); } catch {}
    return (checking = runCheck(uid).catch(err => { console.warn('Release check:', err); return 0; }).finally(() => { checking = null; }));
  }
  async function runCheck(uid) {
    const todayS = ymd(new Date());
    // From: N days back, and never before the day before you added the title
    const from = (days, created) => ymd(new Date(Math.max(+today() - days * DAY, created ? +new Date(new Date(created).toDateString()) - DAY : 0)));

    // TV: episodes out in the last 7 days — the ones that came out together share one notification
    const episodes = [];
    for (const { e, d } of await load(uid)) {
      const since = from(7, e.created_at), seasons = new Set();
      if (d.last?.air && d.last.air >= since) seasons.add(d.last.s);
      if (d.next?.air && d.next.air <= todayS) seasons.add(d.next.s);      // aired since TMDB details were cached
      for (const s of seasons) {
        const size = d.seasons.find(x => x.s === s)?.eps || 0;
        const days = {};
        (await seasonEps(e.tmdb_id, s)).filter(x => x.air && x.air >= since && x.air <= todayS).forEach(x => {
          (days[x.air] = days[x.air] || []).push({ n: placeIn(d, s, x.n), name: x.name });
        });
        Object.entries(days).forEach(([air, eps]) => episodes.push({ entry_id: e.id, title: e.title,
          poster_url: e.poster_url || (d.poster ? TMDB_IMG + d.poster : null), tmdb_id: String(e.tmdb_id), season: String(s),
          episodes: eps.map(x => x.n), season_size: size || null, episode_name: eps.length === 1 ? eps[0].name : null, air_date: air }));
      }
    }

    // Movies on your Watchlist / Up Next: out in cinemas, then to stream / buy
    const movies = await mssAllRows(() => sb.from('entries').select('id,title,poster_url,tmdb_id,created_at,status')
      .eq('user_id', uid).eq('tmdb_type', 'movie').not('tmdb_id', 'is', null).in('status', ['queue', 'up_next']).order('id')).catch(() => []);
    const releases = [];
    const list = movies;
    for (let i = 0; i < list.length; i += 4) {
      const chunk = list.slice(i, i + 4);
      const ds = await Promise.all(chunk.map(m => movieDates(m.tmdb_id)));
      chunk.forEach((m, j) => {
        const r = ds[j]; if (!r) return;
        const since = from(14, m.created_at);
        ['cinema', 'digital'].forEach(kind => {
          if (r[kind] && r[kind] >= since && r[kind] <= todayS) releases.push({ entry_id: m.id, title: m.title, poster_url: m.poster_url || (r.poster ? TMDB_IMG + r.poster : null),
            tmdb_id: String(m.tmdb_id), kind, release_date: r[kind], region: r.region || '' });
        });
      });
    }
    const added = (await send('add_new_episode_notifications', episodes)) + (await send('add_release_notifications', releases));
    if (added && typeof _notifLoad === 'function') _notifLoad();       // show them in the bell straight away
    return added;
  }

  /* A show you'd caught up on (To Be Continued) with an episode out past where you stopped —
     fully out: aired BEFORE today, so an episode that's only announced / dated, or airing
     today somewhere, doesn't count yet. → the latest such episode { s, n, air }, or null */
  function newOut(e, d) {
    if (!d) return null;
    const aired = latest(d, ymd(new Date()));
    if (!aired) return null;
    const p = mssPlace(e);
    if (p.guess) return aired.air > doneDay(e) ? aired : null;          // no place saved: out after the day you finished
    // past your place, and more episodes out than you've seen (a show whose seasons TMDB renumbered isn't new)
    const out = d.seasons.filter(x => x.s < aired.s).reduce((a, x) => a + (Number(x.eps) || 0), 0) + aired.n;
    return (aired.s > p.s || (aired.s === p.s && aired.n > p.n)) && out > p.seen ? aired : null;
  }

  return { checkReleases, load, details, progress, sync, nextSeason, newOut, cameBack, airings, movieDay };
})();