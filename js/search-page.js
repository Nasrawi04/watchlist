/* ═══════════════════════════════════════════════════════════════
   search-page.js — MSSSearchPage: search.html, the full search (owner, 22 Dec 2026)
   Every search box (the header, Home's, Discover's) drops its quick list under the field as you type; Enter or
   "See all results" brings you here (search.html?q=…). Here the results fill the page as you type, no dropdown:
     • Matches your description — "80s detective thriller" read as 1980s + Thriller + the keyword "detective"
       (describe() below), asked of TMDB through Browse (browse.js, MSSBrowse.results), with chips that say what was
       understood and Open in Browse to refine it. Shown when the words describe something rather than name it.
     • Titles (TMDB, page by page) · People · Members (searchUsers)
   Show: All · Movies · TV · Anime · Cartoons · People · Members. Sort: Best match · Most popular · Newest · Highest rated.
   Hide from results (signed in): watched, in my library, on my watchlist, already rated (MSSHide). Grid or List.
   The address keeps the search (?q=…&type=…&sort=…), so Back, refresh and shared links show the same.
   Requires config.js, nav.js (_tmdbSearch, tmdbFetch), db.js (searchUsers), discover-categories.js, discover-results.js,
   browse.js, search-kit.js (recent searches), panel.js (MSSPopover, loaded when needed).
═══════════════════════════════════════════════════════════════ */
const MSSSearchPage = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => escHTML(s == null ? '' : String(s));
  const TYPES = [['all', 'All'], ['movie', 'Movies'], ['tv', 'TV'], ['anime', 'Anime'], ['cartoons', 'Cartoons'], ['people', 'People'], ['members', 'Members']];
  const SORTS = [['', 'Best match'], ['popular', 'Most popular'], ['newest', 'Newest'], ['rating', 'Highest rated']];
  const HIDES = [['', 'Show everything'], ['watched', 'Hide watched'], ['library', 'Hide what’s in my library'], ['watchlist', 'Hide my watchlist'], ['rated', 'Hide what I’ve rated']];
  const TRY = ['80s detective thriller', 'korean romance series', '90s animated movies', 'space horror', 'british crime drama'];
  const S = { q: '', type: 'all', sort: '', hide: '', view: 'grid', seq: 0,
    titles: [], tPage: 0, tPages: 1, people: [], pPage: 0, pPages: 1, members: [], fix: null, desc: null, dSrc: null, dShown: 10, tShown: 20 };

  /* ══ Reading a description ══ "80s detective thriller" → { bq: a Browse choice, parts: chips, words: left for TMDB's keywords } */
  const GENRE_WORDS = {
    horror: 'Horror', scary: 'Horror', thriller: 'Thriller', thrillers: 'Thriller', comedy: 'Comedy', comedies: 'Comedy', funny: 'Comedy',
    romance: 'Romance', romantic: 'Romance', drama: 'Drama', dramas: 'Drama', 'sci-fi': 'Science Fiction', scifi: 'Science Fiction',
    fantasy: 'Fantasy', documentary: 'Documentary', documentaries: 'Documentary', crime: 'Crime', mystery: 'Mystery', mysteries: 'Mystery',
    war: 'War', western: 'Western', westerns: 'Western', family: 'Family', action: 'Action', adventure: 'Adventure', history: 'History',
    historical: 'Historical', musical: 'Musical', musicals: 'Musical', superhero: 'Superhero', superheroes: 'Superhero', heist: 'Heist',
    sports: 'Sports', sport: 'Sports', space: 'Space', psychological: 'Psychological', supernatural: 'Supernatural', medical: 'Medical',
    political: 'Political', biopic: 'Biography', biography: 'Biography', isekai: 'Isekai', mecha: 'Mecha', shounen: 'Shounen', seinen: 'Seinen',
  };
  const TYPE_WORDS = { show: 'tv', shows: 'tv', series: 'tv', tv: 'tv', sitcom: 'tv', sitcoms: 'tv', movie: 'movie', movies: 'movie', film: 'movie', films: 'movie',
    anime: 'anime', cartoon: 'cartoons', cartoons: 'cartoons', animated: 'cartoons', animation: 'cartoons' };
  const COUNTRY_WORDS = { korean: 'KR', japanese: 'JP', french: 'FR', british: 'GB', spanish: 'ES', italian: 'IT', german: 'DE', indian: 'IN', bollywood: 'IN',
    turkish: 'TR', chinese: 'CN', mexican: 'MX', brazilian: 'BR', american: 'US', canadian: 'CA', australian: 'AU', egyptian: 'EG', swedish: 'SE',
    danish: 'DK', norwegian: 'NO', thai: 'TH', irish: 'IE' };
  const STOP = new Set(['a', 'an', 'the', 'with', 'about', 'set', 'in', 'from', 'on', 'of', 'and', 'or', 'for', 'to', 'that', 'which', 'where', 'who', 'is', 'are',
    'based', 'some', 'good', 'best', 'great', 'like', 'type', 'kind', 'something', 'era', 'style', 'me', 'i', 'want', 'watch', 'find', 'any', 'one', 'ones']);
  const NOW = new Date().getFullYear();
  function describe(text) {
    const bq = MSSBrowse.EMPTY(), parts = [], words = [];
    let s = ` ${String(text).toLowerCase().replace(/[’']/g, '').replace(/science fiction/g, 'sci-fi').replace(/slice of life/g, 'sliceoflife')} `;
    // decades and years first (80s, 1980s, 90s, 2010s, 2019)
    s = s.replace(/\b(19|20)?(\d)0s\b/g, (m, c, d) => {
      const century = c || (Number(d) <= 2 ? '20' : '19'), from = Number(`${century}${d}0`);
      bq.from = String(from); bq.to = String(Math.min(from + 9, NOW)); parts.push(`${from}s`); return ' ';
    });
    s = s.replace(/\b(19[0-9]{2}|20[0-3][0-9])\b/g, y => { if (!bq.from) { bq.from = y; bq.to = y; parts.push(y); } return ' '; });
    for (const w of s.split(/\s+/).filter(Boolean)) {
      if (w === 'sliceoflife') { bq.genres.push('Slice of Life'); parts.push('Slice of Life'); continue; }
      if (GENRE_WORDS[w]) { const g = GENRE_WORDS[w]; if (!bq.genres.includes(g)) { bq.genres.push(g); parts.push(g); } continue; }
      if (TYPE_WORDS[w]) { if (!bq.type || TYPE_WORDS[w] === 'anime') bq.type = TYPE_WORDS[w]; continue; }
      if (COUNTRY_WORDS[w]) { bq.country = COUNTRY_WORDS[w]; parts.push(w[0].toUpperCase() + w.slice(1)); continue; }
      if (w === 'recent' || w === 'new') { bq.from = String(NOW - 2); bq.to = ''; parts.push('Recent'); continue; }
      if (w === 'classic' || w === 'old') { bq.to = '1979'; parts.push('Before 1980'); continue; }
      if (w.length >= 3 && !STOP.has(w) && /^[a-z-]+$/.test(w)) words.push(w);
    }
    if (bq.type) parts.unshift({ movie: 'Movies', tv: 'TV shows', anime: 'Anime', cartoons: 'Cartoons' }[bq.type]);
    if (bq.type === 'anime' && bq.country === 'JP') { bq.country = ''; parts.splice(parts.indexOf('Japanese'), 1); }
    bq.gm = 'all';
    // a description: something understood beside the words (a decade, a genre, a country…), and more than one word
    const understood = parts.length, total = String(text).trim().split(/\s+/).length;
    return { bq, parts, words: words.slice(0, 3), worth: understood > 0 && total >= 2 };
  }
  // the words left over → TMDB's keywords (only the ones whose name is the word itself, or its singular)
  const kwCache = new Map();
  async function keywords(words) {
    const out = [];
    for (const w of words.slice(0, 4)) {
      if (!kwCache.has(w)) kwCache.set(w, (async () => {
        try {
          const r = await tmdbFetch(`${TMDB_BASE}/search/keyword?query=${encodeURIComponent(w)}&page=1`);
          const d = r.ok ? await r.json() : {};
          const want = [w, w.replace(/s$/, ''), w.replace(/ies$/, 'y')];
          const hit = (d.results || []).find(k => want.includes(String(k.name).toLowerCase()));
          return hit ? { id: String(hit.id), name: hit.name } : null;
        } catch { return null; }
      })());
      const k = await kwCache.get(w);
      if (k) out.push(k);
    }
    return out;
  }

  /* ══ Fetching ══ */
  const tmdbJSON = async url => { const r = await tmdbFetch(url); if (!r.ok) throw Object.assign(new Error('TMDB ' + r.status), { status: r.status }); return r.json(); };
  const isAnim = it => (it.genre_ids || []).includes(16);
  const fits = it => {
    // Movies / TV: every one of that kind, animated too (looking for Arcane under TV should find it); Anime and Cartoons narrow it
    if (S.type === 'movie') return it.media_type === 'movie';
    if (S.type === 'tv') return it.media_type === 'tv';
    if (S.type === 'anime') return isAnim(it) && _discIsAnimeOrigin(it);
    if (S.type === 'cartoons') return isAnim(it) && !_discIsAnimeOrigin(it);
    return true;
  };
  const hidden = it => S.hide && MSSHide.hides(it.media_type, it.id, S.hide);
  async function titlePage() {
    S.tPage++;
    const d = await tmdbJSON(`${TMDB_BASE}/search/multi?query=${encodeURIComponent(S.q)}&language=en-US&include_adult=false&page=${S.tPage}`);
    S.tPages = Math.min(d.total_pages || 1, 20);
    (d.results || []).forEach(r => {
      if (r.media_type === 'person') { if (!S.people.some(p => p.id === r.id)) S.people.push(r); }
      else if (r.media_type === 'movie' || r.media_type === 'tv') {
        const it = Object.assign(_discNormalize(r, r.media_type), { pop: r.popularity || 0, date: r.release_date || r.first_air_date || '', votes: r.vote_count || 0, rank: S.titles.length });
        if (!S.titles.some(t => t.media_type === it.media_type && t.id === it.id)) S.titles.push(it);
      }
    });
  }
  async function peoplePage() {
    S.pPage++;
    const d = await tmdbJSON(`${TMDB_BASE}/search/person?query=${encodeURIComponent(S.q)}&language=en-US&include_adult=false&page=${S.pPage}`);
    S.pPages = Math.min(d.total_pages || 1, 10);
    (d.results || []).forEach(r => { if (!S.people.some(p => p.id === r.id)) S.people.push(r); });
  }
  const shownTitles = () => {
    const list = S.titles.filter(it => fits(it) && !hidden(it));
    const by = { popular: (a, b) => b.pop - a.pop, newest: (a, b) => (b.date || '').localeCompare(a.date || ''),
      rating: (a, b) => ((b.votes >= 50 ? b.score : 0) ?? 0) - ((a.votes >= 50 ? a.score : 0) ?? 0) }[S.sort];
    return by ? [...list].sort(by) : list;
  };
  // enough titles for the rows on show: TMDB's next pages while a filter leaves too few (at most 6 pages at a time)
  async function enoughTitles(want) {
    let guard = 0;
    while (shownTitles().length < want && S.tPage < S.tPages && guard++ < 6) await titlePage();
  }

  /* ══ Running a search ══ */
  let timer = 0;
  async function run(push) {
    const q = $('srQ').value.trim().slice(0, 200);
    const my = ++S.seq;
    syncURL(q, push);
    $('srQ').closest('.sf-search').classList.toggle('has-q', !!$('srQ').value);
    paintHead(q);
    if (q.length < 2) { S.q = ''; drawStart(); return; }
    Object.assign(S, { q, titles: [], tPage: 0, tPages: 1, people: [], pPage: 0, pPages: 1, members: [], fix: null, desc: null, dSrc: null, dShown: 10, tShown: 20 });
    $('srStatus').textContent = 'Searching…';
    $('srBody').innerHTML = `<div class="msf-grid">${MSSCard.skel(10)}</div>`;
    const d = describe(q);
    try {
      await Promise.all([
        S.type === 'people' ? peoplePage() : S.type === 'members' ? null : titlePage().then(() => enoughTitles(S.tShown)),
        S.type === 'members' || (S.type === 'all' && window._navUser) ? searchUsers(q, 24).then(u => { if (my === S.seq) S.members = u || []; }).catch(() => {}) : null,
        S.hide ? MSSHide.load().catch(() => {}) : null,
        MSSResults.ready(),
        d.worth && !['people', 'members'].includes(S.type) ? describedSource(d, my) : null,
      ]);
      // nothing at all for a misspelling ('interstelar'): what TMDB knows by a near spelling (search-kit.js)
      if (my === S.seq && !S.titles.length && !S.people.length && typeof MSSFind !== 'undefined' && S.type !== 'members') {
        const fix = await MSSFind.retry(q, x => _tmdbSearch(x, 20, true, true));
        if (fix && my === S.seq) { S.fix = fix.q; fix.results.forEach(r => (r.media_type === 'person' ? S.people : S.titles).push(r.media_type === 'person' ? r : Object.assign(_discNormalize(r, r.media_type), { pop: r.popularity || 0, date: r.release_date || r.first_air_date || '', votes: r.vote_count || 0 }))); }
      }
    } catch (e) {
      if (my !== S.seq) return;
      console.error('Search:', e);
      $('srStatus').textContent = '';
      $('srBody').innerHTML = '<div></div>';
      mssErrorPage(mssTmdbErrorKind(e, 'tmdb'), { in: $('srBody').firstElementChild, error: e, retry: () => run() });
      return;
    }
    if (my !== S.seq) return;
    draw();
  }
  async function describedSource(d, my) {
    const bq = MSSBrowse.clone(d.bq);
    if (['movie', 'tv', 'anime', 'cartoons'].includes(S.type)) bq.type = S.type;
    // shows only: TMDB has no TV genre for some (Romance, Horror, Thriller…) → look for them as keywords instead
    const words = [...d.words], moved = bq.type === 'tv' ? bq.genres.filter(g => !MSS_GENRES[g]?.[1] && !MSS_GENRE_KEYWORDS[g]) : [];
    bq.genres = bq.genres.filter(g => !moved.includes(g));
    words.unshift(...moved.map(g => g.toLowerCase()));
    const kw = await keywords(words);
    if (my !== S.seq) return;
    bq.kw = kw;
    bq.sort = { popular: '', newest: 'newest', rating: 'rating' }[S.sort] || '';
    if (S.hide) bq.hide = [S.hide];
    // nothing more than a type ("anime series"): not a description
    if (!MSSBrowse.count({ ...bq, type: '' })) return;
    const src = MSSBrowse.results(bq);
    let guard = 0;
    while (!src.end && src.items.length < S.dShown && guard++ < 6) await src.more();
    if (my !== S.seq) return;
    S.dSrc = src;
    S.desc = { bq, parts: [...d.parts.filter(p => !moved.includes(p)), ...kw.map(k => `“${k.name}”`)] };
  }

  /* ══ Drawing ══ */
  const isTitle = () => !['people', 'members'].includes(S.type);
  const titleHTML = it => S.view === 'list' ? MSSResults.row(it, { overview: true }) : MSSResults.card(it);
  const wrap = html => { const w = MSSResults.wrap(S.view, ''); return `<div class="${w.cls}">${html}</div>`; };
  const personHTML = r => MSSCard.poster({ cls: 'is-person', href: `person.html?id=${encodeURIComponent(r.id)}`, title: r.name,
    poster: r.profile_path ? TMDB_FULL + r.profile_path : null, meta: r.known_for_department || 'Person' });
  const memberHTML = u => MSSCard.poster({ cls: 'is-person', href: `profile-view.html?id=${encodeURIComponent(u.id)}&u=${encodeURIComponent(u.username || '')}`,
    title: u.display_name || u.username, poster: safeURL(u.avatar_url) || null, meta: '@' + u.username });
  const sec = (id, title, sub, html, more) => `<section class="sr-sec" id="${id}" aria-labelledby="${id}H"><div class="sr-sec-h"><h2 id="${id}H">${title}</h2>${sub ? `<span class="sr-sec-s">${sub}</span>` : ''}</div>${html}${more || ''}</section>`;
  const moreBtn = (fn, label) => `<div class="msf-more"><button type="button" class="msf-more-btn" onclick="${fn}">${label}</button></div>`;

  function draw() {
    const titles = isTitle() ? shownTitles() : [], people = S.type === 'all' ? S.people.slice(0, 10) : S.type === 'people' ? S.people : [];
    const members = S.type === 'all' || S.type === 'members' ? S.members : [];
    const descItems = S.dSrc ? S.dSrc.items.filter(it => !hidden(it)) : [];
    const out = [];
    if (S.fix) out.push(`<p class="inline-search-fix">No exact match for “${esc(S.q)}”. Showing results for <b translate="no">${esc(S.fix)}</b>.</p>`);
    const descHTML = S.desc && descItems.length ? sec('srDescribed', 'Matches your description', '',
      `<div class="bx-chips sr-understood" aria-label="What we understood">${S.desc.parts.map(p => `<span class="bx-chip is-static">${esc(p)}</span>`).join('')}
        <a class="bx-chip sr-browse" href="browse.html?${MSSBrowse.toQuery(S.desc.bq)}">${icon('filter', 12)}<span>Refine in Browse</span></a></div>`
      + wrap(descItems.slice(0, S.dShown).map(titleHTML).join('')),
      descItems.length > S.dShown || !S.dSrc.end ? moreBtn('MSSSearchPage.moreDescribed()', 'Show more like this') : '') : '';
    const titlesHTML = titles.length ? sec('srTitles', S.type === 'all' ? 'Titles' : TYPES.find(t => t[0] === S.type)[1], '',
      wrap(titles.slice(0, S.tShown).map(titleHTML).join('')),
      titles.length > S.tShown || S.tPage < S.tPages ? moreBtn('MSSSearchPage.moreTitles()', 'Show more') : '') : '';
    // a description goes first when it says more than a type and the titles don't name it well
    const descFirst = S.desc && (S.desc.parts.length >= 2 || !titles.length);
    if (descFirst) out.push(descHTML, titlesHTML); else out.push(titlesHTML, descHTML);
    if (people.length) out.push(sec('srPeople', 'People', '', `<div class="msf-grid">${people.map(personHTML).join('')}</div>`,
      S.type === 'people' && S.pPage < S.pPages ? moreBtn('MSSSearchPage.morePeople()', 'Show more') : S.type === 'all' && S.people.length > 10 ? moreBtn("MSSSearchPage.type('people')", 'See all people') : ''));
    if (members.length) out.push(sec('srMembers', 'Members', '', `<div class="msf-grid">${members.map(memberHTML).join('')}</div>`));
    const body = out.filter(Boolean).join('');
    const n = titles.length + descItems.length + people.length + members.length;
    $('srStatus').textContent = n ? statusLine(titles.length, descItems.length, people.length, members.length) : '';
    $('srBody').innerHTML = body || emptyHTML();
  }
  function statusLine(t, d, p, m) {
    const bits = [];
    if (d) bits.push(`${d}${S.dSrc && !S.dSrc.end ? '+' : ''} matching the description`);
    if (t) bits.push(`${t}${S.tPage < S.tPages ? '+' : ''} ${t === 1 ? 'title' : 'titles'}`);
    if (p) bits.push(`${p} ${p === 1 ? 'person' : 'people'}`);
    if (m) bits.push(`${m} ${m === 1 ? 'member' : 'members'}`);
    return bits.join(' · ');
  }
  function emptyHTML() {
    if (S.type === 'members' && !window._navUser) return mssEmpty({ art: 'friends', title: 'Sign in to find members', text: 'Members are only shown to people with an account.', actions: [{ label: 'Sign in', href: 'login.html', primary: true }] });
    const filtered = S.type !== 'all' || S.hide;
    return mssEmpty({ art: 'search', title: `Nothing for “${S.q}”${filtered ? ' with these choices' : ''}`,
      text: filtered ? 'Try All, or show everything.' : 'Check the spelling, try fewer words, or describe it: “90s animated movies”.',
      actions: filtered ? [{ label: 'Show everything', icon: 'x', onclick: 'MSSSearchPage.reset()', primary: true }] : [] });
  }
  function drawStart() {
    $('srStatus').textContent = '';
    $('srBody').innerHTML = `<div class="sr-start">${mssEmpty({ art: 'search', title: 'What are you looking for?',
      text: 'Type a title, an actor or a member, and the results show up here as you type. You can also describe a mood, a decade or a genre.' })}</div>`;
  }
  function paintHead(q) {
    $('srTitle').textContent = q.length >= 2 ? `Results for “${q}”` : 'Find anything';
    document.title = (q.length >= 2 ? `${q} · Search` : 'Search') + ' — MyScreenFolio';
    $('srTry').innerHTML = q ? '' : `<span class="sr-try-l">Try:</span>${TRY.map(t => `<button type="button" class="bx-chip" data-try="${esc(t)}">${esc(t)}</button>`).join('')}`;
    $('srTry').hidden = !!q;
  }
  function paintBar() {
    $('srTypes').innerHTML = TYPES.filter(([k]) => k !== 'members' || window._navUser).map(([k, l]) =>
      `<button type="button" class="pn-toggle-btn${S.type === k ? ' active' : ''}" role="radio" aria-checked="${S.type === k}" data-type="${k}">${l}</button>`).join('');
    const sortOn = isTitle();
    $('srSort').hidden = !sortOn;
    $('srSort').innerHTML = `${icon('sort', 15)}<span class="sf-icon-btn-label">${esc(SORTS.find(s => s[0] === S.sort)[1])}</span>`;
    $('srSort').setAttribute('aria-label', 'Sort: ' + SORTS.find(s => s[0] === S.sort)[1]);      // phones hide the words
    $('srSort').classList.toggle('active', !!S.sort);
    $('srHide').hidden = !window._navUser || !sortOn;
    $('srHide').innerHTML = `${icon('filter', 15)}<span class="sf-icon-btn-label">${S.hide ? 'Hiding: ' + esc(HIDES.find(h => h[0] === S.hide)[1].replace(/^Hide /, '')) : 'Hide…'}</span>`;
    $('srHide').setAttribute('aria-label', $('srHide').textContent.trim());
    $('srHide').classList.toggle('active', !!S.hide);
    $('srView').innerHTML = sortOn ? mssGridSwitchHTML(S.view, 'MSSSearchPage.view', true) : '';
  }

  /* ══ The address ══ */
  function syncURL(q, push) {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (S.type !== 'all') p.set('type', S.type);
    if (S.sort) p.set('sort', S.sort);
    if (S.hide) p.set('hide', S.hide);
    const url = 'search.html' + (p.toString() ? '?' + p : '');
    if (url === location.pathname.split('/').pop() + location.search) return;
    history[push ? 'pushState' : 'replaceState'](history.state, '', url);
  }
  function fromURL() {
    const p = new URLSearchParams(location.search);
    $('srQ').value = (p.get('q') || '').slice(0, 200);
    S.type = TYPES.some(t => t[0] === p.get('type')) ? p.get('type') : 'all';
    S.sort = SORTS.some(s => s[0] === p.get('sort')) ? p.get('sort') : '';
    S.hide = HIDES.some(h => h[0] === p.get('hide')) ? p.get('hide') : '';
  }

  /* ══ Actions ══ */
  const redraw = () => { paintBar(); if (S.q) draw(); };
  const rerun = () => { paintBar(); run(); };
  async function moreTitles() {
    S.tShown += 20;
    await enoughTitles(S.tShown).catch(e => { console.error('Search:', e); showToast('Couldn’t load more — try again.', 'err'); });
    draw();
  }
  async function morePeople() { await peoplePage().catch(() => showToast('Couldn’t load more — try again.', 'err')); draw(); }
  async function moreDescribed() {
    S.dShown += 20;
    let guard = 0;
    try { while (S.dSrc && !S.dSrc.end && S.dSrc.items.length < S.dShown && guard++ < 6) await S.dSrc.more(); } catch { showToast('Couldn’t load more — try again.', 'err'); }
    draw();
  }
  async function sortMenu(btn) {
    await mssLoadScript('js/panel.js');
    MSSPopover.open(btn, { title: 'Sort by', label: 'Sort by', align: 'end', items: SORTS.map(([v, l]) => ({ label: l, on: S.sort === v,
      onSelect: () => { if (S.sort === v) return; S.sort = v; syncURL(S.q); paintBar(); S.desc ? run() : S.q && draw(); } })) });
  }
  async function hideMenu(btn) {
    await mssLoadScript('js/panel.js');
    MSSPopover.open(btn, { title: 'Hide from results', label: 'Hide from results', align: 'end', items: HIDES.map(([v, l]) => ({ label: l, on: S.hide === v,
      onSelect: async () => { if (S.hide === v) return; S.hide = v; syncURL(S.q); if (v) await MSSHide.load().catch(() => {}); paintBar(); S.desc ? run() : S.q && draw(); } })) });
  }
  function view(v) { if (v === S.view) return; S.view = v; paintBar(); if (S.q) draw(); }
  function type(t) {
    if (t === S.type) return;
    const fetchAgain = ['people', 'members'].includes(t) || ['people', 'members'].includes(S.type) || S.desc || !S.titles.length;
    S.type = t; S.tShown = 20; paintBar();
    if (fetchAgain || !S.q) run(); else { syncURL(S.q); enoughTitles(S.tShown).then(draw).catch(() => draw()); }
  }
  function reset() { S.type = 'all'; S.hide = ''; S.sort = ''; rerun(); }

  function init() {
    fromURL();
    paintBar();
    paintHead($('srQ').value.trim());
    $('srClear').innerHTML = icon('x', 14);
    const input = $('srQ');
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => run(), 350); input.closest('.sf-search').classList.toggle('has-q', !!input.value); });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); run(true); if (matchMedia('(pointer:coarse)').matches) input.blur(); } });
    $('srClear').addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    $('srTry').addEventListener('click', e => { const b = e.target.closest('[data-try]'); if (!b) return; input.value = b.dataset.try; run(true); });
    $('srTypes').addEventListener('click', e => { const b = e.target.closest('[data-type]'); if (b) type(b.dataset.type); });
    addEventListener('popstate', () => { fromURL(); paintBar(); run(); });
    document.addEventListener('mss:library-changed', () => { if (S.q && window._navUser) MSSResults.refresh().then(() => draw()).catch(() => {}); });
    initPageGuest(() => {
      paintBar();
      run();
      if (!input.value && !matchMedia('(pointer:coarse)').matches) input.focus();
    });
  }
  return { init, sortMenu, hideMenu, view, type, reset, moreTitles, morePeople, moreDescribed, describe };
})();
