/* ═══════════════════════════════════════════════════════════════
   title-raters.js — who rated a title on MyScreenFolio (2 Dec 2026; redesigned 3 Dec 2026)

   Sits at the top of a title page's Community tab, above Notes and Lists, and is the whole of title-ratings.html
   ("See all ratings": the title page's header with the numbers in it, then this). Notes live in Community's Notes.
     Ratings       photo + name (a link to their profile) with the You / Friend tag beside it, when they watched it,
                   their score in the site's ring. The rest opens their rating in the side panel (MSSViews,
                   o.profileButton). Sort: For you (default: you, friends, then everyone, each by score) / Highest /
                   Lowest / Newest. Filters: Show and Score — the person page's picker (MSSPopover); empty options
                   are left out. Community shows three rows (fit()); the full page shows 24 at a time, has Find a
                   member (the site's search box) and keeps its sort + filters in the URL.
     MSF score     the ring, the tier, how many rated, how it's spread (MSSCurve.fromCounts); the full page: By tier.

   Privacy: the people come straight from `entries`, so the database's own rules decide (073 / 083 / 103): an Only me
   title, a Friends title you're not friends on, or a private account you don't follow never comes back. On top of
   that a private account is only named if it allows it (mssTitlePeople, db.js, 155) — it isn't in Friends either.
   Their scores still count in the average, total and graph (get_rating_breakdown / get_tmdb_avg_score), unnamed,
   and nothing on the page says that, or how many, were private (owner, 2 Dec 2026).

   Kept on this device (with Faster pages): the last 20 titles' ratings, in MSFStore's per-account database — shown at
   once, checked again behind, redrawn only if something changed. Never a Friends-only / private note's text; not used
   when this device changed your library since (MSFStore's 'changed').

     MSSRaters.mount(el, q, o)    draws it into el — q = { tmdbId, type, title, poster }; o.full (the page),
                                  o.sort/who/band, o.onCount(total), o.onData(d) (each time it's drawn)
     MSSRaters.stats(d)           → { mine, friends: { n, avg }, high, mid, low, total, avg } for the page's header
   No inline handlers: buttons carry data-rt="…", one listener.
   Requires config.js, db.js, rating-curve.js, note-popup.js. MSFStore (msf-store.js) and MSSViews when present.
   Styles: title.css "Ratings".
═══════════════════════════════════════════════════════════════ */
const MSSRaters = (() => {
  const esc = s => escHTML(s == null ? '' : String(s));
  const COLS = 'id,user_id,title,year,cat,status,season,episode,watched,ratings,final_score,completed_date,created_at,updated_at,notes,note_visibility,tmdb_id,tmdb_type,poster_url,genres';
  const PAGE = 24, PREVIEW = 24;   // the Ratings page: 24 at a time · Community: three rows (at most 24 drawn; fit() hides past three rows)
  const SORTS = [['for', 'For you'], ['high', 'Highest'], ['low', 'Lowest'], ['new', 'Newest']];
  // the score as it shows everywhere else (the Friends card, profiles): worked out from the ratings, else final_score
  const score = e => { const v = liveScore(e); return v != null ? Number(v) : Number(e.final_score); };
  const two = v => Number(v).toFixed(2);
  const when = e => e.completed_date || e.updated_at || e.created_at;
  const hasNote = e => !!(e.notes && String(e.notes).trim());
  // Dropped ratings show too (owner, 17 Dec 2026), tagged Dropped — but, as everywhere (071), they never count:
  // not in the MSF score, the graph, the tiers, the friends' average or the #ranks
  const dropped = e => e.status === 'dropped';
  const counted = rows => rows.filter(e => !dropped(e));
  const st = { d: null, q: null, sort: 'for', who: 'all', band: 'any', n: PAGE, el: null, full: false };

  async function friendIds(me) {
    if (!me) return new Set();
    try {
      const { data } = await sb.from('friendships').select('requester_id, addressee_id, status')
        .or(`requester_id.eq.${me},addressee_id.eq.${me}`).eq('status', 'accepted');
      return new Set((data || []).map(f => (f.requester_id === me ? f.addressee_id : f.requester_id)));
    } catch { return new Set(); }
  }

  const tid = q => ({ id: Number(q.tmdbId), type: q.type === 'movie' ? 'movie' : 'tv' });
  async function load(q, me) {
    const { id, type } = tid(q);
    const [bd, msf, ent, friends] = await Promise.all([   // two rounds of questions, not one after another
      sb.rpc('get_rating_breakdown', { p_kind: 'title', p_tmdb_id: id, p_tmdb_type: type, p_season: null, p_episode: null, p_title: q.title || null })
        .then(r => (r.error ? null : r.data?.[0] || null), () => null),
      getTmdbAvgScore(id, type, q.title || null, null).catch(() => ({ avg: null, count: 0 })),
      sb.from('entries').select(COLS).eq('tmdb_id', id).eq('tmdb_type', type)
        .not('final_score', 'is', null).order('updated_at', { ascending: false }).limit(1000),
      friendIds(me),
    ]);
    if (ent.error) throw ent.error;
    const seen = new Set(), found = (ent.data || []).filter(e => isFinite(score(e)) && !seen.has(e.user_id) && seen.add(e.user_id));
    const maybe = found.filter(e => hasNote(e) || e.note_visibility !== 'anyone').map(e => e.id);   // has a note, or may have one only some can read
    const [people, , counts] = await Promise.all([mssTitlePeople(found.map(e => e.user_id), me), mssWithPrivateNotes(found),
      maybe.length ? MSSNote.reactionCounts(maybe).catch(() => ({})) : {}]);
    const rows = found.filter(e => people[e.user_id]);   // a private account that isn't shown here: counted, never named
    rows.forEach(e => {
      const p = people[e.user_id];
      e._p = p; e._r = counts[e.id] || { like: 0, dislike: 0 };
      // what the Notes card reads: the writer, the counts, the title's poster when they didn't pick one
      Object.assign(e, { entry_id: e.id, username: p.username, avatar_url: p.avatar_url, like_count: e._r.like, dislike_count: e._r.dislike });
    });
    const total = Math.max(bd ? Number(bd.total) : Number(msf.count) || 0, counted(found).length);
    let points = null, avg = bd ? Number(bd.avg_score) : msf.avg;
    // under 2 ratings the database keeps the graph back (it could give someone away) — but when you can
    // already see every rating, the graph shows nothing new: draw it from the list
    const cnt = counted(rows), marks = cnt.map(e => ({ saved: e.final_score, shown: score(e) }));
    if (bd) points = MSSCurve.points(bd.buckets, marks);
    else if (cnt.length && cnt.length >= total) {
      points = MSSCurve.points(null, marks);
      avg = cnt.reduce((s, e) => s + score(e), 0) / cnt.length;
    }
    return { me, friends: [...friends], rows, total, avg: avg != null ? Number(avg) : null, points };
  }
  // what the page works with: friends as a Set, each rating's place by score (ties share one — the Ratings page's "#3"), posters filled in
  function ready(v, q) {
    const rank = {}; counted(v.rows).sort((a, b) => score(b) - score(a)).forEach((e, i, a) => { rank[e.id] = i && score(a[i - 1]) === score(e) ? rank[a[i - 1].id] : i + 1; });
    v.rows.forEach(e => { e._pic = safeURL(e.poster_url) ? e.poster_url : null; if (!e._pic && q.poster) e.poster_url = q.poster; });
    return { ...v, friends: new Set(v.friends), rank };
  }

  /* ── the copy on this device ── */
  const KEEP = 20, V = 3, sideKey = q => { const t = tid(q); return `tr:${t.type}:${t.id}`; };
  const store = me => (me && typeof MSFStore !== 'undefined' ? MSFStore : null);
  async function kept(q, me) {
    const S = store(me); if (!S) return null;
    const [c, changed] = await Promise.all([S.side(me, sideKey(q)), S.side(me, 'changed')]).catch(() => []);
    return c?.v === V && Array.isArray(c.d?.rows) && !(changed > c.at) ? c.d : null;
  }
  const keepable = v => ({ ...v, rows: v.rows.map(e => (e.note_visibility === 'anyone' ? e : { ...e, notes: null })) });   // never a Friends-only / private note's text
  async function keep(q, me, d, at) {
    const S = store(me); if (!S) return;
    const key = sideKey(q);
    await S.putSide(me, key, { v: V, at, d });
    const recent = ((await S.side(me, 'tr-recent').catch(() => null)) || []).filter(k => k !== key);
    recent.unshift(key);
    recent.slice(KEEP).forEach(k => S.putSide(me, k, null));
    S.putSide(me, 'tr-recent', recent.slice(0, KEEP));
  }

  /* ── order + filters. "For you" (the default): you, then your friends, then everyone — each by score ── */
  function sorted(rows, sort, d) {
    const r = [...rows], t = e => new Date(when(e) || 0) - 0;
    const rank = e => (d.me && e.user_id === d.me ? 0 : d.friends.has(e.user_id) ? 1 : 2);
    if (sort === 'low') return r.sort((a, b) => score(a) - score(b) || t(b) - t(a));
    if (sort === 'new') return r.sort((a, b) => t(b) - t(a));
    if (sort === 'high') return r.sort((a, b) => score(b) - score(a) || t(b) - t(a));
    return r.sort((a, b) => rank(a) - rank(b) || dropped(a) - dropped(b) || score(b) - score(a) || t(b) - t(a));   // dropped after the rest of their group
  }
  const WHO = { all: () => true, friends: (e, d) => d.friends.has(e.user_id) || (d.me && e.user_id === d.me), notes: e => hasNote(e), going: e => e.status === 'ongoing', dropped };
  const BAND = { any: () => true, top: s => s >= 8, mid: s => s >= 5 && s < 8, low: s => s < 5 };
  const named = e => { const q = (st.qs || '').trim().toLowerCase(); return !q || [e._p?.username, e._p?.display_name].some(x => x && x.toLowerCase().includes(q)); };
  const visible = d => sorted(d.rows.filter(e => WHO[st.who](e, d) && BAND[st.band](score(e)) && named(e)), st.sort, d);

  /* ── the MSF score, one box: the ring (average, tier, how many), you + friends, then how it's spread ── */
  const friendsAvg = d => { const fr = counted(d.rows).filter(e => d.friends.has(e.user_id)); return { n: fr.length, avg: fr.length ? fr.reduce((s, e) => s + score(e), 0) / fr.length : null }; };
  const mineOf = d => (d.me ? d.rows.find(e => e.user_id === d.me) : null);
  // the numbers the Ratings page shows in its header (title-ratings.html)
  function stats(d) {
    const sc = counted(d.rows).map(score).sort((a, b) => a - b), n = sc.length, mine = mineOf(d);
    return { mine: mine ? score(mine) : null, entry: mine, friends: friendsAvg(d), total: d.total, avg: d.total ? d.avg : null,
      high: n > 1 ? sc[n - 1] : null, low: n > 1 ? sc[0] : null, mid: n > 1 ? (n % 2 ? sc[(n - 1) / 2] : (sc[n / 2 - 1] + sc[n / 2]) / 2) : null };
  }
  function summaryHTML(d) {
    const avg = d.avg, n = d.total, tier = avg != null ? mssScoreTier(avg) : null;
    const mine = mineOf(d), fr = friendsAvg(d);
    const tile = (label, v, sub, cls) => `<div class="tv-tile tp-rt-tile ${cls}"><small>${label}</small><em class="${mssTierCls(v).trim()}">${two(v)}</em><span>${esc(sub)}</span></div>`;
    // Community: you and friends beside the ring. The Ratings page has both in its header
    const tiles = st.full ? '' : [mine ? tile('You', score(mine), 'Your score', 'is-you') : '', fr.n ? tile('Friends', fr.avg, `${fr.n} rated`, 'is-friends') : ''].join('');
    const graph = MSSCurve.fromCounts(d.points ? { total: n, avg_score: avg, points: d.points } : null, { few: n, title: 'How it’s spread' });
    return `<section class="tv-sec tp-rt-sum" aria-labelledby="tpRtScoreH">
      <div class="tv-sec-h"><h3 id="tpRtScoreH">MSF score</h3></div>
      <div class="tp-rt-top">
        <div class="tp-rt-score">${mssRingHTML(avg != null && n ? avg : null, 'l')}</div>
        <div class="tp-rt-facts">
          ${tier && n ? `<p class="tp-rt-tier"><i class="${tier.cls}" aria-hidden="true"></i>${esc(tier.name)}</p>` : ''}
          <p class="tp-rt-n">${n ? `${n.toLocaleString()} rating${n === 1 ? '' : 's'} on MyScreenFolio` : 'No ratings yet'}</p>
          ${tiles ? `<div class="tp-rt-tiles">${tiles}</div>` : ''}
        </div>
      </div>
      <div class="tp-rt-graph">${graph}</div>
      <p class="tp-rt-src">MyScreenFolio members only · TMDB isn’t part of it</p>
    </section>`;
  }

  /* ── the Ratings page only ── */
  // how many sit in each tier (of the ratings you can see)
  function tiersHTML(d) {
    const cnt = counted(d.rows), by = {}; cnt.forEach(e => { const t = mssScoreTier(score(e)); if (t) by[t.key] = (by[t.key] || 0) + 1; });
    const max = Math.max(1, ...Object.values(by));
    return `<section class="tv-sec tp-rtp-tiers" aria-labelledby="tpRtTierH">
      <div class="tv-sec-h"><h3 id="tpRtTierH">By tier</h3></div>
      <ul>${MSS_TIERS.map(t => { const n = by[t.key] || 0; return `<li class="st-${t.key}${n ? '' : ' is-empty'}">
        <span class="tp-rtp-tn"><i aria-hidden="true"></i>${esc(t.name)}</span><span class="tp-rtp-bar" aria-hidden="true"><i style="width:${Math.round(n / max * 100)}%"></i></span><b>${n}</b></li>`; }).join('')}</ul>
      <p class="tp-rt-src">Of the ${cnt.length.toLocaleString()} rating${cnt.length === 1 ? '' : 's'} you can see${cnt.length < d.rows.length ? ' · dropped ones don’t count' : ''}</p>
    </section>`;
  }
  // who it is: display name with the You / Friend tag beside it, then @username · when
  function whoHTML(e, d, at) {
    const p = e._p, name = p.username || 'member', mine = d.me && e.user_id === d.me, friend = d.friends.has(e.user_id);
    const av = safeURL(p.avatar_url), date = e.completed_date ? MSSNote.date(e.completed_date, true).replace(/ /g, '\u00a0') : '';
    const disp = p.display_name && p.display_name !== p.username ? p.display_name : '@' + name;
    const tag = (mine ? '<i class="tp-rt-tag is-you">You</i>' : friend ? '<i class="tp-rt-tag">Friend</i>' : '') + (dropped(e) ? mssDroppedTagHTML(e, false) : '');
    const sub = [at && disp !== '@' + name ? '@' + name : '', dropped(e) ? mssDroppedLabel(e) : e.status === 'ongoing' ? 'To Be Continued' : 'Watched', dropped(e) ? '' : date].filter(Boolean).join(' · ');
    return mssProfileLinkHTML({ id: e.user_id, username: p.username }, `<span class="tv-av">${av ? `<img src="${av}" alt="" loading="lazy">` : esc(name[0].toUpperCase())}</span><span class="tp-rt-who"><span class="tp-rt-nm"><b>${esc(disp)}</b>${tag}</span><small translate="yes">${esc(sub)}</small></span>`);
  }
  const openLabel = (e, d) => `Open ${d.me && e.user_id === d.me ? 'your' : '@' + (e._p.username || 'member') + '’s'} rating, ${two(score(e))}${dropped(e) ? ', dropped — it doesn’t count' : ''}${hasNote(e) ? ', with a review' : ''}`;
  const hitHTML = (e, d) => (typeof MSSViews === 'undefined' ? '' : `<button type="button" class="tp-rt-hit" data-rt="open" data-id="${esc(e.id)}" aria-label="${esc(openLabel(e, d))}"></button>`);
  const rowCls = (e, d) => `${d.me && e.user_id === d.me ? ' is-you' : d.friends.has(e.user_id) ? ' is-friend' : ''}${typeof MSSViews === 'undefined' ? '' : ' is-open'}`;
  const plain = s => MSSRich.plain(s).replace(/\s+/g, ' ').trim();
  // a rating as a full row: rank, who, their note's opening (spoilers stay hidden), how far from the average, the score
  function rowHTML(e, d) {
    const s = score(e), mine = d.me && e.user_id === d.me, diff = d.avg != null && !dropped(e) ? s - d.avg : null;
    const note = hasNote(e) ? (mssIsSpoiler(e) && !mine ? `<p class="tp-rtr-note is-spoiler">${mssSpoilerTag(e)} <span>Their review has spoilers — open it to read</span></p>`
      : `<p class="tp-rtr-note">${icon('notebook', 13)}<span>${esc(plain(e.notes).slice(0, 220))}</span></p>`) : '';
    return `<li class="tp-rtr${rowCls(e, d)}">${hitHTML(e, d)}
      ${dropped(e) ? `<span class="tp-rtr-rank is-dropped" title="Dropped — doesn’t count">${icon('drop', 14)}</span>` : `<span class="tp-rtr-rank" title="Rank by score">#${d.rank[e.id]}</span>`}
      <div class="tp-rtr-main">${whoHTML(e, d, true)}${note}</div>
      <div class="tp-rtr-score">${mssRingHTML(s, 's', dropped(e))}${diff != null && d.total > 1 ? `<small class="tp-rtr-diff">${Math.abs(diff) < 0.005 ? 'On the average' : `${diff > 0 ? '+' : '−'}${Math.abs(diff).toFixed(2)} vs MSF`}</small>` : ''}</div></li>`;
  }

  /* ── every rating: score cards. The card opens their rating (the side panel, with a button to their
     profile); the photo and name are a link straight to the profile. ── */
  function cardHTML(e, d) {
    return `<li class="tp-rt-card${rowCls(e, d)}">${hitHTML(e, d)}${whoHTML(e, d)}
      ${hasNote(e) ? `<span class="tp-rt-hasnote" title="Wrote a review" aria-hidden="true">${icon('notebook', 14)}</span>` : ''}${mssRingHTML(score(e), 's', dropped(e))}</li>`;
  }
  // See all → the Ratings page, newest first (owner)
  const fullHref = () => 'title-ratings.html?' + new URLSearchParams({ type: st.q.type, id: st.q.tmdbId, t: st.q.title || '', sort: 'new' });
  function gridHTML(d) {
    const list = visible(d);
    if (!list.length) return `<p class="tp-rt-none-left">No ratings match these filters.</p>`;
    if (!st.full) {
      // the Community tab: three rows (fit() hides the rest once it knows how many fit across); See all sits with the filters
      return `<ul class="tp-rt-grid" aria-label="Who rated it">${list.slice(0, PREVIEW).map(e => cardHTML(e, d)).join('')}</ul>`;
    }
    // the Ratings page: full rows, 24 at a time
    const shown = list.slice(0, st.n), left = list.length - shown.length;
    return `<p class="tp-rtp-count" aria-live="polite">${list.length === d.rows.length ? `All ${list.length.toLocaleString()}` : `${list.length.toLocaleString()} of ${d.rows.length.toLocaleString()}`} rating${list.length === 1 ? '' : 's'}</p>
      <ul class="tp-rtr-list" aria-label="Who rated it">${shown.map(e => rowHTML(e, d)).join('')}</ul>
      ${left > 0 || st.n > PAGE ? `<div class="tp-more">${left > 0 ? `<button type="button" class="tv-btn" data-rt="page">View more <span class="tv-tab-n">${left}</span></button>` : ''}${st.n > PAGE ? `<button type="button" class="tv-btn" data-rt="less">Show less</button>` : ''}</div>` : ''}`;
  }
  // three rows of however many cards fit across (owner, 2 Dec 2026)
  function fit() {
    if (st.full || !st.el) return;
    const grid = st.el.querySelector('.tp-rt-grid');
    if (!grid || !grid.offsetWidth) return;   // hidden (another tab): the ResizeObserver runs it again when it shows
    const cols = Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length);
    [...grid.children].forEach((c, i) => { c.hidden = i >= cols * 3; });
  }
  /* Sort · Show · Score — the person page's role picker: a button (the choice + a count) that opens the site's
     menu (MSSPopover, panel.js) with an icon, a count line and a tick per option. Options nobody's in are left out.
     Wired with data-rt (no inline handlers). A non-default Show / Score fills olive. */
  function pickOpts(d, f) {
    const c = k => d.rows.filter(e => WHO[k](e, d)).length, b = k => d.rows.filter(e => BAND[k](score(e))).length;
    const n = x => `${x} rating${x === 1 ? '' : 's'}`;
    if (f === 'sort') return [['for', 'For you', 'users', 'You, your friends, then everyone'], ['high', 'Highest', 'trophy', 'Best score first'],
      ['low', 'Lowest', 'thumbsDown', 'Worst score first'], ['new', 'Newest', 'clock', 'Most recently watched first']];
    if (f === 'who') return [['all', 'Everyone', 'users', n(c('all'))], ['friends', 'Friends', 'heart', n(c('friends'))], ['notes', 'With a review', 'notebook', n(c('notes'))],
      ...(st.q.type === 'movie' ? [] : [['going', 'Still watching', 'play', n(c('going'))]]), ['dropped', 'Dropped', 'drop', n(c('dropped'))]].filter(o => o[0] === 'all' || o[0] === st.who || c(o[0]));
    return [['any', 'Any score', 'ratingStar', n(b('any'))], ['top', '8 and up', 'trophy', n(b('top'))], ['mid', '5 – 8', 'star', n(b('mid'))], ['low', 'Under 5', 'thumbsDown', n(b('low'))]]
      .filter(o => o[0] === 'any' || o[0] === st.band || b(o[0]));
  }
  const NAMES = { sort: 'Sort', who: 'Show', band: 'Score' };
  const val = f => (f === 'who' ? st.who : f === 'band' ? st.band : st.sort);
  function pickHTML(d, f) {
    const o = pickOpts(d, f).find(x => x[0] === val(f)) || pickOpts(d, f)[0];
    const on = (f === 'who' && st.who !== 'all') || (f === 'band' && st.band !== 'any');
    const cnt = f === 'sort' ? '' : `<span class="tv-tab-n">${f === 'who' ? d.rows.filter(e => WHO[st.who](e, d)).length : d.rows.filter(e => BAND[st.band](score(e))).length}</span>`;
    return `<button type="button" class="tv-btn tp-rt-pick${on ? ' is-on' : ''}" data-rt="pick" data-f="${f}" aria-haspopup="menu" aria-label="${NAMES[f]}: ${esc(o[1])}">
      <span class="tp-rt-pk">${NAMES[f]}</span><span>${esc(o[1])}</span>${cnt}${icon('chevdown', 15)}</button>`;
  }
  // Community: See all ratings on the right of the filters row (owner, 2 Dec 2026) → the Ratings page, newest first
  function filtersHTML(d) {
    const all = st.full ? '' : `<a class="tv-btn tp-rt-all-btn" href="${esc(fullHref())}">See all ratings <span class="tv-tab-n">${d.rows.length.toLocaleString()}</span> <span aria-hidden="true">→</span></a>`;
    const picks = d.rows.length < 2 ? '' : pickHTML(d, 'sort') + pickHTML(d, 'who') + pickHTML(d, 'band');
    return picks || all ? `<div class="tp-rt-filters" role="group" aria-label="Sort and filter the ratings">${picks}${all}</div>` : '';
  }
  async function pickOpen(btn) {
    const f = btn.dataset.f;
    if (typeof MSSPopover === 'undefined') await mssLoadScript('js/panel.js').catch(() => {});
    if (typeof MSSPopover === 'undefined') return;
    MSSPopover.open(btn, { title: NAMES[f], label: `${NAMES[f]} the ratings`, align: 'start',
      items: pickOpts(st.d, f).map(([v, label, ic, sub]) => ({ label, sub, icon: ic, on: v === val(f), onSelect: () => pickSet(f, v) })) });
  }
  function pickSet(f, v) {
    if (f === 'who') st.who = v; else if (f === 'band') st.band = v; else st.sort = v;
    st.n = PAGE;
    st.el.querySelector('.tp-rt-filters').outerHTML = filtersHTML(st.d);
    redraw();
    st.el.querySelector(`.tp-rt-pick[data-f="${f}"]`)?.focus();
    if (st.full) { const u = new URL(location.href); u.searchParams.set(f, v); history.replaceState(history.state, '', u.pathname + u.search); }
  }
  function allHTML(d) {
    if (!d.rows.length) return `<section class="tv-sec tp-rt-all">${d.total
      ? mssEmpty({ compact: true, art: 'watched', title: 'No ratings to show', text: 'The MSF score counts every rating. Nobody’s is listed here for you yet.' })
      : mssEmpty({ compact: true, art: 'watched', title: 'No MSF ratings yet', text: 'Nobody on MyScreenFolio has scored this one. Rate it and be the first.' })}</section>`;
    // the site's search box (SF.searchHTML's look), with its ✕
    const search = st.full && d.rows.length > 1 ? `<div class="sf-search tp-rt-search${st.qs ? ' has-q' : ''}" role="search">
        <input type="search" class="sf-search-input" placeholder="Find a member" aria-label="Find a member" value="${esc(st.qs || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" data-rt-search>
        <button type="button" class="sf-search-clear" data-rt="clear" aria-label="Clear search">${icon('x', 14)}</button>
        <button type="button" class="sf-search-go" tabindex="-1" aria-hidden="true" data-rt="focus">${icon('search', 16)}</button></div>` : '';
    return `<section class="tv-sec tp-rt-all"><div class="tp-comm-h"><h3>${st.full ? 'Every rating' : 'Ratings'} <span>${d.rows.length.toLocaleString()}</span></h3>${search}</div>
      ${filtersHTML(d)}<div class="tp-rt-body">${gridHTML(d)}</div></section>`;
  }

  // Community: the ratings (70%) beside the MSF score (30%) — a sneak peek.
  // The Ratings page: every rating as a full row beside the MSF score and the tiers (the numbers are in its header).
  const html = d => st.full
    ? `<div class="tp-rtp-cols">${allHTML(d)}<aside class="tp-rtp-side">${summaryHTML(d)}${d.rows.length ? tiersHTML(d) : ''}</aside></div>`
    : `<div class="tp-rt">${allHTML(d)}${summaryHTML(d)}</div>`;
  const redraw = () => { st.el.querySelector('.tp-rt-body').innerHTML = gridHTML(st.d); fit(); };

  function typed(box) {
    st.qs = box.value; st.n = PAGE;
    box.closest('.sf-search').classList.toggle('has-q', !!st.qs);
    redraw();
  }
  function onClick(ev) {
    if (!st.d) return;
    const b = ev.target.closest('[data-rt]'); if (!b) return;
    const k = b.dataset.rt;
    const box = st.el.querySelector('[data-rt-search]');
    if (k === 'pick') pickOpen(b);
    else if (k === 'focus') box?.focus();
    else if (k === 'clear') { box.value = ''; typed(box); box.focus(); }
    else if (k === 'page' || k === 'less') {
      const y = scrollY;
      st.n = k === 'page' ? st.n + PAGE : PAGE; redraw();
      if (k === 'page') mssJumpTo(y);   // View more: the page stays where you are
      if (k === 'less') st.el.querySelector('.tp-rt-all')?.scrollIntoView({ block: 'start' });
    } else if (k === 'open') {
      const e = st.d.rows.find(x => x.id === b.dataset.id); if (!e || typeof MSSViews === 'undefined') return;
      if (st.d.me && e.user_id === st.d.me) MSSViews.open(e, { start: 'rate', own: true });
      else MSSViews.open(e, { start: 'rate', profile: e._p || {}, profileButton: true });   // + "View @x's profile" in its footer
    }
  }

  let ro = null;
  // o.full → the Ratings page (every rating, View more); otherwise two rows + "See all ratings"
  // o.sort / o.who / o.band → where the filters start (the page reads them from its URL)
  async function mount(el, q, o = {}) {
    if (!el) return;
    const pick = (v, ok, dflt) => (ok.includes(v) ? v : dflt);
    st.el = el; st.q = q; st.full = !!o.full; st.n = PAGE; st.qs = '';
    st.sort = pick(o.sort, SORTS.map(s => s[0]), 'for'); st.who = pick(o.who, Object.keys(WHO), 'all'); st.band = pick(o.band, Object.keys(BAND), 'any');
    if (!el.dataset.rtWired) {
      el.addEventListener('click', onClick); el.dataset.rtWired = '1';
      el.addEventListener('input', ev => { if (ev.target.matches?.('[data-rt-search]')) typed(ev.target); });
      el.addEventListener('keydown', ev => { if (ev.key === 'Escape' && ev.target.matches?.('[data-rt-search]') && ev.target.value) { ev.stopPropagation(); ev.target.value = ''; typed(ev.target); } });
    }
    const run = st.run = {};                       // a newer mount takes over from an older one still loading
    const show = v => {
      const typing = document.activeElement?.matches?.('[data-rt-search]') && el.contains(document.activeElement) ? document.activeElement.selectionStart : null;
      st.d = ready(v, q);
      el.innerHTML = html(st.d);
      if (typing != null) { const i = el.querySelector('[data-rt-search]'); i?.focus(); i?.setSelectionRange(typing, typing); }
      fit();
      if (!st.full && typeof ResizeObserver === 'function') { ro?.disconnect(); ro = new ResizeObserver(() => fit()); ro.observe(el); }
      o.onCount?.(st.d.total); o.onData?.(st.d);
    };
    const me = (await getCurrentUser().catch(() => null))?.id || null;
    const old = await kept(q, me);
    if (st.run !== run) return;
    const was = old && JSON.stringify(old);
    if (old) show(old);
    const at = Date.now();                         // a change made while it loads counts as newer
    try {
      const v = await load(q, me), copy = keepable(JSON.parse(JSON.stringify(v))), now = JSON.stringify(copy);
      if (st.run !== run) return;
      // the same as what's shown → leave the page alone (a note only some may read isn't in the copy: those are drawn)
      if (now !== was || v.rows.some(e => hasNote(e) && e.note_visibility !== 'anyone')) show(v);
      keep(q, me, copy, at).catch(() => {});
    } catch (err) {
      console.error('MSF ratings:', err);
      if (!old) el.innerHTML = mssEmpty({ compact: true, art: 'watched', title: 'Couldn’t load the ratings', text: 'Try again in a moment.' });
    }
  }

  return { mount, stats };
})();
