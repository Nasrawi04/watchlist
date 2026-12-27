/* ═══════════════════════════════════════════════════════════════
   spotlights.js — the spotlight popups for official challenges (054)
   Every spotlight ever made lives in MSSSpotlights below — keep adding,
   never delete (old ones just stop showing once their challenge ends).

   HOW TO ADD ONE
     1. Copy an entry below and change it:
          key      short name, a–z 0–9 and dashes ("christmas-2026")
          name     what the official account sees when picking it
          eyebrow  the small line above the title in the popup
          accent   main colour (buttons, chips)        glow  the light behind the medal
          light    the same for light mode, darker so it reads on a pale page:
                   { accent, glow } — text on the accent turns white
          shows / ends (optional, 'YYYY-MM-DD')  — by default it shows from
                   7 days before the challenge starts until it ends
          headline / pitch (optional) — by default the challenge's own
                   name and description are used
          done (optional) — one line for the "You finished!" popup
     2. As the official account, pick it under "Spotlight" when you make
        (or edit) the official challenge. That's it.

   Who sees it: everyone who hasn't joined — every time they open the app
   and land on the home page, until they join or the challenge ends.

   MSSSpotlight.check()     on app open, home page (nav.js) — shows one if it's due
   MSSSpotlight.preview(c)  the official account's "Preview spotlight"
   MSSSpotlight.what(c) / posters(c)   "3 titles" + the poster strip (Challenges reuses them); countsNote(c): " (no anime)"…
   MSSSpotlight.DUOS        pairs (Dunesday): while neither is joined they come as one panel, with Join both
   MSSSpotlight.pickTeam(c)  → 'a' | 'b' | null — the "Pick your side" popup (064)
   MSSSpotlight.member(b)   the MSF Member medal's one-time popup (075): gold rays,
            confetti and a shine across the medal — new accounts get a welcome,
            everyone else a thank-you with how long they've been here.
            Marked seen as soon as it opens (member_medal_seen).
   MSSSpotlight.complete(c) → Promise — the "You finished!" popup (067): the medal,
            then "See my medals". Official challenges wear their spotlight's colours
            and its `done` line; friends' challenges the site's own look.

   MSSSpotlight.year(y, list, preview, D)   the year's challenges (157): a side panel S, on phones a sheet that slides up —
            Join all, or View challenges to tick the ones you want. Shown by itself once a year per account, the first
            time you open MSF that year (nav.js _navYearChallenges → checkYear); the ⋯ in Challenges previews it.

   Requires config.js (icon, escHTML, showToast), panel.js (loaded when needed), medals.js. Styles: §57.
═══════════════════════════════════════════════════════════════ */
const MSSSpotlights = [
  { key: 'halloween-2026', name: 'Halloween 2026', eyebrow: 'Spooky season', done: 'You made it through the night.',
    accent: '#F59A3A', glow: 'rgba(245,154,58,.38)', light: { accent: '#B85A0C', glow: 'rgba(214,110,20,.22)' } },
  { key: 'dune-part-three', name: 'Dune: Part Three', eyebrow: 'Dunesday · Dec 17', done: 'The desert remembers who crossed it.',
    accent: '#E9A94E', glow: 'rgba(226,138,62,.36)', light: { accent: '#A0601A', glow: 'rgba(200,128,50,.24)' } },
  { key: 'avengers-doomsday', name: 'Avengers: Doomsday', eyebrow: 'Dunesday · Dec 17', done: 'You held the line. Ready for Doomsday.',
    accent: '#5FE39A', glow: 'rgba(90,230,150,.30)', light: { accent: '#17734A', glow: 'rgba(30,120,80,.18)' } },
  { key: 'clayface-2026', name: 'Clayface', eyebrow: 'Now in cinemas', done: 'Take a bow. The mask is yours.',
    accent: '#D98A52', glow: 'rgba(200,60,50,.34)', light: { accent: '#9A4E22', glow: 'rgba(170,70,40,.20)' } },
  { key: 'christmas-2026', name: 'Christmas 2026', eyebrow: 'Christmas', done: 'Merry Christmas. Your cabinet just got a little more festive.', confetti: ['#FFFFFF', '#F2CB72', '#C8303C', '#3F8A4E', '#FFF1C8'],
    accent: '#F2CB72', glow: 'rgba(242,203,114,.34)', light: { accent: '#1E4D36', glow: 'rgba(176,138,58,.24)' } },   // the Christmas looks' gold and pine
  { key: 'harry-potter-2026', name: 'Wizarding Night 2026', eyebrow: 'New series · Dec 25', done: 'Eight films, a new first chapter, and a medal that stays.', confetti: ['#E2BC62', '#7A1F2B', '#1F5A3F', '#1C3264', '#FFF1C8'],
    accent: '#E2BC62', glow: 'rgba(226,188,98,.34)', light: { accent: '#7A1F2B', glow: 'rgba(122,31,43,.20)' } },
];

