/* ═══════════════════════════════════════════════════════════════
   medals.js — the site's medals (054_official_challenges_medals.sql)
   All drawn here as SVG — no image files — so they're sharp at any size
   and the same in light and dark.

   MSSMedal.challenge(place, cat, o)   a friends' challenge: hangs from a ribbon,
                                       place on a plate — 1 gold "1ST", 2 silver
                                       "2ND", 3+ bronze "3RD+" (null = in progress, grey).
                                       The emblem follows "What counts" (cat).
   MSSMedal.official(key, o)           an official challenge: a scene inside a
                                       wreath with a star — the same for everyone
                                       who finishes. key = one of MSSMedal.OFFICIAL.
                                       'year-2027-movies' (tv · anime · cartoons, any year) is a year medal (157):
                                       its own shape, rarer than the rest — see yearMedal below
   MSSMedal.year(key)                  → { year, cat, name, accent, light } of a year medal's key, or null
   MSSMedal.officialName(key)          'Halloween', 'Movies 2027'
   MSSMedal.stage(key)                 the dark stage its challenge is shown on, as CSS values (style="…") for .cx-stage
   MSSMedal.OFFICIAL                   [{ key, name }] — the official artwork
                                       (o.team = { color }: a team's version — wreath, star and rim in its colour)
   MSSMedal.achievement(key, level, o) an achievement (060): emblem centred, the
                                       level's number on a plate — level 1 bronze,
                                       2 silver, 3 gold, 4 green (the top). o.at = the
                                       number on the plate (e.g. 1000 → "1K").
   MSSMedal.ACH                        { key: { name, em, about } } — the achievements
   MSSMedal.member(o)                  the MSF Member medal (075): everyone's, from the
                                       day they joined — a gold rosette, a film-strip ring, the
                                       site's logo on a light face (so all of it shows), two ribbon
                                       tails — the same for everyone.
   MSSMedal.memberFor(since)           how long they've been here — "12 days" → "5 months"
                                       → "1.5 years" (months as a decimal of a year)
   MSSMedal.secret(key, o)             a secret medal (077) — Easter eggs; MSSMedal.SECRET
                                       = { key: { name, about } } (e.g. 'perfect-corner')
   o = { size (px, default 120), locked (grey), label (aria-label — omit for
         decorative use next to a visible name) }

   Adding official artwork: add colours to OFF and a scene to SCENE (drawn
   on the 120-wide face, clipped to the circle). Original artwork only — no
   studio logos or characters.
═══════════════════════════════════════════════════════════════ */
const MSSMedal = (() => {
  let uid = 0;
  const GREY = { rim: '#45454D', rim2: '#2C2C33', hi: '#3A3A42', lo: '#2F2F36', em: '#5C5C66', rib: ['#2C2C33', '#45454D'] };
  const TIER = {
    gold:   { rim: '#F3CE63', rim2: '#B8862A', hi: '#DDAE45', lo: '#B4862C', em: '#FFF4D2', rib: ['#B8862A', '#F3CE63'] },
    silver: { rim: '#E4E8EE', rim2: '#8E96A3', hi: '#BCC3CD', lo: '#959DA9', em: '#FFFFFF', rib: ['#8E96A3', '#E4E8EE'] },
    bronze: { rim: '#E09A68', rim2: '#8E5531', hi: '#C17A4A', lo: '#995A33', em: '#FFE6D2', rib: ['#8E5531', '#E09A68'] },
  };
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
  // Achievements (060) — the levels come from the database (achievements_state)
  const ACH = {
    watched:        { name: 'Titles watched',    em: 'play',      about: 'Movies and shows you’ve marked Watched or To Be Continued.' },
    episodes:       { name: 'Episodes watched',  em: 'tv',        about: 'Every episode from your shows’ progress.' },
    episodes_rated: { name: 'Episodes rated',    em: 'tvStar',    about: 'Episodes you’ve rated.' },
    rated:          { name: 'Titles rated',      em: 'star',      about: 'Titles you’ve watched and given a score.' },
    hours:          { name: 'Hours watched',     em: 'hourglass', about: 'Movie runtimes plus your episodes — about 42 minutes each (anime 24, cartoons 22).' },
    shows:          { name: 'Shows finished',    em: 'tvDone',    about: 'Shows — anime and cartoons too — you’ve marked Watched.' },
    anime:          { name: 'Anime fan',         em: 'anime',     about: 'Anime you’ve watched.' },
    cartoons:       { name: 'Cartoon fan',       em: 'cartoons',  about: 'Cartoons you’ve watched.' },
    genres:         { name: 'Genres explored',   em: 'compass',   about: 'Different genres among what you’ve watched — there are 24.' },
    lists:          { name: 'Lists made',        em: 'list',      about: 'Lists you’ve made.' },
    notes:          { name: 'Notes written',     em: 'note',      about: 'Titles you’ve written a note on.' },
    challenges:     { name: 'Challenges joined', em: 'trophy',    about: 'Challenges you’ve joined — friends’ and official.' },
  };
  const LEVEL = [null, ['bronze', 'Bronze'], ['silver', 'Silver'], ['gold', 'Gold'], ['green', 'Green']];
  const GREEN = { rim: '#9BE38A', rim2: '#2F5A28', hi: '#4F8A43', lo: '#2F5F2A', em: '#F1FFE9' };
  const short = n => n >= 1000 ? (Math.round(n / 100) / 10) + 'K' : String(n);
  const PLACE = p => p == null ? null : p === 1 ? ['gold', '1ST'] : p === 2 ? ['silver', '2ND'] : ['bronze', '3RD+'];

  // Official artwork: colours + a scene on the face
  const OFF = {
    halloween:        { name: 'Halloween',      rim: '#F59A3A', rim2: '#7A3A0E', hi: '#4A2A78', lo: '#2B1748', em: '#F7A24A' },
    arrakis:          { name: 'Walked the Desert', rim: '#F0BE5C', rim2: '#8A4E1C', hi: '#E9A25A', lo: '#A0602C', em: '#FFE7B8' },   // Dunesday (152)
    'doomsday-clock': { name: 'Survived Doomsday', rim: '#C9D1D8', rim2: '#3E474F', hi: '#22401F', lo: '#0E1A10', em: '#B8E07A' },   // Dunesday (152)
    'melting-mask':   { name: 'Melting Mask',   rim: '#D3925C', rim2: '#5E3620', hi: '#4A1418', lo: '#330D10', em: '#C9824F' },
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
          <path d="M60 62V52.800M60 62l-4.3-6.6" stroke="#0A1C0D" stroke-width="2.2" stroke-linecap="round"/><circle cx="60" cy="62" r="1.7" fill="#0A1C0D"/>
          <path d="M92 26 79 43l4 5-10 8M83 48l11 6M73 56l-3 9 6 7-5 12 4 20" fill="none" stroke="#F6FFDC" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M20 54C24 34 42 22 62 22c14 0 26 5 34 14C74 32 42 36 20 54Z" fill="#FFF" opacity=".13"/></g>`;
    },
  };
  const wrap = (svg, o) => o.label ? svg.replace('<svg ', `<svg role="img" aria-label="${escHTML(o.label)}" `) : svg.replace('<svg ', '<svg aria-hidden="true" ');

  function challenge(place, cat, o = {}) {
    const P = PLACE(place), T = o.locked || !P ? GREY : TIER[P[0]], size = o.size || 120, id = 'mdc' + (++uid);
    const em = EM[cat] || EM.sparkles;
    return wrap(`<svg class="mss-medal" viewBox="0 0 120 150" width="${size}" height="${size * 1.25}">
      <defs><clipPath id="${id}"><circle cx="60" cy="80" r="40"/></clipPath></defs>
      <path d="M38 0h18l14 36H52Z" fill="${T.rib[0]}"/><path d="M82 0H64L50 36h18Z" fill="${T.rib[1]}"/>
      <circle cx="60" cy="80" r="49" fill="${T.rim2}"/><circle cx="60" cy="80" r="45.5" fill="${T.rim}"/>
      <g clip-path="url(#${id})"><rect width="120" height="80" fill="${T.hi}"/><rect y="80" width="120" height="70" fill="${T.lo}"/></g>
      <g transform="translate(40 60) scale(1.66)" fill="${T.em}">${em}</g>
      <rect x="33" y="118" width="54" height="22" rx="6" fill="${T.rim2}"/><rect x="35" y="120" width="50" height="18" rx="5" fill="${T.lo}"/>
      <text x="60" y="134.5" text-anchor="middle" font-family="Bebas Neue, Oswald, sans-serif" font-size="16" letter-spacing=".8" fill="${T.em}">${P && !o.locked ? P[1] : '—'}</text>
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
      <circle cx="69.5" cy="41.8" r="1.7" fill="${d}"/><circle cx="76" cy="41.2" r="1.7" fill="${d}"/><path d="M68.8 46c2.6 2.6 6 2.2 8-.600" fill="none" stroke="${d}" stroke-width="1.6" stroke-linecap="round"/>
      <g transform="translate(60 75) rotate(-24)"><path d="M-21 0-10-6.5v13Z" fill="#FFE9C7"/><path d="m-21 0 4-2.4v4.8Z" fill="${d}"/><rect x="-10" y="-6.5" width="30" height="13" fill="${g}"/><path d="M-10-2.2h30v4.4h-30Z" fill="#FFF4D2"/><rect x="20" y="-6.5" width="4.5" height="13" fill="#CFD6DC"/><path d="M24.5-6.5h3a5 5 0 0 1 5 5v3a5 5 0 0 1-5 5h-3Z" fill="#F2785C"/></g>`,
  };
  const yearOf = key => { const m = /^year-(\d{4})-(movies|tv|anime|cartoons)$/.exec(key || ''); return m ? { year: Number(m[1]), cat: m[2], ...YEAR[m[2]] } : null; };
  /* The stage an official challenge is shown on (its card, its panel, "You finished!"): always dark, in the medal's own world.
     bg → bg2 the stage · accent (lines, progress, small text) · btn / on the Join button · art: a painting behind it (from the events folder) */
  const STAGE = {
    arrakis:          { bg: '#3A1A0C', bg2: '#140804', accent: '#F4C069', btn: '#E9A94E', on: '#241003', art: 'events/dunesday/art/dune-desktop.webp', pos: '62% 30%' },
    'doomsday-clock': { bg: '#12260F', bg2: '#050905', accent: '#B8E07A', btn: '#9BD45A', on: '#0A140C', art: 'events/dunesday/art/doom-tablet.webp', pos: '80% 0%' },
    halloween:        { bg: '#3A2163', bg2: '#0E0719', accent: '#F9B063', btn: '#F59A3A', on: '#241003' },
    'melting-mask':   { bg: '#56181D', bg2: '#170507', accent: '#EDB083', btn: '#E09A68', on: '#2A0C06' },
  };
  function stage(key) {
    const Y = yearOf(key), S = Y ? { bg: Y.mid, bg2: Y.lo, accent: Y.accent, btn: '#C5A15B', on: '#2A1C03' } : STAGE[key] || { bg: '#153C24', bg2: '#04130A', accent: '#D0BF9A', btn: '#C5A15B', on: '#2A1C03' };
    return `--cx-bg:${S.bg};--cx-bg2:${S.bg2};--cx-a:${S.accent};--cx-btn:${S.btn};--cx-on:${S.on};${S.art ? `--cx-art:url('${new URL(S.art, document.baseURI).href}');--cx-pos:${S.pos};` : ''}`;
  }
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

  // o.team = { color } — a team's version (064): the wreath, star and rim in the team's colour
  const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
  function official(key, o = {}) {
    const Y = yearOf(key); if (Y) return yearMedal(Y, o);
    if (METAL[key]) { const z = o.size || 120; return wrap(`<svg class="mss-medal is-metal"${o.locked ? LOCKED : ''} viewBox="0 0 120 124" width="${z}" height="${(z * 124 / 120).toFixed(1)}">${METAL[key]('mdf' + (++uid), o.locked)}</svg>`, o); }
    const A = OFF[key] || OFF.halloween, size = o.size || 120, id = 'mdo' + (++uid);
    const tc = !o.locked && /^#[0-9a-f]{6}$/i.test(o.team?.color || '') ? o.team.color : null;
    // a dark team colour (Team Black) gets a light edge instead, so it still shows on dark pages
    const dark = tc && [1, 3, 5].reduce((s, i, k) => s + parseInt(tc.slice(i, i + 2), 16) * [.3, .59, .11][k], 0) < 70;
    const T = o.locked ? GREY : tc ? { ...A, rim: tc, rim2: dark ? '#9A9AA6' : shade(tc, .55) } : A;
    const leaves = side => [...Array(8)].map((_, i) => {
      const deg = 100 + i * 17, a = deg * Math.PI / 180, x = side < 0 ? 60 + 50 * Math.cos(a) : 60 - 50 * Math.cos(a), y = 64 + 50 * Math.sin(a);
      return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="3.4" ry="7.5" transform="rotate(${(side < 0 ? deg + 25 : 155 - deg).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }).join('');
    return wrap(`<svg class="mss-medal" viewBox="0 0 120 124" width="${size}" height="${(size * 124 / 120).toFixed(1)}">
      <defs><clipPath id="${id}"><circle cx="60" cy="64" r="36"/></clipPath></defs>
      <g fill="${T.rim}" stroke="${T.rim2}" stroke-width=".9">${leaves(-1)}${leaves(1)}</g>
      <circle cx="60" cy="64" r="41" fill="${T.rim2}"/><circle cx="60" cy="64" r="39" fill="${T.rim}"/>
      <g clip-path="url(#${id})"${o.locked ? ' opacity=".35"' : ''}>${(SCENE[key] || SCENE.halloween)(T)}</g>
      <path d="m60 2 2.6 5.4 5.9.8-4.3 4.1 1 5.8L60 15.3l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8Z" fill="${T.rim}" stroke="${T.rim2}" stroke-width=".9" stroke-linejoin="round"/>
    </svg>`, o);
  }

  function achievement(key, level, o = {}) {
    const L = LEVEL[level] || LEVEL[1], T = o.locked ? GREY : L[0] === 'green' ? GREEN : TIER[L[0]];
    const size = o.size || 120, id = 'mda' + (++uid), em = EM[(ACH[key] || {}).em] || EM.sparkles;
    return wrap(`<svg class="mss-medal" viewBox="0 0 120 124" width="${size}" height="${(size * 124 / 120).toFixed(1)}">
      <defs><clipPath id="${id}"><circle cx="60" cy="58" r="46"/></clipPath></defs>
      <circle cx="60" cy="58" r="56" fill="${T.rim2}"/><circle cx="60" cy="58" r="52" fill="${T.rim}"/>
      <g clip-path="url(#${id})"><rect width="120" height="58" fill="${T.hi}"/><rect y="58" width="120" height="66" fill="${T.lo}"/></g>
      <g transform="translate(36 34) scale(2)" fill="${T.em}">${em}</g>
      <rect x="34" y="100" width="52" height="22" rx="6" fill="${T.rim2}"/><rect x="36" y="102" width="48" height="18" rx="5" fill="${T.lo}"/>
      <text x="60" y="116.5" text-anchor="middle" font-family="Bebas Neue, Oswald, sans-serif" font-size="17" letter-spacing=".5" fill="${T.em}">${o.at != null ? short(o.at) : '—'}</text>
    </svg>`, o);
  }

  // The MSF Member medal — gold rosette edge, a film-strip ring, the logo in the middle, ribbon tails
  function member(o = {}) {
    const size = o.size || 120, id = 'mdm' + (++uid);
    const G = { gold: '#F3CE63', gold2: '#B8862A', lo: '#2B5A27' };
    const teeth = [...Array(24)].map((_, i) => { const a = i * Math.PI / 12, r = i % 2 ? 46 : 51; return `${(60 + r * Math.sin(a)).toFixed(1)},${(56 - r * Math.cos(a)).toFixed(1)}`; }).join(' ');
    const holes = [...Array(20)].map((_, i) => { const a = i * Math.PI / 10; return `<rect x="-1.6" y="-1.1" width="3.2" height="2.2" rx=".6" transform="translate(${(60 + 36.5 * Math.sin(a)).toFixed(1)} ${(56 - 36.5 * Math.cos(a)).toFixed(1)}) rotate(${i * 18})"/>`; }).join('');
    return wrap(`<svg class="mss-medal" viewBox="0 0 120 140" width="${size}" height="${(size * 140 / 120).toFixed(1)}">
      <defs><clipPath id="${id}"><circle cx="60" cy="56" r="33"/></clipPath></defs>
      <path d="M38 88 30 132l12-7 7 12 9-46Z" fill="${G.lo}"/><path d="M82 88l8 44-12-7-7 12-9-46Z" fill="${G.gold2}"/>
      <polygon points="${teeth}" fill="${G.gold2}"/><circle cx="60" cy="56" r="44" fill="${G.gold}"/>
      <circle cx="60" cy="56" r="40" fill="${G.lo}"/><g fill="${G.gold}" opacity=".85">${holes}</g>
      <g clip-path="url(#${id})"><rect width="120" height="56" fill="#FBF7EE"/><rect y="56" width="120" height="40" fill="#F2EBDB"/></g>
      <circle cx="60" cy="56" r="33" fill="none" stroke="${G.gold}" stroke-width="1.4"/>
      <svg x="30" y="43.5" width="60" height="25" viewBox="20 61 467 198"><image href="icons/logo-nav.png" width="507" height="320"/></svg>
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
    'both-sides':     { name: 'Both Sides of the Screen', about: 'You walked the desert and survived Doomsday — both Dunesday medals. Sand on one side, lit glass on the other.' },
  };
  const SCENE_S = {
    // a screen; the site's own logo (turned gold) tucked perfectly into its bottom-right corner; its trail; a burst from the corner
    'perfect-corner': id => `<defs><filter id="${id}g" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
        <feFlood flood-color="#E2B53E"/><feComposite in2="SourceAlpha" operator="in"/></filter></defs>
      <rect x="24" y="26" width="64" height="46" rx="5" fill="none" stroke="#FFFFFF" stroke-opacity=".35" stroke-width="2"/>
      <path d="M33 34 L43 41 M49 45 L54 48.5" stroke="#FFFFFF" stroke-opacity=".45" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 5"/>
      <svg x="55" y="56" width="31" height="13.2" viewBox="20 61 467 198" filter="url(#${id}g)"><image href="icons/logo-nav.png" width="507" height="320"/></svg>
      <g stroke="#FFF4D2" stroke-width="2.2" stroke-linecap="round"><path d="M91 75l5 5M88 78l2 6M94 72l6 2"/></g>`,
    // Both Sides of the Screen (Dunesday, board 08): sand on one side, lit glass on the other, cut down the middle by a lime crack
    'both-sides': () => `<rect x="10" y="8" width="100" height="100" fill="#060A07"/>
      <path d="M10 8h56l-14 100H10Z" fill="#E9A25A"/>
      <path d="M10 62c10-6 22-7 32-3 6 2 10 2 14 0L50 108H10Z" fill="#C4561F"/><path d="M10 80c8-4 18-4 26-1 4 1 8 1 11 0l-3 29H10Z" fill="#8A3C18"/>
      <circle cx="34" cy="38" r="8" fill="#FFF8E6" opacity=".9"/>
      <g fill="none" stroke="#2C4A28" stroke-width="2.2"><path d="M74 108V60q0-14 14-18 14 4 14 18v48"/><path d="M88 42v66M74 76h28"/></g>
      <circle cx="88" cy="60" r="6" fill="#B8E07A" opacity=".45"/><circle cx="88" cy="60" r="3" fill="#F2FBD8"/>
      <path d="M67 6 52 110" stroke="#B8E07A" stroke-width="3"/><path d="M67 6 52 110" stroke="#F9D49A" stroke-width="1" opacity=".85"/>`,
  };
  function secret(key, o = {}) {
    const size = o.size || 120, id = 'mds' + (++uid);
    return wrap(`<svg class="mss-medal" viewBox="0 0 120 124" width="${size}" height="${(size * 124 / 120).toFixed(1)}">
      <defs>
        <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7EB86C"/><stop offset=".25" stop-color="#8AAFD1"/><stop offset=".5" stop-color="#B48BC9"/><stop offset=".75" stop-color="#E2B53E"/><stop offset="1" stop-color="#5FB3A8"/></linearGradient>
        <radialGradient id="${id}f" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#2A2840"/><stop offset="1" stop-color="#121219"/></radialGradient>
        <clipPath id="${id}c"><circle cx="60" cy="58" r="46"/></clipPath>
      </defs>
      <circle cx="60" cy="58" r="56" fill="url(#${id}r)"/><circle cx="60" cy="58" r="52" fill="#16151F"/><circle cx="60" cy="58" r="49" fill="url(#${id}r)" opacity=".55"/>
      <circle cx="60" cy="58" r="46" fill="url(#${id}f)"/>
      <g clip-path="url(#${id}c)">${SCENE_S[key]?.(id) || ''}</g>
      <rect x="22" y="99" width="76" height="24" rx="7" fill="url(#${id}r)"/><rect x="24" y="101" width="72" height="20" rx="6" fill="#16151F"/>
      <text x="60" y="116" text-anchor="middle" font-family="Bebas Neue, Oswald, sans-serif" font-size="14" letter-spacing="1.2" fill="#FFF4D2" textLength="54" lengthAdjust="spacingAndGlyphs">SECRET</text>
    </svg>`, o);
  }

  return { challenge, official, achievement, member, memberFor, secret, SECRET, ACH, LEVEL: LEVEL.slice(1).map(l => l[1]), year: yearOf, officialName, stage,
    // this year's and next year's sets, next to the one-off artwork
    OFFICIAL: [...Object.entries(OFF).map(([key, v]) => ({ key, name: v.name })),
      ...[0, 1].flatMap(n => { const y = new Date().getFullYear() + n; return y < 2027 ? [] : Object.entries(YEAR).map(([c, v]) => ({ key: `year-${y}-${c}`, name: `${v.name} ${y}` })); })] };
})();
