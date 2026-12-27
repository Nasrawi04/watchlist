/* ═══════════════════════════════════════════════════════════════
   challenges.js — Social → Challenges (051_challenges.sql)
   "Watch 10 horror movies in October" between friends or the whole community
     • a goal (1–500 titles), optional type + genre, start / end dates
     • who can join (156): Friends · Friends & followers · Community (any member, up to 500 people) ·
       Choose people (only who you add; up to 100, as the first two)
     • progress is automatic: titles marked Watched with a date inside the
       challenge that fit its type / genre
     • a live leaderboard; finishers get a medal (MSSMedal) — 1st gold, 2nd silver, 3rd+ bronze
     • anyone who has joined can invite their own friends
   Official challenges (054) — made by the official account, open to everyone:
     • Featured from 7 days before they start ("Coming soon") until they end; until then only the
       official account and admins see them, in the Hidden tab
     • a set list (only those titles count), "anything that fits", or finished and rated between the dates (157 — the
       year's challenges: 100 movies, 25 shows… in 2027, with their own gold medals, shown together), their own
       medal artwork (same for everyone who finishes) and an optional spotlight popup
   Every challenge leaves the page a week after it ends.

   MSSChallenges.mount(el, user, { ch })   the section (ch: scroll to that one)
   MSSChallenges.details(id)                the Details popup — how it works, the titles, the medal

   Uses social-core.js's _frAccepted for the invite lists, the shared Social
   popup (_socDialog, social.js), the filter dropdown (SF.dd, sort-filter.js),
   the date range picker (MSSDateRange, date-range.js), medals.js, spotlights.js
   (tags, poster strip, preview) and the Polls button styles.
═══════════════════════════════════════════════════════════════ */
const MSSChallenges = (() => {
  const esc = s => escHTML(s == null ? '' : String(s));
  const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw error; return data; };
  const errText = (err, fb) => err?.hint || fb;
  const nameOf = p => p?.display_name || (p?.username ? '@' + p.username : 'Someone');
  const av = (p, size = 30) => {
    const u = safeURL(p?.avatar_url);
    return `<span class="soc-av" style="width:${size}px;height:${size}px;font-size:${Math.round(size * .42)}px">${u ? `<img src="${u}" alt="" loading="lazy">` : esc((p?.username || '?')[0].toUpperCase())}</span>`;
  };
  const CATS = [['', 'Anything'], ['movies', 'Movies'], ['tv', 'TV Shows'], ['anime', 'Anime'], ['cartoons', 'Cartoons']];
  const GENRES = MSS_ALL_GENRES;
  // What counts inside a type (185): the other kinds you can turn on or off, and each type's usual set (= no choice stored)
  const INC = { movies: [['anime_movie', 'Anime films', 'animeFace'], ['cartoons_movie', 'Cartoon films', 'brush']],
    tv: [['anime_tv', 'Anime series', 'animeFace'], ['cartoons_tv', 'Cartoon series', 'brush']],
    anime: [['anime_movie', 'Films', 'film'], ['anime_tv', 'Series', 'tv']], cartoons: [['cartoons_movie', 'Films', 'film'], ['cartoons_tv', 'Series', 'tv']] };
  const DEF = { movies: ['movies', 'anime_movie', 'cartoons_movie'], tv: ['tv'], anime: ['anime_movie', 'anime_tv'], cartoons: ['cartoons_movie', 'cartoons_tv'] };
  const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  const day = d => new Date(d + 'T12:00:00');
  const fmtDay = d => day(d).toLocaleDateString(MSSI18n.locale, { day: 'numeric', month: 'short', year: day(d).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  const iso = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
  const daysBetween = (a, b) => Math.round((day(b) - day(a)) / 864e5);
  const what = c => {
    const cat = CATS.find(x => x[0] === (c.cat || ''))[1];
    return `${c.genre ? esc(c.genre) + ' ' : ''}${c.cat ? cat.toLowerCase() : 'titles'}${MSSSpotlight.countsNote?.(c) || ''}`;
  };
  let el = null, user = null, list = [], off = { me_official: false, can_official: false, list: [] }, focus = null;
  let picks = {};   // "Let me choose" challenges you're in → your picks (061)
  const showAll = {};
  // Featured (Official MSF Challenges) · Friends · Community (made by any member) · Ended (for a week, then gone from the
  // page, admins included; the Admin page keeps official ones, 129) · Hidden (admins: official ones not shown yet)
  let tab = 'featured', v2 = true, v3 = true;        // v3: 156 has run (who can join, Community)
  let open_ = { friends: [], community: [] }, openMore = false;   // the ones you can join and aren't in
  const offAll = () => off.list, listAll = () => [...list, ...open_.friends, ...open_.community];
  const isCommunity = c => c.audience === 'everyone';
  const joinedN = c => c.member_count ?? (c.members || []).filter(m => m.status === 'joined').length;
  const full = c => Math.max(joinedN(c), isCommunity(c) ? 0 : (c.members || []).length) >= (c.cap || 100);
  const missing = err => err?.code === 'PGRST202' || /Could not find the function/i.test(err?.message || '');
  const ENDED_DAYS = 7;
  const onPage = c => c.state !== 'ended' || daysBetween(c.ends_on, iso(new Date())) <= ENDED_DAYS;

  async function mount(target, u, o = {}) {
    el = target; user = u;
    if (o.ch) focus = o.ch;
    if (!user) {
      el.innerHTML = mssGuestEmpty('challenges');
      return;
    }
    el.innerHTML = `<div id="chTabs"></div><div id="chList"><div class="page-loading" style="padding:2rem"><div class="spinner"></div></div></div>`;
    await load();
  }
  // The official account makes official challenges; admins can make both; everyone else, friends' ones
  const newBtn = () => {
    const offBtn = `<button type="button" class="btn-add-entry" onclick="MSSChallenges.official()">${icon('crown', 15)} New Official Challenge</button>`;
    const friendsBtn = `<button type="button" class="${off.can_official ? 'fm-btn ch-new-plain' : 'btn-add-entry'}" onclick="MSSChallenges.create()">${icon('plus', 15)} New challenge</button>`;
    return off.me_official ? offBtn : off.can_official ? `<span class="ch-head-btns">${friendsBtn}${offBtn}</span>` : friendsBtn;
  };
  async function fetchBoth() {
    if (v2) {
      const r = await Promise.allSettled([rpc('get_challenges_v2', {}), rpc('official_challenges_v2', {})]);
      if (!r.some(x => x.status === 'rejected' && missing(x.reason))) return r;
      v2 = false;
    }
    return Promise.allSettled([rpc('get_challenges', {}), rpc('official_challenges', {})]);
  }
  const fetchOpen = (scope, offset = 0) => v3 ? rpc('open_challenges', { p_scope: scope, p_offset: offset }).then(v => v || [], err => {
    if (missing(err)) v3 = false; else console.warn('Open challenges:', err);
    return []; }) : Promise.resolve([]);
  async function load() {
    v3 = true;                                  // asked again each time, so the page has it as soon as 156 has run
    const [[a, b], pk, of, oc] = await Promise.all([fetchBoth(), rpc('my_challenge_picks', {}).then(v => ({ value: v }), () => ({})), fetchOpen('friends'), fetchOpen('community')]);
    open_ = { friends: of, community: oc }; openMore = oc.length === 20; askAhead();
    for (const k of Object.keys(boards)) delete boards[k];
    picks = pk.value && typeof pk.value === 'object' && !Array.isArray(pk.value) ? pk.value : {};
    if (a.status === 'rejected') showToast('Couldn’t load challenges — try again.', 'err');
    list = (a.value || []).filter(c => !c.official && onPage(c));
    off = { me_official: !!b.value?.me_official, can_official: !!b.value?.can_official,
      list: (b.value?.list || []).filter(onPage) };
    await loadCounts([...list, ...off.list, ...open_.friends, ...open_.community]);
    const hb = document.getElementById('socHeadAct'); if (hb) hb.innerHTML = newBtn();
    const live = list.filter(c => c.state !== 'ended').length + off.list.filter(c => c.state !== 'ended' && c.state !== 'hidden').length;
    window.MSSSocial?.count(live ? `${live} going on` : 'Race your friends to a watching goal.');
    if (focus) { const f = off.list.find(c => c.id === focus) || listAll().find(c => c.id === focus);
      if (f) tab = f.state === 'ended' ? 'ended' : f.state === 'hidden' ? 'hidden' : off.list.includes(f) ? 'featured' : isCommunity(f) ? 'community' : 'friends'; }
    draw();
    // opening this page can finish a challenge (get_challenges) → the "You finished!" popup (nav.js, 067)
    if ((a.value || []).some(c => c.my_finished_at) && typeof _navFinishCheck === 'function') _navFinishCheck(500, true);
    if (focus) { requestAnimationFrame(() => document.getElementById('ch-' + focus)?.scrollIntoView({ block: 'start', behavior: 'smooth' })); focus = null; }
  }
  // what counts in each (185): only the ones whose maker changed it; until 185 runs, none
  async function loadCounts(all) {
    const ids = [...new Set(all.filter(c => c.count_mode !== 'list').map(c => c.id))];
    if (!ids.length) return;
    try { const m = await rpc('challenge_counts', { p_ids: ids }) || {}; all.forEach(c => { c.counts = m[c.id] || null; }); } catch { /* 185 not run */ }
  }
  function draw() {
    const box = document.getElementById('chList'), tb = document.getElementById('chTabs'); if (!box) return;
    const featured_ = off.list.filter(c => c.state !== 'ended' && c.state !== 'hidden'), hidden_ = off.list.filter(c => c.state === 'hidden');
    const running = list.filter(c => c.state !== 'ended'), friends_ = running.filter(c => !isCommunity(c)), comm_ = running.filter(isCommunity);
    const ended_ = [...off.list.filter(c => c.state === 'ended'), ...list.filter(c => c.state === 'ended')];
    const n = { featured: featured_.length, friends: friends_.length + open_.friends.length, community: comm_.length + open_.community.length, ended: ended_.length, hidden: hidden_.length };
    const tabs = [['featured', 'Featured'], ['friends', 'Friends'], ...(v3 ? [['community', 'Community']] : []), ['ended', 'Ended'], ...(off.can_official || off.me_official ? [['hidden', 'Hidden']] : [])];
    if (!tabs.some(([k]) => k === tab)) tab = 'featured';
    if (tb) tb.innerHTML = `<div class="fr-tabs ch-tabs${tabs.length > 4 ? ' is-5' : ''}" role="tablist" aria-label="Which challenges">${tabs.map(([k, l]) =>
      `<button type="button" role="tab" class="fr-tab${tab === k ? ' active' : ''}" aria-selected="${tab === k}" onclick="MSSChallenges._tab('${k}')">${l}${n[k] ? `<span class="fr-people-n">${n[k]}${k === 'community' && openMore ? '+' : ''}</span>` : ''}</button>`).join('')}</div>`;
    const head = (t, sub) => `<div class="fr-sec-head ch-sec-head"><h2 class="fr-sec-title">${t}</h2>${sub ? `<span class="fr-sec-sub">${sub}</span>` : ''}</div>`;
    const empty = (t, x, btn) => `<div class="mss-es">${mssArt('watched')}<div class="mss-es-title">${t}</div><div class="mss-es-text">${x}</div>${btn || ''}</div>`;
    const start = (aud, l = 'New challenge') => `<button type="button" class="mss-es-btn primary" style="margin-top:18px" onclick="MSSChallenges.create('${aud}')">${icon('plus', 15)} ${l}</button>`;
    // yours first, then the ones you can join
    const both = (mine, others) => (mine.length ? `<div class="ch-list">${mine.map(card).join('')}</div>` : '')
      + (others.length ? `${mine.length ? '<h3 class="ch-sub-h">Open to you</h3>' : ''}<div class="ch-list">${others.map(card).join('')}</div>` : '');
    if (tab === 'featured') box.innerHTML = head('Official MSF Challenges', 'Open to everyone, each with its own medal')
      + (featured_.length ? offHTML(featured_) : empty('No official challenges right now', 'New ones show up here a week before they start.'));
    else if (tab === 'hidden') box.innerHTML = head('Hidden', 'Only admins see these')
      + (hidden_.length ? offHTML(hidden_) : empty('Nothing waiting', 'Official challenges you make ahead of time stay here until a week before they start, then move to Featured by themselves.',
        `<button type="button" class="mss-es-btn primary" style="margin-top:18px" onclick="MSSChallenges.official()">${icon('crown', 15)} New Official Challenge</button>`));
    else if (tab === 'friends') box.innerHTML = head('Friends', 'Made by you and your friends')
      + (n.friends ? both(friends_, open_.friends) : empty('No challenges with friends yet', 'Set a goal — “10 horror movies in October”, “50 movies this year” — and race your friends to the finish.', start('friends')));
    else if (tab === 'community') box.innerHTML = head('Community', 'Made by members, open to everyone')
      + (n.community ? both(comm_, open_.community) + (openMore ? `<div class="eg-more"><button type="button" class="dp-more" onclick="MSSChallenges._moreOpen(this)">Show more</button></div>` : '')
        : empty('No community challenges yet', 'Start one anyone on MSF can join.', start('everyone')));
    else box.innerHTML = head('Ended', 'Gone a week after they end')
      + (ended_.length ? offHTML(ended_) : empty('Nothing ended lately', 'Challenges stay here for a week after they end.'));
  }
  // Show more: the next 20, usually asked for already (ahead) while you looked at these
  let ahead = null;
  const askAhead = () => { ahead = openMore ? { at: open_.community.length, p: fetchOpen('community', open_.community.length) } : null; };
  async function moreOpen(btn) {
    btn.disabled = true;
    const a = ahead?.at === open_.community.length ? ahead : null;
    const next = await (a ? a.p : fetchOpen('community', open_.community.length)), have = new Set(open_.community.map(c => c.id));
    open_.community.push(...next.filter(c => !have.has(c.id))); openMore = next.length === 20;
    askAhead();
    draw();
  }

  /* ── Official cards; a year's challenges (157) sit together in one gold-edged block, first ── */
  const yearOf = c => off.list.includes(c) ? MSSMedal.year(c.medal)?.year : null;
  function offHTML(l) {
    const ys = [...new Set(l.map(yearOf).filter(Boolean))], rest = l.filter(c => !yearOf(c)), used = new Set();
    // a pair with no teams to pick sits together; on its own, each is a wide card
    const duos = MSSSpotlight.DUOS.map(D => { const p = D.keys.map(k => rest.find(c => off.list.includes(c) && c.medal === k && !c.teams)); if (!p.every(Boolean) || p[0].state !== p[1].state) return ''; p.forEach(c => used.add(c)); return duoBlock(D, p); });
    return `<div class="chf-list">${ys.map(y => yearBlock(y, l.filter(c => yearOf(c) === y))).join('')}${duos.join('')}${rest.filter(c => !used.has(c)).map(c => off.list.includes(c) ? featured(c) : card(c)).join('')}</div>`;
  }
  function yearBlock(y, l) {
    const c0 = l[0], st = c0.state, open = l.filter(c => c.my_status !== 'joined' && !c.my_finished_at), got = l.filter(c => c.my_finished_at).length;
    const when = st === 'hidden' ? `Hidden until ${fmtDay(iso(new Date(day(c0.starts_on).getTime() - 7 * 864e5)))}` : st === 'ended' ? 'Ended' : MSSSpotlight.when(c0, st === 'live');
    return `<section class="yrb is-${st}" aria-labelledby="yrb${y}">
      <header class="yrb-head"><span class="yr-num" aria-hidden="true">${y}</span>
        <div class="yrb-tx"><h3 id="yrb${y}">The ${y} challenges</h3>
          <p>Finish a title and rate it in ${y}, and it counts. Reach a goal and its medal is yours. They can only be earned in ${y}.</p>
          <div class="yrb-chips"><span>${icon('calendar', 13)} ${fmtDay(c0.starts_on)} – ${fmtDay(c0.ends_on)}</span><span class="is-when">${when}</span>${got ? `<span>${icon('trophy', 13)} ${got} of ${l.length} earned</span>` : ''}</div></div>
        ${open.length && (st === 'live' || st === 'soon') ? `<button type="button" class="yr-btn" onclick="MSSChallenges._joinYear(${y}, this)">${icon('check', 15)} Join ${open.length === l.length ? MSSSpotlight.allN(l.length) : open.length === 1 ? 'the last one' : `the other ${['', '', 'two', 'three'][open.length] || open.length}`}</button>` : ''}</header>
      <div class="yrb-grid">${l.map(yearCard).join('')}</div></section>`;
  }
  function yearCard(c) {
    const id = attrJSON(c.id), Y = MSSMedal.year(c.medal), done = !!c.my_finished_at, joined = c.my_status === 'joined', n = c.my_progress || 0, pct = Math.min(100, Math.round(n / c.goal * 100));
    const open = c.state === 'live' || c.state === 'soon';
    return `<article class="yrb-c${done ? ' is-done' : ''}" id="ch-${c.id}" style="--yr:${Y.accent};--yr-glow:${Y.hi}">
      ${c.can_manage ? `<button type="button" class="fm-icon-btn ch-more" aria-label="Admin actions for ${esc(c.title)}" aria-haspopup="menu" onclick="MSSChallenges._more(this, ${id})">${icon('moreV', 15)}</button>` : ''}
      <span class="yrb-medal">${MSSMedal.official(c.medal, { size: 128, label: `${MSSMedal.officialName(c.medal)} medal${done ? ', earned' : ''}` })}</span>
      <h4 translate="no"><button type="button" class="ch-title-btn" onclick="MSSChallenges.details(${id})">${esc(c.title)}</button></h4>
      ${done ? `<div class="yrb-state is-done">${icon('check', 14)} The medal is yours</div>`
        : joined ? `<div class="yrb-prog"><div class="yrb-n"><b>${n}</b> / ${c.goal}<span>${pct}%</span></div><div class="yrb-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${c.goal}" aria-valuenow="${n}" aria-label="Your progress in ${esc(c.title)}"><i style="width:${pct}%"></i></div></div>`
        : open ? `<button type="button" class="yr-btn is-plain" onclick="MSSChallenges._joinOfficial(${id})">Join<span class="sr-only"> ${esc(c.title)}</span></button>`
        : `<div class="yrb-state">${c.state === 'ended' ? 'You weren’t in this one' : `${c.goal} to finish and rate`}</div>`}
      <div class="yrb-foot"><button type="button" class="yrb-link" onclick="MSSChallenges.details(${id})">Details</button><span>${icon('users', 12)} ${c.joined} joined${c.finished ? ` · ${c.finished} finished` : ''}</span></div>
    </article>`;
  }
  const joinYear = (y, btn) => { const l = off.list.filter(c => yearOf(c) === y); return joinAll(l.filter(c => c.my_status !== 'joined' && !c.my_finished_at).map(c => c.id), btn, l.length); };
  async function joinAll(ids, btn, total = ids.length) {
    btn.disabled = true;
    try { await MSSSpotlight.joinMany(ids, total); } catch (err) { btn.disabled = false; showToast(errText(err, 'Couldn’t join — try again.'), 'err'); }
  }

  /* ── An official challenge: medal, story, tags, posters, join / your progress ── */
  // on a dark stage in its medal's own world, as rich as the year's challenges. duo: one of a pair, side by side (its story is in Details)
  function featured(c, duo) {
    const id = attrJSON(c.id), joined = c.my_status === 'joined', done = !!c.my_finished_at, n = Math.min(c.my_progress || 0, c.goal), pct = Math.min(100, Math.round(n / c.goal * 100));
    const state = c.state === 'hidden' ? [`Hidden until ${fmtDay(iso(new Date(day(c.starts_on).getTime() - 7 * 864e5)))}`, 'hidden']
      : c.state === 'soon' ? [MSSSpotlight.when(c, true), 'soon'] : c.state === 'ended' ? ['Ended', 'ended'] : [MSSSpotlight.when(c, true), 'live'];
    const open = c.state === 'soon' || c.state === 'live';
    const eyebrow = duo ? 'Official challenge' : MSSSpotlight.entry(c.spotlight)?.eyebrow || 'Official challenge';
    const bar = `<div class="cx-prog"><div class="cx-n"><b>${n}</b> / ${c.goal}<span>${c.state === 'soon' ? 'You’re in' : c.state === 'ended' ? 'It’s over' : `${c.goal - n} to go`}</span></div><div class="cx-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${c.goal}" aria-valuenow="${n}" aria-label="Your progress in ${esc(c.title)}"><i style="width:${pct}%"></i></div></div>`;
    const foot = done ? `<div class="cx-done">${icon('check', 16)} You finished. The medal is yours</div>` : joined ? bar
      : open ? `<button type="button" class="cx-btn" onclick="MSSChallenges._joinOfficial(${id})">${icon('check', 16)} Join<span class="sr-only"> ${esc(c.title)}</span></button>` : '';
    const myT = c.teams?.find(t => t.key === c.my_team);
    return `<article class="cx ${MSSMedal.stageCls(c.medal)} is-${state[1]}${duo ? ' is-duo' : ''}${done ? ' is-done' : ''}" id="ch-${c.id}" style="${esc(MSSMedal.stage(c.medal))}">
      <div class="cx-top"><span class="cx-medal">${MSSMedal.official(c.medal, { size: 190, team: myT, label: `${MSSMedal.officialName(c.medal)} medal${myT ? ' — ' + myT.name : ''}` })}</span></div>
      <div class="cx-body">
        <div class="cx-eyebrow">${icon('crown', 13)} ${esc(eyebrow)}</div>
        <h3 class="cx-title" translate="no"><button type="button" class="ch-title-btn" onclick="MSSChallenges.details(${id})">${esc(c.title)}</button></h3>
        ${c.description && !duo ? `<p class="cx-desc">${esc(c.description)}</p>` : ''}
        <div class="cx-chips"><span class="is-state">${state[0]}</span>${duo ? '' : `<span>${icon('calendar', 13)} ${fmtDay(c.starts_on)} – ${fmtDay(c.ends_on)}</span>`}<span>${MSSSpotlight.what(c)}</span></div>
        ${MSSSpotlight.posters(c, 10, open && !joined && !done)}
        ${c.teams ? teamsBar(c, myT) : ''}
        <div class="cx-act">${foot}</div>
        <div class="cx-foot"><button type="button" class="cx-link" onclick="MSSChallenges.details(${id})">Details</button>${joined && !done && c.state !== 'ended' ? `<button type="button" class="cx-link" onclick="MSSChallenges.respond(${id}, 'leave')">Leave</button>` : ''}<span>${icon('users', 13)} ${c.joined} joined${c.finished ? ` · ${c.finished} finished` : ''}</span></div>
      </div>
      ${c.can_manage ? `<button type="button" class="fm-icon-btn ch-more" aria-label="Admin actions for ${esc(c.title)}" aria-haspopup="menu" onclick="MSSChallenges._more(this, ${id})">${icon('moreV', 15)}</button>` : ''}
    </article>`;
  }
  // Two that belong together: one block with its own name, each in its own world
  function duoBlock(D, l) {
    const c0 = l[0], open = l.filter(c => c.my_status !== 'joined' && !c.my_finished_at), same = l.every(c => c.starts_on === c0.starts_on && c.ends_on === c0.ends_on);
    return `<section class="cxd is-${c0.state}" aria-label="${D.name} challenges">
      <header class="cxd-head"><span class="cxd-name" translate="no">${D.name}</span>
        <div class="cxd-tx"><h3>${D.h}</h3><p>${D.p}</p>${same ? `<div class="yrb-chips"><span>${icon('calendar', 13)} ${fmtDay(c0.starts_on)} – ${fmtDay(c0.ends_on)}</span></div>` : ''}</div>
        ${open.length === 2 && (c0.state === 'live' || c0.state === 'soon') ? `<button type="button" class="yr-btn" onclick="MSSChallenges._joinAll(${attrJSON(l.map(c => c.id))}, this)">${icon('check', 15)} Join both</button>` : ''}</header>
      <div class="cxd-grid">${l.map(c => featured(c, true)).join('')}</div></section>`;
  }
  /* ── Details popup: everything about one challenge, in plain words ── */
  let infoId = null;
  async function details(id) {
    const c = offAll().find(x => x.id === id) || listAll().find(x => x.id === id); if (!c) return;
    infoId = id;
    const isOff = !!offAll().find(x => x.id === id), lst = isOff && c.count_mode === 'list', pick = !isOff && (!!picks[id] || c.count_mode === 'pick');
    const t = c.titles || [], today = iso(new Date());
    const joined = c.my_status === 'joined', invited = c.my_status === 'invited', open = !isOff && !c.my_status;
    const me = !isOff ? (c.members || []).find(m => m.me) : null;
    const finished = !!(c.my_finished_at || me?.finished_at);
    const started = today >= c.starts_on, ended = today > c.ends_on;
    const left = daysBetween(today, c.ends_on), until = daysBetween(today, c.starts_on);
    const when = ended ? 'Ended' : !started ? `Starts in ${until} ${until === 1 ? 'day' : 'days'}` : left <= 0 ? 'Last day!' : `${left} ${left === 1 ? 'day' : 'days'} left`;
    const medalName = isOff ? MSSMedal.officialName(c.medal) : '', rated = c.count_mode === 'rated';
    const kind = (c.cat ? CATS.find(x => x[0] === c.cat)[1].toLowerCase() : 'titles');
    const anyN = t.filter(x => x.anytime && !x.in_library).length, libN = t.filter(x => x.in_library).length;   // libN: "in your library counts" (183)
    const steps = [
      joined || finished ? `<b>You’re in${c.teams && c.my_team ? ` — on ${esc(c.teams.find(t => t.key === c.my_team)?.name || '')}` : ''}.</b> Everything below already counts for you.`
        : c.teams ? `<b>Join and pick a side</b> — ${esc(c.teams[0].name)} or ${esc(c.teams[1].name)}. You can switch until you finish.`
        : `<b>Join the challenge</b>${isOff || isCommunity(c) ? ' — anyone can.' : invited ? ' — you’ve been invited.' : open ? ` — it’s open to ${esc(nameOf(c.creator))}’s ${c.audience === 'friends' ? 'friends' : 'friends and followers'}.` : '.'}`,
      pick ? `<b>Watch ${c.goal} ${kind} of your choice</b> — whatever fits the idea of the challenge.`
      : lst && libN && c.goal === t.length ? `<b>Watch all ${t.length - libN} ${t.length - libN === 1 ? 'title' : 'titles'} marked ${icon('refresh', 12)}</b> and mark each one Watched, <b>and have the ${libN === 1 ? 'one' : libN} marked ${icon('bookmark', 12)} in your library</b> — on your Watchlist, Watching or Watched, any of them.`
      : lst ? (c.goal === 1 && t.length > 1 ? `<b>Watch any one of the ${t.length} titles below</b> and mark it Watched. One is all it takes; watching more won’t earn a second medal.`
        : `<b>Watch ${c.goal === t.length ? `all ${t.length}` : `${c.goal} of the ${t.length}`} ${t.length === 1 ? 'title' : 'titles'} below</b> and mark each one Watched.`)
        : rated ? `<b>Finish and rate ${c.goal} ${kind}</b> — any you like.`
        : `<b>Watch ${c.goal} ${c.genre ? esc(c.genre) + ' ' : ''}${kind}</b> — any you like${c.cat || c.genre ? ' that fit' : ''}. Mark them Watched as you go.`,
      pick ? `When you mark one Watched between <b>${fmtDay(c.starts_on)}</b> and <b>${fmtDay(c.ends_on)}</b>, we ask <b>“Does this count?”</b> — tick this challenge. Changed your mind? Take it off on the card.`
      : lst && libN && anyN + libN === t.length ? `Titles marked ${icon('refresh', 12)} <b>count even if you watched them before</b>, and ${icon('bookmark', 12)} <b>counts as soon as it’s in your library</b>, watched or not. Have them all between <b>${fmtDay(c.starts_on)}</b> and <b>${fmtDay(c.ends_on)}</b> and it finishes by itself.`
      : lst && anyN ? `Titles marked ${icon('refresh', 12)} <b>count even if you watched them before</b>. The others have to be marked Watched between <b>${fmtDay(c.starts_on)}</b> and <b>${fmtDay(c.ends_on)}</b>.`
        : rated ? `A title counts the first time you finish it and rate it, if that’s between <b>${fmtDay(c.starts_on)}</b> and <b>${fmtDay(c.ends_on)}</b>. Ones you’d already rated don’t, and neither do ratings you import.${c.cat === 'movies' ? '' : ' A show counts once it’s Watched or To Be Continued.'}`
        : `Only titles marked Watched between <b>${fmtDay(c.starts_on)}</b> and <b>${fmtDay(c.ends_on)}</b> count — progress updates by itself.`,
      isOff ? `<b>Finish it and the ${esc(medalName)} medal is yours</b> — ${c.teams ? 'in your team’s colours.' : 'everyone who finishes gets the same one.'}`
        : `<b>${isCommunity(c) ? 'Race everyone' : 'Race your friends'}:</b> first to finish gets gold, second silver, everyone after bronze.`,
    ];
    const status = x => x.done ? `<span class="chi-st done">${icon('check', 12)} You’ve got it</span>`
      : x.in_library ? `<span class="chi-st any">${icon('bookmark', 12)} In your library counts</span>`
      : x.anytime ? `<span class="chi-st any">${icon('refresh', 12)} Already watched counts</span>` : `<span class="chi-st during">${icon('clock', 12)} Watch during</span>`;
    const titles = lst ? `<div class="sf-section-label">The titles <span class="sf-section-hint">${t.filter(x => x.done).length} of ${t.length} done</span></div>
      <ul class="chi-grid">${t.map(x => `<li><button type="button" class="chi-tile${x.done ? ' is-done' : ''}" onclick="goToTitle(${attrJSON(x.tmdb_type)}, ${Number(x.tmdb_id)})">
          <span class="chi-tile-poster">${x.poster_path ? `<img src="https://image.tmdb.org/t/p/w185${esc(x.poster_path)}" alt="" loading="lazy">` : icon(x.tmdb_type === 'movie' ? 'film' : 'tv', 18)}${x.done ? `<i aria-hidden="true">${icon('check', 12)}</i>` : ''}</span>
          <b translate="no">${esc(x.title)}</b><small>${[x.year, x.tmdb_type === 'movie' ? 'Movie' : 'TV Show'].filter(Boolean).join(' · ')}</small>
          ${status(x)}</button></li>`).join('')}</ul>` : '';
    const prog = Math.min(c.my_progress || 0, c.goal), pct = Math.min(100, Math.round(prog / c.goal * 100));
    const mine = joined || finished ? `<div class="chi-prog"><div class="ch-mine-n"><b>${prog}</b><span>/ ${c.goal}</span></div>
        <div class="ch-mine-main"><div class="ch-bar big" role="progressbar" aria-valuemin="0" aria-valuemax="${c.goal}" aria-valuenow="${prog}" aria-label="Your progress"><i style="width:${pct}%"></i></div>
        <div class="ch-mine-text">${finished ? 'You finished — the medal is yours.' : !started ? 'You’re in — it starts soon.' : `${c.goal - prog} to go · ${pct}%`}</div></div></div>` : '';
    const medals = isOff && c.teams ? `<div class="chi-medals">${c.teams.map(t => `<span>${MSSMedal.official(c.medal, { size: 84, team: t, locked: finished && c.my_team !== t.key, label: `${t.name} medal` })}
          <b translate="no" style="color:${esc(t.color)}">${esc(t.name)}</b><small>${t.side ? esc(t.side) : `${t.joined || 0} joined`}</small></span>`).join('')}</div>`
      : isOff ? `<div class="chi-medals one">${MSSMedal.official(c.medal, { size: 84, locked: !finished, label: `${medalName} medal${finished ? '' : ' (not earned yet)'}` })}
        <span><b>${esc(medalName)}</b>${finished ? 'You’ve earned it' : 'Yours when you finish'}</span></div>`
      : `<div class="chi-medals">${[[1, 'Gold', '1st to finish'], [2, 'Silver', '2nd'], [3, 'Bronze', 'Everyone after']].map(([pl, n, d]) =>
          `<span>${MSSMedal.challenge(pl, c.cat, { size: 58, locked: finished ? me?.finish_rank !== pl && !(pl === 3 && me?.finish_rank >= 3) : false, label: `${n} medal` })}<b>${n}</b><small>${d}</small></span>`).join('')}</div>`;
    const people = isOff ? `${c.joined || 0} joined${c.finished ? ` · ${c.finished} finished` : ''}`
      : (fin => `${joinedN(c)} racing${fin ? ` · ${fin} finished` : ''}`)(c.finished_count ?? (c.members || []).filter(m => m.finished_at).length);
    const h = await _socDialog('chInfo', isOff ? 'Official challenge' : 'Challenge', closeInfo, 'L');
    document.getElementById('chInfoBody').innerHTML = `
      <div class="chi-hero${isOff ? ' ' + MSSMedal.stageCls(c.medal) : ''}"${isOff ? ` style="${esc(MSSMedal.stage(c.medal))}"` : ''}>
        <div class="chi-medal">${isOff ? MSSMedal.official(c.medal, { size: 132 }) : `<span class="ch-ic chi-ic" aria-hidden="true">${icon('trophy', 26)}</span>`}</div>
        <div class="chi-hero-main">
          <div class="chi-chips"><span class="chi-when${ended ? ' ended' : !started ? ' soon' : ''}">${when}</span><span>${icon('clock', 12)} ${fmtDay(c.starts_on)} – ${fmtDay(c.ends_on)}</span><span>${icon('users', 12)} ${people}</span></div>
          <h3 class="chi-title" translate="no">${esc(c.title)}</h3>
          ${c.description ? `<p class="chi-desc">${esc(c.description)}</p>` : ''}
        </div>
      </div>
      ${mine}
      <div class="sf-section-label">How it works</div>
      <ol class="chi-steps">${steps.map(x => `<li>${x}</li>`).join('')}</ol>
      ${titles}
      <div id="chiBoard">${isOff || open ? '' : boardHTML(c, (c.members || []).filter(m => m.status === 'joined' || m.finished_at).map((m, i) => ({ ...m, rank: m.rank || i + 1 })))}</div>
      <div class="sf-section-label">${isOff ? 'The medal' : 'The medals'}</div>
      ${medals}`;
    if (isOff || open) loadBoard(id).then(rows => { const b = document.getElementById('chiBoard'); if (b && infoId === id) b.innerHTML = boardHTML(c, rows); });
    const canJoin = !joined && !finished && !ended && (isOff ? started || c.state === 'soon' : invited || (open && !full(c)));
    document.getElementById('chInfoFoot').innerHTML = `<button type="button" class="sf-clear-btn" onclick="MSSChallenges._closeInfo()">Close</button>
      ${canJoin ? `<button type="button" class="sf-apply-btn" onclick="MSSChallenges._infoJoin()">${icon('check', 14)} Join</button>` : ''}`;
    if (!h.isPage) document.querySelector(canJoin ? '#chInfoFoot .sf-apply-btn' : '#chInfoFoot .sf-clear-btn')?.focus();
  }
  function closeInfo() { infoId = null; _socDialogClose('chInfo'); }
  async function infoJoin() {
    const id = infoId; if (!id) return;
    const isOff = !!offAll().find(x => x.id === id);
    const oc = isOff ? offAll().find(x => x.id === id) : null;
    let team = null;
    if (oc?.teams) { closeInfo(); team = await MSSSpotlight.pickTeam(oc); if (!team) return; }
    const ok = isOff ? await act('join_official_challenge', { p_ch: id, p_team: team }) : await act('respond_challenge', { p_ch: id, p_action: 'join' });
    if (!ok) return;
    showToast('You’re in — go watch something!');
    if (infoId === id || team) details(id);
  }

  // Two teams (064): how many on each side, yours marked; "Switch side" until you finish
  function teamsBar(c, myT) {
    const [a, b] = c.teams, n = (a.joined || 0) + (b.joined || 0), pa = n ? Math.round((a.joined || 0) / n * 100) : 50;
    return `<div class="chf-teams">
      <div class="chf-teams-names"><span style="--team:${esc(a.color)}"><i></i><b translate="no">${esc(a.name)}</b> ${a.joined || 0}</span>
        <span style="--team:${esc(b.color)}">${b.joined || 0} <b translate="no">${esc(b.name)}</b><i></i></span></div>
      <div class="chf-teams-bar" role="img" aria-label="${esc(a.name)} ${a.joined || 0}, ${esc(b.name)} ${b.joined || 0}"><i style="width:${pa}%;background:${esc(a.color)}"></i><i style="width:${100 - pa}%;background:${esc(b.color)}"></i></div>
      ${myT ? `<div class="chf-myteam">You’re on <b translate="no" style="color:${esc(myT.color)}">${esc(myT.name)}</b>${!c.my_finished_at && c.state !== 'ended' ? ` · <button type="button" class="poll-link" onclick="MSSChallenges._joinOfficial(${attrJSON(c.id)})">Switch side</button>` : ''}</div>` : ''}
    </div>`;
  }
  async function joinOfficial(id) {
    const c = offAll().find(x => x.id === id); if (!c) return;
    let team = null;
    if (c.teams) { team = await MSSSpotlight.pickTeam(c); if (!team) return; }
    if (await act('join_official_challenge', { p_ch: id, p_team: team })) {
      const t = c.teams?.find(x => x.key === team);
      showToast(t ? `You’re on ${t.name} — go watch something!` : 'You’re in — go watch something!');
    }
  }

  function card(c) {
    const id = attrJSON(c.id), invited = c.my_status === 'invited', open = !c.my_status;   // open: you can join it, and haven't
    const joined = c.members.filter(m => m.status === 'joined'), pending = c.members.filter(m => m.status === 'invited');
    const me = c.members.find(m => m.me);
    const pct = Math.min(100, Math.round((c.my_progress || 0) / c.goal * 100));
    const today = iso(new Date());
    const left = daysBetween(today, c.ends_on), until = daysBetween(today, c.starts_on);
    const state = c.state === 'upcoming' ? [`Starts in ${until} ${until === 1 ? 'day' : 'days'}`, 'upcoming']
      : c.state === 'ended' ? ['Ended', 'ended'] : [left === 0 ? 'Last day!' : `${left} ${left === 1 ? 'day' : 'days'} left`, 'live'];
    const shown = showAll[c.id] ? joined : joined.slice(0, 10);
    const row = (m, i) => {
      const p = Math.min(100, Math.round((m.progress || 0) / c.goal * 100));
      return `<li class="ch-row${m.me ? ' me' : ''}${m.finished_at ? ' done' : ''}">
        <span class="ch-rank">${m.finished_at ? `<span class="poll-win" title="Finished #${m.finish_rank}">${icon('trophy', 11)}</span>` : m.rank || i + 1}</span>
        ${av(m, 28)}
        <span class="ch-row-main"><span class="ch-row-name"><b translate="no">${m.me ? mssT('You') : esc(nameOf(m))}</b>${m.finished_at ? `<small>Finished #${m.finish_rank}</small>` : ''}</span>
          <span class="ch-bar" aria-hidden="true"><i style="width:${p}%"></i></span></span>
        <span class="ch-row-n"><b>${m.progress || 0}</b>/${c.goal}</span>
      </li>`;
    };
    return `<article class="ch-card is-${state[1]}" id="ch-${c.id}">
      <header class="ch-head">
        <span class="ch-ic" aria-hidden="true">${icon('trophy', 20)}</span>
        <div class="ch-head-info">
          <div class="ch-title" translate="no"><button type="button" class="ch-title-btn" onclick="MSSChallenges.details(${id})">${esc(c.title)}</button></div>
          <div class="ch-meta">Watch <b>${c.goal}</b> ${what(c)}${picks[c.id] || (open && c.count_mode === 'pick') ? ' · <span class="ch-pick-tag">you choose what counts</span>' : ''} · ${fmtDay(c.starts_on)} – ${fmtDay(c.ends_on)}</div>
          ${c.creator && !c.is_creator ? `<div class="ch-by">By ${mssProfileLinkHTML(c.creator, `${av(c.creator, 18)}${esc(nameOf(c.creator))}`)}</div>` : ''}
        </div>
        <span class="ch-state ${state[1]}">${state[0]}</span>
        ${c.is_creator || v3 || (!invited && c.state !== 'ended') ? `<button type="button" class="fm-icon-btn ch-more" aria-label="More for ${esc(c.title)}" aria-haspopup="menu" onclick="MSSChallenges._more(this, ${id})">${icon('moreV', 15)}</button>` : ''}
      </header>
      ${open ? `<div class="ch-invite">
          <span>${icon('trophy', 14)} ${full(c) ? 'This one is full.' : `Your titles from ${fmtDay(c.starts_on)} count as soon as you join.`}</span>
          ${full(c) ? '' : `<div class="ch-invite-acts"><button type="button" class="btn-add-entry" onclick="MSSChallenges.respond(${id}, 'join')">${icon('check', 14)} Join</button></div>`}
        </div>` : invited ? `<div class="ch-invite">
          <span>${icon('trophy', 14)} You’re invited — your titles from ${fmtDay(c.starts_on)} count as soon as you join.</span>
          <div class="ch-invite-acts"><button type="button" class="btn-add-entry" onclick="MSSChallenges.respond(${id}, 'join')">${icon('check', 14)} Join</button>
            <button type="button" class="rec-btn" onclick="MSSChallenges.respond(${id}, 'decline')">Decline</button></div>
        </div>` : `<div class="ch-mine">
          ${me?.finished_at ? `<span class="ch-medal" title="Your medal">${MSSMedal.challenge(me.finish_rank, c.cat, { size: 46, label: `Your medal — ${me.finish_rank === 1 ? 'gold' : me.finish_rank === 2 ? 'silver' : 'bronze'}` })}</span>` : ''}
          <div class="ch-mine-n"><b>${c.my_progress || 0}</b><span>/ ${c.goal}</span></div>
          <div class="ch-mine-main">
            <div class="ch-bar big" role="progressbar" aria-valuemin="0" aria-valuemax="${c.goal}" aria-valuenow="${c.my_progress || 0}" aria-label="Your progress"><i style="width:${pct}%"></i></div>
            <div class="ch-mine-text">${me?.finished_at ? `You finished — <b>#${me.finish_rank}</b> to get there` : c.state === 'upcoming' ? 'Starts soon — anything you watch from the start date counts.' : c.state === 'ended' ? `It’s over — you got ${c.my_progress || 0} of ${c.goal}.` : `${c.goal - (c.my_progress || 0)} to go · ${pct}%`}</div>
          </div>
        </div>`}
      ${picks[c.id] && !invited ? picksHTML(c, me) : ''}
      ${open ? `<div class="ch-pending ch-in-it">${joined.map(m => `<span title="${esc(nameOf(m))}">${av(m, 24)}</span>`).join('')}<span><b>${joinedN(c)}</b> joined${c.finished_count ? ` · <b>${c.finished_count}</b> finished` : ''}</span></div>`
        : `<div class="ch-board-head">${icon('users', 13)} Leaderboard · <b>${joinedN(c)}</b> ${joinedN(c) === 1 ? 'person' : 'people'}${pending.length ? ` · ${pending.length} invited` : ''}${isCommunity(c) && joinedN(c) > 20 ? ' · top 20 and you' : ''}</div>
      <ol class="ch-board">${shown.map(row).join('')}</ol>`}
      ${joined.length > shown.length ? `<button type="button" class="poll-link" onclick="MSSChallenges._all(${id})">Show all ${joined.length}</button>` : ''}
      ${pending.length ? `<div class="ch-pending">${pending.slice(0, 12).map(m => `<span title="${esc(nameOf(m))} — invited">${av(m, 22)}</span>`).join('')}<span>Invited</span></div>` : ''}
      <div class="ch-acts"><button type="button" class="fm-btn" onclick="MSSChallenges.details(${id})">${icon('info', 14)} Details</button>
      ${!invited && !open && c.state !== 'ended' && !full(c) ? `<button type="button" class="fm-btn" onclick="MSSChallenges.invite(${id})">${icon('plus', 14)} Invite people</button>` : ''}</div>
    </article>`;
  }

  // "Let me choose": the titles you've counted, removable until you finish
  function picksHTML(c, me) {
    const mine = picks[c.id] || [], locked = !!me?.finished_at || c.state === 'ended';
    return `<div class="ch-picks"><div class="ch-picks-head">${icon('check', 13)} Your picks <span>${mine.length ? `${mine.filter(x => x.counts).length} counting` : 'none yet'}</span></div>
      ${mine.length ? `<div class="msf-rail ch-pick-list">${mine.map(x => `<div class="ch-pick">
          ${MSSCard.poster({ decor: true, title: x.title, poster: x.poster_url, dropped: !x.counts, meta: x.counts ? 'Counts' : 'Doesn’t count' })}
          <span class="sr-only" translate="no">${esc(x.title)}${x.counts ? '' : ' — no longer counts, it isn’t marked Watched in the dates'}</span>
          ${locked ? '' : `<button type="button" class="ch-pick-x" onclick="MSSChallenges._unpick(${attrJSON(c.id)}, ${attrJSON(x.entry_id)})" aria-label="Take ${esc(x.title)} off this challenge">${icon('x', 12)}</button>`}</div>`).join('')}</div>`
        : `<p class="ch-picks-empty">Mark a title Watched and we’ll ask if it counts for this challenge.</p>`}</div>`;
  }
  async function unpick(chId, entryId) {
    try { await rpc('set_challenge_pick', { p_ch: chId, p_entry: entryId, p_on: false }); await load(); showToast('Taken off the challenge'); }
    catch (err) { showToast(errText(err, 'Couldn’t change that — try again.'), 'err'); }
  }

  // ⋯ — official (admins / the official account only): Edit · Preview spotlight · Delete;
  // a member's challenge: Invite people · Leave (or Delete, yours) · Report (someone else's)
  async function more(btn, id) {
    const c = off.list.find(x => x.id === id) || listAll().find(x => x.id === id); if (!c) return;
    await mssLoadScript('js/panel.js');
    const isOff = off.list.includes(c);
    const items = isOff ? (c.can_manage ? [
        { label: 'Edit', icon: 'edit', onSelect: () => official(id) },
        { label: MSSMedal.year(c.medal) ? 'Preview the panel' : 'Preview spotlight', icon: 'eye', onSelect: () => MSSSpotlight.preview(c, off.list) },
        { divider: true },
        { label: 'Delete…', icon: 'trash', danger: true, onSelect: () => remove(id) }] : [])
      : [
        ...(c.state !== 'ended' && !full(c) && c.my_status === 'joined' ? [{ label: 'Invite people', icon: 'plus', onSelect: () => invite(id) }] : []),
        ...(c.is_creator ? [{ label: 'Delete…', icon: 'trash', danger: true, onSelect: () => remove(id) }]
          : c.my_status === 'joined' && c.state !== 'ended' ? [{ label: 'Leave', icon: 'logout', danger: true, onSelect: () => respond(id, 'leave') }] : []),
        ...(v3 && !c.is_creator ? [{ label: 'Report…', icon: 'flag', danger: true, onSelect: () => mssReport('challenge', id) }] : [])];
    if (items.length) MSSPopover.open(btn, { title: c.title, label: isOff ? 'Admin actions' : 'Challenge actions', items });
  }
  // The Details panel's leaderboard: friends' challenges have it already; official ones load theirs (129)
  const boards = {};
  async function loadBoard(id) {
    if (boards[id]) return boards[id];
    try { boards[id] = await rpc('official_challenge_board', { p_ch: id }) || []; } catch { boards[id] = null; }
    return boards[id];
  }
  function boardHTML(c, rows) {
    if (!rows?.length) return '';
    return `<div class="sf-section-label">Leaderboard</div>
      <ol class="chi-board">${rows.map((m, i) => { const p = Math.min(100, Math.round((m.progress || 0) / c.goal * 100));
        return `<li class="${m.me ? 'me' : ''}"><span class="chi-board-rank">${m.finished_at ? icon('trophy', 13) : m.rank || i + 1}</span>${av(m, 30)}
          <span class="chi-board-main"><b translate="no">${m.me ? 'You' : esc(nameOf(m))}</b><span class="ch-bar" aria-hidden="true"><i style="width:${p}%"></i></span></span>
          <span class="chi-board-n"><b>${m.progress || 0}</b>/${c.goal}</span></li>`; }).join('')}</ol>`;
  }

  /* ── Actions ── */
  async function act(fn, args, fb) {
    try { await rpc(fn, args); await load(); return true; } catch (err) { showToast(errText(err, fb || 'Something went wrong — try again.'), 'err'); return false; }
  }
  async function respond(id, a) {
    if (a === 'leave') {
      const ok = await showConfirm({ title: 'Leave this challenge?', message: 'You’re taken off the leaderboard.', confirmText: 'Leave', iconName: 'x', danger: false });
      if (!ok) return;
    }
    if (await act('respond_challenge', { p_ch: id, p_action: a }) && a === 'join') showToast('You’re in — go watch something!');
  }
  async function remove(id) {
    const ok = await showConfirm({ title: 'Delete this challenge?', message: 'It disappears for everyone, with the leaderboard.', confirmText: 'Delete', iconName: 'trash' });
    if (ok) act('delete_challenge', { p_ch: id });
  }

  /* ── New challenge / invite popups (same shell as New Poll) ── */
  let form = null;
  async function popup(title, body, foot) {
    const h = await _socDialog('chForm', title, closeForm, 'L', undefined, false);
    document.getElementById('chFormBody').innerHTML = body;
    document.getElementById('chFormFoot').innerHTML = foot;
    if (!h.isPage) document.getElementById('chT')?.focus();
  }
  function closeForm() { form = null; _socDialogClose('chForm'); }
  // Who you can add: your friends, then your followers (083) — A to Z, loaded once per popup
  let people = [];
  async function loadPeople() {
    const fr = (typeof _frAccepted !== 'undefined' ? _frAccepted : []).map(x => ({ ...x.friendProfile, id: x.friendId, friend: true })), ids = new Set(fr.map(x => x.id));
    const fo = [];
    try {
      for (let at = 0; at < 1200; at += 60) {                       // the list comes 60 at a time
        const l = await getFollowList(user.id, 'followers', at);
        fo.push(...l.filter(p => !ids.has(p.id)));
        if (l.length < 60) break;
      }
    } catch (err) { console.warn('Followers:', err); }
    const az = l => l.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
    people = [...az(fr), ...az(fo)];
  }
  // "Choose people": a dropdown you can type a name or username in; each one picked goes under it, ✕ takes them off
  const pickerHTML = `<div id="chWho" class="ch-who"></div><div class="ch-added" id="chAdded" role="group" aria-label="People you’ve added"></div>`;
  const spots = () => (form.mode === 'invite' ? form.spots : 99) - form.picked.size;
  function drawPicker(refocus) {
    const el = document.getElementById('chWho'); if (!el) return;
    const left = people.filter(p => !form.have.has(p.id) && !form.picked.has(p.id));
    const item = p => ({ value: p.id, label: p.display_name && p.username && p.display_name !== p.username ? `${p.display_name} · @${p.username}` : nameOf(p), keys: [p.username || ''] });
    if (!left.length || spots() < 1) el.innerHTML = `<p class="ch-who-none">${spots() < 1 ? 'That’s everyone who fits.' : form.picked.size ? 'You’ve added everyone.' : people.length ? 'All your friends and followers are already in.' : 'No friends or followers to add yet. You can invite people later.'}</p>`;
    else MSSPicker.mount(el, { id: 'chWhoPick', label: 'Add a friend or follower', value: '', placeholder: 'Add a friend or follower…', search: 'Type a name or username…',
      groups: [{ label: 'Friends', items: left.filter(p => p.friend).map(item) }, { label: 'Followers', items: left.filter(p => !p.friend).map(item) }].filter(g => g.items.length),
      onChange: v => { form.picked.add(v); drawPicker(true); } });
    // the list opens at the bottom of the popup: bring all of it into view
    el.onclick = () => requestAnimationFrame(() => el.classList.contains('open') && el.querySelector('.mss-pick-menu').scrollIntoView({ block: 'nearest' }));
    document.getElementById('chAdded').innerHTML = people.filter(p => form.picked.has(p.id)).map(p => `<button type="button" class="soc-chip" onclick="MSSChallenges._drop(${attrJSON(p.id)})" aria-label="Take ${esc(nameOf(p))} off" title="Take off">${av(p, 22)}<span translate="no">${esc(nameOf(p))}</span>${icon('x', 12)}</button>`).join('');
    if (form.mode === 'invite') { const b = document.getElementById('chSave'); if (b) { b.disabled = !form.picked.size; b.textContent = form.picked.size ? `Invite ${form.picked.size}` : 'Invite'; } }
    if (refocus) document.getElementById('chWhoPick')?.focus({ preventScroll: true });
  }
  // Who can join (156). Before it runs: the same choices as invites, without Community
  const AUD = { friends: ['Friends', 'smile', 'All your friends can join', 'They’re told once, and it shows in their Friends tab. Up to 100 people.'],
    followers: ['Friends & followers', 'users', 'Your friends and everyone who follows you can join', 'They’re told once, and it shows in their Friends tab. Up to 100 people.'],
    everyone: ['Community', 'globe', 'Anyone on MSF can join', 'It shows in the Community tab with your name on it, and nobody gets a notification. Up to 500 people.'],
    custom: ['Choose people', 'check', 'Only the people you add', 'Each one gets an invite. Anyone who joins can invite their own friends. Up to 100 people.'] };
  const audTip = a => `<span class="soc-tip-ic">${icon(AUD[a][1], 15)}</span><div><b>${AUD[a][2]}</b><span>${AUD[a][3]}${a === 'everyone' && window._navUserProfile?.is_private ? ' Your account is private, so only your followers will see it.' : ''}</span></div>`;
  const audHTML = a => `<div class="sf-section-label">Who can join</div>
        ${seg('aud', Object.keys(AUD).filter(k => v3 || k !== 'everyone').map(k => [k, AUD[k][0].replace('&', '&amp;'), AUD[k][1]]), a).replace('ch-seg"', 'ch-seg ch-aud"')}
        <div class="soc-tip" id="chAudTip">${audTip(a)}</div>
        <div id="chWhoBox"${a === 'custom' ? '' : ' hidden'}>${pickerHTML}</div>`;
  // A row of equal buttons (Goal presets, What counts, date ranges) — one is pressed
  const seg = (key, items, on) => `<div class="ch-seg" role="group">${items.map(([v, l, ic]) =>
    `<button type="button" class="ch-seg-btn${String(v) === String(on) ? ' active' : ''}" data-${key}="${v}" aria-pressed="${String(v) === String(on)}"
      onclick="MSSChallenges._f('${key}', '${v}')">${ic ? icon(ic, 16) : ''}<span>${l}</span></button>`).join('')}</div>`;
  const press = (key, v) => document.querySelectorAll(`#chFormBody [data-${key}]`).forEach(b => {
    const on = b.dataset[key] === String(v); b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
  // Goal · What counts · Genre · Dates — the same in both forms
  const goalHTML = goal => `<div class="sf-section-label">Goal <span class="sf-section-hint">titles to watch</span></div>
        <div class="ch-goal">
          <div class="ch-step" role="group" aria-label="Goal">
            <button type="button" class="ch-step-btn" aria-label="One less" onclick="MSSChallenges._f('step', -1)">${icon('minus', 16)}</button>
            <input id="chG" inputmode="numeric" pattern="[0-9]*" data-mask="int" maxlength="3" value="${goal}" aria-label="Goal — titles to watch" oninput="MSSChallenges._f('goal', this.value)">
            <button type="button" class="ch-step-btn" aria-label="One more" onclick="MSSChallenges._f('step', 1)">${icon('plus', 16)}</button>
          </div>
          ${seg('goal', [5, 10, 25, 50, 100].map(n => [n, n]), goal)}
        </div>`;
  // the kinds inside a type that count, each on / off (185)
  const incHTML = () => { const opts = INC[form.cat]; if (!opts) return '';
    return `<div class="sf-section-label">${form.cat === 'movies' || form.cat === 'tv' ? 'Also counts' : 'Which ones count'} <span class="sf-section-hint">tap to turn on or off</span></div>
        <div class="ch-seg ch-inc" role="group" aria-label="What counts">${opts.map(([k, l, ic]) => { const on = form.counts.includes(k);
          return `<button type="button" class="ch-seg-btn${on ? ' active' : ''}" aria-pressed="${on}" onclick="MSSChallenges._f('inc', '${k}')">${icon(on ? 'check' : ic, 16)}<span>${l}</span></button>`; }).join('')}</div>`; };
  const kindHTML = (cat, genre) => `<div class="sf-section-label">${form.mode === 'official' ? 'Type' : 'What counts'}</div>
        ${seg('cat', [['', 'Anything', 'sparkles'], ['movies', 'Movies', 'film'], ['tv', 'TV Shows', 'tv'], ['anime', 'Anime', 'animeFace'], ['cartoons', 'Cartoons', 'brush']], cat).replace('ch-seg"', 'ch-seg ch-cats"')}
        <div id="chIncBox">${incHTML()}</div>
        <div id="chGenreBox"${form.fmode === 'pick' ? ' hidden' : ''}><div class="sf-section-label">Genre <span class="sf-section-hint">optional</span></div>
        ${SF.dd('chGenreDD', genre || 'Any genre', !!genre, SF.ddSearch('Search genres…') + ['', ...GENRES].map(g => `<button type="button" class="td-dd-opt${g === genre ? ' active' : ''}" data-genre="${esc(g)}" onclick="MSSChallenges._f('genre', ${attrJSON(g)})">${g || 'Any genre'}</button>`).join(''))}</div>`;
  const datesHTML = (start, end) => `<div class="sf-section-label">Dates</div>
        ${MSSDateRange.html('chD', { start, end, min: iso(new Date()), onChange: () => f('dates') })}
        ${seg('span', [[7, '1 week'], [30, '1 month'], [91, '3 months'], ['year', 'To year’s end']], daysBetween(start, end)).replace('ch-seg"', 'ch-seg ch-spans"')}`;
  const modeTip = m => m === 'pick'
    ? `<span class="soc-tip-ic">${icon('check', 15)}</span><div><b>Everyone chooses what counts</b><span>When someone marks a title Watched between these dates, we ask “Does this count?” — great for “Marvel movies” or “comfort rewatches”.</span></div>`
    : `<span class="soc-tip-ic">${icon('sparkles', 15)}</span><div><b>Counts automatically</b><span>Anything you mark Watched between these dates that fits counts toward the goal.</span></div>`;
  async function create(aud) {
    await loadPeople();
    const today = new Date(), end = new Date(); end.setDate(end.getDate() + 30);
    form = { mode: 'new', picked: new Set(), have: new Set(), aud: aud || (tab === 'community' ? 'everyone' : 'friends'), goal: 10, cat: '', genre: '', fmode: 'auto', counts: [] };
    await popup('New Challenge', `
        <label class="sf-section-label" for="chT">Name it</label>
        <input id="chT" class="pf-input ch-in" maxlength="80" placeholder="Spooky October" autocomplete="off">
        ${goalHTML(10)}
        <div class="sf-section-label">How it counts</div>
        ${seg('fmode', [['auto', 'Automatically', 'sparkles'], ['pick', 'Let me choose', 'check']], 'auto')}
        ${kindHTML('', '')}
        ${datesHTML(iso(today), iso(end))}
        <div class="soc-tip" id="chModeTip">${modeTip('auto')}</div>
        ${audHTML(form.aud)}`,
      `<button type="button" class="sf-clear-btn" onclick="MSSChallenges._close()">Cancel</button>
        <button type="button" class="sf-apply-btn" id="chSave" onclick="MSSChallenges._save()">Start Challenge</button>`);
    drawPicker();
  }
  // Teams (064): two sides, each a name, what it stands for and a colour (its medal's wreath)
  const TEAM_COLORS = ['#2F8F46', '#1F1F24', '#C2453D', '#2F5FA8', '#D4A21A', '#7A3FB0', '#E07A2E', '#2A9D9A'];
  function teamsForm() {
    if (!form?.teams) return '';
    return `<div class="chf-team-rows">${form.teams.map((t, i) => `<div class="chf-team-row">
        <span class="chf-team-medal" id="chfTeamMedal${i}">${MSSMedal.official(form.medal, { size: 64, team: t })}</span>
        <div class="chf-team-fields">
          <input class="pf-input ch-in" maxlength="30" placeholder="${i ? 'Team Harkonnen' : 'Team Atreides'}" aria-label="Team ${i + 1} name" value="${esc(t.name)}" oninput="MSSChallenges._team(${i}, 'name', this.value)">
          <input class="pf-input ch-in" maxlength="120" placeholder="${i ? 'Power through fear' : 'For the desert and its people'}" aria-label="Team ${i + 1} — what this side stands for" value="${esc(t.side)}" oninput="MSSChallenges._team(${i}, 'side', this.value)">
          <div class="chf-team-colors" role="radiogroup" aria-label="Team ${i + 1} colour">${TEAM_COLORS.map(col => `<button type="button" role="radio" class="chf-team-color${t.color === col ? ' on' : ''}" aria-checked="${t.color === col}" aria-label="${col}" style="background:${col}" onclick="MSSChallenges._team(${i}, 'color', '${col}')"></button>`).join('')}</div>
        </div></div>`).join('')}</div>`;
  }
  function team(i, k, v) {
    const t = form?.teams?.[i]; if (!t) return;
    t[k] = v;
    if (k === 'color') {
      document.querySelectorAll(`#chfTeams .chf-team-row:nth-child(${i + 1}) .chf-team-color`).forEach(b => { const on = b.style.background && b.getAttribute('aria-label') === v; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
      document.getElementById('chfTeamMedal' + i).innerHTML = MSSMedal.official(form.medal, { size: 64, team: t });
    }
  }

  /* ── The official account: make / edit an official challenge ── */
  function official(id) {
    const c = id ? offAll().find(x => x.id === id) : null;
    const today = new Date(), end = new Date(); end.setDate(end.getDate() + 14);
    form = { mode: 'official', id: c?.id || null, medal: c?.medal || MSSMedal.OFFICIAL[0].key, cmode: c ? c.count_mode : 'list',
      titles: (c?.titles || []).map(t => ({ ...t })), was: c?.count_mode, goal: c && c.count_mode !== 'list' ? c.goal : 10, cat: c?.cat || '', genre: c?.genre || '', spot: c?.spotlight || '',
      counts: c?.counts || DEF[c?.cat] || [], hadCounts: !!c?.counts,
      teams: c?.teams ? c.teams.map(t => ({ name: t.name, side: t.side || '', color: t.color })) : null };
    popup(c ? 'Edit Official Challenge' : 'New Official Challenge', `
        <label class="sf-section-label" for="chT">Name it</label>
        <input id="chT" class="pf-input ch-in" maxlength="80" placeholder="Halloween 2026" autocomplete="off" value="${esc(c?.title || '')}">
        <label class="sf-section-label" for="chDesc">Description <span class="sf-section-hint">shown on the card and the spotlight</span></label>
        <textarea id="chDesc" class="pf-input chf-ta" maxlength="400" rows="3" placeholder="Watch the classics before Halloween night…">${esc(c?.description || '')}</textarea>
        <div class="sf-section-label">Medal <span class="sf-section-hint">everyone who finishes gets it</span></div>
        <div class="chf-medals" role="group" aria-label="Medal">${MSSMedal.OFFICIAL.map(m => `<button type="button" class="chf-medal-opt${m.key === form.medal ? ' active' : ''}" data-medal="${m.key}" aria-pressed="${m.key === form.medal}" onclick="MSSChallenges._f('medal', '${m.key}')">
            ${MSSMedal.official(m.key, { size: 76 })}<span>${esc(m.name)}</span></button>`).join('')}</div>
        <div class="sf-section-label">What counts</div>
        ${seg('cmode', [['list', 'Set list', 'list'], ['auto', 'Anything that fits', 'sparkles'], ['rated', 'Finished and rated', 'star']], form.cmode)}
        <div id="chfListBox"${form.cmode === 'list' ? '' : ' hidden'}>
          <div class="mn-search chf-search"><div class="sf-search" role="search">
              <input id="chfQ" data-recents="titles" type="search" class="sf-search-input" placeholder="Search movies and shows to add…" aria-label="Search movies and shows to add" autocomplete="off" spellcheck="false" enterkeyhint="search"
                oninput="this.closest('.sf-search').classList.toggle('has-q', !!this.value);MSSChallenges._q(this.value)" onkeydown="if(event.key==='Enter')event.preventDefault()">
              <button type="button" class="sf-search-clear" aria-label="Clear search" onclick="const i=this.parentElement.querySelector('input');i.value='';i.dispatchEvent(new Event('input'));i.focus()">${icon('x', 14)}</button>
              <button type="button" class="sf-search-go" aria-label="Search" onclick="const i=this.parentElement.querySelector('input');MSSChallenges._q(i.value);i.focus()">${icon('search', 16)}<span>Search</span></button>
            </div><div class="mn-hits" id="chfHits"></div></div>
          <div id="chfChosen"></div>
        </div>
        <div id="chfAutoBox"${form.cmode !== 'list' ? '' : ' hidden'}>${goalHTML(form.goal)}${kindHTML(form.cat, form.genre)}</div>
        ${datesHTML(c?.starts_on || iso(today), c?.ends_on || iso(end))}
        <div class="sf-section-label">Teams <span class="sf-section-hint">optional — people pick a side when they join</span></div>
        ${seg('teamsOn', [['0', 'No teams'], ['1', 'Two teams', 'users']], form.teams ? '1' : '0')}
        <div id="chfTeams">${teamsForm()}</div>
        <div class="sf-section-label">Spotlight <span class="sf-section-hint">the popup — from js/spotlights.js</span></div>
        ${seg('spot', [['', 'None'], ...MSSSpotlights.map(e => [e.key, esc(e.name)])], form.spot).replace('ch-seg"', 'ch-seg chf-spots"')}
        <div class="soc-tip"><span class="soc-tip-ic">${icon('crown', 15)}</span>
          <div><b>Open to everyone</b><span>It shows in Featured 7 days before it starts. Until then only you can see it.</span></div></div>`,
      `<button type="button" class="sf-clear-btn" onclick="MSSChallenges._close()">Cancel</button>
        <button type="button" class="sf-apply-btn" id="chSave" onclick="MSSChallenges._save()">${c ? 'Save' : 'Create Challenge'}</button>`);
    drawChosen();
  }
  function drawChosen() {
    const box = document.getElementById('chfChosen'); if (!box || !form) return;
    const t = form.titles, any = t.filter(x => x.anytime && !x.in_library).length, lib = t.filter(x => x.in_library).length;
    const rule = x => x.in_library ? ['bookmark', 'In library OK', 'Counts once it’s in their library, any status, watched or not']
      : x.anytime ? ['refresh', 'Already watched OK', 'Counts even if they watched it before the challenge'] : ['clock', 'Watch during', 'Has to be watched between the challenge dates'];
    box.innerHTML = t.length ? `<div class="chf-chosen-head"><b>${t.length}</b> ${t.length === 1 ? 'title' : 'titles'} · watch them all to finish${any ? ` · <b>${any}</b> count if already watched` : ''}${lib ? ` · <b>${lib}</b> just in their library` : ''}</div>
        <ol class="chf-chosen">${t.map((x, i) => `<li><span class="poll-thumb">${x.poster_path ? `<img src="https://image.tmdb.org/t/p/w92${esc(x.poster_path)}" alt="" loading="lazy">` : icon(x.tmdb_type === 'movie' ? 'film' : 'tv', 14)}</span>
          <span class="poll-opt-text"><b translate="no">${esc(x.title)}</b><small>${[x.year, x.tmdb_type === 'movie' ? 'Movie' : 'TV Show'].filter(Boolean).join(' · ')}</small>
            <button type="button" class="chf-any${x.anytime || x.in_library ? ' on' : ''}" onclick="MSSChallenges._any(${i})"
              title="${rule(x)[2]}. Tap to change." aria-label="${esc(x.title)}: ${rule(x)[1]}. Tap to change.">${icon(rule(x)[0], 12)}<span>${rule(x)[1]}</span></button></span>
          <button type="button" class="rec-icon" onclick="MSSChallenges._rm(${i})" aria-label="Remove ${esc(x.title)}" title="Remove">${icon('x', 13)}</button></li>`).join('')}</ol>
        <p class="chf-chosen-tip">Tap a title’s rule to change it: <b>Watch during</b> → <b>Already watched OK</b> (counts even if they watched it before, e.g. earlier films in a saga) → <b>In library OK</b> (counts once it’s in their library with any status, watched or not, e.g. a new series).</p>`
      : `<div class="chf-chosen-empty">No titles yet — search above and add the ones that count.</div>`;
  }
  function toggleAny(i) {
    const x = form?.titles[i]; if (!x) return;
    // Watch during → Already watched OK → In library OK → Watch during
    if (x.in_library) { x.in_library = false; x.anytime = false; } else if (x.anytime) { x.in_library = true; } else x.anytime = true;
    drawChosen();
    document.querySelectorAll('#chfChosen .chf-any')[i]?.focus();
  }
  let qTimer = null, hits = [], qLast = '';
  function search(q) {
    clearTimeout(qTimer); qLast = q;
    const box = document.getElementById('chfHits'); if (!box) return;
    if (q.trim().length < 2) { box.innerHTML = ''; return; }
    qTimer = setTimeout(async () => {
      box.innerHTML = `<div class="pf-r-msg">Searching…</div>`;
      const res = await _tmdbSearch(q.trim(), 8);
      if (qLast !== q) return;                         // typed on since
      hits = res.filter(r => r.media_type === 'movie' || r.media_type === 'tv').map(r => ({ tmdb_id: r.id, tmdb_type: r.media_type, title: r.title || r.name,
        poster_path: r.poster_path || null, year: (r.release_date || r.first_air_date || '').slice(0, 4) || null }));
      const b2 = document.getElementById('chfHits'); if (!b2) return;
      b2.innerHTML = hits.length ? hits.map((h, k) => {
        const have = form?.titles.some(t => t.tmdb_id === h.tmdb_id && t.tmdb_type === h.tmdb_type);
        return `<button type="button" class="pf-r" onclick="MSSChallenges._pick(${k})"${have ? ' disabled' : ''}${MSSAge.attr(h.tmdb_type, h.tmdb_id)}>
          <span class="poll-thumb">${h.poster_path ? `<img src="https://image.tmdb.org/t/p/w92${esc(h.poster_path)}" alt="" loading="lazy">` : icon('film', 16)}</span>
          <span class="poll-opt-text"><b translate="no">${esc(h.title)}</b><small>${[h.year, h.tmdb_type === 'movie' ? 'Movie' : 'TV Show'].filter(Boolean).join(' · ')}${have ? ' · added' : ''}</small></span></button>`; }).join('')
        : `<div class="pf-r-msg">Nothing found — try another spelling.</div>`;
    }, MSS_SEARCH_MS);
  }
  function pick(k) {
    const h = hits[k]; if (!h || !form) return;
    if (!form.titles.some(t => t.tmdb_id === h.tmdb_id && t.tmdb_type === h.tmdb_type)) form.titles.push(h);
    const q = document.getElementById('chfQ'); if (q) { q.value = ''; q.closest('.sf-search')?.classList.remove('has-q'); q.focus(); }
    document.getElementById('chfHits').innerHTML = '';
    drawChosen();
  }
  async function invite(id) {
    const c = list.find(x => x.id === id); if (!c) return;
    await loadPeople();
    form = { mode: 'invite', id, picked: new Set(), have: new Set(c.members.map(m => m.id)), spots: (c.cap || 100) - Math.max(joinedN(c), c.members.length) };
    await popup('Invite people', `<div class="sf-section-label">${esc(c.title)} <span class="sf-section-hint">${form.spots} spots left</span></div>${pickerHTML}`,
      `<button type="button" class="sf-clear-btn" onclick="MSSChallenges._close()">Close</button>
        <button type="button" class="sf-apply-btn" id="chSave" onclick="MSSChallenges._save()" disabled>Invite</button>`);
    drawPicker();
  }
  function f(what, v) {
    if (!form) return;
    const g = document.getElementById('chG');
    if (what === 'step') { v = Math.min(500, Math.max(1, (Number(g.value) || 0) + v)); g.value = v; what = 'goal'; }
    if (what === 'goal') {
      if (g && g.value !== String(v)) g.value = v;
      const n = Number(String(v).replace(/\D/g, '')) || 0;
      if (g && /\D/.test(g.value)) g.value = n || '';
      form.goal = n; press('goal', n);
    }
    if (what === 'cat') { form.cat = v; form.counts = [...(DEF[v] || [])]; press('cat', v); document.getElementById('chIncBox').innerHTML = incHTML(); }
    if (what === 'inc') {
      const on = form.counts.includes(v), mine = (INC[form.cat] || []).map(x => x[0]);
      if (on && (form.cat === 'anime' || form.cat === 'cartoons') && form.counts.filter(x => mine.includes(x)).length === 1) { showToast('Keep at least one — films or series.', 'err'); return; }
      form.counts = on ? form.counts.filter(x => x !== v) : [...form.counts, v];
      document.getElementById('chIncBox').innerHTML = incHTML();
      document.querySelector(`#chIncBox [onclick*="'${v}'"]`)?.focus();
    }
    if (what === 'medal') { form.medal = v; press('medal', v); document.querySelectorAll('#chFormBody .chf-medal-opt').forEach(b => b.classList.toggle('active', b.dataset.medal === v));
      const tb = document.getElementById('chfTeams'); if (tb) tb.innerHTML = teamsForm(); }
    if (what === 'spot') { form.spot = v; press('spot', v); }
    if (what === 'teamsOn') {
      form.teams = v === '1' ? (form.teams || [{ name: '', side: '', color: TEAM_COLORS[0] }, { name: '', side: '', color: TEAM_COLORS[1] }]) : null;
      press('teamsOn', v); document.getElementById('chfTeams').innerHTML = teamsForm();
    }
    if (what === 'fmode') {
      form.fmode = v; press('fmode', v);
      document.getElementById('chGenreBox').hidden = v === 'pick';
      document.getElementById('chModeTip').innerHTML = modeTip(v);
    }
    if (what === 'cmode') {
      form.cmode = v; press('cmode', v);
      document.getElementById('chfListBox').hidden = v !== 'list';
      document.getElementById('chfAutoBox').hidden = v === 'list';
    }
    if (what === 'genre') {
      form.genre = v;
      document.querySelectorAll('#chGenreDD .td-dd-opt').forEach(o => o.classList.toggle('active', o.dataset.genre === v));
      const t = document.querySelector('#chGenreDD .sf-dd-trigger');
      t.classList.toggle('active', !!v); t.querySelector('.td-dd-label').textContent = v || 'Any genre';
      SF.closeDD();
    }
    if (what === 'span') {
      const s = MSSDateRange.get('chD').start, e = day(s);
      if (v === 'year') { e.setMonth(11, 31); } else e.setDate(e.getDate() + Number(v));
      MSSDateRange.set('chD', s, iso(e));
      press('span', v);
    }
    if (what === 'dates') press('span', null);
    if (what === 'aud') {
      form.aud = v; press('aud', v);
      document.getElementById('chAudTip').innerHTML = audTip(v);
      document.getElementById('chWhoBox').hidden = v !== 'custom';
      if (v === 'custom') document.getElementById('chWhoPick')?.focus({ preventScroll: true });
    }
  }
  // what counts (185): stored only when it differs from the type's usual (or to undo an earlier choice)
  async function saveCounts(id, had) {
    const usual = DEF[form.cat], k = usual && !sameSet(form.counts, usual) ? form.counts : null;
    if (!k && !had) return;
    try { await rpc('set_challenge_counts', { p_ch: id, p_counts: k }); }
    catch (err) { showToast(missing(err) ? 'Saved — but anime and cartoons follow the usual rule until the site’s database is updated.' : errText(err, 'Saved — but couldn’t save what counts. Try again.'), 'err'); }
  }
  async function save() {
    if (!form) return;
    const btn = document.getElementById('chSave'); btn.disabled = true;
    try {
      if (form.mode === 'official') {
        const list = form.cmode === 'list';
        if (list && !form.titles.length) { btn.disabled = false; showToast('Add at least one title to the set list.', 'err'); return; }
        if (form.teams && form.teams.some(t => !t.name.trim())) { btn.disabled = false; showToast('Give both teams a name.', 'err'); return; }
        const d = MSSDateRange.get('chD');
        const id = await rpc('update_official_challenge', { p_ch: form.id, p_title: document.getElementById('chT').value.trim(),
          p_description: document.getElementById('chDesc').value.trim(), p_goal: list ? null : Number(document.getElementById('chG').value),
          p_cat: list ? null : form.cat || null, p_genre: list ? null : form.genre || null, p_starts: d.start, p_ends: d.end,
          p_medal: form.medal, p_spotlight: form.spot || null, p_titles: list ? form.titles : [], p_teams: form.teams,
          ...(form.cmode === 'rated' || form.was === 'rated' ? { p_mode: form.cmode } : {}) });      // 157
        const edited = !!form.id;
        if (!list) await saveCounts(id, form.hadCounts);
        closeForm(); focus = id; await load();
        showToast(edited ? 'Saved' : 'Official challenge made — it shows in Featured 7 days before it starts');
      } else if (form.mode === 'new') {
        const aud = form.aud, who = aud === 'custom' ? [...form.picked] : v3 ? [] : people.filter(p => p.friend || aud === 'followers').slice(0, 99).map(p => p.id);
        const id = await rpc('create_challenge', { p_title: document.getElementById('chT').value.trim(), p_goal: Number(document.getElementById('chG').value),
          p_cat: form.cat || null, p_genre: form.fmode === 'pick' ? null : form.genre || null, p_starts: MSSDateRange.get('chD').start, p_ends: MSSDateRange.get('chD').end,
          p_friends: who, p_mode: form.fmode, ...(v3 ? { p_audience: aud } : {}) });
        await saveCounts(id, false);
        closeForm(); focus = id; await load();
        showToast(aud === 'everyone' ? 'Challenge started — it’s in Community' : aud === 'friends' ? 'Challenge started — your friends can join' : aud === 'followers' ? 'Challenge started — friends and followers can join'
          : who.length ? 'Challenge started — invites sent' : 'Challenge started');
      } else {
        const n = await rpc('invite_to_challenge', { p_ch: form.id, p_friends: [...form.picked] });
        closeForm(); await load();
        showToast(`Invited ${n} ${n === 1 ? 'person' : 'people'}`);
      }
    } catch (err) { btn.disabled = false; showToast(errText(err, 'Couldn’t save — try again.'), 'err'); }
  }

  return { mount, create, official, invite, respond, remove, details, reload: load, _unpick: unpick, _team: team, _any: toggleAny, _closeInfo: closeInfo, _infoJoin: infoJoin,
    _all: id => { showAll[id] = true; draw(); }, _f: f, _drop: id => { form?.picked.delete(id); drawPicker(true); }, _moreOpen: moreOpen, _save: save, _close: closeForm,
    _joinOfficial: joinOfficial, _joinYear: joinYear, _joinAll: joinAll, _tab: k => { tab = k; draw(); }, _more: more, _board: loadBoard,
    _q: search, _pick: pick, _rm: i => { form?.titles.splice(i, 1); drawChosen(); } };
})();
