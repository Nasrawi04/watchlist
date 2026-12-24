/* ══════════════════════════════════════════
   rewind/data.js — reads your own year for the Rewind
   MSSRewindData.read({ year, user, step }) → the plain input numbers.js works from.
   What TMDB said is kept on this device for the days around New Year (ahead.js gets it ready: calm, a few at a time), your own rows never are.
   Your Diary, your titles and your episode scores come from the database (your rows only); directors, actors and countries
   from TMDB through the site's own route. Scores are the exact ones (mssCountedScore), never the saved final_score:
   that one was rounded up when it was saved.
══════════════════════════════════════════ */
const MSSRewindData = (() => {
  const many = async (list, fn, at = 12) => { let i = 0; await Promise.all(Array.from({ length: at }, async () => { while (i < list.length) { const x = list[i++]; try { await fn(x); } catch (err) { console.warn('Rewind:', err); } } })); };
  const tmdb = async path => { const r = await tmdbFetch(TMDB_BASE + path); if (!r.ok) throw Error(`TMDB ${r.status} ${path}`); return r.json(); };

  /* the scores inside a title's score that the awards ask about */
  const marks = r => Object.fromEntries(['music', 'cinematography', 'story', 'plottwist', 'emotional', 'ending', 'acting', 'voice_acting', 'rewatch'].filter(k => r?.[k] != null && r[k] !== '' && Number(r[k]) > 0).map(k => [k, Number(r[k])]));
  async function read({ year, user, step = () => {}, calm = false, day = '' }) {
    const had = await MSFStore.side(user.id, 'rewind').catch(() => null), kept = had?.year === year && Date.now() - had.at < 12 * 864e5 ? had : { year, at: Date.now(), m: {} }, at = calm ? 3 : 12; let fresh = false;
    const once = async (key, fn) => { if (!(key in kept.m)) { kept.m[key] = await fn(); fresh = true; } return kept.m[key]; };
    const from = `${year}-01-01`, to = `${year}-12-31`;
    const [rows, entries, profile] = await Promise.all([
      mssAllRows(() => sb.from('diary_watches').select('id,entry_id,tmdb_id,tmdb_type,cat,title,poster_url,season,episode,watched_at,watched_date,completes_title')
        .eq('user_id', user.id).gte('watched_date', from).lte('watched_date', to).order('watched_date').order('id')),
      getEntries(user.id), getProfile(user.id).catch(() => null)]);
    step(.2);
    const byId = new Map(entries.map(e => [e.id, e])), titles = {}, of = {}, watches = [];
    const key = w => w.tmdb_id && w.tmdb_type ? w.tmdb_type + w.tmdb_id : 'own' + w.entry_id;
    const add = (k, e, w) => {
      if (titles[k]) return; const film = w.tmdb_type === 'movie' || (!w.tmdb_type && mssIsMovieEntry(e));
      of[k] = e.id; titles[k] = { t: e.title || w.title, cat: e.cat || w.cat, ty: film ? 'movie' : 'tv', id: w.tmdb_id, p: e.poster_url || w.poster_url || '', genres: mssGenreList(e.genres),
        mins: film ? (Number(e.runtime_h) || 0) * 60 + (Number(e.runtime_m) || 0) : Number(e.ratings?._ep_runtime) || 0, score: mssCountedScore(e), r: marks(e.ratings), fav: String(e.ratings?._favorites?.character || '').trim(), rw: mssRewatchCount(e),
        enjoy: e.ratings?.enjoyment == null || e.ratings.enjoyment === '' ? null : Number(e.ratings.enjoyment) };
    };
    rows.forEach((w, i) => {
      const e = byId.get(w.entry_id), k = key(w); if (!e) return; add(k, e, w);                      // (no entry: a title you've since deleted)
      watches.push({ k, s: w.season, e: w.episode, date: w.watched_date, at: w.watched_at, done: !!w.completes_title, order: i });
    });
    /* finished this year in your Library, with no finish in your Diary (or a show you're caught up on): it counts as finished, on that day.
       Only that: hours, episodes, streaks and days stay what your Diary says */
    const ended = new Set(watches.filter(w => w.done).map(w => w.k));
    entries.forEach(e => {
      const day = String(e.completed_date || '').slice(0, 10), k = key({ ...e, entry_id: e.id }); if (!['completed', 'ongoing'].includes(e.status) || day < from || day > to || ended.has(k)) return;
      ended.add(k); add(k, e, e); watches.push({ k, s: null, e: null, date: day, at: null, done: true, lib: true, order: watches.length });
    });
    const keys = Object.keys(titles), input = { year, name: profile?.display_name || profile?.username || '', handle: profile?.username || '', watches, titles, eps: {}, epNames: {}, info: {}, films: {} };
    const kOf = new Map(keys.map(k => [of[k], k])), shows = keys.filter(k => titles[k].ty === 'tv').map(k => of[k]);
    for (let i = 0; i < shows.length; i += 100) {
      const ids = shows.slice(i, i + 100);
      (await mssAllRows(() => sb.from('episode_ratings').select('id,entry_id,season_number,episode_number,score').eq('user_id', user.id).in('entry_id', ids).order('id')))
        .forEach(r => { if (r.score != null) input.eps[`${kOf.get(r.entry_id)}|${r.season_number}|${r.episode_number}`] = Number(r.score); });
    }
    /* the record the site keeps through the year (sql/195, from 2027 on): what you started, left, and changed your mind about */
    if (year >= 2027) try { input.log = await mssAllRows(() => sb.from('rewind_log').select('id,entry_id,day,what,status,was,score,was_score').eq('user_id', user.id).eq('year', year).order('id')).then(a => a.map(x => ({ ...x, t: byId.get(x.entry_id)?.title || '' })).filter(x => x.t)); } catch (err) { console.warn('Rewind record:', err); }
    step(.3);

    /* who made them and where they're from */
    let n = 0; const known = keys.filter(k => titles[k].id), mineOf = {}; watches.forEach(w => (mineOf[w.k] ||= []).push(w));
    await many(known, async k => {
      const t = titles[k], tv = t.ty === 'tv', seasons = tv ? [...new Set(mineOf[k].filter(w => w.e != null && w.s != null).map(w => w.s))].slice(0, 19) : [];
      const { rt, len: lens, info } = await once(`${k}|${seasons.join()}`, async () => {
        const d = await tmdb(`/${t.ty}/${t.id}?append_to_response=${[tv ? 'aggregate_credits' : 'credits', ...seasons.map(s => 'season/' + s)].join()}`), c = d.credits || d.aggregate_credits || {};
        return { rt: tv ? 0 : d.runtime || 0, len: seasons.flatMap(s => (d['season/' + s]?.episodes || []).filter(e => e.runtime > 0).map(e => [s + '|' + e.episode_number, e.runtime])),
          info: { p: d.poster_path || '', va: d.vote_average || 0, vc: d.vote_count || 0, oc: d.origin_country || [], dir: (c.crew || []).filter(x => x.job === 'Director').map(x => ({ id: x.id, n: x.name, p: x.profile_path })),
            cast: (c.cast || []).slice(0, tv ? 14 : 200).map((a, o) => ({ id: a.id, n: a.name, g: a.gender || 0, p: a.profile_path, o, c: a.character || a.roles?.[0]?.character || '' })) } };
      });
      /* how long it really was: each episode's own length (the saved one is often the last episode's, usually a long one); one without a length counts as the average of the rest */
      if (tv) {
        const len = new Map(lens), all = [...len.values()], usual = all.length ? all.reduce((a, b) => a + b, 0) / all.length : t.mins;
        mineOf[k].forEach(w => { if (w.e != null) w.m = len.get(w.s + '|' + w.e) || usual; });
      } else if (rt > 0) t.mins = rt;
      input.info[k] = info;
      step(.3 + .5 * ++n / known.length);
    }, at);

    /* did you finish a director's films? every feature they've directed; documentaries, shorts and films made of several directors' pieces aside */
    const N = MSSRewindNumbers, first = N.compute(input);
    await many(first.directors.filter(p => p.items.length >= 3).slice(0, 3), async p => {
      const seen = new Set(p.items.map(x => x.k)); if (await once(`all|${p.id}|${[...seen].sort().join()}`, async () => {
      const c = await tmdb(`/person/${p.id}/movie_credits`), all = new Map();
      (c.crew || []).filter(x => x.job === 'Director' && !x.video && x.release_date && x.release_date <= to).forEach(x => all.set('movie' + x.id, x));
      const left = [...all].filter(([k, x]) => !seen.has(k) && !(x.genre_ids || []).includes(99)); if (left.length > 8) return 0;
      let missing = null; for (const [k, x] of left) { const d = await tmdb(`/movie/${x.id}?append_to_response=credits`), by = new Set((d.credits?.crew || []).filter(z => z.job === 'Director').map(z => z.id)).size; if (!(d.runtime > 0 && d.runtime < 40) && by < 4) { missing = k; break; } }
      return missing ? 0 : 1; })) input.films[p.id] = [...seen];
    }, calm ? 1 : 12);
    const best = first.episodes.filter(e => e.v === first.episodes[0].v).slice(0, 4);
    await many(best, async e => { const t = titles[e.k]; if (t.id) input.epNames[e.id] = await once(`ep|${t.id}|${e.s}|${e.e}`, async () => (await tmdb(`/tv/${t.id}/season/${e.s}/episode/${e.e}`)).name || ''); });
    if (fresh || day) { if (day) kept.day = day; MSFStore.putSide(user.id, 'rewind', kept).catch(() => {}); }
    /* who you are as a viewer: the site's own identity, from this year's titles only */
    const mine = new Set(Object.values(of)), id = mssIdentity(entries.filter(e => mine.has(e.id)), 'you watched', 'watched'); if (id.name) input.identity = { name: id.name };
    step(.85); return input;
  }
  return { read };
})();
