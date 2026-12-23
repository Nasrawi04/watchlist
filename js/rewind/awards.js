/* ══════════════════════════════════════════
   rewind/awards.js — the Rewind's awards: who could win, and keeping what you chose (the ceremony itself: ceremony.js)

   MSSRewindAwards.CATS                       every award there is, in ceremony order
   MSSRewindAwards.suggest(d, input)          → { id: [nominee, …] }   d: numbers.js compute(). Best first, more than five
   MSSRewindAwards.people(d, kind)            → everyone who could be added by hand (titles, actors, directors, characters)
   MSSRewindAwards.store({ sb, uid, year, preview, from })   → load(), save(rows): the member's own rows in rewind_awards (sql/194)

   Nominees come only from what you watched this year and how you scored it. A category with nothing behind it suggests nobody:
   you can still add your own. Suggestions are only a start; the winner is always yours to pick.
   nominee: { key, l: name, s: the line under it, p: picture path, face: 1 for a person }
══════════════════════════════════════════ */
(root => {
  /* on: in the ceremony unless you take it out. from: what can be added by hand */
  const CATS = [
    { id: 'actor', l: 'Best actor', g: 'Performances', from: 'actors', on: 1 },
    { id: 'actress', l: 'Best actress', g: 'Performances', from: 'actors', on: 1 },
    { id: 'supactor', l: 'Best supporting actor', g: 'Performances', from: 'actors' },
    { id: 'supactress', l: 'Best supporting actress', g: 'Performances', from: 'actors' },
    { id: 'voice', l: 'Best voice performance', g: 'Performances', from: 'actors' },
    { id: 'music', l: 'Best soundtrack', g: 'Behind the camera', from: 'titles', on: 1 },
    { id: 'look', l: 'Best cinematography', g: 'Behind the camera', from: 'titles' },
    { id: 'story', l: 'Best story', g: 'Behind the camera', from: 'titles' },
    { id: 'director', l: 'Best director', g: 'Behind the camera', from: 'directors', on: 1 },
    { id: 'surprise', l: 'Biggest surprise', g: 'Just for fun', from: 'titles' },
    { id: 'letdown', l: 'Biggest disappointment', g: 'Just for fun', from: 'titles', on: 1 },
    { id: 'twist', l: 'Biggest plot twist', g: 'Just for fun', from: 'titles' },
    { id: 'hidden', l: 'Most underrated discovery', g: 'Just for fun', from: 'titles' },
    { id: 'again', l: 'Most rewatchable title', g: 'Just for fun', from: 'titles' },
    { id: 'binge', l: 'Most addictive show', g: 'Just for fun', from: 'titles' },
    { id: 'tears', l: 'Most emotional title', g: 'Just for fun', from: 'titles' },
    { id: 'ending', l: 'Best ending', g: 'Just for fun', from: 'titles' },
    { id: 'villain', l: 'Best villain', g: 'Just for fun', from: 'characters' },
    { id: 'duo', l: 'Best duo', g: 'Just for fun', from: 'characters' },
    { id: 'character', l: 'Best character', g: 'Just for fun', from: 'characters', on: 1 },
    { id: 'cartoon', l: 'Best cartoon', g: 'The big ones', from: 'titles', on: 1 },
    { id: 'anime', l: 'Best anime', g: 'The big ones', from: 'titles', on: 1 },
    { id: 'tv', l: 'Best TV show', g: 'The big ones', from: 'titles', on: 1 },
    { id: 'movie', l: 'Best movie', g: 'The big ones', from: 'titles', on: 1 },
    { id: 'overall', l: 'Best of the year', g: 'The big ones', from: 'titles' },
  ];
  const SELF = /^(self|himself|herself|themselves)\b|archive|uncredited/i, clean = c => String(c || '').replace(/\s*\((?:voice|English version|singing).*?\)/gi, '').split(' / ')[0].trim();
  const drawn = c => c.cat === 'anime' || c.cat === 'cartoons' || (c.genres || []).includes('Animation');
  const N = () => root.MSSRewindNumbers;
  const title = (c, s) => ({ key: 't:' + c.k, l: c.t, s, p: c.p }), person = (a, s) => ({ key: 'p:' + a.id, l: a.n, s, p: a.p || '', face: 1 });
  const role = (c, name, a) => ({ key: `c:${c.k}:${name}`, l: name, s: c.t, p: a?.p || c.p, face: a?.p ? 1 : 0 });
  const uniq = a => { const s = new Set(); return a.filter(x => x.l && !s.has(x.key) && s.add(x.key)); };

  function suggest(d, input) {
    const { score, cut } = N(), rated = d.rated, o = {}, r = c => c.r || {};
    const mark = c => `Your score ${score(c.score)}`, best = f => rated.filter(f).map(c => title(c, mark(c)));
    o.movie = best(c => c.cat === 'movies'); o.tv = best(c => c.cat === 'tv'); o.anime = best(c => c.cat === 'anime'); o.cartoon = best(c => c.cat === 'cartoons'); o.overall = best(() => true);
    /* by one of the scores you give a title (its music, its ending …) */
    const by = (key, word, least = 0) => rated.filter(c => r(c)[key] > least).sort((a, b) => r(b)[key] - r(a)[key] || b.score - a.score).map(c => title(c, `${word} ${score(r(c)[key])}`));
    o.music = by('music', 'Soundtrack'); o.look = by('cinematography', 'Visuals'); o.story = by('story', 'Story'); o.twist = by('plottwist', 'Plot twist', 5); o.tears = by('emotional', 'Emotional impact', 5); o.ending = by('ending', 'Ending');
    o.letdown = rated.filter(c => d.stats.average != null && c.score < d.stats.average && c.score < 7).reverse().map(c => title(c, mark(c)));
    /* against everyone else's opinion (TMDB) */
    const info = c => input.info?.[c.k] || {};
    o.surprise = rated.filter(c => info(c).vc >= 50 && c.score - info(c).va >= 1).sort((a, b) => (b.score - info(b).va) - (a.score - info(a).va)).map(c => title(c, `You ${score(c.score)}, others ${score(info(c).va)}`));
    o.hidden = rated.filter(c => info(c).vc > 0 && info(c).vc < 1500 && c.score >= 7).map(c => title(c, `${mark(c)}, ${info(c).vc} ratings on TMDB`));
    /* what you went back to, and what you couldn't stop */
    const times = c => Math.max(c.rw || 1, d.isFilm(c) ? c.w.length : 1);
    o.again = uniq([...d.all.filter(c => times(c) > 1).sort((a, b) => times(b) - times(a) || (b.score ?? 0) - (a.score ?? 0)).map(c => title(c, `Watched ${times(c)} times`)), ...by('rewatch', 'Rewatchability', 6)]);
    const most = c => { const m = new Map(); c.w.forEach(w => { if (w.e != null) m.set(w.date, (m.get(w.date) || 0) + 1); }); return Math.max(0, ...m.values()); };
    o.binge = d.all.filter(c => !d.isFilm(c)).map(c => [c, most(c)]).filter(x => x[1] >= 3).sort((a, b) => b[1] - a[1] || (b[0].score ?? 0) - (a[0].score ?? 0)).map(([c, n]) => title(c, `${n} episodes in a day`));

    /* people: one from each title first, so no single cast takes all five places */
    const cast = (want, from, to, voice) => {
      const key = voice ? 'voice_acting' : 'acting', pool = rated.filter(c => drawn(c) === !!voice).sort((a, b) => (r(b)[key] ?? r(b).acting ?? 0) - (r(a)[key] ?? r(a).acting ?? 0) || b.score - a.score), out = [], rest = [], seen = new Set();
      pool.forEach(c => { let n = 0; (c.cast || []).filter(a => a.o >= from && a.o <= to && !SELF.test(a.c || '') && (!want || a.g === want)).forEach(a => { if (seen.has(a.id)) return; seen.add(a.id); (n++ ? rest : out).push(person(a, voice && clean(a.c) ? `${clean(a.c)}, ${c.t}` : c.t)); }); });
      return [...out, ...rest];
    };
    o.actor = cast(2, 0, 2); o.actress = cast(1, 0, 3); o.supactor = cast(2, 3, 9); o.supactress = cast(1, 4, 9); o.voice = cast(0, 0, 4, true);
    const avg = p => d.avg(p.items), dirs = d.directors.filter(p => avg(p) != null).sort((a, b) => (b.items.length > 1) - (a.items.length > 1) || avg(b) - avg(a));
    o.director = dirs.map(p => ({ key: 'p:' + p.id, l: p.l, s: p.items.length > 1 ? `${p.items.length} films, average ${score(avg(p))}` : p.items[0].t, p: p.p || '', face: 1 }));
    /* the character you named as your favourite on the title itself; the lead when you didn't */
    const who = (c, name) => (c.cast || []).find(a => { const x = clean(a.c).toLowerCase(), y = name.toLowerCase(); return x && (x === y || x.includes(y) || y.includes(x)); });
    o.character = uniq([...rated.filter(c => c.fav).map(c => role(c, c.fav, who(c, c.fav))), ...rated.filter(c => !c.fav && c.cast?.[0] && !SELF.test(c.cast[0].c || '')).map(c => role(c, clean(c.cast[0].c), c.cast[0]))]);
    o.villain = []; o.duo = [];
    for (const k in o) o[k] = uniq(o[k]).slice(0, 20); return o;
  }

  /* everything from your year that can be added by hand */
  function people(d, kind) {
    const all = d.all.slice().sort((a, b) => (b.score ?? -1) - (a.score ?? -1)), { score } = N();
    if (kind === 'titles') return all.map(c => title(c, c.score == null ? 'Not scored' : `Your score ${score(c.score)}`));
    if (kind === 'directors') return d.directors.map(p => ({ key: 'p:' + p.id, l: p.l, s: p.items.length > 1 ? `${p.items.length} films` : p.items[0].t, p: p.p || '', face: 1 }));
    if (kind === 'actors') return uniq(all.flatMap(c => (c.cast || []).filter(a => !SELF.test(a.c || '')).map(a => person(a, c.t))));
    return uniq(all.flatMap(c => [...(c.fav ? [role(c, c.fav, null)] : []), ...(c.cast || []).filter(a => a.c && !SELF.test(a.c)).map(a => role(c, clean(a.c), a))]));
  }

  /* ══ your ceremony: which awards, in which order, who's nominated and who won ══
     rows: { cat: { cat, name, nominees: [..] or null (still the suggestions), winner: key or null, shown, pos } } */
  function ceremony(d, input, rows = {}) {
    const sug = suggest(d, input), list = CATS.map((c, i) => { const w = rows[c.id], enough = sug[c.id].length >= 2; return { ...c, pool: sug[c.id], nominees: w?.nominees || null, winner: w?.winner || null, shown: w ? w.shown !== false : !!(c.on && enough), pos: i, saved: !!w }; });
    Object.values(rows).filter(w => /^own-/.test(w.cat)).sort((a, b) => a.pos - b.pos).forEach(w => list.push({ id: w.cat, l: w.name || 'Your award', g: 'Your own', from: 'titles', own: 1, pool: [], nominees: w.nominees || [], winner: w.winner || null, shown: w.shown !== false, pos: w.pos, saved: true }));
    return list;
  }
  const noms = a => a.nominees || a.pool.slice(0, 5), won = a => noms(a).find(x => x.key === a.winner) || null;
  const row = a => ({ cat: a.id, name: a.own ? a.l : null, nominees: a.nominees, winner: a.winner, shown: a.shown, pos: a.pos });

  /* ── keeping it: your own rows on your account; this tab holds a copy, so nothing is lost if a save doesn't get through ── */
  /* preview: an admin looking before it opens. from: when it opened, for an admin; what they picked before then was only trying it out,
     so on 1 January they start fresh like everyone (the old rows stay until they pick again) */
  function store({ sb = null, uid = 'demo', year, preview = false, from = null }) {
    const KEY = `mss_rewind_awards_${year}${preview ? '_preview' : ''}:${uid}`, api = { state: sb ? 'saved' : 'tab', load, save, remove }; let mem = {}, dirty = new Set(), run = Promise.resolve();
    const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ mem, dirty: [...dirty] })); } catch {} };
    async function load() {
      try { const x = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (x) { mem = x.mem || {}; dirty = new Set(x.dirty || []); } } catch {}
      if (sb) try {
        let q = sb.from('rewind_awards').select('cat,name,nominees,winner,shown,pos').eq('user_id', uid).eq('year', year); if (from) q = q.gte('updated_at', from.toISOString());
        const { data, error } = await q; if (error) throw error;
        const got = Object.fromEntries((data || []).map(r => [r.cat, r])); dirty.forEach(k => { if (mem[k]) got[k] = mem[k]; else delete got[k]; }); mem = got; keep(); if (dirty.size) push();
      } catch (err) { api.state = 'tab'; console.warn('Rewind awards:', err.message || err); }
      return mem;
    }
    function push() {
      return run = run.then(async () => {
        if (!sb || !dirty.size) return; const now = [...dirty], up = now.filter(k => mem[k]), out = now.filter(k => !mem[k]), sent = JSON.stringify(up.map(k => mem[k]));
        try {
          if (up.length) { const { error } = await sb.from('rewind_awards').upsert(up.map(k => ({ ...mem[k], user_id: uid, year })), { onConflict: 'user_id,year,cat' }); if (error) throw error; }
          if (out.length) { const { error } = await sb.from('rewind_awards').delete().eq('user_id', uid).eq('year', year).in('cat', out); if (error) throw error; }
          if (JSON.stringify(up.map(k => mem[k])) === sent) now.forEach(k => { if (!!mem[k] === up.includes(k)) dirty.delete(k); }); api.state = 'saved';
        } catch (err) { api.state = 'tab'; console.warn('Rewind awards:', err.message || err); }
        keep();
      });
    }
    function save(rows) { rows.forEach(r => { mem[r.cat] = r; dirty.add(r.cat); }); keep(); return push(); }
    function remove(cat) { delete mem[cat]; dirty.add(cat); keep(); return push(); }
    return api;
  }

  const api = { CATS, suggest, people, ceremony, noms, won, row, store };
  root.MSSRewindAwards = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
