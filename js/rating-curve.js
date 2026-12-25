/* ═══════════════════════════════════════════════════════════════
   rating-curve.js — the Ratings curve (Oct 24, 2026)

   Under the side stats on a profile's Overview (yours and a friend's):
   11 columns, one per point — 0–0.99 · 1–1.99 · … · 9–9.99 · 10 (owner, 24 Dec 2026; were half points), each in its score
   level's colour with its number of titles on top —
   each bar as tall as how many watched titles scored there. The biggest
   fills its column once it has FILL+, otherwise they all stay short.
   Hover / focus a bar → it lights up and the header reads "8–8.99 · ★ 46";
   click → ratings.html with every title in that range (a list page with the
   curve on top, that bar marked). On touch screens the first tap shows the
   count, a second tap on the same bar opens it.

   Counts only what's watched and scored (Watched + To Be Continued) —
   dropped titles' scores never count (071), and someone else's hidden
   titles never reach the page in the first place (073).

     MSSCurve.RANGES            [{ key: '8-9', lo: 8, to: '8.99', label: '8–8.99' }, …]
     MSSCurve.rated(entries)    the titles the curve counts
     MSSCurve.of(entry)         its range key ('8-9') or null
     MSSCurve.find(key)         the range for an address's key; an old half-point one ('8.5-9') → the point it's in
     MSSCurve.html(entries, o)  the curve — o = { user: id (someone else's) | null (yours),
                                current: '8-9' (ratings.html: that bar marked + read out) }
     MSSCurve.fromCounts(b, o)  the MSF breakdown (title, season and episode pages), the same 11 bars (25 Dec 2026):
                                b = get_rating_breakdown's row (or null: "Not enough ratings yet"), or { total, avg_score,
                                points } with points from MSSCurve.points; o = { title }. Counts only: the bars read out
                                their count, no lists.
     MSSCurve.points(buckets, seen)  the breakdown's half points → the 11 bars: { n: [11 counts], tens } (see the function)
     MSSCurve.series(items, o)  the same bars for a season, episode by episode (season.html): one bar per item in its score's colour, as tall as
                                its score (from a point under the season's lowest up to 10) — items = [{ n, v, href, say, label, on }], o = { title, rest }. Hover / focus
                                reads it out; a bar opens its episode (touch: the first tap reads, the second opens).
     MSSCurve.open(q)           the breakdown side panel L / full page (get_rating_breakdown): q = { kind, tmdbId, type,
                                season, episode, title, heading, sub }. kind 'title' → that title page's Ratings tab
                                (title-raters.js: everyone who rated it that you may see, the average and this graph)

   Requires config.js (liveScore, escHTML, icon, MSSDialog) and, for the popup, db.js (sb).
   Styles: style.css "Ratings curve" and "MSF breakdown".
═══════════════════════════════════════════════════════════════ */
const MSSCurve = (() => {
  const FILL = 12;   // a range needs this many titles before its bar reaches the top
  // a bar per point, and a perfect 10 has its own
  const RANGES = [...Array.from({ length: 10 }, (_, lo) => ({ key: `${lo}-${lo + 1}`, lo, to: `${lo}.99`, label: `${lo}–${lo}.99` })), { key: '10', lo: 10, to: '10', label: '10' }];
  const at = v => Math.max(0, Math.min(10, Math.floor(Number(Number(v).toFixed(2)))));   // which bar a score is in, as it's shown: 9.996 reads 10.00, so it's a 10
  const rated = entries => (entries || []).filter(e => (e.status === 'completed' || e.status === 'ongoing') && liveScore(e) != null);
  function of(e) {
    const s = Number(liveScore(e));
    return isFinite(s) ? RANGES[at(s)].key : null;
  }
  const find = key => { const lo = parseFloat(key); return RANGES.find(r => r.key === key) || (lo >= 0 && lo <= 10 ? RANGES[Math.floor(lo)] : null); };
  const href = (key, user) => `ratings.html?range=${key}${user ? `&user=${encodeURIComponent(user)}` : ''}`;
  const plural = (n, unit = 'title') => `${n.toLocaleString()} ${n === 1 ? unit : unit + 's'}`;
  const events = `onmouseenter="MSSCurve._show(this)" onfocus="MSSCurve._show(this)" onmouseleave="MSSCurve._leave(this)" onblur="MSSCurve._leave(this)"`;

  // The 11 bars from counts n = { '8-9': 12, … }. o.href(key) → each bar opens its list (the profile);
  // without it a bar is a button that just reads out its count (the MSF breakdown). o.top: the count that fills a column.
  function plotHTML(n, o) {
    // The tallest bar fills its column only once there's enough to fill it: with fewer than
    // FILL in any range the bars stay short, just taller than each other (like Letterboxd).
    const top = o.top || Math.max(FILL, ...RANGES.map(r => n[r.key] || 0));
    return RANGES.map(r => {
      // --k = the bar's share of the column; the CSS turns it into pixels (no % heights — Safari drew them below the line)
      const c = n[r.key] || 0, k = c ? Math.max(0.05, c / top) : 0, on = r.key === o.current;
      const name = o.names?.[r.key] || r.label, label = `${name}: ${plural(c, o.unit)}`, cls = `rc-col${on ? ' rc-on' : ''}${c ? mssTierCls(r.lo) : ' rc-empty'}`;
      const say = `data-say="${name} · ★ ${c.toLocaleString()}"`, style = `style="--k:${k.toFixed(3)}"`;
      const num = c < 1000 ? c : (c / 1000).toFixed(1) + 'k';
      const inner = `${c ? `<span class="rc-num" aria-hidden="true">${num}</span>` : ''}<span class="rc-bar"></span>`;
      if (!o.href) return `<button type="button" class="${cls}"${c ? '' : ' tabindex="-1"'} ${style} ${say} aria-label="${label}" ${events} onclick="MSSCurve._show(this)">${inner}</button>`;
      return c && !on
        ? `<a class="${cls}" ${style} href="${o.href(r.key)}" ${say} aria-label="${label} — see them" ${events} onclick="return MSSCurve._tap(event, this)">${inner}</a>`
        : `<span class="${cls}" ${style} ${say} role="img" aria-label="${label}${on ? ' (showing)' : ''}">${inner}</span>`;
    }).join('');
  }
  const boxHTML = (cls, title, rest, body) => `<div class="rc-box${cls}">
      <div class="rc-head"><span class="rc-title">${escHTML(title)}</span><span class="rc-total" data-rest="${escHTML(rest)}" aria-live="polite">${escHTML(rest)}</span></div>
      ${body}
    </div>`;
  const chartHTML = (n, o) => `<div class="rc-plot rc-pts">${plotHTML(n, o)}</div>
        <div class="rc-axis rc-axis-pts" aria-hidden="true">${RANGES.map(r => `<span>${r.lo}</span>`).join('')}</div>`;

  function html(entries, o = {}) {
    const list = rated(entries), n = {};
    list.forEach(e => { const k = of(e); if (k) n[k] = (n[k] || 0) + 1; });
    const cur = RANGES.find(r => r.key === o.current);
    const rest = cur ? `${cur.label} · ★ ${(n[cur.key] || 0).toLocaleString()}` : plural(list.length);   // what the header says when nothing's hovered
    return boxHTML(cur ? ' rc-here' : '', 'Ratings', rest, list.length
      ? chartHTML(n, { current: o.current, href: key => href(key, o.user) })
      : `<div class="rc-none">${o.user ? 'No scores yet.' : 'No scores yet — rate a watched title and it shows up here.'}</div>`);
  }
  /* The MSF breakdown (get_rating_breakdown, 107 + 198): b = { total, avg_score, buckets } or null (under 2 ratings).
     The profile's chart (owner, 25 Dec 2026: "every curve … the new one that we have in profile"; was 20 half-point bars), but the
     tallest bar always fills its column: a title often has only a few ratings. o.few: the number of ratings when b is null (0 → none yet).

     points(): the database counts by half points (20 numbers) and, once sql/198 has run, adds a 21st — how many of the last half are
     a perfect 10. Two halves make a point. Without that 21st number a 10 can't be told from a 9.5, so the last ones stay in the 9 bar and it
     says "9–10" (tens: false). seen = the ratings on this page, [{ saved, shown }]: the database counts a title's score as it was saved,
     to one decimal (7.96 → 8.0), so each one we can see moves to the bar of the score that's shown. */
  function points(buckets, seen = []) {
    const n = Array(11).fill(0), b = (buckets || []).map(x => Number(x) || 0), known = b.length > 20;
    if (!buckets) { seen.forEach(s => n[at(s.shown)]++); return { n, tens: true }; }
    b.slice(0, 20).forEach((c, i) => { n[i >> 1] += c; });
    if (known) { const t = Math.min(b[20], n[9]); n[9] -= t; n[10] = t; }
    let blur = known ? 0 : b[19] || 0;                              // could be 10s: the last half, minus the ones we can see
    seen.forEach(s => {
      const from = known ? at(s.saved) : Math.min(9, at(s.saved));
      if (!known && Number(s.saved) >= 9.5) blur--;
      if (n[from] > 0) { n[from]--; n[at(s.shown)]++; }
    });
    return { n, tens: blur <= 0 };
  }
  function fromCounts(b, o = {}) {
    const title = o.title || 'MSF ratings';
    if (!b) {
      const few = Number(o.few);
      const msg = few === 0 ? 'No MSF ratings yet.' : few === 1 ? '1 rating so far. The graph shows once 2 people have rated.' : 'Not enough ratings yet. It shows once 2 people have rated.';
      return boxHTML(' rc-msf', title, few === 1 ? '1 rating' : '', `<div class="rc-none">${msg}</div>`);
    }
    const p = b.points || points(b.buckets), n = Object.fromEntries(RANGES.map((r, i) => [r.key, p.n[i]]));
    return boxHTML(' rc-msf', title, `★ ${Number(b.avg_score).toFixed(2)} · ${plural(Number(b.total), 'rating')}`,
      chartHTML(n, { unit: 'rating', top: Math.max(1, ...p.n), names: p.tens ? null : { '9-10': '9–10' } }));
  }

  // A season, episode by episode: a bar per episode (its score out of 10), in its score level's colour like every other curve (25 Dec 2026).
  // Up to 13 episodes: each score on top and each episode under it; more: only the peak's (`on`) score, and first · middle · last
  function series(items, o = {}) {
    const n = items.length, mid = Math.ceil(n / 2), few = n <= 13, no = i => items[i].n ?? i + 1;
    // scores in one season sit close together: the bars start a point under its lowest, so the differences show
    const vs = items.map(it => it.v).filter(v => v != null), lo = vs.length ? Math.max(0, Math.floor(Math.min(...vs)) - 1) : 0;
    const bars = items.map(it => {
      const k = it.v == null ? 0 : Math.max(0.05, Math.min(1, (it.v - lo) / (10 - lo))), cls = `rc-col${it.on ? ' rc-on' : ''}${it.v == null ? ' rc-empty' : mssTierCls(it.v)}`;
      return `<a class="${cls}" style="--k:${k.toFixed(3)}" href="${it.href}" data-say="${escHTML(it.say)}" aria-label="${escHTML(it.label)}" ${events} onclick="return MSSCurve._tap(event, this)">${it.v != null && (few || it.on) ? `<span class="rc-num" aria-hidden="true">${mssR1(it.v)}</span>` : ''}<span class="rc-bar"></span></a>`;
    }).join('');
    // first and last under their bars; the middle one only when there is a middle bar (an odd count)
    const E = i => `<span>E${no(i)}</span>`, axis = few ? items.map((_, i) => E(i)).join('') : n % 2 ? E(0) + E(mid - 1) + E(n - 1) : E(0) + E(n - 1);
    const cols = `style="grid-template-columns:repeat(${n},minmax(0,1fr));gap:${few ? 4 : n <= 30 ? 2 : n <= 80 ? 1 : 0}px"`;
    return boxHTML(' rc-series', o.title || '', o.rest || '', `<div class="rc-plot rc-pts" ${cols}>${bars}</div><div class="rc-axis rc-axis-pts${few ? '' : ' is-ends'}"${few ? ' ' + cols : ''} aria-hidden="true">${axis}</div>`);
  }
  // The header reads out the bar you're on (it lights up); back to the total when you leave it
  function show(el) {
    const box = el.closest('.rc-box');
    box.querySelectorAll('.rc-sel').forEach(c => { if (c !== el) c.classList.remove('rc-sel', 'rc-shown'); });
    el.classList.add('rc-sel');
    box.querySelector('.rc-total').textContent = el.dataset.say;
  }
  function leave(el) {
    if (el.classList.contains('rc-shown')) return;              // tapped on a touch screen: stays until another bar
    el.classList.remove('rc-sel');
    const out = el.closest('.rc-box').querySelector('.rc-total');
    out.textContent = out.dataset.rest;
  }
  // Touch screens: the first tap on a bar shows its count, a second tap opens it
  function tap(ev, el) {
    if (!matchMedia('(hover: none)').matches || el.classList.contains('rc-shown')) return true;
    ev.preventDefault();
    show(el);
    el.classList.add('rc-shown');
    return false;
  }
  /* The breakdown popup: tapping the MSF score on a title, season or episode page.
       q = { kind: 'title' | 'season' | 'episode', tmdbId, type ('movie' | 'tv'), season, episode,
             title (for older entries not linked to TMDB), heading, sub } */
  async function open(q) {
    // a title: its page's Ratings tab (who rated it, the average and the graph — title-raters.js)
    if (q.kind === 'title' && q.tmdbId) {
      location.href = `title.html?type=${q.type === 'movie' ? 'movie' : 'tv'}&id=${encodeURIComponent(q.tmdbId)}&tab=ratings`;
      return;
    }
    await mssLoadScript('js/panel.js');
    const h = MSSPanel.open({ size: 'L', kind: 'title', backdrop: q.tmdbId ? { type: q.type || 'tv', id: q.tmdbId } : null,
      title: q.heading || '', subtitle: ['MyScreenFolio rating', q.sub].filter(Boolean).join(' · '),
      body: `<div class="mss-msf-body"><div class="rc-box rc-msf skel" style="height:150px" aria-hidden="true"></div></div>
        <p class="lyr-hint mss-msf-note">${icon('lock', 12)} Counts only: who rated and their scores stay private. TMDB’s score isn’t part of it.</p>` });
    const body = h.body.querySelector('.mss-msf-body');
    try {
      const { data, error } = await sb.rpc('get_rating_breakdown', { p_kind: q.kind, p_tmdb_id: Number(q.tmdbId), p_tmdb_type: q.type || 'tv',
        p_season: q.season ?? null, p_episode: q.episode ?? null, p_title: q.title || null });
      if (error) throw error;
      body.innerHTML = fromCounts(data?.[0] || null);
    } catch (err) {
      console.error('MSF breakdown:', err);
      body.innerHTML = `<div class="rc-box rc-msf"><div class="rc-none">Couldn’t load the breakdown. Try again in a moment.</div></div>`;
    }
  }

  return { RANGES, rated, of, find, html, fromCounts, points, series, open, _show: show, _leave: leave, _tap: tap };
})();
