/* ═══════════════════════════════════════════════════════════════
   list-popup.js — the list card (Lists redesign) and Add to List

   One card for every list grid — the Lists page (Mine, Friends, Community), the Lists tab on
   profile.html / profile-view.html, a title page's lists and the Add to List picker:

     MSSList.cardHTML(list, { resolve, open, menu, own, ownerHTML, collabLine, reacts, extra })
       → the lc-card ("Billboard", owner, 24 Dec 2026): one big picture — the list's backdrop, the one its
         owner picked on the list's page, else its first title's — with Ranked / Collection, how it's
         ordered ("By your score", "Your order") and the list's name on it; under it the description beside
         the first four posters and "+N"; then (ranked) "#1 title ★ score", the average ★ when there are ratings, and the count.
       open: JS for a click (the list page) · menu: JS for its ⋯ (MSSListActions) ·
       own: the viewer's list (wording) · reacts: the Community like / dislike buttons
     MSSList.reactsHTML(list, { like, dislike, mine }, fn) → the reacts row: Like · Dislike · Save (someone else's list)
     MSSList.addTo(entry) → "Add to List": your lists (and lists shared with you) as cards in a
       side panel — tap one to add the title (again to take it out); a list kept in order re-sorts.
     MSSList.rankBadge(ranked) (Ranked / Collection) · officialBadge · ownerHTML · avatarHTML ·
       collabLineHTML(list, collaborators) · average(list, resolve)
     MSSList.reorder · sortBy · orderValue · orderHint · ORDER_GROUPS · orderLabel · byLabel (MSSOrder, config.js)

   Lists can hold titles added straight from Discover ("tmdb:movie:123").
   MSSList.tmdb(id) resolves those from a device cache (14 days, shared by
   every page), and MSSList.hydrate(lists) fetches any that are missing —
   resolves true when something new arrived (re-render then).
   Each lookup keeps TMDB's score too: MSSList.tmdbScore(e) — for a Discover pick,
   or (after MSSList.loadScores(entries)) a library title nobody has rated.
═══════════════════════════════════════════════════════════════ */

