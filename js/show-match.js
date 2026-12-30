/* ══════════════════════════════════════════
   show-match.js — "Which show is this?" (MSSShowMatch): finding the TMDB show of a title that isn't linked to one
   Loaded when first needed (mssLoadScript): the Diary's Episodes panel (diary-episodes.js) and picking an anime that came
   from AniList (nav.js initTMDBSearch). Owner, 30 Dec 2026: never linked by title alone — sequels, films and remakes share names.

     MSSShowMatch.find(title, { year })       → the best TMDB shows, best first: [{ id, name, year, poster, sizes, seasons, eps }]
                                                (throws when TMDB doesn't answer, so "nothing found" is only said when it's true)
     MSSShowMatch.show(id)                    → one show with its aired season sizes, or throws
     MSSShowMatch.sure(list, { titles, year, eps }) → the one that can only be it, or null (then ask)
     MSSShowMatch.seasonIn(title)             → 2 for "… Season 2" / "… 2nd Season", else null
     MSSShowMatch.rows(list)                  → the choices as rows (data-show="id")
     MSSShowMatch.seasonHTML(show, guess)     → "the whole show, or one of its seasons?" (data-sz="0" = the whole show)
     MSSShowMatch.ask({ titles, year, eps })  → a panel that asks; resolves { show, season } · { none: true } · null (closed)
══════════════════════════════════════════ */
const MSSShowMatch = (() => {
  const plural = (n, w) => `${Number(n).toLocaleString()} ${w}${Number(n) === 1 ? '' : 's'}`;
  const norm = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const WORDS = { second: 2, third: 3, fourth: 4, fifth: 5 };
  function seasonIn(title) {
    const t = String(title || ''), m = t.match(/\bseason\s*(\d{1,2})\b/i) || t.match(/\b(\d{1,2})(?:st|nd|rd|th)\s+season\b/i) || t.match(/\bS(\d{1,2})$/), w = t.match(/\b(second|third|fourth|fifth)\s+season\b/i);
    const n = m ? Number(m[1]) : w ? WORDS[w[1].toLowerCase()] : 0;
    return n > 0 ? n : null;
  }
  // the show's own name: without "Season 2", "Part 2", "Final Season"
  const base = t => String(t || '').replace(/[\s:–-]*\b(?:the\s+)?(?:final\s+season|season\s*\d+|\d+(?:st|nd|rd|th)\s+season|(?:second|third|fourth|fifth)\s+season|part\s*\d+|cour\s*\d+)\b.*$/i, '').trim() || String(t || '').trim();
  const answer = async url => {
    const res = await Promise.race([tmdbFetch(url), new Promise((_, no) => setTimeout(() => no(new Error('TMDB is slow')), 12000))]);
    if (!res.ok) throw new Error('TMDB ' + res.status);
    return res.json();
  };
  async function show(id) {
    const d = await answer(`${TMDB_BASE}/tv/${id}?language=en-US`), a = mssAired(d);
    return { id: Number(id), name: d.name || '', orig: d.original_name || '', year: (d.first_air_date || '').slice(0, 4), poster: d.poster_path || null, sizes: a.breakdown, seasons: a.seasons || 0, eps: a.eps || 0, detail: d };
  }
  async function find(title, { year } = {}) {
    const tries = [...new Set([base(title), String(title || '').trim()])].filter(Boolean);
    let hits = [];
    for (const q of tries) {
      const d = await answer(`${TMDB_BASE}/search/tv?language=en-US&include_adult=false&query=${encodeURIComponent(q)}`);
      hits = (d.results || []).filter(x => x.id);
      if (hits.length) break;
    }
    if (typeof MSSAge !== 'undefined') hits = await MSSAge.filter(hits, x => ['tv', x.id]);
    const want = norm(base(title)), y = Number(year) || 0;
    const rank = x => (norm(x.name) === want || norm(x.original_name) === want ? 0 : 2) + (y && Number((x.first_air_date || '').slice(0, 4)) === y ? 0 : 1);
    hits = hits.map((x, i) => [rank(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 6).map(x => x[2]);
    // how many seasons each has (one that doesn't answer is still offered, without its count)
    return Promise.all(hits.map(x => show(x.id).catch(() => ({ id: Number(x.id), name: x.name || '', orig: x.original_name || '', year: (x.first_air_date || '').slice(0, 4), poster: x.poster_path || null, sizes: null, seasons: 0, eps: 0 }))));
  }
  // the same name, the same year, one season with the same number of episodes, and no other show like it
  function sure(list, { titles = [], year, eps } = {}) {
    if (titles.some(seasonIn) || !Number(year) || !Number(eps)) return null;
    const names = new Set(titles.map(norm).filter(Boolean));
    const same = (list || []).filter(x => names.has(norm(x.name)) || names.has(norm(x.orig)));
    const x = same[0];
    return same.length === 1 && x.year === String(year) && x.sizes?.length === 1 && x.sizes[0] === Number(eps) ? x : null;
  }
  const rows = list => `<ul class="lyr-rows">${list.map(x => mssRowHTML({ img: x.poster ? TMDB_IMG + x.poster : null, title: x.name,
    sub: [x.year, x.seasons ? plural(x.seasons, 'season') : '', x.eps ? plural(x.eps, 'episode') : ''].filter(Boolean).join(' · '), attrs: `data-show="${x.id}"` })).join('')}</ul>`;
  const seasonHTML = (x, guess) => `<p class="dy-sd-intro">Some titles are only one season of a show. Which is this?</p>
    <ul class="dy-sd-list">${[[0, 'The whole show', plural(x.seasons, 'season')], ...x.sizes.map((n, i) => n > 0 ? [i + 1, mssSeasonLabel(i + 1), plural(n, 'episode')] : null).filter(Boolean)]
      .map(([n, t, sub]) => `<li><button type="button" class="dy-sd-row dy-sr${guess === n ? ' is-set' : ''}" data-sz="${n}"><span class="dy-sd-badge" aria-hidden="true">${n ? `S${n}` : '•'}</span><span class="dy-sd-text"><b>${escHTML(t)}</b><small>${escHTML(sub)}</small></span>${icon('chevright', 16)}</button></li>`).join('')}</ul>`;

  // From the Add panel and the Edit page: the same question in a side panel S (sheet on phones)
  async function ask({ titles = [], year, eps, list = null } = {}) {
    await mssLoadScript('js/panel.js');
    return new Promise(resolve => {
      let out = null, seq = 0, found = list || [];
      const h = MSSPanel.open({ size: 'S', fit: true, kind: 'generic', title: 'Which show is this?', subtitle: titles[0], body: '', onClose: () => resolve(out) });
      const done = v => { out = v; h.closeNow(); };
      function which() {
        h.setTitle('Which show is this?', titles[0]);
        h.setBody(`<p class="dy-sd-intro">Pick it and MSF knows its seasons and episodes.</p>
          <div class="lyr-search"><span class="lyr-search-ic" aria-hidden="true">${icon('search', 16)}</span><label class="sr-only" for="smQ">Search for a show</label><input class="lyr-field" id="smQ" type="search" autocomplete="off" enterkeyhint="search" value="${escHTML(base(titles[0]))}"></div>
          <div id="smRes" aria-live="polite"></div>`);
        h.setFooter({ secondary: [{ label: 'It’s not here', onClick: () => done({ none: true }) }] });
        const q = h.body.querySelector('#smQ'); let timer;
        q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => look(q.value), 350); };
        if (found.length) paint(); else look(q.value);
      }
      const paint = () => { const r = h.body.querySelector('#smRes'); if (r) r.innerHTML = found.length ? rows(found) : '<p class="lyr-rows-msg">Nothing found. Try another title.</p>'; };
      async function look(q) {
        const me = ++seq, r = h.body.querySelector('#smRes'); if (!r || q.trim().length < 2) return;
        r.innerHTML = '<div class="page-loading"><div class="spinner"></div></div>';
        try { const l = await find(q, { year }); if (me === seq) { found = l; paint(); } }
        catch { if (me === seq && r.isConnected) r.innerHTML = '<p class="lyr-rows-msg">Couldn’t search — try again.</p>'; }
      }
      h.body.addEventListener('click', async ev => {
        const b = ev.target.closest('[data-show], [data-sz]'); if (!b) return;
        if (b.dataset.sz) return done({ show: h._show, season: Number(b.dataset.sz) || null });
        let x = found.find(y => y.id === Number(b.dataset.show)); if (!x) return;
        if (!x.sizes) x = await show(x.id).catch(() => x);
        if (!x.sizes || x.sizes.length < 2) return done({ show: x, season: null });
        h._show = x;
        h.setTitle('The whole show, or one season?', x.name);
        h.setBody(seasonHTML(x, titles.map(seasonIn).find(Boolean) || null));
        h.setFooter({ secondary: [{ label: 'Back', onClick: which }] });
        (h.body.querySelector('.dy-sr.is-set') || h.body.querySelector('.dy-sr'))?.focus();
      });
      which();
    });
  }
  return { find, show, sure, seasonIn, base, rows, seasonHTML, ask };
})();
