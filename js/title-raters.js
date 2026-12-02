/* ═══════════════════════════════════════════════════════════════
   title-raters.js — who rated a title on MyScreenFolio (redesign, 2 Dec 2026)

   Sits at the top of a title page's Community tab, above Notes and Lists (owner), and is the whole of
   title-ratings.html ("See all ratings"). Notes themselves live in Community's Notes, not here.
     MSF score     two boxes side by side: the score (ring, tier, how many rated; you + friends tiles
                   side by side) · how it's spread (MSSCurve.fromCounts) + how many rated privately.
     Ratings       score cards: photo + name (a link to their profile), when they watched it, their score
                   as a tier-filled badge. The rest of the card opens their rating in the side panel
                   (MSSViews, o.profileButton → "View @x's profile" in its footer). You and friends stand out.
                   Sort: For you (default: you, friends, then everyone, each by score) / Highest / Lowest /
                   Newest. Filters: Show (Everyone / Friends / With a note / Still watching) and Score
                   (Any / 8 and up / 5 – 8 / Under 5) — all three are the person page's picker (a button + MSSPopover); empty options are left out. Community shows two rows (fit());
                   the full page shows 24 at a time and keeps its sort + filters in the URL.

   Privacy: the people come straight from `entries`, so the database's own rules decide (073 / 083 / 103):
   an Only me title, a Friends title you're not friends on, or a private account you don't follow never
   comes back. Friends / Only me notes stay in entry_private_notes and only reach people allowed to read
   them (mssWithPrivateNotes). Everyone else is only counted (get_rating_breakdown / get_tmdb_avg_score).

     MSSRaters.load(q)            → { me, friends, rows, total, hidden, avg, buckets } — q = { tmdbId, type, title, poster }
     MSSRaters.mount(el, q, o)    draws it into el; o.full (the page), o.sort/who/band, o.onCount(total)
   No inline handlers with underscores (ad blockers): buttons carry data-rt="…", one listener.
   Requires config.js, db.js, rating-curve.js, note-popup.js. MSSViews (title-view.js) when present.
   Styles: title.css "Ratings".
═══════════════════════════════════════════════════════════════ */
const MSSRaters = (() => {
  const esc = s => escHTML(s == null ? '' : String(s));
  const COLS = 'id,user_id,title,year,cat,status,ratings,final_score,completed_date,created_at,updated_at,notes,note_visibility,tmdb_id,tmdb_type,poster_url,genres';
  const PAGE = 24, PREVIEW = 24;   // the Ratings page: 24 at a time · Community: three rows (at most 24 drawn; fit() hides past three rows)
  const SORTS = [['for', 'For you'], ['high', 'Highest'], ['low', 'Lowest'], ['new', 'Newest']];
  // the score as it shows everywhere else (the Friends card, profiles): worked out from the ratings, else final_score
  const score = e => { const v = liveScore(e); return v != null ? Number(v) : Number(e.final_score); };
  const two = v => Number(v).toFixed(2);
  const when = e => e.completed_date || e.updated_at || e.created_at;
  const hasNote = e => !!(e.notes && String(e.notes).trim());
  const st = { d: null, q: null, sort: 'for', who: 'all', band: 'any', n: PAGE, el: null, full: false };

  async function friendIds(me) {
    if (!me) return new Set();
    try {
      const { data } = await sb.from('friendships').select('requester_id, addressee_id, status')
        .or(`requester_id.eq.${me},addressee_id.eq.${me}`).eq('status', 'accepted');
      return new Set((data || []).map(f => (f.requester_id === me ? f.addressee_id : f.requester_id)));
    } catch { return new Set(); }
  }

  async function load(q) {
    const id = Number(q.tmdbId), type = q.type === 'movie' ? 'movie' : 'tv';
    const [bd, msf, ent, user] = await Promise.all([
      sb.rpc('get_rating_breakdown', { p_kind: 'title', p_tmdb_id: id, p_tmdb_type: type, p_season: null, p_episode: null, p_title: q.title || null })
        .then(r => (r.error ? null : r.data?.[0] || null), () => null),
      getTmdbAvgScore(id, type, q.title || null, null).catch(() => ({ avg: null, count: 0 })),
      sb.from('entries').select(COLS).eq('tmdb_id', id).eq('tmdb_type', type)
        .not('final_score', 'is', null).neq('status', 'dropped').order('updated_at', { ascending: false }).limit(1000),
      getCurrentUser().catch(() => null),
    ]);
    if (ent.error) throw ent.error;
    const me = user?.id || null, seen = new Set();
    const rows = (ent.data || []).filter(e => isFinite(score(e)) && !seen.has(e.user_id) && seen.add(e.user_id));
    const [friends] = await Promise.all([friendIds(me), mssWithPrivateNotes(rows)]);
    const ids = [...new Set(rows.map(e => e.user_id))], people = {};
    for (let i = 0; i < ids.length; i += 200) {
      const { data } = await sb.from('profiles').select('id, username, display_name, avatar_url').in('id', ids.slice(i, i + 200));
      (data || []).forEach(p => { people[p.id] = p; });
    }
    const withNotes = rows.filter(hasNote).map(e => e.id);
    const counts = withNotes.length ? await MSSNote.reactionCounts(withNotes).catch(() => ({})) : {};
    rows.forEach(e => {
      const p = people[e.user_id] || { id: e.user_id };
      e._p = p; e._r = counts[e.id] || { like: 0, dislike: 0 };
      // what the Notes card reads: the writer, the counts, the title's poster when they didn't pick one
      Object.assign(e, { entry_id: e.id, username: p.username, avatar_url: p.avatar_url, like_count: e._r.like, dislike_count: e._r.dislike });
      if (!safeURL(e.poster_url) && q.poster) e.poster_url = q.poster;
    });

    const total = Math.max(bd ? Number(bd.total) : Number(msf.count) || 0, rows.length);
    let buckets = bd ? bd.buckets.map(Number) : null, avg = bd ? Number(bd.avg_score) : msf.avg;
    // under 2 ratings the database keeps the graph back (it could give someone away) — but when you can
    // already see every rating, the graph shows nothing new: draw it from the list
    if (!buckets && rows.length && rows.length >= total) {
      buckets = Array(20).fill(0);
      rows.forEach(e => { buckets[Math.max(0, Math.min(19, Math.floor(score(e) * 2 + 1e-9)))]++; });
      avg = rows.reduce((s, e) => s + score(e), 0) / rows.length;
    }
    // rank by score, ties sharing a place (the Ratings page's "#3")
    const rank = {}; [...rows].sort((a, b) => score(b) - score(a)).forEach((e, i, a) => { rank[e.id] = i && score(a[i - 1]) === score(e) ? rank[a[i - 1].id] : i + 1; });
    return { me, friends, rank, rows, total, hidden: Math.max(0, total - rows.length), avg: avg != null ? Number(avg) : null, buckets };
  }

  /* ── order + filters. "For you" (the default): you, then your friends, then everyone — each by score ── */
  function sorted(rows, sort, d) {
    const r = [...rows], t = e => new Date(when(e) || 0) - 0;
    const rank = e => (d.me && e.user_id === d.me ? 0 : d.friends.has(e.user_id) ? 1 : 2);
    if (sort === 'low') return r.sort((a, b) => score(a) - score(b) || t(b) - t(a));
    if (sort === 'new') return r.sort((a, b) => t(b) - t(a));
    if (sort === 'high') return r.sort((a, b) => score(b) - score(a) || t(b) - t(a));
    return r.sort((a, b) => rank(a) - rank(b) || score(b) - score(a) || t(b) - t(a));
  }
  const WHO = { all: () => true, friends: (e, d) => d.friends.has(e.user_id) || (d.me && e.user_id === d.me), notes: e => hasNote(e), going: e => e.status === 'ongoing' };
  const BAND = { any: () => true, top: s => s >= 8, mid: s => s >= 5 && s < 8, low: s => s < 5 };
  const named = e => { const q = (st.qs || '').trim().toLowerCase(); return !q || [e._p?.username, e._p?.display_name].some(x => x && x.toLowerCase().includes(q)); };
  const visible = d => sorted(d.rows.filter(e => WHO[st.who](e, d) && BAND[st.band](score(e)) && named(e)), st.sort, d);

  /* ── the MSF score, one box: the ring (average, tier, how many), you + friends, then how it's spread ── */
  const friendsAvg = d => { const fr = d.rows.filter(e => d.friends.has(e.user_id)); return { n: fr.length, avg: fr.length ? fr.reduce((s, e) => s + score(e), 0) / fr.length : null }; };
  const mineOf = d => (d.me ? d.rows.find(e => e.user_id === d.me) : null);
  function summaryHTML(d) {
    const avg = d.avg, n = d.total, tier = avg != null ? mssScoreTier(avg) : null;
    const mine = mineOf(d), fr = friendsAvg(d);
    const tile = (label, v, sub, cls = '') => `<div class="tv-tile tp-rt-tile${cls}"><small>${label}</small>${v != null
      ? `<em class="${mssTierCls(v).trim()}">${two(v)}</em>` : `<b class="tp-rt-none">—</b>`}<span>${esc(sub)}</span></div>`;
    const tiles = [
      tile('You', mine ? score(mine) : null, mine ? 'Your score' : 'Not rated', mine ? ' is-you' : ''),
      tile('Friends', fr.avg, fr.n ? `${fr.n} rated` : 'None yet', fr.n ? ' is-friends' : ''),
    ].join('');
    const graph = MSSCurve.fromCounts(d.buckets ? { total: n, avg_score: avg, buckets: d.buckets } : null, { few: n, quiet: true });
    return `<section class="tv-sec tp-rt-sum" aria-labelledby="tpRtScoreH">
      <div class="tv-sec-h"><h3 id="tpRtScoreH">MSF score</h3></div>
      <div class="tp-rt-top">
        <div class="tp-rt-score">${mssRingHTML(avg != null && n ? avg : null, 'l')}</div>
        <div class="tp-rt-facts">
          ${tier && n ? `<p class="tp-rt-tier ${tier.cls}">${esc(tier.name)}</p>` : ''}
          <p class="tp-rt-n">${n ? `${n.toLocaleString()} rating${n === 1 ? '' : 's'} on MyScreenFolio` : 'No ratings yet'}</p>
          <div class="tp-rt-tiles">${tiles}</div>
        </div>
      </div>
      <div class="tp-rt-graph"><p class="tp-rt-gh">How it’s spread</p>${graph}</div>
      ${d.hidden ? `<p class="tp-rt-priv">${icon('lock', 13)}<span>${d.hidden.toLocaleString()} more rated privately — counted, never named.</span></p>` : ''}
      <p class="tp-rt-src">MyScreenFolio members only · TMDB isn’t part of it</p>
    </section>`;
  }

  /* ── the Ratings page only ── */
  // the numbers across the top
  function statsHTML(d) {
    const sc = d.rows.map(score).sort((a, b) => a - b), mine = mineOf(d), fr = friendsAvg(d);
    const mid = sc.length ? (sc.length % 2 ? sc[(sc.length - 1) / 2] : (sc[sc.length / 2 - 1] + sc[sc.length / 2]) / 2) : null;
    const st1 = (label, v, sub, big) => `<div class="tp-rtp-stat${big ? ' is-big' : ''}"><small>${label}</small>${v != null
      ? `<b class="${mssTierCls(v).trim()}">${two(v)}</b>` : '<b class="is-none">—</b>'}<span>${esc(sub)}</span></div>`;
    const tier = d.avg != null && d.total ? mssScoreTier(d.avg) : null;
    return `<section class="tp-rtp-stats" aria-label="The ratings in numbers">
      ${st1('MSF average', d.total ? d.avg : null, tier ? tier.name : 'No ratings yet', true)}
      <div class="tp-rtp-stat"><small>Ratings</small><b>${d.total.toLocaleString()}</b><span>${d.hidden ? `${d.hidden} private` : 'All shown'}</span></div>
      ${st1('You', mine ? score(mine) : null, mine ? 'Your score' : 'Not rated yet')}
      ${st1('Friends', fr.avg, fr.n ? `${fr.n} friend${fr.n === 1 ? '' : 's'}` : 'None yet')}
      ${st1('Highest', sc.length ? sc[sc.length - 1] : null, 'Top score')}
      ${st1('Lowest', sc.length ? sc[0] : null, 'Bottom score')}
      ${st1('Middle', mid, 'Median score')}
    </section>`;
  }
  // how many sit in each tier (of the ratings you can see)
  function tiersHTML(d) {
    const by = {}; d.rows.forEach(e => { const t = mssScoreTier(score(e)); if (t) by[t.key] = (by[t.key] || 0) + 1; });
    const max = Math.max(1, ...Object.values(by));
    return `<section class="tv-sec tp-rtp-tiers" aria-labelledby="tpRtTierH">
      <div class="tv-sec-h"><h3 id="tpRtTierH">By tier</h3></div>
      <ul>${MSS_TIERS.map(t => { const n = by[t.key] || 0; return `<li class="st-${t.key}${n ? '' : ' is-empty'}">
        <span class="tp-rtp-tn">${esc(t.name)}</span><span class="tp-rtp-bar" aria-hidden="true"><i style="width:${Math.round(n / max * 100)}%"></i></span><b>${n}</b></li>`; }).join('')}</ul>
      <p class="tp-rt-src">Of the ${d.rows.length.toLocaleString()} rating${d.rows.length === 1 ? '' : 's'} you can see</p>
    </section>`;
  }
  const plain = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/[*_~`#>]+/g, '').replace(/\s+/g, ' ').trim();
  // a rating as a full row: rank, who, their note's opening (spoilers stay hidden), how far from the average, the score
  function rowHTML(e, d) {
    const p = e._p || {}, name = p.username || 'member', s = score(e), mine = d.me && e.user_id === d.me, friend = d.friends.has(e.user_id);
    const av = safeURL(p.avatar_url), date = e.completed_date ? MSSNote.date(e.completed_date, true) : '';
    const disp = p.display_name && p.display_name !== p.username ? p.display_name : '@' + name;
    const can = typeof MSSViews !== 'undefined', diff = d.avg != null ? s - d.avg : null;
    const note = hasNote(e) ? (mssIsSpoiler(e) && !mine ? `<p class="tp-rtr-note is-spoiler">${mssSpoilerTag(e)} <span>Their note has spoilers — open it to read</span></p>`
      : `<p class="tp-rtr-note">${icon('notebook', 13)}<span>${esc(plain(e.notes).slice(0, 220))}</span></p>`) : '';
    const label = `Open ${mine ? 'your' : '@' + name + '’s'} rating, ${two(s)}${hasNote(e) ? ', with a note' : ''}`;
    const tag = mine ? '<i class="tp-rt-tag is-you">You</i>' : friend ? '<i class="tp-rt-tag">Friend</i>' : '';
    return `<li class="tp-rtr${mine ? ' is-you' : friend ? ' is-friend' : ''}${can ? ' is-open' : ''}">
      ${can ? `<button type="button" class="tp-rt-hit" data-rt="open" data-id="${esc(e.id)}" aria-label="${esc(label)}"></button>` : ''}
      <span class="tp-rtr-rank" title="Rank by score">#${d.rank[e.id]}</span>
      <div class="tp-rtr-main">
        <div class="tp-rtr-top">${mssProfileLinkHTML({ id: e.user_id, username: p.username }, `<span class="tv-av">${av ? `<img src="${av}" alt="" loading="lazy">` : esc(name[0].toUpperCase())}</span><span class="tp-rt-who"><b>${esc(disp)}</b><small>${disp !== '@' + name ? '@' + esc(name) + ' · ' : ''}${esc(e.status === 'ongoing' ? 'To Be Continued' : 'Watched')}${date ? ' · ' + esc(date) : ''}</small></span>`)}${tag}</div>
        ${note}
      </div>
      <div class="tp-rtr-score">
        <b class="tp-rt-badge${mssTierCls(s)}" aria-hidden="true">${two(s)}</b>
        ${diff != null && d.total > 1 ? `<small class="tp-rtr-diff">${Math.abs(diff) < 0.005 ? 'On the average' : `${diff > 0 ? '+' : '−'}${Math.abs(diff).toFixed(2)} vs MSF`}</small>` : ''}
      </div></li>`;
  }

  /* ── every rating: score cards. The card opens their rating (the side panel, with a button to their
     profile); the photo and name are a link straight to the profile. ── */
  function cardHTML(e, d) {
    const p = e._p || {}, name = p.username || 'member', s = score(e), mine = d.me && e.user_id === d.me, friend = d.friends.has(e.user_id);
    const av = safeURL(p.avatar_url), date = e.completed_date ? MSSNote.date(e.completed_date, true) : '';
    const disp = p.display_name && p.display_name !== p.username ? p.display_name : '@' + name;
    const can = typeof MSSViews !== 'undefined';
    const label = `Open ${mine ? 'your' : '@' + name + '’s'} rating, ${two(s)}${hasNote(e) ? ', with a note' : ''}`;
    const tag = mine ? '<i class="tp-rt-tag is-you">You</i>' : friend ? '<i class="tp-rt-tag">Friend</i>' : '';
    return `<li class="tp-rt-card${mine ? ' is-you' : friend ? ' is-friend' : ''}${can ? ' is-open' : ''}">
      ${can ? `<button type="button" class="tp-rt-hit" data-rt="open" data-id="${esc(e.id)}" aria-label="${esc(label)}"></button>` : ''}
      ${mssProfileLinkHTML({ id: e.user_id, username: p.username }, `<span class="tv-av">${av ? `<img src="${av}" alt="" loading="lazy">` : esc(name[0].toUpperCase())}</span><span class="tp-rt-who"><b>${esc(disp)}</b><small>${esc(e.status === 'ongoing' ? 'To Be Continued' : 'Watched')}${date ? ' · ' + esc(date) : ''}</small></span>`)}
      ${tag}${hasNote(e) ? `<span class="tp-rt-hasnote" title="Wrote a note" aria-hidden="true">${icon('notebook', 14)}</span>` : ''}
      <b class="tp-rt-badge${mssTierCls(s)}"${can ? ' aria-hidden="true"' : ` role="img" aria-label="${esc((mine ? 'Your' : '@' + name + '’s') + ' score ' + two(s))}"`}>${two(s)}</b></li>`;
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
    if (f === 'who') return [['all', 'Everyone', 'users', n(c('all'))], ['friends', 'Friends', 'heart', n(c('friends'))], ['notes', 'With a note', 'notebook', n(c('notes'))],
      ...(st.q.type === 'movie' ? [] : [['going', 'Still watching', 'play', n(c('going'))]])].filter(o => o[0] === 'all' || o[0] === st.who || c(o[0]));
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
    if (!d.rows.length) return `<section class="tv-sec tp-rt-all">${d.hidden
      ? mssEmpty({ compact: true, art: 'watched', title: 'Ratings are private', text: 'Everyone who rated this keeps it to themselves or their friends, so only the counts show.' })
      : mssEmpty({ compact: true, art: 'watched', title: 'No MSF ratings yet', text: 'Nobody on MyScreenFolio has scored this one. Rate it and be the first.' })}</section>`;
    const search = st.full && d.rows.length > 1 ? `<label class="tp-rtp-search">${icon('search', 15)}<span class="sr-only">Find a member</span>
      <input type="search" placeholder="Find a member" autocomplete="off" value="${esc(st.qs || '')}" data-rt-search></label>` : '';
    return `<section class="tv-sec tp-rt-all"><div class="tp-comm-h"><h3>${st.full ? 'Every rating' : 'Ratings'} <span>${d.rows.length.toLocaleString()}</span></h3>${search}</div>
      ${filtersHTML(d)}<div class="tp-rt-body">${gridHTML(d)}</div></section>`;
  }

  // Community: the ratings (70%) beside the MSF score (30%) — a sneak peek.
  // The Ratings page: the numbers across the top, then every rating as a full row beside the MSF score and the tiers.
  const html = d => st.full
    ? `<div class="tp-rtp">${d.rows.length || d.total ? statsHTML(d) : ''}<div class="tp-rtp-cols">${allHTML(d)}<aside class="tp-rtp-side">${summaryHTML(d)}${d.rows.length ? tiersHTML(d) : ''}</aside></div></div>`
    : `<div class="tp-rt">${allHTML(d)}${summaryHTML(d)}</div>`;
  const redraw = () => { st.el.querySelector('.tp-rt-body').innerHTML = gridHTML(st.d); fit(); };

  function onClick(ev) {
    if (!st.d) return;
    const b = ev.target.closest('[data-rt]'); if (!b) return;
    const k = b.dataset.rt;
    if (k === 'pick') pickOpen(b);
    else if (k === 'page' || k === 'less') {
      st.n = k === 'page' ? st.n + PAGE : PAGE; redraw();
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
      el.addEventListener('input', ev => { if (ev.target.matches?.('[data-rt-search]')) { st.qs = ev.target.value; st.n = PAGE; redraw(); } });
    }
    try {
      st.d = await load(q);
      el.innerHTML = html(st.d);
      fit();
      if (!st.full && typeof ResizeObserver === 'function') { ro?.disconnect(); ro = new ResizeObserver(() => fit()); ro.observe(el); }
      o.onCount?.(st.d.total);
    } catch (err) {
      console.error('MSF ratings:', err);
      el.innerHTML = mssEmpty({ compact: true, art: 'watched', title: 'Couldn’t load the ratings', text: 'Try again in a moment.' });
    }
  }

  return { load, mount };
})();
