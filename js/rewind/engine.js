/* ══════════════════════════════════════════
   rewind/engine.js — the yearly Rewind's moving picture (WebGL 2, no library)

   MSSRewindEngine.stage(d, plan, { cap, rowCap })   the cards that play the parts (numbers.js decides what's true)
   MSSRewindEngine.create(canvas, stage, { picture, onframe, lost })  → { ready, go(id), layout, stop, … }

   Every section is a formula: section + card + seconds → where that card is. Nothing is recorded, so a section plays
   for as long as someone stays on it (everything in it repeats every 15 seconds) and the next one starts from wherever
   the cards are at that moment. The scene is drawn in a tall 1080 × 1920 space; layout() says where that space sits in
   the window (a phone: the whole of it; a computer: the right-hand side, a little differently for each section).
══════════════════════════════════════════ */
(root => {
  const W = 1080, H = 1920, PI2 = Math.PI * 2, D2 = Math.PI / 180, P = 15, W1 = PI2 / P;
  const HERO0 = 1000, NOM0 = 2000, SETS = 3, MOST = 12;     // picture numbers from here on live in the large set, and the awards' own; three hands of nominees, and the winners' board

  /* ── maths ── */
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), L = (a, b, k) => a + (b - a) * k, K = (t, a, b) => cl((t - a) / (b - a));
  const S = x => x * x * x * (x * (x * 6 - 15) + 10), O = x => 1 - (1 - x) ** 4, EZ = k => S(k <= 0 ? 0 : k >= 1 ? 1 : k ** .86);
  const hash = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  /* time for everything that drifts: at full pace while a section arrives, then easing down until it's almost still (it never quite stops) */
  const easy = (t, low = .16, a = 4.5, b = 8.5) => { if (t <= a) return t; const u = cl((t - a) / (b - a)); return a + (b - a) * (u - (1 - low) * (u ** 3 - u ** 4 / 2)) + low * Math.max(0, t - b); };
  const wv = (t, k = 1, p = 0) => Math.sin(easy(t) * W1 * k + p), ramp = x => x < 0 ? 0 : x < 2 ? x * x / 4 : x - 1;
  const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qx = a => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)], qy = a => [0, Math.sin(a / 2), 0, Math.cos(a / 2)], qz = a => [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
  const qv = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
  const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const turn = (a, b, k) => { const o = Math.acos(cl(dot4(a, b), -1, 1)); if (o < .03) return [L(a[0], b[0], k), L(a[1], b[1], k), L(a[2], b[2], k), L(a[3], b[3], k)]; const so = Math.sin(o), A = Math.sin((1 - k) * o) / so, B = Math.sin(k * o) / so; return [a[0] * A + b[0] * B, a[1] * A + b[1] * B, a[2] * A + b[2] * B, a[3] * A + b[3] * B]; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mix3 = (a, b, k) => [L(a[0], b[0], k), L(a[1], b[1], k), L(a[2], b[2], k)];
  const nrm = v => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const st = (p, q, s, b = 1, g = 0) => ({ p, q, s, b, g });      // place, turn, size, brightness, gold edge
  /* who goes to which place, with the least travelling altogether (the Hungarian method). It pauses after every card, so it
     can be worked out a little at a time while a section plays, and be ready before anyone presses Next. */
  function* nearest(cost) {
    const n = cost.length, m = cost[0].length, u = new Float64Array(n + 1), w = new Float64Array(m + 1), p = new Int32Array(m + 1), way = new Int32Array(m + 1), mn = new Float64Array(m + 1), us = new Uint8Array(m + 1);
    for (let i = 1; i <= n; i++) {
      p[0] = i; let j0 = 0; mn.fill(1e18); us.fill(0);
      do { us[j0] = 1; const c = cost[p[j0] - 1], ui = u[p[j0]]; let d = 1e18, j1 = 0;
        for (let j = 1; j <= m; j++) if (!us[j]) { const x = c[j - 1] - ui - w[j]; if (x < mn[j]) { mn[j] = x; way[j] = j0; } if (mn[j] < d) { d = mn[j]; j1 = j; } }
        for (let j = 0; j <= m; j++) if (us[j]) { u[p[j]] += d; w[j] -= d; } else mn[j] -= d;
        j0 = j1; } while (p[j0]);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
      yield;
    }
    const r = []; for (let j = 1; j <= m; j++) if (p[j]) r[p[j] - 1] = j - 1; return r;
  }
  const finish = g => { let r; do r = g.next(); while (!r.done); return r.value; };

  /* ══ who's on stage: at most `cap` cards (the numbers still count everything) ══ */
  const LEAST = 72;                                      // a small library repeats its own posters, so no scene looks empty
  function stage(d, plan, { cap = 120, rowCap = 22, awards = false } = {}) {
    const sec = id => plan.sections.find(s => s.id === id), pick = new Set(), add = k => { if (k && pick.size < cap) pick.add(k); };
    const some = (a, n) => a.length <= n ? a : Array.from({ length: n }, (_, i) => a[Math.floor(i * a.length / n)]);
    const streak = some(sec('streak')?.days || [], 36);
    [sec('first')?.k, sec('one')?.k, sec('ep')?.k, ...(sec('two')?.items || []), ...(sec('third')?.items || []), ...(sec('film1')?.items || []).slice(0, 15), ...(sec('film2')?.items || []).slice(0, 15)].forEach(add);
    if (d.fin.length > cap) ['movies', 'tv', 'anime', 'cartoons'].forEach(k => { const a = d.fin.filter(c => c.cat === k); some(a, Math.ceil(a.length / d.fin.length * cap * .4)).forEach(c => add(c.k)); });      // a very big year: every kind still has its pile
    streak.forEach(x => add(x[0]));
    const lists = ['gtop', 'ctop', 'dtop', 'atop'].map(id => sec(id)).filter(Boolean);
    for (let j = 0; j < 8; j++) lists.forEach(s => s.rows.forEach(r => add(r.items[j])));
    d.rated.forEach(c => add(c.k)); d.fin.forEach(c => add(c.k)); d.all.forEach(c => add(c.k));
    const top = sec('genre')?.g;
    const cards = d.all.filter(c => pick.has(c.k)).map(c => ({ k: c.k, t: c.t, p: c.p, cat: c.cat, fin: c.fin, lit: c.fin && c.genres.includes(top) }));
    const own = cards.length; for (let i = 0; cards.length < LEAST; i++) cards.push({ ...cards[i % own], fin: false, lit: false, same: i % own });
    const at = new Map(cards.slice(0, own).map((c, i) => [c.k, i])), idx = a => (a || []).map(k => at.get(k)).filter(i => i != null);
    const count = sec('count'); if (count && cards.filter(c => c.fin).length < d.fin.length) count.sub = [];      // "every one of them is a card" only when it's so
    const rows = {}; lists.forEach(s => { rows[s.id] = s.rows.map(r => ({ it: idx(r.items).slice(0, rowCap), face: r.p })); });
    let last = -1; const days = streak.map(x => { const o = idx(x), c = o.find(i => i !== last) ?? o[0] ?? 0; last = c; return c; });
    return { year: d.year, cards, own, rows, days, dayCount: sec('streak')?.days.length || 0, film1: idx(sec('film1')?.items).slice(0, 15), film2: idx(sec('film2')?.items).slice(0, 15), one: at.get(sec('one')?.k) ?? -1,
      two: idx(sec('two')?.items), third: idx(sec('third')?.items), bars: sec('ep')?.bars || [], badge: sec('type')?.badge || null, awards, sections: plan.sections.map(s => s.id) };
  }

  /* ══ the choreography ══ */
  function moves(G) {
    const C = G.cards, N = C.length, all = [...C.keys()], ONE = G.one, TOP = [...new Set([0, ONE, ...G.two, ...G.third])].filter(i => i >= 0);
    const FIN = all.filter(i => C[i].fin), CATS = ['movies', 'tv', 'anime', 'cartoons'].map(k => FIN.filter(i => C[i].cat === k));
    /* the bookcases: each kind has its own, with its name on a sign across the top. The biggest is on top; small ones stand side by side.
       Every card on a shelf stands at the same angle, so no two can meet */
    const SHELF = (() => {
      const SIGN = .66, GAP = .34, WD = 8.3, at = {}, tags = {}, cases = [], used = CATS.map((a, r) => r).filter(r => CATS[r].length); let tall = [], low = [], c = 12, rows = 0;
      for (; ; c++) { tall = used.filter(r => CATS[r].length > c / 3).sort((a, b) => CATS[b].length - CATS[a].length); low = used.filter(r => !tall.includes(r)); rows = tall.reduce((a, r) => a + Math.ceil(CATS[r].length / c), 0) + (low.length ? 1 : 0); if (rows <= 5) break; }
      const floors = tall.length + (low.length ? 1 : 0), room = 9.5 - floors * SIGN - (floors - 1) * GAP, pitch = Math.min(2.5, room / Math.max(1, rows)), s = Math.min(.66, (pitch - .2) / 3); let y = (rows * pitch + floors * SIGN + (floors - 1) * GAP) / 2, q = 0;
      const build = (r, x, w, n) => { const a = CATS[r], ys = []; tags[r] = [x, y - SIGN / 2, .68]; for (let k = 0; k < n; k++, q++) { const b = y - SIGN - (k + 1) * pitch + .06, m = a.slice(Math.floor(k * a.length / n), Math.floor((k + 1) * a.length / n)), d = Math.min(s * 2.16, (w - .3 - s * 1.1) / Math.max(1, m.length)), th = Math.acos(cl(d * .86 / s, .5, 1)); ys.push(b); m.forEach((i, j) => { at[i] = [x + (j - (m.length - 1) / 2) * d, b + .05 + 1.5 * s, th, q]; }); } cases.push({ x, w, top: y, ys }); };
      tall.forEach(r => { const n = Math.ceil(CATS[r].length / c); build(r, 0, WD, n); y -= SIGN + n * pitch + GAP; });
      if (low.length) { const want = low.map(r => Math.max(2.45, CATS[r].length * s * 2.16 + .9)), sum = want.reduce((a, b) => a + b, 0), gap = .4, free = WD - gap * (low.length - 1), w = want.map(v => sum > free ? v * free / sum : low.length > 1 ? v + (free - sum) / low.length : v); let x = -(w.reduce((a, b) => a + b, 0) + gap * (low.length - 1)) / 2; low.forEach((r, k) => { build(r, x + w[k] / 2, w[k], 1); x += w[k] + gap; }); }
      return { at, tags, cases, s, WD, SIGN };
    })();
    const RINGS = Math.floor(N / 9), ringOf = []; for (let r = 0; r < RINGS; r++) { const n = Math.floor(N / RINGS) + (r < N % RINGS ? 1 : 0); for (let j = 0; j < n; j++) ringOf.push([r, j, n]); }
    /* the clock: rings of cards with room between them, as large as they can be */
    const CLOCK = (() => { const ids = [...FIN, ...all.filter(i => !C[i].fin)].slice(0, 84), n = ids.length, at = {}; for (let s = .6; ; s -= .004) { const o = []; for (let k = 0; ; k++) { const R = 5 - 1.5 * s - k * (3 * s + .1); if (R - 1.5 * s < .85) break; o.push([R, Math.floor(PI2 / (2 * Math.atan(s / (R - 1.5 * s)) * 1.1))]); } let ex = o.reduce((a, x) => a + x[1], 0) - n; if (ex < 0 || !o.length) continue; while (ex > 0) for (const x of [...o].sort((a, b) => b[1] / b[0] - a[1] / a[0]).slice(0, 1)) { x[1]--; ex--; } let q = 0; o.forEach(([R, m], k) => { for (let j = 0; j < m; j++) at[ids[q++]] = [k, j / m * PI2 + k * .2, R]; }); return { ids, at, s }; } })();
    /* the wheel around number one: as many rings as it takes */
    const HN = [], HRD = [4, 6.05, 8.4, 11]; { let left = N - (ONE >= 0 ? 1 : 0); [18, 27, 55].forEach((n, r) => { const k = r === 2 && left <= 80 ? left : Math.min(n, left); HN.push(k); left -= k; }); if (left) HN.push(left); }
    const HS = HN.map((n, r) => { const q = Math.tan(Math.PI / Math.max(3, n)) * .96; return Math.min(.95, HRD[r] * q / (1 + 1.5 * q)); });
    /* the streak's days: a title that comes back gets a copy of its card for each day */
    const DAYS = [], XT = []; G.days.forEach(o => { if (DAYS.includes(o)) { DAYS.push(N + XT.length); XT.push(o); } else DAYS.push(o); });
    const DN = Math.max(1, DAYS.length), STEP = DN > 15 ? .78 : 1.02, WIDE = (Math.min(DN, 30) * STEP + 2.6) * 3.15;
    const BARS = G.bars, BW = 5.9 / Math.max(6, BARS.length), TOPV = Math.max(...BARS.map(b => b.v), 0), LOV = Math.min(...BARS.map(b => b.v), 10) - .8, BX = i => (i - (BARS.length - 1) / 2) * BW;
    /* the year, written in cards */
    const DIG = { 0: ['11111', '10001', '10001', '10001', '11111'], 1: ['00100', '01100', '00100', '00100', '01110'], 3: ['11111', '00001', '01111', '00001', '11111'], 4: ['10001', '10001', '11111', '00001', '00001'], 5: ['11111', '10000', '11111', '00001', '11111'], 7: ['11111', '00001', '00010', '00100', '00100'], 8: ['11111', '10001', '11111', '10001', '11111'], 9: ['11111', '10001', '11111', '00001', '11111'], 2: ['11111', '00001', '11111', '10000', '11111'], 6: ['11111', '10000', '11111', '10001', '11111'] };
    const CELL = []; [...String(G.year)].forEach((d, n) => DIG[d].forEach((r, y) => [...r].forEach((v, x) => v === '1' && CELL.push([(n % 2) * 6 + x - 5, (n >> 1) * -5.75 - y + 5]))));
    const cellOf = {}; [...all].sort((a, b) => (TOP.includes(b) - TOP.includes(a)) || (C[b].fin - C[a].fin) || hash(a + 7) - hash(b + 7)).slice(0, CELL.length).sort((a, b) => a - b).forEach((i, k) => { cellOf[i] = CELL[k]; });
    const GLOBE = (() => { const R = 4.15; for (let s = .62; ; s -= .004) { const dp = 2 * Math.atan(1.5 * s / R) * 1.03, rows = Math.floor(Math.PI * .96 / dp), o = [];
      for (let k = 0; k < rows; k++) { const f = ((rows - 1) / 2 - k) * dp, rho = R * Math.cos(f) - 1.5 * s * Math.abs(Math.sin(f)); if (rho > s * .6) o.push([f, Math.floor(PI2 / (2 * Math.atan(s / rho) * 1.03))]); }
      let ex = o.reduce((a, x) => a + x[1], 0) - N; if (ex < 0) continue;
      while (ex > 0) for (const x of [...o].sort((a, b) => b[1] - a[1])) if (ex > 0) { x[1]--; ex--; }
      const P0 = []; o.forEach(([f, n], r) => { for (let j = 0; j < n; j++) P0.push([f, (j + (r % 2) * .5) / n * PI2]); }); return { R, s, P0 }; } })();

    /* extra cards: a copy for each list a title stands in twice, and the people's portraits */
    const meta = all.map(i => ({ kind: 'title', orig: i })); XT.forEach(o => meta.push({ kind: 'day', orig: o }));
    const LISTS = {}, faces = []; { const pool = {}; for (const id in G.rows) { const seen = {}, m = LISTS[id] = new Map(); G.rows[id].forEach((r, ri) => r.it.forEach((o, j) => { const k = seen[o] = (seen[o] || 0) + 1; let c = o; if (k > 1) { const key = o + '#' + k; if (pool[key] == null) { pool[key] = meta.length; meta.push({ kind: 'copy', orig: o }); } c = pool[key]; } m.set(c, { r: ri, j, n: r.it.length }); })); } }
    for (const id in G.rows) G.rows[id].forEach((r, ri) => { if (r.face === undefined || !r.it.length) return; LISTS[id].set(meta.length, { r: ri, face: 1 }); let f = faces.indexOf(r.face); if (f < 0) f = faces.push(r.face) - 1; meta.push({ kind: 'face', orig: r.it[0], face: f }); });
    /* the awards: three hands of five nominees (one on stage, two leaving or waiting) and the winners' board */
    if (G.awards) { for (let set = 0; set < SETS; set++) for (let k = 0; k < 5; k++) meta.push({ kind: 'nom', set, k, orig: 0 }); for (let k = 0; k < MOST; k++) meta.push({ kind: 'win', k, orig: 0 }); }
    const MM = meta.length;

    /* a card with no part in a section waits out of sight, behind everything */
    const star = (i, t) => { const a = hash(i) * PI2, r = 4.5 + hash(i + 50) * 8.5; return st([Math.cos(a) * r + wv(t, 1, i) * .5, Math.sin(a) * r * 1.3 + wv(t, 1, i * 2.3) * .7, -8 - hash(i + 99) * 14], qy(i), .004, 0, 0); };
    const day = t => L(-.7, DN - 1, S(K(t, 1.5, DN > 15 ? 7.3 : 6.2)));
    const halo = (i, t, e, k, m) => {
      const j0 = i > ONE ? i - 1 : i; let r = 0, c = j0; while (r < HN.length - 1 && c >= HN[r]) { c -= HN[r]; r++; }
      const a = c / HN[r] * PI2 + (r % 2 ? -1 : 1) * wv(t, 1, r) * .3, R = HRD[r] * L(.75, 1, e) * k;
      return st([Math.sin(a) * R, Math.cos(a) * R, -3 - r * 1.4 - (k - 1) * 8], qm(qz(-a), qx(-.35)), HS[r] * k * L(.7, 1, e), e * [.6, .4, .27, .2][r] * m * (1 + .35 * wv(t, 2, -a * 2)), e * .35);
    };
    const colsOf = n => n <= 3 ? [n] : n === 4 ? [2, 2] : n <= 6 ? [3, n - 3] : n <= 9 ? [3, 3, n - 6] : n <= 12 ? [4, 4, n - 8] : [5, 5, n - 10];
    const wall = (set, i, t) => {
      const k = set.indexOf(i); if (k < 0) return star(i, t);
      const cols = colsOf(set.length), rows = cols.length, s = cols[0] > 4 ? .55 : cols[0] > 3 ? .6 : rows > 2 ? .66 : .82; let r = 0, c = k; while (c >= cols[r]) { c -= cols[r]; r++; }
      const x = (c - (cols[r] - 1) / 2) * s * 2.13, a = x * .13, step = set.length > 8 ? .13 : .2, l = S(K(t, 1.3 + k * step, 2.3 + k * step)), g = Math.max(0, wv(t, 2, -k * .45)) ** 6;
      return st([Math.sin(a) / .13, ((rows - 1) / 2 - r) * s * 3.14 + wv(t, 2, x * .3) * .05, (1 - Math.cos(a)) / .13 + (rows - 1 - r) * -.35 + l * .2 + wv(t, 2, x * .3 + r * .4) * .16 + Math.sin(l * Math.PI) * .8], qm(qy(-a + wv(t, 2, x * .3 + r * .4 + 1.57) * -.05), qx(wv(t, 1, r * .4 + 1) * .05)), s, .22 + .83 * l, l * .25 + g * .7);
    };
    /* one to four favourites, side by side */
    const group = (a, i, t) => {
      const k = a.indexOf(i), n = a.length; if (k < 0) return star(i, t);
      if (n === 1) return st([0, wv(t, 2) * .11, 0], qm(qy(-.1 + wv(t, 2) * .2), qx(wv(t, 2, 1) * .05)), 1.38, 1.08, 1);
      const y0 = wv(t, 2, (n === 4 ? k % 2 : k) * .9) * .11, z0 = wv(t, 1, k * .9) * .2, tw = wv(t, 2, k * .9) * .13, gl = .55 + .35 * wv(t, 2, -k * 1.57);
      if (n === 4) return st([(k % 2 ? 1 : -1) * .98, (k < 2 ? 1 : -1) * 1.42 + y0, z0], qm(qy((k % 2 ? -1 : 1) * .1 + tw), qx(wv(t, 1, k) * .04)), .87, 1.05, gl);
      if (n === 3) { const x = k - 1; return st([x * 1.62, y0 - Math.abs(x) * .1, z0 - Math.abs(x) * 1.1 + .4], qm(qy(-x * .3 + tw), qz(-x * .05)), k === 1 ? 1.16 : 1.06, 1.05, gl); }
      return st([(k ? 1 : -1) * 1.24, y0, z0], qm(qy((k ? -1 : 1) * .14 + tw), qx(wv(t, 1, k) * .03)), 1.12, 1.05, gl);
    };
    /* top fives: five rows of posters in the flat of the picture, a portrait at the front for people */
    const FD = 20, wx = px => (px - 540) * FD / (5.16304 * 540), wy = py => (1 - 2 * py / H) * FD / 2.90421, hs = h => h / 139.41 / 3, RY = [762, 957, 1152, 1347, 1542], people = n => n === 'dtop' || n === 'atop';
    const strip = (lv, i, t) => {
      const a = lv.list.get(i); if (!a) return null; const f = people(lv.n);
      if (a.face) return st([wx(142), wy(RY[a.r] - 6) + wv(t, 2, -a.r * .5) * .05, .35], qm(qy(.12 + wv(t, 2, -a.r * .5) * .22), qx(-.03)), hs(170), 1.05, .5 + .3 * wv(t, 2, -a.r));
      const x0 = f ? 236 : 84, h = f ? 84 : 104, w = h / 1.5, step = Math.min(w * 1.1, (984 - x0 - w) / Math.max(1, a.n - 1)), d = a.n > 1 ? cl(1 - step / (w * 1.1)) : 0, flat = d > 0 ? 0 : 1, g = (.5 + .5 * wv(t, 1, -a.j * step * .0036 - a.r * .9)) ** 2;
      return st([wx(x0 + w / 2 + a.j * step) + wv(t, 2, -a.r * .6) * .075, wy(RY[a.r] + (f ? 42 : 35)) + g * .08 + flat * wv(t, 2, -a.j * .25 - a.r) * .04, 0], qy(-.75 * d + wv(t, 1, -a.r * .7) * .05 * d + flat * wv(t, 2, -a.j * .2 - a.r * .6) * .22), hs(h), 1.02 + g * .25, .12 + g * .8);
    };
    /* ══ the awards ══
       Everything you watched hangs as a pair of curtains; they draw back and stay at the sides. */
    const CROWS = Math.ceil(N / 10), CK = cl(10 / CROWS, .8, 1.35), CURT = n => n === 'intro' || n === 'award' || n === 'board';
    const curtain = (i, u, b0, b1) => { const o = S(K(u, 4.7, 7.6)), sd = i % 2 ? 1 : -1, j = i >> 1, c = j % 5, r = (j / 5 | 0) - (CROWS - 1) / 2 + (c % 2) * .5 - .25, sp = L(.95, .45 + wv(u, 1) * .03, o), a = Math.acos(Math.min(1, sp / .985)); return st([sd * (L(.5, 4.2, o) + c * sp), r * 1.44 * CK + .2 + wv(u, 1, -c * .6) * .12, -5], qy(sd * (c % 2 ? 1 : -1) * a), .46 * CK, L(b0, b1, o) * (1 + .25 * wv(u, 2, -r * .6 - c)), .16); };
    /* where the nominees stand: [x, y, height] in the 1080 × 1920 picture, and which way round the ring each one goes */
    const slots = n => n > 3 ? [[232, 712], [540, 712], [848, 712], [386, 1256], [694, 1256]].slice(0, 5).map((a, k) => n === 4 ? [k % 2 ? 744 : 336, k < 2 ? 712 : 1256, 410] : [...a, 410]).slice(0, n) : n === 3 ? [232, 540, 848].map(x => [x, 985, 430]) : n === 2 ? [300, 780].map(x => [x, 985, 600]) : [[540, 985, 640]];
    const RINGAT = {}; const ringAt = n => RINGAT[n] ??= (() => { const a = slots(n), cx = a.reduce((q, x) => q + x[0], 0) / n, cy = a.reduce((q, x) => q + x[1], 0) / n, w = a.map((x, k) => [Math.atan2(x[0] - cx, cy - x[1]), k]).sort((p, q) => p[0] - q[0]), o = []; w.forEach(([, k], j) => { o[k] = w[0][0] + j / n * PI2; }); return o; })();
    /* a nominee: turned over as it's dealt; when the winner is picked they all turn away, go round, and one comes forward */
    const nominee = (m, t, lv) => {
      const n = lv.count, k = m.k, [px, py, h] = slots(n)[k], p = lv.pick ? lv.pick.at : 1e9, win = lv.pick?.k === k, s0 = hs(h), dealt = S(K(t, 1.05 + k * .13, 2.35 + k * .13));
      let x = wx(px), y = wy(py) + wv(t, 2, k * .8) * .065, z = wv(t, 1, k * .8) * .14, s = s0, yaw = wv(t, 2, k * .8) * .13 + (p < 0 ? 0 : (1 - dealt) * Math.PI);
      const back = S(K(t, p + .1 + k * .06, p + .9 + k * .06)), g = S(K(t, p + .4, p + 1.6)), e = S(K(t, p + 2.05, p + 3.4)), o = S(K(t, p + 1.85, p + 2.6)), th = ringAt(n)[k] + ramp(cl(t - p - .4, 0, 3.4) * 2.1) * 1.2, R = n > 1 ? 1.95 : 0, small = Math.min(s0, .52);
      yaw += back * Math.PI; x = L(x, Math.sin(th) * R, g); y = L(y, wy(1090) + Math.cos(th) * R, g); z = L(z, 0, g); s = L(s, small, g);
      if (win) { const w = t - p - 3; return st([L(x, 0, e), L(y, wy(1130) + wv(w, 2) * .06, e), L(z, .5, e)], qy(yaw + e * Math.PI + (-.1 + wv(w, 2) * .2) * e), L(s, hs(640), e), L(1.02, 1.06, e), L(.35 + .3 * wv(t, 2, -k * 1.2), 1, e)); }
      if (o >= 1) return st([Math.sin(th) * 2.9, wy(1090) + Math.cos(th) * 2.9, -1.5], [0, 0, 0, 1], .004, 0);
      return st([x * (1 + o * .3), wy(1090) + (y - wy(1090)) * (1 + o * .3), z - o * 1.5], qy(yaw + o * .8), Math.max(.004, s * (1 - o)), 1.02 * (1 - o * .6), (.35 + .3 * wv(t, 2, -k * 1.2)) * (1 - o));
    };
    /* the winners, together: [x, y, height] and where the words go */
    const board = n => { const c = n <= 3 ? 1 : n <= 8 ? 2 : 3, r = Math.ceil(n / c), h = c === 3 ? (r > 3 ? 158 : 210) : Math.min(246, 980 / r - 46), step = c === 3 ? (r > 3 ? 266 : 324) : h + 46, y0 = (c === 3 ? 1005 : 1060) - (r - 1) / 2 * step; return Array.from({ length: n }, (_, k) => c === 1 ? [250, y0 + k * step, h, 1] : c === 2 ? [166 + (k % 2) * 470, y0 + (k >> 1) * step, h, 1] : [210 + (k % 3) * 330, y0 + (k / 3 | 0) * step, h, 0]); };
    const gone = st([0, 0, -20], [0, 0, 0, 1], .004, 0);
    const prize = (m, t, lv) => {
      if (m.kind === 'win') { if (lv.n !== 'board' || m.k >= lv.count) return gone; const [x, y, h] = board(lv.count)[m.k]; return st([wx(x), wy(y) + wv(t, 2, -m.k * .5) * .055, .2], qm(qy(.08 + wv(t, 2, -m.k * .5) * .17), qx(-.02)), hs(h), 1.06, .5 + .35 * wv(t, 2, -m.k)); }
      if (m.set !== lv.set) return gone; if (lv.n === 'award') return m.k < lv.count ? nominee(m, t, lv) : gone;
      if (lv.n === 'intro' && m.k === 2) { const e = S(K(t, 6, 8.4)); return st([0, wy(1180) + wv(t, 2) * .06, L(-4, .3, e)], qy(L(-2.6, -.1, e) + wv(t, 1) * .24), Math.max(.004, hs(680) * e), 1.1 * e, 1); }
      return gone;
    };
    const globe = (i, t) => { const [f, a] = GLOBE.P0[i], g = qm(qz(-.32), qy(easy(t, .16) * W1)), c = Math.cos(f); return st(qv(g, [Math.sin(a) * c * GLOBE.R, Math.sin(f) * GLOBE.R, Math.cos(a) * c * GLOBE.R]), qm(g, qm(qy(a), qx(-f))), GLOBE.s, 1); };
    const GRID = Math.ceil(N / 8), listed = (i, t, lv) => strip(lv, i, t) || star(i, t);
    const F = {
      first: (i, t) => i === 0 ? st([0, wv(t, 2) * .11, 0], qm(qy(L(62, -12, S(K(t, -.6, 3.8))) * D2 + wv(t, 2, .4) * .17), qz(-.03)), 1.38, L(.8, 1, S(K(t, 0, 1.6))), 1) : st([Math.cos(i) * 9, Math.sin(i) * 9, -16], [0, 0, 0, 1], .004, 0),
      /* the tunnel: rings come towards you and go round again at the far end; once you leave, they stop going round.
         It has no end: behind the last ring the same rings follow again and again (tunnel, below), so a card only ever goes round out of sight */
      open: (i, t, lv) => { const [ring, j, rn] = ringOf[i], LEN = RINGS * 3.35, v = LEN / Math.max(30, RINGS * 2.7), z0 = ring * 3.35, z = 4 - (z0 - v * easy(t, .4) - Math.floor((z0 - v * easy(cl(t, 3.2, Math.max(3.2, lv.end)), .4) + 3) / LEN) * LEN), a = j * (PI2 / rn) + ring * .35 + wv(t, 1) * .12; return st([Math.cos(a) * 3.8, Math.sin(a) * 3.8, z], qm(qz(a - Math.PI / 2), qx(Math.PI / 2)), 1, .95); },
      count: (i, t) => { if (FIN.length < 15) return wall(FIN, i, t); const k = FIN.indexOf(i); if (k < 0) return star(i, t); const r = k % 3, j = k / 3 | 0, rn = Math.floor(FIN.length / 3) + (r < FIN.length % 3 ? 1 : 0), R = Math.max(12, rn) * .2894, a = j / rn * PI2 + (r - 1) * .09 + (r === 1 ? -1 : 1) * wv(t, 1, -.6) * .24; return st([Math.sin(a) * R, (1 - r) * 2.42 + wv(t, 2, a * 3 + r) * .05, Math.cos(a) * R - R], qy(a), .76, 1, Math.max(0, wv(t, 2, -a * 2)) ** 8 * .6); },
      /* one card after another is drawn out a little, along its own face, the way you'd pull out a book */
      cats: (i, t) => { const c = SHELF.at[i]; if (!c) return star(i, t); const [x, y, th, q] = c, w = Math.max(0, wv(t, 2, -x * .75 - q * 1.7)) ** 10 * K(t, 4, 6), o = w * SHELF.s * .3; return st([x + Math.cos(th) * o, y + w * .03, Math.sin(th) * o + .05], qy(-th), SHELF.s, 1.08 + w * .15, .15 + w * .8); },
      /* rings that turn like clockwork, each a little deeper than the one around it; the light goes round like a hand */
      hours: (i, t) => { const c = CLOCK.at[i]; if (!c) return star(i, t); const [k, a0, R] = c, a = a0 + (k % 2 ? -1 : 1) * easy(t, .3) * W1 * (.16 + k * .05), g = qm(qy(wv(t, 1, -.5) * .15), qx(-.1)), d = ((easy(t, .3) * W1 * 3 - a) % PI2 + PI2 * 2) % PI2, l = Math.exp(-d * .75) + Math.exp(-(PI2 - d) * 5); return st(qv(g, [Math.sin(a) * R, Math.cos(a) * R, -k * .5]), qm(g, qm(qz(-a), qx(-.12))), CLOCK.s, .5 + .7 * l, l * .8); },
      globe, dirs: (i, t) => globe(i, t + 5),
      film1: (i, t) => wall(G.film1, i, t), film2: (i, t) => wall(G.film2, i, t),
      genre: (i, t, lv, w = i) => { const x = i % 8, y = i / 8 | 0, h = 1.8 + (x + (GRID - 1 - y) * 12 / Math.max(12, GRID)) * .09, l = C[w].lit ? S(K(t, h, h + 1.2)) : 0, g = qm(qx(-.72), qz(.3)); return st(qv(g, [(x - 3.5) * 2.22 + (y % 2 ? .5 : -.5), ((GRID - 1) / 2 + .3 - y) * 3.24 - 2.6, l * (1.25 + wv(t, 2, x * .6 + y * .8) * .35)]), qm(g, qx(l * .08)), 1, L(.42 - .25 * S(K(t, 1.6, 3)), 1.08, l), l * .45); },
      gtop: listed, ctop: listed, dtop: listed, atop: listed,
      streak: (i, t) => { const j = DAYS.indexOf(i); if (j < 0) return star(i, t); const a = j * .62 + ramp(t - 7) * W1 * .25, l = S(K(day(t), j - .8, j + .1)), g = Math.max(0, wv(t, 3, -j * .35)) ** 6 * K(t, 7, 9); return st([Math.sin(a) * 3.1, (j - (DN - 1) / 2) * STEP, Math.cos(a) * 3.1], qy(a), .8, .1 + .95 * l, l * .55 + g * .6); },
      ep: star, third: (i, t) => group(G.third, i, t), two: (i, t) => group(G.two, i, t),
      one: (i, t) => i === ONE ? st([0, wv(t, 2) * .06, 0], qy(L(-200, -14, S(K(t, 1.2, 5))) * D2 + wv(t, 1) * .16 * K(t, 3, 7)), 1.42 * L(.004, 1, S(K(t, .45, 1.9))), 1.08 * L(.55, 1, S(K(t, 1.3, 3.6))), 1) : halo(i, t, L(.55, 1, S(K(t, 3.4 + hash(i) * .3, 5.4 + hash(i) * .3))), 1, 1),
      /* number one turns over: who you were this year is on its back */
      type: (i, t, lv) => { const u = t + lv.on; return i === ONE ? st([0, wv(u, 2) * .06, 0], qy(-.2443 + wv(u, 1) * .16 + Math.PI * S(K(t, .1, 3))), 1.46, 1.08, 1) : halo(i, u, 1, 1.14, .5); },
      intro: (i, t, lv) => curtain(i, t + lv.on, .62, .4), award: (i, t, lv) => curtain(i, t + lv.on, .4, .3), board: (i, t, lv) => curtain(i, t + lv.on, .4, .22),
      end: (i, t) => { const c = cellOf[i]; if (!c) return star(i, t); const l = Math.max(0, wv(t, 3, -(c[0] - c[1] * .6) * .3)) ** 8; return st([c[0] * .735, c[1] * 1.09 + wv(t, 2, c[0] * .2) * .09, wv(t, 1, c[0] * .2 - c[1] * .12) * .3 + l * .12], qy(wv(t, 1, c[0] * .2 - c[1] * .12 + 1.57) * .14), .345, 1.08 + l * .55, l * .7); },
    };

    /* the rest of the tunnel: copies of its cards, far to near, until they're too small to see. put(card, place, how solid, how wide): it narrows to a point, and the far
       end melts into the light. They come in from the front to the back, and are gone soon after you leave */
    const TLEN = RINGS * 3.35, DEEP = 460;
    function tunnel(lv, now, put) {
      let a = lv, gone = 0, after = null; const xs = []; while (a && a.n !== 'open') { if (!(a.warp && a.prev)) gone = Math.max(gone, now - a.t0); xs.push(a.x); after = a; a = a.prev; } if (!a) return;
      const t = now - a.t0, warp = after?.warp, u = warp ? now - after.t0 : 0, run = warp ? JL * ride(after, u) : 0, out = 1 - S(K(gone, 0, warp ? .6 : 1)); if (out <= 0 || warp && u >= JT) return;
      const near = all.map(i => [i, F.open(i, t, a)]).sort((p, q) => p[1].p[2] - q[1].p[2]), shut = S(K(u, 0, .9));
      for (let k = Math.ceil((warp ? JL + 60 : DEEP) / TLEN) + (warp && u < .9 ? 6 : 0); k >= (warp ? 0 : 1); k--) for (const [i, c] of near) {
        const z0 = c.p[2] - k * TLEN, z = z0 + run, past = warp && z0 + 14.2 + JL < MOUTH, o = out * S(K(z, -DEEP * .62, -DEEP * .1)) * (past ? 1 - shut : 1) * (a.k ? S(K(t, 1.4 - z * .004, 2.8 - z * .004)) : 1), w = 1 - .8 * K(z, -DEEP * .1, -DEEP * .7); if (o <= .004 || z > 7) continue;
        let p = [c.p[0] * w, c.p[1] * w, z0], q = c.q; for (let j = xs.length - 1; j >= 0; j--) { p = move(xs[j], p); if (xs[j].a) q = qm(qy(xs[j].a), q); } put(i, c, p, q, o, w); }
    }
    /* how far the dark reaches: hardly at all in the tunnel */
    const haze = (lv, now) => { const x = ride(lv, now - lv.t0), of = n => n === 'open' ? .007 : .045; return lv.prev ? L(of(lv.prev.n), of(lv.n), x) * (1 - .7 * Math.sin(x * Math.PI)) : of(lv.n); };

    /* ── the camera: e eye, t looks at, f focus distance, r roll, a how soft the background is, sh where the middle sits, sd shade behind the words, gd gold light, bg light ── */
    const cam = (e, t, o = {}) => ({ e, t, r: 0, f: 0, a: .1, sh: -.3, sd: 1, gd: .3, bg: 1, ...o }), flat = t => cam([wv(t, 1, .6) * .55, wv(t, 1) * .25, FD], [0, 0, 0], { sh: 0, gd: .4, sd: .8 });
    const CAM = {
      first: t => cam([L(2.2, -.4, S(K(t, 0, 5))) + wv(t, 1) * .5, .7, L(13, 15.2, S(K(t, 0, 5.4)))], [0, 0, 0], { gd: L(.2, .55, S(K(t, 0, 3))), bg: L(.95, 1, S(K(t, 0, 2.6))), a: .12 }),
      open: t => cam([wv(t, 1) * .45, wv(t, 1, 1.6) * .35, 6.4], [wv(t, 1, .7) * .5, 0, -6], { r: wv(t, 1, .4) * .16, f: 12, a: .045, sh: -.12, gd: .35 }),
      count: t => cam([wv(t, 1, .5) * .7 - .5, 2.6, 24.2], [0, .1, 0], { a: .12, f: 24, sh: -.41 }),
      cats: t => cam([wv(t, 1, -.4) * 1.7 + .9, .7 + wv(t, 1, .8) * .4, 26.6], [0, 0, 0], { a: .12, gd: .45 }),
      hours: t => cam([wv(t, 1) * 1.6, 1.2, 29.4], [0, 0, 0], { gd: .5, a: .2 }),
      globe: t => cam([0, 1.5 + wv(t, 1) * .7, 29], [0, 0, 0], { f: 24.8, a: .3, gd: .4 }),
      dirs: t => cam([wv(t + 7.5, 1, 2) * .6, 1.5 + wv(t + 7.5, 1) * .7, 26.6], [0, 0, 0], { f: 22.4, a: .3, gd: .55 }),
      film1: t => cam([wv(t, 1, -1.3) * 5, 1.4 + wv(t, 1) * .8, 17.8], [0, -.1, 0], { a: .2 }),
      film2: t => cam([wv(t, 1, 1.5) * 5, 1.4 - wv(t, 1) * .8, 18], [0, -.1, 0], { a: .2 }),
      genre: t => cam([wv(t, 1, -1) * 1.8, .4, 20.5 + wv(t, 1, .6) * .7], [0, 0, 0], { a: .26, r: wv(t, 1, -1) * .045, sd: 1.14 }),
      gtop: flat, ctop: flat, dtop: flat, atop: flat,
      streak: t => { const d = cl(day(t), 0, DN - 1), o = S(K(t, 6.6, 9.6)), a = d * .62 - .2 + o * .4, y = (d - (DN - 1) / 2) * STEP, R = L(15.8, WIDE, o); return cam([Math.sin(a) * R, L(y + 1.1, 1.5 + wv(t, 1) * 1.2, o), Math.cos(a) * R], [0, L(y - .1, 0, o), 0], { f: L(12.8, WIDE - 2.5, o), sh: L(-.3, -.325, o), a: L(.18, .3, o), gd: .5 }); },
      ep: t => cam([wv(t, 1, -1) * 5, 2.3 + wv(t, 1) * .5, 18.4], [0, 1.75, 0], { f: 17.6, a: .14, gd: .5 }),
      third: t => cam([wv(t, 1, .8) * 1.5, .5, 18], [0, 0, 0], { a: .22, gd: .5, sh: -.335 }),
      two: t => cam([wv(t, 1, 2) * 1.3, .5, 16.4], [0, 0, 0], { a: .22, gd: .75 }),
      one: t => { const e = S(K(t, 3.2, 5.4)); return cam([wv(t, 1) * 1.3, .5, L(14.8, 17.2, S(K(t, 3, 6.6)))], [0, 0, 0], { a: .2, bg: L(.85, 1, e), gd: L(.5, 1.1, e) }); },
      type: (t, lv) => cam([wv(t + lv.on, 1) * 1.3, .4, 17], [0, 0, 0], { a: .22, gd: .8 }),
      intro: (t, lv) => cam([wv(t, 1, .6) * .6, .2, FD], [0, 0, 0], { sh: 0, a: .12, sd: .75, gd: L(.2, 1.1, S(K(t + lv.on, 4.7, 7.6))) }),
      award: (t, lv) => { const p = lv.pick ? lv.pick.at : 1e9, h = S(K(t, p + .2, p + 1.3)) * (1 - S(K(t, p + 2.1, p + 3.2))); return cam([wv(t, 1, .6) * .6, wv(t, 1) * .25, FD - h * 1.2], [0, 0, 0], { sh: 0, a: .16, sd: L(.6, .75, S(K(t, p + 2, p + 3))), bg: L(1, .5, h), gd: L(.4, 1.15, S(K(t, p + 2.2, p + 3.4))) }); },
      board: t => cam([wv(t, 1, .6) * .55, wv(t, 1) * .25, FD], [0, 0, 0], { sh: 0, gd: .6, sd: .6 }),
      end: t => cam([wv(t, 1, 1.2) * 2.6, .9 + wv(t, 1) * .8, 27], [0, -.2, 0], { a: .16, sh: -.19, sd: .62, gd: .5 }),
    };
    const dist = c => Math.hypot(c.e[0] - c.t[0], c.e[1] - c.t[1], c.e[2] - c.t[2]), QUICK = { ep: 2, third: 2.4, two: 2.3, type: 1.4, award: 1.9, board: 2.1 }, breath = n => n === 'open' ? 0 : LISTS[n] || CURT(n) ? .003 : .008;

    /* ── one section being played: `prev` is the one it came from, for as long as cards are still on their way ── */
    /* ══ the journey ══
       The sections stand in different places, and the camera travels from one to the next: the cards go ahead and it follows them.
       lv.x says where the section before stands, seen from this one: turned by a, then moved by d */
    const PATH = [[.5, [10, 0, 19]], [-.5, [-10, 4, 17]], [.3, [6, -9, 15]], [-.42, [-9, 7, 20]], [.55, [12, 3, 16]]], HOME = { a: 0, d: [0, 0, 0] }, JL = 92, JT = 3.9, MOUTH = 27;
    const SPOT = { cats: 1, hours: 2, globe: 0, ctop: 3, genre: 2, gtop: 1, dirs: 4, dtop: 1, film1: 0, atop: 3, streak: 2, ep: 0, third: 3, two: 1, one: 4, end: 2, intro: 0 };
    const between = (n, p) => p === 'open' && n === 'count' ? { a: 0, d: [0, 2.4, 14.2 + JL] } : CURT(n) && CURT(p) || n === 'type' && p === 'one' || n === 'one' && p === 'type' || n === 'open' || n === 'first' || n === 'dirs' && p === 'globe' || n === 'globe' && p === 'dirs' ? HOME : n === 'film2' && p === 'film1' ? { a: -.35, d: [-17, 0, 5] } : { a: PATH[SPOT[n] ?? 0][0], d: PATH[SPOT[n] ?? 0][1] };
    const ry = (a, v) => { const c = Math.cos(a), k = Math.sin(a); return [v[0] * c + v[2] * k, v[1], v[2] * c - v[0] * k]; }, move = (x, v) => { if (x === HOME) return v; const u = ry(x.a, v); return [u[0] + x.d[0], u[1] + x.d[1], u[2] + x.d[2]]; }, moved = (x, s) => x === HOME ? s : { ...s, p: move(x, s.p), q: x.a ? qm(qy(x.a), s.q) : s.q };
    /* how far along the camera is */
    const ride = (lv, t) => EZ(lv.warp ? K(t, 0, JT) : QUICK[lv.n] ? K(t, .05, 3) : lv.x === HOME ? K(t, 0, 3.9) : K(t, .2, 4.3));
    /* where the light comes from, and where the dust hangs, carry on from one place to the next */
    const sun = (lv, now) => lv.prev ? L(lv.x.a + sun(lv.prev, now), 0, ride(lv, now - lv.t0)) : 0;
    const FREE = new Set(['count', 'cats', 'hours', 'globe', 'genre', 'dirs', 'one', 'type', 'end', 'intro']);
    const own = (lv, i, t) => lv.n === 'genre' ? F.genre(lv.pm?.[i] ?? i, t, lv, i) : F[lv.n](lv.pm?.[i] ?? i, t, lv);
    function get(lv, i, t) {
      const m = meta[i]; if (m.kind === 'title') return own(lv, i, t); if (m.kind === 'nom' || m.kind === 'win') return prize(m, t, lv);
      if (m.kind === 'day' && lv.n === 'streak') return F.streak(i, t);
      if (lv.list?.has(i)) return strip(lv, i, t);
      const o = own(lv, m.orig, t); return { p: [o.p[0], o.p[1], o.p[2] + .5], q: o.q, s: .004, b: 0, g: 0 };        // out of sight, exactly where its title is, so it can come out of it
    }
    const begin = (n, t0, prev) => ({ n, t0, prev, x: prev ? between(n, prev.n) : HOME, warp: !!prev && n === 'count' && prev.n === 'open', w: prev ? (x => { const a = prev.w.a - x.a, u = ry(a, x.d); return { a, d: [prev.w.d[0] - u[0], prev.w.d[1] - u[1], prev.w.d[2] - u[2]] }; })(between(n, prev.n)) : HOME, k: prev ? prev.k + 1 : 0, end: 1e9, pm: null, list: LISTS[n] ? new Map([...LISTS[n]].map(([i, a]) => [i, { ...a }])) : null, lag: [], sg: [], gh: [], on: n === 'intro' ? 0 : 11.25, set: -1, count: 0, pick: null, calm: false });
    function enter(n, t0, prev, ready, more) {
      const lv = Object.assign(begin(n, t0, prev), more); if (!prev) return lv;
      if (CURT(n) && CURT(prev.n)) { const x = prev.end = t0 - prev.t0; lv.pm = prev.pm; lv.on = prev.on + x; lv.calm = !prev.prev || prev.calm; return lv; }      // the curtains stay where they are
      if (!lv.warp) lv.fly = fly(lv, ready?.goal ? 16 : 70);
      const x = t0 - prev.t0; prev.end = x; if (n === 'type' && prev.n === 'one') lv.on = x;
      if (ready) { lv.pm = ready.pm; lv.list = ready.list; if (ready.goal) { lv.goal = ready.goal; lv.shGoal = lv.sh = ready.shGoal; lv.off = Float32Array.from(ready.goal); } } else finish(places(lv, prev, x)); return lv;
    }
    function* places(lv, prev, x) {
      if (lv.warp) return lv;
      const n = lv.n;
      const c0 = facing(camAt(prev, x)), c1 = facing(camAt({ ...lv, prev: null }, 3.2)), see = (p, c) => { const d = sub(p, c.e), z = Math.max(2, d[0] * c.fw[0] + d[1] * c.fw[1] + d[2] * c.fw[2]); return [(d[0] * c.rt[0] + d[1] * c.rt[1] + d[2] * c.rt[2]) / z * 24, (d[0] * c.up[0] + d[1] * c.up[1] + d[2] * c.up[2]) / z * 24, z]; }, from = i => see(state(prev, meta[i].kind === 'title' ? i : meta[i].orig, x).p, c0), settle = 1.5;
      function* match(ids, slots, pos) { const B = slots.map(j => see(pos(j), c1)), r = yield* nearest(ids.map(from).map(a => B.map(b => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + .05 * (a[2] - b[2]) ** 2))); return r.map(j => slots[j]); }
      if (n === 'type' && prev.n === 'one' || n === 'one' && prev.n === 'type') lv.pm = prev.pm;
      else if (FREE.has(n)) { const sets = n === 'cats' ? CATS : n === 'count' ? [FIN] : n === 'end' ? [all.filter(i => cellOf[i])] : n === 'one' || n === 'type' ? [all.filter(i => i !== ONE)] : [all], pm = [...all];
        for (const g of sets) if (g.length) (yield* match(g, g, j => F[n](j, n === 'genre' ? 0 : settle + 1, lv).p)).forEach((s, q) => { pm[g[q]] = s; }); lv.pm = pm; }
      else if (lv.list) for (let r = 0; r < 5; r++) { const ids = [...lv.list].filter(([, a]) => a.r === r && !a.face).map(a => a[0]); if (ids.length < 2) continue; const js = ids.map(i => lv.list.get(i).j), at = new Map(ids.map(i => [lv.list.get(i).j, strip(lv, i, settle).p])); (yield* match(ids, js, j => at.get(j))).forEach((j, q) => { lv.list.get(ids[q]).j = j; }); }
      return lv;
    }
    const dense = n => n === 'cats' || n === 'hours' || n === 'globe' || n === 'dirs' || n === 'ctop' || n === 'gtop' || n === 'end', packed = n => dense(n) && n !== 'end';
    /* where card i is, t seconds into section lv: they leave as one wave that rolls through the shape, all bending the same way */
    function state(lv, i, t) {
      const p = lv.prev, kind = meta[i].kind; if (!p && kind !== 'title' && kind !== 'nom' && kind !== 'win' && !lv.list?.has(i) && !(kind === 'day' && lv.n === 'streak')) return AWAY;
      const c = get(lv, i, t); if (!p) return c;
      if (lv.warp) { const k = S(K(t, .15, 1.7)); return kind === 'title' && k < 1 ? { ...c, s: Math.max(.004, c.s * k) } : c; }      // it's already standing at the end of the tunnel
      const n = lv.n, pt = t + lv.t0 - p.t0, z = QUICK[n] || 3.05;
      if (lv.calm && kind === 'title') { const e = S(K(t, 0, 1.6)), d = e < 1 ? get(p, i, pt) : c; return e < 1 ? { ...c, b: L(d.b, c.b, e), g: L(d.g, c.g, e) } : c; }
      if (n === 'intro' && kind === 'nom' && meta[i].set === lv.set) return c;
      const a = QUICK[n] ? 0 : (lv.lag[i] ??= (() => { const u = get(p, i, p.end), v = get(lv, i, 2.4); if (n === 'cats') return cl((v.p[0] + 3.8) / 7.6) * .5; const w = u.s < .02 ? v.p : u.p; return cl((w[0] * (lv.k % 2 ? .8 : -.8) + w[1] * .6 + 6) / 12) * .6; })());
      const gh = lv.gh[i] ??= i === ONE && n === 'one' ? 0 : get(lv, i, 3).s < .006 ? 2 : state(p, i, p.end).s < .006 ? 1 : 0;
      const e = EZ(K(t, a, a + z)); if (e >= 1 && gh !== 2) return c;
      const d = moved(lv.x, state(p, i, pt)); if (d.s < .005 && c.s < .005 || i === ONE && n === 'one' && d.s < .1) return c;
      /* no part in the next section: it shrinks away where it is; new to it: it grows where it belongs. Neither crosses anyone's way */
      if (gh === 2) { const o = S(meta[i].kind === 'nom' || meta[i].kind === 'win' ? cl(t / .6) : cl(e / .55)); return { p: [d.p[0], d.p[1], d.p[2] - o * 1.2], q: d.q, s: Math.max(.004, d.s * (1 - o)), b: d.b, g: d.g * (1 - o) }; }
      if (gh === 1) { const o = S(cl((e - .5) / .5)); return { p: [c.p[0], c.p[1], c.p[2] - (1 - o) * 1.2], q: c.q, s: Math.max(.004, c.s * o), b: c.b, g: c.g * o }; }
      const sg = lv.sg[i] ??= dot4(moved(lv.x, get(p, i, p.end + 1.2)).q, get(lv, i, 1.2).q) < 0 ? -1 : 1, to = sg < 0 ? [-c.q[0], -c.q[1], -c.q[2], -c.q[3]] : c.q;
      const w = Math.sin(e * Math.PI) ** 2, q = lv.list && !dense(p.n) ? [L(d.p[0], c.p[0], e), L(d.p[1], c.p[1], S(cl(e / .7))), L(d.p[2], c.p[2], S(cl(e / .7)))] : mix3(d.p, c.p, e), o = view.t, vx = q[0] - o[0], vy = q[1] - o[1], r = Math.hypot(vx, vy) + .5, D = (lv.k % 2 ? 1 : -1) * w * (meta[i].kind === 'title' ? 1.1 : .5);
      const eq = packed(n) && packed(p.n) ? S(cl((e - .2) / .6)) : packed(n) ? S(cl(e / .7)) : packed(p.n) ? S(cl((e - .3) / .7)) : e, bl = 1 + w * (dense(n) || dense(p.n) ? .34 : .12);
      const P = [o[0] + vx * bl - vy / r * D, o[1] + vy * bl + vx / r * D, q[2] - w * (n === 'count' ? 6 : 1.4)]; EE[i] = e;
      if (lv.off && view.rt) { const o = lv.off, j = i * 6, h = Math.cos(e * Math.PI), h2 = 2 * h * h - 1, v = sub(P, view.e), z = Math.max(1, v[0] * view.fw[0] + v[1] * view.fw[1] + v[2] * view.fw[2]) * w, x = (o[j] + o[j + 1] * h + o[j + 2] * h2) * z, y = (o[j + 3] + o[j + 4] * h + o[j + 5] * h2) * z; for (let k = 0; k < 3; k++) P[k] += view.rt[k] * x + view.up[k] * y; }
      return { p: P, q: turn(d.q, to, eq), s: L(d.s, c.s, e) * (1 - .2 * w) * (1 - (lv.sh || 0) * w), b: L(d.b, c.b, e), g: L(d.g, c.g, e) + w * .12 };
    }
    /* ══ the flight plan ══
       Before the cards set off, their whole way is looked at (at a dozen moments) and each gets one gentle curve of its own that keeps
       it clear of the others: where two would cross, one bends to one side of the other's way, a little and early, not a dodge at the last
       moment. off = six numbers a card (how far across and up, and when), sh = how much smaller they are halfway, so there's room. */
    const EE = new Float32Array(MM), KS = 14; let room = [.2, .35];
    function* fly(lv, rounds = 70) {
      const n = lv.n, len = (QUICK[n] || 3.05) + .5, bx = new Float32Array(KS * MM), by = new Float32Array(KS * MM), hx = new Float32Array(KS * MM), hy = new Float32Array(KS * MM), b0 = new Float32Array(KS * MM), b1 = new Float32Array(KS * MM), b2 = new Float32Array(KS * MM), nn = new Float32Array(MM), off = lv.goal ? Float32Array.from(lv.goal) : new Float32Array(MM * 6), G = new Float32Array(MM * 6), keep = lv.off; let area = 0;
      for (let k = 0; k < KS; k++) {
        const t = len * (k + 1.2) / (KS + 1.4), was = view; view = facing(camAt(lv, t)); lv.off = null; const sh = lv.sh; lv.sh = 0;
        for (let i = 0; i < MM; i++) { EE[i] = 1; const a = k * MM + i, s = state(lv, i, t), o = shape(s, view); if (!o) continue; const e = EE[i], w = Math.sin(e * Math.PI) ** 2, h = Math.cos(e * Math.PI); bx[a] = (o.l + o.h) / 2; by[a] = (o.t + o.u) / 2; hx[a] = (o.h - o.l) / 2; hy[a] = (o.u - o.t) / 2; b0[a] = w; b1[a] = w * h; b2[a] = w * (2 * h * h - 1); nn[i] += b0[a] ** 2 + b1[a] ** 2 + b2[a] ** 2; if (k === KS >> 1 && Math.abs(bx[a]) < room[0] && Math.abs(by[a]) < room[1]) area += hx[a] * hy[a] * 4; }
        lv.off = keep; lv.sh = sh; view = was; yield;
      }
      const sh = cl(1 - Math.sqrt(.42 * 4 * room[0] * room[1] / Math.max(area, 1e-6)), n === 'cats' ? .35 : dense(n) && dense(lv.prev.n) ? .2 : 0, .42); if (lv.goal) lv.shGoal = lv.shGoal ?? sh; else lv.shGoal = sh;
      for (let a = 0; a < KS * MM; a++) { const m = 1 - lv.shGoal * b0[a]; hx[a] *= m; hy[a] *= m; }
      const X = new Float32Array(MM), Y = new Float32Array(MM), U = new Float32Array(MM), V2 = new Float32Array(MM), ids = new Int16Array(MM);
      for (let r = 0; r < rounds; r++) {
        G.fill(0); let any = 0;
        for (let k = 0; k < KS; k++) {
          const at = k * MM, nx = k < KS - 1 ? at + MM : at, pv = k ? at - MM : at; let m = 0;
          for (let i = 0; i < MM; i++) { const a = at + i, j = i * 6; if (!hx[a] || b0[a] < .06) { X[i] = 9 + i; if (!hx[a]) continue; } const P = c => bx[c] + off[j] * b0[c] + off[j + 1] * b1[c] + off[j + 2] * b2[c], Q = c => by[c] + off[j + 3] * b0[c] + off[j + 4] * b1[c] + off[j + 5] * b2[c]; X[i] = P(a); Y[i] = Q(a); const p = hx[pv + i] ? pv + i : a, q = hx[nx + i] ? nx + i : a; U[i] = P(q) - P(p); V2[i] = Q(q) - Q(p); ids[m++] = i; }
          for (let x = 0; x < m; x++) { const i = ids[x], a = at + i; for (let y = x + 1; y < m; y++) {
            const j = ids[y], b = at + j, sx = hx[a] + hx[b]; let dx = X[j] - X[i]; if (dx > sx || dx < -sx) continue; const sy = hy[a] + hy[b]; let dy = Y[j] - Y[i]; if (dy > sy || dy < -sy) continue; const wa = b0[a], wb = b0[b]; if (wa + wb < .12) continue;
            let vx = U[j] - U[i], vy = V2[j] - V2[i], vl = Math.hypot(vx, vy), gx, gy, need;
            if (vl > .5 * (sx + sy)) { gx = -vy / vl; gy = vx / vl; let d = dx * gx + dy * gy; if (d < 0 || d === 0 && i & 1) { gx = -gx; gy = -gy; d = -d; } need = (sx * Math.abs(gx) + sy * Math.abs(gy)) * .8 - d; }
            else { const ox = sx - Math.abs(dx), oy = sy - Math.abs(dy); if (ox < oy) { gx = dx < 0 ? -1 : 1; gy = 0; need = ox; } else { gx = 0; gy = dy < 0 ? -1 : 1; need = oy; } }
            if (need <= 0) continue; any += need; const f = need * .5, fa = f * wa / (wa + wb) * 2, fb = f * wb / (wa + wb) * 2, p = i * 6, q = j * 6;
            G[p] -= gx * fa * b0[a]; G[p + 1] -= gx * fa * b1[a]; G[p + 2] -= gx * fa * b2[a]; G[p + 3] -= gy * fa * b0[a]; G[p + 4] -= gy * fa * b1[a]; G[p + 5] -= gy * fa * b2[a];
            G[q] += gx * fb * b0[b]; G[q + 1] += gx * fb * b1[b]; G[q + 2] += gx * fb * b2[b]; G[q + 3] += gy * fb * b0[b]; G[q + 4] += gy * fb * b1[b]; G[q + 5] += gy * fb * b2[b];
          } }
          yield;
        }
        const g = r < rounds * .7 ? .9 : .5; for (let i = 0; i < MM; i++) { const z = g / Math.max(.4, nn[i]); for (let c = 0; c < 6; c++) off[i * 6 + c] = (off[i * 6 + c] + G[i * 6 + c] * z) * .996; }
        if (r % 8 === 7) lv.goal = Float32Array.from(off); if (any < 1e-4) break;
      }
      lv.goal = off;
    }
    /* a few milliseconds of planning a frame; the curves are eased in while the cards have hardly started */
    function steer(lv, dt, ms = 5) {
      if (!lv.prev) { lv.fly = null; return; }
      if (lv.fly) { const t = performance.now(); do if (lv.fly.next().done) { lv.fly = null; break; } while (performance.now() - t < ms); }
      if (!lv.goal) return; if (!lv.off) lv.off = new Float32Array(MM * 6); const k = 1 - Math.exp(-dt * 9); for (let i = 0; i < lv.off.length; i++) lv.off[i] += (lv.goal[i] - lv.off[i]) * k; lv.sh = (lv.sh || 0) + ((lv.shGoal || 0) - (lv.sh || 0)) * k;
    }
    const AWAY = st([0, 0, -20], [0, 0, 0, 1], .004, 0);
    let view = { t: [0, 0, 0] };
    const mixCam = (d, c, e) => { const o = {}; for (const y in c) o[y] = Array.isArray(c[y]) ? mix3(d[y], c[y], e) : L(d[y], c[y], e); return o; };
    function camAt(lv, t) {
      const c = CAM[lv.n](t, lv); c.f = c.f || dist(c); c.z = breath(lv.n); const p = lv.prev; if (!p) return c;
      const e = ride(lv, t); if (e >= 1) return c;
      const d = camAt(p, t + lv.t0 - p.t0); d.e = move(lv.x, d.e); d.t = move(lv.x, d.t); const o = mixCam(d, c, e); if (lv.n === 'one') { const q = 1 - S(K(t, 0, 1.35)); o.bg = Math.max(q, c.bg); o.gd = Math.max(d.gd * q, c.gd); } return o;
    }
    function camera(lv, now) { const c = camAt(lv, now - lv.t0), m = 1 - c.z * Math.sin(now * W1); c.e = [L(c.t[0], c.e[0], m), L(c.t[1], c.e[1], m), L(c.t[2], c.e[2], m)]; c.f *= m; return view = c; }
    /* ══ which card is in front ══
       Cards on their way can meet. Where two do, one passes wholly in front of the other: the one behind is moved further from the
       eye and made bigger by the same amount, which looks exactly the same but means they never cut through each other. Two cards keep
       their order for as long as one covers the other, so nothing ever swaps in plain sight. far[i] is how much further. */
    const far = new Float32Array(MM), pairs = new Map();
    const shape = (s, c) => {      // the four corners as the eye sees them
      if (s.s < .006 || s.b < .002) return null; const ex = qv(s.q, [s.s, 0, 0]), ey = qv(s.q, [0, s.s * 1.5, 0]), d = sub(s.p, c.e), o = { x: [], y: [], z0: 1e9, z1: 0, r: s.s * 1.81, p: s.p, s };
      const eye = v => [v[0] * c.rt[0] + v[1] * c.rt[1] + v[2] * c.rt[2], v[0] * c.up[0] + v[1] * c.up[1] + v[2] * c.up[2], v[0] * c.fw[0] + v[1] * c.fw[1] + v[2] * c.fw[2]], m = eye(d), a = eye(ex), b = eye(ey), th = s.s * .05;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const z = m[2] + u * a[2] + v * b[2]; if (z < .4) return null; o.x.push((m[0] + u * a[0] + v * b[0]) / z); o.y.push((m[1] + u * a[1] + v * b[1]) / z); o.z0 = Math.min(o.z0, z - th); o.z1 = Math.max(o.z1, z + th); }
      o.n = crs(a, b); o.d = o.n[0] * m[0] + o.n[1] * m[1] + o.n[2] * m[2]; o.m = m; o.a = a; o.b = b;
      o.l = Math.min(...o.x); o.h = Math.max(...o.x); o.t = Math.min(...o.y); o.u = Math.max(...o.y); if (o.l > .75 || o.h < -.75 || o.t > .95 || o.u < -.95) return null; return o;
    };
    const covers = (A, B) => { if (A.l > B.h || B.l > A.h || A.t > B.u || B.t > A.u) return false; for (const P of [A, B]) for (let k = 0; k < 4; k++) { const j = (k + 1) & 3, nx = P.y[k] - P.y[j], ny = P.x[j] - P.x[k]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let q = 0; q < 4; q++) { const u = A.x[q] * nx + A.y[q] * ny, v = B.x[q] * nx + B.y[q] * ny; if (u < a0) a0 = u; if (u > a1) a1 = u; if (v < b0) b0 = v; if (v > b1) b1 = v; } if (a1 <= b0 || b1 <= a0) return false; } return true; };
    /* where both are seen: how much further than B's each point of A is, at most and at least (A is wholly in front when the most is under 1) */
    const PX = new Float64Array(32), PY2 = new Float64Array(32), TX2 = new Float64Array(32), TY2 = new Float64Array(32), rr = [1, 1];
    const ratio = (A, B) => { let n = 4; for (let k = 0; k < 4; k++) { PX[k] = A.x[k]; PY2[k] = A.y[k]; } const ar = (B.x[1] - B.x[0]) * (B.y[2] - B.y[0]) - (B.y[1] - B.y[0]) * (B.x[2] - B.x[0]) > 0 ? 1 : -1;
      for (let k = 0; k < 4 && n; k++) { const j = (k + 1) & 3, ex = ar * (B.x[j] - B.x[k]), ey = ar * (B.y[j] - B.y[k]), ox = B.x[k], oy = B.y[k]; let m = 0; for (let i = 0; i < n; i++) { const q = i + 1 === n ? 0 : i + 1, a = ex * (PY2[i] - oy) - ey * (PX[i] - ox), b = ex * (PY2[q] - oy) - ey * (PX[q] - ox); if (a >= 0) { TX2[m] = PX[i]; TY2[m++] = PY2[i]; } if (a >= 0 !== b >= 0) { const e = a / (a - b); TX2[m] = L(PX[i], PX[q], e); TY2[m++] = L(PY2[i], PY2[q], e); } } n = m; for (let i = 0; i < n; i++) { PX[i] = TX2[i]; PY2[i] = TY2[i]; } }
      rr[0] = 0; rr[1] = 1e9; for (let i = 0; i < n; i++) { const qa = A.n[0] * PX[i] + A.n[1] * PY2[i] + A.n[2], qb = B.n[0] * PX[i] + B.n[1] * PY2[i] + B.n[2], za = Math.abs(qa) < 1e-6 ? A.m[2] : cl(A.d / qa, A.z0, A.z1), zb = Math.abs(qb) < 1e-6 ? B.m[2] : cl(B.d / qb, B.z0, B.z1), r = za / zb; if (r > rr[0]) rr[0] = r; if (r < rr[1]) rr[1] = r; }
      if (!n) rr[0] = rr[1] = A.m[2] / B.m[2]; return rr; };
    const nearer = (A, B) => { const r = ratio(A, B); return r[0] * r[1] < 1; };
    /* do the two really touch? (cards lying flat on each other, as in the piles, don't count) */
    const touch = (A, B, thick = .004) => { const d = sub(B.m, A.m), r = A.r + B.r; if (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] > r * r) return false; const na = nrm(A.n), nb = nrm(B.n), ta = A.s.s * thick, tb = B.s.s * thick, dt = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
      const E = [A.a, A.b, na], G = [B.a, B.b, nb], ax = [...E, ...G]; for (const u of E) for (const v of G) ax.push(crs(u, v)); for (const x of ax) { if (dt(x, x) < 1e-9) continue; if (Math.abs(dt(d, x)) > Math.abs(dt(A.a, x)) + Math.abs(dt(A.b, x)) + ta * Math.abs(dt(na, x)) + Math.abs(dt(B.a, x)) + Math.abs(dt(B.b, x)) + tb * Math.abs(dt(nb, x))) return false; } return true; };
    const facing = c => { c.fw = nrm(sub(c.t, c.e)); const rt = nrm(crs(c.fw, [0, 1, 0])), up = crs(rt, c.fw), a = Math.cos(c.r), b = Math.sin(c.r); c.rt = rt.map((v, k) => v * a + up[k] * b); c.up = up.map((v, k) => v * a - rt[k] * b); return c; };
    const held = { n: 0 };
    /* one order from front to back for the whole move: the one they'll have when they've landed. (Deciding it two at a time can
       go round in a circle, A over B over C over A, and then something has to flicker) */
    function lands(lv, a, b) {
      if (!lv.rank) {
        const s = { ...lv, prev: null }, c = facing(camAt(s, 4.2)), A = Array.from({ length: MM }, (_, i) => shape(state(s, i, 4.2), c)), on = [], over = A.map(() => 0), under = A.map(() => []); A.forEach((x, i) => x && on.push(i)); on.sort((p, q) => A[p].l - A[q].l);
        for (let x = 0; x < on.length; x++) for (let y = x + 1; y < on.length && A[on[y]].l < A[on[x]].h; y++) { const p = on[x], q = on[y]; if (!covers(A[p], A[q])) continue; const [u, v] = nearer(A[p], A[q]) ? [p, q] : [q, p]; under[u].push(v); over[v]++; }
        const left = new Set(on), rank = lv.rank = new Int16Array(MM).fill(-1); let k = 0; while (left.size) { let best = -1; for (const i of left) if (best < 0 || (over[i] <= 0) > (over[best] <= 0) || (over[i] <= 0) === (over[best] <= 0) && A[i].m[2] < A[best].m[2]) best = i; rank[best] = k++; left.delete(best); under[best].forEach(v => over[v]--); }
      }
      const A = lv.rank[a], B = lv.rank[b]; return A < 0 && B < 0 ? null : A < 0 ? false : B < 0 ? true : A < B;      // one that's on its way out stays behind
    }
    function order(lv, S, c, now) {
      const show = lv.pick && now - lv.t0 - lv.pick.at < 4.5; far.fill(1); if (!lv.prev && !held.n && !show) { if (pairs.size) pairs.clear(); return far; }
      const Q = S.map(s => shape(s, c)), list = []; for (let i = 0; i < MM; i++) if (Q[i]) list.push(i); list.sort((a, b) => Q[a].l - Q[b].l); held.n = 0; const act = [];
      for (let x = 0; x < list.length; x++) { const i = list[x], A = Q[i]; for (let y = x + 1; y < list.length && Q[list[y]].l < A.h; y++) {
        const j = list[y], B = Q[j]; if (!covers(A, B)) continue; const a = Math.min(i, j), b = i + j - a, key = a * 4096 + b; let p = pairs.get(key);
        if (!p) pairs.set(key, p = { a, b, f: lands(lv, a, b) ?? nearer(Q[a], Q[b]), r: 1, seen: now });
        p.seen = now; const u = ratio(Q[a], Q[b]); { const g = lands(lv, a, b); if (g != null && g !== p.f && (g ? u[0] : 1 / u[1]) <= 1.0003 && EE[a] > .9 && EE[b] > .9) p.f = g; } p.r = p.f ? u[0] : 1 / u[1]; if (p.r > .998) held.n++; act.push(p); } }
      for (const [k, p] of pairs) if (p.seen !== now) pairs.delete(k);
      if (held.n && lv.rank) act.sort((p, q) => lv.rank[p.f ? p.a : p.b] - lv.rank[q.f ? q.a : q.b]); if (held.n) for (let r = 0; r < 60; r++) { let ch = false; for (const p of act) { const a = p.f ? p.a : p.b, b = p.f ? p.b : p.a; const w = Math.min(40, far[a] * p.r * 1.002);      // always a card's thickness apart: two at the same depth would flicker
        if (far[b] < w - 1e-5) { far[b] = w; ch = true; } } if (!ch) break; }
      return far;
    }
    const settled = 4.9;                                     // by now every card has landed: the section before it can be let go
    /* the bookcases, board by board: put up around the cards once they stand. When you leave each one stays whole: it slides back until it's
       clear of the cards, then leans and sinks out of sight, the lowest first. (Also when you've already pressed on to the section after.) */
    function boards(lv, now, put) {
      let a = lv, x = 0, far = 15; const xs = []; while (a && a.n !== 'cats') { x = now - a.t0; far = a.n === 'count' ? 26 : 15; xs.unshift(a.x); a = a.prev; } if (!a || x > 2.6) return;
      const out = a !== lv, u = out ? Math.min(now - a.t0, a.end ?? 1e9) : now - a.t0, k = a.prev || a.k ? S(K(u, 2.9, 4.3)) : 1; if (k < .004) return;
      const id = [0, 0, 0, 1], C = SHELF.cases, tier = [...new Set(C.map(c => c.top))].sort((p, q) => p - q);
      C.forEach(({ x: cx, w, top, ys }, c) => {
        const e = cl(k * 1.4 - c * .12), lo = ys[ys.length - 1] - .1, h = top - lo, g = w * S(cl(e * 2.6)); if (e < .004) return;       // coming in: from behind, so the boards slide in between the rows, never through a card
        const d = tier.indexOf(top) * .05, o = out ? S(K(x, d, d + 1.35)) : 0, v = out ? K(x, d + .5, d + 2.1) : 0, fall = v * v * (3 - 2 * v) * v, back = -9 * (1 - e) - far * o, drop = -24 * fall, lean = -.6 * fall, cy = top - h / 2, sn = Math.sin(lean), co = Math.cos(lean), q = lean ? qx(lean) : id, dim = 1 - .55 * fall;
        const one = (p, size, b, m) => { const y = p[1] - cy, z = p[2]; let t = { p: [p[0], cy + y * co - z * sn + drop, y * sn + z * co + back], q }; for (const X of xs) t = moved(X, t); put(t.p, t.q, size, b * dim, m); };
        one([cx, cy, -.63], [g, h, .04], .34, 1);                                                                           // its back
        one([cx, top - SHELF.SIGN / 2, .02], [g, SHELF.SIGN, 1.24], .5, 1); [top, top - SHELF.SIGN].forEach(y => one([cx, y, .65], [g, .03, .04], 1, 2));      // the sign
        ys.forEach(y => { one([cx, y - .03, 0], [g, .09, 1.24], .8, 1); one([cx, y, .63], [g, .024, .05], .9, 2); });
        [-1, 1].forEach(n => { one([cx + n * (g / 2 - .05), cy, 0], [.1, h, 1.27], .7, 1); one([cx + n * (g / 2 - .05), cy, .65], [.03, h, .03], .9, 2); });
      });
    }
    return { boards, SHELF, lands, ride, sun, move, moved, tunnel, haze, echoes: (Math.ceil(DEEP / TLEN) + 1) * N, C, N, MM, ONE, TOP, CATS, BARS, BX, BW, TOPV, LOV, DN, meta, faces, day, begin, places, fly, steer, enter, state, camera, set room(r) { room = r; }, slots, board, curt: CURT, px: [wx, wy], order, facing, shape, touch, covers, nearer, ratio, held, settled, RY, QUICK };
  }

  /* ══ where the tall picture sits in the window: [scale, left, top], for the section (scene) and for the headline ══ */
  const AFN = { first: [1.02, 540, 1250, 1330, 550], open: [1.35, 540, 1070, 1250, 540], count: [1.06, 540, 1315, 1330, 545], cats: [1, 540, 1280, 1340, 560], hours: [1, 540, 1285, 1370, 560], globe: [1.12, 540, 1235, 1360, 550], dirs: [1, 540, 1225, 1360, 555], film1: [1.05, 540, 1200, 1360, 550], film2: [1.05, 540, 1200, 1360, 550], genre: [1.12, 540, 1240, 1330, 540], streak: [1, 540, 1250, 1360, 560], ep: [1.05, 540, 1240, 1360, 540], third: [1.05, 540, 1300, 1360, 555], two: [1.1, 540, 1265, 1360, 550], one: [1.1, 540, 1265, 1360, 550], type: [1.1, 540, 1265, 1360, 550], end: [.79, 540, 1155, 1370, 592], intro: [.95, 540, 1165, 1350, 560], award: [.9, 540, 1034, 1345, 552], board: [.94, 540, 1050, 1345, 548], list: [.95, 540, 1165, 1350, 570] };
  function layout(vw, vh, { top = 0, bottom = 0 } = {}) {
    if (vw > vh * 1.1) {
      const k = Math.min(vw / 1920, vh / 1080), ox = (vw - 1920 * k) / 2, oy = (vh - 1080 * k) / 2;
      return { wide: true, u: k * .8, scene: n => { const [s, cx, cy, dx, dy] = AFN[n] || AFN.list; return [k * s, ox + k * (dx - s * cx), oy + k * (dy - s * cy)]; }, head: [k * .8, ox + k * 29, oy + k * 150] };
    }
    /* a phone: the words up under the marks, the cards between them and the buttons, whatever the screen's length */
    const free = vh - top - bottom, k = Math.min(vw / W, free / 1570), x = (vw - W * k) / 2, y = top - 120 * k, a = [k, x, y + (free - 1570 * k) * .7];
    return { wide: false, u: k, scene: () => a, head: [k, x, y] };
  }

  /* ══ drawing ══ */
  const HEAD = '#version 300 es\nprecision highp float;precision highp sampler2DArray;';
  const LIGHT = `uniform float uSw,uSa;
vec3 env(vec3 r){float a=atan(r.x,r.z);vec3 c=mix(vec3(.012,.035,.02),vec3(.05,.12,.07),smoothstep(-.6,.9,r.y));c+=vec3(1.,.94,.8)*1.9*smoothstep(.42,.62,r.y)*smoothstep(.98,.8,r.y)*smoothstep(1.3,.5,abs(a+.5));c+=vec3(1.,.74,.34)*2.2*exp(-pow((a-1.25)*3.2,2.))*smoothstep(-.7,0.,r.y);c+=vec3(.5,.95,.65)*.8*exp(-pow((a+1.7)*3.5,2.));c+=vec3(1.,.93,.78)*1.1*uSa*exp(-pow((a-uSw)*3.2,2.));return min(c,vec3(1.5));}
vec3 soft(vec3 r){float a=atan(r.x,r.z);vec3 c=mix(vec3(.012,.035,.02),vec3(.06,.12,.08),smoothstep(-.6,.9,r.y));return c+vec3(1.,.94,.8)*.55*smoothstep(.1,.75,r.y)*smoothstep(1.1,.7,r.y)*smoothstep(1.9,.1,abs(a+.5));}`;
  const VIEW = `uniform mat3 uR;uniform vec3 uE;uniform vec2 uP;uniform float uF,uSh;uniform vec4 uA4;
vec4 project(vec3 v){float n=.3,f=2400.;vec4 g=vec4(v.x*uP.x,v.y*uP.y-uSh*v.z,(-(f+n)*v.z-2.*f*n)/(f-n),-v.z);g.xy=g.xy*uA4.xz+uA4.yw*g.w;return g;}`;
  const FULL = 'out vec2 u;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;u=p;gl_Position=vec4(p*2.-1.,.9999,1.);}';
  const SRC = {
    card: [VIEW + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 i0;layout(location=3)in vec4 i1;layout(location=4)in vec4 i2;layout(location=5)in vec4 i3;out vec3 vN,vW;out vec2 vU;out vec3 vI;out float vK;flat out vec2 vL;
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 w=rot(i1,aP*i2.xyz)+i0.xyz;vN=rot(i1,aN/i2.xyz);vW=w;vU=aP.xy;vK=aN.z;vI=vec3(i0.w,i2.w,i3.z);vL=i3.xy;gl_Position=project(uR*(w-uE)*i3.w);}`,
    LIGHT + `in vec3 vN,vW;in vec2 vU;in vec3 vI;in float vK;flat in vec2 vL;uniform sampler2DArray uA,uB,uC;uniform vec3 uE;uniform float uBg,uFg;uniform vec2 uLy;out vec4 o;vec3 ly(vec3 v){return vec3(v.x*uLy.x-v.z*uLy.y,v.y,v.z*uLy.x+v.x*uLy.y);}
void main(){vec3 n=ly(normalize(vN)),v=ly(normalize(uE-vW)),r=reflect(-v,n);float b=vI.x,g=vI.y,nv=abs(dot(n,v));vec3 c;
 if(vI.z>.5){vec3 m=vI.z>1.5?vec3(1.,.66,.25):vec3(.03,.2,.095);c=m*(env(r)*.9+.34+.5*max(dot(n,normalize(vec3(.3,.7,.8))),0.))*b*mix(.55,1.,clamp(vU.y+.5,0.,1.));}
 else if(abs(vK)<.5)c=vec3(1.,.68,.3)*(env(r)*1.2+.1+g*.9)*(b*.85+.05);
 else{bool fr=vK>0.;vec2 q=vec2(fr?vU.x/2.:-vU.x/2.,-vU.y/3.)+.5;float l=fr?vL.x:vL.y;vec3 t=l>=${NOM0}.?texture(uC,vec3(q,l-${NOM0}.),-.45).rgb:l>=${HERO0}.?texture(uB,vec3(q,l-${HERO0}.),-.45).rgb:texture(uA,vec3(q,l),-.45).rgb;t=pow(t,vec3(2.2));
  c=t*(.62+.55*max(dot(n,normalize(vec3(-.25,.55,.85))),0.))*1.12+soft(r)*(.04+.14*pow(1.-nv,3.));vec2 e=vec2(1.,1.5)-abs(vU);c+=vec3(1.,.74,.36)*smoothstep(.03,.0,min(e.x,e.y))*(.12+g*1.1);c*=b;}
 float d=length(uE-vW);c=mix(vec3(.004,.016,.009)*uBg,c,exp(-max(d-17.,0.)*uFg));if(vI.z<.5)c*=mix(.3,1.,smoothstep(2.,7.,d));o=vec4(c,1.+min(vI.z,0.));}`],
    text: [`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;uniform vec3 uO;uniform vec4 uTf,uA4;uniform float uSc,uPiv;out vec3 vN,vW;out vec2 vU;out float vK;
void main(){vec3 p=aP*uSc+vec3(uO.x-uPiv,0.,0.);float a=uTf.x,b=uTf.y;mat3 ry=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a)),rx=mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));p=rx*(ry*p);vN=rx*(ry*aN);p+=vec3(uPiv,uO.y+uTf.z,uO.z);vW=p;vU=aU;vK=aN.z;float w=(2600.-p.z)/2600.;vec2 s=vec2((p.x-540.)/540.,(p.y-1300.)/960.),c0=vec2(0.,340./960.);gl_Position=vec4((s+c0*w)*uA4.xz+uA4.yw*w,(-p.z/3000.)*w,w);}`,
    LIGHT + `in vec3 vN,vW;in vec2 vU;in float vK;uniform sampler2D uX;out vec4 o;void main(){float e=1.;if(abs(vK)>.5){float a=texture(uX,vU).a;e=clamp((a-.5)/max(fwidth(a),.001)+.5,0.,1.);if(e<=.01)discard;}vec3 n=normalize(vN),v=normalize(vec3(540.,1300.,2600.)-vW),r=reflect(-v,n);vec3 c=vK>.5?vec3(.98,.915,.76)*(.93+.14*n.x)+env(r)*.05:vec3(1.,.62,.22)*(soft(r)*.6+.4);o=vec4(c,e);}`],
    back: [FULL, `in vec2 u;out vec4 o;uniform float uT,uBg,uGd,uSh,uWide;uniform vec3 uPb;uniform vec2 uV;void main(){vec2 s=vec2((u.x*uV.x-uPb.y)/(uPb.x*1080.),1.-((1.-u.y)*uV.y-uPb.z)/(uPb.x*1920.)),p=(s-vec2(.5,.5+uSh*.5))*vec2(mix(1.,.72,uWide),1.7778);float d=length(p);vec3 c=mix(vec3(.006,.082,.038),vec3(.0008,.0075,.004),smoothstep(0.,1.05,d));
 float w=.41888*uT;vec2 q=p+.16*vec2(sin(p.y*3.1+w),cos(p.x*2.7-w));q+=.09*vec2(sin(q.y*5.3-2.*w+1.),cos(q.x*4.7+w));float s1=exp(-pow((q.y+.42*q.x-.02+.08*sin(w))*3.1,2.)),s2=exp(-pow((q.y-.6*q.x+.34-.07*cos(w))*3.8,2.));
 c+=vec3(.003,.082,.04)*s1*smoothstep(1.,.1,d)+vec3(.002,.05,.034)*s2*smoothstep(1.1,.2,d);c+=vec3(.15,.074,.012)*uGd*(exp(-d*d*8.)*.85+.35*s1*exp(-d*d*3.));o=vec4(c*uBg,1.);}`],
    dust: [VIEW + `uniform float uT,uAp;uniform vec3 uC;out vec2 q;out float vA;float h(float n){return fract(sin(n*127.1)*43758.5453);}