const MSSSpotlight = (() => {
  const esc = s => escHTML(s == null ? '' : String(s));
  const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw error; return data; };
  const entry = key => MSSSpotlights.find(e => e.key === key);
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const day = s => new Date(s + 'T12:00:00');
  const add = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
  const days = (a, b) => Math.round((day(b) - day(a)) / 864e5);
  const fmt = s => day(s).toLocaleDateString(MSSI18n.locale, { day: 'numeric', month: 'short' });
  const KINDS = { movies: 'movies', tv: 'shows', anime: 'anime', cartoons: 'cartoons' };

  // "6 titles" · "10 horror movies" · "10 movies (no anime)"
  function what(c) {
    const n = (c.titles || []).length;
    return c.count_mode === 'list' ? (c.goal === 1 && n > 1 ? `Any 1 of ${n} titles` : `${n} ${n === 1 ? 'title' : 'titles'}`) : `${c.goal} ${c.genre ? esc(c.genre) + ' ' : ''}${KINDS[c.cat] || 'titles'}${countsNote(c)}${c.count_mode === 'rated' ? ', finished and rated' : ''}`;
  }
  // What counts, when the maker changed it from the type's usual (185 — challenges.counts; loaded by challenges.js):
  // Movies count anime and cartoon films unless turned off, TV Shows leave anime and cartoon series out unless turned on
  function countsNote(c) {
    const k = Array.isArray(c.counts) ? c.counts : null; if (!k || !c.cat) return '';
    const has = x => k.includes(x);
    if (c.cat === 'movies') return !has('anime_movie') && !has('cartoons_movie') ? ' (live-action only)' : !has('anime_movie') ? ' (no anime)' : !has('cartoons_movie') ? ' (no cartoons)' : '';
    if (c.cat === 'tv') return has('anime_tv') && has('cartoons_tv') ? ' (anime and cartoons too)' : has('anime_tv') ? ' (anime too)' : has('cartoons_tv') ? ' (cartoons too)' : '';
    const films = has(c.cat + '_movie'), series = has(c.cat + '_tv');
    return films && !series ? ' (films only)' : series && !films ? ' (series only)' : '';
  }
  // ✓ = you've got it already · ↻ = counts even if watched before the challenge · 🔖 = counts once it's in your library (183)
  // note: the line under them — your head start, and that already watched ones count (not once you've joined)
  function posters(c, max = 8, note = true) {
    const t = c.titles || []; if (!t.length) return '';
    const any = t.some(x => x.anytime && !x.in_library), lib = t.some(x => x.in_library), got = t.filter(x => x.done).length;
    const tip = x => `${x.title}${x.done ? ' — you’ve got this one' : x.in_library ? ' — counts once it’s in your library' : x.anytime ? ' — counts if you’ve already watched it' : ' — watch it during the challenge'}`;
    return `<div class="spot-posters" aria-label="${t.length} ${t.length === 1 ? 'title' : 'titles'}">${t.slice(0, max).map(x =>
      `<span class="spot-poster${x.done ? ' done' : ''}" title="${esc(tip(x))}">${x.poster_path ? `<img src="https://image.tmdb.org/t/p/w154${esc(x.poster_path)}" alt="" loading="lazy">` : `<b>${esc((x.title || '?')[0])}</b>`}${x.done ? `<i class="spot-poster-mark">${icon('check', 11)}</i>` : x.in_library ? `<i class="spot-poster-mark any">${icon('bookmark', 10)}</i>` : x.anytime ? `<i class="spot-poster-mark any">${icon('refresh', 10)}</i>` : ''}</span>`).join('')}
      ${t.length > max ? `<span class="spot-poster more">+${t.length - max}</span>` : ''}</div>
      ${note && (any || got || lib) ? `<div class="spot-note">${[got ? `${icon('check', 12)} You’ve got ${got} of ${t.length}` : '', any ? `${icon('refresh', 12)} Already watched? Those count` : '',
        lib ? `${icon('bookmark', 12)} In your library is enough` : ''].filter(Boolean).join(' · ')}</div>` : ''}`;
  }
  // "Starts in 3 days" / "Live · 5 days left" (short: without "Live · ", for cards that show the state already)
  function when(c, short) {
    const today = iso(new Date());
    if (today < c.starts_on) { const n = days(today, c.starts_on); return `Starts ${n === 1 ? 'tomorrow' : `in ${n} days`}`; }
    const n = days(today, c.ends_on), left = n <= 0 ? 'last day!' : `${n} ${n === 1 ? 'day' : 'days'} left`;
    return short ? left[0].toUpperCase() + left.slice(1) : `Live · ${left}`;
  }

  /* ── The spotlights: side panels S (a sheet that slides up on phones), the medal on its stage; "You finished!" is an L. Joining a team
     challenge opens "Pick your side" on top (Back returns), then joins. ── */
  const panels = {};   // 'spot' | 'team' | 'done' | 'member' → panel handle
  const vars = (spot, glow, on) => `--spot:${spot};--spot-glow:${glow};--spot-on:${on}`;
  async function openPanel(key, o) {
    await mssLoadScript('js/panel.js');
    const h = MSSPanel.open({ size: o.size || 'L', fit: o.fit, kind: 'generic', title: o.title, subtitle: o.subtitle, label: o.label,
      body: `<div class="spot-card ${o.cls || ''}" style="${o.vars || ''}">${o.html}</div>`, footer: o.footer,
      onClose: () => { if (panels[key] !== h) return; delete panels[key]; o.onClose?.(); } });
    panels[key] = h;
    return h;
  }
  const closePanel = key => panels[key]?.closeNow();
  let cur = null;    // the challenge on show
  function show(c, e, preview) {
    cur = c;
    const lt = document.documentElement.getAttribute('data-theme') === 'light' && e.light;   // light mode: the darker set
    openPanel('spot', { size: 'S', fit: true, title: 'Official challenge', subtitle: preview ? 'Preview — this is what people will see' : '', label: e.headline || c.title, vars: vars((lt ? e.light.accent : e.accent) || 'var(--olive-light)', (lt ? e.light.glow : e.glow) || 'var(--olive-faint)', lt ? '#fff' : '#14110b'),
      html: `<div class="spot-hero ${MSSMedal.stageCls(c.medal)}" style="${esc(MSSMedal.stage(c.medal))}"><div class="spot-medal">${MSSMedal.official(c.medal, { size: 190, label: `${c.title} medal` })}</div></div>
      <div class="spot-main">
        <div class="spot-eyebrow">${icon('crown', 13)} Official challenge${e.eyebrow ? ` · ${esc(e.eyebrow)}` : ''}</div>
        <h2 class="spot-title" id="spotTitle" translate="no">${esc(e.headline || c.title)}</h2>
        ${e.pitch || c.description ? `<p class="spot-desc">${esc(e.pitch || c.description)}</p>` : ''}
        <div class="spot-chips"><span>${icon('clock', 13)} ${fmt(c.starts_on)} – ${fmt(c.ends_on)}</span><span class="is-when">${when(c)}</span><span>${what(c)}</span>${c.joined ? `<span>${icon('users', 13)} ${c.joined} joined</span>` : ''}</div>
        ${posters(c, 6)}
        ${c.teams ? `<div class="spot-tags"><span class="spot-tag">${icon('users', 12)} Pick a side: ${esc(c.teams[0].name)} or ${esc(c.teams[1].name)}</span></div>` : ''}
      </div>`,
      footer: preview ? { primary: { label: 'Close', onClick: () => close() } }
        : { secondary: [{ label: 'Maybe later', onClick: () => close() }], primary: { label: 'Join', lead: icon('check', 16), onClick: () => join() } },
      onClose: () => { cur = null; } });
  }
  function close() { cur = null; closePanel('spot'); }
  async function join() {
    const c = cur; if (!c) return;
    let team = null;
    if (c.teams) { team = await pickTeam(c); if (!team) return; }
    try {
      await rpc('join_official_challenge', { p_ch: c.id, p_team: team });
      close();
      showToast(team ? `You’re on ${c.teams.find(t => t.key === team).name} — good luck!` : `You’re in — ${c.title} ${c.state === 'soon' ? 'starts soon' : 'is on'}!`);
      if (typeof MSSChallenges !== 'undefined' && document.getElementById('chList')) MSSChallenges.reload();
    } catch (err) { showToast(err?.hint || 'Couldn’t join — try again.', 'err'); }
  }

  /* ── Teams (064): "Pick your side" — both team medals side by side. Resolves 'a' / 'b', or null if closed. ── */
  let teamDone = null, teamC = null, teamSel = null;
  function pickTeam(c) {
    return new Promise(res => {
      teamDone = res; teamC = c; teamSel = c.my_team || null;
      openPanel('team', { size: 'S', title: 'Pick your side', html: teamHTML(), footer: teamFoot(), onClose: () => { const d = teamDone; teamDone = null; d?.(null); } });
    });
  }
  function teamHTML() {
    const c = teamC, sel = teamSel;
    return `
      <p class="team-pick-lead" translate="no">${esc(c.title)}</p>
      <p class="team-pick-sub">Everyone who finishes gets the medal — in their team’s colours. Choose who you’re watching for.</p>
      <div class="team-cards" role="radiogroup" aria-label="Teams">${c.teams.map(t => `
        <button type="button" role="radio" class="team-card${sel === t.key ? ' on' : ''}" aria-checked="${sel === t.key}" style="--team:${esc(t.color)}" onclick="MSSSpotlight._team('${t.key}')">
          <span class="team-medal">${MSSMedal.official(c.medal, { size: 112, team: t, label: `${t.name} medal` })}</span>
          <b translate="no">${esc(t.name)}</b>
          ${t.side ? `<span class="team-side">${esc(t.side)}</span>` : ''}
          <small>${icon('users', 12)} ${t.joined || 0} joined</small>
          <i class="team-check" aria-hidden="true">${icon('check', 14)}</i>
        </button>`).join('')}</div>`;
  }
  function teamFoot() {
    const t = teamC.teams.find(x => x.key === teamSel);
    return { secondary: [{ label: 'Cancel', onClick: () => endTeam(null) }], primary: { label: t ? `Join ${t.name}` : 'Pick a side', lead: t ? icon('check', 16) : '', disabled: !t, onClick: () => endTeam(teamSel) } };
  }
  function drawTeam() { const h = panels.team; if (!h) return; h.setBody(`<div class="spot-card">${teamHTML()}</div>`); h.setFooter(teamFoot()); h.body.querySelector('.team-card.on')?.focus(); }
  function endTeam(team) {
    const done = teamDone; teamDone = null;
    closePanel('team');
    done?.(team || null);
  }

  /* ── Two official challenges that belong together: one block on Challenges, one panel (below) ── */
  const DUOS = [{ keys: ['arrakis', 'doomsday-clock'], name: 'Dunesday', h: 'Two challenges, one day', p: 'Sand on one side, steel on the other. Take on either, or finish both and see what happens.' }];
  const duoOf = (c, list) => { const D = DUOS.find(d => d.keys.includes(c.medal)), l = D && D.keys.map(k => list.find(x => x.medal === k && !x.teams)); return l && l.every(Boolean) ? { D, l } : null; };

  /* ── The year's challenges (157), and a pair's (Dunesday): the same panel — join them all, or tick the ones you want ── */
  const WORDS = { 1: 'one', 2: 'both', 3: 'all three', 4: 'all four' }, NUM = { 1: 'One goal', 2: 'Two goals', 3: 'Three goals', 4: 'Four goals' };
  const allN = n => WORDS[n] || `all ${n}`;
  const goalOf = c => `${c.goal} ${KINDS[c.cat] || 'titles'}`.replace('shows', 'TV shows');
  let Y = null;    // { y (the year) or D (the pair), list, sel (ids ticked), preview, pick (choosing which) }
  const yearIn = c => c.my_status === 'joined' || !!c.my_finished_at;
  function yearHTML() {
    const { y, D, list, sel, pick } = Y;
    const hero = D ? `<div class="cxd-hero">${list.map(c => `<div class="${MSSMedal.stageCls(c.medal)}" style="${esc(MSSMedal.stage(c.medal))}"><span aria-hidden="true">${MSSMedal.official(c.medal, { size: 150 })}</span></div>`).join('')}<span class="cxd-name" aria-hidden="true">${D.name}</span></div>`
      : `<div class="yr-hero"><span class="yr-num" aria-hidden="true">${y}</span>
      <div class="yr-medals" aria-hidden="true">${list.map((c, i) => `<span style="--i:${i}">${MSSMedal.official(c.medal, { size: 96 })}</span>`).join('')}</div></div>`;
    if (pick) return `<h2 class="yr-title">Which ones are you in for?</h2>
      <p class="yr-text">You can join the others later, or leave one, in Challenges.</p>
      <div class="yr-picks" role="group" aria-label="The ${D ? D.name : y} challenges">${list.map(c => { const is = yearIn(c), on = is || sel.has(c.id);
        return `<button type="button" role="checkbox" class="yr-pick${on ? ' is-on' : ''}" aria-checked="${on}" data-id="${esc(c.id)}"${is ? ' disabled' : ''} onclick="MSSSpotlight._yearTick(this)">
          <span class="yr-pick-m" aria-hidden="true">${MSSMedal.official(c.medal, { size: 62 })}</span>
          <span class="yr-pick-t"><b translate="no">${esc(c.title)}</b><small>${is ? 'You’re in' : c.joined ? `${c.joined} joined` : 'Be the first to join'}</small></span>
          <i class="yr-tick" aria-hidden="true">${icon('check', 14)}</i></button>`; }).join('')}</div>`;
    if (D) { const all = list.flatMap(c => c.titles || []), got = all.filter(t => t.done).length;
      return `${hero}
      <h2 class="yr-title">${D.h}</h2>
      <p class="yr-text">${D.p} They run from <b>${fmt(list[0].starts_on)}</b> to <b>${fmt(list[0].ends_on)}</b>.${got ? ` You’ve already got <b>${got} of the ${all.length}</b> titles.` : ''}</p>
      <div class="cxd-mini">${list.map(c => `<div style="${esc(MSSMedal.stage(c.medal))}"><b translate="no">${esc(c.title)}</b>${posters(c, 5, false)}<small>${what(c)}${c.joined ? ` · ${c.joined} joined` : ''}</small></div>`).join('')}</div>`; }
    return `${hero}
      <h2 class="yr-title">Join our ${y} official challenge${list.length > 1 ? 's' : ''}</h2>
      <p class="yr-text">${NUM[list.length] || list.length + ' goals'}, one year. Finish a title and rate it between <b>${fmt(list[0].starts_on)}</b> and <b>${fmt(list[0].ends_on)}</b>, and it counts by itself. Reach a goal and its gold medal is yours. Nobody can earn it once the year is over.</p>
      <ul class="yr-goals">${list.map(c => `<li style="--yr:${MSSMedal.year(c.medal)?.accent};--yr-l:${MSSMedal.year(c.medal)?.light}"><b>${c.goal}</b><span>${goalOf(c).replace(/^\d+ /, '')}</span></li>`).join('')}</ul>`;
  }
  function yearFoot() {
    const { list, sel, pick } = Y, n = pick ? list.filter(c => sel.has(c.id)).length : 0;
    return pick ? { secondary: [{ label: 'Back', onClick: () => { Y.pick = false; drawYear(); } }], primary: { label: n ? `Join ${n === list.length ? allN(n) : n}` : 'Join', lead: icon('check', 16), disabled: !n, onClick: () => joinYear([...sel]) } }
      : { secondary: [{ label: 'View challenges', onClick: () => { Y.pick = true; drawYear(); } }], primary: { label: `Join ${allN(list.length)}`, lead: icon('check', 16), onClick: () => joinYear(list.filter(c => !yearIn(c)).map(c => c.id)) } };
  }
  function drawYear() { const h = panels.year; if (!h || !Y) return; h.setBody(`<div class="spot-card yr-card">${yearHTML()}</div>`); h.setFooter(yearFoot()); h.body.scrollTop = 0; h.body.querySelector('.yr-pick:not([disabled])')?.focus({ preventScroll: true }); }
  function year(y, list, preview, D) {
    Y = { y, D, list, preview, pick: false, sel: new Set(list.filter(c => !yearIn(c)).map(c => c.id)) };
    return openPanel('year', { size: 'S', fit: true, title: 'Official challenges', subtitle: preview ? 'Preview — this is what people will see' : '', label: D ? `${D.name}: ${D.h}` : `Join our ${y} official challenges`, cls: 'yr-card',
      html: yearHTML(), footer: yearFoot(), onClose: () => { Y = null; } });
  }
  function yearTick(b) {
    if (!Y) return;
    const id = b.dataset.id, on = !Y.sel.has(id);
    on ? Y.sel.add(id) : Y.sel.delete(id);
    b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on);
    panels.year?.setFooter(yearFoot());
  }
  // joins these official challenges at once (the panel, and "Join all" in Challenges)
  async function joinMany(ids, total) {
    await rpc('join_official_challenges', { p_chs: ids });
    showToast(ids.length === total && total > 1 ? `You’re in ${allN(total)}. Good luck!` : `You’re in ${ids.length === 1 ? 'the challenge' : ids.length + ' challenges'}. Good luck!`);
    if (typeof MSSChallenges !== 'undefined' && document.getElementById('chList')) MSSChallenges.reload();
  }
  async function joinYear(ids) {
    if (!Y) return;
    if (Y.preview) { showToast('This is the preview, so nothing was joined.'); return; }
    try { await joinMany(ids, Y.list.length); closePanel('year'); }
    catch (err) { showToast(err?.hint || 'Couldn’t join — try again.', 'err'); }
  }
  // → true when there's nothing left to ask this year (seen now, seen before, or already in all of them)
  async function checkYear(y) {
    const r = await rpc('year_challenges', { p_year: y });
    if (r.seen) return true;
    if (!r.list?.length) return false;
    const seen = () => { sb.rpc('year_challenges_seen', { p_year: y }).then(() => {}, () => {}); return true; };
    if (r.list.every(yearIn)) return seen();
    for (let i = 0; i < 40 && (MSSDialog.top() || document.querySelector('.soc-overlay.open, .lyr.open')); i++) await new Promise(x => setTimeout(x, 1500));
    if (MSSDialog.top() || document.querySelector('.soc-overlay.open, .lyr.open')) return false;   // still busy — next page
    await year(y, r.list, false);
    return seen();
  }

  /* ── "You finished!" (067) — one challenge; resolves when it's closed ── */
  // a burst of confetti behind a medal (decoration only)
  const confetti = colors => `<div class="spot-confetti" aria-hidden="true">${[...Array(26)].map((_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i * 0.13 % 1.6).toFixed(2)}s;--r:${(i * 47) % 360}deg;--c:${colors[i % colors.length]}"></i>`).join('')}</div>`;
  const YEAR_DONE = { movies: 'A hundred films in one year. Very few people can say that.', tv: 'Every one of them seen through to the end. What a year.', anime: 'Thirty stories, start to finish. What a year.', cartoons: 'A whole year of Saturday mornings. You earned this one.' };
  const ord = n => { const v = n % 100; return n + (v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); };
  function complete(c) {
    return new Promise(res => {
      const e = c.official ? entry(c.spotlight) : null;
      const lt = document.documentElement.getAttribute('data-theme') === 'light';
      const yr = c.official ? MSSMedal.year(c.medal) : null;   // a year medal: its own colour, confetti and a shine, like the Member medal
      const col = yr ? (lt ? yr.light : yr.accent) : '';
      const pal = yr ? { accent: col, glow: `color-mix(in srgb, ${col} 34%, transparent)` } : e ? (lt && e.light ? e.light : e) : null;
      const party = yr ? ['#F3CE63', '#FFF4D2', yr.accent, yr.hi, '#C08A2A'] : e?.confetti || null;   // year medals, and a festive one (its own colours)
      const team = c.team_name ? { name: c.team_name, color: c.team_color } : null;
      const medal = c.official ? MSSMedal.official(c.medal, { size: 190, team, label: `${c.title} medal` })
        : MSSMedal.challenge(c.place || 3, c.cat, { size: 150, label: `${c.place === 1 ? 'Gold' : c.place === 2 ? 'Silver' : 'Bronze'} medal` });
      const line = yr ? YEAR_DONE[yr.cat].replace('A hundred films', c.goal === 100 ? 'A hundred films' : c.goal + ' films') : c.official ? (e?.done || 'Another one for the cabinet.')
        : c.place === 1 ? `First to the finish — out of ${c.racers}!` : c.place ? `You came ${ord(c.place)} out of ${c.racers}.` : 'You reached the goal.';
      const date = new Date(c.finished_at).toLocaleDateString(MSSI18n.locale, { day: 'numeric', month: 'short' });
      openPanel('done', { title: c.official ? 'Official challenge' : 'Challenge', label: `You finished ${c.title}`, cls: party ? 'spot-done spot-member' : 'spot-done',
        vars: vars(pal?.accent || (lt ? 'var(--olive)' : 'var(--olive-light)'), pal?.glow || 'var(--olive-faint)', lt ? '#fff' : '#14110b'),
        html: `<div class="spot-hero${c.official ? ' ' + MSSMedal.stageCls(c.medal) : ''}"${c.official ? ` style="${esc(MSSMedal.stage(c.medal))}"` : ''}><div class="spot-rays" aria-hidden="true"></div>${party ? confetti(party) : ''}<div class="spot-medal${party ? ' spot-shine' : ''}">${medal}</div></div>
        <div class="spot-main">
          <div class="spot-eyebrow">${icon(c.official ? 'crown' : 'trophy', 13)} ${c.official ? 'Official challenge · ' : ''}Complete</div>
          <h2 class="spot-title" id="spotDoneTitle"><span class="spot-done-kicker">You finished</span><span translate="no">${esc(c.title)}</span></h2>
          <p class="spot-desc">${esc(line)}</p>
          <div class="spot-chips"><span>${icon('check', 13)} ${c.goal} ${c.count_mode === 'rated' ? 'finished and rated' : 'watched'} · ${esc(date)}</span>
            ${team ? `<span class="is-when" style="background:${esc(team.color)};color:#fff">${icon('users', 13)} <b translate="no">${esc(team.name)}</b></span>` : ''}
            ${c.official ? `<span>${icon('users', 13)} ${c.finished} ${c.finished === 1 ? 'has' : 'have'} finished</span>` : ''}</div>
        </div>`,
        footer: { secondary: [{ label: 'Done', onClick: () => endDone() }], primary: { label: 'See my medals', lead: icon('trophy', 16), onClick: () => { location.href = `cabinet.html?tab=${c.official ? 'official' : 'challenge'}`; } } },
        onClose: () => res() });
    });
  }
  function endDone() { closePanel('done'); }

  /* ── The MSF Member medal (075): once per person, extra special ── */
  function member(b) {
    const lt = document.documentElement.getAttribute('data-theme') === 'light';
    const long = MSSMedal.memberFor(b.earned_at), fresh = Date.now() - new Date(b.earned_at) < 7 * 86400000;
    const since = new Date(b.earned_at).toLocaleDateString(MSSI18n.locale, { day: 'numeric', month: 'short', year: 'numeric' });
    openPanel('member', { title: 'MSF Member', label: 'MSF Member medal', cls: 'spot-done spot-member',
      vars: vars(lt ? '#8a5f0a' : '#E9B73A', lt ? 'rgba(214,160,40,.28)' : 'rgba(233,183,58,.36)', lt ? '#fff' : '#14110b'),
      html: `<div class="spot-hero"><div class="spot-rays" aria-hidden="true"></div>${confetti(['#F3CE63', '#A6CCB1', '#FFF4D2', '#E09A68', '#3E7A38'])}
        <div class="spot-medal spot-shine">${MSSMedal.member({ size: 150, label: 'MSF Member medal' })}</div></div>
      <div class="spot-main">
        <div class="spot-eyebrow">${icon('sparkles', 13)} A medal just for you</div>
        <h2 class="spot-title" id="spotMemberTitle"><span class="spot-done-kicker">${fresh ? 'Welcome to MyScreenFolio' : 'Thank you for being here'}</span>MSF Member</h2>
        <p class="spot-desc">${fresh ? 'You’re officially one of us. This medal grows with you — it counts every day you’re here.'
          : `You’ve been with us for <b>${esc(long)}</b>. This one’s yours — and it keeps counting every day you’re here.`}</p>
        <div class="spot-chips"><span class="is-when">${icon('crown', 13)} ${esc(long)}</span><span>${icon('clock', 13)} Since ${esc(since)}</span></div>
      </div>`,
      footer: { secondary: [{ label: 'Close', onClick: x => x.close() }], primary: { label: 'See it in my cabinet', lead: icon('trophy', 16), onClick: () => { location.href = 'cabinet.html'; } } } });
    sb.rpc('member_medal_seen').then(() => {}, () => {});
  }
  /* ── Each app open, on the home page (nav.js): one spotlight — taking turns when there are several ── */
  async function check() {
    const today = iso(new Date());
    let rows = [];
    try { rows = await rpc('spotlight_state', {}); } catch { return; }
    if (!Array.isArray(rows)) return;
    const due = rows.filter(c => {
      const e = entry(c.spotlight); if (!e) return false;
      return today >= (e.shows || add(c.starts_on, -7)) && today <= (e.ends || c.ends_on);
    });
    if (document.querySelector('.soc-overlay.open, .lyr.open')) return;   // something else is open — try next time
    try { sessionStorage.setItem('mss_spot_open', '1'); } catch {}
    if (!due.length) return;
    let turn = 0;
    try { turn = Number(localStorage.getItem('mss_spot_turn') || 0); localStorage.setItem('mss_spot_turn', String(turn + 1)); } catch {}
    const c = due[turn % due.length], duo = duoOf(c, due);
    if (duo) { year(null, duo.l, false, duo.D); return; }      // neither joined: both in one panel
    show(c, entry(c.spotlight), false);
  }
  function preview(c, list) {
    const y = MSSMedal.year(c.medal)?.year, duo = duoOf(c, list || []);
    if (duo) return year(null, duo.l, true, duo.D);
    if (y) return year(y, (list || [c]).filter(x => MSSMedal.year(x.medal)?.year === y), true);
    const e = entry(c.spotlight) || { accent: 'var(--olive-light)', glow: 'var(--olive-faint)' };
    show(c, e, true);
  }

  return { check, preview, what, countsNote, posters, when, entry, pickTeam, complete, member, year, checkYear, joinMany, allN, DUOS, _yearTick: yearTick, _close: close,
    _team: k => { teamSel = k; drawTeam(); } };
})();
