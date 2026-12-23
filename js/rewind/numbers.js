/* ══════════════════════════════════════════
   rewind/numbers.js — the yearly Rewind's numbers

   Pure: plain data in, plain data out (no page, no network), so the same code runs in the page and in the tests.
   Rules (owner, 23 Dec 2026):
     · every shown number is cut down, never rounded up (9.68 → 9.6, 63.9% → 63%)
     · ranking, ties and averages use the exact scores; a score is only cut when it's shown
     · nothing invented: a section without real data behind it is left out
   input:
     { year, name, handle,
       watches:  [{ k, s, e, date, at, done, order, m }]     k = tmdb_type + tmdb_id, date 'YYYY-MM-DD', done: finished the title, m: that episode's minutes,
                                                             lib: only the Library says so (a finish without a Diary watch)
       titles:   { k: { t, cat, ty, id, p, genres, mins, score, enjoy } }      mins: the film's / one episode's; score: exact
       eps:      { 'k|season|episode': score }, epNames: { 'k|season|episode': name },
       info:     { k: { oc: ['US'], dir: [{ id, n, p }], cast: [{ id, n, p, c, o }] } },
       films:    { directorId: ['movie157336', …] }   every film they've directed (only for the directors asked about) }
══════════════════════════════════════════ */
(root => {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const CATS = ['movies', 'tv', 'anime', 'cartoons'];
  const RANK = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

  /* ── cutting down ── */
  const cut = v => Math.floor(Number(v) + 1e-9);
  // one decimal, never up; a full 10 is "10"
  const score = v => { const n = cut(Number(v) * 10); return n >= 100 ? '10' : (n / 10).toFixed(1); };
  const share = (n, of) => { const p = of ? cut(n / of * 100) : 0; return p < 1 && n > 0 ? 'Under 1%' : p + '%'; };

  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
  const list = a => a.length < 2 ? (a[0] || '') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
  const day = d => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]}`;
  const span = (a, b) => a === b ? day(a) : a.slice(5, 7) === b.slice(5, 7) ? `${+a.slice(8)} to ${day(b)}` : `${day(a)} to ${day(b)}`;
  const nextDay = d => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const same = (a, b) => Math.abs(a - b) < 1e-9;

  function compute(input) {
    const { year, titles, eps = {}, epNames = {}, info = {}, films = {} } = input;
    const from = `${year}-01-01`, to = `${year}-12-31`;
    const every = input.watches.filter(w => w.date >= from && w.date <= to && titles[w.k])
      .sort((a, b) => a.date.localeCompare(b.date) || String(a.at || '~').localeCompare(String(b.at || '~')) || !!a.lib - !!b.lib || (a.s ?? 0) - (b.s ?? 0) || (a.e ?? 0) - (b.e ?? 0) || (a.order || 0) - (b.order || 0));

    const watches = every.filter(w => !w.lib);       // the Diary's own: everything about time and days comes from these

    /* ── one record per title, in the order they were first watched ── */
    const by = new Map();
    every.forEach(w => { if (!by.has(w.k)) by.set(w.k, { k: w.k, ...titles[w.k], w: [] }); by.get(w.k).w.push(w); });
    const all = [...by.values()];
    all.forEach(c => {
      c.fin = c.w.some(w => w.done); c.first = c.w[0].date; c.last = c.w[c.w.length - 1].date;
      c.finDate = c.w.filter(w => w.done).map(w => w.date).pop() || null;
      c.oc = info[c.k]?.oc || []; c.dir = info[c.k]?.dir || []; c.cast = info[c.k]?.cast || [];
      c.genres = c.genres || [];
    });
    const fin = all.filter(c => c.fin);
    const byScore = (a, b) => b.score - a.score || (b.enjoy ?? -1) - (a.enjoy ?? -1) || b.w.length - a.w.length || b.last.localeCompare(a.last);
    const rated = fin.filter(c => c.score != null).sort(byScore);
    const avg = cs => mean(cs.filter(c => c.score != null).map(c => c.score));
    const bySize = (a, b) => b.items.length - a.items.length || (avg(b.items) ?? 0) - (avg(a.items) ?? 0);

    /* ── lists: genres, countries, people ── */
    const group = (cs, keys) => {
      const m = new Map();
      cs.forEach(c => new Set(keys(c)).forEach(g => { if (!m.has(g)) m.set(g, { l: g, items: [] }); m.get(g).items.push(c); }));
      return [...m.values()].sort(bySize);
    };
    const people = pick => {
      const m = new Map();
      all.forEach(c => { const seen = new Set(); pick(c).forEach(p => {
        if (!p?.id || seen.has(p.id)) return; seen.add(p.id);
        if (!m.has(p.id)) m.set(p.id, { id: p.id, l: p.n, p: p.p || null, items: [] });
        const x = m.get(p.id); x.items.push(c); if (p.p) x.p = p.p;
      }); });
      return [...m.values()].sort(bySize);
    };
    const isFilm = c => c.ty === 'movie';
    const genres = group(fin, c => c.genres), countries = group(all, c => c.oc);
    const directors = people(c => isFilm(c) ? c.dir : []);
    const actors = people(c => c.cast.filter(a => !/^(self|himself|herself)\b|archive|uncredited/i.test(a.c || '')));

    /* ── time ── */
    const epRows = watches.filter(w => !isFilm(titles[w.k]) && w.e != null);
    const filmRows = watches.filter(w => isFilm(titles[w.k]));
    const mins = [...epRows, ...filmRows].reduce((a, w) => a + (Number(w.m ?? titles[w.k].mins) || 0), 0);
    const perDay = new Map(); watches.forEach(w => { if (!perDay.has(w.date)) perDay.set(w.date, []); perDay.get(w.date).push(w); });
    const dates = [...perDay.keys()].sort();
    let streak = [], run = [];
    dates.forEach(d => { run = run.length && nextDay(run[run.length - 1]) === d ? [...run, d] : [d]; if (run.length > streak.length) streak = run; });
    const months = Array(12).fill(0), week = Array(7).fill(0);
    watches.forEach(w => { months[+w.date.slice(5, 7) - 1]++; week[new Date(w.date + 'T00:00:00Z').getUTCDay()]++; });
    const busiest = dates.reduce((a, d) => !a || perDay.get(d).length > perDay.get(a).length ? d : a, null);

    /* ── episodes you scored, among the ones watched this year ── */
    const scored = new Map();
    epRows.forEach(w => { const id = `${w.k}|${w.s}|${w.e}`, v = eps[id]; if (v != null) scored.set(id, { id, k: w.k, s: w.s, e: w.e, v: Number(v), name: epNames[id] || '', date: w.date }); });
    const episodes = [...scored.values()].sort((a, b) => b.v - a.v || a.date.localeCompare(b.date) || a.s - b.s || a.e - b.e);

    const hours = cut(mins / 60), count = {};
    CATS.forEach(k => { count[k] = fin.filter(c => c.cat === k).length; });
    const hist = Array(10).fill(0); rated.forEach(c => { hist[Math.max(0, Math.min(9, cut(c.score) - 1))]++; });
    const given = new Map(); rated.forEach(c => { const v = score(c.score); given.set(v, (given.get(v) || 0) + 1); });
    const most = [...given].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];

    /* ── the filmographies you finished: every film they've directed, all of them watched this year ── */
    const whole = directors.filter(p => { const f = films[p.id]; return f && f.length >= 3 && f.every(k => by.has(k) && by.get(k).fin); });

    /* ── the top of your ratings ──
       number one stands alone (level scores: your enjoyment score, then how often you watched it, decide who stands there);
       the two places after it each hold everything with exactly the same score. */
    const one = rated[0] || null, places = [];
    for (let i = 1; i < rated.length && places.length < 2;) {
      const g = rated.filter(c => same(c.score, rated[i].score) && c !== one);
      const level = same(rated[i].score, one.score), at = level ? 1 : i + 1;
      places.push({ at, tied: g.length > 1 || level, items: g, v: rated[i].score });
      i += g.length;
    }

    const stats = {
      titles: fin.length, watched: all.length, ...count, episodes: epRows.length, hours, mins, days: cut(mins / 1440), activeDays: dates.length,
      countries: countries.length, directors: directors.length, streak: streak.length, rated: rated.length,
      average: avg(rated), month: watches.length ? months.indexOf(Math.max(...months)) : null, week: watches.length ? week.indexOf(Math.max(...week)) : null,
      busiest: busiest && { date: busiest, n: perDay.get(busiest).length }, months, weekdays: week, hist,
    };
    return { year, from, to, log: input.log, stats, all, fin, rated, genres, countries, directors, actors, streak, perDay, episodes, whole, one, places, most, avg, isFilm, watches };
  }

  /* ══ The words: one line for each section, true for anyone. A section with no real data returns nothing. ══
     say: { kick, big, label, sub }  big: a number (counted up), a cut score (string) or a word */
  function plan(d, { name = '', handle = '', identity = null, country = c => c } = {}) {
    const { stats: s, all, fin, rated } = d, out = [];
    const add = (id, say, extra = {}) => out.push({ id, ...say, ...extra });
    const whose = name ? `${name}’s` : 'Your';
    // nothing to tell yet: the page says so kindly instead (few: too little even for the short version)
    if (all.length < 3) return { few: true, sections: [], whose, handle, stats: s };

    add('first', { kick: `${day(all[0].first)} ${d.year}`, label: ['It all started with', all[0].t] }, { k: all[0].k });
    add('open', { kick: whose, big: String(d.year), label: ['Your year on screen'] });
    if (s.titles) add('count', { kick: 'This year you finished', big: s.titles, label: [s.titles === 1 ? 'Title' : 'Titles'], sub: ['Every one of them is a card'] });

    const kinds = [['movies', 'Movie', 'Movies'], ['tv', 'TV show', 'TV shows'], ['anime', 'Anime', 'Anime'], ['cartoons', 'Cartoon', 'Cartoons']]
      .map(([k, a, b]) => ({ k, n: s[k], one: a, more: b })).filter(x => x.n).sort((a, b) => b.n - a.n);
    if (kinds.length > 1 && s.titles >= 5) {
      const low = x => /^TV/.test(x) ? x : x.toLowerCase();
      add('cats', { kick: 'What you finished', big: kinds[0].n, label: [kinds[0].n === 1 ? kinds[0].one : kinds[0].more],
        sub: [`Plus ${list(kinds.slice(1).map(x => many(x.n, low(x.one), low(x.more))))}`] });
    }
    if (s.hours >= 2) {
      const e = s.episodes ? many(s.episodes, 'episode', 'episodes') : '';
      add('hours', { kick: 'You spent', big: s.hours, label: ['Hours watching'],
        sub: [s.days >= 1 ? `That’s ${many(s.days, 'full day', 'full days')}${e ? `, with ${e}` : ''}` : e ? `With ${e}` : `Over ${many(s.activeDays, 'day', 'days')}`] });
    }
    const rows = (g, face) => g.slice(0, 5).map(x => ({ l: x.l, n: x.items.length, items: x.items.map(c => c.k), ...(face ? { p: x.p } : {}) }));
    if (s.countries >= 3) {
      add('globe', { kick: 'What you watched came from', big: s.countries, label: ['Countries'] });
      add('ctop', { kick: 'Your countries', label: [`Top ${Math.min(5, d.countries.length)}`] }, { rows: rows(d.countries).map(r => ({ ...r, l: country(r.l) })) });
    }
    if (d.genres.length >= 2 && d.genres[0].items.length >= 3) {
      const [a, b] = d.genres, n = a.items.length, m = b.items.length;
      add('genre', { kick: 'Your top genre', big: a.l, word: true, label: [`${n} of ${s.titles} titles`],
        sub: [n === m ? `${b.l} has just as many` : n - m === 1 ? `${b.l} was one behind, with ${m}` : `${b.l} came second, with ${m}`] }, { g: a.l });
      if (d.genres.length >= 3) add('gtop', { kick: 'Your genres', label: [`Top ${Math.min(5, d.genres.length)}`] }, { rows: rows(d.genres).map(r => ({ ...r, pct: share(r.n, s.titles) })) });
    }
    if (s.directors >= 5) {
      add('dirs', { kick: 'Your movies were made by', big: s.directors, label: ['Directors'] });
      if (d.directors[0].items.length >= 2) add('dtop', { kick: 'Your directors', label: ['Top 5'] }, { rows: rows(d.directors, 1) });
    }
    const stars = [...d.whole, ...d.directors.filter(p => !d.whole.includes(p) && p.items.length >= 4)].slice(0, 2);
    stars.forEach((p, i) => {
      const n = p.items.length, done = d.whole.includes(p), f = p.items.slice().sort((a, b) => (a.finDate || a.last).localeCompare(b.finDate || b.last));
      add('film' + (i + 1), { kick: p.l, big: n, label: [done ? 'Films. All of them' : 'Films this year'],
        sub: [done ? `You finished the last one on ${day(f[f.length - 1].finDate)}` : [`You started with ${f[0].t}, on ${day(f[0].first)}`]].flat() }, { items: p.items.map(c => c.k), done });
    });
    if (d.actors.length >= 5 && d.actors[0].items.length >= 2) add('atop', { kick: 'Your actors', label: ['Top 5'] }, { rows: rows(d.actors, 1) });

    if (s.streak >= 3) {
      const st = d.streak, w = st.flatMap(x => d.perDay.get(x)), m = new Map(); w.forEach(x => m.set(x.k, (m.get(x.k) || 0) + 1));
      const [k, n] = [...m].sort((a, b) => b[1] - a[1])[0], t = all.find(c => c.k === k).t;
      const when = span(st[0], st[st.length - 1]);
      add('streak', { kick: 'Your longest streak', big: s.streak, label: ['Days in a row'], sub: [m.size === 1 ? `${when}, all ${t}` : n * 2 > w.length ? `${when}, mostly ${t}` : when] },
        { days: st.map(x => { const c = {}; d.perDay.get(x).forEach(y => { c[y.k] = (c[y.k] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]).map(z => z[0]); }) });
    }

    /* the best episode, with the scores of its season (or its whole show, when that's short) standing behind it */
    const best = d.episodes.filter(e => same(e.v, d.episodes[0].v));
    if (best.length) {
      const per = new Map(); best.forEach(e => per.set(e.k, (per.get(e.k) || 0) + 1));
      const k = [...per].sort((a, b) => b[1] - a[1])[0][0], mine = d.episodes.filter(e => e.k === k).sort((a, b) => a.s - b.s || a.e - b.e);
      const top = best.find(e => e.k === k), bars = mine.length <= 20 ? mine : mine.filter(e => e.s === top.s).slice(0, 24);
      if (bars.length >= 4 && bars.some(b => !same(b.v, bars[0].v))) {
        const show = all.find(c => c.k === k).t, where = e => `${all.find(c => c.k === e.k).t}, season ${e.s} episode ${e.e}`;
        add('ep', best.length === 1
          ? { kick: 'Your best episode', big: score(top.v), label: [top.name || show], sub: [where(top)] }
          : { kick: 'Your best episodes', big: score(top.v), label: [same(top.v, 10) ? `${cap(RANK[best.length] || String(best.length))} perfect scores` : `${cap(RANK[best.length] || String(best.length))} share the top`],
            sub: [per.size === 1 ? `All from ${show}` : `${per.get(k)} from ${show}, shown here`] },
          { bars: bars.map(b => ({ s: b.s, e: b.e, v: b.v })), k });
      }
    }

    /* third, second, first */
    if (rated.length >= 3) {
      const place = (id, p) => {
        if (!p || p.at > 10) return;                                        // so many level above it that its place says little
        const n = p.items.length, word = NTH[p.at];
        add(id, { kick: p.tied ? `Tied for ${word || p.at}` : `Your number ${RANK[p.at] || p.at}`, big: score(p.v),
          label: [n === 1 ? p.items[0].t : `${cap(RANK[n] || String(n))} favourites`],
          sub: [n === 1 ? `You watched it on ${day(p.items[0].finDate || p.items[0].last)}` : n <= 4 ? list(p.items.map(c => c.t)) : `${p.items.slice(0, 3).map(c => c.t).join(', ')} and ${n - 3} more`] },
        { items: p.items.slice(0, 4).map(c => c.k) });
      };
      place('third', d.places[1]); place('two', d.places[0]);
      add('one', { kick: 'Your number one', big: score(d.one.score), label: [d.one.t], sub: [`Your highest score of ${d.year}`] }, { k: d.one.k });
    }

    /* who you were this year: only what the numbers show */
    let type = null;
    const topDay = s.busiest;
    if (d.whole.length) type = { t: 'Completionist', the: 1, why: d.whole.length === 1 ? [`Every ${d.whole[0].l} film,`, 'in a single year'] : [`Every ${d.whole[0].l} film`, `and every ${d.whole[1].l} film`], card: d.whole.slice(0, 2).map(p => `${p.items.length} by ${p.l.split(' ').pop()}`).join(', '), ring: d.whole.slice(0, 2).reduce((a, p) => a + p.items.length, 0), gold: d.whole[0].items.length, icon: 'check' };
    else if (s.streak >= 10) type = { t: 'Marathoner', the: 1, why: [`${s.streak} days in a row with something on,`, `${many(s.activeDays, 'day', 'days')} in all`], card: `${s.streak} days in a row`, ring: Math.min(30, s.streak), gold: Math.min(30, s.streak), icon: 'next' };
    else if (topDay && topDay.n >= 6) type = { t: 'Binge-watcher', the: 1, why: [`${topDay.n} in one day,`, `on ${day(topDay.date)}`], card: `${topDay.n} in one day`, ring: Math.min(24, topDay.n), gold: Math.min(24, topDay.n), icon: 'next' };
    else if (identity?.name && d.genres[0]) type = { t: identity.name, the: 0, why: [`${d.genres[0].l} led your year,`, `with ${d.genres[0].items.length} of ${s.titles} titles`], card: d.genres.slice(0, 2).map(g => g.l).join(', '), ring: 12, gold: 12, icon: 'check' };
    if (type && d.one && rated.length >= 3) add('type', { kick: 'Your viewer type', label: [type.the ? `The ${type.t}` : type.t], sub: type.why }, { badge: type });

    add('end', { kick: `${whose} ${d.year}`, label: ['That was your year'],
      sub: [[many(s.titles, 'title', 'titles'), s.hours ? many(s.hours, 'hour', 'hours') : '', s.countries >= 3 ? `${s.countries} countries` : ''].filter(Boolean).join(', ')] });
    return { few: false, sections: out, whose, handle, stats: s };
  }

  /* ══ Explore all stats: every number behind the sections ══ */
  /* what the site noted down through the year (sql/195; from 2027 on): what you left, and what you changed your mind about */
  function noted(log) {
    const now = new Map(), first = new Map(), last = new Map(); let best = null, n = 0;
    (log || []).forEach(x => { if (x.what === 'status' || x.what === 'added') now.set(x.entry_id, x.status); if (x.what === 'score' && x.score != null) { if (!first.has(x.entry_id)) first.set(x.entry_id, x.was_score); last.set(x.entry_id, x); } });
    last.forEach((x, id) => { const a = first.get(id), by = a == null ? 0 : Math.abs(x.score - a); if (by >= .1) { n++; if (!best || by > best.by) best = { by, t: x.t, a: +a, b: +x.score }; } });
    const left = [...now.values()].filter(v => v === 'dropped').length;
    return [['Dropped', left ? many(left, 'title', 'titles') : ''], ['Scores you changed', n || ''], ['Biggest change of mind', best ? `${best.t}, ${score(best.a)} to ${score(best.b)}` : '']];
  }
  function explore(d, { country = c => c } = {}) {
    const s = d.stats, hm = m => { const h = cut(m / 60), r = cut(m - h * 60); return h ? `${h} h ${r} min` : `${r} min`; };
    const row = g => ({ l: g.l, n: g.items.length, avg: d.avg(g.items) == null ? '' : score(d.avg(g.items)) });
    const last = d.watches.length ? d.watches[d.watches.length - 1].date : d.to;
    const span = Math.round((Date.parse(last) - Date.parse(d.from)) / 864e5) + 1;     // the days so far (whole days, nothing to cut)
    return {
      over: [['Titles', s.titles], ['Movies', s.movies], ['TV shows', s.tv], ['Anime', s.anime], ['Cartoons', s.cartoons], ['Episodes', s.episodes], ['Watch time', `${s.hours} h`],
        ['A day, on average', hm(s.mins / span)], ['Active days', s.activeDays], ['Longest streak', many(s.streak, 'day', 'days')], ['Countries', s.countries], ['Directors', s.directors]].filter(x => x[1]),
      genres: d.genres.map(g => ({ ...row(g), pct: share(g.items.length, s.titles) })),
      ratings: d.rated.length ? { top: [['Average', score(s.average)], ['Given most', d.most[0]], ['Highest', score(d.rated[0].score)], ['Lowest', score(d.rated[d.rated.length - 1].score)]],
        hist: s.hist, high: d.rated.slice(0, 5).map(c => [c.t, score(c.score)]), low: d.rated.slice(-5).reverse().map(c => [c.t, score(c.score)]) } : null,
      habits: { months: s.months, week: s.weekdays, facts: [['Busiest month', s.month == null ? '' : MONTHS[s.month]], ['Busiest weekday', s.week == null ? '' : DAYS[s.week]], ['Busiest day', s.busiest ? `${day(s.busiest.date)}, ${s.busiest.n} watched` : ''], ...noted(d.log)].filter(x => x[1]) },
      countries: d.countries.map(g => ({ ...row(g), l: country(g.l) })),
      people: { directors: d.directors.slice(0, 25).map(row), actors: d.actors.filter(a => a.items.length > 1).slice(0, 25).map(row) },
      titles: d.all.slice().sort((a, b) => (b.score ?? -1) - (a.score ?? -1)).map(c => ({ k: c.k, t: c.t, v: c.score == null ? '' : score(c.score), fin: c.fin, date: day(c.finDate || c.last) })),
    };
  }

  const api = { compute, plan, explore, score, share, cut, day };
  root.MSSRewindNumbers = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
