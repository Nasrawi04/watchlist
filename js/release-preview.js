/* ═══════════════════════════════════════════════════════════════
   release-preview.js — Discover's preview of the Release Calendar (MSSReleasePreview)
   The next seven days as posters (a busy day cut in four, yours first) under the picked day's top title (its logo), shown big
   over its backdrop. It opens on the day with the biggest release; picking a day changes the title above.
   "See all" opens that day in the calendar. Asked for only when it's about to be seen.
     MSSReleasePreview.init(section)   .signedIn(user) → your own titles join in
   Requires release-data.js, discover-results.js, info-popup.js.
═══════════════════════════════════════════════════════════════ */
const MSSReleasePreview = (() => {
  const R = MSSReleaseData, esc = s => escHTML(s == null ? '' : String(s));
  const days = Array.from({ length: 7 }, (_, i) => { const d = R.at(R.TODAY); d.setDate(d.getDate() + i); return R.ymd(d); });
  const [from, to] = [days[0], days[6]];
  let box = null, near = false, mine = [], by = {}, pick = '', chosen = false, loaded = false;
  const bag = () => R.bagOf(from, to, [{ movie: true, q: '', tag: '' }, { movie: false, q: 'without_genres=' + encodeURIComponent(R.DAILY), tag: '' }]);

  const away = d => { const n = days.indexOf(d); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`; };
  const frame = () => `<div class="df-bg" aria-hidden="true"><img alt=""><img alt=""></div><span class="rp-shade" aria-hidden="true"></span>
    <div class="rp-top"><div><div class="df-eyebrow">Next seven days</div><h2 class="rp-h" id="dzReleasesT">Release Calendar</h2></div>
      <a class="df-btn" href="releases.html">${icon('calendar', 15)}Full calendar</a></div>
    <div class="rp-body"><div class="rp-in" aria-live="polite"><div class="rp-skel" aria-hidden="true"><i></i><i></i><i></i></div><span class="sr-only">Loading…</span></div><ul class="rp-days"></ul></div>`;

  async function load() {
    const b = bag(), jobs = [R.loadMovies(b), ...days.map(d => R.loadDay(b, d))], all = Promise.allSettled(jobs);
    // a slow answer doesn't hold up the rest: after 3 s what's there is shown, and the others join in
    await Promise.race([all, new Promise(r => setTimeout(r, 3000))]);
    if (b.items.size) { loaded = true; await build(); }
    const res = await all;
    if (res.every(r => r.status === 'rejected')) { box.querySelector('.rp-in').innerHTML = '<p class="df-ov">Couldn’t load this week’s releases. The full calendar has them too.</p>'; return; }
    loaded = true;
    await build();
    days.forEach(d => by[d]?.[0] && warmLogo(by[d][0]));   // the other days' logos, ready for when they're picked
  }
  async function build() {
    const items = (await MSSAge.filter(R.merge(bag().items, mine), it => [it.media_type, it.id])).filter(it => it.big);
    by = {};
    items.forEach(it => (by[it.day] ||= []).push(it));
    days.forEach(d => { if (by[d]) by[d] = R.best(by[d]); });
    // the day to open on: the biggest of the days' top titles, a movie or a new show before a weekly episode
    if (!chosen) pick = days.map(d => by[d]?.[0]).filter(Boolean).sort((a, b) => (b.once ? 1 : 0) - (a.once ? 1 : 0) || b.pop - a.pop)[0]?.day || days[0];
    paintDays(); paintPick();
  }
  function paintDays() {
    const ul = box.querySelector('.rp-days'), held = document.activeElement?.closest?.('.rp-day')?.dataset.day;
    ul.innerHTML = days.map(d => {
      const l = by[d] || [], yours = l.filter(x => x.mine).length;
      const label = `${R.fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${!loaded ? 'loading' : l.length ? `${l.length} ${l.length === 1 ? 'release' : 'releases'}` : 'no releases'}${yours ? `, ${yours} of yours` : ''}`;
      return `<li><button type="button" class="rp-day" data-day="${d}" aria-pressed="${d === pick}" aria-label="${esc(label)}">
        <span class="rp-d"><b>${Number(d.slice(8))}</b><span>${d === R.TODAY ? 'Today' : esc(R.fmt(d, { weekday: 'short' }))}</span></span>
        <span class="rp-art">${R.art(l)}${!l.length && loaded ? '<span class="rp-none">Nothing big</span>' : ''}${yours ? `<span class="rlc-mine">${icon('bookmark', 12)}</span>` : ''}</span></button></li>`;
    }).join('');
    if (held) ul.querySelector(`[data-day="${held}"]`)?.focus({ preventScroll: true });
    // phones: the picked day is in view in its row (the page itself never moves)
    const on = ul.querySelector(`[data-day="${pick}"]`)?.parentElement;
    if (on && ul.scrollWidth > ul.clientWidth && !held) ul.scrollLeft += on.getBoundingClientRect().left - ul.getBoundingClientRect().left - 16;
  }
  const logoOf = it => (window._navUser && MSSResults.stateOf(it)?.e) || { tmdb_id: it.id, tmdb_type: it.media_type };   // in your library: the logo you picked
  const warmLogo = it => mssTitleLogo(logoOf(it)).then(l => l && new Promise(r => { const im = new Image(); im.onload = im.onerror = r; im.src = l.src; })).catch(() => {});
  async function paintPick() {
    const d = pick, l = by[d] || [], it = l[0], inner = box.querySelector('.rp-in');
    if (!it) { inner.innerHTML = '<h3 class="rp-title">Nothing big on this day</h3>'; return; }
    const draw = () => {
      const cat = _discCatOf(it), type = cat === 'anime' ? 'Anime' : cat === 'cartoons' ? 'Cartoon' : it.media_type === 'movie' ? 'Movie' : 'TV Show', key = `${it.media_type}:${it.id}`;
      window._discItemMap[key] = it;
      const s = window._navUser ? MSSResults.stateOf(it) : null;
      const chips = [`${away(d)} · ${R.fmt(d, { day: 'numeric', month: 'short' })}`, type, ...(it.tags || []), s?.label].filter(Boolean);
      inner.innerHTML = `<h3 class="rp-title" translate="no">${esc(it.title)}</h3>
        <div class="df-chips">${chips.map(c => `<span class="df-chip">${esc(c)}</span>`).join('')}${it.sub ? `<span class="df-chip" translate="no">${esc(it.sub)}</span>` : ''}</div>
        ${it.overview ? `<p class="df-ov" translate="no">${esc(it.overview)}</p>` : ''}
        <div class="df-acts"><a class="df-btn is-main" href="releases.html?d=${d}">${l.length > 1 ? `See all ${l.length} releases` : 'See this day'}</a>
          <button type="button" class="df-btn" onclick="MSSInfo.fromDiscover(window._discItemMap['${key}'])">Open title</button></div>`;
      mssPaintLogo(inner.querySelector('.rp-title'), logoOf(it));
    };
    // the title wears its own logo (owner, 18 Dec 2026), fetched first so its name in letters doesn't flash by; none, or slow → the name
    await Promise.race([warmLogo(it), new Promise(r => setTimeout(r, 1500))]);
    if (pick !== d || by[d]?.[0] !== it) return;
    draw();
    if (!it.facts) R.factsFor(it).then(() => { if (pick === d && by[d]?.[0] === it && !inner.contains(document.activeElement)) draw(); }).catch(() => {});
    const path = it.backdrop_path || await MSSBackdrop.path(`${it.media_type}:${it.id}`).catch(() => null);
    const layers = [...box.querySelectorAll('.df-bg img')], front = layers.find(x => x.classList.contains('in'));
    if (pick !== d) return;
    if (!path) { front?.classList.remove('in'); return; }
    const u = MSSBackdrop.src(path, MSSBackdrop.size(box)), im = new Image();
    im.onload = () => { if (pick !== d || front?.src === u) return; const back = layers.find(x => x !== front) || layers[0]; back.src = u; back.classList.add('in'); front?.classList.remove('in'); };
    im.src = u;
  }

  async function addMine() {
    if (!member) return;
    mine = await R.loadMine(member, from, to).catch(() => []);
    if (loaded) build();
  }
  let member = null;
  function init(el) {
    box = el; box.innerHTML = frame(); pick = days[0];
    paintDays();
    box.querySelector('.rp-days').addEventListener('click', e => {
      const b = e.target.closest('[data-day]'); if (!b || !loaded) return;
      pick = b.dataset.day; chosen = true;
      box.querySelectorAll('.rp-day').forEach(x => x.setAttribute('aria-pressed', x === b));
      paintPick();
    });
    const go = () => { near = true; load(); if (member) addMine(); };
    if (!('IntersectionObserver' in window)) return go();
    const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '500px' });
    io.observe(box);
  }
  document.addEventListener('mss:library-changed', () => { if (near && member) { R.dropMine(); addMine(); } });
  return { init, signedIn: user => { member = user || null; if (near) addMine(); } };
})();
