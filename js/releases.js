/* ═══════════════════════════════════════════════════════════════
   releases.js — the Release Calendar (releases.html)

   A month of releases, and the picked day's own list beside it (under it on phones):
     • Popular (the start)  the best-known movies and shows of each day, plus your own titles, yours first.
                            "Show more" goes on to the smaller ones; Filter (type, genre, score, daily shows)
                            asks TMDB for exactly those, so Anime shows every anime of the month, not just the famous.
     • My titles            only your Watchlist and the shows you follow.
   Where the dates come from (TMDB):
     • movies  your country's date (MSSRegion), else the US one, else TMDB's own (MSSSchedule.movieDay)
     • shows   TMDB's list of what airs each day; which episode it is comes when a day is opened (MSSSchedule.airings)
   The address keeps the month, the day and Popular / My titles (?d=2026-12-18&show=mine).
   Requires config.js, nav.js, sort-filter.js, discover-categories.js, discover-results.js, tv-schedule.js, release-data.js.
═══════════════════════════════════════════════════════════════ */
(() => {
  const $ = id => document.getElementById(id);
  const { pad, ymd, at, fmt, TODAY, REGION, DAILY, loadMovies, loadDay, factsFor } = MSSReleaseData;
  const bagOf = (month, asks) => MSSReleaseData.bagOf(...rangeOf(month), asks), loadMine = month => MSSReleaseData.loadMine(user, ...rangeOf(month));
  const STEP = 12, BACK = 12, AHEAD = 24;        // rows at a time; months you can go back / ahead

  const params = new URLSearchParams(location.search);
  const first = /^\d{4}-\d{2}-\d{2}$/.test(params.get('d') || '') && !isNaN(at(params.get('d'))) ? params.get('d') : TODAY;
  const st = { day: first, month: first.slice(0, 7), show: params.get('show') === 'mine' ? 'mine' : 'popular', limit: STEP, all: false, busy: false, failed: false };
  let user = null, run = 0;

  const monthOf = (m, by) => { const [y, n] = m.split('-').map(Number); return ymd(new Date(y, n - 1 + by, 1)).slice(0, 7); };
  const daysOf = m => { const [y, n] = m.split('-').map(Number); return Array.from({ length: new Date(y, n, 0).getDate() }, (_, i) => `${m}-${pad(i + 1)}`); };
  const rangeOf = m => { const d = daysOf(m); return [d[0], d[d.length - 1]]; };

  /* ── What to ask TMDB for: the Filter's types and genres (nothing picked: everything) ── */
  function querySet() {
    const f = SF.filterState('rc', 'all');
    const types = SF.picks(f.choice?.cat), kinds = types.length ? types : ['movies+', 'tv+'];
    const no = f.choice?.daily ? [] : DAILY.split(',');
    const out = [];
    for (const k of kinds) {
      const movie = k.startsWith('movies') || k.endsWith('_movie'), anim = /^(anime|cartoons)/.test(k), p = new URLSearchParams();
      const without = [...(movie ? [] : no), ...(k === 'movies' || k === 'tv' ? ['16'] : [])];
      if (anim) p.set('with_genres', '16');
      if (k.startsWith('anime')) p.set('with_original_language', 'ja');
      if (without.length) p.set('without_genres', without.join(','));
      // genres: TMDB's own by id, the site's extras by keyword (animation already uses the genre slot: those narrow on the page)
      const ids = [...new Set((f.genres || []).map(g => MSS_GENRES[g]?.[movie ? 0 : 1]).filter(Boolean))], words = (f.genres || []).filter(g => MSS_GENRE_KEYWORDS[g]);
      const asks = [];
      if (!f.genres?.length || anim) asks.push({ p });
      else {
        if (ids.length) { const q = new URLSearchParams(p); q.set('with_genres', ids.join('|')); asks.push({ p: q }); }
        words.forEach(g => { const q = new URLSearchParams(p); q.set('with_keywords', MSS_GENRE_KEYWORDS[g]); asks.push({ p: q, tag: g }); });
      }
      if (anim) words.forEach(g => { const q = new URLSearchParams(p); q.set('with_keywords', MSS_GENRE_KEYWORDS[g]); asks.push({ p: q, tag: g }); });
      asks.forEach(a => out.push({ movie, q: a.p.toString(), tag: a.tag || '' }));
    }
    return out;
  }
  /* ── The list: this month's items, yours merged in, through the shared Sort & Filter ── */
  let items = [];
  async function build() {
    const mine = user && mineDone.has(st.month) ? await loadMine(st.month) : [];
    items = MSSReleaseData.merge(st.show === 'popular' ? bagOf(st.month, querySet()).items : [], mine);
  }
  const mineDone = new Set();
  const scoreOf = it => it.score != null && it.votes >= 5 ? Number(it.score) : null;
  SF.register('rc', {
    base: () => items,
    // a new type or genre needs other titles from TMDB: the panel closes at once and they fill in
    render: () => { if (st.show === 'popular' && asked !== askKey()) { st.busy = true; load(); } paint(); },
    defaultSort: 'popular',
    presets: { popular: { header: 'Popularity', opts: [['popular', 'Yours first, then most popular'], ['popularOnly', 'Most popular']] } },
    compare: { popular: (a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || b.pop - a.pop, popularOnly: (a, b) => b.pop - a.pop },
    sorts: () => ['popular', 'ratings', 'alpha'],
    filters: () => ['genre', 'score'],
    choiceFilters: () => [
      SF.typeChoice({ cat: it => _discCatOf(it), movie: it => it.media_type === 'movie' }),
      { key: 'daily', label: 'Talk shows, news, reality and soaps', single: true, options: [['', 'Hide them'], ['1', 'Show them']], test: () => true },
    ],
    scoreOf, scoreLabel: 'TMDB Score',
    beforeFilter: () => { st.limit = STEP; st.all = false; },
  });
  const filtering = () => SF.filterCount('rc', 'all') > 0;
  function byDay() {
    const open = filtering() || st.show === 'mine', map = {};
    SF.list('rc', 'all').forEach(it => { const d = map[it.day] ||= { shown: [], rest: 0 }; if (it.big || open || (st.all && it.day === st.day)) d.shown.push(it); else d.rest++; });
    return map;
  }

  /* ── Loading: placeholders until it's complete, then everything at once and in order (owner, 18 Dec 2026): the picked day's
     list when that day and the month's movies are in, the month when all its days are. A slow connection sees what's there
     after 10 s. ── */
  const shown = { day: new Set(), month: new Set() };   // the questions (askKey) whose list / month is ready to show
  let asked = '';
  const askKey = () => st.month + JSON.stringify(querySet());
  async function load() {
    const asks = querySet(), me = ++run, month = st.month, live = () => me === run && month === st.month;
    st.busy = true; st.failed = false; asked = askKey();
    const soon = throttle(async () => { if (live()) { await build(); SF.refresh('rc', 'all'); } });
    const key = asked, jobs = [], first = [];
    const reveal = (...w) => { w.forEach(k => shown[k].add(key)); if (live()) soon(); };
    const slow = setTimeout(() => reveal('day', 'month'), 10000);
    if (user) jobs.push(loadMine(month).then(() => { mineDone.add(month); soon(); }));
    if (user) first.push(jobs[0]);
    if (st.show === 'popular') {
      const bag = bagOf(month, asks);
      if (asks.some(a => a.movie)) { const m = loadMovies(bag).then(soon); jobs.push(m); first.push(m); }
      if (asks.some(a => !a.movie)) {
        first.push(loadDay(bag, st.day.startsWith(month) ? st.day : month + '-01'));   // the picked day goes to the front of the queue
        daysOf(month).forEach(d => jobs.push(loadDay(bag, d).then(soon)));
      }
    }
    Promise.allSettled(first).then(() => reveal('day'));
    const res = await Promise.allSettled(jobs);
    clearTimeout(slow); shown.day.add(key); shown.month.add(key);
    if (!live()) return;
    st.busy = false; st.failed = res.some(r => r.status === 'rejected');
    await build();
    SF.refresh('rc', 'all');
  }
  // at most one redraw every 250 ms while the month fills in
  function throttle(fn) { let t = 0; return () => { if (!t) t = setTimeout(() => { t = 0; fn(); }, 250); }; }

  /* ── Drawing ── */
  const weekStart = (() => { try { const l = new Intl.Locale(navigator.language || 'en'), w = l.getWeekInfo?.() || l.weekInfo; return (w?.firstDay || 1) % 7; } catch { return 1; } })();
  function paintBar() {
    $('rcShow').innerHTML = [['popular', 'Popular'], ['mine', 'My titles']].map(([k, l]) =>
      `<button type="button" class="pn-toggle-btn${st.show === k ? ' active' : ''}" aria-pressed="${st.show === k}" data-show="${k}">${l}</button>`).join('');
    $('rcSf').innerHTML = SF.bar('rc', 'all');
    const now = TODAY.slice(0, 7), min = monthOf(now, -BACK), max = monthOf(now, AHEAD);
    $('rcMonth').textContent = fmt(st.month + '-01', { month: 'long', year: 'numeric' });
    $('rcNav').innerHTML = `<button type="button" class="rlc-btn" data-go="today"${st.day === TODAY ? ' disabled' : ''}>Today</button>
      <button type="button" class="rlc-btn is-ic" data-go="-1" aria-label="Previous month"${st.month <= min ? ' disabled' : ''}>${icon('chevleft', 18)}</button>
      <button type="button" class="rlc-btn is-ic" data-go="1" aria-label="Next month"${st.month >= max ? ' disabled' : ''}>${icon('chevright', 18)}</button>`;
  }
  let grid = { month: '', cells: [] };
  function paintGrid(map) {
    const days = daysOf(st.month), lead = (at(days[0]).getDay() - weekStart + 7) % 7, held = document.activeElement?.dataset?.day;
    $('rcWeek').innerHTML = Array.from({ length: 7 }, (_, i) => { const w = new Date(2024, 0, 7 + (weekStart + i) % 7, 12), f = weekday => escHTML(w.toLocaleDateString(MSSI18n.locale, { weekday }));
      return `<div class="dy-m-wd"><span class="dy-wd-s">${f('short')}</span><span class="dy-wd-n">${f('narrow')}</span></div>`; }).join('');
    const wait = st.busy && !shown.month.has(askKey());
    const cells = days.map((d, i) => {
      const l = (!wait && map[d]?.shown) || [], yours = l.filter(x => x.mine).length, on = d === st.day;   // (the picked day is always in this month, so one day is always in the Tab order)
      const label = `${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}${d === TODAY ? ', today' : ''}, ${wait ? 'loading' : l.length ? `${l.length} ${l.length === 1 ? 'release' : 'releases'}` : 'no releases'}${yours ? `, ${yours} of yours` : ''}`;
      return `<div class="dy-m-cell"${i ? '' : ` style="grid-column-start:${lead + 1}"`}><button type="button" class="dy-m-day${wait ? ' is-wait' : ''}${l.length ? ' has' : ''}${d === TODAY ? ' is-today' : ''}${on ? ' is-picked' : ''}" data-day="${d}" tabindex="${on ? 0 : -1}" aria-pressed="${on}" aria-label="${escHTML(label)}"${d === TODAY ? ' aria-current="date"' : ''}>
          ${MSSReleaseData.art(l)}<span class="dy-m-num">${Number(d.slice(8))}</span>${yours ? `<span class="rlc-mine">${icon('bookmark', 12)}</span>` : ''}</button></div>`;
    });
    // the same month: only the days that changed are redrawn, so posters don't blink while the rest loads
    if (grid.month === st.month) cells.forEach((h, i) => { if (h !== grid.cells[i]) $('rcGrid').children[i].outerHTML = h; });
    else $('rcGrid').innerHTML = cells.join('');
    grid = { month: st.month, cells };
    if (held) $('rcGrid').querySelector(`[data-day="${held}"]`)?.focus({ preventScroll: true });
    const name = (() => { try { return new Intl.DisplayNames([MSSI18n.locale], { type: 'region' }).of(REGION); } catch { return REGION; } })();
    $('rcNote').textContent = `Movie dates are for ${name}${REGION === 'US' ? '' : ', or the US when it has no date there'}. Episodes are on the day they first air.`;
  }
  const rowKey = it => `rk-${it.media_type}-${it.id}`;
  const rowHTML = it => MSSResults.row({ ...it, score: scoreOf(it) }, { compact: true, tags: it.tags || [], cls: rowKey(it) });
  let drawn = '';
  function paintDay(map) {
    const l = map[st.day]?.shown || [], rest = map[st.day]?.rest || 0, rows = l.slice(0, st.limit), yours = l.filter(x => x.mine).length;
    const d = st.show === 'popular' ? bagOf(st.month, querySet()).days[st.day] : null, pages = !!d && d.page < d.last;
    const waiting = st.busy && !shown.day.has(askKey());
    $('rcDayT').textContent = fmt(st.day, { weekday: 'long', day: 'numeric', month: 'long' });
    $('rcDayS').textContent = waiting ? 'Loading…' : [st.day === TODAY ? 'Today' : '', l.length ? `${l.length} ${l.length === 1 ? 'release' : 'releases'}` : 'No releases', yours ? `${yours} of yours` : ''].filter(Boolean).join(' · ');
    let html;
    if (st.show === 'mine' && !user) html = mssEmpty({ art: 'watchlist', compact: true, title: 'Your own release dates', text: 'Sign in to see when the titles on your Watchlist, and the shows you follow, come out.',
      actions: [{ label: 'Get Started', href: 'login.html#signup', primary: true }, { label: 'Log In', href: 'login.html' }] });
    else if (waiting) html = `<div class="rlc-skel" aria-hidden="true">${'<i></i>'.repeat(6)}</div>`;
    else if (!l.length && st.failed) html = mssEmpty({ art: 'episodes', compact: true, title: 'Couldn’t load this month', text: 'Check your connection, then try again.', actions: [{ label: 'Try again', onclick: 'MSSReleases.retry()' }] });
    else if (!l.length) html = mssEmpty({ art: 'episodes', compact: true, title: 'Nothing on this day', text: filtering() ? 'Nothing matches your filter here. Try another day, or change the filter.' : st.show === 'mine' ? 'None of your titles come out on this day.' : 'No popular releases on this day.' });
    else html = `<div class="dx-list is-bare">${rows.map(rowHTML).join('')}</div>`;
    const more = (l.length > st.limit || rest || pages) && !waiting && (st.show === 'popular' || l.length > st.limit);
    html += more ? `<div class="rlc-more"><button type="button" class="dk-more" id="rcMore"${st.more ? ' disabled' : ''}>${st.more ? 'Loading…' : 'Show more'}</button></div>` : '';
    if (html !== drawn) { const y = $('rcList').scrollTop, held = document.activeElement?.id === 'rcMore'; $('rcList').innerHTML = drawn = html; $('rcList').scrollTop = y; if (held) $('rcMore')?.focus({ preventScroll: true }); }
    fillFacts(rows);
  }
  // the rows on show learn which episode they are / where the movie is out, one by one
  function fillFacts(rows) {
    const day = st.day;
    rows.filter(it => !it.facts && !it.asking).forEach(it => {
      it.asking = true;
      factsFor(it).catch(() => {}).finally(() => {
        it.asking = false;
        const el = it.facts && st.day === day && $('rcList').querySelector('.' + rowKey(it));
        if (el) { el.outerHTML = rowHTML(it); drawn = ''; }
      });
    });
  }
  function paint() { const map = byDay(); paintBar(); paintGrid(map); paintDay(map); }

  /* ── Moving about ── */
  function keep() {
    const u = new URL(location.href);
    u.searchParams.set('d', st.day);
    if (st.show === 'mine') u.searchParams.set('show', 'mine'); else u.searchParams.delete('show');
    history.replaceState(history.state, '', u.pathname + u.search);
  }
  async function go(day, show = st.show) {
    const moved = day.slice(0, 7) !== st.month || show !== st.show;
    Object.assign(st, { day, month: day.slice(0, 7), show, limit: STEP, all: false });
    $('rcList').scrollTop = 0;
    keep();
    if (!moved) { paint(); return; }
    st.busy = true;
    await build(); paint();
    load();
  }
  async function more() {
    const d = byDay()[st.day] || { shown: [], rest: 0 };
    if (d.shown.length > st.limit) { st.limit += STEP; paint(); return; }
    const bag = bagOf(st.month, querySet()), page = (bag.days[st.day]?.page || 0) + 1, key = st.day;
    st.all = true; st.limit += STEP;
    if (d.rest < STEP && bag.days[st.day] && page <= bag.days[st.day].last) {
      st.more = true; paint();
      try { await loadDay(bag, key, page); } catch { showToast('Couldn’t load more — try again.', 'err'); }
      st.more = false;
      await build();
    }
    paint();
  }
  const goMonth = by => { const m = monthOf(st.month, by); go(m === TODAY.slice(0, 7) ? TODAY : m + '-01'); };
  window.MSSReleases = { retry: () => load() };

  document.addEventListener('DOMContentLoaded', () => {
    $('rcShow').addEventListener('click', e => { const b = e.target.closest('[data-show]'); if (b && b.dataset.show !== st.show) { go(st.day, b.dataset.show); $('rcShow').querySelector('.active')?.focus(); } });
    $('rcNav').addEventListener('click', e => { const g = e.target.closest('[data-go]')?.dataset.go; if (!g) return; if (g === 'today') go(TODAY); else { goMonth(Number(g)); $('rcNav').querySelector(`[data-go="${g}"]`)?.focus(); } });
    $('rcGrid').addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (b) go(b.dataset.day); });
    // arrows move through the days (a week up / down), Page Up / Down through the months
    $('rcGrid').addEventListener('keydown', e => {
      const b = e.target.closest('[data-day]'); if (!b) return;
      const rtl = document.documentElement.dir === 'rtl' ? -1 : 1, by = { ArrowRight: rtl, ArrowLeft: -rtl, ArrowDown: 7, ArrowUp: -7 }[e.key];
      if (by) { const d = at(b.dataset.day); d.setDate(d.getDate() + by); const s = ymd(d); if (s.slice(0, 7) === st.month) { go(s); $('rcGrid').querySelector(`[data-day="${s}"]`)?.focus(); } }
      else if (e.key === 'PageUp' || e.key === 'PageDown') { const go_ = $('rcNav').querySelector(`[data-go="${e.key === 'PageUp' ? -1 : 1}"]`); if (!go_.disabled) { goMonth(e.key === 'PageUp' ? -1 : 1); $('rcGrid').querySelector('[tabindex="0"]')?.focus(); } }
      else return;
      e.preventDefault();
    });
    $('rcList').addEventListener('click', e => { if (e.target.closest('#rcMore')) more(); });
    $('rcKey').insertAdjacentHTML('afterbegin', icon('bookmark', 11));
    st.busy = true;
    paint();
    initPageGuest(async u => {
      user = u;
      await Promise.all([MSSResults.ready().then(ok => { if (ok) paint(); }), load()]);
    });
    // a title added, moved or removed from its panel: your titles again
    document.addEventListener('mss:library-changed', async () => { MSSReleaseData.dropMine(); mineDone.clear(); await MSSResults.refresh(); load(); });
  });
})();
