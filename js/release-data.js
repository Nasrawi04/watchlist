/* ═══════════════════════════════════════════════════════════════
   release-data.js — what's coming out, for the Release Calendar (releases.js) and Discover's preview of it
   (release-preview.js): MSSReleaseData

     bagOf(from, to, asks)      a stretch of days of one TMDB question; loadMovies(bag), loadDay(bag, day, page) fill bag.items
     loadMine(user, from, to)   your Watchlist's movies and the shows you follow, on their days; dropMine() after a change
     merge(popular, mine)       → one list, yours marked (mine: true)
     factsFor(item)             which episode it is / where the movie is out → item.tags, item.sub
     best(list) / art(list)     yours first, then most popular / a day square's posters and count
   Dates: a movie's in your country, else the US, else TMDB's own; a show's is TMDB's list of what airs that day.
   Requires config.js, nav.js, db.js, discover-categories.js, tv-schedule.js.
═══════════════════════════════════════════════════════════════ */
const MSSReleaseData = (() => {
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const at = s => new Date(s + 'T12:00:00');
  const fmt = (s, o) => at(s).toLocaleDateString(MSSI18n.locale, o);
  const TODAY = ymd(new Date()), REGION = MSSRegion.guess()[0];
  const POPULAR = 12, ONCE = 3;                  // "popular": from here up; a movie or a brand-new show counts this many times over (an episode is out every week)
  const DAILY = '10763,10764,10766,10767';       // news, reality, soap, talk
  const FOLLOWING = ['watching', 'up_next', 'paused', 'ongoing', 'queue'];
  const keyOf = it => `${it.media_type}:${it.id}`;
  const discover = (kind, q, page = 1) => _discFetchJSON(`${TMDB_BASE}/discover/${kind}?language=en-US&sort_by=popularity.desc${q ? '&' + q : ''}&page=${page}`);


  /* ── One stretch of days of one query: a bag of items ── */
  const bags = new Map();
  function bagOf(from, to, asks) {
    const k = `${from}|${to}|${JSON.stringify(asks)}`;
    if (!bags.has(k)) bags.set(k, { from, to, asks, items: new Map(), days: {}, movies: null });
    return bags.get(k);
  }
  function put(bag, raw, kind, day, tag) {
    const it = _discNormalize(raw, kind), k = `${keyOf(it)}:${day}`, had = bag.items.get(k);
    if (had) { if (tag && !had.genres.includes(tag)) had.genres.push(tag); return; }
    it.genres = tag ? [...it.genres, tag] : it.genres;
    it.day = day;
    // A long-running show with hardly any votes is popular in one place only: it counts for less. New ones haven't had time for votes.
    const old = kind === 'tv' && raw.first_air_date && at(day) - at(raw.first_air_date) > 120 * 864e5;
    it.once = kind === 'movie' || raw.first_air_date === day;
    it.pop = (raw.popularity || 0) * (old ? Math.min(1, .15 + it.votes / 120) : it.once ? ONCE : 1);
    it.big = it.pop >= POPULAR;
    bag.items.set(k, it);
  }
  // Movies TMDB only dated in general: the day they come out where you are, if that's within these days
  async function placeMovies(bag, raws, tag) {
    const [from, to] = [bag.from, bag.to];
    const known = new Set([...bag.items.values()].filter(i => i.media_type === 'movie').map(i => i.id));
    await Promise.all(raws.filter(r => !known.has(r.id)).map(async r => {
      const d = await MSSSchedule.movieDay(r.id);
      const day = d?.day || r.release_date;
      if (day >= from && day <= to) put(bag, r, 'movie', day, tag);
    }));
  }
  function loadMovies(bag) {
    return bag.movies ||= (async () => {
      const [from, to] = [bag.from, bag.to];
      for (const a of bag.asks.filter(x => x.movie)) {
        const where = region => `${a.q}&region=${region}&with_release_type=2|3|4|6&release_date.gte=${from}&release_date.lte=${to}`;
        // page by page (most popular first) until the popular ones end: a week and a month find the same titles for a day
        const pages = async q => {
          const out = [];
          for (let n = 1; n <= 8; n++) {
            const d = await discover('movie', q, n), l = d.results || [];
            out.push(...l);
            if (n >= (d.total_pages || 1) || (n > 1 && (l[l.length - 1]?.popularity || 0) * ONCE < POPULAR)) break;
          }
          return out;
        };
        // your country's own dates first; a re-release keeps its first date, so it's left out
        (await pages(where(REGION))).forEach(r => { if (r.release_date >= from && r.release_date <= to) put(bag, r, 'movie', r.release_date, a.tag); });
        const rest = [...(REGION === 'US' ? [] : await pages(where('US'))).filter(r => r.release_date >= from && r.release_date <= to),
          ...await pages(`${a.q}&primary_release_date.gte=${from}&primary_release_date.lte=${to}`)];
        const ids = new Set();
        await placeMovies(bag, rest.filter(r => r.popularity >= 2.5 && !ids.has(r.id) && ids.add(r.id)), a.tag);
      }
    })().catch(e => { bag.movies = null; throw e; });
  }
  function loadDay(bag, day, page = 1) {
    const d = bag.days[day] ||= { page: 0, last: 1, p: {} };
    return d.p[page] ||= (async () => {
      await Promise.all(bag.asks.filter(a => !a.movie).map(async a => {
        const r = await discover('tv', `${a.q}&air_date.gte=${day}&air_date.lte=${day}`, page);
        (r.results || []).forEach(x => put(bag, x, 'tv', day, a.tag));
        d.last = Math.max(d.last, Math.min(r.total_pages || 1, 25));
      }));
      // further pages: that day's smaller movies too
      if (page > 1) for (const a of bag.asks.filter(x => x.movie)) {
        const r = await discover('movie', `${a.q}&primary_release_date.gte=${day}&primary_release_date.lte=${day}`, page - 1);
        await placeMovies(bag, r.results || [], a.tag);
        d.last = Math.max(d.last, Math.min((r.total_pages || 1) + 1, 25));
      }
      d.page = Math.max(d.page, page);
    })().catch(e => { delete d.p[page]; throw e; });
  }

  /* ── Yours: your Watchlist's movies, and the shows you follow ── */
  const mineBy = new Map();
  let entriesP = null;
  function loadMine(user, from, to) {
    const key = `${from}|${to}`;
    if (!user) return Promise.resolve([]);
    if (!mineBy.has(key)) mineBy.set(key, (async () => {
      const out = [];
      const list = (await (entriesP ||= getEntries(user.id))).filter(e => e.tmdb_id && FOLLOWING.includes(e.status));
      const base = e => ({ id: Number(e.tmdb_id), media_type: e.tmdb_type === 'movie' ? 'movie' : 'tv', title: e.title, poster_url: e.poster_url || null, year: String(e.year || '').slice(0, 4),
        cat: e.cat, genres: Array.isArray(e.genres) ? e.genres : [], genre_ids: [], score: null, votes: 0, mine: true, big: true, pop: 0 });
      const work = list.map(e => async () => {
        if (e.tmdb_type === 'movie') {
          // an old film on your Watchlist isn't coming out: only ones near these days are looked up
          if (!['queue', 'up_next'].includes(e.status) || (e.year && Number(String(e.year).slice(0, 4)) < Number(from.slice(0, 4)) - 1)) return;
          const d = await MSSSchedule.movieDay(e.tmdb_id);
          if (d && d.day >= from && d.day <= to) out.push({ ...base(e), day: d.day, score: d.score, votes: d.votes, ...movieFacts(d) });
        } else {
          const d = await MSSSchedule.details(e.tmdb_id);
          if (!d) return;
          const by = {};
          (await MSSSchedule.airings(e.tmdb_id, d, from, to)).forEach(x => (by[x.air] ||= []).push(x));
          Object.entries(by).forEach(([day, eps]) => out.push({ ...base(e), day, score: d.score, votes: d.votes, ...showFacts(eps, d) }));
        }
      });
      let i = 0;
      await Promise.all(Array.from({ length: 5 }, async () => { while (i < work.length) await work[i++]().catch(() => {}); }));
      return out;
    })().catch(e => { mineBy.delete(key); entriesP = null; throw e; }));
    return mineBy.get(key);
  }
  const dropMine = () => { mineBy.clear(); entriesP = null; };   // after a change to your library
  // yours merged into the popular ones → one list
  function merge(popular, mine) {
    const out = new Map(popular);
    mine.forEach(m => { const k = `${keyOf(m)}:${m.day}`, p = out.get(k); out.set(k, p ? { ...p, ...m, genres: [...new Set([...p.genres, ...m.genres])], poster_url: m.poster_url || p.poster_url, score: p.score ?? m.score, votes: p.votes || m.votes, pop: p.pop } : m); });
    return [...out.values()];
  }

  /* ── A release's own facts: which episodes, or where the movie is out ── */
  function showFacts(eps, d) {
    if (!eps.length) return { facts: true };
    const s = eps[0].s, mine = eps.filter(x => x.s === s).sort((a, b) => a.n - b.n), a = mine[0], z = mine[mine.length - 1];
    const size = d?.seasons.find(x => x.s === s)?.eps || 0;
    const tag = a.n === 1 ? (s === 1 ? 'New show' : 'New season') : z.type === 'finale' || (size > 1 && z.n === size && d?.status === 'Ended') ? 'Season finale' : '';
    const named = mine.length === 1 && a.name && !/^episode \d+$/i.test(a.name) ? ` — ${a.name}` : '';
    return { facts: true, tags: tag ? [tag] : [], sub: `S${s} · E${a.n}${z.n > a.n ? '–' + z.n : ''}${named}` };
  }
  function movieFacts(d) {
    const tags = [d.kind === 'cinema' ? 'In cinemas' : d.kind === 'digital' ? 'To stream' : 'Movie release'];
    if (d.region !== REGION) tags.push(d.region ? 'US date' : 'First release date');
    return { facts: true, tags };
  }
  async function factsFor(it) {
    if (it.facts) return false;
    if (it.media_type === 'movie') { const d = await MSSSchedule.movieDay(it.id); Object.assign(it, d ? movieFacts(d) : { facts: true }); }
    else { const d = await MSSSchedule.details(it.id); Object.assign(it, d ? showFacts(await MSSSchedule.airings(it.id, d, it.day, it.day), d) : { facts: true }); }
    return true;
  }

  /* The day square is the Diary's month view (diary-views.js cellArt, .dy-m-* in style.css), except that a busy day
     is always cut in four (owner, 18 Dec 2026): its top four posters, yours first, and the count. */
  const best = l => [...l].sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || b.pop - a.pop);
  function art(l) {
    if (!l.length) return '';
    const shown = best(l).slice(0, 4);
    const img = it => { const m = /^(https:\/\/image\.tmdb\.org\/t\/p\/)(?:w\d+|original)(\/.+)$/.exec(safeURL(it.poster_url) || ''), u = m ? `${m[1]}w185${m[2]}` : safeURL(it.poster_url), age = MSSAge.attr(it.media_type, it.id, true);
      return u ? `<img src="${u}"${m && shown.length === 1 ? ` srcset="${u} 185w, ${m[1]}w342${m[2]} 342w" sizes="(max-width:719px) 60px, 130px"` : ''} alt="" loading="lazy" decoding="async"${age}>` : `<i${age}>${escHTML((it.title || '?')[0])}</i>`; };
    return `<span class="dy-m-art n${shown.length}">${shown.map(img).join('')}</span>${l.length > 1 ? `<b class="dy-m-badge">${l.length}</b>` : ''}`;
  }

  return { pad, ymd, at, fmt, TODAY, REGION, DAILY, bagOf, loadMovies, loadDay, loadMine, dropMine, merge, factsFor, best, art };
})();