const MSSList = (() => {
  const esc = s => escHTML(s == null ? '' : String(s));
  const STORE = 'mss_tmdb_items_v1';
  const cache = {};
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
    const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
    Object.entries(saved).forEach(([k, v]) => { if (v && v._t > cutoff) cache[k] = v; });
  } catch {}
  const saveCache = () => { try { localStorage.setItem(STORE, JSON.stringify(cache)); } catch {} };
  const isTmdbId = id => typeof id === 'string' && id.startsWith('tmdb:');
  const tmdb = id => cache[id] || null;

  const pending = new Set();
  const stale = id => !cache[id] || !('tmdb_score' in cache[id]);   // looked up before scores were kept: once more
  async function fetchOne(pid) {
    const [, type, key] = pid.split(':'), tid = mssShowId(key), sn = mssSeasonOfId(key);   // "tmdb:tv:46648~s1": one season of an anthology
    try {
      const res = await tmdbFetch(`${TMDB_BASE}/${type}/${tid}?language=en-US`);
      if (!res.ok) return;
      const d = await res.json();
      MSSBackdrop.learn(`${type}:${tid}`, d.backdrop_path);     // the same answer has its backdrop: no second request for the card's picture
      if (sn) mssKeepSeasonPosters(Number(tid), d);
      const S = sn ? (d.seasons || []).find(x => x.season_number === sn) : null;
      cache[pid] = {
        id: pid, title: (type === 'movie' ? d.title : d.name) || '',
        poster_url: d.poster_path ? TMDB_FULL + d.poster_path : null,
        tmdb_id: Number(tid), tmdb_type: type,
        year: ((type === 'movie' ? d.release_date : d.first_air_date) || '').split('-')[0],
        released: (type === 'movie' ? d.release_date : d.first_air_date) || '',
        genres: tmdbGenreNames(d.genres),
        tmdb_score: d.vote_count && d.vote_average ? Number(mssR1(d.vote_average)) : null,
        cat: type === 'movie' ? 'movies' : 'tv', _t: Date.now(),
      };
      if (sn) Object.assign(cache[pid], { _season: sn, title: `${d.name || ''} S${sn}`, tmdb_score: S?.vote_average ? Number(mssR1(S.vote_average)) : cache[pid].tmdb_score,
        ...(S?.poster_path ? { poster_url: TMDB_FULL + S.poster_path } : {}), ...(S?.air_date ? { released: S.air_date, year: S.air_date.slice(0, 4) } : {}) });
    } catch (e) { console.error('List item lookup failed:', pid, e); }
    finally { pending.delete(pid); }
  }
  async function fetchAll(need) {
    if (!need.size) return false;
    need.forEach(id => pending.add(id));
    await Promise.all([...need].map(fetchOne));
    saveCache();
    return true;
  }
  // perList: only look up the first N titles of each list (cards show 5, popups 8)
  async function hydrate(lists, perList) {
    const need = new Set();
    // every list's first title, then every second one…: what the cards show comes before the rest of a long list
    const all = (lists || []).map(l => perList ? (l.items || []).slice(0, perList) : (l.items || []));
    for (let i = 0, n = Math.max(0, ...all.map(x => x.length)); i < n; i++) all.forEach(x => { const id = x[i]; if (isTmdbId(id) && stale(id) && !pending.has(id)) need.add(id); });
    return fetchAll(need);
  }
  // TMDB's score for a list item: a Discover pick's own, or a library title's (by its TMDB id) once loadScores has it
  const keyOf = e => !e ? null : isTmdbId(e.id) ? e.id
    : e.tmdb_id ? `tmdb:${e.tmdb_type || (mssIsMovieEntry(e) ? 'movie' : 'tv')}:${Number(e.tmdb_id)}` : null;
  const tmdbScore = e => { const k = keyOf(e); return (k && cache[k]?.tmdb_score) ?? null; };
  function loadScores(entries) {
    const need = new Set();
    (entries || []).forEach(e => { const k = keyOf(e); if (k && stale(k) && !pending.has(k)) need.add(k); });
    return fetchAll(need);
  }

  /* ── Pieces ── */
  // Ranked (green) or Collection (the other kind — was "Unranked"); a list that's neither shows none
  function rankBadge(ranked) {
    if (ranked === true)  return `<span class="list-rank-badge is-ranked">Ranked</span>`;
    if (ranked === false) return `<span class="list-rank-badge is-collection">Collection</span>`;
    return '';
  }
  // Lists by the official account (065) — green like Ranked (yellow is for 9.80+ only)
  const officialBadge = list => list?.official ? `<span class="list-rank-badge is-official">${icon('crown', 11)} Official</span>` : '';
  function ownerHTML(p) {
    const u = safeURL(p?.avatar_url);
    return `<div class="social-list-owner"><div class="social-list-avatar">${u ? `<img src="${u}" loading="lazy" alt="">` : esc((p?.username || '?')[0].toUpperCase())}</div><div class="social-list-username">@${esc(p?.username || 'user')}</div></div>`;
  }

  function avatarHTML(p, cls = 'cl-av') {
    const u = p && safeURL(p.avatar_url);
    return `<span class="${cls}">${u ? `<img src="${u}" alt="">` : esc(((p && p.username) || '?')[0].toUpperCase())}</span>`;
  }
  // "Shared by @x" for a list shared with you; "With @maya, @omar · 1 invite
  // pending" for a list with collaborators (people: [{ status, profile }])
  function collabLineHTML(list, people) {
    if (list._collab) return `<div class="cl-line">${avatarHTML(list._owner)}<span>Shared by <b>@${esc(list._owner?.username || 'user')}</b></span></div>`;
    const joined = (people || []).filter(p => p.status === 'accepted');
    const pending = (people || []).filter(p => p.status === 'pending').length;
    if (!joined.length && !pending) return '';
    const names = joined.slice(0, 3).map(p => '@' + esc(p.profile?.username || 'user')).join(', ');
    return `<div class="cl-line"><span class="cl-stack">${joined.slice(0, 3).map(p => avatarHTML(p.profile)).join('')}</span>
    <span>${joined.length ? `With <b>${names}</b>${joined.length > 3 ? ` +${joined.length - 3}` : ''}` : ''}${joined.length && pending ? ' · ' : ''}${pending ? `${pending} invite${pending === 1 ? '' : 's'} pending` : ''}</span></div>`;
  }

  // The average of the list's scores — only when every title it holds from a library is known
  // here (a Discover pick has no score) and at least one has a score; null otherwise
  function average(list, resolve) {
    let sum = 0, n = 0;
    for (const id of list.items || []) {
      if (isTmdbId(id)) continue;
      const e = resolve(id);
      if (!e) return null;
      const v = liveScore(e);
      if (v != null) { sum += Number(v); n++; }
    }
    return n ? sum / n : null;
  }
  /* The big picture: the list's backdrop, exactly as its own page heads it (list-view.html _lvPaintBackdrop) — the owner's
     pick (backdrop_item: MSSBackdrop.listPick) with its computer framing, else the first title's backdrop; none → its poster,
     blurred. Found when the card comes near the screen, then kept, so a redraw shows it at once. Community's and a title page's
     lists arrive without backdrop_item (their SQL functions don't return it): it's asked for, many lists in one request. */
  const bdLists = new Map(), bdDone = new Map(), bdItems = {};     // list id → { list, resolve } · what it shows → { u, style, poster }
  let bdAsk = null;
  function loadPick(list) {
    if ('backdrop_item' in list) return Promise.resolve();
    bdAsk ||= (() => {
      const ask = { lists: new Set() };
      ask.done = new Promise(r => setTimeout(r, 30)).then(async () => {
        bdAsk = null;
        const all = [...ask.lists], { data } = await sb.from('favorite_lists').select('id, backdrop_item').in('id', [...new Set(all.map(l => l.id))]);
        const by = Object.fromEntries((data || []).map(r => [r.id, r.backdrop_item]));
        all.forEach(l => { l.backdrop_item = by[l.id] ?? null; });
      }).catch(() => {});
      return ask;
    })();
    bdAsk.lists.add(list);
    return bdAsk.done;
  }
  // → { id, path, pos, e }: which title's picture, the exact one picked, its framing, and the title when it's known here
  function bdOf(list, resolve) {
    const pick = MSSBackdrop.listPick(list.backdrop_item), items = list.items || [], on = pick.id && items.includes(pick.id),
      id = on ? pick.id : items.find(x => isTmdbId(x) || resolve(x)) || items[0];      // (its first title you can see, as on its page)
    return { id, path: on ? pick.path : null, pos: on ? pick.pos : null, e: resolve(id) || bdItems[id] || null };
  }
  const bdKey = (list, b) => [list.id, b.id, b.path, JSON.stringify(b.pos), b.e ? MSSBackdrop.key(b.e) + (b.e.poster_url || '') : ''].join('|');
  async function paintBd(img) {
    const at = bdLists.get(img.dataset.lcbd); if (!at) return;
    const { list, resolve } = at;
    await loadPick(list);
    let b = bdOf(list, resolve);
    if (!b.e && !b.path && b.id && !isTmdbId(b.id)) {      // picked further down the list than this page has loaded
      ((await mssEntriesById([b.id]).catch(() => ({}))).data || []).forEach(e => { bdItems[b.id] = e; });
      b = bdOf(list, resolve);
    }
    let u = b.path ? MSSBackdrop.src(b.path, MSSBackdrop.size(img)) : null, poster = false;
    if (!u && isTmdbId(b.id)) { const [, type, key] = b.id.split(':'); u = await MSSBackdrop.url({ tmdb_id: Number(mssShowId(key)), tmdb_type: type }, img); }
    else if (!u && b.e) { const k = MSSBackdrop.key(b.e); if (k.startsWith('d:')) MSSBackdrop.tmdb(k.slice(2), true); u = await MSSBackdrop.url(b.e, img); }
    if (!u && b.e) { u = safeURL(b.e.poster_url); poster = !!u; }
    if (!u) return;
    const real = b.e && !isTmdbId(b.id), style = poster ? '' : b.pos ? MSSBackdrop.style(b.pos, true, 'desk') : real && !b.path ? MSSBackdrop.style(b.e, true, 'desk') : '';
    bdDone.set(bdKey(list, b), { u, style, poster });
    img.setAttribute('style', style); img.classList.toggle('is-poster', poster);
    img.onload = () => img.classList.add('in');
    img.src = u;
  }
  const bdIO = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { bdIO.unobserve(e.target); paintBd(e.target).catch(() => {}); } }), { rootMargin: '400px 0px' }) : null;
  new MutationObserver(() => document.querySelectorAll('img[data-lcbd]:not([data-seen])').forEach(img => { img.dataset.seen = '1'; bdIO ? bdIO.observe(img) : paintBd(img).catch(() => {}); }))
    .observe(document.documentElement, { childList: true, subtree: true });
  function coverHTML(list, resolve, over) {
    const items = list.items || [];
    if (!items.length) return `<div class="lc-cover is-empty"><span class="lc-none">${icon('layers', 22)}No titles yet</span><div class="lc-over">${over}</div></div>`;
    const b = bdOf(list, resolve), done = list.id && 'backdrop_item' in list ? bdDone.get(bdKey(list, b)) : null;
    if (list.id) bdLists.set(String(list.id), { list, resolve });
    const [, type, key] = isTmdbId(b.id) ? b.id.split(':') : [], age = MSSAge.attr(type || b.e?.tmdb_type || b.e?.media_type, key ? Number(mssShowId(key)) : b.e?.tmdb_id, 'soft');
    const img = done ? `<img class="lc-bd in${done.poster ? ' is-poster' : ''}" src="${esc(done.u)}" style="${esc(done.style)}" alt="">` : list.id ? `<img class="lc-bd" data-lcbd="${esc(list.id)}" alt="">` : '';
    return `<div class="lc-cover"${age}>${img}<div class="lc-over">${over}</div></div>`;
  }
  // The first four posters, whole, and how many more there are
  function stripHTML(items, resolve) {
    if (!items.length) return '';
    return `<div class="lc-strip" aria-hidden="true">${items.slice(0, 4).map(id => {
      const e = resolve(id);
      return e ? `<span class="lc-mini"${MSSAge.attr(e.tmdb_type || e.media_type, e.tmdb_id, 'soft')}>${posterHTML(e, 'sm', '52px')}</span>` : '<span class="lc-mini"></span>';
    }).join('')}${items.length > 4 ? `<span class="lc-mini lc-plus">+${items.length - 4}</span>` : ''}</div>`;
  }
  // The card's body (the Add to List picker wraps it in its own button)
  function cardInnerHTML(list, o = {}) {
    const items = list.items || [], n = items.length, resolve = o.resolve || (() => null);
    const top = list.ranked === true ? resolve(items[0]) : null, topScore = top ? liveScore(top) : null;
    const avg = average(list, resolve);
    const orderChip = list.official ? '' : `<span class="lc-chip">${esc(MSSOrder.byLabel(list.sort_mode, o.own, list.user_id))}</span>`;
    const over = `<div class="lc-chips">${officialBadge(list) || rankBadge(list.ranked)}${orderChip}${mssVisBadge(list.visibility)}${o.extra || ''}</div>
      <h3 class="lc-title" translate="no">${esc(list.title)}</h3>`;
    return `${coverHTML(list, resolve, over)}
    <div class="lc-body">
      ${o.ownerHTML || ''}
      <div class="lc-mid">${list.description ? `<p class="lc-desc" translate="no">${esc(list.description)}</p>` : ''}${stripHTML(items, resolve)}</div>
      ${o.collabLine || ''}
      <div class="lc-foot">
        ${top ? `<span class="lc-top"><b>#1</b> <span translate="no">${esc(top.title)}</span></span>${topScore != null ? mssScoreHTML(topScore, { cls: 'lc-score' }) : ''}` : '<span class="lc-top"></span>'}
        ${avg != null ? `<span class="lc-avg${top ? ' is-side' : ''}">Avg ${mssScoreHTML(avg, { cls: 'lc-score' })}</span>` : ''}
        <span class="lc-n">${n} ${n === 1 ? 'title' : 'titles'}</span>
      </div>
      ${o.reacts ? `<div class="lc-reacts">${o.reacts}</div>` : ''}
    </div>`;
  }
  const cardHTML = (list, o = {}) => `<article class="lc-card" data-list-id="${esc(list.id)}" role="link" tabindex="0" aria-label="${esc(list.title)}"
      onclick="if(!event.target.closest('button,a'))${o.open}" onkeydown="if((event.key==='Enter')&&event.target===this){event.preventDefault();${o.open}}"${o.dbl ? ' data-dbl-like' : ''}>
      ${cardInnerHTML(list, o)}
      ${o.menu ? `<button type="button" class="lc-more" onclick="event.stopPropagation();${o.menu}" aria-label="Actions for ${esc(list.title)}" aria-haspopup="menu">${icon('moreV', 16)}</button>` : ''}
    </article>`;
  // The row under a card: Like · Dislike · Save (someone else's list). st: { like, dislike, mine } · fn: a global function's name, fn(listId, isLike)
  function reactsHTML(list, st, fn) {
    const id = attrJSON(list.id), s = st || {}, btn = like => { const k = like ? 'like' : 'dislike', on = s.mine === k, n = Number(s[k]) || 0;
      return `<button type="button" class="social-list-react-btn ${on ? 'active-' + k : ''}"${like ? ' data-like' : ''} aria-label="${like ? 'Like' : 'Dislike'}: ${n}" aria-pressed="${on}" onclick="event.stopPropagation();${fn}(${id}, ${like})">
        ${icon((like ? 'thumbsUp' : 'thumbsDown') + (on ? 'Filled' : ''), 14)} <span>${n}</span></button>`; };
    return btn(true) + btn(false) + MSSSaves.btnHTML('list', list.id, list.user_id, { cls: 'social-list-react-btn', label: true });
  }
  // The list page's address
  const url = list => `list-view.html?list=${encodeURIComponent(list.id)}`;

  // A list's saved order (sort_mode): MSSOrder in config.js — also used by db.js to keep lists in order
  const { ORDER_GROUPS, orderLabel, byLabel, orderValue, sortBy, reorder, orderHint } = MSSOrder;

  /* ── "Add to List" picker ── */
  let add = null;     // { entry, lists, map }
  const tmdbKey = e => e._season ? `tmdb:tv:${e.tmdb_id}~s${e._season}` : e.tmdb_id && e.tmdb_type ? `tmdb:${e.tmdb_type}:${e.tmdb_id}` : null;
  const holds = (l, e) => (l.items || []).some(id => id === e.id || (tmdbKey(e) && id === tmdbKey(e)));
  const addResolve = id => isTmdbId(id) ? tmdb(id) : add?.map[id] || null;
  // a side panel S (sheet on phones) with the title's backdrop: your lists to tick, New list, Done
  let addPanel = null;
  function addClose() { addPanel?.close(); }
  async function addTo(entry) {
    const me = window._navUser?.id;
    if (!entry || !me) return;
    await mssLoadScript('js/panel.js');
    const h = MSSPanel.open({ size: 'S', kind: 'title', tallHero: true, poster: mssSharpPoster(entry.poster_url) || null, title: 'Add to List', subtitle: entry.title,
      backdrop: entry.tmdb_id ? entry : null,
      body: '<div id="mssListAddBody"><div class="page-loading"><div class="spinner"></div></div></div>',
      footer: { secondary: [{ label: 'New list', lead: icon('plus', 16), onClick: () => { location.href = 'lists.html'; } }], primary: { label: 'Done', onClick: x => x.close() } },
      onClose: () => { if (addPanel === h) { addPanel = null; add = null; } } });
    addPanel = h;
    add = { entry, lists: null, map: { [entry.id]: entry } };
    const cur = add;
    try {
      const [own, shared, entries] = await Promise.all([
        sb.from('favorite_lists').select('*').eq('user_id', me).eq('cat', 'custom').order('sort_order', { ascending: true }),
        sb.from('list_collaborators').select('list_id, sort_order').eq('user_id', me).eq('status', 'accepted').then(r => r, () => ({ data: [] })),
        mssAllRows(() => sb.from('entries').select('*').eq('user_id', me).order('id')).then(data => ({ data }), error => ({ data: null, error })),
      ]);
      const ids = (shared.data || []).map(r => r.list_id);
      const theirs = ids.length ? ((await sb.from('favorite_lists').select('*').in('id', ids)).data || []) : [];
      const pos = Object.fromEntries((shared.data || []).map(r => [r.list_id, r.sort_order ?? -1]));
      theirs.forEach(l => { l._collab = true; l.sort_order = pos[l.id]; });
      (entries.data || []).forEach(e => { cur.map[e.id] = e; });
      const lists = [...(own.data || []), ...theirs.sort((a, b) => a.sort_order - b.sort_order)];
      // titles of shared lists that aren't yours (their posters on the cards)
      const foreign = [...new Set(lists.flatMap(l => (l.items || []).slice(0, 5)))].filter(id => !isTmdbId(id) && !cur.map[id]);
      if (foreign.length) {
        ((await mssEntriesById(foreign)).data || []).forEach(e => { cur.map[e.id] = e; });
        await mssFillHiddenListItems(foreign, cur.map);   // a collaborator's hidden title (073)
      }
      if (add !== cur) return;
      cur.lists = lists;
      drawAdd();
      if (await hydrate(lists, 5) && add === cur) drawAdd();
    } catch (err) {
      console.error('Add to list:', err);
      if (add === cur) document.getElementById('mssListAddBody').innerHTML = '<p class="lyr-rows-msg">Couldn’t load your lists — try again.</p>';
    }
  }
  function drawAdd() {
    const box = document.getElementById('mssListAddBody');
    if (!box || !add?.lists) return;
    const { entry, lists } = add;
    if (!lists.length) { box.innerHTML = `<div class="la-empty">${icon('layers', 30)}<b>No lists yet</b><span>Make one on the Lists page, then add titles to it from here.</span></div>`; return; }
    box.innerHTML = `<div class="la-list">${lists.map((l, i) => {
      const inIt = holds(l, entry);
      return `<button type="button" class="lc-card la-card${inIt ? ' in' : ''}" aria-pressed="${inIt}" onclick="MSSList._addToggle(${i}, this)">
          <span class="la-state">${inIt ? `${icon('check', 13)} Added` : `${icon('plus', 13)} Add`}</span>
          ${cardInnerHTML(l, { resolve: addResolve, collabLine: l._collab ? '<div class="la-shared">Shared with you</div>' : '' })}
        </button>`;
    }).join('')}</div>`;
  }
  async function addToggle(i, btn) {
    const c = add, l = c?.lists?.[i];
    if (!l || btn.disabled) return;
    const e = c.entry, had = holds(l, e), before = (l.items || []).slice();
    l.items = had ? before.filter(id => id !== e.id && id !== tmdbKey(e)) : [...before, e.id];
    if (!had) reorder(l, l.sort_mode, addResolve);   // a list kept in order: the new title slots into place
    btn.disabled = true;
    try {
      const { error } = l._collab
        ? await sb.rpc('update_list_items', { p_list_id: l.id, p_items: l.items })
        : await sb.from('favorite_lists').update({ items: l.items }).eq('id', l.id).eq('user_id', window._navUser?.id);
      if (error) throw error;
      showToast(had ? `Removed from “${l.title}”.` : `Added to “${l.title}”.`);
    } catch (err) {
      console.error('Add to list:', err);
      l.items = before;
      showToast(isRateLimitError?.(err) ? RATE_LIMIT_MESSAGE : 'Couldn’t save that — try again.', 'err');
    }
    if (add === c) drawAdd();
  }

  return { addTo, reorder, sortBy, orderValue, orderHint, ORDER_GROUPS, orderLabel, byLabel, _addClose: addClose, _addToggle: addToggle, cardHTML, cardInnerHTML, reactsHTML, url, average, rankBadge, officialBadge, ownerHTML, avatarHTML, collabLineHTML, tmdb, isTmdbId, hydrate, tmdbScore, loadScores, cache };
})();