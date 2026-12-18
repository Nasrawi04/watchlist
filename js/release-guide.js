/* ═══════════════════════════════════════════════════════════════
   release-guide.js — MSSReleaseGuide: the Episode Guide (episode-guide.html) and Upcoming Seasons
   (upcoming-seasons.html), each its own page, and the short version of both on Discover

   Episode Guide — every show you're on, by what you can do about it:
     Ready to watch (how many are out past where you are; a fresh one first) · Up next (not started) ·
     Airing soon (caught up, the next one has a date) · Waiting for news · Finished
   Upcoming Seasons — My shows (with the ones that have no date yet at the end) or Popular shows: TMDB has no such list,
     so it's worked out once for everyone and kept 12 hours (popular(), below).
   Each shows placeholders until its list is complete, then all of it at once, in order (owner, 18 Dec 2026).
     MSSReleaseGuide.paint() / open(user)   the page, before and after we know who's here
     MSSReleaseGuide.refresh()              your library changed
     MSSReleaseGuide.discoverHold(el) / discover(el, user)   Discover's two boxes: their placeholders, then the real ones
   Requires tv-schedule.js (MSSSchedule.load / progress / nextSeason), release-data.js, sort-filter.js, discover-results.js.
═══════════════════════════════════════════════════════════════ */
const MSSReleaseGuide = (() => {
  const R = MSSReleaseData, esc = s => escHTML(s == null ? '' : String(s)), $ = id => document.getElementById(id);
  const STEP = 12;
  const daysTo = d => Math.round((R.at(d) - R.at(R.TODAY)) / 864e5);
  const inDays = d => { const n = daysTo(d); return n <= 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 60 ? `In ${n} days` : `In ${Math.round(n / 30.4)} months`; };
  const dayText = d => R.fmt(d, { weekday: 'short', day: 'numeric', month: 'short', ...(d.slice(0, 4) !== R.TODAY.slice(0, 4) ? { year: 'numeric' } : {}) });
  const eps = n => `${n.toLocaleString(MSSI18n.locale)} ${n === 1 ? 'episode' : 'episodes'}`;
  let user = null, showsP = null;
  const shows = () => showsP ||= MSSSchedule.load(user.id).then(async l => {
    await MSSSchedule.sync(l, user.id).catch(err => console.warn('Show counts:', err));
    // Watched shows with a new season since you finished them (mssBack, config.js)
    try { const all = await getEntries(user.id); await mssBackCheck(all); for (const e of all.filter(x => mssBack(x))) { const d = await MSSSchedule.details(e.tmdb_id); if (d) l.push({ e, d }); } } catch (err) { console.warn('Shows that came back:', err); }
    return l;
  }).catch(e => { showsP = null; throw e; });

  /* ══ Episode Guide ══ */
  const GROUPS = [['ready', 'Ready to watch', 'Out now, waiting for you'], ['start', 'Up next', 'On your list to start'], ['soon', 'Airing soon', 'You’re caught up; the next episode has a date'],
    ['wait', 'Waiting for news', 'You’re caught up; no date yet'], ['done', 'Finished', 'Nothing left to come']];
  const limits = {};
  function guideItems(list) {
    return list.filter(({ e }) => ['watching', 'up_next', 'paused', 'ongoing'].includes(e.status) || mssBack(e)).map(({ e, d }) => {
      const p = MSSSchedule.progress(e, d);
      return { e, d, ...p, group: p.behind ? (p.seen ? 'ready' : 'start') : p.air ? 'soon' : p.over ? 'done' : 'wait',
        fresh: p.behind > 0 && p.seen > 0 && !!d.last?.air && daysTo(d.last.air) >= -14 && e.status !== 'paused', title: e.title, cat: e.cat, year: e.year, genres: Array.isArray(e.genres) ? e.genres : [] };
    });
  }
  const artHTML = x => `<span class="msf-row__art is-bd rg-art" data-bd="tv:${Number(x.e.tmdb_id)}"${safeURL(x.e.poster_url) ? ` data-poster="${esc(safeURL(x.e.poster_url))}"` : ''} aria-hidden="true"></span>`;
  const epLink = x => `episode.html?show=${Number(x.e.tmdb_id)}&s=${x.s}&e=${x.n}`, showLink = x => `title.html?type=tv&id=${Number(x.e.tmdb_id)}`;
  // Ready / Up next: a wide card over the show's own backdrop (never the episode's picture: it could spoil it)
  function cardHTML(x) {
    const left = x.group === 'soon' ? inDays(x.air) : x.group === 'start' ? `${eps(x.behind)} to watch` : `${eps(x.behind)} to catch up`;
    const tag = x.fresh ? 'New' : x.e.status === 'paused' ? 'Taking a break' : '';
    return `<a class="rg-card" href="${x.example ? showLink(x) : epLink(x)}"${MSSAge.attr('tv', x.e.tmdb_id, true)}>${artHTML(x)}<span class="rg-shade" aria-hidden="true"></span>
      ${tag ? `<span class="rg-tag">${tag}</span>` : ''}
      <span class="rg-in"><b class="rg-t" translate="no">${esc(x.title)}</b>
        <span class="rg-ep"><b>S${x.s} · E${x.n}</b>${mssEpNameHTML(x.e.tmdb_id, x.s, x.n, 'rg-epn')}</span>
        <span class="rg-m"><span>${esc(left)}</span>${x.air && x.group !== 'soon' ? `<span>Next airs ${esc(dayText(x.air))}</span>` : ''}</span></span></a>`;
  }
  const poster = x => { const u = safeURL(x.e.poster_url) || (x.d.poster ? TMDB_IMG + x.d.poster : ''); return u ? `<img src="${esc(u)}" alt="" loading="lazy" decoding="async">` : ''; };
  function rowHTML(x) {
    const line = x.group === 'soon' ? `S${x.s} · E${x.n} · ${dayText(x.air)}` : x.group === 'wait' ? 'You’ve seen every episode so far' : 'You’ve seen every episode';
    return `<a class="rg-row" href="${x.group === 'soon' ? epLink(x) : showLink(x)}"${MSSAge.attr('tv', x.e.tmdb_id, true)}><span class="rg-poster" aria-hidden="true">${poster(x)}</span>
      <span class="rg-rt"><b translate="no">${esc(x.title)}</b><small>${esc(line)}</small></span>
      ${x.group === 'soon' ? `<span class="dx-state is-seen">${esc(inDays(x.air))}</span>` : ''}</a>`;
  }
  const guideSort = (a, b) => (b.fresh ? 1 : 0) - (a.fresh ? 1 : 0) || (a.e.status === 'paused' ? 1 : 0) - (b.e.status === 'paused' ? 1 : 0) || (a.air || '9').localeCompare(b.air || '9') || a.behind - b.behind || a.title.localeCompare(b.title);
  const CAT = { key: 'cat', label: 'Type', options: [['', 'All Types'], ['tv', 'TV Shows'], ['anime', 'Anime'], ['cartoons', 'Cartoons']], test: (x, v) => x.cat === v };
  let guide = null;
  SF.register('rg', {
    base: () => guide || [], render: () => paintGuide(), defaultSort: 'smart',
    presets: { smart: { header: 'Order', opts: [['smart', 'What to watch next'], ['least', 'Closest to caught up'], ['most', 'Furthest behind']] } },
    compare: { smart: guideSort, least: (a, b) => a.behind - b.behind || guideSort(a, b), most: (a, b) => b.behind - a.behind || guideSort(a, b) },
    sorts: () => ['smart', 'alpha'], filters: () => ['genre'], choiceFilters: () => [CAT],
  });
  /* What a visitor sees (owner, 18 Dec 2026): the guide as it will look, with example shows, and a way in. Ended seasons only, so
     the counts stay true; a card opens the show's page. */
  const EXAMPLE = [['Severance', 95396, 2, 9, 17, 2, true], ['The Last of Us', 100088, 2, 1, 9, 7, true], ['Breaking Bad', 1396, 3, 5, 24, 38], ['Dark', 70523, 1, 1, 0, 26]]
    .map(([title, tmdb_id, s, n, seen, behind, fresh]) => ({ e: { tmdb_id, status: seen ? 'watching' : 'up_next' }, d: {}, title, s, n, seen, behind, fresh: !!fresh, air: null, group: seen ? 'ready' : 'start', example: true }));
  const joinHTML = () => `<div class="rg-join"><p><b>This is an example.</b> Create a free account and it fills with your own shows.</p>
    <div class="rg-join-acts"><a class="mss-es-btn primary" href="login.html#signup"><span>Get Started</span></a><a class="mss-es-btn" href="login.html"><span>Log In</span></a></div></div>`;
  const groupsHTML = list => GROUPS.map(([k, t, sub]) => {
    const l = list.filter(x => x.group === k), max = limits[k] || STEP, cards = k === 'ready' || k === 'start';
    return l.length ? `<section class="dz-panel dz-sec rg-group" aria-labelledby="rg-${k}"><h2 class="rg-h" id="rg-${k}">${t} <b>${l.length}</b></h2><p class="dz-sec-sub">${sub}</p>
      <div class="${cards ? 'rg-grid' : 'rg-rows'}">${l.slice(0, max).map(cards ? cardHTML : rowHTML).join('')}</div>
      ${l.length > max ? `<div class="rlc-more"><button type="button" class="dk-more" data-more="${k}">Show more</button></div>` : ''}</section>` : '';
  }).join('');
  const skelCards = n => `<div class="rg-grid" aria-hidden="true">${'<span class="rg-card is-skel"></span>'.repeat(n)}</div><span class="sr-only" role="status">Loading…</span>`;
  function paintGuide() {
    const box = $('rgBody');
    if (!known) { box.innerHTML = skelCards(8); return; }
    $('rgSf').innerHTML = guide?.length ? SF.bar('rg', 'all') : '';
    if (!user) { box.innerHTML = `${joinHTML()}${groupsHTML(EXAMPLE)}`; mssFillEpNames(box); return; }
    if (!guide) { box.innerHTML = skelCards(8); return; }
    if (!guide.length) { box.innerHTML = mssEmpty({ art: 'episodes', title: 'No shows on the go', text: 'Start a show and it appears here, with your next episode and when it airs.', actions: [{ label: 'Find a show', href: 'discover.html', primary: true }] }); return; }
    const list = SF.list('rg', 'all');
    if (!list.length) { box.innerHTML = mssEmpty({ art: 'episodes', title: 'Nothing matches', text: 'No shows match your filter.', actions: [{ label: 'Clear filter', onclick: "SF.clearFilters('rg','all')" }] }); return; }
    box.innerHTML = groupsHTML(list);
    mssFillEpNames(box);
  }
  async function loadGuide() {
    paintGuide();
    if (!user) return;
    try { guide = guideItems(await shows()); paintGuide(); } catch { failed($('rgBody'), 'guide'); }
  }

  /* ══ Upcoming Seasons ══ */
  let known = false, from = '', mineS = null, popS = null, popP = null, sLimit = STEP * 2;
  const JOIN = [{ label: 'Get Started', href: 'login.html#signup', primary: true }, { label: 'Log In', href: 'login.html' }];
  const seasonItem = (base, d, u) => ({ ...base, s: u.s, air: u.air, poster_url: u.poster ? TMDB_FULL + u.poster : base.poster_url, score: base.score ?? d.score, votes: base.votes || d.votes });
  const mineSeasons = list => list.map(({ e, d }) => { const u = MSSSchedule.nextSeason(d); return u && seasonItem({ id: Number(e.tmdb_id), media_type: 'tv', title: e.title, cat: e.cat, genres: Array.isArray(e.genres) ? e.genres : [], genre_ids: [],
    poster_url: e.poster_url || (d.poster ? TMDB_FULL + d.poster : null), score: null, votes: 0, pop: 0, mine: true }, d, u); }).filter(Boolean);
  /* Popular shows' new seasons — the same list for everyone, worked out at most every 12 hours: this device's copy → the shared
     one (public.tmdb_cache "msf:up_seasons", filled by the tmdb Edge Function's /up-seasons) → worked out here, if neither is there */
  const POP_STORE = 'mss_up_seasons_v1', POP_TTL = 12 * 36e5;
  const keepPop = (list, t) => { try { localStorage.setItem(POP_STORE, JSON.stringify({ t, list })); } catch {} return list; };
  async function popularRaw() {
    try { const c = JSON.parse(localStorage.getItem(POP_STORE) || 'null'); if (c?.list?.length && Date.now() - c.t < POP_TTL) return c.list; } catch {}
    const ask = () => fetch(`${TMDB_BASE}/up-seasons`).then(r => r.ok ? r.json() : null);
    try {
      const { data } = await sb.from('tmdb_cache').select('body,saved_at').eq('key', 'msf:up_seasons').maybeSingle();
      if (data?.body?.list?.length) {
        const t = Date.parse(data.saved_at);
        if (Date.now() - t < POP_TTL) return keepPop(data.body.list, t);
        ask().catch(() => {});                      // older: renewed for the next visitor, this one sees it now
        if (Date.now() - t < 3 * 864e5) return data.body.list;
      }
      const b = await ask();
      if (b?.list?.length) return keepPop(b.list, Date.now());
    } catch {}
    return keepPop(await popularHere(), Date.now());
  }
  // the next six months' best-known shows on air, then which of them start a season
  async function popularHere() {
    const seen = new Map(), now = R.at(R.TODAY), list = [];
    await Promise.all(Array.from({ length: 6 }, async (_, i) => {
      const a = i ? R.ymd(new Date(now.getFullYear(), now.getMonth() + i, 1)) : R.TODAY, b = R.ymd(new Date(now.getFullYear(), now.getMonth() + i + 1, 0));
      for (const page of i < 2 ? [1, 2] : [1]) {
        const r = await _discFetchJSON(`${TMDB_BASE}/discover/tv?language=en-US&sort_by=popularity.desc&without_genres=${encodeURIComponent(R.DAILY)}&vote_count.gte=30&air_date.gte=${a}&air_date.lte=${b}&page=${page}`);
        (r.results || []).forEach(x => seen.set(x.id, x));
        if (page >= (r.total_pages || 1)) break;
      }
    }));
    const work = [...seen.values()];
    let i = 0;
    await Promise.all(Array.from({ length: 8 }, async () => {
      while (i < work.length) {
        const x = work[i++], d = await MSSSchedule.details(x.id), u = d && MSSSchedule.nextSeason(d);
        if (u?.air && u.s > 1) list.push({ ...Object.fromEntries(['id', 'name', 'poster_path', 'backdrop_path', 'first_air_date', 'genre_ids', 'origin_country', 'original_language', 'vote_average', 'vote_count', 'popularity'].map(k => [k, x[k]])), overview: (x.overview || '').slice(0, 240), season: u });
      }
    }));
    if (!list.length) throw new Error('no seasons');
    return list;
  }
  function loadPopular() {
    return popP ||= popularRaw().then(list => {
      popS = list.filter(x => x.season.air >= R.TODAY).map(x => seasonItem({ ..._discNormalize(x, 'tv'), pop: x.popularity || 0 }, {}, x.season));
    }).catch(e => { popP = null; throw e; });
  }
  const seasonList = () => (from === 'mine' ? mineS : popS) || [];
  SF.register('rs', {
    base: seasonList, render: () => paintSeasons(), defaultSort: 'soonest',
    presets: { soonest: { header: 'Premiere', opts: [['soonest', 'Soonest first']] }, popular: { header: 'Popularity', opts: [['popular', 'Most popular']] } },
    compare: { soonest: (a, b) => (a.air || '9').localeCompare(b.air || '9') || b.pop - a.pop || a.title.localeCompare(b.title), popular: (a, b) => b.pop - a.pop || b.votes - a.votes },
    sorts: () => ['soonest', 'popular', 'ratings', 'alpha'], filters: () => ['genre', 'score'], scoreLabel: 'TMDB Score', scoreOf: x => x.score != null && x.votes >= 5 ? Number(x.score) : null,
    choiceFilters: () => [{ ...CAT, test: (x, v) => _discCatOf(x) === v }],
  });
  const seasonCard = x => MSSCard.tmdb(_discCardItem({ ...x, year: '' }), { attrs: _discClickAttr(x), cls: 'dx-card', type: null, year: '', sub: `Season ${x.s}${x.air ? ` · ${esc(R.fmt(x.air, { day: 'numeric', month: 'short' }))}` : ''}`, over: x.air ? `<span class="rg-count">${esc(inDays(x.air))}</span>` : '', labelExtra: x.air ? `season ${x.s}, ${inDays(x.air)}` : `season ${x.s}, no date yet` });
  const skelSeasons = `<div class="msf-grid">${MSSCard.skel(12)}</div><span class="sr-only" role="status">Loading…</span>`;
  function paintSeasons() {
    const box = $('rsBody');
    if (!known) { box.innerHTML = skelSeasons; return; }
    $('rsShow').innerHTML = [['mine', 'My shows'], ['popular', 'Popular shows']].map(([k, l]) => `<button type="button" class="pn-toggle-btn${from === k ? ' active' : ''}" aria-pressed="${from === k}" data-from="${k}">${l}</button>`).join('');
    const all = seasonList(), ready = from === 'mine' ? !!mineS : !!popS;
    $('rsSf').innerHTML = all.length ? SF.bar('rs', 'all') : '';
    if (from === 'mine' && !user) { box.innerHTML = mssEmpty({ art: 'watching', title: 'Never miss a comeback', text: 'Sign in to see when the shows you follow return. Popular shows is open to everyone.', actions: JOIN }); return; }
    if (!ready) { box.innerHTML = skelSeasons; return; }
    if (!all.length) { box.innerHTML = mssEmpty({ art: 'watching', title: 'No new seasons yet', text: 'None of the shows you follow has a new season announced. Popular shows may have something for you.', actions: [{ label: 'Popular shows', onclick: "MSSReleaseGuide.seasonsFrom('popular')", primary: true }] }); return; }
    const list = SF.list('rs', 'all'), cut = list.slice(0, sLimit), byMonth = SF.getSort('rs', 'all') === 'soonest';
    if (!list.length) { box.innerHTML = mssEmpty({ art: 'watching', title: 'Nothing matches', text: 'No seasons match your filter.', actions: [{ label: 'Clear filter', onclick: "SF.clearFilters('rs','all')" }] }); return; }
    const groups = new Map();
    cut.forEach(x => { const k = byMonth ? (x.air || '').slice(0, 7) : 'all'; groups.set(k, [...(groups.get(k) || []), x]); });
    box.innerHTML = [...groups].map(([k, l]) => `<section class="rg-month">${byMonth ? `<h2 class="rg-h">${k ? esc(R.fmt(k + '-01', { month: 'long', year: 'numeric' })) : 'Date not announced'}</h2>` : ''}<div class="msf-grid">${l.map(seasonCard).join('')}</div></section>`).join('')
      + (list.length > sLimit ? '<div class="rlc-more"><button type="button" class="dk-more" data-more="seasons">Show more</button></div>' : '');
  }
  async function loadSeasons() {
    paintSeasons();
    const was = from;
    try { if (from === 'popular') await loadPopular(); else if (user) mineS = mineSeasons(await shows()); if (from === was) paintSeasons(); } catch { if (from === was) failed($('rsBody'), 'seasons'); }
  }
  function seasonsFrom(k) { from = k; sLimit = STEP * 2; loadSeasons(); }

  function failed(box, tab) { box.innerHTML = mssEmpty({ art: 'episodes', title: 'Couldn’t load this', text: 'Check your connection, then try again.', actions: [{ label: 'Try again', onclick: `MSSReleaseGuide.retry('${tab}')` }] }); }

  /* ══ The page ══ */
  // each page has one of the two: #rgBody (the guide) or #rsBody (the seasons)
  const has = id => !!$(id);
  function paint() { if (has('rgBody')) paintGuide(); if (has('rsBody')) paintSeasons(); }
  function open(u) {
    user = u || null; known = true;
    if (has('rgBody')) {
      $('rgBody').addEventListener('click', ev => { const b = ev.target.closest('[data-more]'); if (b) { limits[b.dataset.more] = (limits[b.dataset.more] || STEP) + STEP; paintGuide(); } });
      loadGuide();
    }
    if (has('rsBody')) {
      $('rsShow').addEventListener('click', ev => { const b = ev.target.closest('[data-from]'); if (b && b.dataset.from !== from) { seasonsFrom(b.dataset.from); $('rsShow').querySelector('.active')?.focus(); } });
      $('rsBody').addEventListener('click', ev => { if (ev.target.closest('[data-more]')) { sLimit += STEP * 2; paintSeasons(); } });
      seasonsFrom(user ? 'mine' : 'popular');
    }
  }
  const retry = box => box === 'guide' ? loadGuide() : loadSeasons();
  function refresh() { if (!known) return; showsP = null; if (has('rgBody')) loadGuide(); if (has('rsBody')) { if (from === 'mine') loadSeasons(); else mineS = null; } }

  /* ══ Discover ══ */
  const boxHTML = (id, t, sub, body) => `<section class="dz-panel yt-box" aria-labelledby="yt-${id}"><div class="dz-sec-head"><div><div class="dz-eyebrow">Your TV</div><h2 class="dz-sec-t" id="yt-${id}">${t}</h2><p class="dz-sec-sub">${sub}</p></div>
      <a class="dz-see" href="${id === 'guide' ? 'episode-guide.html' : 'upcoming-seasons.html'}" aria-label="See all: ${t}">See all ${_SEE_ALL_SVG}</a></div>${body}</section>`;
  const GUIDE_BOX = ['guide', 'Episode Guide', 'Your next episode in each show'], SEASONS_BOX = ['seasons', 'Upcoming Seasons', 'Shows you follow that are coming back'];
  function discoverHold(el) {
    el.innerHTML = boxHTML(...GUIDE_BOX, `<div class="rg-grid is-row" aria-hidden="true">${'<span class="rg-card is-skel"></span>'.repeat(4)}</div>`) + boxHTML(...SEASONS_BOX, mssRail('ytSeasonsRail', MSSCard.skel(5)));
  }
  // u: the account, or null (a guest). Both boxes always show: a guest gets an example guide and popular shows' seasons
  async function discover(el, u) {
    user = u || null;
    let list = [], s = [], sub = SEASONS_BOX[2], broke = false;
    try { if (user) list = await shows(); } catch { broke = true; }
    await MSSResults.ready();
    const mine = guideItems(list), at = x => GROUPS.findIndex(z => z[0] === x.group), soonest = (a, b) => (a.air || '9').localeCompare(b.air || '9') || b.pop - a.pop;
    const g = mine.filter(x => ['ready', 'start', 'soon'].includes(x.group)).sort((a, b) => at(a) - at(b) || guideSort(a, b)).slice(0, 4);
    s = mineSeasons(list).sort(soonest).slice(0, 12);
    if (s.length < 5) {     // few of your own: popular ones after them, so the row isn't half empty
      try {
        await loadPopular();
        const own = new Set(s.map(x => x.id)), more = popS.filter(x => !own.has(x.id)).sort(soonest);
        if (more.length) { sub = s.length ? 'Yours first, then popular shows' : 'Popular shows that are coming back'; s = [...s, ...more].slice(0, 12); }
      } catch {}
    }
    const none = broke ? { title: 'Couldn’t load your shows', text: 'Check your connection, then reload the page.' }
      : mine.length ? { title: 'You’re all caught up', text: 'Nothing new to watch right now. See all shows what you’re waiting for.' }
      : { title: 'No shows on the go', text: 'Start a show and your next episode appears here.' };
    el.innerHTML = !user ? boxHTML('guide', 'Episode Guide', GUIDE_BOX[2], `<div class="rg-grid is-row">${EXAMPLE.map(cardHTML).join('')}</div>${joinHTML()}`) : boxHTML(...GUIDE_BOX, g.length ? `<div class="rg-grid is-row">${g.map(cardHTML).join('')}</div>` : mssEmpty({ art: 'episodes', compact: true, ...none }));
    el.innerHTML += (s.length ? boxHTML('seasons', 'Upcoming Seasons', sub, mssRail('ytSeasonsRail', s.map(seasonCard).join(''))) : '');
    el.classList.toggle('is-one', !s.length);
    mssFillEpNames(el);
    if (s.length) mssRailEdges($('ytSeasonsRail'));
  }
  return { paint, open, retry, refresh, seasonsFrom, discoverHold, discover };
})();
