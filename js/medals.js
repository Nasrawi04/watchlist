/* ═══════════════════════════════════════════════════════════════
   medals.js — the site's medals (054_official_challenges_medals.sql)
   All drawn here as SVG — no image files — so they're sharp at any size
   and the same in light and dark.

   All of them are cut metal: facets lit from the top left, an enamel face, a raised emblem. What a medal is for decides its
   FRAME (a cog, a blossom, a compass…), what you did decides its METAL. How to design new ones: docs/official-challenges-design.md

   MSSMedal.challenge(place, cat, o)   a friends' challenge: hangs from a ribbon, 1 gold "1ST" (a sun), 2 silver "2ND"
                                       (a crest), 3+ bronze "3RD+" (a coin); null = in progress, grey. The enamel and
                                       the emblem follow "What counts" (cat).
   MSSMedal.official(key, o)           an official challenge: its own frame and scene, the same for everyone who finishes.
                                       key = one of MSSMedal.OFFICIAL. o.team = { color }: a team's version, its metal in their colour
                                       'year-2027-movies' (tv · anime · cartoons, any year) is a year medal (157) — yearMedal below
   MSSMedal.year(key)                  → { year, cat, name, accent, light } of a year medal's key, or null
   MSSMedal.officialName(key)          'Halloween', 'Movies 2027'
   MSSMedal.stage(key)                 the dark stage its challenge is shown on, as CSS values (style="…") for .cx-stage
   MSSMedal.OFFICIAL                   [{ key, name }] — the official artwork
   MSSMedal.achievement(key, level, o) an achievement (060): level 1 bronze, 2 silver, 3 gold, 4 green (the top); its own
                                       frame. o.at = the number on the plate (e.g. 1000 → "1K").
   MSSMedal.ACH                        { key: { name, em, shape, en, about } } — the achievements
   MSSMedal.member(o)                  the MSF Member medal (075): everyone's, from the day they joined — a gold rosette, a
                                       film-strip ring, the site's logo on a light face (so all of it shows), two ribbon tails
   MSSMedal.memberFor(since)           how long they've been here — "12 days" → "5 months"
                                       → "1.5 years" (months as a decimal of a year)
   MSSMedal.identity(key, o)           an Entertainment identity's emblem (config.js mssIdentity's key: a genre, 'All-Rounder', or
                                       movies · tv · anime · cartoons): a frame, metal and enamel of its own; no plate, no ribbon — nothing was won
   MSSMedal.secret(key, o)             a secret medal (077) — Easter eggs; MSSMedal.SECRET
                                       = { key: { name, about } } (e.g. 'perfect-corner')
   o = { size (px, default 120), locked (grey), label (aria-label — omit for
         decorative use next to a visible name) }

   Adding official artwork: a name in OFF, a drawing in METAL (or a frame + metal in OFF and a scene in SCENE) and its
   STAGE. Original artwork only — no studio logos or characters.
═══════════════════════════════════════════════════════════════ */
const MSSMedal = (() => {
  let uid = 0;
  /* Cut metal: a shape's edge is a band of facets, each lit by which way it faces (light from the top left).
     A metal is a ramp of eight shades, dark → light. */
  const METALS = {
    bronze: ['#3F1F0E', '#5F3016', '#80451F', '#A25E2E', '#C27C45', '#DC9C66', '#F0BE8E', '#FFE4C6'],
    silver: ['#2E343C', '#4A525C', '#68717C', '#8A939E', '#ACB4BE', '#CBD1D8', '#E4E8EC', '#FFFFFF'],
    gold:   ['#4A2C06', '#70480E', '#966618', '#BC8A2A', '#DBAE45', '#F0CB66', '#FBE39B', '#FFF8DC'],
    green:  ['#042A1B', '#08462D', '#0E6641', '#178A58', '#2FAE74', '#5FCF98', '#9DEBC2', '#E2FFEF'],
    iron:   ['#120B1C', '#241633', '#3B264F', '#5A3D74', '#8A5A4A', '#C97A35', '#F5A44C', '#FFD79A'],
    clay:   ['#2A1209', '#48200F', '#6B331A', '#8F4C2A', '#B36A42', '#CF8A60', '#E7AE88', '#FBDCC4'],
    holo:   ['#2B2450', '#3C4C8C', '#4B83B5', '#4FB0A6', '#86C08A', '#D9C36A', '#E6A0C4', '#F6E4FF'],
  };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const rampOf = c => [.78, .6, .4, .18].map(t => mix(c, '#000000', t)).concat([c], [.28, .52, .8].map(t => mix(c, '#FFFFFF', t)));   // a team's colour as a metal
  const n1 = v => +v.toFixed(1);
  /* Shapes round (0,0), about 52 across from the middle: lists of points, or a radius for every angle */
  const polar = (fn, n = 96) => [...Array(n)].map((_, i) => { const a = i / n * 2 * Math.PI, q = fn(a, i); return [q * Math.sin(a), -q * Math.cos(a)]; });
  const spikes = (n, R, r0, R2) => [...Array(n * 2)].map((_, i) => { const a = i * Math.PI / n, q = i % 2 ? r0 : (i / 2) % 2 && R2 ? R2 : R; return [q * Math.sin(a), -q * Math.cos(a)]; });
  const ngon = (n, R, turn = 0) => [...Array(n)].map((_, i) => { const a = (i + turn) * 2 * Math.PI / n; return [R * Math.sin(a), -R * Math.cos(a)]; });
  const pow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  const SHAPE = {
    reel:    () => polar(a => 50 + 2.4 * Math.max(-1, Math.min(1, 3 * Math.cos(a * 18))), 144),              // a film reel's toothed edge
    screen:  () => [...Array(72)].map((_, i) => { const a = i * Math.PI / 36; return [52 * pow(Math.sin(a), .42), -46 * pow(Math.cos(a), .42)]; }),   // an old TV's front
    octstar: () => spikes(8, 54, 41.5),                                                                  // two squares turned on each other
    star:    () => polar(a => { const t = (a * 5 / (2 * Math.PI)) % 1, d = Math.abs(t - .5) * 2; return 39 + 17 * d ** 1.7; }, 100),                  // a fat five-pointed star
    cog:     () => [...Array(12)].flatMap((_, i) => [[-.5, 45], [-.3, 53], [.3, 53], [.5, 45]].map(([o, q]) => { const a = (i + o * .74) * Math.PI / 6; return [q * Math.sin(a), -q * Math.cos(a)]; })),
    shield:  () => { const L = [[0, -54], [13, -48], [29, -45], [47, -46], [48, -24], [46, -4], [40, 16], [29, 34], [14, 47], [0, 55]]; return L.concat(L.slice(1, -1).reverse().map(([x, y]) => [-x, y])); },
    blossom: () => polar(a => { const t = (a * 5 / (2 * Math.PI) + .5) % 1 * 2 - 1, d = Math.abs(t); return 54 - 14 * d ** 3.2 - (d < .16 ? (1 - d / .16) * 6 : 0); }, 120),   // five petals, each with its notch
    splat:   () => polar(a => 47 + 4.6 * Math.cos(a * 7) + 1.8 * Math.cos(a * 3 + 1), 112),                // a drop of paint
    compass: () => spikes(8, 55, 36, 47),
    hex:     () => ngon(6, 54),
    seal:    () => polar(a => 48.5 + 2.6 * Math.cos(a * 15) + 1.3 * Math.sin(a * 4 + .6), 120),          // wax, pressed by hand
    crest:   () => ngon(10, 53),
    sun:     () => spikes(14, 51, 41.5),
    coin:    () => polar(a => 48 + 1.2 * Math.cos(a * 20), 120),
    thorns:  () => spikes(13, 57, 42, 50),
    drip:    () => polar(a => { const d = (Math.abs(a - Math.PI)) / 1.25, w = Math.max(0, 1 - d); return 48 + (w ? w ** .5 * (4 + 5 * Math.cos((a - Math.PI) * 9)) : .8 * Math.cos(a * 5)); }, 144),    // clay, running down
    rosette: () => spikes(24, 52, 46),
  };
  const path = (P, k = 1) => 'M' + P.map(([x, y]) => `${n1(x * k)} ${n1(y * k)}`).join('L') + 'Z';
  // the band between the shape and the same shape k times its size, as lit facets (neighbours of one shade are one path)
  function facets(P, k, ramp) {
    const N = P.length, out = []; let run = null;
    for (let i = 0; i < N; i++) {
      const [x, y] = P[i], [u, v] = P[(i + 1) % N], dx = u - x, dy = v - y, L = Math.hypot(dx, dy) || 1;
      const lit = (dy / L) * -.55 + (-dx / L) * -.83, c = ramp[Math.max(0, Math.min(7, Math.round(3.7 + lit * 3.6)))];
      if (run && run.c === c) run.p.push([u, v]); else out.push(run = { c, p: [[x, y], [u, v]] });
    }
    return out.map(f => `<path d="M${f.p.concat([...f.p].reverse().map(([x, y]) => [x * k, y * k])).map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}Z" fill="${f.c}" stroke="${f.c}" stroke-width=".4"/>`).join('');
  }
  /* A medal's body at (x, y): facets · a dark groove · a thin inner edge · the enamel face (E = [light, middle, dark]) with
     a gleam. k: how far in the face starts; size: under 50px the facets
     are one gradient (nobody can see them); face: the face's own shape (a circle's radius), when it isn't the frame's */
  function body(id, shape, ramp, E, x, y, inside, o = {}) {
    const P = SHAPE[shape](), k = o.k || .84, round = o.face, lite = o.size && o.size <= 50,
      F = (m, f) => round ? `<circle r="${n1(round * m)}" ${f}/>` : `<use href="#${id}p" transform="scale(${+(k * m).toFixed(3)})" ${f}/>`;
    return `<defs><path id="${id}p" d="${path(P)}"/>
        <linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${ramp[7]}"/><stop offset=".35" stop-color="${ramp[5]}"/><stop offset=".6" stop-color="${ramp[2]}"/><stop offset=".82" stop-color="${ramp[6]}"/><stop offset="1" stop-color="${ramp[3]}"/></linearGradient>
        <linearGradient id="${id}e" x1=".2" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="${ramp[7]}"/><stop offset=".45" stop-color="${ramp[5]}"/><stop offset="1" stop-color="${ramp[3]}"/></linearGradient>
        <radialGradient id="${id}f" cx=".4" cy=".25" r=".9"><stop offset="0" stop-color="${E[0]}"/><stop offset=".5" stop-color="${E[1]}"/><stop offset="1" stop-color="${E[2]}"/></radialGradient>
        <clipPath id="${id}c">${F(.9, '')}</clipPath></defs>
      <g transform="translate(${x} ${y})"><use href="#${id}p" transform="scale(1.015)" fill="${ramp[0]}"/>${lite ? `<use href="#${id}p" fill="url(#${id}m)"/>` : facets(P, round ? .55 : k, ramp)}
        ${F(1.015, `fill="${ramp[0]}"`)}${F(.975, `fill="url(#${id}m)"`)}${F(.92, `fill="${E[2]}"`)}
        <g clip-path="url(#${id}c)">${F(.9, `fill="url(#${id}f)"`)}${inside}<path d="M-46 4C-44-22-24-42 4-42c18 0 32 7 40 18C18-28-22-26-46 4Z" fill="#FFF" opacity=".13"/></g></g>`;
  }
  // the emblem raised out of the enamel: a dark edge under it, metal on top
  const raised = (id, em, dark, z = 1.78, dy = 0) => `<g transform="translate(${n1(-12 * z)} ${n1(-12 * z + dy)}) scale(${z})"><g fill="${dark}" transform="translate(.55 .8)">${em}</g><g fill="url(#${id}e)">${em}</g></g>`;
  // the plate with its words
  const plate = (id, ramp, dark, y, w, txt, fs, len) => `<path d="M${60 - w} ${y}h${w * 2}l-5 11.5 5 11.5h${-w * 2}l5-11.5Z" fill="url(#${id}m)" stroke="${ramp[0]}" stroke-width=".8"/><path d="M${60 - w + 4.2} ${y + 2.1}h${w * 2 - 8.4}l-3.9 9.4 3.9 9.4h${-(w * 2 - 8.4)}l3.9-9.4Z" fill="${dark}"/>
      <text x="60" y="${n1(y + 11.5 + fs * .35)}" text-anchor="middle" font-family="Bebas Neue, Oswald, sans-serif" font-size="${fs}" letter-spacing=".5" fill="${ramp[7]}"${len ? ` textLength="${len}" lengthAdjust="spacingAndGlyphs"` : ''}>${txt}</text>`;

  // Emblems — simple silhouettes on a 24×24 grid
  const EM = {
    sparkles: '<path d="M12 2.5c.6 3.8 2.2 5.4 6 6-3.8.6-5.4 2.2-6 6-.6-3.8-2.2-5.4-6-6 3.8-.6 5.4-2.2 6-6Z"/><path d="M18.5 13.5c.3 2 1.1 2.8 3 3-1.9.3-2.7 1.1-3 3-.3-1.9-1.1-2.7-3-3 1.9-.2 2.7-1 3-3Z"/><path d="M5.5 14.5c.25 1.6.9 2.3 2.5 2.5-1.6.25-2.25.9-2.5 2.5-.25-1.6-.9-2.25-2.5-2.5 1.6-.2 2.25-.9 2.5-2.5Z"/>',
    movies: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 3.2a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Zm0 9a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6ZM7.5 9.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Zm9 0a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6ZM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/>',
    tv: '<path fill-rule="evenodd" d="M4 7.5h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5Zm1.6 2.2v7.6h12.8V9.7Z"/><path d="m8.2 2.6 3.8 3.6 3.8-3.6.9.9L13.4 7h-2.8L7.3 3.5Z"/><rect x="7" y="19.5" width="10" height="1.8" rx=".9"/>',
    anime: '<path fill-rule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19ZM7.6 10a2.1 2.6 0 1 0 0 5.2 2.1 2.6 0 0 0 0-5.2Zm8.8 0a2.1 2.6 0 1 0 0 5.2 2.1 2.6 0 0 0 0-5.2Zm-6.4 7.4c1.3.9 2.7.9 4 0Z"/>',
    cartoons: '<path d="M20.6 2.4c.6.6.6 1.5 0 2.1l-8.4 9.4-2.1-2.1 9.4-8.4c.6-.6 1.5-.6 2.1 0Z"/><path d="M8.6 12.7l2.7 2.7c.3 3-1.6 5.7-5 6.1-1.7.2-3 0-3.8-.4 1.1-.8 1.4-1.9 1.5-3.2.2-3 2-5.1 4.6-5.2Z"/>',
  };
  Object.assign(EM, {
    play: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm-2.3 5.6v8.8l7-4.4Z"/>',
    tvStar: '<path fill-rule="evenodd" d="M4 7.5h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5Zm8 2.3-1.2 2.5-2.7.4 2 1.9-.5 2.7 2.4-1.3 2.4 1.3-.5-2.7 2-1.9-2.7-.4Z"/><path d="m8.2 2.6 3.8 3.6 3.8-3.6.9.9L13.4 7h-2.8L7.3 3.5Z"/>',
    tvDone: '<path fill-rule="evenodd" d="M4 7.5h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5Zm11.9 3.4-5 5-2.8-2.8-1.3 1.3 4.1 4.1 6.3-6.3Z"/><path d="m8.2 2.6 3.8 3.6 3.8-3.6.9.9L13.4 7h-2.8L7.3 3.5Z"/>',
    star: '<path d="m12 2 3 6.3 6.9.9-5 4.8 1.2 6.9L12 17.6l-6.1 3.3 1.2-6.9-5-4.8 6.9-.9Z"/>',
    list: '<rect x="3" y="4" width="3.4" height="3.4" rx="1"/><rect x="8.5" y="4.6" width="12.5" height="2.2" rx="1.1"/><rect x="3" y="10.3" width="3.4" height="3.4" rx="1"/><rect x="8.5" y="10.9" width="12.5" height="2.2" rx="1.1"/><rect x="3" y="16.6" width="3.4" height="3.4" rx="1"/><rect x="8.5" y="17.2" width="9" height="2.2" rx="1.1"/>',
    note: '<path fill-rule="evenodd" d="M5 2.5h10l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 20V4a1.5 1.5 0 0 1 1-1.5Zm2.5 8v1.8h9v-1.8Zm0 3.8v1.8h9v-1.8Zm0 3.8v1.8h6v-1.8Z"/>',
    hourglass: '<path d="M6 2.5h12v2h-1.2c0 3.2-1.6 5.6-3.6 7.5 2 1.9 3.6 4.3 3.6 7.5H18v2H6v-2h1.2c0-3.2 1.6-5.6 3.6-7.5-2-1.9-3.6-4.3-3.6-7.5H6Zm3.5 2c.1 1.7.9 3.2 2.5 4.5 1.6-1.3 2.4-2.8 2.5-4.5Zm2.5 10.2c-1.6 1.1-2.6 2.6-2.8 4.8h5.6c-.2-2.2-1.2-3.7-2.8-4.8Z"/>',
    trophy: '<path fill-rule="evenodd" d="M7 3h10v1.5h3.5V7c0 2.6-1.8 4.6-4.3 5-.8 1.8-2.3 3.1-4.2 3.4V18h3.5v2.5h-7V18H12v-2.6c-1.9-.3-3.4-1.6-4.2-3.4-2.5-.4-4.3-2.4-4.3-5V4.5H7Zm-1.6 3.4V7c0 1.2.6 2.2 1.6 2.7V6.4Zm13.2 0H17v3.3c1-.5 1.6-1.5 1.6-2.7Z"/>',
    compass: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm4.6 5.4-6.5 2.7-2.7 6.5 6.5-2.7Zm-4.6 3.3a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6Z"/>',
  });
  /* Achievements (060) — the levels come from the database (achievements_state). shape: the frame says what it's for, whatever
     the level; en: its enamel. The level is the metal (bronze · silver · gold · green) and the number on the plate */
  const ACH = {
    watched:        { name: 'Titles watched',    em: 'play', shape: 'reel', en: ['#A33A34', '#6B1D22', '#2A080C'],      about: 'Movies and shows you’ve marked Watched or To Be Continued.' },
    episodes:       { name: 'Episodes watched',  em: 'tv', shape: 'screen', en: ['#3D78BE', '#1F477F', '#0A1A38'],        about: 'Every episode from your shows’ progress — rewatches count again.' },
    episodes_rated: { name: 'Episodes rated',    em: 'tvStar', shape: 'octstar', en: ['#6E63C4', '#3F3688', '#17123E'],    about: 'Episodes you’ve rated.' },
    rated:          { name: 'Titles rated',      em: 'star', shape: 'star', en: ['#B0522A', '#742F14', '#2E1006'],      about: 'Titles you’ve watched and given a score.' },
    hours:          { name: 'Hours watched',     em: 'hourglass', shape: 'cog', en: ['#2F8C92', '#155158', '#051F24'], about: 'Movie runtimes plus your episodes — about 42 minutes each (anime 24, cartoons 22). Rewatches count again.' },
    shows:          { name: 'Shows finished',    em: 'tvDone', shape: 'shield', en: ['#A8385E', '#6C1D3A', '#2A0816'],    about: 'Shows — anime and cartoons too — you’ve marked Watched.' },
    anime:          { name: 'Anime fan',         em: 'anime', shape: 'blossom', en: ['#A65AAE', '#6A2E7A', '#280D33'],     about: 'Anime you’ve watched.' },
    cartoons:       { name: 'Cartoon fan',       em: 'cartoons', shape: 'splat', en: ['#37A58F', '#156A5D', '#052B27'],  about: 'Cartoons you’ve watched.' },
    genres:         { name: 'Genres explored',   em: 'compass', shape: 'compass', en: ['#3C5FA6', '#20386E', '#0A1430'],   about: 'Different genres among what you’ve watched — there are 24.' },
    lists:          { name: 'Lists made',        em: 'list', shape: 'hex', en: ['#7C8A34', '#4C581C', '#1B2108'],      about: 'Lists you’ve made.' },
    notes:          { name: 'Reviews written',     em: 'note', shape: 'seal', en: ['#9C2F2B', '#651719', '#280607'],      about: 'Titles you’ve reviewed.' },
    challenges:     { name: 'Challenges joined', em: 'trophy', shape: 'crest', en: ['#C0792A', '#7E4812', '#331A04'],    about: 'Challenges you’ve joined — friends’ and official.' },
  };
  const LEVEL = [null, ['bronze', 'Bronze'], ['silver', 'Silver'], ['gold', 'Gold'], ['green', 'Green']];
  const short = n => n >= 1000 ? (Math.round(n / 100) / 10) + 'K' : String(n);
  const PLACE = p => p == null ? null : p === 1 ? ['gold', '1ST'] : p === 2 ? ['silver', '2ND'] : ['bronze', '3RD+'];

  // Official artwork: colours + a scene on the face
  const OFF = {
    // about: what the medal stands for, in a sentence or two (its card shows it, not the challenge's rules — owner, 22 Dec 2026)
    halloween:        { name: 'Halloween',      metal: 'iron', shape: 'thorns', hi: '#4A2A78', lo: '#2B1748', em: '#F7A24A',
      about: 'Spooky season 2026, survived. A jack-o’-lantern under a full moon, for everyone who made it through the night.' },
    'melting-mask':   { name: 'Melting Mask',   metal: 'clay', shape: 'drip',   hi: '#4A1418', lo: '#330D10', em: '#C9824F',
      about: 'For seeing Clayface while it was new in cinemas. A mask of clay, melting under the stage light. Take a bow.' },
    arrakis:          { name: 'Walked the Desert',   // Dunesday (152): drawn in METAL
      about: 'All three Dune films, the last one during Dunesday week 2026. A bronze sun, and the sandworm rising out of the dunes in front of it.' },
    'doomsday-clock': { name: 'Survived Doomsday',
      about: 'Five Avengers films, the last one, Doomsday, during Dunesday week 2026. Bolted steel round a cracked green window, and the light still on.' },
    'christmas-2026': { name: 'Christmas 2026',   // 171: drawn in METAL
      about: 'A Christmas classic, watched between 24 and 26 December 2026. A little gold for the cabinet, to bring out every December.' },
    'harry-potter-2026': { name: 'Wizarding Night 2026',   // 183: drawn in METAL
      about: 'All eight Harry Potter films, and the new series in your library the week it began, in December 2026. A medal for the whole story so far.' },
  };
  const SCENE = {
    // a jack-o'-lantern under a full moon, bats overhead
    halloween: T => `<rect width="120" height="124" fill="${T.hi}"/>
      <circle cx="78" cy="40" r="15" fill="#F6E7B8" opacity=".9"/>
      ${[[38, 38, 1], [52, 30, .8], [90, 58, .7]].map(([x, y, s]) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0c2-3 5-3 6 0 1-2 2-2 3 0 1-2 2-2 3 0 1-3 4-3 6 0-3-1-5 1-6 3-1-1-2-1-3 0-1-1-2-1-3 0-1-2-3-4-6-3Z" fill="#1A0F2E"/>`).join('')}
      <path d="M18 92c14-6 30-7 42-4 13 3 28 2 42-3v39H18Z" fill="${T.lo}"/>
      <path d="M60 60c3-3 7-3 9-1 9-1 16 7 16 17 0 11-8 19-17 18-3 1-5 2-8 2s-5-1-8-2c-9 1-17-7-17-18 0-10 7-18 16-17 2-2 6-2 9 1Z" fill="${T.em}"/>
      <path d="M50 60c-2 6-2 26 0 34M70 60c2 6 2 26 0 34" fill="none" stroke="#C86A1C" stroke-width="1.6" opacity=".7"/>
      <path d="M58 61c-.6-5 1-9 5-11l1.6 2.4c-2.6 1.6-3.6 4.4-3.2 8.2Z" fill="#3E6B2A"/>
      <path d="M49 73l5-6 5 6Zm12 0 5-6 5 6Z" fill="#FFE27A"/><path d="M58 78l2-3.4 2 3.4Z" fill="#FFE27A"/>
      <path d="M47 82c4 3 8 4 13 4s9-1 13-4l-2 6-3-2-3 3-3-3-2 3-3-3-3 3-3-2-3 2Z" fill="#FFE27A"/>`,
    // a sad theatre mask melting into clay under a stage spotlight, red curtain behind
    'melting-mask': T => `<rect width="120" height="124" fill="${T.hi}"/>
      <g fill="${T.lo}">${[22, 34, 46, 70, 82, 94].map(x => `<path d="M${x} 0h5v124h-5Z"/>`).join('')}</g>
      <path d="M18 18q21 14 42 4 21 10 42-4v-18H18Z" fill="${T.lo}"/>
      <path d="M60 22 30 108h60Z" fill="#F6E3C4" opacity=".12"/>
      <ellipse cx="60" cy="100" rx="21" ry="4.2" fill="#7A4427"/><ellipse cx="57" cy="99" rx="12" ry="2.2" fill="#A2603A"/>
      <path d="M60 37c12.5 0 21 7.5 21 19 0 8-3 14-6 18v9c0 3.4-3.6 3.4-3.6 0v-6c-2.6 3-5.4 5.6-7 6.6v12.4c0 3.6-4.4 3.6-4.4 0V86c-3.2-1-6.2-3.2-9-6.2v4.4c0 2.2-1.4 3.2-2.6 3.2s-2.6-1-2.6-3.2V75.4C42.6 70.4 39 64 39 56c0-11.5 8.5-19 21-19Z" fill="${T.em}"/>
      <path d="M60 37c12.5 0 21 7.5 21 19 0 8-3 14-6 18v9c0 3.4-3.6 3.4-3.6 0v-6c-2.6 3-5.4 5.6-7 6.6v12.4c0 3.6-4.4 3.6-4.4 0Z" fill="#A2603A"/>
      <path d="M46.5 46.5c4-3.2 9-3.2 12.4.2M73.5 46.5c-4-3.2-9-3.2-12.4.2" fill="none" stroke="#7A4427" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M45.6 56.4q6.4-6.6 12.8 1.2-6.4 3-12.8-1.2ZM74.4 56.4q-6.4-6.6-12.8 1.2 6.4 3 12.8-1.2Z" fill="#240A0C"/>
      <path d="M50.6 74.6q9.4-7.6 18.8 0-9.4-3.2-18.8 0Z" fill="#240A0C"/>
      <path d="M48.6 42.4c3-2.2 7-3.2 10.6-3.2M44 52c-.4 3 0 6 1 8.4" fill="none" stroke="#E7AA78" stroke-width="1.7" stroke-linecap="round"/>
      <circle cx="49" cy="66" r="1.5" fill="#E7AA78" opacity=".8"/>
      <circle cx="60" cy="104.6" r="1.7" fill="${T.em}"/><circle cx="48.6" cy="91" r="1.1" fill="${T.em}"/>`,
  };
  /* Dunesday's two (152; redrawn in cut metal, 6 Dec 2026): their own shapes, as rare-looking as the year medals.
     Walked the Desert: a bronze sun, the sandworm's open mouth rising out of the dunes in front of it.
     Survived Doomsday: eight bolted steel plates round a window of lit green glass, a crack through it, the light still on. */
  const at = (cx, cy, r, a) => `${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`;
  const LOCKED = ' style="filter:grayscale(1) brightness(.72)"';   // on the whole picture: Safari ignores it on a part of one
  const METAL = {
    arrakis(id, off) {
      const N = 20, A = Math.PI / N, P = (r, a) => at(60, 62, r, a), g = (on, no) => off ? no : on;
      const rays = [...Array(N)].map((_, i) => { const a = i * 2 * A, R = i % 2 ? 53.5 : 60, lit = i < N * .34 || i > N * .78;
        return `<path d="M60 62L${P(45, a - A)}L${P(R, a)}Z" fill="${g(lit ? '#FFE2A6' : '#D98B42', '#4C4C55')}"/><path d="M60 62L${P(R, a)}L${P(45, a + A)}Z" fill="${g(lit ? '#C87A34' : '#7A3410', '#34343B')}"/>`; }).join('');
      const ticks = [...Array(40)].map((_, i) => `<path d="M${P(40, i * Math.PI / 20)}L${P(i % 5 ? 41.4 : 42.6, i * Math.PI / 20)}" stroke="${g('#F0BE5C', '#5C5C66')}" stroke-width="${i % 5 ? .8 : 1.5}" stroke-linecap="round"/>`).join('');
      const teeth = [...Array(22)].map((_, i) => { const a = i * Math.PI / 11, e = (r, b) => `${(60 + r * Math.sin(b)).toFixed(2)} ${(58 - r * .93 * Math.cos(b)).toFixed(2)}`; return `<path d="M${e(15.2, a - .1)}L${e(i % 2 ? 8.4 : 10.4, a)}L${e(15.2, a + .1)}Z" fill="#FFF1D2"/>`; }).join('');
      return `<defs>
        <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFEBBF"/><stop offset=".3" stop-color="#DB9148"/><stop offset=".56" stop-color="#6E2E10"/><stop offset=".78" stop-color="#F0B766"/><stop offset="1" stop-color="#8A4416"/></linearGradient>
        <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#173845"/><stop offset=".34" stop-color="#7E5A48"/><stop offset=".62" stop-color="#E58B3E"/><stop offset="1" stop-color="#F6C777"/></linearGradient>
        <linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5A2A12"/><stop offset=".32" stop-color="#C98048"/><stop offset=".6" stop-color="#8E4C22"/><stop offset="1" stop-color="#35160A"/></linearGradient>
        <radialGradient id="${id}m"><stop offset="0" stop-color="#1B0803"/><stop offset=".62" stop-color="#4A1708"/><stop offset="1" stop-color="#A8461A"/></radialGradient>
        <linearGradient id="${id}d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7C879"/><stop offset=".5" stop-color="#C4571F"/><stop offset="1" stop-color="#6A2A0F"/></linearGradient>
        <clipPath id="${id}c"><circle cx="60" cy="62" r="35.5"/></clipPath></defs>
        ${rays}<circle cx="60" cy="62" r="45.5" fill="${g(`url(#${id}r)`, '#45454D')}"/><circle cx="60" cy="62" r="43.8" fill="${g('#2A1008', '#2C2C33')}"/>${ticks}
        <circle cx="60" cy="62" r="38.6" fill="${g(`url(#${id}r)`, '#45454D')}"/>
        <g clip-path="url(#${id}c)"><rect x="20" y="22" width="80" height="80" fill="url(#${id}s)"/>
          <circle cx="60" cy="55" r="25.5" fill="#FFE3A3" opacity=".45"/><circle cx="60" cy="55" r="22.5" fill="#FFF3D4"/>
          <path d="M20 79c14-7 22-5 31-2 12 4 30 1 49-7v34H20Z" fill="#D9823C"/>
          <path d="M41.5 59c-1 14 1 26-4 42h45c-5-16-3-28-4-42Z" fill="url(#${id}w)"/>
          ${[68, 74.5, 81.5, 89].map((y, i) => `<path d="M${41.6 - i * .5} ${y}q18.4 ${8 + i} ${36.8 + i} 0" fill="none" stroke="#2E1206" stroke-width="1.5" opacity=".75"/><path d="M${42 - i * .5} ${y + 1.6}q18.4 ${8 + i} ${36 + i} 0" fill="none" stroke="#F0B272" stroke-width=".7" opacity=".7"/>`).join('')}
          <ellipse cx="60" cy="58" rx="19.2" ry="18" fill="#7E3B18"/><ellipse cx="60" cy="58" rx="19.2" ry="18" fill="none" stroke="#F3B878" stroke-width="1.4"/><ellipse cx="60" cy="58" rx="16" ry="14.9" fill="url(#${id}m)"/>${teeth}<ellipse cx="60" cy="58" rx="5.6" ry="5.2" fill="#150502"/>
          <path d="M18 91c10-7 19-8 28-4 10 4 18 3 27-1 10-4 19-4 30 1v20H18Z" fill="url(#${id}d)"/><path d="M18 91c10-7 19-8 28-4 10 4 18 3 27-1 10-4 19-4 30 1" fill="none" stroke="#FFE2A6" stroke-width="1.2" opacity=".85"/>
          <path d="M22 56C24 36 41 22 62 22c13 0 25 6 32 15C76 31 43 35 22 56Z" fill="#FFF" opacity=".14"/></g>`;
    },
    'doomsday-clock'(id, off) {
      const A = Math.PI / 8, P = (r, i) => at(60, 62, r, i * 2 * A + A), g = (on, no) => off ? no : on;
      const oct = r => [...Array(8)].map((_, i) => P(r, i)).join('L'), plate = ['#F2F6F3', '#AEB8B2', '#5F6B65', '#3B4641', '#2B3430', '#4A5650', '#8E9A94', '#D5DDD8'];
      const plates = [...Array(8)].map((_, i) => `<path d="M${P(60, i)}L${P(60, i + 1)}L${P(46, i + 1)}L${P(46, i)}Z" fill="${g(plate[(i + 1) % 8], i % 2 ? '#45454D' : '#3A3A42')}" stroke="${g('#131A16', '#26262B')}" stroke-width=".9" stroke-linejoin="round"/>`).join('');
      const bolts = [...Array(8)].map((_, i) => { const [x, y] = at(60, 62, 49.2, i * 2 * A).split(' '); return `<circle cx="${x}" cy="${y}" r="2.7" fill="${g('#1A211D', '#26262B')}"/><circle cx="${x}" cy="${y}" r="2" fill="${g(`url(#${id}b)`, '#5C5C66')}"/>`; }).join('');
      const lead = g('#050B06', '#1C1C20');
      return `<defs>
        <radialGradient id="${id}b" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFF"/><stop offset=".5" stop-color="#A7B2AC"/><stop offset="1" stop-color="#48534D"/></radialGradient>
        <radialGradient id="${id}l" cx=".5" cy=".47" r=".62"><stop offset="0" stop-color="#FAFFE2"/><stop offset=".2" stop-color="#D3F48C"/><stop offset=".5" stop-color="#78BE3E"/><stop offset=".8" stop-color="#235C26"/><stop offset="1" stop-color="#0A2410"/></radialGradient>
        <clipPath id="${id}c"><path d="M${oct(40)}Z"/></clipPath></defs>
        ${plates}<path d="M${oct(46)}Z" fill="${g('#0B120D', '#2C2C33')}"/><path d="M${oct(43)}Z" fill="none" stroke="${g('#A9E25C', '#5C5C66')}" stroke-width="1.3"/>${bolts}
        <g clip-path="url(#${id}c)"><rect x="18" y="20" width="84" height="84" fill="url(#${id}l)"/>
          ${[[30, 34, 22, 20, '#0E3A1A', .5], [70, 30, 24, 18, '#DDF59A', .26], [26, 70, 18, 22, '#B8E86A', .22], [76, 72, 20, 24, '#0B2F15', .5], [50, 84, 20, 18, '#0E3A1A', .4]].map(([x, y, w, h, f, o]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" opacity="${o}"/>`).join('')}
          <g fill="none" stroke="${lead}" stroke-width="2.6" stroke-linejoin="round"><path d="M38 104V58q0-25 22-31 22 6 22 31v46"/><path d="M20 58h18M82 58h18M20 82h80M38 58q22-16 44 0M60 27v19M49 104V82M71 104V82"/></g>
          <circle cx="60" cy="62" r="15" fill="#0A1C0D"/><circle cx="60" cy="62" r="15" fill="none" stroke="${lead}" stroke-width="2.6"/><circle cx="60" cy="62" r="12" fill="#E9FFB4"/><circle cx="60" cy="62" r="12" fill="none" stroke="#86D043" stroke-width="1.8"/>
          ${[...Array(12)].map((_, i) => `<path d="M${at(60, 62, 10.2, i * Math.PI / 6)}L${at(60, 62, i % 3 ? 9 : 7.8, i * Math.PI / 6)}" stroke="#123818" stroke-width="1.2"/>`).join('')}
          <path d="M60 62V52.8M60 62l-4.3-6.6" stroke="#0A1C0D" stroke-width="2.2" stroke-linecap="round"/><circle cx="60" cy="62" r="1.7" fill="#0A1C0D"/>
          <path d="M92 26 79 43l4 5-10 8M83 48l11 6M73 56l-3 9 6 7-5 12 4 20" fill="none" stroke="#F6FFDC" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M20 54C24 34 42 22 62 22c14 0 26 5 34 14C74 32 42 36 20 54Z" fill="#FFF" opacity=".13"/></g>`;
    },
    /* Christmas 2026 (171): a snowflake cut in gold — six long arms with ice barbs (turned 30°, so none is cut off at the top), six short — round a cranberry ring with
       twelve sparkles (the twelve days of Christmas), a pine-green night with a raised gold tree, its star lit, snow on the
       hills; holly on the plate. */
    'christmas-2026'(id, off) {
      const C = [60, 54], A = Math.PI / 12, pt = (r, a) => at(C[0], C[1], r, a), g = (on, no) => off ? no : on;
      // each point cut in two; the halves facing the top left catch the light
      const lit = a => -.6 * Math.sin(a) + .8 * Math.cos(a);
      const arms = [...Array(12)].map((_, i) => { const a = i * 2 * A, R = i % 2 ? 56.5 : 49, l = lit(a - A / 2) > .05, r = lit(a + A / 2) > .05;
        return `<path d="M60 54L${pt(43.5, a - A)}L${pt(R, a)}Z" fill="${g(l ? '#FFF0BE' : '#B98A2C', i % 2 ? '#45454D' : '#4C4C55')}"/><path d="M60 54L${pt(R, a)}L${pt(43.5, a + A)}Z" fill="${g(r ? '#E9BE52' : '#87591A', '#34343B')}"/>`; }).join('');
      const barbs = off ? '' : [1, 3, 5, 7, 9, 11].map(i => { const a = i * A * 2;
        return `<path d="M${pt(45.4, a - .1)}L${pt(49.6, a)}L${pt(45.4, a + .1)}M${pt(49.4, a - .055)}L${pt(52.4, a)}L${pt(49.4, a + .055)}" fill="none" stroke="#FFF8E2" stroke-width=".85" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`; }).join('');
      const twelve = [...Array(12)].map((_, i) => { const [x, y] = pt(41.2, i * 2 * A + A).split(' ').map(Number), s = 1.9;
        return `<path d="M${x} ${n1(y - s)}Q${n1(x + s * .2)} ${n1(y - s * .2)} ${n1(x + s)} ${y}Q${n1(x + s * .2)} ${n1(y + s * .2)} ${x} ${n1(y + s)}Q${n1(x - s * .2)} ${n1(y + s * .2)} ${n1(x - s)} ${y}Q${n1(x - s * .2)} ${n1(y - s * .2)} ${x} ${n1(y - s)}Z" fill="${g('#FFF1C8', '#5C5C66')}"/>`; }).join('');
      const tree = 'M60 32.5 68.6 47.6H64.8L72.6 59.8H68.4L76.8 73.6H43.2L51.6 59.8H47.4L55.2 47.6H51.4Z';
      const balls = [[55.4, 45.6, '#E2404B'], [65.4, 56.6, '#FFE7A0'], [52, 57.4, '#E2404B'], [69.2, 70.4, '#E2404B'], [58.6, 66.4, '#FFE7A0'], [48.6, 71, '#FFE7A0'], [62.6, 50.8, '#E2404B']];
      const holly = (x, k) => `<g transform="translate(${x} 109.6) scale(${k} 1)"><path d="M0 0c-1.6-2.6-4.8-3.4-7.6-2.2.9.8 1 1.8.3 2.6 1 .4 1.4 1.3 1 2.3 2.4.6 4.8-.2 6.3-2.7Z" fill="${g('#3F8A4E', '#5C5C66')}"/><path d="M0 0c-1.6 2.5-4.6 3.5-7.4 2.6.8-.9.8-1.8 0-2.6" fill="${g('#2B6A3A', '#4C4C55')}"/><circle cx="1.3" cy="-1.2" r="1.45" fill="${g('#E2404B', '#6A6A74')}"/><circle cx="1.6" cy="1.5" r="1.3" fill="${g('#C92F3B', '#6A6A74')}"/></g>`;
      return `<defs>
        <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF2C4"/><stop offset=".3" stop-color="#D8A63C"/><stop offset=".55" stop-color="#8E6119"/><stop offset=".78" stop-color="#F3CE63"/><stop offset="1" stop-color="#9A6C1E"/></linearGradient>
        <linearGradient id="${id}g" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#FFF6D8"/><stop offset=".42" stop-color="#F3CE63"/><stop offset="1" stop-color="#B07C22"/></linearGradient>
        <radialGradient id="${id}e" cx=".5" cy=".3" r=".85"><stop offset="0" stop-color="#2A6B55"/><stop offset=".5" stop-color="#13402F"/><stop offset="1" stop-color="#061B13"/></radialGradient>
        <radialGradient id="${id}l"><stop offset="0" stop-color="#FFF3C4" stop-opacity=".7"/><stop offset="1" stop-color="#FFF3C4" stop-opacity="0"/></radialGradient>
        <clipPath id="${id}c"><circle cx="60" cy="54" r="35.5"/></clipPath></defs>
        ${arms}${barbs}
        <circle cx="60" cy="54" r="45" fill="${g(`url(#${id}r)`, '#45454D')}"/><circle cx="60" cy="54" r="43.4" fill="${g('#5E0F18', '#2C2C33')}"/>${twelve}
        <circle cx="60" cy="54" r="38.6" fill="${g(`url(#${id}r)`, '#45454D')}"/><circle cx="60" cy="54" r="35.5" fill="${g(`url(#${id}e)`, '#34343B')}"/>
        <g clip-path="url(#${id}c)"${off ? ' opacity=".6"' : ''}>
          ${off ? '' : `<circle cx="60" cy="31" r="15" fill="url(#${id}l)"/>`}
          <path d="M18 80c12-7 25-8 38-4 13 4 27 3 46-5v30H18Z" fill="${g('#BFD6D3', '#55555E')}"/><path d="M18 86c16-6 30-6 44-2 14 4 26 3 42-3v22H18Z" fill="${g('#EEF6F3', '#6A6A74')}"/>
          <path d="${tree}" fill="${g('#2A1A08', '#1C1C20')}" transform="translate(.6 .9)"/><path d="${tree}" fill="${g(`url(#${id}g)`, '#7A7A84')}"/>
          <path d="M60 32.5 68.6 47.6H64.8L72.6 59.8H68.4L76.8 73.6H60Z" fill="${g('#6B4410', '#2C2C33')}" opacity=".32"/>
          <path d="M57.6 73.6h4.8v5.6h-4.8Z" fill="${g('#5A3A12', '#3A3A42')}"/>
          ${off ? '' : balls.map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="1.75" fill="${c}"/><circle cx="${n1(x - .55)}" cy="${n1(y - .55)}" r=".5" fill="#FFF" opacity=".75"/>`).join('')}
          <path d="m60 23.6 1.9 4 4.3.5-3.2 3 .9 4.3-3.9-2.2-3.9 2.2.9-4.3-3.2-3 4.3-.5Z" fill="${g('#FFF3C4', '#8A8A95')}" stroke="${g('#C9962F', '#3A3A42')}" stroke-width=".5" stroke-linejoin="round"/>
          ${off ? '' : [[33, 36, 1.1], [86, 40, 1], [40, 62, .9], [80, 64, 1.1], [28, 50, .8], [90, 54, .8], [46, 26, .8], [75, 27, .9]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFF" opacity=".85"/>`).join('')}
          ${off ? '' : '<path d="M20 50C22 28 40 14 62 14c14 0 26 6 33 15C76 22 42 26 20 50Z" fill="#FFFFFF" opacity=".12"/>'}</g>
        <path d="M17 97h86l-6 12.5 6 12.5H17l6-12.5Z" fill="${g(`url(#${id}r)`, '#45454D')}"/><path d="M21.5 99.2h77l-4.8 10.3 4.8 10.3h-77l4.8-10.3Z" fill="${g('#5E0F18', '#2C2C33')}"/>
        ${holly(34, 1)}${holly(86, -1)}
        <text x="60" y="117.2" text-anchor="middle" font-family="Bebas Neue, Oswald, sans-serif" font-size="22.5" fill="${g('#FFE9A8', '#8A8A95')}" textLength="41" lengthAdjust="spacingAndGlyphs">2026</text>`;
    },
    /* Harry Potter 2026 (183): a pointed gothic window cut in antique gold — its edge bevelled, the side facing the top left
       lit — round a quartered enamel (burgundy, emerald, sapphire, amber: four colours, no crests), a raised gold castle on
       its hill with lit windows, a crescent moon, and seven stars along the arch (the seven days of the event); a
       burgundy plate. Original drawing: no logos, crests or film imagery. */
    'harry-potter-2026'(id, off) {
      const g = (on, no) => off ? no : on;
      const outer = 'M20 100V54C20 31 37 15 60 6C83 15 100 31 100 54V100Z', mid = 'M25.5 98V55C25.5 35 40 21 60 12.6C80 21 94.5 35 94.5 55V98Z',
        inner = 'M30 96V56C30 38.5 42.5 26 60 18.8C77.5 26 90 38.5 90 56V96Z';
      const castle = 'M36 88V66L40.5 56L45 66V74H50V60H54V47L60 30.5L66 47V60H70V72H75V62L80 50L85 62V88Z';
      const wins = [[39.6, 70], [58.9, 50.5], [58.9, 64], [79.1, 66], [52, 76], [66.2, 76]];
      const star = (x, y, r) => `<path d="M${x} ${y - r}Q${x + r * .18} ${y - r * .18} ${x + r} ${y}Q${x + r * .18} ${y + r * .18} ${x} ${y + r}Q${x - r * .18} ${y + r * .18} ${x - r} ${y}Q${x - r * .18} ${y - r * .18} ${x} ${y - r}Z"/>`;
      const stars = [[35.5, 46], [39.5, 34.5], [48, 25], [60, 21.6], [72, 25], [80.5, 34.5], [84.5, 46]];
      return `<defs>
        <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF0C4"/><stop offset=".3" stop-color="#D2A54E"/><stop offset=".55" stop-color="#7E5A1E"/><stop offset=".78" stop-color="#E8C46E"/><stop offset="1" stop-color="#8C6420"/></linearGradient>
        <linearGradient id="${id}g" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#FFF4D4"/><stop offset=".42" stop-color="#E2BC62"/><stop offset="1" stop-color="#9C7026"/></linearGradient>
        <radialGradient id="${id}l" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".22"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
        <clipPath id="${id}c"><path d="${inner}"/></clipPath></defs>
        <path d="${outer}" fill="${g(`url(#${id}r)`, '#45454D')}"/>
        <path d="M20 100V54C20 31 37 15 60 6V12.6C40 21 25.5 35 25.5 55V98Z" fill="${g('#FFF4D0', '#5C5C66')}" opacity=".55"/>
        <path d="${mid}" fill="${g('#3A2208', '#2C2C33')}"/><path d="${inner}" fill="${g('#1A2450', '#34343B')}"/>
        <g clip-path="url(#${id}c)">
          <rect x="30" y="18" width="30" height="40" fill="${g('#6E1A26', '#3A3A42')}"/><rect x="60" y="18" width="30" height="40" fill="${g('#1F5A3F', '#34343B')}"/>
          <rect x="30" y="58" width="30" height="40" fill="${g('#1C3264', '#34343B')}"/><rect x="60" y="58" width="30" height="40" fill="${g('#8A5A14', '#3A3A42')}"/>
          <path d="M60 18V98M30 58H90" stroke="${g('#E2BC62', '#5C5C66')}" stroke-width="1.1" opacity=".75"/>
          <rect x="30" y="18" width="60" height="80" fill="url(#${id}l)"/>
          <g fill="${g('#FFF1C8', '#6A6A74')}">${stars.map(([x, y]) => star(x, y, 1.9)).join('')}</g>
          <path d="M74.5 29.5a6.2 6.2 0 1 0 5.4 9.3 5 5 0 1 1-5.4-9.3Z" fill="${g('#FFF3C4', '#7A7A84')}"/>
          <path d="M26 98C36 84 84 84 94 98Z" fill="${g('#0E2A1E', '#2C2C33')}"/>
          <path d="${castle}" fill="${g('#2A1A08', '#1C1C20')}" transform="translate(.7 .9)"/><path d="${castle}" fill="${g(`url(#${id}g)`, '#7A7A84')}"/>
          <path d="M60 30.5 66 47V60H70V72H75V62L80 50L85 62V88H60Z" fill="${g('#6B4410', '#2C2C33')}" opacity=".3"/>
          ${wins.map(([x, y]) => `<rect x="${x}" y="${y}" width="2.2" height="3.6" rx=".6" fill="${g('#7A1F2B', '#3A3A42')}"/>`).join('')}
          ${off ? '' : wins.map(([x, y]) => `<rect x="${x + .5}" y="${y + .5}" width="1.2" height="1.8" fill="#FFE7A0"/>`).join('')}
        </g>
        <path d="M17 97h86l-6 12.5 6 12.5H17l6-12.5Z" fill="${g(`url(#${id}r)`, '#45454D')}"/><path d="M21.5 99.2h77l-4.8 10.3 4.8 10.3h-77l4.8-10.3Z" fill="${g('#5E1420', '#2C2C33')}"/>
        <g fill="${g('#E2BC62', '#5C5C66')}">${star(31, 109.5, 2.6)}${star(89, 109.5, 2.6)}</g>
        <text x="60" y="117.2" text-anchor="middle" font-family="Bebas Neue, Oswald, sans-serif" font-size="22.5" fill="${g('#FFE9A8', '#8A8A95')}" textLength="41" lengthAdjust="spacingAndGlyphs">2026</text>`;
    },
  };
  const wrap = (svg, o) => o.label ? svg.replace('<svg ', `<svg role="img" aria-label="${escHTML(o.label)}" `) : svg.replace('<svg ', '<svg aria-hidden="true" ');

  const CAT_EN = { movies: ['#B23A34', '#7A1D22', '#33090F'], tv: ['#3A72B8', '#1E4680', '#0A1B3A'], anime: ['#93489C', '#5E2670', '#260C33'], cartoons: ['#2C9A86', '#14645A', '#062C29'], '': ['#3C8256', '#1F4D33', '#0A2615'] };
  // a friends' challenge: what counts is the enamel; the place is the metal, the edge (sun · crest · coin) and the plate
  function challenge(place, cat, o = {}) {
    const P = PLACE(place), m = P ? P[0] : 'silver', ramp = METALS[m], size = o.size || 120, id = 'mdc' + (++uid), E = CAT_EN[cat || ''] || CAT_EN[''], off = o.locked || !P;
    return wrap(`<svg class="mss-medal"${off ? LOCKED : ''} viewBox="0 0 120 150" width="${size}" height="${size * 1.25}">
      <path d="M36 0h21l13 40H50Z" fill="${E[1]}"/><path d="M41.5 0h4.5l12.5 40h-4Z" fill="${ramp[5]}"/><path d="M84 0H63L50 40h20Z" fill="${E[0]}"/><path d="M78.5 0H74L61.5 40h4Z" fill="${ramp[6]}"/><path d="M50 40h20l-4-12H54Z" fill="${E[2]}" opacity=".55"/>
      <circle cx="60" cy="33" r="6.5" fill="none" stroke="${ramp[2]}" stroke-width="3.2"/><circle cx="60" cy="33" r="6.5" fill="none" stroke="${ramp[6]}" stroke-width="1.2"/>
      ${body(id, { gold: 'sun', silver: 'crest', bronze: 'coin' }[m], ramp, E, 60, 82, raised(id, EM[cat] || EM.sparkles, E[2], 2, -3), { face: 37, size })}
      ${plate(id, ramp, E[2], 122, 31, P && !off ? P[1] : '—', 18)}
    </svg>`, o);
  }

  /* The year medals (157): one per yearly challenge — cut gold, not a wreath. Twelve points and twelve beads (a year's
     months), an enamel face in the challenge's own colour with its scene, and the year on the plate. The key carries the
     year ('year-2027-movies'), so next year's set needs no new art. accent / light: the challenge's colour on dark / light pages. */
  const YEAR = {
    movies:   { name: 'Movies',   hi: '#B23A34', mid: '#7A1D22', lo: '#33090F', accent: '#F0897C', light: '#9C2B27' },
    tv:       { name: 'TV Shows', hi: '#3A72B8', mid: '#1E4680', lo: '#0A1B3A', accent: '#86B6EC', light: '#24579A' },
    anime:    { name: 'Anime',    hi: '#93489C', mid: '#5E2670', lo: '#260C33', accent: '#D69BE0', light: '#76327F' },
    cartoons: { name: 'Cartoons', hi: '#2C9A86', mid: '#14645A', lo: '#062C29', accent: '#72D2BF', light: '#0F6B5D' },
  };
  const SCENE_Y = {
    // a film reel, its film running off to the right, in a projector's beam
    movies: (g, d) => `<path d="M60 56 112 18v76Z" fill="#FFE9A8" opacity=".14"/>
      <rect x="58" y="70.5" width="60" height="15" fill="${d}"/><rect x="58" y="72" width="60" height="12" fill="${g}"/>
      ${[72, 79, 86, 93, 100].map(x => `<path d="M${x} 73.6h3.4v2.2H${x}Zm0 6.6h3.4v2.2H${x}Z" fill="${d}"/>`).join('')}
      <circle cx="58" cy="56" r="30.5" fill="${d}"/><circle cx="58" cy="56" r="28.5" fill="${g}"/><circle cx="58" cy="56" r="25" fill="none" stroke="${d}" stroke-width="1.3" opacity=".5"/>
      ${[0, 1, 2, 3, 4].map(i => { const a = i * Math.PI * .4 - Math.PI / 2; return `<circle cx="${(58 + 15 * Math.cos(a)).toFixed(1)}" cy="${(56 + 15 * Math.sin(a)).toFixed(1)}" r="6.4" fill="${d}"/>`; }).join('')}
      <circle cx="58" cy="56" r="3.6" fill="${d}"/>`,
    // a set with its aerial up and a star on the screen, light spilling out
    tv: (g, d) => `<g stroke="${g}" stroke-width="1.3" opacity=".35" stroke-linecap="round">${[...Array(12)].map((_, i) => { const a = i * Math.PI / 6; return `<path d="M${(60 + 33 * Math.cos(a)).toFixed(1)} ${(58 + 33 * Math.sin(a)).toFixed(1)}L${(60 + 43 * Math.cos(a)).toFixed(1)} ${(58 + 43 * Math.sin(a)).toFixed(1)}"/>`; }).join('')}</g>
      <path d="M47 25.5 60 39l13-13.5" fill="none" stroke="${g}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="46.5" cy="25" r="2.6" fill="${g}"/><circle cx="73.5" cy="25" r="2.6" fill="${g}"/>
      <path d="M45 80l-4 7M75 80l4 7" stroke="${g}" stroke-width="3.4" stroke-linecap="round"/>
      <rect x="31" y="38" width="58" height="43" rx="8" fill="${g}"/><rect x="36" y="43" width="48" height="33" rx="4.5" fill="${d}"/>
      <path d="m60 46 3.9 8.4 9.2 1.1-6.8 6.3 1.8 9.1L60 66.4l-8.1 4.5 1.8-9.1-6.8-6.3 9.2-1.1Z" fill="${g}"/>`,
    // a full sun behind a mountain, a blossom branch across it, petals on the wind
    anime: (g, d) => { const f = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${[0, 72, 144, 216, 288].map(a => `<path d="M0 0c-3.4-2.6-3.6-6.4-1.2-8.6L0-7.4l1.2-1.2C3.6-6.4 3.4-2.6 0 0Z" transform="rotate(${a})" fill="#FBD9E4"/>`).join('')}<circle r="1.5" fill="#B4436C"/></g>`;
      return `<circle cx="62" cy="50" r="22.5" fill="${g}"/>
      <path d="M12 102 51 60q9-9 18 0l39 42Z" fill="${d}"/><path d="M51 60q9-9 18 0l6.5 7-4.5 2.5-4-4-3.5 4.5-3.5-4-4 4-3-4.5-4 3.5-4.5-2Z" fill="#FFF6E0"/>
      <path d="M10 33c12-1 22 1 31 7 4 2.6 8 3 13 2M27 34.5c3-5 7-8 12-9" fill="none" stroke="#2A0E1F" stroke-width="2.6" stroke-linecap="round"/>
      ${f(29, 40, 1)}${f(41, 27, 1.05)}${f(55, 43, .95)}${f(20, 31, .8)}
      ${[[74, 62, 30], [84, 44, 80], [66, 33, 10]].map(([x, y, a]) => `<path d="M0 0c-2-1.6-2-4 0-5.4 2 1.4 2 3.8 0 5.4Z" transform="translate(${x} ${y}) rotate(${a})" fill="#FBD9E4"/>`).join('')}`; },
    // a fat pencil drawing a bouncing star, its trail in three stripes
    cartoons: (g, d) => `<g fill="none" stroke-width="4.2" stroke-linecap="round"><path d="M17 79c9-26 27-37 46-33" stroke="#F2785C"/><path d="M21 82c9-22 25-32 42-29.5" stroke="#F8D667"/><path d="M26 84.5c8-18 21-26.5 37-24.5" stroke="#8FD6F2"/></g>
      <path d="m72 27 5 9.6 10.8 1.2-7.6 7.9 2.2 10.8-10.1-4.5-9.5 5.2 1.2-10.9-8-7.4 10.7-2.3Z" fill="${g}" stroke="${d}" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="69.5" cy="41.8" r="1.7" fill="${d}"/><circle cx="76" cy="41.2" r="1.7" fill="${d}"/><path d="M68.8 46c2.6 2.6 6 2.2 8-.6" fill="none" stroke="${d}" stroke-width="1.6" stroke-linecap="round"/>
      <g transform="translate(60 75) rotate(-24)"><path d="M-21 0-10-6.5v13Z" fill="#FFE9C7"/><path d="m-21 0 4-2.4v4.8Z" fill="${d}"/><rect x="-10" y="-6.5" width="30" height="13" fill="${g}"/><path d="M-10-2.2h30v4.4h-30Z" fill="#FFF4D2"/><rect x="20" y="-6.5" width="4.5" height="13" fill="#CFD6DC"/><path d="M24.5-6.5h3a5 5 0 0 1 5 5v3a5 5 0 0 1-5 5h-3Z" fill="#F2785C"/></g>`,
  };
  const yearOf = key => { const m = /^year-(\d{4})-(movies|tv|anime|cartoons)$/.exec(key || ''); return m ? { year: Number(m[1]), cat: m[2], ...YEAR[m[2]] } : null; };
  /* The stage an official challenge is shown on (its card, its panel, "You finished!"): always dark, in the medal's own world.
     bg → bg2 the stage · accent (lines, progress, small text) · btn / on the Join button · art: a painting behind it (from the events folder) */
  const STAGE = {
    arrakis:          { bg: '#3A1A0C', bg2: '#140804', accent: '#F4C069', btn: '#E9A94E', on: '#241003', art: 'assets/dunesday/desert-card.svg', pos: 'center 0', scene: true },
    'doomsday-clock': { bg: '#12260F', bg2: '#050905', accent: '#B8E07A', btn: '#9BD45A', on: '#0A140C', art: 'assets/dunesday/doom-tablet.webp', pos: '80% 0%' },
    halloween:        { bg: '#3A2163', bg2: '#0E0719', accent: '#F9B063', btn: '#F59A3A', on: '#241003' },
    'melting-mask':   { bg: '#56181D', bg2: '#170507', accent: '#EDB083', btn: '#E09A68', on: '#2A0C06' },
    // its night is the Christmas event's (events/christmas/): evergreen into midnight navy, the glowing-gold button of Christmas Night
    // its world is the event's Castle at Night (events/harry-potter/): midnight blue, antique gold
    'harry-potter-2026': { bg: '#1A2450', bg2: '#070A1A', accent: '#E2BC62', btn: '#D8B25E', on: '#1A0D06', art: 'assets/harry-potter/castle-card.svg', pos: 'center 0', scene: true },
    'christmas-2026': { bg: '#0E2B2C', bg2: '#060C18', accent: '#F2CB72', btn: '#E9C46A', on: '#0A1424', art: 'assets/christmas/winter-card.svg', pos: 'center 0', scene: true },
  };
  function stage(key) {
    const Y = yearOf(key), S = Y ? { bg: Y.mid, bg2: Y.lo, accent: Y.accent, btn: '#C5A15B', on: '#2A1C03' } : STAGE[key] || { bg: '#153C24', bg2: '#04130A', accent: '#D0BF9A', btn: '#C5A15B', on: '#2A1C03' };
    return `--cx-bg:${S.bg};--cx-bg2:${S.bg2};--cx-a:${S.accent};--cx-btn:${S.btn};--cx-on:${S.on};${S.art ? `--cx-art:url('${new URL(S.art, document.baseURI).href}');--cx-pos:${S.pos};` : ''}`;
  }
  // its classes: is-scene = a drawn scene, shown at its own size with its sun behind the medal (docs/official-challenges-design.md)
  const stageCls = key => `cx-stage${STAGE[key]?.scene ? ' is-scene' : ''}`;
  const officialAbout = key => OFF[key]?.about || '';
  const officialName = key => { const Y = yearOf(key); return Y ? `${Y.name} ${Y.year}` : OFF[key]?.name || 'Official'; };
  function yearMedal(Y, o) {
    const size = o.size || 120, id = 'mdy' + (++uid), off = o.locked;
    const pt = (r, a) => `${(60 + r * Math.sin(a)).toFixed(2)} ${(54 - r * Math.cos(a)).toFixed(2)}`, A = Math.PI / 12;
    // each point is cut in two: one side catches the light
    const facets = [...Array(12)].map((_, i) => { const a = i * 2 * A; return `<path d="M60 54L${pt(44.5, a - A)}L${pt(53, a)}Z" fill="${off ? '#4C4C55' : i < 4 || i > 9 ? '#FFEFB8' : '#E2B64A'}"/><path d="M60 54L${pt(53, a)}L${pt(44.5, a + A)}Z" fill="${off ? '#34343B' : i < 4 || i > 9 ? '#C9962F' : '#8E6119'}"/>`; }).join('');
    const beads = [...Array(12)].map((_, i) => { const [x, y] = pt(41.2, i * 2 * A).split(' '); return `<circle cx="${x}" cy="${y}" r="1.75" fill="${off ? '#5C5C66' : '#FFF4D2'}"/>`; }).join('');
    const g = off ? '#6A6A74' : `url(#${id}g)`, d = off ? '#2C2C33' : Y.lo;
    return wrap(`<svg class="mss-medal is-year"${off ? LOCKED : ''} viewBox="0 0 120 124" width="${size}" height="${(size * 124 / 120).toFixed(1)}">
      <defs>
        <linearGradient id="${id}g" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#FFF6D8"/><stop offset=".42" stop-color="#F3CE63"/><stop offset="1" stop-color="#C08A2A"/></linearGradient>
        <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF2C4"/><stop offset=".3" stop-color="#D8A63C"/><stop offset=".55" stop-color="#8E6119"/><stop offset=".78" stop-color="#F3CE63"/><stop offset="1" stop-color="#9A6C1E"/></linearGradient>
        <radialGradient id="${id}e" cx=".42" cy=".28" r=".85"><stop offset="0" stop-color="${Y.hi}"/><stop offset=".5" stop-color="${Y.mid}"/><stop offset="1" stop-color="${Y.lo}"/></radialGradient>
        <clipPath id="${id}c"><circle cx="60" cy="54" r="35.5"/></clipPath>
      </defs>
      ${facets}
      <circle cx="60" cy="54" r="45" fill="${off ? '#45454D' : `url(#${id}r)`}"/><circle cx="60" cy="54" r="43.4" fill="${off ? '#2C2C33' : Y.lo}"/>${beads}
      <circle cx="60" cy="54" r="38.6" fill="${off ? '#45454D' : `url(#${id}r)`}"/><circle cx="60" cy="54" r="35.5" fill="${off ? '#34343B' : `url(#${id}e)`}"/>
      <g clip-path="url(#${id}c)"><g transform="translate(60 54) scale(.83) translate(-60 -56)"${off ? ' opacity=".55"' : ''}>${SCENE_Y[Y.cat](g, d)}</g>
        ${off ? '' : '<path d="M20 50C22 28 40 14 62 14c14 0 26 6 33 15C76 22 42 26 20 50Z" fill="#FFFFFF" opacity=".13"/>'}</g>
      <path d="M17 97h86l-6 12.5 6 12.5H17l6-12.5Z" fill="${off ? '#45454D' : `url(#${id}r)`}"/><path d="M21.5 99.2h77l-4.8 10.3 4.8 10.3h-77l4.8-10.3Z" fill="${off ? '#2C2C33' : Y.lo}"/>
      <text x="60" y="117.2" text-anchor="middle" font-family="Bebas Neue, Oswald, sans-serif" font-size="22.5" fill="${off ? '#8A8A95' : '#FFE9A8'}" textLength="43" lengthAdjust="spacingAndGlyphs">${Y.year}</text>
    </svg>`, o);
  }

  // o.team = { color } — a team's version (064): its metal is the team's colour
  function official(key, o = {}) {
    const Y = yearOf(key); if (Y) return yearMedal(Y, o);
    const size = o.size || 120, id = 'mdo' + (++uid), h = (size * 124 / 120).toFixed(1), tc = !o.locked && /^#[0-9a-f]{6}$/i.test(o.team?.color || '') ? o.team.color : null;
    if (METAL[key] && !tc) return wrap(`<svg class="mss-medal is-metal"${o.locked ? LOCKED : ''} viewBox="0 0 120 124" width="${size}" height="${h}">${METAL[key](id, o.locked)}</svg>`, o);
    const k = SCENE[key] ? key : 'halloween', A = OFF[k], ramp = tc ? rampOf(tc) : METALS[A.metal];
    // a team's version of Dunesday's: its own picture inside the team's metal
    const pic = METAL[key] ? `<g transform="translate(-60 -62)">${METAL[key](id + 'p', false)}</g>` : `<g transform="translate(-60 -64)">${SCENE[k](A)}</g>`;
    return wrap(`<svg class="mss-medal is-metal"${o.locked ? LOCKED : ''} viewBox="0 0 120 124" width="${size}" height="${h}">${body(id, A.shape, ramp, [A.hi, A.hi, A.lo], 60, 62, pic, { face: 40, size })}</svg>`, o);
  }

  function achievement(key, level, o = {}) {
    const L = LEVEL[level] || LEVEL[1], ramp = METALS[L[0]], A = ACH[key] || { shape: 'coin', en: CAT_EN[''] }, size = o.size || 120, id = 'mda' + (++uid), E = A.en;
    const ears = A.shape === 'screen' ? `<path d="M-18-55 0-43 18-55" fill="none" stroke="${ramp[1]}" stroke-width="5" stroke-linecap="round"/><path d="M-18-55 0-43 18-55" fill="none" stroke="${ramp[6]}" stroke-width="2.2" stroke-linecap="round"/><circle cx="-18" cy="-55" r="3.2" fill="${ramp[6]}"/><circle cx="18" cy="-55" r="3.2" fill="${ramp[6]}"/>` : '';
    return wrap(`<svg class="mss-medal"${o.locked ? LOCKED : ''} viewBox="0 0 120 124" width="${size}" height="${(size * 124 / 120).toFixed(1)}">
      ${ears ? `<g transform="translate(60 61)">${ears}</g>` : ''}${body(id, A.shape, ramp, E, 60, ears ? 58 : 56, raised(id, EM[A.em] || EM.sparkles, E[2], FIT[A.shape] || 2.2, -5), { k: { compass: .8, star: .84, blossom: .86 }[A.shape] || .85, size })}
      ${plate(id, ramp, E[2], 100, 31, o.at != null ? short(o.at) : '—', 18.5)}
    </svg>`, o);
  }
  const FIT = { compass: 1.6, star: 1.65, octstar: 1.9, blossom: 2, shield: 2, splat: 2 };   // the emblem's size where the face is narrow

  /* Entertainment identities (owner, 24 Dec 2026; one for every genre on the site since 25 Dec 2026): [frame, metal, enamel, emblem, the emblem's size, its shift down] */
  const IDEM = {
    masks: '<path fill-rule="evenodd" d="M1.8 4.2c3.7 1.2 7.4 1.2 11.1 0 .9 5.6.3 12.6-5.5 14C1.6 16.800 .9 9.800 1.800 4.200ZM3.600 8.300c.9-.9 2-.9 2.900 0v1.200H3.600Zm4.700 0c.9-.9 2-.9 2.900 0v1.200H8.300ZM4.200 12c2.100.9 4.300.9 6.400 0-.4 2.300-1.600 3.500-3.200 3.500S4.600 14.300 4.200 12Z"/><path fill-rule="evenodd" d="M14.300 7.100c2.700.5 5.300.2 7.900-.9.900 5.600.300 12.600-5.500 14-2-.500-3.300-1.600-4.200-3.100 1.800-2.500 2.200-6.200 1.800-10Zm.5 3.600v1.200h2V10.300c-.7-.300-1.400-.200-2 .400Zm3.700-.400v1.600h2.500v-1.200c-.7-.7-1.700-.8-2.500-.4Zm-4.200 7c1.600-1.400 3.700-1.500 5.500-.1-.4-2.200-1.500-3.300-3-3.300-1.100 0-2 .6-2.500 1.800Z"/>',
    laugh: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20ZM5.600 9.900l1.500.8c.4-1 1.600-1 2 0l1.500-.8c-.9-2.700-4.100-2.700-5 0Zm7.800 0 1.500.8c.4-1 1.600-1 2 0l1.500-.8c-.9-2.700-4.100-2.700-5 0ZM5.800 13c.5 3.600 3 6 6.200 6s5.700-2.400 6.200-6Z"/>',
    bolt: '<path d="M14.200 1.500 4 13.600h6.300L8.800 22.500 20 9.800h-6.800Z"/>',
    peak: '<path fill-rule="evenodd" d="M1 20.500 9.300 7.200l3.600 5.700 2.300-3.300L23 20.500ZM9.300 10.800 7.200 14.200l1.500-.6 1.100 1.200 1.500-.9Z"/><path d="M8.700 1.500h1.200l5 2-5 2.100v2.600H8.700Z"/>',
    pencil: '<path fill-rule="evenodd" d="m16.700 2.200 5.100 5.100L9 20.100 2 22l1.900-7Zm0 2.900L14.600 7.200l2.200 2.200 2.100-2.100Z"/><path d="M5.500 2.500c.3 1.900 1.100 2.700 3 3-1.900.3-2.700 1.100-3 3-.3-1.900-1.100-2.700-3-3 1.900-.3 2.700-1.100 3-3Z"/><path d="M18.700 14.500c.3 1.900 1.100 2.700 3 3-1.900.3-2.700 1.100-3 3-.3-1.900-1.100-2.700-3-3 1.900-.3 2.700-1.100 3-3Z"/>',
    planet: '<circle cx="12" cy="12" r="6.300"/><path fill-rule="evenodd" d="M19.600 7.300c2.600-.3 4 .1 4.200 1 .5 1.900-4.200 4.900-10.500 6.600S1.200 16.700.700 14.800c-.3-.9.900-2.200 3.300-3.600l.2 1.500c-1 .7-1.500 1.300-1.400 1.600.3 1 4.700.7 10-.7s9.300-3.500 9-4.500c-.1-.3-.8-.4-1.900-.3Z"/>',
    castle: '<path fill-rule="evenodd" d="M3 9h2v1.800h1.600V9h2v3h1.200V5.800L12 2l2.200 3.800V12h1.200V9h2v1.800H19V9h2v12.500h-6.600v-3.300c0-3.200-4.800-3.200-4.800 0v3.300H3Zm8.200-1.800v2.600h1.600V7.200Z"/>',
    skull: '<path fill-rule="evenodd" d="M12 2c5.600 0 9.300 3.700 9.300 8.700 0 3-1.300 5.100-3.500 6.300v3.200c0 .8-.6 1.300-1.300 1.300h-1.300v-2.700h-1.500v2.700h-3.400v-2.700H8.800v2.700H7.500c-.7 0-1.300-.5-1.300-1.300V17c-2.200-1.200-3.500-3.300-3.500-6.300C2.700 5.700 6.400 2 12 2ZM8 9.300a2.500 2.700 0 1 0 0 5.400 2.500 2.700 0 0 0 0-5.400Zm8 0a2.500 2.700 0 1 0 0 5.400 2.500 2.700 0 0 0 0-5.400Zm-4 5.300-1.300 2.500h2.600Z"/>',
    eye: '<path fill-rule="evenodd" d="M12 5c5 0 8.900 3 11 7-2.100 4-6 7-11 7S3.100 16 1 12C3.100 8 7 5 12 5Zm0 2.200a4.800 4.800 0 1 0 0 9.600 4.800 4.800 0 0 0 0-9.600Z"/><path fill-rule="evenodd" d="M12 8.900a3.100 3.100 0 1 1 0 6.200 3.100 3.100 0 0 1 0-6.200Zm.9 1a1.100 1.100 0 1 0 0 2.200 1.100 1.100 0 0 0 0-2.200Z"/>',
    cuffs: '<path fill-rule="evenodd" d="M6.500 9.500a5.700 5.700 0 1 1 0 11.400 5.700 5.700 0 0 1 0-11.400Zm0 2.400a3.300 3.300 0 1 0 0 6.600 3.300 3.300 0 0 0 0-6.600ZM17.500 9.500a5.700 5.700 0 1 1 0 11.400 5.700 5.700 0 0 1 0-11.400Zm0 2.400a3.300 3.300 0 1 0 0 6.600 3.300 3.300 0 0 0 0-6.600Z"/><path d="M4.300 6.700h4.400V10H4.300ZM15.300 6.700h4.400V10h-4.400Z"/><path fill-rule="evenodd" d="M7.700 3.100h3.800a2 2 0 0 1 0 4.200H7.700a2 2 0 0 1 0-4.200Zm.2 1.400a.7.7 0 0 0 0 1.400h3.400a.7.7 0 0 0 0-1.400ZM12.500 3.100h3.800a2 2 0 0 1 0 4.200h-3.800a2 2 0 0 1 0-4.200Zm.2 1.400a.7.7 0 0 0 0 1.400h3.400a.7.7 0 0 0 0-1.400Z"/>',
    clue: '<path fill-rule="evenodd" d="M10 1.800a8.200 8.200 0 0 1 6.700 12.900l5.500 5.500-2.300 2.300-5.500-5.500A8.200 8.200 0 1 1 10 1.800Zm0 2.600a5.600 5.600 0 1 0 0 11.200A5.600 5.600 0 0 0 10 4.400Z"/><path d="M10 6.200a2 2 0 0 1 1 3.700l.9 3.700H8.100L9 9.900a2 2 0 0 1 1-3.700Z"/>',
    heart: '<path d="M12 21.500C5.200 16.500 1.800 12.900 1.800 8.500c0-3.300 2.400-5.700 5.300-5.700 2 0 3.800 1.100 4.900 3 1.100-1.900 2.900-3 4.900-3 2.900 0 5.300 2.400 5.300 5.700 0 4.400-3.400 8-10.200 13Z"/>',
    camera: '<path fill-rule="evenodd" d="M6 2.700a3.600 3.600 0 1 1 0 7.200 3.600 3.600 0 0 1 0-7.200Zm0 2.400a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400ZM13.300 3.300a3.300 3.300 0 1 1 0 6.600 3.300 3.300 0 0 1 0-6.600Zm0 2.200a1.100 1.100 0 1 0 0 2.200 1.100 1.100 0 0 0 0-2.200Z"/><path d="M3 10.900h12.500c.8 0 1.400.6 1.400 1.400v1.500l5.600-2.900v9l-5.600-2.900v1.500c0 .8-.6 1.400-1.400 1.400H3c-.8 0-1.400-.6-1.400-1.400v-6.200c0-.8.600-1.400 1.400-1.400Z"/>',
    home: '<path fill-rule="evenodd" d="M12 2 23 11.500l-1.700 1.900-1.300-1.100V21.500H4V12.300l-1.300 1.100L1 11.500Zm0 16.700c3.200-2.300 4.700-3.900 4.700-5.800 0-1.500-1.100-2.500-2.400-2.500-1 0-1.800.5-2.300 1.400-.5-.9-1.300-1.400-2.300-1.400-1.300 0-2.400 1-2.400 2.500 0 1.900 1.500 3.500 4.700 5.800Z"/>',
    temple: '<path fill-rule="evenodd" d="M12 1.800 22.500 7v2.300h-21V7Zm0 2.800a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3Z"/><path d="M3.500 10.500h3v7.500h-3ZM8.200 10.500h2.900v7.500H8.200ZM12.900 10.500h2.900v7.500h-2.900ZM17.500 10.500h3v7.500h-3ZM2 19.200h20v2.500H2Z"/>',
    swords: '<path d="M2 2 6.500 2.700 17.700 13.900 19.300 12.300 21 14 18.300 16.700 22 20.400 20.400 22 16.700 18.300 14 21 12.300 19.300 13.900 17.700 2.700 6.500Z"/><path d="M22 2 17.500 2.700 13.300 6.900 17.100 10.700 21.300 6.500ZM10.700 17.100 6.900 13.300 6.300 13.900 4.700 12.300 3 14 5.700 16.700 2 20.400 3.600 22 7.300 18.300 10 21 11.700 19.300 10.100 17.700Z"/>',
    hat: '<path fill-rule="evenodd" d="M7.300 13.200C7.600 8 8.500 4.300 10.200 4.300c.8 0 1.200.6 1.800.6s1-.6 1.800-.6c1.700 0 2.600 3.700 2.900 8.900 2.300-.5 4.600-1.700 6.300-3.400-.6 5.200-5.100 9.400-11 9.400S1.600 15 1 9.800c1.700 1.700 4 2.900 6.300 3.400Zm.1 1.100-.1 1c3 1 6.400 1 9.400 0l-.1-1c-3 .8-6.200.8-9.200 0Z"/>',
    note: '<path d="M8.300 4.300 20.500 1.800v14.400a3.700 3.200 0 1 1-2.500-3V7.300l-7.200 1.500v10a3.700 3.200 0 1 1-2.500-3Z"/>',
    mic: '<path d="M12 1.500a4.200 4.200 0 0 1 4.200 4.200v5.600a4.200 4.200 0 0 1-8.400 0V5.700A4.200 4.200 0 0 1 12 1.500Z"/><path d="M4.700 10.300h2v1a5.300 5.300 0 0 0 10.600 0v-1h2v1a7.300 7.300 0 0 1-6.300 7.200v1.800h3.700v2.200H7.300v-2.200H11v-1.800a7.300 7.300 0 0 1-6.300-7.200Z"/>',
    popcorn: '<path d="M5 9.300a3 3 0 0 1-.4-5.500 3 3 0 0 1 4.200-1.500 3.400 3.400 0 0 1 6.400 0 3 3 0 0 1 4.200 1.500 3 3 0 0 1-.4 5.500Z"/><path fill-rule="evenodd" d="M4 10.500h16l-2 12H6Zm3.700 1.800.9 8.400h1.700l-.5-8.400Zm6.500 0-.5 8.400h1.700l.9-8.400Z"/>',
    teddy: '<path d="M1.7 5.8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0Z"/><path d="M15.3 5.8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0Z"/><path fill-rule="evenodd" d="M3 13a9 9 0 1 0 18 0a9 9 0 1 0 -18 0ZM7.1 11.2a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0ZM14.3 11.2a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0ZM8 16.4a4 3 0 1 0 8 0a4 3 0 1 0 -8 0Z"/><path d="M10.4 15.3a1.6 1.1 0 1 0 3.2 0a1.6 1.1 0 1 0 -3.2 0Z"/>',
    broken: '<path d="M11 4.600 9.500 8.500l3.100 3-2.600 3.600 1.300 5.900C5 16.300 1.800 12.800 1.800 8.500c0-3.300 2.400-5.700 5.300-5.700 1.500 0 2.900.6 3.900 1.800Z"/><path d="M13 4.600l-1.600 3.500 3.200 3.200-2.600 3.700 1 5.800c6.100-4.600 9.200-8.100 9.200-12.300 0-3.300-2.400-5.700-5.300-5.700-1.500 0-2.900.6-3.900 1.800Z"/>',
    paper: '<path fill-rule="evenodd" d="M2.500 3.500H18V20.500H4.500a2 2 0 0 1-2-2ZM4.700 5.700v2.700h11.100V5.700ZM4.700 10.200v4.700h4.700v-4.700ZM11 10.200v1.500h4.800v-1.500ZM11 13.400v1.500h4.800v-1.500ZM4.700 16.700v1.500h11.100v-1.500Z"/><path d="M19.300 7.500h2.500V18.200a2.300 2.300 0 0 1-2.500 2.300Z"/>',
    talk: '<path fill-rule="evenodd" d="M3.500 2.800h11a2 2 0 0 1 2 2v6.700a2 2 0 0 1-2 2H8l-4 3.600v-3.600h-.5a2 2 0 0 1-2-2V4.800a2 2 0 0 1 2-2ZM4.1 8.2a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0ZM7.8 8.2a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0ZM11.5 8.2a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0Z"/><path d="M18.200 8.300h2.300a2 2 0 0 1 2 2v6.700a2 2 0 0 1-2 2H20v3.500L16 19h-5a2 2 0 0 1-2-2v-1.800h5.900a3.300 3.300 0 0 0 3.300-3.300Z"/>',
    tvPlay: '<path fill-rule="evenodd" d="M4 7.500h16a1.500 1.500 0 0 1 1.500 1.500v9a1.500 1.500 0 0 1-1.500 1.500H4A1.500 1.500 0 0 1 2.500 18V9A1.500 1.500 0 0 1 4 7.500ZM9.600 9.800v7.400l6-3.700Z"/><path d="m8.200 2.600 3.800 3.600 3.800-3.600.9.9L13.400 7h-2.800L7.300 3.500Z"/><rect x="7" y="19.500" width="10" height="1.800" rx=".9"/>',
    mind: '<path fill-rule="evenodd" d="M11 1.800c5 0 8.600 3.500 8.600 8.200l2 3.700c.3.6 0 1.100-.6 1.200l-1.400.2v2.600a2 2 0 0 1-2 2h-2.500v2.500H6.500v-4.900C4 15.600 2.500 13.200 2.500 10.300 2.500 5.500 6.200 1.800 11 1.800ZM11 5.400a2.800 2.800 0 0 0-1.400 5.200l-1 4.200h4.800l-1-4.200A2.800 2.800 0 0 0 11 5.400Z"/>',
    cup: '<path fill-rule="evenodd" d="M2.500 9.800h15v1.400h1.200a3.700 3.700 0 0 1 0 7.400h-2a6.500 6.500 0 0 1-4.900 2.200H8.500a6 6 0 0 1-6-6ZM17.500 13.100v2c0 .6-.1 1.100-.2 1.600h1.400a1.800 1.800 0 0 0 0-3.600Z"/><path d="M7.400 1.500c2.600 2.300-.6 3.700 1.100 6.700H6.900c-1.800-3 1.300-4.400-.9-6.700ZM12.400 1.500c2.600 2.300-.6 3.700 1.100 6.700h-1.600c-1.800-3 1.300-4.400-.9-6.700Z"/>',
    ball: '<path d="M12.65 12.65L15.82 12.65A9.2 9.2 0 0 0 19.09 19.05A10 10 0 0 1 12.65 21.98ZM17.03 12.65L21.98 12.65A10 10 0 0 1 19.89 18.15A8 8 0 0 1 17.03 12.65ZM12.65 11.35L15.82 11.35A9.2 9.2 0 0 1 19.09 4.95A10 10 0 0 0 12.65 2.02ZM17.03 11.35L21.98 11.35A10 10 0 0 0 19.89 5.85A8 8 0 0 0 17.03 11.35ZM11.35 12.65L8.18 12.65A9.2 9.2 0 0 1 4.91 19.05A10 10 0 0 0 11.35 21.98ZM6.97 12.65L2.02 12.65A10 10 0 0 0 4.11 18.15A8 8 0 0 0 6.97 12.65ZM11.35 11.35L8.18 11.35A9.2 9.2 0 0 0 4.91 4.95A10 10 0 0 1 11.35 2.02ZM6.97 11.35L2.02 11.35A10 10 0 0 1 4.11 5.85A8 8 0 0 1 6.97 11.35Z"/>',
    ghost: '<path fill-rule="evenodd" d="M12 1.800a8 8 0 0 1 8 8v12.400l-2.700-2.100-2.600 2.100-2.700-2.100-2.700 2.100-2.600-2.100L4 22.200V9.800a8 8 0 0 1 8-8ZM7.6 9.5a1.4 2 0 1 0 2.8 0a1.4 2 0 1 0 -2.8 0ZM13.6 9.5a1.4 2 0 1 0 2.8 0a1.4 2 0 1 0 -2.8 0ZM10.5 14.5a1.5 1.8 0 1 0 3 0a1.5 1.8 0 1 0 -3 0Z"/>',
    robot: '<path d="M11.600 8 2 1.500 6.600 9Z"/><rect x="2" y="11.800" width="2" height="5.200" rx=".6"/><g transform="matrix(-1 0 0 1 24 0)"><path d="M11.600 8 2 1.500 6.600 9Z"/><rect x="2" y="11.800" width="2" height="5.200" rx=".6"/></g><path fill-rule="evenodd" d="M5 10.500 8.500 9l3.500 1.200L15.500 9l3.500 1.500v6.700l-3.600 5.300H8.600L5 17.200ZM6.800 12.500l1 2.700h3.400v-1.400ZM17.200 12.500l-1 2.700h-3.400v-1.400ZM9.600 18l.7 1.700h3.400l.7-1.700Z"/>',
    wand: '<path d="M14.5 1L16.67 6.01L22.11 6.53L18.02 10.14L19.2 15.47L14.5 12.7L9.8 15.47L10.98 10.14L6.89 6.53L12.33 6.01Z"/><path d="M9 13.600 10.900 15.500 4 22.400 2.100 20.500Z"/><path d="M4.500 3.200c.3 2 1.100 2.800 3 3-1.900.3-2.700 1.100-3 3-.3-1.900-1.100-2.700-3-3 1.900-.2 2.700-1 3-3ZM18.500 15.700c.3 2 1.100 2.800 3 3-1.900.3-2.700 1.100-3 3-.3-1.900-1.100-2.700-3-3 1.900-.2 2.700-1 3-3Z"/>',
    portal: '<path fill-rule="evenodd" d="M3.800 20.500V9.800a8.200 8.200 0 0 1 16.400 0v10.700ZM6.400 20.500h11.200V9.800a5.600 5.600 0 0 0-11.200 0Z"/><path d="M12 5.300c.5 3 1.700 4.200 4.500 4.700-2.800.5-4 1.700-4.500 4.700-.5-3-1.700-4.200-4.500-4.700 2.800-.5 4-1.700 4.500-4.700Z"/><path d="M10.700 15.700h2.600l2.700 4.800H8Z"/><rect x="2" y="21.200" width="20" height="1.700" rx=".6"/>',
    flame: '<path fill-rule="evenodd" d="M12.800 1.300c.6 4.100 6.400 6.400 6.400 12.800 0 4.800-3.100 8.200-7.200 8.200s-7.200-3.200-7.200-7.600c0-3.300 1.900-5.100 2.900-7.700 1.600.7 2.400 2 2.600 3.600 1.900-2.200 2.800-5.200 2.500-9.300ZM12.300 12.700c-.7 2.500-3.200 3.200-3.200 5.500 0 1.600 1.200 2.700 2.900 2.700s2.900-1.100 2.900-2.700c0-2.200-2.300-3.300-2.600-5.500Z"/>',
    katana: '<path d="M22.500 1.500C20.500 8.800 15.700 13.300 10.200 17L7.700 14.500C13 10.300 17.300 6.600 22.500 1.500Z"/><path d="M5.700 13 11.700 19 10.300 20.400 4.300 14.400Z"/><path d="M5.900 17.300 7.400 18.800 3.500 22.700 2 21.200Z"/><path d="M9.300 2.200a5 5 0 1 0 1.700 7.700A5.300 5.300 0 0 1 9.300 2.200Z"/>',
    bow: '<path d="M9 10.400C6.700 6.700 3.900 4.700 1.700 5.300.5 8 .5 12.800 1.700 15.500c2.200.6 5-1.200 7.300-3.600ZM10 14.700 5.600 21.300l3-.2 1.400 2.300 1.700-8.700Z"/><g transform="matrix(-1 0 0 1 24 0)"><path d="M9 10.400C6.700 6.700 3.900 4.700 1.700 5.300.5 8 .5 12.800 1.700 15.500c2.200.6 5-1.200 7.300-3.600ZM10 14.700 5.600 21.300l3-.2 1.400 2.300 1.700-8.700Z"/></g><rect x="9.700" y="8.300" width="4.600" height="5.800" rx="1.700"/>',
    tulip: '<path d="M12 12.300C7.300 12.300 5.300 8.300 5.900 2.700l3.300 2.500L12 1.300l2.800 3.900 3.300-2.500c.6 5.600-1.400 9.600-6.100 9.600Z"/><rect x="11.100" y="12.100" width="1.800" height="10.600" rx=".7"/><path d="M11 21.200c-4.700.3-7.300-2-7.800-6.500 4.500.2 7.400 2.400 7.800 6.500Z"/><g transform="matrix(-1 0 0 1 24 0)"><path d="M11 21.200c-4.700.3-7.300-2-7.800-6.500 4.500.2 7.400 2.400 7.800 6.500Z"/></g>',
    portrait: '<path fill-rule="evenodd" d="M3.500 1.800h17v20.400h-17ZM5.800 4.100v15.800h12.400V4.100Z"/><path d="M9 9.3a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z"/><path d="M7 18.900c0-3.700 2-5.600 5-5.600s5 1.900 5 5.600Z"/>',
    gem: '<path d="M6.300 3.800h3.600L7.700 8.900H1.500ZM1.800 10.100h5.800l3.200 10.400Z"/><g transform="matrix(-1 0 0 1 24 0)"><path d="M6.300 3.800h3.600L7.700 8.900H1.500ZM1.800 10.100h5.800l3.200 10.400Z"/></g><path d="M11.100 3.800h1.800l2.200 5.100H8.900ZM8.900 10.100h6.200L12 21.500Z"/>',
    crown: '<path fill-rule="evenodd" d="M2.300 7.200 7 11 12 4l5 7 4.700-3.800L20 18.300H4ZM12 11.600 10.200 14 12 16.400 13.800 14Z"/><rect x="4" y="19.300" width="16" height="2.400" rx=".6"/><path d="M10.5 3a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0ZM0.9 6.3a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0ZM20.5 6.3a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0Z"/>',
    cross: '<path fill-rule="evenodd" d="M8.500 1.800h7a1.200 1.200 0 0 1 1.200 1.200v4.300H21a1.200 1.200 0 0 1 1.200 1.200v7a1.200 1.200 0 0 1-1.200 1.200h-4.300V21a1.200 1.200 0 0 1-1.200 1.200h-7A1.200 1.200 0 0 1 7.300 21v-4.300H3a1.200 1.200 0 0 1-1.200-1.200v-7A1.200 1.200 0 0 1 3 7.300h4.300V3a1.200 1.200 0 0 1 1.200-1.200ZM3.700 11.200v1.600h5.200L10 9.900 13.600 18.100 15.800 12.800H20.300V11.200H14.800L13.600 14.200 10 5.900 7.800 11.200Z"/>',
    tophat: '<path d="M6.400 2.800h11.200L17 9.600H7ZM7.100 10.800h9.800l-.1 1.700c2.200-.1 4.200-.5 5.400-1.300.3 2.500-4 4.300-10.200 4.300S1.500 13.700 1.800 11.200c1.200.8 3.200 1.200 5.400 1.300Z"/><path d="M3.200 19.400 18.800 17.500 19 19.300 3.400 21.200Z"/><path d="M18.4 18.2a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0Z"/>',
    ballot: '<path fill-rule="evenodd" d="M2.500 12.500h19v9.300h-19ZM12 13.6L12.88 15.99L15.42 16.09L13.43 17.66L14.12 20.11L12 18.7L9.88 20.11L10.57 17.66L8.58 16.09L11.12 15.99Z"/><path d="M5 8.300h2.300v2h9.400v-2H19l2.500 3h-19Z"/><path fill-rule="evenodd" d="M8.300 1.300h7.400v8H8.300ZM9.700 5.300l1.900 2.300 2.900-3.500-1-.9-1.900 2.300-.9-1.100Z"/>',
    rocket: '<g transform="rotate(38 12 12)"><path fill-rule="evenodd" d="M12 .8c3.500 2.700 5 6.100 5 10 0 2.200-.4 4.100-1.100 5.900H8.100C7.400 14.900 7 13 7 10.800c0-3.900 1.500-7.300 5-10ZM9.8 8.7a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0Z"/><path d="M5.900 11.300 2.700 15.600v4.700l4.400-2.900c-.7-1.900-1.100-3.900-1.200-6.100Z"/><g transform="matrix(-1 0 0 1 24 0)"><path d="M5.900 11.300 2.700 15.600v4.700l4.400-2.900c-.7-1.900-1.100-3.900-1.200-6.100Z"/></g><path d="M9.300 17.900h5.400L12 23.600Z"/></g>',
    hero: '<path d="M9.3 4a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0Z"/><path d="M7.900 7.700h8.200l.9 2-2.300 6.600 1.300 6.700h-2.600L12 17.700 10.600 23H8l1.300-6.700L7 9.700Z"/><path d="M6.500 8.200 1.500 20.900c1.900-.7 3.700-.4 5.400.7L8 16.300 5.700 10Z"/><g transform="matrix(-1 0 0 1 24 0)"><path d="M6.500 8.200 1.500 20.900c1.900-.7 3.700-.4 5.400.7L8 16.300 5.700 10Z"/></g>',
  };
  const IDEN = {
    Drama: ['crest', 'gold', ['#A83A48', '#6E1A2A', '#2A0711'], 'masks', 2.3], Comedy: ['sun', 'gold', ['#E0912E', '#A8570F', '#471F02'], 'laugh', 2.05],
    Action: ['cog', 'silver', ['#D4502C', '#8F2712', '#360A04'], 'bolt', 2.2], Adventure: ['compass', 'gold', ['#3E9A6A', '#17603F', '#052A1A'], 'peak', 1.75, -2],
    Animation: ['splat', 'silver', ['#3FA5C9', '#1A6388', '#062839'], 'pencil', 2.1], 'Science Fiction': ['hex', 'holo', ['#4C56B8', '#262B72', '#0B0D30'], 'planet', 2.5],
    Fantasy: ['shield', 'silver', ['#8A56C2', '#52298A', '#1D0A3B'], 'castle', 2.05, -4], Horror: ['thorns', 'iron', ['#7E2430', '#430C18', '#170208'], 'skull', 1.95],
    Thriller: ['octstar', 'silver', ['#46606E', '#22333E', '#0A1218'], 'eye', 2.1], Crime: ['seal', 'silver', ['#4C6592', '#263A60', '#0B1428'], 'cuffs', 2.15],
    Mystery: ['reel', 'bronze', ['#2F8C86', '#12534F', '#04201F'], 'clue', 2.2], Romance: ['blossom', 'gold', ['#D8577F', '#982A52', '#3D0A1F'], 'heart', 1.95, 1],
    Documentary: ['screen', 'silver', ['#4F8A5B', '#235234', '#0A2013'], 'camera', 2.3], Family: ['crest', 'bronze', ['#D9843E', '#96501B', '#3B1C05'], 'home', 2.2, -1],
    History: ['coin', 'bronze', ['#9A7B45', '#5F471F', '#251909'], 'temple', 2.3], War: ['shield', 'iron', ['#71803F', '#414D1E', '#171C08'], 'swords', 2, -4],
    Western: ['star', 'bronze', ['#B96A32', '#77391A', '#2E1206'], 'hat', 2.15], Music: ['reel', 'gold', ['#7A4BC0', '#432082', '#170736'], 'note', 2.1, -1],
    Reality: ['screen', 'gold', ['#CC4F86', '#87234F', '#340A1D'], 'mic', 2.2],
    Kids: ['splat', 'bronze', ['#3F7FB8', '#1E4A78', '#0A1D35'], 'teddy', 2], Soap: ['seal', 'gold', ['#BE4F86', '#7A2152', '#2E071D'], 'broken', 2.15, 1],
    News: ['screen', 'bronze', ['#5D7488', '#33475A', '#0F1A24'], 'paper', 2.2], Talk: ['octstar', 'gold', ['#3A9AA0', '#175B62', '#052226'], 'talk', 2],
    'TV Movie': ['screen', 'holo', ['#6A5BC0', '#3A2F82', '#130D38'], 'tvPlay', 2.3], Psychological: ['drip', 'silver', ['#8A4A86', '#552553', '#1F0A20'], 'mind', 2.15, -1],
    'Slice of Life': ['blossom', 'bronze', ['#8FA65A', '#566B2B', '#1C270B'], 'cup', 2], Sports: ['coin', 'gold', ['#D9682E', '#93390F', '#381203'], 'ball', 2.35],
    Supernatural: ['thorns', 'silver', ['#5A62B8', '#30357A', '#0E1033'], 'ghost', 1.95], Mecha: ['hex', 'silver', ['#4A6E8C', '#264056', '#0B1722'], 'robot', 2.1],
    'Magical Girl': ['star', 'holo', ['#E06AA8', '#9E2F70', '#3D0A2A'], 'wand', 1.75], Isekai: ['hex', 'gold', ['#2F97A8', '#125A6B', '#04222B'], 'portal', 2.1],
    Shounen: ['sun', 'bronze', ['#B8332A', '#741712', '#2B0504'], 'flame', 2.05], Seinen: ['octstar', 'iron', ['#5A5F6B', '#30343E', '#101218'], 'katana', 1.95],
    Shoujo: ['rosette', 'gold', ['#EE8FB0', '#B44A72', '#47132A'], 'bow', 2.1], Josei: ['crest', 'silver', ['#9C3F6C', '#611C40', '#240615'], 'tulip', 2.15],
    Biography: ['seal', 'bronze', ['#5C8A7A', '#2D5548', '#0C211A'], 'portrait', 2.05], Heist: ['cog', 'gold', ['#2F8A5C', '#125233', '#042013'], 'gem', 2.1, 1],
    Historical: ['shield', 'bronze', ['#7A4FA8', '#472772', '#190B2C'], 'crown', 2.05, -4], Medical: ['coin', 'silver', ['#35A79C', '#14675F', '#042624'], 'cross', 2.15],
    Musical: ['sun', 'silver', ['#B4406A', '#74183C', '#2B0514'], 'tophat', 2], Political: ['shield', 'gold', ['#41669F', '#213D6C', '#0A162B'], 'ballot', 2, -4],
    Space: ['compass', 'silver', ['#38508F', '#1B2B5C', '#080F27'], 'rocket', 1.65], Superhero: ['star', 'gold', ['#C93A3A', '#861A1E', '#320608'], 'hero', 1.75, 1],
    'All-Rounder': ['rosette', 'green', ['#2F9A6C', '#125C3D', '#042A1A'], 'popcorn', 2.2],
    movies: ['reel', 'gold', ['#A33A34', '#6B1D22', '#2A080C'], 'movies', 2.3], tv: ['screen', 'gold', ['#3D78BE', '#1F477F', '#0A1A38'], 'tv', 2.3],
    anime: ['blossom', 'silver', ['#A65AAE', '#6A2E7A', '#280D33'], 'anime', 2], cartoons: ['splat', 'gold', ['#37A58F', '#156A5D', '#052B27'], 'cartoons', 2],
  };
  function identity(key, o = {}) {
    const [shape, metal, E, em, z, dy = 0] = IDEN[key] || IDEN['All-Rounder'], size = o.size || 120, id = 'mdi' + (++uid), ramp = METALS[metal];
    return wrap(`<svg class="mss-medal"${o.locked ? LOCKED : ''} viewBox="0 0 120 120" width="${size}" height="${size}">${body(id, shape, ramp, E, 60, 60, raised(id, IDEM[em] || EM[em], E[2], z, dy), { k: { compass: .8, star: .84, blossom: .86 }[shape] || .85, size })}</svg>`, o);
  }

  // The MSF Member medal — gold rosette edge, a film-strip ring, the logo in the middle, ribbon tails
  function member(o = {}) {
    const size = o.size || 120, id = 'mdm' + (++uid), G = METALS.gold;
    const holes = [...Array(20)].map((_, i) => { const a = i * Math.PI / 10; return `<rect x="-1.7" y="-1.2" width="3.4" height="2.4" rx=".6" transform="translate(${n1(38.5 * Math.sin(a))} ${n1(-38.5 * Math.cos(a))}) rotate(${i * 18})" fill="${G[6]}"/>`; }).join('');
    const logo = `<rect x="-40" y="-40" width="80" height="40" fill="#FFFDF6"/><rect x="-40" width="80" height="40" fill="#F0E8D4"/><svg x="-29" y="-12" width="58" height="24.2" viewBox="20 61 467 198"><image href="icons/logo-nav.png" width="507" height="320"/></svg>`;
    return wrap(`<svg class="mss-medal" viewBox="0 0 120 140" width="${size}" height="${(size * 140 / 120).toFixed(1)}">
      <path d="M36 84 27 134l13-8 8 13 11-50Z" fill="#1F4D33"/><path d="M41 86l-8 42 7-4 8-36Z" fill="#2E6B45"/><path d="M84 84l9 50-13-8-8 13-11-50Z" fill="${G[3]}"/><path d="M79 86l8 42-7-4-8-36Z" fill="${G[5]}"/>
      ${body(id, 'rosette', G, ['#2E6B45', '#1F4D33', '#0A2615'], 60, 55, `<circle r="44" fill="#0F3320"/>${holes}<circle r="33.5" fill="url(#${id}m)"/><clipPath id="${id}k"><circle r="31.5"/></clipPath><g clip-path="url(#${id}k)">${logo}</g>`, { face: 47 })}
    </svg>`, o);
  }
  // How long someone's been here: days, then months, then years (months as a decimal)
  function memberFor(since) {
    const a = new Date(since), b = new Date();
    if (isNaN(a)) return '';
    const days = Math.floor((b - a) / 86400000);
    if (days < 1) return 'Joined today';
    let months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
    if (b.getDate() < a.getDate()) months--;
    if (months < 1) return `${days} ${days === 1 ? 'day' : 'days'}`;
    if (months < 12) return `${months} ${months === 1 ? 'month' : 'months'}`;
    const y = Math.floor(months / 12 * 10) / 10, t = y % 1 ? y.toFixed(1) : String(y);
    return `${t} ${y === 1 ? 'year' : 'years'}`;
  }

  // Secret medals (077) — Easter eggs, found not chased. A holographic rim in the screensaver's colours,
  // a night-dark face, and a scene; "SECRET" on the plate.
  const SECRET = {
    'perfect-corner': { name: 'Perfect Corner', about: 'The screensaver’s bouncing logo hit a corner of the screen — exactly. Some people wait years for that.' },
    dunesday:         { name: 'Dunesday', about: 'Dune: Part Three and Avengers: Doomsday within 24 hours, and both challenges finished. That’s how you experience Dunesday properly.' },
  };
  const SCENE_S = {
    // a screen; the site's own logo (turned gold) tucked perfectly into its bottom-right corner; its trail; a burst from the corner
    'perfect-corner': id => `<defs><filter id="${id}g" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
        <feFlood flood-color="#E2B53E"/><feComposite in2="SourceAlpha" operator="in"/></filter></defs>
      <rect x="24" y="26" width="64" height="46" rx="5" fill="none" stroke="#FFFFFF" stroke-opacity=".35" stroke-width="2"/>
      <path d="M33 34 L43 41 M49 45 L54 48.5" stroke="#FFFFFF" stroke-opacity=".45" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 5"/>
      <svg x="55" y="56" width="31" height="13.2" viewBox="20 61 467 198" filter="url(#${id}g)"><image href="icons/logo-nav.png" width="507" height="320"/></svg>
      <g stroke="#FFF4D2" stroke-width="2.2" stroke-linecap="round"><path d="M91 75l5 5M88 78l2 6M94 72l6 2"/></g>`,
  };
  function secret(key, o = {}) {
    const size = o.size || 120, id = 'mds' + (++uid), H = METALS.holo, N = '#14121F', head = `<svg class="mss-medal" viewBox="0 0 120 124" width="${size}" height="${(size * 124 / 120).toFixed(1)}">`;
    // Dunesday (187): the two Dunesday medals as they are, cut corner to corner and put together — desert top left, Doomsday bottom
    // right, nothing between them (owner). hidden: not found yet (the Cabinet), so the plate doesn't tell
    if (key === 'dunesday') return wrap(`${head}<defs><clipPath id="${id}a"><path d="M-10-10H132L-10 132Z"/></clipPath><clipPath id="${id}b"><path d="M132-10V132H-10Z"/></clipPath></defs>
      <g transform="translate(5 -2) scale(.915)"><g clip-path="url(#${id}a)">${METAL.arrakis(id + 'x')}</g><g clip-path="url(#${id}b)">${METAL['doomsday-clock'](id + 'y')}</g></g>
      <g>${body(id, 'coin', H, [N, N, N], -300, 0, '')}</g>${plate(id, H, N, 100, 37, o.hidden ? 'SECRET' : 'DUNESDAY', 16.5, o.hidden ? 48 : 56)}</svg>`, o);
    return wrap(`${head}${body(id, 'screen', H, ['#34305A', '#1D1B33', '#0E0D18'], 60, 54, `<g transform="translate(-57 -54)">${SCENE_S[key]?.(id) || ''}</g>`, { k: .86 })}${plate(id, H, N, 100, 37, 'SECRET', 16.5, 48)}</svg>`, o);
  }

  return { challenge, official, achievement, identity, member, memberFor, secret, SECRET, ACH, LEVEL: LEVEL.slice(1).map(l => l[1]), year: yearOf, officialName, officialAbout, stage, stageCls,
    // this year's and next year's sets, next to the one-off artwork
    OFFICIAL: [...Object.entries(OFF).map(([key, v]) => ({ key, name: v.name })),
      ...[0, 1].flatMap(n => { const y = new Date().getFullYear() + n; return y < 2027 ? [] : Object.entries(YEAR).map(([c, v]) => ({ key: `year-${y}-${c}`, name: `${v.name} ${y}` })); })] };
})();
