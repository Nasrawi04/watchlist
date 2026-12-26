/* ══════════════════════════════════════════════════════════════
   export-image.js — the Export Studio's shareable images (MSSImage). Redesigned Dec 2026 on Create Card's
   system (create-card.js) so every image MSF makes looks like one family:
     · Looks — Create Card's Dark · Light · Cinematic (_ccLook): the lead title's backdrop across the top, fading into
       the card, and the headings, tags and (Cinematic) the whole card in that picture's colour (_ccBackground).
     · Type  — the eyebrow (Manrope 700, spaced, green), titles in Oswald, numbers in Bebas Neue; section heads are
       the Ratings card's (label · rule · count); scores in their tier's colour, the Edit page's ring (_ccRing).
     · Footer — Create Card's: your photo and @username, the MSF mark (_ccFooter_draw).
   The images (story 1080 × 1920, square 1080 × 1080):
     top 10 · story   your no. 1 large (poster, title, details, genres, ring), then no. 2–10 as ranked rows,
                      then what they have in common: average · top genre · released
     top 10 · square  the header with the average's ring, then a 5 × 2 poster grid with rank tabs, titles and scores
     taste            your Entertainment identity (mssIdentity — the profile's own card), the numbers, your highest
                      rated, the genres you score highest, the categories you're kindest / toughest on, the spread
                      (the square keeps what fits)
     year (story)     overview — the year, the numbers, highlights, your no. 1 · top — your top 5 like the top 10 ·
                      months — month by month, the genres, the first and the last
   Sections that don't fit leave, least important first (stack), so nothing is ever cut off mid-way; missing posters,
   backdrops, photos and stats are left out or drawn as the title's letter — never made up.

   MSSImage.draw(canvas, job) → Promise<boolean (false if a newer draw started)>
     job = { size: 'story' | 'square', theme: 'dark' | 'light' | 'backdrop', title, kicker, entries (≤ 10),
             who: { username, avatar_url }, anon, taste (MSSTaste.compute) + identity (mssIdentity),
             year (MSSYear.compute) + slide ('overview' | 'top' | 'months') — story only }
   MSSImage.MAX = 10
   Requires config.js (mssFontsReady, safeURL, CAT_META, mssScoreTier, MSSBackdrop), export.js (MSSPdf),
   create-card.js (_ccLook and its drawing helpers — loaded here when it isn't on the page yet).
══════════════════════════════════════════════════════════════ */
const MSSImage = (() => {
  const MAX = 10;
  const MAN = '"Manrope", Arial, sans-serif', OSW = '"Oswald", Georgia, serif', BEB = '"Bebas Neue", Arial, sans-serif';   // = CC_MAN / CC_OSW / CC_BEB
  // the sizes, in Create Card's terms (CC_SIZES): T scales every measure below, M the side margin
  const SIZES = {
    story:  { key: 'imgStory',  W: 1080, H: 1920, px: 1, T: 1,    M: 72, top: 112, bottom: 64 },
    square: { key: 'imgSquare', W: 1080, H: 1080, px: 1, T: 0.82, M: 60, top: 64,  bottom: 44 },
  };
  const imgs = new Map();   // url → Promise<HTMLImageElement | null>, kept for the session
  function load(url) {
    if (!url) return Promise.resolve(null);
    if (!imgs.has(url)) imgs.set(url, new Promise(res => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      const t = setTimeout(() => res(null), 8000);
      im.onload = () => { clearTimeout(t); res(im); };
      // a copy the browser cached without CORS fails at once: ask again past the cache (as Create Card does)
      im.onerror = () => { const im2 = new Image(); im2.crossOrigin = 'anonymous'; im2.onload = () => { clearTimeout(t); res(im2); }; im2.onerror = () => { clearTimeout(t); res(null); };
        im2.src = url + (url.includes('?') ? '&' : '?') + '_cb=' + Date.now(); };
      im.src = url;
    }));
    return imgs.get(url);
  }
  const poster = (u, size = 'w342') => u && /^https?:/.test(u) ? String(u).replace(/\/(w\d+|original)\//, `/${size}/`) : '';
  let token = 0;

  /* ── small helpers ── */
  const two = v => Number(v).toFixed(2);
  const num = n => Number(n || 0).toLocaleString('en-GB');
  const scoreOf = e => MSSPdf.kindOf(e) === 'watched' ? MSSPdf.score(e) : null;
  const yearOf = e => e?.year ? String(e.year).slice(0, 4) : '';
  const typeOf = e => (typeof CAT_META !== 'undefined' && CAT_META?.[e.cat]?.singular) || '';
  const genresOf = e => typeof mssGenreList === 'function' ? mssGenreList(e.genres || []) : (e.genres || []);
  const isMovie = e => e.cat === 'movies' || e.ratings?._media_type === 'movie';
  function runtime(e) { const m = (Number(e.runtime_h) || 0) * 60 + (Number(e.runtime_m) || 0); return m ? `${Math.floor(m / 60) ? Math.floor(m / 60) + 'h ' : ''}${m % 60 ? m % 60 + 'm' : ''}`.trim() : ''; }
  function metaOf(e, long) {
    const eps = Number(e.total_eps) || 0;
    return [typeOf(e), yearOf(e), long ? (isMovie(e) ? runtime(e) : eps ? `${eps} ${eps === 1 ? 'episode' : 'episodes'}` : '') : ''].filter(Boolean).join('  ·  ');
  }
  function statusText(e) { const k = MSSPdf.kindOf(e);
    if (k === 'watching') { const p = MSSPdf.progress(e); return p && p.pct ? `${Math.round(p.pct * 100)}% watched` : 'Watching'; }
    return k === 'watchlist' ? 'On the watchlist' : k === 'watched' ? 'Not rated' : ''; }
  const dayOf = d => { const t = d ? new Date(String(d).slice(0, 10) + 'T12:00:00') : null; return t && !isNaN(t) ? t.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : ''; };
  const monthName = m => new Date(2000, m, 1).toLocaleDateString('en-GB', { month: 'long' });
  const ink = (v, S) => _ccTier(v, S).ink;
  // the most common genre in a list (counted once per title) → { name, n } | null
  function topGenre(list) {
    const c = {}; list.forEach(e => new Set(genresOf(e)).forEach(g => { c[g] = (c[g] || 0) + 1; }));
    const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
    return best ? { name: best[0], n: best[1] } : null;
  }

  // The site's rank tab (.cg-rank-badge): flush in the poster's top-left corner, gold / silver / bronze for 1–3, green after
  const RANK = [['#fbe7a1', '#e0b44a', '#b8861d', '#8f6612', '#3a2800'], ['#ffffff', '#d5dde3', '#a3afb8', '#7d8993', '#1d2830'],
    ['#f6c39a', '#d08a55', '#a8622f', '#7c4420', '#fff8f0']];
  function rankTab(g, px, py, pr, n, h) {
    const c = RANK[n - 1], fs = Math.round(h * 0.6);
    g.save();
    g.font = `400 ${fs}px ${BEB}`;
    const w = Math.max(h, g.measureText(String(n)).width + h * 0.56);
    _rrect(g, px, py, 9999, 9999, pr); g.clip();   // follow the poster's corner
    const gr = g.createLinearGradient(px, py, px + w * 0.45, py + h);
    if (c) { gr.addColorStop(0, c[0]); gr.addColorStop(.4, c[1]); gr.addColorStop(.75, c[2]); gr.addColorStop(1, c[3]); }
    else { gr.addColorStop(0, '#2f7a3a'); gr.addColorStop(.6, '#1b4d22'); gr.addColorStop(1, '#133a18'); }
    g.fillStyle = gr;
    const br = h * 0.375;   // only the bottom-right corner is rounded
    g.beginPath(); g.moveTo(px, py); g.lineTo(px + w, py); g.lineTo(px + w, py + h - br); g.arcTo(px + w, py + h, px + w - br, py + h, br); g.lineTo(px, py + h); g.closePath(); g.fill();
    g.fillStyle = c ? c[4] : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(n), px + w / 2 - h * 0.02, py + h / 2 + fs * 0.06);
    g.restore();
  }

  /* ── building blocks (sizes are Create Card's, × Z.T) ── */
  // a poster: cropped to fill, rounded, a hairline edge; the lead one also gets Create Card's soft lift
  function posterAt(g, S, im, e, x, y, w, r, lift) {
    const h = w * 1.5;
    if (lift) { g.save(); g.shadowColor = S.shadow; g.shadowBlur = w * 0.18; g.shadowOffsetY = w * 0.06; g.fillStyle = S.track; _rrect(g, x, y, w, h, r); g.fill(); g.restore(); }
    g.save(); _rrect(g, x, y, w, h, r); g.clip();
    if (im) _ccCover(g, im, x, y, w, h, { x: 50, y: 50, z: 1 });
    else { g.fillStyle = S.track; g.fillRect(x, y, w, h); _ccTxt(g, String(e?.title || '?')[0].toUpperCase(), x + w / 2, y + h / 2 + w * 0.13, `600 ${w * 0.38}px ${OSW}`, S.link, 'center'); }
    g.restore();
    g.save(); g.strokeStyle = S.key === 'light' ? 'rgba(30,42,34,.16)' : 'rgba(243,238,220,.12)'; g.lineWidth = 1.5; _rrect(g, x, y, w, h, r); g.stroke(); g.restore();
    return h;
  }
  const eyebrow = (g, Z, S, t, x, y, col) => _ccTxt(g, String(t).toUpperCase(), x, y + 16 * Z.T, `700 ${16 * Z.T}px ${MAN}`, col || S.link, 'left', 3.2 * Z.T);
  // the Ratings card's section head: LABEL ——— count → its height
  function secHead(g, Z, S, label, right, x, y, w) {
    const k = Z.T, fs = 15 * k, f = `700 ${fs}px ${MAN}`, cf = `600 ${fs}px ${MAN}`, L = String(label).toUpperCase();
    const lw = _ccW(g, L, f, 3 * k), cw = right ? _ccW(g, right, cf) : 0;
    _ccTxt(g, L, x, y + fs, f, S.link, 'left', 3 * k);
    if (right) _ccTxt(g, right, x + w, y + fs, cf, S.muted, 'right');
    g.save(); g.strokeStyle = S.line; g.lineWidth = 1; g.beginPath(); g.moveTo(x + lw + 18 * k, y + fs * 0.62); g.lineTo(x + w - (right ? cw + 18 * k : 0), y + fs * 0.62); g.stroke(); g.restore();
    return SH(Z);
  }
  const SH = Z => 15 * Z.T + 28 * Z.T;
  // Create Card's genre tags → their height (0: none fitted)
  function chips(g, Z, S, list, x, y, maxW, draw = true) {
    const k = Z.T, f = `700 ${14 * k}px ${MAN}`, ph = 32 * k, px = 12 * k;
    let gx = x, any = false;
    list.filter(Boolean).forEach(l => {
      const L = String(l).toUpperCase(), gw = _ccW(g, L, f, 1.4 * k) + px * 2;
      if (gx + gw > x + maxW) return;
      any = true;
      if (draw) { g.fillStyle = S.brand; _rrect(g, gx, y, gw, ph, 6 * k); g.fill(); _ccTxt(g, L, gx + px, y + ph / 2 + 1, f, S.onBrand, 'left', 1.4 * k, 'middle'); }
      gx += gw + 8 * k;
    });
    return any ? ph : 0;
  }
  // a row of figures split by hairlines: [{ v, l, sc (a score: its tier colour), word (a word, not a number) }] → height
  function cells(g, Z, S, list, x, y, w, big, draw = true) {
    const k = Z.T, vh = (big ? 76 : 58) * k, h = vh + 40 * k;
    if (!draw) return h;
    const cw = w / list.length, lf = `700 ${14 * k}px ${MAN}`;
    list.forEach((c, i) => {
      const cx = x + i * cw + (i ? 26 * k : 0), avail = cw - (i ? 26 * k : 0) - 14 * k;
      if (i) { g.save(); g.strokeStyle = S.line; g.lineWidth = 1; g.beginPath(); g.moveTo(x + i * cw, y + 6 * k); g.lineTo(x + i * cw, y + h - 4 * k); g.stroke(); g.restore(); }
      const col = c.sc != null ? ink(c.sc, S) : S.head;
      if (c.word) { let fs = (big ? 42 : 32) * k, f = `600 ${fs}px ${OSW}`; while (_ccW(g, String(c.v), f) > avail && fs > 22 * k) { fs -= 2; f = `600 ${fs}px ${OSW}`; } _ccTxt(g, _ccFitText(g, String(c.v), f, avail), cx, y + vh * 0.82, f, col); }
      else { const f = `400 ${vh}px ${BEB}`; _ccTxt(g, _ccFitText(g, String(c.v), f, avail), cx, y + vh * 0.86, f, col); }
      _ccTxt(g, _ccFitText(g, String(c.l).toUpperCase(), lf, avail, 2.2 * k), cx, y + vh + 30 * k, lf, S.muted, 'left', 2.2 * k);
    });
    return h;
  }
  // name · bar · value (the Ratings card's bars): rows [{ name, f (0–1), v (text), sc (a score → its tier colour; else green) }] → height
  function bars(g, Z, S, rows, x, y, w, o = {}) {
    const k = Z.T, rh = (o.rowH || 58) * k, fs = (o.fs || 24) * k, vs = (o.vs || 36) * k, bh = 8 * k;
    const nf = `600 ${fs}px ${MAN}`, vf = `400 ${vs}px ${BEB}`, nameW = w * (o.name || 0.34), valW = _ccW(g, '10.00', vf);
    const bx = x + nameW + 20 * k, bw = w - nameW - 20 * k - valW - 22 * k;
    rows.forEach((r, i) => {
      const mid = y + i * rh + rh / 2, col = r.sc != null ? ink(r.sc, S) : S.link;
      _ccTxt(g, _ccFitText(g, r.name, nf, nameW), x, mid + fs * 0.36, nf, S.text);
      g.fillStyle = S.track; _rrect(g, bx, mid - bh / 2, bw, bh, bh / 2); g.fill();
      g.fillStyle = col; _rrect(g, bx, mid - bh / 2, Math.max(bh, bw * Math.max(0, Math.min(1, r.f))), bh, bh / 2); g.fill();
      _ccTxt(g, r.v, x + w, mid + vs * 0.36, vf, col, 'right');
    });
    return rows.length * rh;
  }
  // Sections down the card, y0 → y1: the most important first (lowest `drop`; 0 always stays), each kept if it still fits,
  // shown in their own order; then the spare room is shared between them (at most `most` each), so a sparse card
  // breathes and a full one never overflows
  function stack(list, y0, y1, gap, most) {
    const all = list.filter(s => s && s.h > 0), keep = new Set();
    const sum = set => [...set].reduce((a, s) => a + s.h, 0) + gap * Math.max(0, set.size - 1);
    [...all].sort((a, b) => (a.drop || 0) - (b.drop || 0)).forEach(s => { if (!s.drop || sum(new Set(keep).add(s)) <= y1 - y0) keep.add(s); });
    const secs = all.filter(s => keep.has(s)), total = () => sum(keep);
    const spare = Math.max(0, y1 - y0 - total()), extra = secs.length > 1 ? Math.min(most, spare / secs.length) : 0;
    let y = y0 + Math.min((spare - extra * (secs.length - 1)) * 0.35, most);
    secs.forEach(s => { s.draw(y); y += s.h + gap + extra; });
  }

  /* ── the lead title (the top 10's no. 1, the year's): poster, eyebrow, title, details, genres, the ring → height ── */
  function lead(g, Z, S, e, im, x, y, o, draw) {
    const k = Z.T, pw = o.pw * k, ph = pw * 1.5, v = scoreOf(e), d = v != null ? o.ring * k : 0, ringH = d ? d + 34 * k : 0;
    const tx = x + pw + 36 * k, tw = Z.W - Z.M - tx - (d ? d + 28 * k : 0);
    const text = (ty, on) => {
      let cy = ty;
      if (on) eyebrow(g, Z, S, o.eyebrow, tx, cy);
      cy += 16 * k + 22 * k;
      let fs = o.title * k, lines;
      for (;;) { lines = _ccWrapWords(g, e.title || 'Untitled', `600 ${fs}px ${OSW}`, tw); if (lines.length <= 2 || fs <= 40 * k) break; fs -= 2; }
      if (lines.length > 2) lines = [lines[0], _ccFitText(g, lines.slice(1).join(' '), `600 ${fs}px ${OSW}`, tw)];
      const lh = fs * 1.08;
      if (on) lines.forEach((l, i) => _ccTxt(g, l, tx, cy + lh * i + fs * 0.86, `600 ${fs}px ${OSW}`, S.head));
      cy += lh * lines.length + 12 * k;
      const meta = metaOf(e, true), mf = `500 ${22 * k}px ${MAN}`;
      if (meta) { if (on) _ccTxt(g, _ccFitText(g, meta, mf, tw), tx, cy + 22 * k, mf, S.text2); cy += 22 * k + 18 * k; }
      const ch = chips(g, Z, S, genresOf(e).slice(0, 3), tx, cy, tw, on);
      cy += ch || -18 * k;
      if (!d) { const st = statusText(e); if (st) { if (on) _ccTxt(g, st, tx, cy + 44 * k, `700 ${18 * k}px ${MAN}`, S.muted, 'left', 1 * k); cy += 44 * k; } }
      return cy - ty;
    };
    const th = text(0, false), h = Math.max(ph, th, ringH);
    if (!draw) return h;
    posterAt(g, S, im, e, x, y + h - ph, pw, 14 * k, true);
    text(y + h - th, true);
    if (d) {
      const cx = Z.W - Z.M - d / 2, cy = Math.min(Math.max(y + h - th / 2 - ringH / 2, y), y + h - ringH) + d / 2;
      _ccRing(g, cx, cy, d, v, S);
      _ccTxt(g, 'My score', cx, cy + d / 2 + 30 * k, `600 ${16 * k}px ${MAN}`, S.muted, 'center');
    }
    return h;
  }
  // a ranked row: the number, the poster, title + details, the ring (or where it's at) — a hairline under it
  function row(g, Z, S, e, im, rank, x, y, w, h, last) {
    const k = Z.T, pad = Math.min(12 * k, h * 0.09), ph = h - pad * 2, pw = ph / 1.5, rw = 70 * k;
    const rs = Math.min(64 * k, h * 0.56);
    _ccTxt(g, String(rank), x + rw / 2, y + h / 2 + rs * 0.36, `400 ${rs}px ${BEB}`, S.muted, 'center');
    posterAt(g, S, im, e, x + rw + 10 * k, y + pad, pw, 8 * k, false);
    const v = scoreOf(e), d = v != null ? Math.min(88 * k, h - 18 * k) : 0;
    const tx = x + rw + 10 * k + pw + 26 * k, tw = x + w - tx - (d ? d + 22 * k : 0);
    const ts = Math.min(34 * k, h * 0.3), tf = `600 ${ts}px ${OSW}`, mf = `500 ${Math.min(20 * k, h * 0.18)}px ${MAN}`, meta = metaOf(e);
    _ccTxt(g, _ccFitText(g, e.title || 'Untitled', tf, tw), tx, y + h / 2 + (meta ? -4 * k : ts * 0.36), tf, S.head);
    if (meta) _ccTxt(g, _ccFitText(g, meta, mf, tw), tx, y + h / 2 + 30 * k, mf, S.text2);
    if (d) _ccRing(g, x + w - d / 2, y + h / 2, d, v, S);
    else { const st = statusText(e); if (st) _ccTxt(g, st, x + w, y + h / 2 + 6 * k, `700 ${16 * k}px ${MAN}`, S.muted, 'right'); }
    if (!last) { g.save(); g.strokeStyle = S.line; g.lineWidth = 1; g.beginPath(); g.moveTo(x + rw + 10 * k, y + h); g.lineTo(x + w, y + h); g.stroke(); g.restore(); }
  }
  // the card's heading: eyebrow + title (Oswald, as big as fits) → the y under it
  function heading(g, Z, S, kicker, title, y, maxW, draw = true) {
    const k = Z.T;
    if (draw && kicker) eyebrow(g, Z, S, kicker, Z.M, y);
    let fs = (Z.H > Z.W ? 84 : 68) * k, f = `600 ${fs}px ${OSW}`;
    while (_ccW(g, title || '', f) > maxW && fs > 48 * k) { fs -= 2; f = `600 ${fs}px ${OSW}`; }
    const ty = y + (kicker ? 16 * k + 20 * k : 0) + fs * 0.86;
    if (draw) _ccTxt(g, _ccFitText(g, title || '', f, maxW), Z.M, ty, f, S.head);
    return ty + fs * 0.2;
  }

  /* ══ the cards ══ */
  // Top 10 / the year's top 5 (story): the no. 1 large, the rest as rows, what they share at the bottom
  function rankedStory(g, Z, S, A, list, pics, o) {
    const k = Z.T, W = Z.W, M = Z.M, n = list.length;
    let y = Z.top + (A.bd ? 30 * k : 0);
    // what they have in common (worked out first: the layout needs its height)
    const sc = list.map(scoreOf).filter(v => v != null), tg = topGenre(list), yrs = list.map(e => Number(yearOf(e))).filter(Boolean);
    const strip = o.strip ? o.strip.filter(Boolean) : [sc.length ? { v: two(sc.reduce((a, b) => a + b, 0) / sc.length), l: n === 1 ? 'My score' : 'Average score', sc: sc.reduce((a, b) => a + b, 0) / sc.length } : { v: n, l: n === 1 ? 'Title' : 'Titles' },
      tg && tg.n > 1 ? { v: tg.name, l: `Top genre · ${tg.n} of ${n}`, word: true } : null,
      yrs.length ? { v: Math.min(...yrs) === Math.max(...yrs) ? String(yrs[0]) : `${Math.min(...yrs)}–${Math.max(...yrs)}`, l: 'Released' } : null,
    ].filter(Boolean);
    const footLine = Z.H - Z.bottom - 84 * k;   // where _ccFooter_draw puts its rule
    const stripH = cells(g, Z, S, strip, M, 0, W - M * 2, false, false), stripTop = footLine - 44 * k - stripH, restEnd = stripTop - SH(Z) - 40 * k;
    const hy = heading(g, Z, S, o.kicker, o.title, y, W - M * 2, false);
    // a lone title: bigger, in the middle of the room; otherwise the no. 1 sits under the heading
    const lo = n === 1 ? { pw: 330, ring: 196, title: 70, eyebrow: o.leadEyebrow } : { pw: 236, ring: 164, title: 58, eyebrow: o.leadEyebrow };
    const lh = lead(g, Z, S, list[0], pics[0], M, 0, lo, false);
    const ly = n === 1 ? hy + 44 * k + Math.max(0, (restEnd - hy - 44 * k - lh) * 0.42) : hy + 44 * k;
    _ccBackground(g, A, Z, S, A.bd ? ly + lh + 200 * k : 0);
    heading(g, Z, S, o.kicker, o.title, y, W - M * 2, true);
    lead(g, Z, S, list[0], pics[0], M, ly, lo, true);
    _ccFooter_draw(g, A, Z, S, o.who);
    cells(g, Z, S, strip, M, stripTop, W - M * 2, false);
    secHead(g, Z, S, o.stripLabel, '', M, stripTop - SH(Z) - 6 * k, W - M * 2);
    // the rest, ranked (a short list gets taller rows)
    if (n > 1) {
      const top = ly + lh + 56 * k, rh = Math.min((n <= 5 ? 180 : 150) * k, (restEnd - top) / (n - 1));
      const y0 = top + Math.max(0, (restEnd - top - rh * (n - 1)) * 0.3);
      list.slice(1).forEach((e, i) => row(g, Z, S, e, pics[i + 1], i + 2, M, y0 + i * rh, W - M * 2, rh, i === n - 2));
    }
  }

  // Top 10 (square): the header with the average's ring, then the posters 5 × 2
  function rankedSquare(g, Z, S, A, list, pics, o) {
    const k = Z.T, W = Z.W, M = Z.M, n = list.length;
    const sc = list.map(scoreOf).filter(v => v != null), avg = sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : null;
    const d = avg != null ? 124 * k : 0, y = Z.top + (A.bd ? 20 * k : 0);
    const hy = heading(g, Z, S, o.kicker, o.title, y, W - M * 2 - (d ? d + 40 * k : 0), false);
    const cols = Math.min(5, Math.max(n, 1)), rows = Math.ceil(n / 5) || 1, gap = 22 * k, under = 66 * k;
    const gridTop = Math.max(hy, y + d + 34 * k) + 40 * k;
    _ccBackground(g, A, Z, S, A.bd ? gridTop + 160 * k : 0);
    heading(g, Z, S, o.kicker, o.title, y, W - M * 2 - (d ? d + 40 * k : 0), true);
    if (d) { const cx = W - M - d / 2, cy = y + d / 2; _ccRing(g, cx, cy, d, avg, S); _ccTxt(g, 'Average', cx, cy + d / 2 + 30 * k, `600 ${16 * k}px ${MAN}`, S.muted, 'center'); }
    const footY = _ccFooter_draw(g, A, Z, S, o.who);
    // fewer than 5: the posters grow (up to the room there is) and the grid sits in the middle of the space
    const cw = (W - M * 2 - gap * (Math.max(cols, 4) - 1)) / Math.max(cols, 4), rowGap = 26 * k, room = footY - 36 * k - gridTop;
    const cellH = (room - rowGap * (rows - 1)) / rows, ph = Math.min(cellH - under, cw * 1.5), pw = ph / 1.5;
    const x0 = M + (W - M * 2 - (cols * cw + (cols - 1) * gap)) / 2, y0 = gridTop + Math.max(0, room - rows * (ph + under) - (rows - 1) * rowGap) / 2;
    list.forEach((e, i) => {
      const c = i % 5, r = Math.floor(i / 5), cx = x0 + c * (cw + gap), cy = y0 + r * (ph + under + rowGap), px = cx + (cw - pw) / 2;
      posterAt(g, S, pics[i], e, px, cy, pw, 12 * k, false);
      rankTab(g, px, cy, 12 * k, i + 1, Math.round(pw * 0.24));
      const v = scoreOf(e), vf = `400 ${32 * k}px ${BEB}`, vw = v != null ? _ccW(g, two(v), vf) + 10 * k : 0;
      const tf = `600 ${22 * k}px ${OSW}`, ty = cy + ph + 32 * k;
      _ccTxt(g, _ccFitText(g, e.title || 'Untitled', tf, pw - vw), px, ty, tf, S.head);
      if (v != null) _ccTxt(g, two(v), px + pw, ty + 1 * k, vf, ink(v, S), 'right');
      const meta = v != null ? metaOf(e) : statusText(e) || metaOf(e);
      if (meta) _ccTxt(g, _ccFitText(g, meta, `500 ${16 * k}px ${MAN}`, pw), px, ty + 26 * k, `500 ${16 * k}px ${MAN}`, S.muted);
    });
  }

  // Taste: who you are as a viewer, then what your scores say
  function taste(g, Z, S, A, t, id, pics, o) {
    const k = Z.T, W = Z.W, M = Z.M, w = W - M * 2, story = Z.H > Z.W;
    const y = Z.top + (A.bd ? 30 * k : 0), hy = heading(g, Z, S, o.kicker, o.title, y, w, false);
    // identity: the profile's card (mssIdentity) — under 10 watched titles, how you score instead (MSSTaste)
    const named = id && id.name;
    const idName = named ? id.name : mssScorerTone(t.avg), idWhy = named ? id.why : `An average of ${two(t.avg)} across ${num(t.rated)} rated ${t.rated === 1 ? 'title' : 'titles'}`;
    const tags = named ? [id.tone, id.lean, ...id.tags.map(x => [x.g, x.pct != null ? `${x.pct}%` : '', x.avg != null ? `★ ${two(x.avg)}` : ''].filter(Boolean).join(' '))] : [];
    const idTop = hy + 46 * k, nf0 = (story ? 96 : 70) * k;
    let nfs = nf0, nf = `600 ${nfs}px ${OSW}`;
    while (_ccW(g, idName, nf) > w && nfs > 48 * k) { nfs -= 2; nf = `600 ${nfs}px ${OSW}`; }
    const wf = `500 ${(story ? 26 : 23) * k}px ${MAN}`, whyLines = _ccWrapWords(g, idWhy, wf, w).slice(0, story ? 2 : 1);
    const idH = 16 * k + 24 * k + nfs * 1.02 + whyLines.length * 38 * k + (tags.length ? 22 * k + 32 * k : 0);
    _ccBackground(g, A, Z, S, A.bd ? idTop + idH + (story ? 160 : 90) * k : 0);
    heading(g, Z, S, o.kicker, o.title, y, w, true);
    let iy = idTop;
    eyebrow(g, Z, S, named ? 'Entertainment identity' : 'How I score', M, iy); iy += 16 * k + 24 * k;
    _ccTxt(g, idName, M, iy + nfs * 0.86, nf, S.head); iy += nfs * 1.02;
    whyLines.forEach((l, i) => _ccTxt(g, i === whyLines.length - 1 ? _ccFitText(g, l, wf, w) : l, M, iy + 30 * k + i * 38 * k, wf, S.text2));
    iy += whyLines.length * 38 * k;
    if (tags.length) chips(g, Z, S, tags, M, iy + 22 * k, w);
    const footY = _ccFooter_draw(g, A, Z, S, o.who);

    const secs = [];
    // the numbers
    const fig = [{ v: num(t.rated), l: 'Titles rated' }, { v: two(t.avg), l: 'Average', sc: t.avg }, { v: two(t.median), l: 'Median', sc: t.median }];
    if (t.hours) fig.push({ v: num(t.hours), l: 'Hours watched' });
    else if (t.favDecade) fig.push({ v: t.favDecade.name, l: 'Favourite decade', word: true });
    secs.push({ h: cells(g, Z, S, fig, M, 0, w, story, false), drop: 0, draw: yy => cells(g, Z, S, fig, M, yy, w, story) });
    // your highest rated, as posters
    const tops = t.top.slice(0, 5);
    if (tops.length >= 3) {
      const gap = 18 * k, pw = (w - gap * 4) / 5, ph = pw * 1.5, h = SH(Z) + ph + 44 * k;
      secs.push({ h, drop: 3, draw: yy => {
        secHead(g, Z, S, 'My highest rated', '', M, yy, w);
        tops.forEach((x, i) => {
          const px = M + i * (pw + gap), py = yy + SH(Z);
          posterAt(g, S, pics[i], x.e, px, py, pw, 10 * k, false); rankTab(g, px, py, 10 * k, i + 1, Math.round(pw * 0.24));
          const vf = `400 ${34 * k}px ${BEB}`;
          _ccTxt(g, two(x.s), px, py + ph + 38 * k, vf, ink(x.s, S));
        });
      } });
    }
    // the genres you score highest
    const gs = t.genres.slice(0, story ? 5 : 4);
    if (gs.length) {
      const rows = gs.map(x => ({ name: x.name, f: x.avg / 10, v: two(x.avg), sc: x.avg })), h = SH(Z) + rows.length * 56 * k;
      secs.push({ h, drop: 2, draw: yy => { secHead(g, Z, S, 'Genres I score highest', `2+ titles each`, M, yy, w); bars(g, Z, S, rows, M, yy + SH(Z) - 6 * k, w, { rowH: 56 }); } });
    }
    // the rating categories you're kindest / toughest on, and movies against shows
    const pairs = [t.kindest && t.harshest ? ['Kindest on', t.kindest.label, t.kindest.avg] : null, t.kindest && t.harshest ? ['Toughest on', t.harshest.label, t.harshest.avg] : null,
      t.movies.n && t.shows.n ? ['Movies · shows', `${two(t.movies.avg)} · ${two(t.shows.avg)}`, null] : null].filter(Boolean);
    if (pairs.length) {
      const h = SH(Z) + 132 * k, cw = w / pairs.length;
      secs.push({ h, drop: 5, draw: yy => {
        secHead(g, Z, S, 'How I rate', '', M, yy, w);
        pairs.forEach(([l, name, v], i) => {
          const cx = M + i * cw + (i ? 26 * k : 0), avail = cw - (i ? 26 * k : 0) - 14 * k, ty = yy + SH(Z);
          if (i) { g.save(); g.strokeStyle = S.line; g.lineWidth = 1; g.beginPath(); g.moveTo(M + i * cw, ty + 4 * k); g.lineTo(M + i * cw, ty + 124 * k); g.stroke(); g.restore(); }
          _ccTxt(g, l.toUpperCase(), cx, ty + 14 * k, `700 ${14 * k}px ${MAN}`, S.muted, 'left', 2.2 * k);
          const lines = _ccWrapWords(g, name, `600 ${26 * k}px ${OSW}`, avail).slice(0, v != null ? 2 : 1);
          if (v != null) { lines.forEach((ln, j) => _ccTxt(g, j ? _ccFitText(g, ln, `600 ${26 * k}px ${OSW}`, avail) : ln, cx, ty + 52 * k + j * 30 * k, `600 ${26 * k}px ${OSW}`, S.head)); _ccTxt(g, two(v), cx, ty + 124 * k, `400 ${44 * k}px ${BEB}`, ink(v, S)); }
          else {   // movies · shows: both averages in their own colours
            const [a, b] = [t.movies.avg, t.shows.avg], f = `400 ${52 * k}px ${BEB}`, aw = _ccW(g, two(a) + '  ', f);
            _ccTxt(g, two(a), cx, ty + 92 * k, f, ink(a, S)); _ccTxt(g, two(b), cx + aw, ty + 92 * k, f, ink(b, S));
            _ccTxt(g, `${t.movies.n} movies · ${t.shows.n} shows`, cx, ty + 124 * k, `500 ${18 * k}px ${MAN}`, S.text2);
          }
        });
      } });
    }
    // how your scores spread from 1 to 10
    if (t.spread.some(Boolean)) {
      const ch = (story ? 190 : 140) * k, h = SH(Z) + ch + 44 * k;
      secs.push({ h, drop: 4, draw: yy => {
        secHead(g, Z, S, 'My score spread', `${num(t.rated)} scores`, M, yy, w);
        const mx = Math.max(...t.spread, 1), gap = 12 * k, cw = (w - gap * 9) / 10, top = yy + SH(Z);
        t.spread.forEach((c, i) => {
          const x = M + i * (cw + gap), hh = c ? Math.max(10 * k, ch * c / mx) : 0;
          g.fillStyle = S.track; _rrect(g, x, top, cw, ch, 8 * k); g.fill();
          if (hh) { g.fillStyle = ink(i + 1, S); _rrect(g, x, top + ch - hh, cw, hh, 8 * k); g.fill(); }
          _ccTxt(g, String(i + 1), x + cw / 2, top + ch + 34 * k, `400 ${30 * k}px ${BEB}`, c ? ink(i + 1, S) : S.muted, 'center');
        });
      } });
    }
    stack(secs, iy + (tags.length ? 54 : 0) * k + (story ? 64 : 40) * k, footY - 40 * k, (story ? 52 : 36) * k, 40 * k);
  }

  // Year in review (story): three slides
  function year(g, Z, S, A, yv, slide, pics, extra, o) {
    const k = Z.T, W = Z.W, M = Z.M, w = W - M * 2;
    if (slide === 'top') {
      const tg = yv.genres[0];
      return rankedStory(g, Z, S, A, yv.top.map(x => x.e), pics, { ...o, leadEyebrow: `My no. 1 of ${yv.year}`, stripLabel: `My ${yv.year}`,
        strip: [yv.avg != null ? { v: two(yv.avg), l: 'Average score', sc: yv.avg } : null, { v: num(yv.titles), l: 'Titles finished' }, tg ? { v: tg.name, l: 'Most watched genre', word: true } : null] });
    }
    // the overview's giant year is its heading: the written one only shows when you typed your own (Heading)
    const bare = slide === 'overview' && (!o.title || o.title === `My ${yv.year}`);
    const y = Z.top + (A.bd ? 30 * k : 0), hy = bare ? y + 16 * k : heading(g, Z, S, o.kicker, o.title, y, w, false);
    let top = hy + (bare ? 24 : 40) * k, bandTo = top + 200 * k;
    // overview: the year, very big, with last year beside it
    let ys = 0;
    if (slide === 'overview') {
      ys = 300 * k; let f = `400 ${ys}px ${BEB}`;
      while (_ccW(g, String(yv.year), f) > w * 0.62 && ys > 160 * k) { ys -= 4; f = `400 ${ys}px ${BEB}`; }
      bandTo = top + ys * 0.9 + 120 * k;
    }
    _ccBackground(g, A, Z, S, A.bd ? bandTo : 0);
    if (bare) eyebrow(g, Z, S, o.kicker || 'Year in review', M, y); else heading(g, Z, S, o.kicker, o.title, y, w, true);
    const footY = _ccFooter_draw(g, A, Z, S, o.who);
    const secs = [];
    if (slide === 'overview') {
      const f = `400 ${ys}px ${BEB}`, yw = _ccW(g, String(yv.year), f);
      _ccTxt(g, String(yv.year), M - 6 * k, top + ys * 0.86, f, S.link);
      // beside it: last year, to compare (only when there is one)
      const bx = M + yw + 36 * k, bw = W - M - bx;
      if (yv.prev && bw > 180 * k) {
        const by = top + ys * 0.86;
        _ccTxt(g, `VS ${yv.year - 1}`, bx, by - 96 * k, `700 ${14 * k}px ${MAN}`, S.muted, 'left', 2.2 * k);
        _ccTxt(g, _ccFitText(g, `${num(yv.prev.titles)} titles`, `600 ${32 * k}px ${OSW}`, bw), bx, by - 52 * k, `600 ${32 * k}px ${OSW}`, S.head);
        if (yv.prev.avg != null) _ccTxt(g, two(yv.prev.avg) + ' avg', bx, by - 6 * k, `400 ${40 * k}px ${BEB}`, ink(yv.prev.avg, S));
      }
      top += ys * 0.9;
      const big = [{ v: num(yv.titles), l: 'Titles finished' }, { v: num(yv.hours), l: 'Hours watched' }, yv.avg != null ? { v: two(yv.avg), l: 'Average score', sc: yv.avg } : null].filter(Boolean);
      secs.push({ h: cells(g, Z, S, big, M, 0, w, true, false), drop: 0, draw: yy => cells(g, Z, S, big, M, yy, w, true) });
      const small = [{ v: num(yv.movies), l: yv.movies === 1 ? 'Movie' : 'Movies' }, { v: num(yv.shows), l: yv.shows === 1 ? 'Show' : 'Shows' }, { v: num(yv.episodes), l: 'Episodes' },
        yv.medals.length ? { v: num(yv.medals.length), l: yv.medals.length === 1 ? 'Medal' : 'Medals' } : { v: num(yv.notes), l: yv.notes === 1 ? 'Review' : 'Reviews' }];
      secs.push({ h: cells(g, Z, S, small, M, 0, w, false, false), drop: 1, draw: yy => cells(g, Z, S, small, M, yy, w, false) });
      // highlights: label + value, two columns (only what really happened)
      const hl = [yv.busiest?.n ? ['Busiest month', `${monthName(yv.busiest.m)} · ${yv.busiest.n} ${yv.busiest.n === 1 ? 'title' : 'titles'}`] : null,
        yv.genres[0] ? ['Most watched genre', `${yv.genres[0].name} · ${yv.genres[0].n}`] : null,
        yv.rewatch ? ['Most rewatched', `${yv.rewatch.e.title} · ×${yv.rewatch.n}`] : null,
        yv.topEp ? ['Best episode', `${yv.topEp.title} S${yv.topEp.season} E${yv.topEp.episode}`] : null].filter(Boolean);
      if (hl.length) {
        const rowsN = Math.ceil(hl.length / 2), ih = 14 * k + 12 * k + 28 * k, h = SH(Z) + rowsN * ih + (rowsN - 1) * 26 * k;
        secs.push({ h, drop: 3, draw: yy => {
          secHead(g, Z, S, 'Highlights', '', M, yy, w);
          const cw = (w - 30 * k) / 2;
          hl.forEach(([l, v], i) => {
            const x = M + (i % 2) * (cw + 30 * k), ty = yy + SH(Z) + Math.floor(i / 2) * (ih + 26 * k);
            _ccTxt(g, l.toUpperCase(), x, ty + 14 * k, `700 ${14 * k}px ${MAN}`, S.muted, 'left', 2.4 * k);
            _ccTxt(g, _ccFitText(g, v, `600 ${26 * k}px ${MAN}`, cw), x, ty + 14 * k + 12 * k + 26 * k, `600 ${26 * k}px ${MAN}`, S.text);
          });
        } });
      }
      // your no. 1 of the year
      if (yv.top[0]) secs.push({ h: SH(Z) + 160 * k, drop: 2, draw: yy => { secHead(g, Z, S, `My no. 1 of ${yv.year}`, '', M, yy, w); row(g, Z, S, yv.top[0].e, pics[0], 1, M, yy + SH(Z), w, 160 * k, true); } });
    } else {   // months
      const chH = 330 * k;
      secs.push({ h: SH(Z) + 40 * k + chH + 50 * k, drop: 0, draw: yy => {
        secHead(g, Z, S, 'Month by month', yv.busiest?.n ? `busiest: ${monthName(yv.busiest.m)}` : '', M, yy, w);
        const mx = Math.max(...yv.months, 1), gap = 10 * k, cw = (w - gap * 11) / 12, top2 = yy + SH(Z) + 40 * k;
        yv.months.forEach((c, i) => {
          const x = M + i * (cw + gap), hh = c ? Math.max(10 * k, chH * c / mx) : 0, best = yv.busiest?.n && i === yv.busiest.m;
          g.fillStyle = S.track; _rrect(g, x, top2, cw, chH, 8 * k); g.fill();
          if (hh) { g.save(); g.globalAlpha = best ? 1 : 0.55; g.fillStyle = S.link; _rrect(g, x, top2 + chH - hh, cw, hh, 8 * k); g.fill(); g.restore(); }   // the busiest month in full green
          if (c) _ccTxt(g, String(c), x + cw / 2, top2 + chH - hh - 10 * k, `400 ${30 * k}px ${BEB}`, best ? S.link : S.text2, 'center');
          _ccTxt(g, MSSYear.MONTHS[i][0], x + cw / 2, top2 + chH + 36 * k, `700 ${18 * k}px ${MAN}`, best ? S.link : S.muted, 'center');
        });
      } });
      const gs = yv.genres.slice(0, 5);
      if (gs.length) {
        const rows = gs.map(x => ({ name: x.name, f: x.n / gs[0].n, v: String(x.n) })), h = SH(Z) + rows.length * 58 * k;
        secs.push({ h, drop: 2, draw: yy => { secHead(g, Z, S, 'Most watched genres', `${num(yv.titles)} titles`, M, yy, w); bars(g, Z, S, rows, M, yy + SH(Z) - 6 * k, w); } });
      }
      // the first and the last of the year, with their posters
      if (yv.first && yv.last) {
        const pw = 120 * k, h = SH(Z) + pw * 1.5;
        secs.push({ h, drop: 1, draw: yy => {
          secHead(g, Z, S, 'First and last', '', M, yy, w);
          const cw = (w - 30 * k) / 2;
          [['First of the year', yv.first, extra.first], ['Last of the year', yv.last, extra.last]].forEach(([l, e, im], i) => {
            const x = M + i * (cw + 30 * k), ty = yy + SH(Z), tx = x + pw + 22 * k, tw = cw - pw - 22 * k;
            posterAt(g, S, im, e, x, ty, pw, 10 * k, false);
            _ccTxt(g, l.toUpperCase(), tx, ty + 20 * k, `700 ${14 * k}px ${MAN}`, S.muted, 'left', 2.2 * k);
            const lines = _ccWrapWords(g, e.title || 'Untitled', `600 ${32 * k}px ${OSW}`, tw);
            const shown = lines.length > 2 ? [lines[0], _ccFitText(g, lines.slice(1).join(' '), `600 ${32 * k}px ${OSW}`, tw)] : lines;
            shown.forEach((ln, j) => _ccTxt(g, ln, tx, ty + 66 * k + j * 38 * k, `600 ${32 * k}px ${OSW}`, S.head));
            const d = dayOf(e.completed_date);
            if (d) _ccTxt(g, d, tx, ty + 66 * k + shown.length * 38 * k + 4 * k, `500 ${22 * k}px ${MAN}`, S.text2);
          });
        } });
      }
    }
    stack(secs, top + 40 * k, footY - 40 * k, 56 * k, (slide === 'overview' ? 80 : 48) * k);
  }

  async function draw(cv, job) {
    const my = ++token;
    if (typeof CC_STYLES === 'undefined' && typeof mssLoadScript === 'function') await mssLoadScript('js/create-card.js');
    await (typeof _ccFontsReady === 'function' ? _ccFontsReady() : mssFontsReady());
    const Z = SIZES[job.year ? 'story' : job.size === 'square' ? 'square' : 'story'];
    const t = job.taste, yv = job.year;
    // the titles drawn with posters, and the one whose backdrop leads the card
    const list = yv ? yv.top.map(x => x.e) : t ? t.top.slice(0, 5).map(x => x.e) : (job.entries || []).slice(0, MAX);
    const hero = list[0] || null;
    const bdOf = e => e && typeof MSSBackdrop !== 'undefined' && (e.tmdb_id || MSSBackdrop.chosen?.(e)) ? MSSBackdrop.url(e, 'w1920').then(load, () => null) : Promise.resolve(null);
    const [pics, avatar, logo, bd, first, last] = await Promise.all([Promise.all(list.map(e => load(poster(e.poster_url, 'w342')))),
      job.anon || !job.who?.avatar_url ? null : load(safeURL(job.who.avatar_url)), mssBrandLogos(), bdOf(hero),
      yv && job.slide === 'months' ? load(poster(yv.first?.poster_url)) : null, yv && job.slide === 'months' ? load(poster(yv.last?.poster_url)) : null]);
    if (my !== token) return false;
    // Create Card's assets: the backdrop (framed as its owner framed it), the lead poster (the look's colour when there's no backdrop)
    const pos = hero && typeof MSSBackdrop !== 'undefined' ? MSSBackdrop.pos(hero, Z.H > Z.W ? 'ccwall' : 'desk') : null;
    const A = { bd, poster: pics[0] || null, pos: { [Z.key]: pos }, avatar, logo }, S = _ccLook(job.theme, bd || pics[0]);
    cv.width = Z.W * Z.px; cv.height = Z.H * Z.px;
    const g = cv.getContext('2d');
    g.setTransform(Z.px, 0, 0, Z.px, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.textBaseline = 'alphabetic';
    const o = { kicker: job.kicker || '', title: job.title || '', who: !job.anon && job.who?.username ? '@' + job.who.username : '' };
    if (yv) year(g, Z, S, A, yv, job.slide || 'overview', pics, { first, last }, o);
    else if (t) taste(g, Z, S, A, t, job.identity || null, pics, o);
    else if (Z.H > Z.W) rankedStory(g, Z, S, A, list, pics, { ...o, leadEyebrow: list.length > 1 ? 'No. 1' : o.kicker, stripLabel: list.length > 1 ? `My top ${list.length}` : 'At a glance' });
    else rankedSquare(g, Z, S, A, list, pics, o);
    return true;
  }

  return { draw, MAX };
})();