void main(){float i=float(gl_InstanceID);q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 b=vec3(h(i),h(i+9.),h(i+21.))*vec3(18.,22.,26.),dr=vec3(sin(uT*.41888+i)*.7,sin(uT*.41888+i*1.7)*1.1,cos(uT*.41888+i*2.1)*.7),p=mod(b+dr-uC+vec3(9.,11.,13.),vec3(18.,22.,26.))-vec3(9.,11.,13.)+uC,v=uR*(p-uE);float s0=.013+.02*h(i+5.),s=s0+uAp*abs(-v.z/uF-1.)*.8;v.xy+=q*s;vA=pow(s0/s,1.35)*(.35+.65*sin(uT*.41888*(2.+mod(i,3.))+i*2.)*.5+.3)*smoothstep(6.,11.,-v.z);gl_Position=project(v);}`,
    'in vec2 q;in float vA;uniform float uBg;out vec4 o;void main(){float d=dot(q,q);if(d>1.)discard;o=vec4(vec3(1.,.72,.36)*vA*smoothstep(1.,.25,d)*1.9*uBg,0.);}'],
    shade: [FULL, 'in vec2 u;out vec4 o;uniform float uK,uWide;void main(){float a=pow(smoothstep(.36,.8,u.y),1.15)*.9+smoothstep(.16,.0,u.y)*.55,b=smoothstep(.56,.1,u.x)*.84+smoothstep(.16,.0,u.y)*.18;o=vec4(0.,0.,0.,mix(a,b,uWide)*uK);}'],
    blur: [FULL, 'in vec2 u;out vec4 o;uniform sampler2D uX;uniform vec2 uD;uniform float uTh;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-9;i<=9;i++){float g=exp(-float(i*i)/32.);c+=max(texture(uX,u+uD*float(i)).rgb-uTh,0.)*g;w+=g;}o=vec4(c/w,1.);}'],
    end: [FULL, `in vec2 u;out vec4 o;uniform sampler2D uX,uB1;uniform float uT,uGl;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 p=u-.5,d=1./vec2(textureSize(uX,0));vec3 c=min(texture(uX,u).rgb,2.),m=(min(texture(uX,u+vec2(d.x,0.)).rgb,2.)+min(texture(uX,u-vec2(d.x,0.)).rgb,2.)+min(texture(uX,u+vec2(0.,d.y)).rgb,2.)+min(texture(uX,u-vec2(0.,d.y)).rgb,2.))*.25;c=max(c+clamp((c-m)*.45,-.06,.06),0.);if(uGl>0.)c+=texture(uB1,u).rgb*uGl;c*=1.-dot(p,p)*.55;vec3 x=max(c,0.);x=mix(x,.78+.22*(1.-exp(-(x-.78)/.22)),step(.78,x));c=pow(x,vec3(1./2.2));c+=(h(gl_FragCoord.xy+fract(uT)*vec2(311.,173.))-.5)*.008;o=vec4(clamp(c,0.,1.),1.);}`],
  };

  function create(canvas, G, { picture, onframe = () => {}, small = false, pixels = 2 } = {}) {
    const M = moves(G), gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    let R = null, dead = false, coming = null, letters = [], raf = 0, now = 0, last = 0, cur = null, big = null, oldBig = null, vw = 1, vh = 1, lay = null, playing = false;
    /* how much the device can take. An ordinary computer screen is drawn half as large again and shrunk to fit, which keeps small posters
       crisp; when frames come too slowly that goes first, then the glow, and only then a little sharpness */
    const DPR = root.devicePixelRatio || 1, fit = Math.min(pixels, DPR), extra = !small && DPR < 1.5 ? 1.5 * DPR : 0;
    const STEPS = [...(extra ? [{ px: extra, ms: 4, glow: .9 }] : []), { px: fit, ms: 4, glow: .9 }, { px: fit, ms: 2, glow: 0 }, { px: fit * .8, ms: 2, glow: 0 }, { px: fit * .6, ms: 2, glow: 0 }]; let q = 0, slow = 0, seen = 0, sum = 0;
    /* posters as sharp as this screen can show them */
    const fine = !small && Math.max(root.screen?.height || 0, root.innerHeight || 0) * (extra || DPR) > 1300, PW = small ? 342 : 500, PH = PW * 1.5, BWd = small ? 780 : fine ? 1200 : 780, BHt = BWd * 1.5, NW = small ? 400 : 600, NH = NW * 1.5;

    function build() {
      gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); const AN = gl.getExtension('EXT_texture_filter_anisotropic');
      const prog = ([v, f]) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([k, s]) => { const h = gl.createShader(k); gl.shaderSource(h, HEAD + s); gl.compileShader(h); gl.attachShader(p, h); }); gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error('Rewind shader: ' + (gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map(h => gl.getShaderInfoLog(h)).join(' ')));
        const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = { at: gl.getUniformLocation(p, a.name), t: a.type }; } return { p, u }; };
      const r = { prog: Object.fromEntries(Object.entries(SRC).map(([k, s]) => [k, prog(s)])), empty: gl.createVertexArray(), glyphs: {} };
      const arr = (w, h, n) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(h)) + 1, gl.RGBA8, w, h, n); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (AN) gl.texParameterf(gl.TEXTURE_2D_ARRAY, AN.TEXTURE_MAX_ANISOTROPY_EXT, small ? 4 : 16); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.CLAMP_TO_EDGE)); return t; };
      r.small = arr(PW, PH, G.own + 1 + M.faces.length); r.big = arr(BWd, BHt, M.TOP.length + 1); r.nom = arr(NW, NH, G.awards ? SETS * 5 + MOST : 1);
      r.card = slab(2, 3, .085, .13, 6); r.block = slab(1, 1, 1, .12, 4); r.plank = slab(1, 1, 1, .004, 1, 90); r.planks = new Float32Array(16 * 90); r.echo = slab(2, 3, .085, .13, 2, M.echoes); r.echoes = new Float32Array(16 * M.echoes); r.inst = new Float32Array(16 * M.MM); r.bars = new Float32Array(16 * 200);
      const f = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES); r.maxMs = f?.length ? f[0] : 0; r.hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? gl.RGBA16F : gl.RGBA8;
      return r;
    }
    /* a slab with rounded corners, its front facing you */
    function slab(w, h, d, r, seg, most = Math.max(200, M.MM)) {
      const o = []; [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sy, k]) => { for (let i = 0; i <= seg; i++) { const a = (k + i / seg) * Math.PI / 2; o.push([sx * (w / 2 - r) + Math.cos(a) * r, sy * (h / 2 - r) + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); } });
      const v = [], z = d / 2; o.forEach((a, i) => { const b = o[(i + 1) % o.length]; v.push(0, 0, z, 0, 0, 1, a[0], a[1], z, 0, 0, 1, b[0], b[1], z, 0, 0, 1, 0, 0, -z, 0, 0, -1, b[0], b[1], -z, 0, 0, -1, a[0], a[1], -z, 0, 0, -1); [[a, z], [a, -z], [b, -z], [a, z], [b, -z], [b, z]].forEach(([p, y]) => v.push(p[0], p[1], y, p[2], p[3], 0)); });
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      [[0, 0], [1, 12]].forEach(([l, s]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, s); });
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, 64 * most, gl.DYNAMIC_DRAW); for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(2 + k); gl.vertexAttribPointer(2 + k, 4, gl.FLOAT, false, 64, k * 16); gl.vertexAttribDivisor(2 + k, 1); }
      return { vao, ib, n: v.length / 6 };
    }
    /* a solid letter: its outline is followed in the site's own font, then given depth */
    function glyph(ch) {
      if (R.glyphs[ch]) return R.glyphs[ch];
      const FS = 384, DEP = .17, pad = 16, font = `${FS}px "Bebas Neue"`, c = document.createElement('canvas'); let g = c.getContext('2d', { willReadFrequently: true }); g.font = font; const m = g.measureText(ch), adv = m.width; c.width = Math.ceil(adv) + pad * 2 + 8; c.height = FS * .8 + pad * 2 + (ch.charCodeAt(0) > 126 ? FS * .24 : 0) | 0; const base = c.height - pad - 8; g = c.getContext('2d', { willReadFrequently: true }); g.font = font; g.fillStyle = '#fff'; g.fillText(ch, pad, base);
      const cw = c.width, chh = c.height, d = g.getImageData(0, 0, cw, chh).data, s = 2, at = (x, y) => x < 0 || y < 0 || x >= cw || y >= chh ? 0 : d[(y * cw + x) * 4 + 3] / 255, v = [], u = 1 / FS, pt = (x, y) => [(x - pad + .5) * u, (base - y - .5) * u];
      const nor = (x, y) => { x |= 0; y |= 0; const gx = at(x + 3, y) - at(x - 3, y) + at(x + 3, y + 2) - at(x - 3, y + 2) + at(x + 3, y - 2) - at(x - 3, y - 2), gy = at(x, y + 3) - at(x, y - 3) + at(x + 2, y + 3) - at(x + 2, y - 3) + at(x - 2, y + 3) - at(x - 2, y - 3), n = Math.hypot(gx, gy) || 1; return [-gx / n, gy / n]; };
      for (let y = 0; y < chh - s; y += s) for (let x = 0; x < cw - s; x += s) {
        const val = [at(x, y), at(x + s, y), at(x + s, y + s), at(x, y + s)], b = val.map(z => z > .5); if (b[0] === b[1] && b[1] === b[2] && b[2] === b[3]) continue;
        const q4 = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]], pts = []; for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; if (b[k] !== b[j]) { const e = (.5 - val[k]) / (val[j] - val[k]); pts.push([L(q4[k][0], q4[j][0], e), L(q4[k][1], q4[j][1], e)]); } }
        for (let k = 0; k + 1 < pts.length; k += 2) { const A = pt(...pts[k]), B = pt(...pts[k + 1]), nA = nor(...pts[k]), nB = nor(...pts[k + 1]); [[A, 0, nA], [A, -DEP, nA], [B, -DEP, nB], [A, 0, nA], [B, -DEP, nB], [B, 0, nB]].forEach(([w, z, n]) => v.push(w[0], w[1], z, n[0], n[1], 0, 0, 0)); }
      }
      const x0 = -pad * u, x1 = (cw - pad) * u, y0 = (base - chh) * u, y1 = base * u; [[0, 1], [-DEP, -1]].forEach(([z, n]) => [[x0, y0, 0, 1], [x1, y0, 1, 1], [x1, y1, 1, 0], [x0, y0, 0, 1], [x1, y1, 1, 0], [x0, y1, 0, 0]].forEach(a => v.push(a[0], a[1], z, 0, 0, n, a[2], a[3])));
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, o); });
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
      return R.glyphs[ch] = { vao, t, n: v.length / 8, adv: adv * u, lsb: -m.actualBoundingBoxLeft * u };
    }

    /* the pictures: picture(what, w, h) → a canvas (rewind/player.js draws them, with a stand-in when one can't be had) */
    async function pictures(progress = () => {}) {
      const jobs = [['back', r => r.small, 0, PW, PH, {}]]; for (let i = 0; i < G.own; i++) jobs.push(['poster', r => r.small, i + 1, PW, PH, { card: G.cards[i] }]); M.faces.forEach((p, i) => jobs.push(['face', r => r.small, G.own + 1 + i, PW, PH, { p }]));
      M.TOP.forEach((i, k) => jobs.push(['poster', r => r.big, k, BWd, BHt, { card: G.cards[i], large: true }])); jobs.push(['badge', r => r.big, M.TOP.length, BWd, BHt, { badge: G.badge }]);
      let n = 0, next = 0; const mine = R; if (G.awards) blank = await picture('back', NW, NH, {});
      await Promise.all(Array.from({ length: 8 }, async () => { while (next < jobs.length && !dead && R === mine) { const [kind, tex, layer, w, h, o] = jobs[next++], c = await picture(kind, w, h, o); if (dead || R !== mine || gl.isContextLost()) return; gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex(R)); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); progress(++n / jobs.length); } }));
      if (dead || R !== mine) return; [R.small, R.big].forEach(t => { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }); if (hand) deal(hand.at, hand.pics, true);
      for (const ch of new Set('0123456789.' + letters.join(''))) { glyph(ch); await new Promise(r => setTimeout(r)); if (dead || R !== mine) return; }
    }

    /* the awards' pictures: put up when an award is about to be seen (their backs first when the pictures are late, so nothing old ever shows) */
    let hand = null, blank = null; const deals = {}, frame = () => new Promise(r => { const t = setTimeout(r, 50); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
    async function deal(at, pics, again) {
      if (!G.awards || dead) return; hand = { at, pics }; const mine = R, my = deals[at] = {}, put = (k, c) => { if (dead || R !== mine || deals[at] !== my || gl.isContextLost()) return false; gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.nom); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, at + k, NW, NH, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); return true; }, mip = () => { gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.nom); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); };
      /* one a frame, so handing them over never holds up the movement */
      const each = async f => { for (let k = 0; k < pics.length; k++) { await frame(); if (!put(k, await f(k))) return; } await frame(); if (!dead && R === mine && !gl.isContextLost()) mip(); };
      const all = pics.map(p => picture(p.kind, NW, NH, p)); all.forEach(x => x.catch(() => {})); const ready = Promise.all(all); if (blank && !again && await Promise.race([ready.then(() => false), new Promise(r => setTimeout(r, 700, true))])) await each(() => blank); await ready; await each(k => all[k]);
    }
    /* ── the surfaces, sized to the window ── */
    function surfaces() {
      const s = STEPS[q], px = s.px, w = Math.max(2, Math.round(vw * px)), h = Math.max(2, Math.round(vh * px)), key = [w, h, s.ms, s.glow].join(); if (R.key === key) return; R.key = key;
      canvas.width = w; canvas.height = h; (R.old || []).forEach(f => f()); R.old = [];
      const tex = (a, b, f) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, a, b); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)); R.old.push(() => gl.deleteTexture(t)); return t; };
      const fb = (a, b, ms, dep, f = R.hdr) => { const o = { b: gl.createFramebuffer(), w: a, h: b, t: null }; gl.bindFramebuffer(gl.FRAMEBUFFER, o.b); const rb = (k, at) => { const x = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, x); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, k, a, b); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, x); R.old.push(() => gl.deleteRenderbuffer(x)); };
        if (ms) rb(f, gl.COLOR_ATTACHMENT0); else { o.t = tex(a, b, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0); } if (dep) rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT); R.old.push(() => gl.deleteFramebuffer(o.b)); return o; };
      const ms = Math.min(s.ms, R.maxMs); R.scene = fb(w, h, ms, true); R.flat = ms ? fb(w, h, 0, false) : R.scene; const gw = Math.max(8, w / 6 | 0), gh = Math.max(8, h / 6 | 0); R.glow = s.glow ? [fb(gw, gh, 0, false), fb(gw, gh, 0, false)] : null; R.px = px;
    }
    const use = (name, o) => { const p = R.prog[name]; gl.useProgram(p.p); for (const k in o) { const l = p.u[k]; if (!l) continue; const v = o[k]; if (Array.isArray(v)) v.length === 9 ? gl.uniformMatrix3fv(l.at, false, v) : gl['uniform' + v.length + 'fv'](l.at, v); else if (l.t === gl.SAMPLER_2D || l.t === gl.SAMPLER_2D_ARRAY) gl.uniform1i(l.at, v); else gl.uniform1f(l.at, v); } return p; };
    const bind = (n, t, k = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(k, t); }, tri = () => { gl.bindVertexArray(R.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const ndc = ([k, x, y]) => [k * W / vw, 2 * (x + k * 540) / vw - 1, k * H / vh, 1 - 2 * (y + k * 960) / vh];
    const PY = 1 / Math.tan(19 * D2); let V = null, aff = null, C = null;
    function affine(lv, t) { const c = lay.scene(lv.n), p = lv.prev; if (!p || !lay.wide) return c; const e = M.ride(lv, t); if (e >= 1) return c; return mix3(affine(p, t + lv.t0 - p.t0), c, e); }
    /* a point of the scene → where it is in the window (for the words that follow it) */
    function toScreen(w) { const v = sub(w, C.e), z = v[0] * C.fw[0] + v[1] * C.fw[1] + v[2] * C.fw[2], x = v[0] * C.rt[0] + v[1] * C.rt[1] + v[2] * C.rt[2], y = v[0] * C.up[0] + v[1] * C.up[1] + v[2] * C.up[2]; return [aff[1] + aff[0] * (x * PY * 16 / 9 / z * .5 + .5) * W, aff[2] + aff[0] * (.5 - (y * PY / z + C.sh) * .5) * H]; }

    function draw() {
      surfaces(); const lv = cur, x = now - lv.t0; if (lv.prev && x > M.settled) lv.prev = null;
      C = M.camera(lv, now); M.facing(C); aff = affine(lv, x);
      const m = now % 7.5, sw = cl(m / 5), pxs = PY * 960 * aff[0] * R.px;
      V = { uR: [C.rt[0], C.up[0], -C.fw[0], C.rt[1], C.up[1], -C.fw[1], C.rt[2], C.up[2], -C.fw[2]], uE: C.e, uP: [PY * 16 / 9, PY], uF: C.f, uSh: C.sh, uA4: ndc(aff), uPb: aff, uV: [vw, vh], uT: now * .4, uBg: C.bg, uGd: C.gd, uAp: C.a, uPx: pxs, uFg: M.haze(lv, now), uLy: [Math.cos(M.sun(lv, now)), Math.sin(M.sun(lv, now))], uWide: lay.wide ? 1 : 0, uSw: L(-2.4, 2.6, sw), uSa: Math.sin(sw * Math.PI) ** 2 };
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.scene.b); gl.viewport(0, 0, R.scene.w, R.scene.h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); use('back', V); tri();
      /* the cards */
      const I = R.inst, all = []; for (let i = 0; i < M.MM; i++) all[i] = M.state(lv, i, x); const far = M.order(lv, all, C, now); let n = 0;
      for (let i = 0; i < M.MM; i++) { const s = all[i]; if (s.s < .006 || s.b < .002) continue; const me = M.meta[i], o = G.cards[me.orig], c = me.kind === 'title' ? M.TOP.indexOf(i) : -1, j = n * 16;
        I[j] = s.p[0]; I[j + 1] = s.p[1]; I[j + 2] = s.p[2]; I[j + 3] = s.b; I[j + 4] = s.q[0]; I[j + 5] = s.q[1]; I[j + 6] = s.q[2]; I[j + 7] = s.q[3]; I[j + 8] = I[j + 9] = I[j + 10] = s.s; I[j + 11] = Math.max(0, s.g);
        I[j + 12] = me.kind === 'nom' ? NOM0 + me.set * 5 + me.k : me.kind === 'win' ? NOM0 + SETS * 5 + me.k : me.kind === 'face' ? G.own + 1 + me.face : c >= 0 ? HERO0 + c : (o.same ?? me.orig) + 1; I[j + 13] = i === M.ONE && G.badge && (lv.n === 'type' || lv.prev?.n === 'type') ? HERO0 + M.TOP.length : 0; I[j + 14] = 0; I[j + 15] = far[i]; n++; }
      const nb = blocks(lv, x); bind(0, R.small, gl.TEXTURE_2D_ARRAY); bind(1, R.big, gl.TEXTURE_2D_ARRAY); bind(2, R.nom, gl.TEXTURE_2D_ARRAY); gl.enable(gl.DEPTH_TEST); use('card', { ...V, uA: 0, uB: 1, uC: 2 });
      /* the tunnel goes on behind everything, so what's really on stage is drawn over it */
      let ne = 0; const E = R.echoes; M.tunnel(lv, now, (i, c, p, r, o, w) => { if (ne >= M.echoes) return; E.set([p[0], p[1], p[2], c.b, r[0], r[1], r[2], r[3], c.s * w, c.s * w, c.s * w, c.g, (G.cards[i].same ?? i) + 1, 0, o - 1, 1], ne++ * 16); });
      if (ne) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(R.echo.vao); gl.bindBuffer(gl.ARRAY_BUFFER, R.echo.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, E, 0, ne * 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, R.echo.n, ne); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); }
      [[R.card, I, n], [R.block, R.bars, nb], [R.plank, R.planks, planks(lv)]].forEach(([mesh, data, k]) => { if (!k) return; gl.bindVertexArray(mesh.vao); gl.bindBuffer(gl.ARRAY_BUFFER, mesh.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, k * 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.n, k); });
      gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE); { const o = { a: 0, d: [0, 0, 0], ...lv.w }, T0 = { a: o.a, d: [0, 0, 0] }, e = M.move(o, C.e), [a, b, c] = [C.rt, C.up, C.fw].map(v => M.move(T0, v)); use('dust', { ...V, uR: [a[0], b[0], -c[0], a[1], b[1], -c[1], a[2], b[2], -c[2]], uE: e, uC: [e[0] + c[0] * 12, e[1] + c[1] * 12, e[2] + c[2] * 12] }); } gl.bindVertexArray(R.empty); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 150);
      gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use('shade', { uK: Math.min(1.1, C.sd * (lv.k ? 1 : K(x, .6, 2)) * (lay.wide && M.curt(lv.n) ? 1.6 : 1)), uWide: V.uWide }); tri();
      [oldBig, big].forEach(b => b && headline(b)); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      if (R.flat !== R.scene) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.scene.b); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.flat.b); gl.blitFramebuffer(0, 0, R.scene.w, R.scene.h, 0, 0, R.scene.w, R.scene.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.scene.b); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
      if (R.glow) { const [a, b] = R.glow; gl.viewport(0, 0, a.w, a.h); gl.bindFramebuffer(gl.FRAMEBUFFER, b.b); bind(0, R.flat.t); use('blur', { uX: 0, uD: [1 / a.w, 0], uTh: .97 }); tri(); gl.bindFramebuffer(gl.FRAMEBUFFER, a.b); bind(0, b.t); use('blur', { uX: 0, uD: [0, 1 / a.h], uTh: 0 }); tri(); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); bind(0, R.flat.t); if (R.glow) bind(1, R.glow[0].t); use('end', { uX: 0, uB1: 1, uT: now, uGl: R.glow ? STEPS[q].glow : 0 }); tri();
    }
    /* the best episode's bars, and gold leaf falling at the very end */
    function blocks(lv, x) {
      let n = 0, X = null; const put = (p, r, s, b, m, g = 0) => { if (X) { const o = M.moved(X, { p, q: r }); p = o.p; r = o.q; } R.bars.set([p[0], p[1], p[2], b, r[0], r[1], r[2], r[3], s[0], s[1], s[2], g, 0, 0, m, 1], n * 16); n++; };
      const e = lv.n === 'ep' ? [x, 1e9] : lv.prev?.n === 'ep' ? [now - lv.prev.t0, lv.prev.end] : null; X = lv.n !== 'ep' && lv.prev?.n === 'ep' ? lv.x : null;
      if (e && e[0] < e[1] + 1.6) M.BARS.forEach((b, i) => { const k = S(K(e[0], .1 + i * .06, 1.7 + i * .06)) * (1 - S(K(e[0], e[1] + i * .04, e[1] + 1.1 + i * .04))), h = (b.v - M.LOV) * 3.85 / (M.TOPV - M.LOV) * k; if (h > .002) put([M.BX(i), h / 2, 0], [0, 0, 0, 1], [M.BW * .7, h, M.BW * .7], 1 + Math.max(0, wv(e[0], 3, -i * .5)) ** 6 * .35, b.v >= M.TOPV - 1e-9 ? 2 : 1); });
      X = null; const leaf = (a, u) => a.n === 'end' ? S(K(u, .5, 3)) : a.n === 'board' ? .8 * S(K(u, .5, 3)) : a.n === 'intro' ? S(K(u, 5.6, 8)) : a.n === 'award' && a.pick ? S(K(u, a.pick.at + 2.5, a.pick.at + 3.9)) : 0, f = .55 * Math.max(leaf(lv, x), lv.prev ? leaf(lv.prev, now - lv.prev.t0) * (1 - S(K(x, 0, 1.1))) : 0);
      if (f > .01) for (let i = 0; i < 90 && n < 200; i++) { const v = 1 + (i % 2), y = 9 - ((hash(i + 3) + now * v / P * .45) % 1) * 18, px = (hash(i + 31) - .5) * 10 + Math.sin(now * W1 * .8 + i) * .4, z = -3 + hash(i + 57) * 7; if (Math.hypot(px, y + 1) < 2.4 && z > 0) continue; put([px, y, z], qm(qy(i + now * W1 * (1 + i % 3 * .5)), qx(i * 2 + now * W1 * (1.5 + i % 4 * .5))), [.085 * f, .15 * f, .012], .85, i % 4 ? 2 : 1); }
      return n;
    }
    function planks(lv) { let n = 0; M.boards(lv, now, (p, q, s, b, m) => { if (n < 90) R.planks.set([...p, b, ...q, ...s, 0, 0, 0, m, 1], n++ * 16); }); return n; }
    /* the big number (or word), turning into place */
    function headline(b) {
      const e = O(K(now, b.a, b.a + 1.8)), o = S(K(now, b.b, b.b + .75)), s = b.text(now - b.a); if (e <= 0 || o >= 1 || !s) return; const CAP = 310, X = 84;
      let sc = CAP / .7, w = 0; for (const ch of s) w += glyph(ch).adv; if (w * sc > 930) sc = 930 / w; const piv = X + w * sc * .5;
      gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      const p = use('text', { ...V, uA4: ndc(lay.head), uTf: [L(-1.35, -.2 + wv(now - b.a, 1) * .1, e) + o * 1.25, L(.5, .03, e) - o * .3, L(-260, 0, e) + o * 160, 0], uSc: sc, uPiv: piv, uX: 0 }); if (R.flat !== R.scene) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA, gl.ONE, gl.ZERO); gl.blendColor(0, 0, 0, Math.min(cl(e * 3), 1 - o));
      let x = X - sc * glyph(s[0]).lsb; for (const ch of s) { const g = glyph(ch); gl.uniform3f(p.u.uO.at, x, H - 580, 0); bind(0, g.t); gl.bindVertexArray(g.vao); gl.drawArrays(gl.TRIANGLES, 0, g.n); x += g.adv * sc; } gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.DEPTH_TEST);
    }

    function* plan(lv, from) { yield* M.places(lv, from, from.end); lv.prev = from; yield* M.fly(lv); }
    /* once a section has settled: where every card will go next, a couple of milliseconds a frame, looked at again now and then */
    function ahead() {
      if (!coming || cur.prev || now - cur.t0 < M.settled) return; if (coming.done) { if (now - coming.at > 6) coming = { n: coming.n }; return; }
      if (!coming.job) { coming.at = now; coming.lv = M.begin(coming.n, now, cur); coming.job = plan(coming.lv, { ...cur, end: now - cur.t0 }); }
      const t = performance.now(); do if (coming.job.next().done) { coming.done = true; coming.job = null; coming.lv.prev = null; return; } while (performance.now() - t < 2);
    }
    /* ── the clock: stops while the page is hidden, never jumps after a hiccup ── */
    function tick(ms) {
      raf = 0; if (!playing || dead) return; raf = requestAnimationFrame(tick); if (!R || !cur) return;
      const dt = last ? (ms - last) / 1000 : 0; last = ms; now += Math.min(dt, .05); M.steer(cur, Math.min(dt, .05)); draw(); onframe(now - cur.t0, cur.n); ahead();
      if (dt > 0 && dt < .25) { seen++; sum += dt; if (seen >= 40) { if (sum / seen > .0215) slow++; else slow = 0; if (slow >= 2 && q < STEPS.length - 1) { q++; slow = 0; } seen = sum = 0; } }
    }
    const lost = e => { e.preventDefault(); R = null; }, back = () => { R = build(); pictures(); };
    canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back);
    R = build();
    const api = {
      pictures, toScreen, moves: M, get now() { return now; }, get level() { return q; }, get cards() { return M.MM; },
      size(w, h, edges) { vw = w; vh = h; lay = layout(w, h, edges); M.room = lay.wide ? [.34, .2] : [.2, .35]; api.at = lay; return lay; },
      /* go(id, { at, text }): the next section starts from wherever everything is now */
      go(id, head, after, show) {
        /* show (the awards): { pics, count, win }: whose pictures, and who has already won */
        let more = null; if (show) { const busy = [cur?.set, cur?.prev?.set], set = show.keep && cur?.set >= 0 ? cur.set : [0, 1, 2].find(x => !busy.includes(x)); more = { set, count: show.count ?? show.pics.length, pick: show.win >= 0 && show.win != null ? { k: show.win, at: -10 } : null }; if (id === 'board') { more.set = -1; deal(SETS * 5, show.pics); } else if (!show.keep) deal(id === 'intro' ? set * 5 + 2 : set * 5, show.pics); }
        if (cur) cur.end = now - cur.t0; const ready = coming?.n === id && coming.done && now - coming.at < 12 ? coming.lv : null; coming = after ? { n: after } : null; if (big) { big.b = now; oldBig = big; } cur = M.enter(id, now, cur, ready, more); big = head ? { a: now + head.at, b: 1e9, text: head.text } : null; },
      /* the winner's picked: k, among the nominees on stage */
      pick(k) { if (cur?.n === 'award') cur.pick = { k, at: now - cur.t0 }; },
      /* the letters the headlines will need: made while the pictures load */
      letters(a) { letters = a; },
      play() { if (!playing && !dead) { playing = true; last = 0; raf = requestAnimationFrame(tick); } }, pause() { playing = false; cancelAnimationFrame(raf); },
      /* tests: one frame at an exact moment */
      step(dt) { now += dt; M.steer(cur, dt); draw(); onframe(now - cur.t0, cur.n); return gl.getError(); },
      /* a picture of what's on stage, once everything stands still: w × h, px times as fine. use(canvas) gets it before anything else is drawn */
      shoot(w, h, edges, px, use) {
        const was = { now, vw, vh, lay, prev: cur.prev, on: cur.on, old: oldBig }, order = M.order, hazeKey = STEPS[q], lv = cur, wait = { streak: 7.45, one: 7.5, intro: 9, cats: 5.5, genre: 6 }[lv.n] ?? 5.2, ones = new Float32Array(M.MM).fill(1); let ok = false;
        now = Math.max(now, lv.t0 + (lv.pick ? lv.pick.at + 4.5 : wait), (big?.a ?? 0) + 3); lv.prev = null; if (M.curt(lv.n) && lv.n !== 'intro') lv.on = Math.max(lv.on, 9); oldBig = null; M.order = () => ones; STEPS[q] = { px, ms: px > 1.5 && w * h * px * px > 5e6 ? 2 : 4, glow: .9 };
        try { api.size(w, h, edges); draw(); ok = !gl.isContextLost() && gl.getError() === 0; if (ok) use(canvas); }
        finally { STEPS[q] = hazeKey; M.order = order; now = was.now; lv.prev = was.prev; lv.on = was.on; oldBig = was.old; vw = was.vw; vh = was.vh; lay = was.lay; api.at = lay; M.room = lay.wide ? [.34, .2] : [.2, .35]; draw(); }
        return ok; },
      stop() { dead = true; playing = false; cancelAnimationFrame(raf); canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
    };
    return api;
  }
  const api = { stage, moves, layout, create, wave: { S, K, O, EZ, cl } };
  root.MSSRewindEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
