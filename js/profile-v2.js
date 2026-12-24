/* ═══════════════════════════════════════════════════════════════
   profile-v2.js — Profiles V2: one profile layout for you, your friends and visitors
   (profile.html = yours · profile-view.html = anyone else's, signed in or not). The page decides
   who's looking and hands over the actions; everything else is drawn here, the same for everyone.

   Header     MSSProfile.header(el, ctx) — a title page for a person: the title / person pages' hero and tab bar
                ctx = { profile, entries, lists (count of their lists), own, actions (HTML, .tv-btn), counts (HTML: followers ·
                        following · friends), match ({ pct, rated, href } — someone else's profile), diary (count | null),
                        locked (a private account you can't see: no stats), ask (HTML under the header) }
              The backdrop (their chosen one, framed for computer and phone; else their #1 Top Favorite's; else the MSF
              backdrop), the photo where a title's poster goes (2:3), the name, @username · Member since, the location as
              the tagline, Followers · Following · Friends, the bio, the actions; on the right Taste match (the score
              ring) and the 3–6 stats they chose (profile_layout.stats) as the title page's tiles. The slim bar once it
              scrolls away. MSSProfile.refreshStats({ diary, lists, match }) redraws the right side.
   Page       MSSProfile.page(el, { onTab(key, byPerson) }) — the .tv-page around header, tabs and panels: phone / computer,
              the sticky tab bar, the slim bar. MSSProfile.tabsHTML(tabs, active, aria), .setTab(key, byPerson),
              .tabCount(key, n). Your own Overview: "Make it yours" in #pfPrompts (what's left to personalise).
   Overview   MSSProfile.overview(el, ctx)   ctx = { profile, entries, editable, openEntry(id), save(key, value), user (theirs) }
              Top Favorites (#1 widest, #2 beside it, #3–#5 under — or another look: Design, profile_layout.fav), Top 5 by category (Movies, TV Shows, Anime,
              Cartoons), Seasons, Episodes & Characters, and Favorite People (Actors, Actresses, Directors): four side by side,
              slide for the rest; one per screen on phones) and the side column: Library, Ratings (MSSCurve), Entertainment identity.
   Editing    MSSProfile.editPhoto()  (your own; tap your photo) — Photo · shape · Backdrop → · Stats →. Edit profile opens Settings › My Profile
              Banner: search a title, pick one of its backdrops (the Details Page's picker), Adjust framing (the
              same tool, backdrop-tools.js), save. Stats: tick 3–6, drag to order, live preview, Reset, Save.
              Rankings (Top Favorites, each Top 5): a panel to re-rank (drag), replace (tap) and remove (✕);
              titles come from your library, actors / directors from TMDB. The people, season, episode and character pickers
              open on suggestions (js/fav-suggest.js) with a search at the top.
   Stored     profiles.top_picks, fav_tv / fav_movies / fav_anime / fav_cartoons (entry ids, as before),
              fav_actors / fav_directors, profile_layout (127_profiles_v2.sql), fav_seasons / fav_episodes / fav_characters (149). Would Recommend isn't shown any more
              (profiles.recommended is kept — Discover still uses it).

   Requires config.js, db.js, nav.js (tmdbFetch), rating-curve.js, follows.js; panels load js/panel.js and
   js/backdrop-tools.js when needed. Styles: style.css "Profiles V2".
═══════════════════════════════════════════════════════════════ */
const MSSProfile = (() => {
  const esc = s => escHTML(s == null ? '' : String(s));
  const IMG = 'https://image.tmdb.org/t/p/';
  const MAX = 5;
  const P = { head: null, ov: null };   // the header's and the Overview's last ctx (redrawn after edits)
  const phone = () => matchMedia('(max-width:700px)').matches;
  const done = e => e.status === 'completed' || e.status === 'ongoing';
  const isMovie = e => typeof mssIsMovieEntry === 'function' ? mssIsMovieEntry(e) : e.cat === 'movies';
  const layoutOf = p => (p && p.profile_layout && typeof p.profile_layout === 'object') ? p.profile_layout : {};
  const fmt = n => Number(n || 0).toLocaleString(typeof MSSI18n !== 'undefined' ? MSSI18n.locale : undefined);
  const missingCol = err => /profile_layout|fav_actors|fav_directors|fav_seasons|fav_episodes|fav_characters/.test(err?.message || '') || err?.code === 'PGRST204' || err?.code === '42703';
  const NEED_DB = 'This needs the 127 profile database update — run sql/127_profiles_v2.sql in Supabase first.';
  const NEED_149 = 'This needs the 149 profile database update — run sql/149_profile_fav_moments.sql in Supabase first.';

  /* ══ Stats you can show under the banner (profile-stats.js — the people cards on the Social pages use them too) ══ */
  const { STATS, DEF_STATS, keys: statKeys, timeOf, span, values: statValues, label } = MSSProfileStats;
  // the stats as the header's tiles (the title page's MSF · TMDB · Friends tiles)
  function statsHTML(keys, vals) {
    return `<div class="tp-tiles pf-tiles is-n${keys.length}" role="list" aria-label="Stats">${keys.map(k =>
      `<div class="tp-tile${vals[k] === '—' ? ' is-none' : ''}" role="listitem"><b>${esc(vals[k] ?? '—')}</b><small>${esc(label(k))}</small></div>`).join('')}</div>`;
  }

  /* ══ The header: a title page for a person ══
     The title / person pages' hero (.tv-hero.tp-hero, style.css "Hero pages"), their tab bar (.tv-tabs.de-tabs.tp-tabs) and
     their slim bar once the header scrolls away (.tv-mini). The photo sits where a title's poster does (2:3); a square
     photo from before is shown whole over a blurred copy of itself. No backdrop → the MSF backdrop (profile.css). */
  const nameOf = p => (p && (p.display_name || '').trim()) || (p && p.username) || '';
  function memberSince(p) {
    const d = p && p.created_at ? new Date(p.created_at) : null;
    return d && !isNaN(d) ? d.toLocaleDateString(typeof MSSI18n !== 'undefined' ? MSSI18n.locale : 'en-GB', { month: 'short', year: 'numeric' }) : '';
  }
  const initialOf = p => (nameOf(p) || '?')[0].toUpperCase();
  // how the owner shows their photo in the header (profile_layout.photo): 'poster' (2:3, the default) or 'circle'
  const photoShape = p => layoutOf(p).photo === 'circle' ? 'circle' : 'poster';
  // the poster: their photo (whole, over a blurred copy — square photos from before 2:3), else their initial on MSF green;
  // as a circle, the photo fills it
  function photoPosterHTML(p, own) {
    const round = photoShape(p) === 'circle', u = round ? safeURL(p && p.avatar_url) : mssPhotoPoster(p);   // each shape its own framing
    // a photo framed as a poster, or a title's poster, is 2:3 already: no blurred copy behind it
    const tall = !round && (mssPhotoPic(p) || /image\.tmdb\.org/.test(u));
    const inner = u ? `${round || tall ? '' : `<span class="pf-poster-fill" style="background-image:url('${u}')" aria-hidden="true"></span>`}<img src="${u}" alt="${own ? '' : esc(mssT('Photo of {0}', nameOf(p)))}">`
      : `<span class="pf-poster-mono" aria-hidden="true"><b>${esc(initialOf(p))}</b>${round ? '' : '<i>MSF</i>'}</span>`;
    const cls = `tv-poster pf-poster${round ? ' is-circle' : ''}${tall && u ? ' is-tall' : ''}${u ? '' : ' is-default'}`;
    if (!own) return `<div class="${cls}">${inner}</div>`;
    return `<button type="button" class="${cls} is-own" onclick="MSSProfile.editPhoto()" aria-label="${u ? 'Change your profile photo' : 'Add a profile photo'}">${inner}
      <span class="pf-poster-edit">${icon('image', 14)}<span>${u ? 'Change photo' : 'Add a photo'}</span></span></button>`;
  }
  // Taste match: the title page's score ring, as a percentage
  // pct null: not enough titles you've both rated yet (MSS_MATCH_MIN) → an empty ring with "—"
  function ringPct(pct, size) {
    const r = 44, c = 2 * Math.PI * r, f = pct == null ? 0 : Math.max(0, Math.min(1, pct / 100));
    return `<span class="tv-ring pf-ring is-${size}${pct == null ? ' is-empty' : ''}" aria-hidden="true"><svg viewBox="0 0 100 100"><circle class="tv-ring-track" cx="50" cy="50" r="${r}"/><circle class="tv-ring-fill" cx="50" cy="50" r="${r}" stroke-dasharray="${(c * f).toFixed(2)} ${c.toFixed(2)}"/></svg><b>${pct == null ? '—' : `${pct}<i>%</i>`}</b></span>`;
  }
  const bothRated = n => `${fmt(n)} title${n === 1 ? '' : 's'} you’ve both rated`;
  const matchTip = m => m.pct == null ? `${bothRated(m.rated)} — it shows from ${typeof MSS_MATCH_MIN !== 'undefined' ? MSS_MATCH_MIN : 3}. See how you compare`
    : `Based on ${bothRated(m.rated)} — see the full comparison`;
  const matchSay = m => m.pct == null ? 'Taste match: not enough titles you’ve both rated yet' : `${m.pct}% taste match`;
  const tilesHTML = h => statsHTML(statKeys(h.profile || {}), statValues(h.entries, { lists: h.lists, diary: h.diary, time: timeOf(h.profile || {}) }));
  // beside the text on a computer: Taste match (someone else's profile) over the stats
  function scoresHTML(h) {
    const m = h.match;
    return `${m ? `<a class="tp-mine pf-match" href="${esc(m.href)}" title="${esc(matchTip(m))}" aria-label="${esc(matchSay(m))} — ${esc(matchTip(m))}">${ringPct(m.pct, 'l')}<small>Taste match</small></a>` : ''}
      ${h.locked ? '' : tilesHTML(h)}`;
  }
  // phones: under the text, the full width
  function phoneHTML(h) {
    const m = h.match;
    return `${m ? `<a class="pf-ph-match" href="${esc(m.href)}" aria-label="${esc(matchSay(m))} — ${esc(matchTip(m))}">${ringPct(m.pct, 'xs')}
        <span class="pf-ph-match-t"><b>${m.pct == null ? 'Taste match' : `${m.pct}% taste match`}</b><small>${m.pct == null ? `Not enough yet · ${bothRated(m.rated)}` : bothRated(m.rated)}</small></span>${icon('chevright', 16)}</a>` : ''}
      ${h.locked ? '' : tilesHTML(h)}`;
  }
  // the header at a fixed size, for the backdrop editor and Adjust framing (scaled down there): the photo, the name, the backdrop
  const HERO_PV = { desk: { w: 1440, h: 700 }, phone: { w: 370, h: 560, ph: true } };
  // your real header, for Adjust framing: the one on the page (a copy of it), else drawn from the profile (the Edit page)
  function headPreview(p, phone) {
    const hero = P.head?.el.querySelector('.pf-hero');
    let html;
    if (hero) { const c = hero.cloneNode(true); c.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); c.removeAttribute('id'); c.dataset.pv = ''; c.classList.add('has-bd'); html = c.outerHTML; }
    else html = heroPv(p, HERO_PV[phone ? 'phone' : 'desk'], 'x').replace(/^<div[^>]*>/, '').replace(/<\/div>$/, '').replace('<div class="tv-hero ', '<div data-pv class="tv-hero ');
    return `<div class="page-wrap pf-page"><div class="tv-page de-page tp-page pf-tp${phone ? ' is-phone' : ''}">${html}</div></div>`;
  }
  const headView = (p, kind) => ({ label: kind === 'phone' ? 'On phones' : 'On computers', ...MSSBdTools.screenOf(kind), css: ['css/profile.css'], art: '.tv-hero-bg', html: headPreview(p, kind === 'phone') });
  function heroPv(p, s, url) {
    const since = memberSince(p);
    return `<div class="tv-page tp-page pf-tp pf-pvwrap${s.ph ? ' is-phone is-phone-pv' : ' is-desk-pv'}" style="width:${s.w}px;height:${s.h}px">
      <div class="tv-hero tp-hero pf-hero${url ? ' has-bd' : ''}"><span class="tv-hero-bg" data-frimg${url ? ` style="background-image:url('${url}')"` : ''}></span><span class="tv-hero-shade"></span>
        <div class="tv-hero-main">${photoPosterHTML(p)}<div class="tv-hero-txt"><div class="tv-title pf-name">${esc(nameOf(p))}</div>
          <p class="tv-facts pf-facts">${p.username ? `<span>@${esc(p.username)}</span>` : ''}${since ? `<span class="tv-sep">·</span><span>Member since ${esc(since)}</span>` : ''}</p></div></div></div></div>`;
  }
  function header(el, ctx) {
    if (!el) return;
    P.head = { el, ...ctx };
    const h = P.head, p = ctx.profile || {}, since = memberSince(p), own = !!ctx.own;
    if (ctx.counts == null) h.counts = el.querySelector('#pfCounts')?.innerHTML || '';   // redrawn after an edit: the counts stay
    const loc = (p.location || '').trim(), bio = (p.bio || '').trim();
    // @username when there's a display name (otherwise the name already is the username) · pronouns, if they chose to show them (153)
    const facts = [(p.display_name || '').trim() && p.username ? `<span translate="no">@${esc(p.username)}</span>` : '', p.pronouns_public ? `<span translate="no">${esc(MSSPeople.label(p.pronouns_public))}</span>` : '', since ? `<span>Member since ${esc(since)}</span>` : ''].filter(Boolean);
    el.innerHTML = `<div class="tv-mini de-mini tp-mini pf-mini" id="pfMini" inert>
        <span class="tv-hero-bg" aria-hidden="true"></span><span class="tv-hero-shade" aria-hidden="true"></span>
        ${safeURL(p.avatar_url) ? `<img class="tv-mini-poster${photoShape(p) === 'circle' ? ' pf-mini-circle' : ''}" src="${photoShape(p) === 'circle' ? safeURL(p.avatar_url) : mssPhotoPoster(p)}" alt="">` : `<span class="tv-mini-poster pf-mini-mono${photoShape(p) === 'circle' ? ' pf-mini-circle' : ''}" aria-hidden="true">${esc(initialOf(p))}</span>`}
        <span class="tv-mini-txt"><small translate="no">${p.username ? '@' + esc(p.username) : 'Profile'}</small><b translate="no">${esc(nameOf(p))}</b></span>
        ${h.match ? ringPct(h.match.pct, 'xs') : ''}
      </div>
      ${own ? '' : mssCrumbHTML(nameOf(p), { href: 'friends.html', label: 'Friends' })}   ${/* ‹ Back only on someone else's profile — yours is a tab (owner, 25 Nov 2026) */ ''}
      <header class="tv-hero tp-hero pf-hero${own ? ' is-own' : ''}" id="pfHero" aria-label="Profile">
        <span class="tv-hero-bg" aria-hidden="true"></span><span class="tv-hero-shade" aria-hidden="true"></span>
        <div class="tv-hero-main">
          ${photoPosterHTML(p, own)}
          <div class="tv-hero-txt">
            <h1 class="tv-title pf-name" translate="no">${esc(nameOf(p))}</h1>
            ${facts.length ? `<p class="tv-facts pf-facts">${facts.join('<span class="tv-sep" aria-hidden="true">·</span>')}</p>` : ''}
            ${loc ? `<p class="pf-loc">${icon('mapPin', 15)}<span class="sr-only">Location: </span><span class="pf-loc-t" translate="no">${esc(loc)}</span></p>` : ''}
            <div class="pf-social" id="pfCounts">${h.counts || ''}</div>
            ${bio ? `<p class="pf-bio" translate="no">${esc(bio)}</p>` : ''}
            ${ctx.actions ? `<div class="tv-acts tp-acts pf-acts" id="pfActs">${ctx.actions}</div>` : ''}
          </div>
          <div class="tp-scores pf-scores" id="pfScores">${scoresHTML(h)}</div>
        </div>
        <div class="pf-ph" id="pfPh">${phoneHTML(h)}</div>
      </header>
      ${ctx.ask || ''}`;
    paintBanner(el, p, ctx.entries);
    paintPrompts();
    tabsVis();
  }
  // a number arrived later (their Diary count, their lists, the taste match): the stats and the match again
  function refreshStats(more) {
    const h = P.head; if (!h) return;
    Object.assign(h, more || {});
    const s = h.el.querySelector('#pfScores'), ph = h.el.querySelector('#pfPh');
    if (s) s.innerHTML = scoresHTML(h);
    if (ph) ph.innerHTML = phoneHTML(h);
    const mini = h.el.querySelector('#pfMini');
    if (mini && 'match' in (more || {})) { mini.querySelector('.pf-ring')?.remove(); if (h.match) mini.insertAdjacentHTML('beforeend', ringPct(h.match.pct, 'xs')); }
  }
  // the backdrop: their chosen one, framed for this screen; else their #1 favourite's; none → the MSF backdrop
  let bannerSeq = 0;
  async function bannerURL(p, entries) {
    const b = layoutOf(p).banner;
    const own = mssBannerURL(p, b); if (own) return { url: own, pos: b.pos || null, own: !!b.up };
    const fav = (Array.isArray(p.top_picks) ? p.top_picks : []).map(id => mssSeasonById(entries, id)).find(Boolean);
    if (!fav) return null;
    const url = await MSSBackdrop.url(fav, MSSBackdrop.size(null, { full: true })).catch(() => null);
    return url ? { url, entry: fav } : null;
  }
  // root: the page's header (hero + slim bar) or a preview; every .tv-hero-bg in it gets the picture
  async function paintBanner(root, p, entries, over, live) {
    if (!root) return;
    const seq = live ? 0 : ++bannerSeq;
    const b = over || await bannerURL(p, entries);
    if (!live && seq !== bannerSeq) return;
    const bgs = [...root.querySelectorAll('.tv-hero-bg')];
    if (!b) { bgs.forEach(bg => { bg.style.backgroundImage = ''; bg.parentElement.classList.remove('has-bd'); }); return; }
    const im = new Image();
    im.onload = () => { if (!live && seq !== bannerSeq) return; bgs.forEach(bg => { bg.style.backgroundImage = `url('${b.url}')`; bg.parentElement.classList.add('has-bd'); }); };
    im.src = b.url;
    bgs.forEach(bg => framing(bg, b, bg.closest('.is-phone-pv') ? 'phone' : bg.closest('.is-desk-pv') ? 'desk' : null));
  }
  function framing(bg, b, t) {
    t = t || (phoneMQ.matches ? 'phone' : 'desk');
    const p = b.entry ? MSSBackdrop.pos(b.entry, t === 'desk' ? 'banner' : 'phone') : (b.pos && (b.pos[t] || b.pos.desk)) || null;   // the #1 favourite's: its banner framing
    if (typeof MSSBdTools !== 'undefined') MSSBdTools.paint(bg, p);
    else { bg.style.backgroundPosition = p ? `${p.x}% ${p.y}%` : ''; bg.style.transform = p && p.z > 1 ? `scale(${p.z})` : ''; bg.style.transformOrigin = p ? `${p.x}% ${p.y}%` : ''; }
  }

  /* ── the page around it: phone / computer, the sticky tab bar, the slim bar (the person page's behaviour) ── */
  const phoneMQ = matchMedia('(max-width: 767px)');
  const PG = { el: null, onTab: null, gap: null, wired: false };
  // tabs: [[key, label, count | '']] → the title page's tab bar; vis: the words on its right (computers)
  function tabsHTML(tabs, active, aria, vis) {
    return `<div class="tv-tabs de-tabs tp-tabs pf-tabs" role="tablist" aria-label="${esc(aria || 'Profile')}">
      ${tabs.map(([k, l, n]) => { const on = String(k) === String(active);
        return `<button type="button" role="tab" class="tv-tab${on ? ' is-on' : ''}" id="pfTab-${k}" data-tab="${k}" aria-controls="pfPanel-${k}" aria-selected="${on}" tabindex="${on ? 0 : -1}">${esc(l)}<span class="tv-tab-n"${n ? '' : ' hidden'}>${n ? fmt(n) : ''}</span></button>`; }).join('')}
      <span class="tv-tabs-vis" id="pfTabsVis">${vis || ''}</span></div>`;
  }
  function tabCount(k, n) {
    const c = PG.el?.querySelector(`#pfTab-${k} .tv-tab-n`); if (!c) return;
    c.hidden = !n; c.textContent = n ? fmt(n) : '';
  }
  // your own profile: who can see it, on the tab bar's right (like the title page's "In your library · Visible to …")
  function tabsVis() {
    const v = PG.el?.querySelector('#pfTabsVis'), h = P.head; if (!v || !h || !h.own) return;
    const priv = !!(h.profile && h.profile.is_private);
    v.innerHTML = `${icon(priv ? 'lock' : 'globe', 14)} ${priv ? 'Private profile · approved followers only' : 'Public profile · anyone can see it'}`;
  }
  function page(el, o = {}) {
    if (!el) return;
    PG.el = el; PG.onTab = o.onTab || null; PG.gap = null;
    el.classList.toggle('is-phone', phoneMQ.matches);
    const tabs = el.querySelector('.pf-tabs');
    if (tabs && !tabs.dataset.wired) {
      tabs.dataset.wired = '1';
      tabs.addEventListener('click', ev => { const b = ev.target.closest('[role=tab]'); if (b) PG.onTab?.(b.dataset.tab, true); });
      tabs.addEventListener('keydown', ev => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return;
        const all = [...tabs.querySelectorAll('[role=tab]')], i = all.findIndex(t => t.getAttribute('aria-selected') === 'true');
        const rtl = document.documentElement.dir === 'rtl', dir = (ev.key === 'ArrowRight') !== rtl ? 1 : -1;
        const j = ev.key === 'Home' ? 0 : ev.key === 'End' ? all.length - 1 : (i + dir + all.length) % all.length;
        ev.preventDefault(); PG.onTab?.(all[j].dataset.tab, false); all[j].focus();
      });
    }
    if (!PG.wired) {
      PG.wired = true;
      addEventListener('scroll', onScroll, { passive: true });
      addEventListener('resize', onScroll, { passive: true });
      phoneMQ.addEventListener('change', () => {
        if (!PG.el) return;
        PG.el.classList.toggle('is-phone', phoneMQ.matches); PG.gap = null; onScroll();
        if (P.head) paintBanner(P.head.el, P.head.profile || {}, P.head.entries);   // the phone's framing
      });
    }
    tabsVis();
    onScroll();
  }
  /* The slim bar comes in as the tab bar reaches its place under it (80px below the site's header, 84 on computers: .de-tabs, style.css),
     so the tabs never jump down over what's below them — Top Favorites keeps its heading (owner, 20 Dec 2026). Until you scroll
     (mssSlim) there is no bar: then it's the header itself. */
  const slimAt = () => phoneMQ.matches ? 80 : 84;
  function onScroll() {
    const L = PG.el; if (!L || !L.isConnected) return;
    const hero = L.querySelector('.pf-hero'), tabs = L.querySelector('.pf-tabs'), mini = L.querySelector('.pf-mini');
    if (!hero || !tabs) return;
    const top = Math.max(0, document.getElementById('mainNav')?.getBoundingClientRect().bottom || 0), hb = hero.getBoundingClientRect();
    L.style.setProperty('--de-top', top + 'px');
    if (PG.gap == null || !L.classList.contains('is-scrolled') && scrollY < 4) PG.gap = tabs.getBoundingClientRect().top - hb.bottom;
    mssSlim(L, mini, hb.bottom + PG.gap <= top + (_mssSlimOn ? slimAt() : 9));
  }
  // the tab bar shows this tab; picked by the person while scrolled past the bar → back to the top of the tab
  function setTab(k, user) {
    const L = PG.el; if (!L) return;
    L.querySelectorAll('.pf-tabs [role=tab]').forEach(b => {
      const on = b.dataset.tab === String(k);
      b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
    });
    const hero = L.querySelector('.pf-hero'); if (!user || !hero) return;
    const top = Math.max(0, document.getElementById('mainNav')?.getBoundingClientRect().bottom || 0);
    const y = Math.ceil(hero.getBoundingClientRect().bottom + (PG.gap || 0) + scrollY - top - slimAt());
    if (scrollY > y) scrollTo({ top: Math.max(0, y), behavior: 'instant' });
  }

  /* ── Make it yours (your own profile, top of the Overview): what's left to personalise, one tap each.
     Each goes once it's done; ✕ hides them on this device. Nothing is forced — no setup wizard. ── */
  const promptKey = id => 'msf_pf_make_' + id;
  function promptsHTML() {
    const h = P.head; if (!h || !h.own) return '';
    const p = h.profile || {}, lay = layoutOf(p);
    try { if (localStorage.getItem(promptKey(p.id)) === '1') return ''; } catch {}
    const items = [
      ['photo', 'Add a photo', 'image', !!safeURL(p.avatar_url)],
      ['banner', 'Choose a backdrop', 'film', !!lay.banner],
      ['location', 'Add a location', 'mapPin', !!(p.location || '').trim()],
      ['favs', 'Pick your favourites', 'heart', Array.isArray(p.top_picks) && p.top_picks.length > 0],
      ['stats', 'Choose your stats', 'chart', Array.isArray(lay.stats) && lay.stats.length >= 3],
    ];
    const left = items.filter(x => !x[3]); if (!left.length) return '';
    const n = items.length - left.length;
    return `<section class="pf-make" aria-labelledby="pfMakeT">
      <div class="pf-make-t"><span class="pf-eyebrow">Make it yours</span><b id="pfMakeT">${n ? `${n} of ${items.length} done` : 'Personalise your profile'}</b>
        <span class="pf-make-bar" role="img" aria-label="${n} of ${items.length} done"><i style="width:${n / items.length * 100}%"></i></span></div>
      <div class="pf-make-chips">${left.map(([k, l, ic]) => k === 'photo' ? `<a class="pf-make-chip" href="settings.html#profile">${icon(ic, 14)}<span>${l}</span></a>`
        : `<button type="button" class="pf-make-chip" data-pfmake="${k}">${icon(ic, 14)}<span>${l}</span></button>`).join('')}</div>
      <button type="button" class="pf-make-x" data-pfmake="hide" aria-label="Hide these suggestions" title="Hide">${icon('x', 16)}</button></section>`;
  }
  function paintPrompts() {
    const box = document.getElementById('pfPrompts'); if (!box) return;
    box.innerHTML = promptsHTML();
    if (box.dataset.wired) return;
    box.dataset.wired = '1';
    box.addEventListener('click', ev => {
      const b = ev.target.closest('[data-pfmake]'); if (!b) return;
      const k = b.dataset.pfmake;
      if (k === 'hide') { try { localStorage.setItem(promptKey(P.head?.profile?.id), '1'); } catch {} box.innerHTML = ''; return; }
      if (k === 'banner') editBanner();
      else if (k === 'location') location.href = 'settings.html#profile/setLocation';
      else if (k === 'stats') editStats();
      else if (k === 'favs') { if (O()) rank('top_picks'); else if (typeof openAddModal === 'function') openAddModal(); }
    });
  }

  // While it loads: the same header with sample text, masked into placeholders (mssSkeleton). own: the page is yours
  function headSkel(actions, own) {
    const h = { profile: {}, entries: [], lists: 0, diary: 0 };
    return `${own ? '' : '<div class="tv-crumb mss-crumb" aria-hidden="true"><span>Back</span><span>/</span><span>Display name</span></div>'}
      <header class="tv-hero tp-hero pf-hero"><div class="tv-hero-main">
        <div class="tv-poster pf-poster"></div>
        <div class="tv-hero-txt"><h1 class="tv-title pf-name">Display name</h1><p class="tv-facts pf-facts"><span>@username · Member since 2026</span></p>
          <p class="pf-loc"><span>Somewhere nice</span></p>
          <div class="pf-social"><span>11 followers · 11 following · 11 friends</span></div>
          ${actions ? `<div class="tv-acts tp-acts pf-acts">${actions}</div>` : ''}</div>
        <div class="tp-scores pf-scores">${own ? '' : `<span class="tp-mine pf-match">${ringPct(80, 'l')}<small data-skel-keep>Taste match</small></span>`}${tilesHTML(h).replace(/<small>/g, '<small data-skel-keep>')}</div>
      </div><div class="pf-ph">${tilesHTML(h)}</div></header>`;
  }

  /* ══ The Overview ══ */
  const SECTIONS = {
    top_picks:    { title: 'Top Favorites', cat: null },
    fav_movies:   { title: 'Movies',    cat: 'movies',   one: 'movie', many: 'movies' },
    fav_tv:       { title: 'TV Shows',  cat: 'tv',       one: 'show', many: 'shows' },
    fav_anime:    { title: 'Anime',     cat: 'anime',    one: 'anime', many: 'anime' },
    fav_cartoons: { title: 'Cartoons',  cat: 'cartoons', one: 'cartoon', many: 'cartoons' },
    // Actors and Actresses are split by TMDB's gender (owner, 17 Nov 2026): the search only offers men for Actors (gender 2)
    // and women for Actresses (gender 1). Actresses is kept in profile_layout.fav_actresses (inLayout) — no database update needed.
    fav_actors:   { title: 'Actors',    people: 'Acting',    gender: 2, one: 'actor', many: 'actors' },
    fav_actresses:{ title: 'Actresses', people: 'Acting',    gender: 1, one: 'actress', many: 'actresses', inLayout: true },
    fav_directors:{ title: 'Directors', people: 'Directing', one: 'director', many: 'directors' },
    // Seasons, Episodes & Characters (owner, 27 Nov 2026 — testers' feedback): their own section above Favorite People (149; moved up 28 Nov)
    fav_seasons:   { title: 'Seasons',    moment: 'season',    one: 'season',    many: 'seasons',    ic: 'layers' },
    fav_episodes:  { title: 'Episodes',   moment: 'episode',   one: 'episode',   many: 'episodes',   ic: 'episodes' },
    fav_characters:{ title: 'Characters', moment: 'character', one: 'character', many: 'characters', ic: 'user' },
  };
  const T5 = ['fav_movies', 'fav_tv', 'fav_anime', 'fav_cartoons', 'fav_actors', 'fav_actresses', 'fav_directors', 'fav_seasons', 'fav_episodes', 'fav_characters'];
  const O = () => P.ov;
  const byId = id => mssSeasonById(O().entries, id);   // ("<show id>~s1": one season of an anthology)
  const idsOf = key => (Array.isArray(O().profile?.[key]) ? O().profile[key] : []).filter(id => byId(id)).slice(0, MAX);
  // a list as stored: its own column, or (inLayout) a key inside profile_layout
  const rawOf = key => SECTIONS[key]?.inLayout ? layoutOf(O().profile)[key] : O().profile?.[key];
  // people, seasons, episodes and characters are saved as objects (titles as entry ids)
  const VALID = { season: x => Number(x.tv) && Number(x.s) > 0 && x.show, episode: x => Number(x.tv) && Number(x.s) > 0 && Number(x.e) > 0 && x.show, character: x => x.name && x.title };
  const isObj = key => !!(SECTIONS[key].people || SECTIONS[key].moment);
  const peopleOf = key => { const sec = SECTIONS[key], ok = sec.people ? (x => Number(x.id) && x.name) : VALID[sec.moment];
    return (Array.isArray(rawOf(key)) ? rawOf(key) : []).filter(x => x && ok(x)).slice(0, MAX); };
  const itemsOf = key => isObj(key) ? peopleOf(key) : idsOf(key).map(byId);
  const yearOf = e => e && e.year ? String(e.year).slice(0, 4) : '';
  const rankBadge = r => `<span class="cg-rank-badge ${r === 1 ? 'cg-rank-1' : r === 2 ? 'cg-rank-2' : r === 3 ? 'cg-rank-3' : 'cg-rank-other'}" aria-hidden="true">${r}</span>`;

  function overview(el, ctx) {
    if (!el) return;
    P.ov = { el, ...ctx, profile: ctx.profile || {} };
    goalKeepUp(P.ov);
    draw();
    const at = P.ov, shows = [...new Set(['top_picks', 'fav_tv', 'fav_anime', 'fav_cartoons'].flatMap(itemsOf).map(e => e._show).filter(Boolean))];   // their seasons' posters
    if (shows.length) mssLoadSeasonPosters(shows).then(got => { if (got && P.ov === at) draw(); }, () => {});
  }
  function draw() {
    const o = O(); if (!o) return;
    // Top Favorites beside the side column; Top 5 by category under both, the full width (four panels need the room)
    // Top 5 titles (Movies, TV, Anime, Cartoons), then the people (Actors, Actresses, Directors) in their own section under it
    const fav = favHTML(), keys = t5Keys(), t5 = top5HTML(keys.filter(k => !SECTIONS[k].people && !SECTIONS[k].moment), 'pfT5Rail', 'Top 5', 'Favorite Titles'),
      t5p = top5HTML(keys.filter(k => SECTIONS[k].people), 'pfT5PRail', 'Top 5', 'Favorite People'),
      t5m = top5HTML(keys.filter(k => SECTIONS[k].moment), 'pfT5MRail', 'Top 5', 'Seasons, Episodes & Characters');
    o.el.innerHTML = `${o.editable ? '<div class="rwd-box" id="pfRewind"></div>' : ''}<div class="pf-ov">
      <div class="pf-main">${fav || (t5 || o.editable ? '' : mssEmpty({ compact: true, art: 'watched', title: 'Nothing picked yet', text: 'No favourites on show here. Yet.' }))}</div>
      <aside class="pf-side" aria-label="Library and ratings">${libraryHTML()}${MSSCurve.html(o.entries, { user: o.editable ? null : o.user })}${identityHTML()}</aside>
      ${t5 ? `<div class="pf-t5-wrap">${t5}</div>` : ''}
      ${t5m ? `<div class="pf-t5-wrap pf-t5p-wrap pf-t5m-wrap">${t5m}</div>` : ''}
      ${t5p ? `<div class="pf-t5-wrap pf-t5p-wrap">${t5p}</div>` : ''}
      <div class="pf-goal-wrap">${goalHTML()}</div>
    </div>`;
    if (o.editable && typeof MSSRewindDoor !== 'undefined') MSSRewindDoor.fill(document.getElementById('pfRewind'), { uid: o.profile?.id, entries: o.entries });   // the yearly Rewind, while it's open
    favWire(); paintFavArt();
    if (typeof mssPaintLogo === 'function') o.el.querySelectorAll('[data-fav]').forEach(t => mssPaintLogo(t.querySelector('.pf-fav-title'), byId(t.dataset.fav)));   // the titles' name artwork
    t5Wire('pfT5Rail'); t5Wire('pfT5PRail'); t5Wire('pfT5MRail');
    paintChars(document.querySelector('#pfT5MRail [data-t5="fav_characters"]'), el => itemsOf('fav_characters')[+el.dataset.cpk]);
    requestAnimationFrame(balance);
  }
  // two columns (computers): the favourite tiles grow a little (up to 160px in all) so they end with the side column,
  // and Top 5 by category starts under both without a gap
  function balance() {
    const o = O(); if (!o) return;
    const favs = o.el.querySelector('.pf-favs, .pf-fx'), main = o.el.querySelector('.pf-main'), side = o.el.querySelector('.pf-side');
    if (!favs || !main || !side) return;
    favs.style.removeProperty('--pf-grow');
    if (getComputedStyle(o.el.querySelector('.pf-ov')).gridTemplateColumns.split(' ').length < 2) return;
    // (One card: its list can be taller than the picture at first, so what grew is measured and topped up)
    const fx = favs.matches('.pf-fx'), max = fx ? (favs.matches('.pf-pc, .pf-hc') ? 560 : 360) : 160; let grow = 0;
    for (let i = 0; i < (fx ? 4 : 1); i++) {
      const S = side.getBoundingClientRect(), gap = Math.round(fx ? S.bottom - favs.getBoundingClientRect().bottom : S.height - main.getBoundingClientRect().height); if (!gap || (gap < 0 && !grow)) break;
      grow = Math.max(0, Math.min(max, grow + gap)); favs.style.setProperty('--pf-grow', grow + 'px');
    }
  }
  let balT = null;
  addEventListener('resize', () => { clearTimeout(balT); balT = setTimeout(balance, 150); });
  const secHead = (eyebrow, title, key, extra = '') => `<div class="pf-sec-h"><div class="pf-sec-t"><span class="pf-eyebrow">${esc(eyebrow)}</span><h2>${esc(title)}</h2></div>
    ${extra}${key && O().editable ? `<button type="button" class="pf-link" onclick="MSSProfile.rank('${key}')">${icon('edit', 13)} Edit</button>` : ''}</div>`;

  /* ── Top Favorites ── */
  function favHTML() {
    const o = O(), list = itemsOf('top_picks');
    if (!list.length) {
      if (!o.editable) return '';
      return `<section class="pf-sec">${secHead('Handpicked', 'Top Favorites')}
        <button type="button" class="pf-empty-row" onclick="MSSProfile.rank('top_picks')"><span class="pf-empty-plus">${icon('plus', 16)}</span>
          <span><b>Pick your Top 5 favourites</b><small>Any movie, show, anime or cartoon you’ve watched — #1 gets the biggest spot</small></span></button></section>`;
    }
    const n = list.length, d = favDesign(o);
    const body = d === 'tiles' ? `<div class="pf-favs is-n${n}">${list.map((e, i) => favTile(e, i, n)).join('')}</div>` : FAV_HTML[d](list, n);
    const look = o.editable ? `<button type="button" class="pf-link pf-link-look" onclick="MSSProfile.favLook()">${icon('layers', 13)} Design</button>` : '';
    return `<section class="pf-sec">${secHead('Handpicked', 'Top Favorites', 'top_picks', look)}${body}</section>`;
  }
  /* How their Top Favorites look (owner, 24 Dec 2026): profile_layout.fav, chosen with Design next to Edit; none → the tiles.
     Everyone who opens the profile sees the owner's choice; Home keeps the tiles.
       spotlight  one big backdrop at a time, the posters pick which     (framed on its own: favsp / favspph)
       posters    a poster card each, #1 in gold
       hand       the posters fanned out like playing cards, over #1's blurred backdrop
       card       one card: #1's backdrop, the others a ranked list      (framed on its own: favcd / favcdph) */
  const FAV_LOOKS = [['tiles', 'Tiles', 'A backdrop each, #1 the biggest'], ['spotlight', 'Spotlight', 'One big backdrop at a time — tap a poster to switch'],
    ['posters', 'Poster cards', 'A poster card each, #1 in gold'], ['hand', 'Hand of cards', 'Your posters fanned out like playing cards'], ['card', 'One card', '#1’s backdrop, then the rest as a list']];
  const FAV_FRAME = { tiles: 'fav', spotlight: 'favsp', card: 'favcd', hand: 'fav' };   // which framing its backdrops use (MSSBackdrop.pos)
  const favDesign = o => { const d = o?.design || layoutOf(o?.profile).fav; return FAV_LOOKS.some(x => x[0] === d) ? d : 'tiles'; };
  const favOpen = (e, r) => { const sv = liveScore(e); return `onclick="MSSProfile._open(${attrJSON(e.id)})" aria-label="#${r} ${esc(e.title)}${sv != null ? ', ' + Number(sv).toFixed(2) : ''}"`; };
  const favRank = r => rankBadge(r).replace('cg-rank-badge', 'cg-rank-badge pf-fav-rank');
  const favSub = e => `<span class="pf-fx-sub">${esc([mssTypeOf(e.cat, isMovie(e)).label, yearOf(e)].filter(Boolean).join(' · '))}</span>`;
  const favChips = e => mssFavChipsHTML(e, 'lp-favs lib-pod-favs pf-fx-favs');
  // a backdrop with the title's name, details and score on it (Spotlight's pictures, One card's #1)
  const favHero = (e, r, cls, attrs = '') => { const sv = liveScore(e);
    return `<button type="button" class="pf-fx-hero st-dark ${cls}" data-fav="${esc(e.id)}" ${attrs} ${favOpen(e, r)}>
      <span class="pf-fav-bg" aria-hidden="true"></span><span class="pf-fx-shade" aria-hidden="true"></span>${favRank(r)}
      <span class="pf-fx-tx"><span class="pf-fav-title" translate="no">${esc(e.title)}</span>${favSub(e)}${favChips(e)}</span>
      ${sv != null ? `<span class="pf-fx-ring" aria-hidden="true">${MSSViews.ring(sv, '', e.status === 'dropped')}</span>` : ''}</button>`; };
  // Hand of cards: where each card sits, in card widths from the middle (computer, phone) and how far it's turned
  const HAND = { 1: [[0, 0, 0]], 2: [[-.56, -.56, -4], [.56, .56, 4]], 3: [[0, 0, 0], [-.98, -.72, -7], [.98, .72, 7]],
    4: [[-.5, -.4, -3], [-1.42, -1.02, -10], [.5, .4, 3], [1.42, 1.02, 10]], 5: [[0, 0, 0], [-.98, -.68, -7], [.98, .68, 7], [-1.84, -1.18, -14], [1.84, 1.18, 14]] };
  const FAV_HTML = {
    spotlight: (list, n) => { const at = Math.max(0, list.findIndex(e => e.id === O().on));
      return `<div class="pf-fx pf-sp is-n${n}" data-pv-box><div class="pf-sp-main">${list.map((e, i) => favHero(e, i + 1, `pf-sp-s${i === at ? ' is-on' : ''}`, i === at ? '' : 'inert')).join('')}</div>
        ${n > 1 ? `<div class="pf-sp-row" role="group" aria-label="Show another favourite">${list.map((e, i) => `<button type="button" class="pf-sp-p" data-sp="${i}" aria-pressed="${i === at}" aria-label="#${i + 1} ${esc(e.title)}">${posterHTML(e, '', '92px')}<span class="pf-sp-n" aria-hidden="true">${i + 1}</span></button>`).join('')}</div>` : ''}</div>`; },
    posters: (list, n) => `<div class="pf-fx pf-pc is-n${n}">${list.map((e, i) => { const sv = liveScore(e);
      return `<button type="button" class="pf-pc-c is-r${i + 1}" ${favOpen(e, i + 1)}><span class="pf-pc-p"><span class="pf-pc-img">${posterHTML(e, 'big', '(max-width:700px) 45vw, 260px')}</span>${favRank(i + 1)}${sv != null ? mssScoreRing(sv, 'pf-pc-ring') : ''}</span>
        <span class="pf-pc-in"><b translate="no">${esc(e.title)}</b>${favSub(e)}${favChips(e)}</span></button>`; }).join('')}</div>`,
    hand: (list, n) => `<div class="pf-fx pf-hc is-n${n}" data-fav="${esc(list[0].id)}"><span class="pf-hc-art" aria-hidden="true"><span class="pf-fav-bg"></span></span>${list.map((e, i) => { const sv = liveScore(e), [x, p, t] = HAND[n][i];
      return `<button type="button" class="pf-hc-c is-r${i + 1}${x > .4 ? ' is-end' : ''}" style="--hx:${x};--hp:${p};--ht:${t}deg;--hy:${Math.round(x * x * 14)};z-index:${5 - i}" ${favOpen(e, i + 1)}>
        <span class="pf-hc-img">${posterHTML(e, 'big', '(max-width:700px) 30vw, 260px')}</span>
        <span class="pf-hc-f"><span class="pf-rk is-${i + 1}" aria-hidden="true">${i + 1}</span><span class="pf-hc-t"><b translate="no">${esc(e.title)}</b>${sv != null ? `<span class="pf-hc-s${mssTierCls(sv, { dropped: e.status === 'dropped' })}">★ ${Number(sv).toFixed(2)}</span>` : ''}</span></span></button>`; }).join('')}</div>`,
    card: (list, n) => `<div class="pf-fx pf-oc is-n${n}">${favHero(list[0], 1, 'pf-oc-1')}${n > 1 ? `<div class="pf-oc-l">${list.slice(1).map((e, i) => { const sv = liveScore(e), r = i + 2;
      return `<button type="button" class="pf-oc-r" ${favOpen(e, r)}><span class="pf-rk is-${r}" aria-hidden="true">${r}</span><span class="pf-oc-p">${posterHTML(e, '', '70px')}</span>
        <span class="pf-oc-tx"><b translate="no">${esc(e.title)}</b>${favSub(e)}${favChips(e)}</span>${sv != null ? mssScoreRing(sv, 'pf-oc-ring') : ''}</button>`; }).join('')}</div>` : ''}</div>`,
  };
  // Spotlight: a poster (or a swipe on the picture) brings its title up
  function favWire() {
    const box = O().el.querySelector('.pf-sp'); if (!box) return;
    const all = [...box.querySelectorAll('.pf-sp-s')], btns = [...box.querySelectorAll('.pf-sp-p')], main = box.querySelector('.pf-sp-main');
    const show = i => {
      all.forEach((s, k) => { s.classList.toggle('is-on', k === i); s.inert = k !== i; });
      btns.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
      if (O()) O().on = all[i].dataset.fav;                              // it stays up if the Overview is drawn again
    };
    btns.forEach((b, i) => b.addEventListener('click', () => show(i)));
    let x0 = null, y0 = 0;
    main.addEventListener('touchstart', ev => { x0 = ev.touches.length === 1 ? ev.touches[0].clientX : null; y0 = ev.touches[0].clientY; }, { passive: true });
    main.addEventListener('touchend', ev => {
      if (x0 == null || all.length < 2) return;
      const dx = ev.changedTouches[0].clientX - x0, dy = ev.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (ev.cancelable) ev.preventDefault();                            // a swipe isn't a tap on the title
      const fwd = (dx < 0) !== (document.documentElement.dir === 'rtl'), at = all.findIndex(s => s.classList.contains('is-on'));
      show((at + (fwd ? 1 : -1) + all.length) % all.length);
    });
  }
  /* Design: pick a look (saved at once, the page behind follows); under it, for a look with backdrops, each picture's own framing —
     the title's Edit page opens straight on it (goToDetail's frame) */
  let lookQ = Promise.resolve();
  async function favLook() {
    if (!O()?.editable) return;
    await mssLoadScript('js/panel.js');
    const h = MSSPanel.open({ size: 'S', kind: 'generic', title: 'Top Favorites design', subtitle: 'How they look on your profile, for everyone', body: '<div id="pfLook"></div>' });
    lookDraw();
    h.body.addEventListener('click', ev => {
      const b = ev.target.closest('[data-look]'); if (b) return lookSet(b.dataset.look);
      const f = ev.target.closest('[data-frame]'); if (!f) return;
      const e = itemsOf('top_picks')[+f.dataset.frame], key = FAV_FRAME[favDesign(O())] + (FAV_PH.matches && favDesign(O()) !== 'tiles' ? 'ph' : ''); if (!e) return;
      if (e._season) goToSeason(e._show, e._season, '', key === 'fav' && FAV_PH.matches ? 'favph' : key); else goToDetail(e.id, 'profile.html', '', key === 'fav' && FAV_PH.matches ? 'favph' : key);
    });
    h.body.addEventListener('keydown', ev => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ev.key], b = step && ev.target.closest('[data-look]'); if (!b) return;
      ev.preventDefault();
      const i = FAV_LOOKS.findIndex(x => x[0] === b.dataset.look); lookSet(FAV_LOOKS[(i + step + FAV_LOOKS.length) % FAV_LOOKS.length][0]);
    });
  }
  const LOOK_PIC = { tiles: '<rect x="1" y="1" width="41" height="25" rx="3"/><rect x="45" y="1" width="20" height="25" rx="3"/><rect x="1" y="29" width="20" height="14" rx="3"/><rect x="23" y="29" width="20" height="14" rx="3"/><rect x="45" y="29" width="20" height="14" rx="3"/>',
    spotlight: '<rect x="1" y="1" width="64" height="42" rx="4" opacity=".45"/><rect x="25" y="26" width="8" height="13" rx="1.5"/><rect x="35" y="28" width="7" height="11" rx="1.5"/><rect x="44" y="28" width="7" height="11" rx="1.5"/><rect x="53" y="28" width="7" height="11" rx="1.5"/>',
    posters: [1, 14, 27, 40, 53].map((x, i) => `<rect x="${x}" y="6" width="11.5" height="20" rx="2"/><rect x="${x}" y="28" width="11.5" height="9" rx="2" opacity=".45"/>`).join(''),
    hand: '<g opacity=".45"><rect x="7" y="13" width="17" height="26" rx="2.5" transform="rotate(-16 15 26)"/><rect x="42" y="13" width="17" height="26" rx="2.5" transform="rotate(16 51 26)"/></g><g opacity=".7"><rect x="15" y="9" width="17" height="28" rx="2.5" transform="rotate(-8 23 23)"/><rect x="34" y="9" width="17" height="28" rx="2.5" transform="rotate(8 43 23)"/></g><rect x="23" y="4" width="20" height="34" rx="3"/>',
    card: '<rect x="1" y="1" width="36" height="42" rx="4"/>' + [1, 12, 23, 34].map(y => `<rect x="41" y="${y}" width="6" height="9" rx="1.5"/><rect x="50" y="${y + 3}" width="15" height="3" rx="1.5" opacity=".45"/>`).join('') };
  function lookDraw(focus) {
    const box = document.getElementById('pfLook'); if (!box || !O()) return;
    const now = favDesign(O()), list = itemsOf('top_picks'), framed = now === 'card' ? list.slice(0, 1) : now === 'posters' || now === 'hand' ? [] : list;
    box.innerHTML = `<div class="pf-look" role="radiogroup" aria-label="Design">${FAV_LOOKS.map(([k, l, d]) => `<button type="button" role="radio" class="mss-choice" data-look="${k}" aria-checked="${k === now}" tabindex="${k === now ? 0 : -1}">
        <svg class="pf-look-pic" viewBox="0 0 66 44" fill="currentColor" aria-hidden="true">${LOOK_PIC[k]}</svg><span class="mss-choice-t"><b>${l}</b><small>${d}</small></span></button>`).join('')}</div>
      ${framed.length ? `<h3 class="pf-ph-h">Adjust the backdrops</h3><div class="pf-ph-list">${framed.map((e, i) => `<button type="button" class="pf-go" data-frame="${i}"><span class="pf-look-po">${posterHTML(e, '', '40px')}</span>
        <span><b translate="no">${esc(e.title)}</b><small>Move or zoom its backdrop</small></span>${icon('chevright', 16)}</button>`).join('')}</div>` : '<p class="pf-muted pf-rk-note">This design shows posters, so there’s no backdrop to adjust.</p>'}`;
    if (focus) box.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
  }
  function lookSet(k) {
    const prof = O()?.profile; if (!prof || k === favDesign(O())) return;
    lookQ = lookQ.then(async () => {
      const before = layoutOf(prof), lay = { ...before }; if (k === 'tiles') delete lay.fav; else lay.fav = k;
      const saving = save('profile_layout', lay);
      draw(); lookDraw(true);                                            // at once, not after the save
      try { await saving; if (window._navUserProfile && window._navUserProfile !== prof) window._navUserProfile.profile_layout = lay; } catch { lookDraw(true); }
    });
  }
  function favTile(e, i, n) {
    const r = i + 1, sv = liveScore(e);      // the title and its favourites only: no type, year or genres (owner, 13 Dec 2026)
    const span = mssFavSpan(r, n);   // 1, 2, 3 or more: its own layout (config.js)
    return `<button type="button" class="pf-fav is-r${r}" style="--span:${span}" data-fav="${esc(e.id)}" onclick="MSSProfile._open(${attrJSON(e.id)})" aria-label="#${r} ${esc(e.title)}${sv != null ? ', ' + Number(sv).toFixed(2) : ''}">
      <span class="pf-fav-bg" data-bdkey="${esc(MSSBackdrop.key(e))}" aria-hidden="true"></span><span class="pf-fav-shade" aria-hidden="true"></span>
      ${rankBadge(r).replace('cg-rank-badge', 'cg-rank-badge pf-fav-rank')}
      <span class="fav-poster" aria-hidden="true">${posterHTML(e, '', r === 1 ? '(max-width:700px) 60px, 200px' : '130px')}</span>
      <span class="pf-fav-tx"><span class="pf-fav-title" translate="no">${esc(e.title)}</span>
        ${mssFavChipsHTML(e, 'lp-favs lib-pod-favs pf-fav-favs')}</span>
      ${sv != null ? `<span class="pf-fav-ring" aria-hidden="true">${MSSViews.ring(sv, r === 1 ? '' : 's', e.status === 'dropped')}</span>` : ''}
    </button>`;
  }
  // your Overview in a preview's own window (Adjust framing on the Edit page), so a tile has the size it has on your profile
  // (the two columns are evened out there too: balance) — only where no profile is on the page
  // design: which look to draw (the tile's own framing is the tiles', whatever the profile shows — Home uses it too)
  async function favPreview(doc, p, entries, id, design = 'tiles') {
    if (P.ov) return;
    P.ov = { el: doc.querySelector('[data-ov]'), profile: p, entries, editable: true, design, on: id };   // (drawn only: nothing is checked or saved)
    draw();
    await doc.fonts?.ready; balance();
    P.ov.el.querySelectorAll('[data-fav]').forEach(t => { if (t.dataset.fav !== id) return; (t.closest('[data-pv-box]') || t).dataset.pv = ''; const bg = t.querySelector('.pf-fav-bg'); bg.replaceWith(bg.cloneNode()); });   // (a copy: its saved framing arrives late and mustn't land on the one being framed)
    P.ov = null;
  }
  // the backdrop on every tile, phones too (owner, 27 Nov 2026); framed for the tile's shape: a phone's tiles have their own
  // framing ('favph' — Edit page › Adjust framing › Top Favorites on a phone), the desktop tile's until framed
  const FAV_PH = matchMedia('(max-width:700px)'), favT = () => (FAV_FRAME[favDesign(O())] || 'fav') + (FAV_PH.matches ? 'ph' : '');
  FAV_PH.addEventListener?.('change', () => O()?.el?.querySelectorAll('[data-fav]').forEach(tile => {
    const e = byId(tile.dataset.fav), bg = tile.querySelector('.pf-fav-bg.in:not(.is-poster)'); if (!e || !bg) return;
    bg.style.backgroundPosition = ''; bg.style.transform = ''; bg.style.transformOrigin = '';
    const st = MSSBackdrop.style(e, false, favT()); if (st) bg.style.cssText += ';' + st;
  }));
  function paintFavArt() {
    const t = favT();
    O().el.querySelectorAll('[data-fav]').forEach(tile => {
      const e = byId(tile.dataset.fav), bg = tile.querySelector('.pf-fav-bg'); if (!e || !bg) return;
      MSSBackdrop.url(e, tile.matches('.pf-hc') ? 'w780' : tile).then(u => {
        if (!u) { const pu = safeURL(e.poster_url); if (pu) { bg.style.backgroundImage = `url('${pu}')`; bg.classList.add('in', 'is-poster'); } return; }
        const im = new Image(); im.onload = () => { bg.style.backgroundImage = `url('${u}')`; bg.classList.add('in'); }; im.src = u;
        const st = MSSBackdrop.style(e, false, t); if (st) bg.setAttribute('style', st);   // its Top Favorites framing (Edit page → Adjust framing)
      }).catch(() => {});
    });
  }

  /* ── Top 5 by category ── */
  function t5Keys() {
    const o = O();
    return T5.filter(k => {
      const has = itemsOf(k).length;
      if (has) return true;
      if (!o.editable) return false;
      const c = SECTIONS[k].cat;
      return !c || o.entries.some(e => e.cat === c && (done(e) || e.status === 'watching' || e.status === 'paused'));
    });
  }
  // Favorite Titles and Favorite People look the same (owner, 19 Nov 2026 — back from the Library cards): up to four
  // ranked lists side by side, arrows for the rest; phones: one at a time, with tabs
  function top5HTML(keys, rid, eyebrow, title) {
    if (!keys.length) return '';
    const cols = Math.min(4, keys.length);   // as many side by side as there are (up to four)
    // phones: one category at a time, picked with the site's segmented toggle (pn-toggle), not pills (owner, 19 Nov 2026)
    const tabs = `<div class="pn-toggle pf-t5-tabs" role="tablist" aria-label="${esc(title)}">${keys.map((k, i) => `<button type="button" role="tab" class="pn-toggle-btn pf-t5-tab${i ? '' : ' active'}" data-t5go="${i}" aria-selected="${!i}">${esc(SECTIONS[k].title)}</button>`).join('')}</div>`;
    const arrows = keys.length > cols ? `<div class="pf-t5-nav"><button type="button" class="pf-arrow" data-t5dir="-1" aria-label="Previous categories" disabled>${icon('chevleft', 16)}</button><button type="button" class="pf-arrow" data-t5dir="1" aria-label="More categories">${icon('chevright', 16)}</button></div>` : '';
    return `<section class="pf-sec pf-t5-sec">${secHead(eyebrow, title, null, arrows)}${tabs}
      <div class="pf-t5-rail is-c${cols}" id="${rid}" tabindex="-1" style="--pf-t5c:${cols}">${keys.map(t5Panel).join('')}</div></section>`;
  }
  function t5Panel(key) {
    const sec = SECTIONS[key], o = O(), list = itemsOf(key);
    const edit = o.editable ? `<button type="button" class="pf-t5-edit" onclick="MSSProfile.rank('${key}')" aria-label="Edit Top 5 ${esc(sec.title)}">${icon('edit', 14)}</button>` : '';
    const head = `<header class="pf-t5-h"><span class="pf-t5-k">Top 5</span><h3>${esc(sec.title)}</h3>${edit}</header>`;
    if (!list.length) return `<article class="pf-t5 is-empty" data-t5="${key}">${head}<div class="pf-t5-none">
        <span class="pf-t5-none-ic" aria-hidden="true">${icon(sec.ic || (sec.people ? 'users' : 'trophy'), 22)}</span>
        <b>Your top 5 ${esc(sec.title.toLowerCase())}</b><small>${sec.people ? `Search TMDB for the ${esc(sec.many)} you rate highest` : sec.moment ? `Pick from what you’ve watched, or search` : `Rank the ${esc(sec.many)} you love most`}</small>
        <button type="button" class="pf-btn-soft" onclick="MSSProfile.rank('${key}')">${icon('plus', 14)} Pick 5</button></div></article>`;
    return `<article class="pf-t5" data-t5="${key}">${head}<ol class="pf-t5-list">${list.map((x, i) => t5Row(key, x, i)).join('')}</ol></article>`;
  }
  // what a saved person / season / episode / character shows: picture, name, the line under it, where it opens
  const letter = n => `<span class="pf-t5-letter">${esc((String(n || '?').trim() || '?')[0])}</span>`;
  const charImg = c => okPhoto(c.photo) ? `<img src="${esc(okPhoto(c.photo))}" alt="" loading="lazy">` : letter(c.name);
  // a character still without its picture (or an anime one with only the voice actor's): looked up (mssCharacterPhoto, nav.js)
  const needsPhoto = c => !okPhoto(c.photo) || (!!c.anim && !c.art);
  const charIt = c => {
    const e = c.anim == null && O()?.entries?.find(y => Number(y.tmdb_id) === Number(c.tmdb));
    return { tmdb_id: c.tmdb, tmdb_type: c.type, title: c.title, year: '', animated: !!(c.anim || (e && (e.cat === 'anime' || e.cat === 'cartoons'))) };
  };
  // root's rows marked data-cp (a picker's choice) or data-cpk (a saved character): their pictures, as they arrive
  function paintChars(root, itemOf) {
    root?.querySelectorAll('[data-cp],[data-cpk]').forEach(el => {
      const c = itemOf(el); el.removeAttribute('data-cp'); el.removeAttribute('data-cpk');
      if (!c || !c.tmdb || !c.type || typeof mssCharacterPhoto !== 'function') return;
      mssCharacterPhoto(charIt(c), c.name).then(x => {
        if (!x?.photo || !okPhoto(x.photo)) return;
        c.photo = x.photo; c.art = !!x.isCharacterImage; if (!c.actor && x.actor) c.actor = x.actor;
        const box = el.querySelector('.pf-t5-img'); if (box) box.innerHTML = charImg(c);
      });
    });
  }
  const tmdbImg = path => `<img src="${IMG}w185${esc(path)}" alt="" loading="lazy">`;
  function bitsOf(key, x) {
    const m = SECTIONS[key].moment;
    if (SECTIONS[key].people) return { img: x.path ? tmdbImg(x.path) : letter(x.name), title: x.name, sub: x.known ? `Known for ${x.known}` : '', href: `person.html?id=${Number(x.id)}`, person: true };
    if (m === 'season') return { img: x.path ? tmdbImg(x.path) : letter(x.show), title: mssSeasonLabel(x.s, x.name), sub: [x.show, x.year].filter(Boolean).join(' · '),
      href: `season.html?show=${Number(x.tv)}&s=${Number(x.s)}` };
    if (m === 'episode') return { img: x.path ? tmdbImg(x.path) : letter(x.show), title: x.name || `Episode ${x.e}`, sub: `${x.show} · S${Number(x.s)} E${Number(x.e)}`,
      href: `episode.html?show=${Number(x.tv)}&s=${Number(x.s)}&e=${Number(x.e)}` };
    // the actor's photo, or AniList's character art for anime (owner, 27 Nov 2026), opening its title; a missing one is looked up
    return { img: charImg(x), title: mssCharName(x.name), sub: [x.title, x.actor].filter(Boolean).join(' · '), href: Number(x.tmdb) && (x.type === 'movie' || x.type === 'tv') ? `title.html?type=${x.type}&id=${Number(x.tmdb)}` : '', person: true };
  }
  // one ranked row: a title (poster, year, your score → its panel), or a person / season / episode / character (→ its page)
  function t5Row(key, x, i) {
    const r = i + 1, obj = isObj(key), b = obj ? bitsOf(key, x) : null;
    const img = obj ? b.img : posterHTML(x, r === 1 ? 'big' : '', r === 1 ? '64px' : '40px');
    const title = obj ? b.title : x.title, sub = obj ? b.sub : yearOf(x);
    const sv = obj ? null : liveScore(x);
    const act = obj ? (b.href ? `href="${b.href}"` : '') : `href="#" onclick="event.preventDefault();MSSProfile._open(${attrJSON(x.id)})"`;
    const tag = act ? 'a' : 'span';
    const cpk = SECTIONS[key].moment === 'character' && needsPhoto(x) ? ` data-cpk="${i}"` : '';
    return `<li class="pf-t5-row${r === 1 ? ' is-lead' : ''}"${cpk}><${tag} class="pf-t5-a" ${act} aria-label="#${r} ${esc(title)}">
      <span class="pf-rk is-${r}" aria-hidden="true">${r}</span>
      <span class="pf-t5-img${b?.person ? ' is-person' : ''}">${img}</span>
      <span class="pf-t5-tx"><b translate="no">${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>
      ${sv != null ? mssScoreRing(sv, 'pf-t5-ring') : ''}</${tag}></li>`;   // the score as the site's rating ring (owner, 19 Nov 2026)
  }
  // four side by side (one on phones), slide for the rest: arrows on a computer, swipe + tabs on a phone
  function t5Wire(rid) {
    const rail = document.getElementById(rid); if (!rail) return;
    const sec = rail.closest('.pf-t5-sec'), panels = [...rail.children];
    const step = () => { const a = panels[0], b = panels[1]; return a ? (b ? b.offsetLeft - a.offsetLeft : a.offsetWidth) : 0; };
    const sync = () => {
      const s = step() || 1, i = Math.round(Math.abs(rail.scrollLeft) / s), end = rail.scrollWidth - rail.clientWidth - 2;
      sec.querySelectorAll('[data-t5go]').forEach(t => { const on = +t.dataset.t5go === i; t.classList.toggle('active', on); t.setAttribute('aria-selected', on); });
      const prev = sec.querySelector('[data-t5dir="-1"]'), next = sec.querySelector('[data-t5dir="1"]');
      if (prev) prev.disabled = Math.abs(rail.scrollLeft) <= 2;
      if (next) next.disabled = Math.abs(rail.scrollLeft) >= end;
    };
    let t = null;
    rail.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(sync, 60); }, { passive: true });
    const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', dir = document.documentElement.dir === 'rtl' ? -1 : 1;
    sec.addEventListener('click', ev => {
      const go = ev.target.closest('[data-t5go]'); if (go) { rail.scrollTo({ left: dir * +go.dataset.t5go * step(), behavior: smooth }); return; }
      const d = ev.target.closest('[data-t5dir]'); if (d) { const per = phone() ? 1 : Number(getComputedStyle(rail).getPropertyValue('--pf-t5c')) || 4; rail.scrollBy({ left: dir * +d.dataset.t5dir * per * step(), behavior: smooth }); }
    });
    sync();
  }

  /* ── The side column ── */
  /* Year goal: Home's tracker (year-goal.js — the same goal, count and pace), at the end of the Overview, under everything
     (for now — owner, 11 Dec 2026; a redesign comes later). Only when a goal
     is set for this year: no goal, no card. Your own: Change, as on Home, and it keeps up when Home (another tab) changes it.
     Someone else's: their goal comes with their profile (home_layout — signed-in viewers; the Overview isn't drawn at all for a
     private account you can't see), counted from the same titles their Library shows. */
  let goalForm = false, goalWatch = false;
  const goalOf = o => o.editable ? MSSGoal.mine(window._navUser?.id) : MSSGoal.active(o.profile?.home_layout?.goal);
  function goalHTML() {
    const o = O(); if (!o || typeof MSSGoal === 'undefined') return '';
    const g = goalOf(o);
    if (!g) { goalForm = false; return ''; }
    const done = MSSGoal.count(o.entries), own = !!o.editable;
    return `<section class="pf-card pf-goal${goalForm ? ' is-editing' : ''}" aria-label="${esc(`Year goal: ${done} of ${g.n} titles finished in ${g.year}`)}">
      <div class="pf-card-h"><span class="pf-eyebrow">Year goal · ${g.year}</span>${own && !goalForm ? `<button type="button" class="pf-link" onclick="MSSProfile.goalEdit()" aria-label="${esc(`Change your goal for ${g.year}`)}">${icon('edit', 13)} Change</button>` : ''}</div>
      ${goalForm ? MSSGoal.form({ id: 'pfGoalN', value: g.n, save: 'MSSProfile.goalSave(this)', cancel: 'MSSProfile.goalEdit(false)' })
        : MSSGoal.body({ done, n: g.n, cls: 'pf-goal-in' })}
    </section>`;
  }
  // just the card, where it is (the rest of the Overview stays as it is)
  function goalPaint() {
    const o = O(), box = o?.el.querySelector('.pf-goal-wrap'); if (!box) return;
    box.innerHTML = goalHTML();
  }
  function goalEdit(on = true) {
    goalForm = on; goalPaint();
    const card = O()?.el.querySelector('.pf-goal');
    if (on) { const i = document.getElementById('pfGoalN'); i?.focus(); i?.select(); } else card?.querySelector('.pf-link')?.focus();
  }
  async function goalSave(form) {
    const n = MSSGoal.read(form), uid = window._navUser?.id;
    if (!uid || !isFinite(n) || n < 1) return;
    const r = await MSSGoal.save(uid, { year: MSSGoal.year(), n });
    goalEdit(false);
    showToast(r === 'error' ? 'Couldn’t save your goal — try again.' : 'Goal saved.', r === 'error' ? 'err' : undefined);
  }
  function goalKeepUp(o) {
    if (goalWatch || !o.editable || !window._navUser?.id || typeof MSSGoal === 'undefined') return;
    goalWatch = true;
    MSSGoal.watch(window._navUser.id, () => { if (O()?.editable && !goalForm) goalPaint(); });
  }
  function libraryHTML() {
    const es = O().entries || [];
    const cats = [['tv', 'TV Shows'], ['movies', 'Movies'], ['anime', 'Anime'], ['cartoons', 'Cartoons']].map(([c, l]) => {
      const all = es.filter(e => e.cat === c), w = all.filter(done).length;
      return { l, n: all.length, w, pct: all.length ? Math.round(w / all.length * 100) : 0 };
    }).filter(x => x.n);
    const watching = es.filter(e => e.status === 'watching' || e.status === 'paused').length, wl = es.filter(e => e.status === 'queue' || e.status === 'up_next').length, dr = es.filter(e => e.status === 'dropped').length;
    return `<section class="pf-card pf-lib" aria-label="Library">
      <div class="pf-card-h"><span class="pf-eyebrow">Library</span><b>${fmt(es.length)} ${es.length === 1 ? 'title' : 'titles'}</b></div>
      ${cats.length ? cats.map(x => `<div class="pf-lib-row"><div class="pf-lib-t"><span>${x.l}</span><small>${fmt(x.w)} of ${fmt(x.n)} watched</small></div>
        <div class="pf-bar" role="img" aria-label="${x.pct}% watched"><i style="width:${x.pct}%"></i></div></div>`).join('')
        : '<p class="pf-muted">Nothing in the library yet.</p>'}
      ${es.length ? `<div class="pf-lib-foot"><span><b>${fmt(watching)}</b> watching</span><span><b>${fmt(wl)}</b> on the watchlist</span>${dr ? `<span><b>${fmt(dr)}</b> dropped</span>` : ''}</div>` : ''}
    </section>`;
  }
  /* ── Entertainment identity: who they are as a viewer — worked out by mssIdentity (config.js), shared with the
     Export Studio's taste image. Under MSS_ID_MIN watched titles → no label yet. */
  const ID_MIN = MSS_ID_MIN;
  function identityOf(entries, me) {
    const pr = me ? null : MSSPeople.pro(O()?.user);
    return mssIdentity(entries, me ? 'you watch' : `${pr.they} ${pr.v('watch', 'watches')}`);
  }
  function identityHTML() {
    const o = O(), me = !!o.editable, id = identityOf(o.entries, me);
    const head = `<div class="pf-card-h"><span class="pf-eyebrow">Entertainment identity</span></div>`;
    if (!id.name) {
      return `<section class="pf-card pf-idn is-wait" aria-label="Entertainment identity">${head}
        <div class="pf-idn-main"><span class="pf-idn-emb" aria-hidden="true">${icon('sparkles', 24)}</span>
          <div class="pf-idn-tx"><b class="pf-idn-name">Taking shape</b><p class="pf-idn-why">${me ? 'Yours' : MSSPeople.pro(o.user).Theirs} appears after ${ID_MIN} watched titles — ${id.n} so far.</p></div></div>
        <span class="pf-idn-prog" role="img" aria-label="${id.n} of ${ID_MIN} watched titles"><i style="width:${Math.round(id.n / ID_MIN * 100)}%"></i></span></section>`;
    }
    const traits = [id.tone, id.lean].filter(Boolean);
    return `<section class="pf-card pf-idn" aria-label="Entertainment identity: ${esc(id.name)}">${head}
      <div class="pf-idn-main"><span class="pf-idn-emb" aria-hidden="true">${icon(id.icon, 24)}</span>
        <div class="pf-idn-tx"><b class="pf-idn-name">${esc(id.name)}</b><p class="pf-idn-why">${esc(id.why)}</p></div></div>
      ${id.tags.length ? `<ul class="pf-idn-tags" aria-label="${id.tags[0].avg != null ? 'Highest rated genres' : 'Top genres'}">${id.tags.map(t => `<li>${esc(t.g)} <b>${t.avg != null ? t.avg.toFixed(2) : `${t.pct}%`}</b></li>`).join('')}</ul>` : ''}
      ${traits.length ? `<p class="pf-idn-traits">${traits.map(esc).join('<span aria-hidden="true"> · </span>')}</p>` : ''}</section>`;
  }

  /* ══ Saving ══ */
  async function save(key, val) {
    const o = O() || {}, prof = o.profile || P.head?.profile;
    // Actresses lives inside profile_layout: save the whole layout with it changed
    if (SECTIONS[key]?.inLayout) {
      const lay = { ...layoutOf(prof), [key]: val };
      if (window._navUserProfile) window._navUserProfile.profile_layout = lay;
      return save('profile_layout', lay);
    }
    const before = prof[key];
    prof[key] = val;
    if (P.head && P.head.profile !== prof) P.head.profile[key] = val;
    try { await (o.save ? o.save(key, val) : updateProfile(window._navUser.id, { [key]: val })); }
    catch (err) {
      prof[key] = before;
      console.error(err);
      showToast(missingCol(err) ? (SECTIONS[key]?.moment ? NEED_149 : NEED_DB) : 'Couldn’t save — try again.', 'err');
      throw err;
    } finally { if (P.ov) draw(); paintPrompts(); }
  }

  /* ══ Ranking editor: Top Favorites and each Top 5 ══ */
  let R = null;   // { key, h }
  async function rank(key) {
    const sec = SECTIONS[key]; if (!sec || !O()?.editable) return;
    await mssLoadScript('js/panel.js');
    const title = key === 'top_picks' ? 'Top Favorites' : `Top 5 ${sec.title}`;
    R = { key };
    const h = MSSPanel.open({ size: 'S', kind: 'generic', title, subtitle: 'Drag to re-rank · tap one to replace it',
      body: '<div id="pfRankBody"></div>', onClose: () => { if (R && R.h === h) R = null; } });
    R.h = h;
    rankDraw();
  }
  function rankDraw() {
    const body = document.getElementById('pfRankBody'); if (!body || !R) return;
    const key = R.key, sec = SECTIONS[key], list = itemsOf(key), people = !!sec.people, obj = isObj(key);
    const row = (x, i) => {
      const b = obj ? bitsOf(key, x) : null;
      const title = obj ? b.title : x.title, sub = obj ? b.sub : [mssTypeOf(x.cat, isMovie(x)).label, yearOf(x)].filter(Boolean).join(' · ');
      const img = obj ? b.img : posterHTML(x, '', '58px');
      const sv = obj ? null : liveScore(x);
      return `<li class="pf-rk-row" data-i="${i}"${sec.moment === 'character' && needsPhoto(x) ? ` data-cpk="${i}"` : ''}>
        <span class="pf-rk-handle" data-drag="${i}" aria-hidden="true">${icon('grip', 16)}</span>
        <span class="pf-rk is-${i + 1}" aria-hidden="true">${i + 1}</span>
        <button type="button" class="pf-rk-main" data-replace="${i}" aria-label="Replace #${i + 1}, ${esc(title)}">
          <span class="pf-t5-img${b?.person ? ' is-person' : ''}">${img}</span><span class="pf-t5-tx"><b translate="no">${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>
          ${sv != null ? mssScoreRing(sv, 'pf-t5-ring') : ''}</button>
        <span class="pf-rk-moves"><button type="button" class="pf-rk-mv" data-up="${i}" aria-label="Move up"${i ? '' : ' disabled'}>${icon('chevup', 14)}</button><button type="button" class="pf-rk-mv" data-down="${i}" aria-label="Move down"${i < list.length - 1 ? '' : ' disabled'}>${icon('chevdown', 14)}</button></span>
        <button type="button" class="pf-rk-x" data-rm="${i}" aria-label="Remove ${esc(title)}">${icon('x', 14)}</button></li>`;
    };
    body.innerHTML = `<ol class="pf-rk-list" id="pfRkList">${list.map(row).join('')}</ol>
      ${list.length < MAX ? `<button type="button" class="pf-empty-row is-add" data-add="${list.length}"><span class="pf-empty-plus">${icon('plus', 16)}</span><span><b>Add #${list.length + 1}</b><small>${people ? `Suggestions, or search TMDB for ${sec.many}` : sec.moment ? `From what you’ve watched, or search` : `From the ${key === 'top_picks' ? 'titles' : sec.title.toLowerCase()} you’ve watched`}</small></span></button>` : ''}
      <p class="pf-muted pf-rk-note">${people || sec.moment ? `Pictures and names come from TMDB${sec.moment === 'character' ? ' (anime characters: AniList)' : ''}.` : 'Only titles you’ve watched or are watching can be picked.'} Changes save straight away.</p>`;
    if (sec.moment === 'character') paintChars(body, el => list[+el.dataset.cpk]);
    if (!R.wired) {
      R.wired = true;
      body.addEventListener('click', ev => {
        const b = ev.target.closest('[data-replace],[data-add],[data-rm],[data-up],[data-down]'); if (!b) return;
        const d = b.dataset, cur = itemsOf(R.key);
        if (d.rm != null) { cur.splice(+d.rm, 1); return commit(cur); }
        if (d.up != null || d.down != null) { const i = +(d.up ?? d.down), j = d.up != null ? i - 1 : i + 1; [cur[i], cur[j]] = [cur[j], cur[i]]; return commit(cur); }
        pick(R.key, +(d.replace ?? d.add));
      });
      body.addEventListener('pointerdown', dragStart);
    }
  }
  const cut = (v, n) => v == null || v === '' ? null : String(v).slice(0, n);
  // a character's picture: a TMDB photo or AniList's character art, nothing else
  const okPhoto = u => /^https:\/\/(image\.tmdb\.org\/t\/p\/|s4\.anilist\.co\/)[\w./-]+$/.test(String(u || '')) ? String(u).slice(0, 200) : null;
  const CLEAN = {
    season: x => ({ tv: Number(x.tv), show: cut(x.show, 120), s: Number(x.s), name: cut(x.name, 80), path: cut(x.path, 80), year: cut(x.year, 4) }),
    episode: x => ({ tv: Number(x.tv), show: cut(x.show, 120), s: Number(x.s), e: Number(x.e), name: cut(x.name, 120), path: cut(x.path, 80), year: cut(x.year, 4) }),
    character: x => ({ name: cut(x.name, 80), title: cut(x.title, 120), actor: cut(x.actor, 80), tmdb: Number(x.tmdb) || null, type: x.type === 'movie' || x.type === 'tv' ? x.type : null,
      photo: okPhoto(x.photo), anim: x.anim ? true : null, art: x.art ? true : null }),
  };
  const valueOf = (key, list) => SECTIONS[key].people ? list.map(x => ({ id: Number(x.id), name: x.name, path: x.path || null, known: x.known || null, ...(x.gender ? { gender: Number(x.gender) } : {}) }))
    : SECTIONS[key].moment ? list.map(CLEAN[SECTIONS[key].moment]) : list.map(x => x.id);
  async function commit(list) {
    const key = R?.key || pk?.key; if (!key) return;
    const saving = save(key, valueOf(key, list.slice(0, MAX)));
    rankDraw();                                        // the new order at once, not after the save (the row jumped back meanwhile)
    try { await saving; } catch {}
    rankDraw();
  }
  // drag a row by its handle to re-rank
  function dragStart(ev) {
    const hd = ev.target.closest('[data-drag]'); if (!hd) return;
    const li = hd.closest('.pf-rk-row'), from = +hd.dataset.drag;
    rowDrag(ev, li, [...li.parentElement.children], from, to => { const cur = itemsOf(R.key), [m] = cur.splice(from, 1); cur.splice(to, 0, m); commit(cur); });
  }
  /* One row of a list follows the finger (or mouse); the others make room, and nothing else moves: the handle is touch-action:none,
     so neither the panel's scrolling nor the phone sheet (panel.js sheetDrag) takes the touch. Held near the top or bottom edge
     of a long list, the panel scrolls. done(to) on letting go somewhere new. rows: the ones it can go between; from: its place. */
  function rowDrag(ev, li, rows, from, done) {
    if (ev.button > 0 || ev.isPrimary === false || li.classList.contains('is-drag')) return;
    ev.preventDefault();
    const id = ev.pointerId, box = li.closest('.lyr-body'), at = rows.map(r => ({ y: r.offsetTop, h: r.offsetHeight })), me = at[from], last = at[at.length - 1];
    const step = me.h + (at.length > 1 ? at[1].y - at[0].y - at[0].h : 0), y0 = ev.clientY, s0 = box?.scrollTop || 0;
    let y = y0, to = from, raf = 0;
    li.classList.add('is-drag');
    const place = () => {
      const dy = Math.max(at[0].y - me.y, Math.min(last.y + last.h - me.y - me.h, y - y0 + (box?.scrollTop || 0) - s0));
      li.style.transform = `translateY(${dy}px)`;
      // it takes a row's place once its edge is past that row's middle
      to = from;
      at.forEach((r, i) => { const mid = r.y + r.h / 2; if (i > from && me.y + dy + me.h > mid) to = Math.max(to, i); if (i < from && me.y + dy < mid) to = Math.min(to, i); });
      rows.forEach((r, i) => { if (r !== li) r.style.transform = i > from && i <= to ? `translateY(${-step}px)` : i < from && i >= to ? `translateY(${step}px)` : ''; });
    };
    const edge = () => {
      raf = requestAnimationFrame(edge);
      if (!box) return;
      const b = box.getBoundingClientRect(), v = y < b.top + 40 ? -7 : y > b.bottom - 40 ? 7 : 0, was = box.scrollTop;
      if (!v || y === y0) return;
      box.scrollTop += v;
      if (box.scrollTop !== was) place();
    };
    const move = e => { if (e.pointerId === id) { y = e.clientY; place(); } };
    const up = e => {
      if (e.pointerId !== id) return;
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      li.classList.remove('is-drag');
      rows.forEach(r => { r.style.transition = 'none'; r.style.transform = ''; });
      requestAnimationFrame(() => rows.forEach(r => { r.style.transition = ''; }));
      if (e.type === 'pointerup' && to !== from && li.isConnected) done(to);
    };
    addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    raf = requestAnimationFrame(edge);
  }

  /* ── Pickers: a title from your library, a person from TMDB, or a season / episode / character (a panel over the editor;
     Back returns to it). People, seasons, episodes and characters open on suggestions (js/fav-suggest.js), the search at
     the top finds anything else (owner, 27 Nov 2026). ── */
  let pk = null;
  const PICK_PAGE = 60;
  const SEARCH_MS = () => typeof MSS_SEARCH_MS !== 'undefined' ? MSS_SEARCH_MS : 300;
  const PEOPLE_KIND = { fav_actors: 'actors', fav_actresses: 'actresses', fav_directors: 'directors' };
  const PICK_PH = { season: 'Search your shows, or any show…', episode: 'Search your shows, or any show…', character: 'Search a character, or a title…' };
  const resBox = () => document.getElementById('pfPickRes');
  const hint = t => `<p class="pf-muted pf-pick-hint">${esc(t)}</p>`;
  const CHEV = () => `<span class="pf-pick-go" aria-hidden="true">${icon('chevright', 16)}</span>`;
  const ringOf = v => v != null ? mssScoreRing(v, 'pf-t5-ring') : '';
  // one row in a picker: picture, name, the line under it, and a score ring or › at the end
  const pickRow = (attr, img, title, sub, end = '', person = false) => `<li><button type="button" class="pf-person" ${attr}>
      <span class="pf-t5-img${person ? ' is-person' : ''}">${img}</span><span class="pf-t5-tx"><b translate="no">${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${end}</button></li>`;
  const pickGroup = (label, rows) => rows.length ? `<p class="pf-eyebrow pf-pick-eb">${esc(label)}</p><ul class="lyr-rows">${rows.join('')}</ul>` : '';
  const tmdbJSON = url => tmdbFetch(url).then(r => r.ok ? r.json() : null).catch(() => null);
  const myId = () => window._navUser?.id || null;

  async function pick(key, idx) {
    const sec = SECTIONS[key], people = !!sec.people, m = sec.moment;
    await mssLoadScript('js/panel.js');
    pk = { key, idx, limit: PICK_PAGE, hits: [], opts: [], stack: [], view: null };
    pQ = '';
    const at = pk;
    const h = MSSPanel.open({ size: 'S', kind: 'generic', title: idx < itemsOf(key).length ? `Replace #${idx + 1}` : `Pick #${idx + 1}`,
      subtitle: key === 'top_picks' ? 'Top Favorites' : `Top 5 ${sec.title}`,
      body: `<div class="lyr-search"><span class="lyr-search-ic" aria-hidden="true">${icon('search', 16)}</span>
          <input id="pfPickQ" class="lyr-field" type="search" placeholder="${people ? `Search ${sec.many} on TMDB…` : m ? PICK_PH[m] : 'Search your library…'}" aria-label="Search" autocomplete="off" spellcheck="false" enterkeyhint="search"></div>
        <div id="pfPickRes" class="${people || m ? 'pf-pick-res' : 'dp-grid'}"></div>`,
      onClose: () => { if (pk === at) pk = null; } });
    pk.h = h;
    const q = h.body.querySelector('#pfPickQ');
    q.addEventListener('input', () => { pk.limit = PICK_PAGE; people ? personSearch(q.value) : m ? momentSearch(q.value) : pickDraw(); });
    h.body.addEventListener('click', ev => {
      const t = ev.target.closest('[data-pick]'); if (t) return choose(t.dataset.pick);
      const mo = ev.target.closest('[data-mo]'); if (mo) return momentGo(+mo.dataset.mo);
      if (ev.target.closest('[data-moback]')) return momentBack();
      if (ev.target.closest('[data-more]')) { pk.limit += PICK_PAGE; pickDraw(); }
    });
    if (!h.isPage) q.focus();
    if (!people && !m) { mssLoadSeasonPosters(O().entries).then(got => { if (got && pk === at) pickDraw(); }, () => {}); return pickDraw(); }
    resBox().innerHTML = hint('Finding suggestions…');
    await mssLoadScript('js/fav-suggest.js');
    if (pk !== at || typeof MSSFavSuggest === 'undefined') { if (pk === at) resBox().innerHTML = hint(people ? 'Type a name to search TMDB.' : 'Search above.'); return; }
    people ? peopleSuggest() : momentRoot();
  }
  function pickDraw() {
    if (!pk) return;
    const sec = SECTIONS[pk.key], q = (document.getElementById('pfPickQ')?.value || '').trim().toLowerCase();
    const taken = new Set(idsOf(pk.key));
    // only titles you've watched or are watching — Watched first, best-rated first (as before)
    const PICKABLE = { completed: 0, ongoing: 0, watching: 1, paused: 1 };
    const list = mssSeasonCards(O().entries).filter(e => e.status in PICKABLE && (!sec.cat || e.cat === sec.cat) && !taken.has(e.id) && (!q || (e.title || '').toLowerCase().includes(q)))
      .sort((a, b) => PICKABLE[a.status] - PICKABLE[b.status] || (liveScore(b) || 0) - (liveScore(a) || 0));
    const shown = list.slice(0, pk.limit), box = resBox();
    box.innerHTML = list.length ? shown.map(e => `<button type="button" class="dp-item" data-pick="${esc(e.id)}">
        <span class="dp-poster">${posterHTML(e, 'big')}</span><span class="dp-name" translate="no">${esc(e.title)}</span>
        ${liveScore(e) != null ? `<span class="dp-score${mssTierCls(liveScore(e))}">★ ${Number(liveScore(e)).toFixed(2)}</span>` : ''}</button>`).join('')
      + (list.length > shown.length ? `<button type="button" class="dp-more" data-more>View more <span>(${list.length - shown.length} left)</span></button>` : '')
      : `<div class="dp-empty">${q ? `No titles match “${esc(q)}”.` : `No watched ${sec.cat ? esc(sec.title) : 'titles'} yet.`}</div>`;
  }

  /* People: suggestions under the search — "From your top titles" (one person from each of your best titles, up to 20),
     then "Popular picks" (well-known names) filling it up to 20. Saved on the device. Typing searches TMDB as before. */
  const knownLine = x => [x.known_for_department, (x.known_for || []).map(k => k.title || k.name).filter(Boolean)[0] || ''].filter(Boolean).join(' · ');
  const personRow = (x, sub) => pickRow(`data-pick="${Number(x.id)}"`, x.profile_path ? tmdbImg(x.profile_path) : letter(x.name), x.name, sub, '', true);
  async function peopleSuggest() {
    const at = pk, box = resBox(); if (!at) return;
    if (!at.sug) {
      box.innerHTML = hint('Finding suggestions…');
      at.sug = await MSSFavSuggest.people(PEOPLE_KIND[at.key], O().entries, peopleOf(at.key).map(x => x.id)).catch(() => ({ mine: [], popular: [] }));
    }
    if (pk !== at || pQ.trim().length >= 2) return;
    const { mine, popular } = at.sug;
    at.hits = [...mine, ...popular];
    box.innerHTML = at.hits.length ? pickGroup('From your top titles', mine.map(x => personRow(x, x.why))) + pickGroup('Popular picks', popular.map(x => personRow(x, knownLine(x))))
      : hint('Type a name to search TMDB.');
  }
  let pT = null, pQ = '';
  function personSearch(q) {
    clearTimeout(pT); pQ = q;
    pT = setTimeout(async () => {
      if (!pk) return;
      const box = resBox(), dept = SECTIONS[pk.key].people;
      if (q.trim().length < 2) return peopleSuggest();
      // Actors / Actresses by TMDB's gender — people without one are in both (mssGenderFits, nav.js)
      const hits = await mssPersonSearch(q, { dept, gender: SECTIONS[pk.key].gender, skip: peopleOf(pk.key).map(x => x.id) });
      if (!pk || pQ !== q) return;
      pk.hits = hits;
      box.innerHTML = hits.length ? `<ul class="lyr-rows">${hits.map(x => personRow(x, knownLine(x))).join('')}</ul>`
        : `<div class="dp-empty">${SECTIONS[pk.key].gender ? `No ${esc(SECTIONS[pk.key].many)} match` : 'No one matches'} “${esc(q.trim())}”.</div>`;
    }, SEARCH_MS());
  }
  async function choose(val) {
    if (!pk) return;
    const { key } = pk, people = !!SECTIONS[key].people;
    let item;
    if (people) {
      const x = pk.hits.find(h => String(h.id) === String(val)); if (!x) return;
      item = mssPersonItem(x);
    } else item = byId(val);
    place(item);
  }
  async function place(item) {
    if (!pk || !item) return;
    const { key, idx } = pk, cur = itemsOf(key);
    if (idx < cur.length) cur[idx] = item; else cur.push(item);
    pk.h.closeNow();
    if (!R) R = { key };
    await commit(cur);
  }

  /* Seasons, episodes, characters: a few steps inside the picker (a show → its seasons → its episodes), with Back.
     Each view is built with its own list of choices (opt), so a slow one can't mix up a newer one's rows. */
  const same = {
    season: (a, b) => Number(a.tv) === Number(b.tv) && Number(a.s) === Number(b.s),
    episode: (a, b) => Number(a.tv) === Number(b.tv) && Number(a.s) === Number(b.s) && Number(a.e) === Number(b.e),
    character: (a, b) => MSSFavSuggest.sameChar(a, b),
  };
  const isTaken = x => { const m = SECTIONS[pk.key].moment; return peopleOf(pk.key).some((y, i) => i !== pk.idx && same[m](x, y)); };
  async function momentShow(view, push) {
    const at = pk; if (!at) return;
    if (push && at.view) at.stack.push(at.view);
    at.view = view;
    const box = resBox(), opts = [], opt = o => (opts.push(o), opts.length - 1);
    box.innerHTML = hint('Loading…');
    let html;
    try { html = await view(opt); } catch { html = hint('Couldn’t load this — check your connection and try again.'); }
    if (pk !== at || at.view !== view) return;
    at.opts = opts;
    box.innerHTML = (at.stack.length ? `<button type="button" class="pf-pick-back" data-moback>${icon('chevleft', 14)} Back</button>` : '') + html;
    paintPick();
  }
  function momentBack() { if (pk?.stack.length) momentShow(pk.stack.pop(), false); }
  async function momentGo(i) {
    const o = pk?.opts[i]; if (!o) return;
    if (o.view) return momentShow(o.view, true);
    const item = typeof o.item === 'function' ? await o.item() : o.item;
    if (item && isTaken(item)) return showToast('That’s already in your Top 5.');
    place(item);
  }
  function momentRoot() {
    if (!pk) return;
    pk.stack = []; pk.view = null;
    momentShow(SECTIONS[pk.key].moment === 'character' ? charRoot : epRoot, false);
  }
  let mT = null;
  function momentSearch(q) {
    clearTimeout(mT);
    mT = setTimeout(() => {
      if (!pk || typeof MSSFavSuggest === 'undefined') return;
      if (!q.trim()) return momentRoot();
      pk.stack = []; pk.view = null;
      momentShow(SECTIONS[pk.key].moment === 'character' ? charSearch(q.trim()) : showSearch(q.trim()), false);
    }, SEARCH_MS());
  }

  // Seasons / Episodes: your highest-rated one of each show, then every show you've watched (tap → its seasons);
  // the Top 250 only when you haven't watched any shows (owner, 27 Nov 2026)
  async function epRoot(opt) {
    const kind = SECTIONS[pk.key].moment, es = O().entries;
    const rated = (await MSSFavSuggest.rated(myId(), es, kind)).slice(0, 20), shows = MSSFavSuggest.shows(es);
    let html = pickGroup('Your highest rated', rated.map(r => pickRow(`data-mo="${opt({ item: () => fillRated(r, kind) })}"`, posterHTML(r.e, '', '40px'),
      kind === 'season' ? `Season ${r.s}` : `S${r.s} E${r.n}`, r.e.title, ringOf(r.score))));
    html += pickGroup('Shows you’ve watched', shows.map(e => showRow(opt, e)));
    if (!rated.length && !shows.length) {
      const top = (await MSSFavSuggest.top(kind)).map(x => topItem(x, kind)).filter(x => !isTaken(x));
      html += top.length ? pickGroup('Popular picks · Top 250', top.map(x => pickRow(`data-mo="${opt({ item: x })}"`, x.path ? tmdbImg(x.path) : letter(x.show),
        kind === 'season' ? mssSeasonLabel(x.s, x.name) : x.name || `Episode ${x.e}`, kind === 'season' ? x.show : `${x.show} · S${x.s} E${x.e}`))) : '';
    }
    return html || hint('Search for a show above.');
  }
  const showRow = (opt, e) => pickRow(`data-mo="${opt({ view: seasonsView({ tv: e.tmdb_id, e }) })}"`, posterHTML(e, '', '40px'), e.title,
    (typeof mssMetaOf === 'function' && mssMetaOf(e).long) || yearOf(e), CHEV());
  const topItem = (x, kind) => ({ tv: x.show_id, show: x.show, s: x.s, ...(kind === 'episode' ? { e: x.n } : {}), name: x.name || null, path: x.poster || x.show_poster || null, year: (x.air || '').slice(0, 4) });
  // a rated row only knows its numbers: the name and poster are looked up when you pick it
  async function fillRated(r, kind) {
    const show = { tv: r.e.tmdb_id }, d = await MSSFavSuggest.seasons(show);
    const sn = d?.list.find(x => x.s === r.s), base = { tv: r.e.tmdb_id, show: d?.show || r.e.title, s: r.s, path: sn?.path || d?.path || null, year: sn?.year || null };
    if (kind === 'season') return { ...base, name: sn?.name || null };
    const eps = await MSSFavSuggest.episodes(show, r.s), ep = eps?.list.find(x => x.n === r.n);
    return { ...base, e: r.n, name: ep?.name || null, year: ep?.year || base.year };
  }
  const seasonsView = show => async opt => {
    const kind = SECTIONS[pk.key].moment, d = await MSSFavSuggest.seasons(show, myId());
    if (!d) return hint('Couldn’t load this show’s seasons — try again.');
    const rows = d.list.map(x => {
      const sub = [x.year, x.eps ? `${x.eps} episodes` : ''].filter(Boolean).join(' · '), img = x.path ? tmdbImg(x.path) : letter(d.show);
      if (kind === 'episode') return pickRow(`data-mo="${opt({ view: episodesView(show, x, d) })}"`, img, mssSeasonLabel(x.s, x.name), sub, CHEV());
      const item = { tv: show.tv, show: d.show, s: x.s, name: x.name, path: x.path, year: x.year };
      return isTaken(item) ? '' : pickRow(`data-mo="${opt({ item })}"`, img, mssSeasonLabel(x.s, x.name), sub, ringOf(x.score));
    }).filter(Boolean);
    return pickGroup(d.show + (show.e ? ' · what you’ve watched' : ''), rows) || hint('No seasons to pick here.');
  };
  const episodesView = (show, sn, d) => async opt => {
    const r = await MSSFavSuggest.episodes(show, sn.s, myId());
    if (!r) return hint('Couldn’t load this season’s episodes — try again.');
    const rows = r.list.map(x => {
      const item = { tv: show.tv, show: d.show, s: sn.s, e: x.n, name: x.name, path: sn.path || r.path || d.path, year: x.year };
      return isTaken(item) ? '' : pickRow(`data-mo="${opt({ item })}"`, `<span class="pf-t5-letter">${x.n}</span>`, x.name || `Episode ${x.n}`, `S${sn.s} E${x.n}${x.year ? ' · ' + x.year : ''}`, ringOf(x.score));
    }).filter(Boolean);
    return pickGroup(`${d.show} · ${mssSeasonLabel(sn.s, sn.name)}`, rows) || hint('No episodes to pick here.');
  };
  // search: your shows first, then any show on TMDB
  const showSearch = q => async opt => {
    const n = MSSFavSuggest.norm, ql = n(q), es = O().entries;
    const mine = es.filter(e => e.tmdb_id && !isMovie(e) && n(e.title).includes(ql)).slice(0, 12);
    let html = pickGroup('Your shows', mine.map(e => showRow(opt, e)));
    const d = await tmdbJSON(`${TMDB_BASE}/search/tv?query=${encodeURIComponent(q)}&language=en-US&include_adult=false&page=1`);
    const have = new Set(mine.map(e => Number(e.tmdb_id)));
    const more = (d?.results || []).filter(x => !have.has(Number(x.id))).slice(0, 12);
    html += pickGroup('More shows', more.map(x => {
      const e = es.find(y => Number(y.tmdb_id) === Number(x.id) && !isMovie(y));   // in your library, not watched yet
      return pickRow(`data-mo="${opt({ view: seasonsView({ tv: x.id, e }) })}"`, x.poster_path ? tmdbImg(x.poster_path) : letter(x.name), x.name, (x.first_air_date || '').slice(0, 4), CHEV());
    }));
    return html || hint(`No shows match “${q}”.`);
  };

  // Characters: the favourite characters you picked when rating titles, then the main character of each of your best titles;
  // a fixed list of famous ones only when your library has none. Each with the actor's photo — AniList's character art for
  // anime (owner, 27 Nov 2026), filled in as it arrives (paintChars).
  const charRow = (opt, c) => { const i = opt({ item: c });
    return pickRow(`data-mo="${i}"${needsPhoto(c) ? ` data-cp="${i}"` : ''}`, charImg(c), c.name, [c.title, c.actor].filter(Boolean).join(' · '), '', true); };
  const paintPick = () => paintChars(resBox(), el => pk?.opts[+el.dataset.cp]?.item);
  async function charRoot(opt) {
    const at = pk, es = O().entries;
    const fav = MSSFavSuggest.favourites(es).filter(c => !isTaken(c));
    at.known = fav.slice();
    let html = pickGroup('Your favourite characters', fav.slice(0, 20).map(c => charRow(opt, c)));
    // the main characters of your best titles take a moment the first time: they fill in under the rest
    if (es.some(e => e.tmdb_id)) {
      html += `<div id="pfPickMore">${hint('Finding characters from your top titles…')}</div>`;
      MSSFavSuggest.fromTop(es).then(list => {
        const box = document.getElementById('pfPickMore'); if (!box || pk !== at) return;
        const top = list.filter(c => !isTaken(c) && !at.known.some(k => MSSFavSuggest.sameChar(k, c)) && at.known.push(c));
        box.outerHTML = pickGroup('From your top titles', top.map(c => charRow(opt, c))) || (fav.length ? '' : hint('Search a character, or a title to see its characters.'));
        paintPick();
      }).catch(() => document.getElementById('pfPickMore')?.remove());
    } else html += pickGroup('Popular picks', MSSFavSuggest.POPULAR_CHARACTERS.filter(c => !isTaken(c)).map(c => charRow(opt, c)));
    return html;
  }
  // search: the characters above by name or title, your titles (tap → their characters), then any title on TMDB
  const charSearch = q => async opt => {
    const n = MSSFavSuggest.norm, ql = n(q), es = O().entries;
    const known = [...(pk.known || MSSFavSuggest.favourites(es)), ...MSSFavSuggest.POPULAR_CHARACTERS]
      .filter((c, i, a) => a.findIndex(x => MSSFavSuggest.sameChar(x, c)) === i && !isTaken(c) && (n(c.name).includes(ql) || n(c.title).includes(ql)));
    let html = pickGroup('Characters', known.slice(0, 12).map(c => charRow(opt, c)));
    const mine = es.filter(e => e.tmdb_id && n(e.title).includes(ql)).slice(0, 8);
    const go = (type, id, title, anim) => opt({ view: castView({ type, id, title, anim }) });
    html += pickGroup('Your titles', mine.map(e => pickRow(`data-mo="${go(e.tmdb_type === 'movie' || isMovie(e) ? 'movie' : 'tv', e.tmdb_id, e.title, e.cat === 'anime' || e.cat === 'cartoons')}"`, posterHTML(e, '', '40px'), e.title, 'See its characters', CHEV())));
    const have = new Set(mine.map(e => Number(e.tmdb_id)));
    const more = (await _tmdbSearch(q, 10)).filter(r => !have.has(Number(r.id))).slice(0, 8);
    html += pickGroup('More titles', more.map(r => { const t = r.title || r.name;
      return pickRow(`data-mo="${go(r.media_type, r.id, t, (r.genre_ids || []).includes(16))}"`, r.poster_path ? tmdbImg(r.poster_path) : letter(t), t, [(r.release_date || r.first_air_date || '').slice(0, 4), 'See its characters'].filter(Boolean).join(' · '), CHEV()); }));
    return html || hint(`Nothing matches “${q}”.`);
  };
  const castView = t => async opt => {
    const list = (await MSSFavSuggest.cast(t.type, t.id, t.title, t.anim)).filter(c => !isTaken(c));
    return pickGroup(t.title, list.map(c => charRow(opt, c))) || hint('TMDB lists no characters for this title.');
  };

  /* ══ Your photo and header (tap your photo). Everything you write about yourself is in Settings › My Profile, where Edit profile goes ══ */
  async function editPhoto() {
    const p = P.head?.profile; if (!p) return;
    await mssLoadScript('js/panel.js');
    const h = MSSPanel.open({ size: 'S', fit: true, kind: 'generic', title: 'Photo and header', subtitle: 'Changes save straight away', body: '<div class="pf-ph-ed" id="pfPhEd"></div>',
      footer: { primary: { label: 'Done', onClick: x => x.close() } } });
    photoDraw();
    h.body.addEventListener('click', ev => {
      const g = ev.target.closest('[data-go]'); if (g) ({ upload: uploadPhoto, poster: posterPhoto, adjust: adjustPhoto, remove: removePhoto, banner: editBanner, stats: editStats })[g.dataset.go](g);
      const sh = ev.target.closest('[data-shape]'); if (sh) setShape(sh.dataset.shape);
    });
  }
  function photoDraw() {
    const box = document.getElementById('pfPhEd'), p = P.head?.profile; if (!box || !p) return;
    const b = layoutOf(p).banner, has = !!safeURL(p.avatar_url), bu = mssBannerURL(p, b, 'w300');
    const act = (k, ic, t, cls = '') => `<button type="button" class="pf-ph-act${cls}" data-go="${k}">${icon(ic, 17)}<span>${t}</span></button>`;
    const go = (k, ic, t, d, o = {}) => `<button type="button" class="pf-go" data-go="${k}"><span class="pf-go-thumb${o.pic ? '' : ' is-ic'}"${o.pic ? ` style="background-image:url('${esc(o.pic)}')"` : ''}>${o.pic ? '' : icon(ic, 17)}</span>
      <span><b>${t}</b><small>${d}</small></span>${icon('chevright', 16)}</button>`;
    box.innerHTML = `<div class="pf-ph-top">${photoPosterHTML(p)}
        <div class="pf-ph-shape"><b id="pfPhShapeL">Show my photo as</b>
          <div class="mss-choices" role="radiogroup" aria-labelledby="pfPhShapeL">${[['poster', 'Poster', 'Tall'], ['circle', 'Circle', 'Round']].map(([k, l, d]) =>
            `<button type="button" role="radio" class="mss-choice" aria-checked="${photoShape(p) === k}" data-shape="${k}"><span class="mss-choice-pic${k === 'circle' ? ' is-circle' : ''}" aria-hidden="true"></span><span class="mss-choice-t"><b>${l}</b><small>${d}</small></span></button>`).join('')}</div></div></div>
      <h3 class="pf-ph-h">Photo</h3>
      <div class="pf-ph-acts">${act('upload', 'image', 'Upload a photo')}${act('poster', 'film', 'Choose a poster')}${mssPhotoPic(p) ? act('adjust', 'edit', 'Adjust') : ''}${has ? act('remove', 'trash', 'Remove', ' is-danger') : ''}</div>
      <h3 class="pf-ph-h">Header</h3>
      <div class="pf-ph-list">${go('banner', 'image', 'Backdrop', b && bu ? esc(b.title || 'Chosen') : 'Your #1 favourite’s', { pic: bu })}
        ${go('stats', 'chart', 'Stats', statKeys(p).map(label).join(' · '))}</div>`;
  }
  // Poster / Circle: saved at once (the header behind follows); the switch only moves once it's saved
  async function setShape(shape) {
    const p = P.head?.profile; if (!p || photoShape(p) === shape) return;
    const lay = { ...layoutOf(p) };
    if (shape === 'circle') lay.photo = 'circle'; else delete lay.photo;
    try { await saveLayout(lay); } catch { return; }
    photoDraw();
    document.querySelector(`#pfPhEd [data-shape="${shape}"]`)?.focus({ preventScroll: true });
    showToast(shape === 'circle' ? 'Your photo shows as a circle' : 'Your photo shows as a poster');
  }
  // a photo from your device, a title's poster (the site's picker in poster mode), or the framings you have — all end in
  // Adjust photo (avatar-upload.js); the header and this panel's photo follow
  const photoSaved = { onSaved: (url, row) => {
    const p = P.head?.profile; if (!p) return;
    p.avatar_url = url; if (row) p.profile_layout = row.profile_layout;
    header(P.head.el, P.head); photoDraw();
  } };
  async function uploadPhoto() {
    await mssLoadScript('js/avatar-upload.js');
    MSSAvatarUpload.pick(photoSaved);
  }
  async function removePhoto(btn) {
    const p = P.head.profile, uid = window._navUser?.id || p.id;
    if (!(await showConfirm({ title: 'Remove your profile photo?', message: 'Your picture is deleted, and your profile goes back to showing your initial. This can’t be undone.', confirmText: 'Remove', iconName: 'trash' }))) return;
    btn.disabled = true;
    const { pic, ...lay } = layoutOf(p);
    try { const row = await updateProfile(uid, { avatar_url: null, ...(pic ? { profile_layout: lay } : {}) });
      Object.assign(p, { avatar_url: null, profile_layout: row.profile_layout });
      if (window._navUserProfile) { Object.assign(window._navUserProfile, { avatar_url: null, profile_layout: row.profile_layout }); _shellUserPaint(window._navUserProfile); }
      mssAvatarTidy(uid, null).catch(() => {});
      header(P.head.el, P.head); photoDraw(); showToast('Profile photo removed');
    } catch (err) { console.error(err); btn.disabled = false; showToast('Couldn’t remove your photo. Try again.', 'err'); }
  }
  async function posterPhoto() {
    await mssLoadScript('js/backdrop-picker.js');
    MSSBackdropPicker.photo(photoSaved);
  }
  async function adjustPhoto() {
    await mssLoadScript('js/avatar-upload.js');
    MSSAvatarUpload.adjust(photoSaved);
  }
  /* ── Profile backdrop: the site's backdrop picker (backdrop-picker.js) — search a title → its backdrops →
     Adjust framing → Save; the header behind follows as you pick ── */
  async function editBanner() {
    const p = P.head?.profile; if (!p) return;
    await Promise.all([mssLoadScript('js/backdrop-picker.js'), mssLoadScript('js/share-card.js')]);   // Adjust framing has the share card's place too
    const cur = layoutOf(p).banner || null;
    const follow = sel => { const page = P.head?.el; if (!page) return; if (sel) paintBanner(page, p, null, { url: MSSBackdropPicker.url(sel), pos: sel.pos }); else paintBanner(page, p, P.head.entries); };
    MSSBackdropPicker.open({ title: 'Profile backdrop', subtitle: 'Your own picture, or any movie or show’s backdrop', upload: true,
      current: cur, saveLabel: 'Save backdrop', resetLabel: 'Use default',
      emptyText: 'Showing your #1 Top Favorite’s backdrop. Upload your own picture, or search for any title to use one of its backdrops.',
      preview: (box, sel) => {
        if (!box.firstChild) box.innerHTML = heroPv(p, HERO_PV.desk);
        const mini = box.firstElementChild, k = box.clientWidth / HERO_PV.desk.w;
        mini.style.transform = `scale(${k})`; box.style.height = Math.round(HERO_PV.desk.h * k) + 'px';
        if (sel) paintBanner(mini, p, null, { url: MSSBackdropPicker.url(sel), pos: sel.pos }, true); else paintBanner(mini, p, P.head.entries, null, true);
        follow(sel);
      },
      framing: {
        targets: sel => { const D = HERO_PV.desk, M = HERO_PV.phone;
          return { desk: { label: 'Profile banner', short: 'Profile banner', where: 'The banner across the top of your profile — on a computer or tablet', device: 'desk', aspect: D.w / D.h, views: () => [headView(p, 'desk')] },
            phone: { label: 'Profile banner', short: 'Profile banner', where: 'The banner across the top of your profile — on a phone', device: 'phone', aspect: M.w / M.h, views: () => [headView(p, 'phone')] },
            ...(sel.up ? {} : { card: MSSShareCard.frameTarget(sel.path, p) }) }; },     // your own picture is for the header only
        live: all => { const bg = P.head?.el.querySelector('.pf-hero .tv-hero-bg'); if (bg) MSSBdTools.paint(bg, all[phoneMQ.matches ? 'phone' : 'desk']); },
      },
      onSave: async sel => {
        const uid = window._navUser?.id || p.id, banner = await MSSBackdropPicker.saveBanner(uid, sel); if (!banner) throw new Error('refused');
        await saveLayout({ ...layoutOf(p), banner });
        mssAvatarTidy(uid, banner.up, 'banner').catch(() => {});
        showToast('Backdrop saved');
      },
      onReset: async () => {
        const lay = { ...layoutOf(p) }; delete lay.banner;
        await saveLayout(lay);
        mssAvatarTidy(window._navUser?.id || p.id, null, 'banner').catch(() => {});
        showToast('Back to your #1 favourite’s backdrop');
      },
      onClose: () => { if (P.head) header(P.head.el, P.head); photoDraw(); } });
  }
  // the header's backdrop right now (the Showcase's "Use my profile backdrop" follows it): { url, own (your own upload) } | null
  const currentBackdrop = () => P.head ? bannerURL(P.head.profile || {}, P.head.entries) : Promise.resolve(null);
  async function saveLayout(lay) {
    const p = P.head.profile, before = p.profile_layout;
    p.profile_layout = lay;
    try { await updateProfile(window._navUser?.id || p.id, { profile_layout: lay }); }
    catch (err) { p.profile_layout = before; showToast(missingCol(err) ? NEED_DB : 'Couldn’t save — try again.', 'err'); throw err; }
    if (P.ov) { P.ov.profile.profile_layout = lay; }
    if (window._navUserProfile) window._navUserProfile.profile_layout = lay;
    if (typeof _dmYouDrop === 'function') _dmYouDrop();          // the You menu's card: your new backdrop / stats
    header(P.head.el, P.head);
  }

  /* ── Profile stats: tick 3–6, drag to order, live preview ── */
  let S = null;   // { order: [all keys], on: Set, start }
  async function editStats() {
    const p = P.head?.profile; if (!p) return;
    await mssLoadScript('js/panel.js');
    const chosen = statKeys(p);
    S = { order: [...chosen, ...STATS.map(x => x[0]).filter(k => !chosen.includes(k))], on: new Set(chosen), time: timeOf(p) };
    S.start = JSON.stringify([chosen, S.time]);
    const h = MSSPanel.open({ size: 'S', kind: 'generic', title: 'Profile stats', subtitle: 'Choose what shows in your header',
      body: '<div id="pfStBody"></div>',
      footer: { secondary: [{ label: 'Reset', onClick: () => { S.order = [...DEF_STATS, ...STATS.map(x => x[0]).filter(k => !DEF_STATS.includes(k))]; S.on = new Set(DEF_STATS); statsDraw(); } }],
        primary: { label: 'Save', onClick: statsSave } },
      dirty: () => !!S && JSON.stringify([chosenNow(), S.time]) !== S.start,
      onClose: () => { S = null; } });
    S.h = h;
    h.body.addEventListener('change', ev => {
      const c = ev.target.closest('[data-stk]'); if (!c) return;
      if (c.checked && S.on.size >= 6) { c.checked = false; showToast('Up to 6 — untick one first.'); return; }
      if (!c.checked && S.on.size <= 3) { c.checked = true; showToast('Keep at least 3.'); return; }
      c.checked ? S.on.add(c.dataset.stk) : S.on.delete(c.dataset.stk);
      // a newly ticked one joins the end of the chosen ones
      S.order = [...S.order.filter(k => S.on.has(k)), ...S.order.filter(k => !S.on.has(k))];
      statsDraw();
    });
    h.body.addEventListener('click', ev => { const t = ev.target.closest('[data-time]'); if (t && S) { S.time = t.dataset.time; statsDraw(); h.body.querySelector(`[data-time="${S.time}"]`)?.focus(); } });
    h.body.addEventListener('pointerdown', statsDrag);
    statsDraw();
  }
  const chosenNow = () => S.order.filter(k => S.on.has(k));
  function statsDraw() {
    const body = document.getElementById('pfStBody'); if (!body || !S) return;
    const ch = chosenNow();
    S.vals = statValues(P.head.entries, { lists: P.head.lists, diary: P.head.diary, time: S.time });
    const total = (st => (st.movieMins || 0) + (st.epMins || 0))(computeStats(P.head.entries || []));
    body.innerHTML = `<h3 class="lyr-sec-h">Preview</h3><div class="pf-st-pv">${statsHTML(ch, S.vals)}</div>
      <h3 class="lyr-sec-h">Statistics <small>${ch.length} of 6 chosen · at least 3</small></h3>
      <ul class="pf-st-list" id="pfStList">${S.order.map((k, i) => { const d = STATS.find(x => x[0] === k), on = S.on.has(k);
        return `<li class="pf-st-row${on ? ' is-on' : ''}" data-k="${k}">
          <label class="pf-st-l"><input type="checkbox" data-stk="${k}"${on ? ' checked' : ''}${!on && ch.length >= 6 ? ' aria-disabled="true"' : ''}><span class="sf-check-mark" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>
            <span class="pf-st-tx"><b>${esc(d[1])}</b><small>${esc(d[2])}</small></span></label>
          <span class="pf-st-v">${esc(S.vals[k])}</span>
          ${on ? `<span class="pf-rk-handle" data-sdrag="${i}" aria-hidden="true">${icon('grip', 16)}</span>` : '<span class="pf-rk-handle is-off" aria-hidden="true"></span>'}</li>`; }).join('')}</ul>
      <p class="pf-muted">Drag the ticked ones to order them. Values count the same way as everywhere in MSF.</p>
      <h3 class="lyr-sec-h" id="pfStTimeH">Show times as <small>Movie time · Episode time · Total time</small></h3>
      <div class="mss-choices pf-st-time" role="radiogroup" aria-labelledby="pfStTimeH">${[['hours', 'Hours', 'Every minute, in hours', fmt(Math.round(total / 60)) + 'h'], ['span', 'Days and months', 'Years · months · days', span(total)]].map(([k, l, d, ex]) =>
        `<button type="button" role="radio" class="mss-choice" aria-checked="${S.time === k}" data-time="${k}"><span class="mss-choice-v">${esc(ex)}</span><span class="mss-choice-t"><b>${l}</b><small>${d}</small></span></button>`).join('')}</div>
      <h3 class="lyr-sec-h">Always shown</h3>
      <div class="pf-st-lock">${icon('lock', 14)} Followers · Following · Friends · Member since</div>`;
    S.h.setPrimary({ disabled: ch.length < 3 || JSON.stringify([ch, S.time]) === S.start });
  }
  function statsDrag(ev) {
    const hd = ev.target.closest('[data-sdrag]'); if (!hd) return;
    const li = hd.closest('.pf-st-row'), from = S.order.indexOf(li.dataset.k);
    rowDrag(ev, li, [...li.parentElement.children].slice(0, chosenNow().length), from, to => {
      if (!S) return;
      const [k] = S.order.splice(from, 1); S.order.splice(to, 0, k);
      statsDraw();
    });
  }
  async function statsSave(h) {
    const lay = { ...layoutOf(P.head.profile), stats: chosenNow() };
    if (S.time === 'span') lay.time = 'span'; else delete lay.time;
    await saveLayout(lay);
    S = null; h.closeNow();
    photoDraw();
    showToast('Profile stats saved');
  }

  // Loading skeleton for the Overview (profile.html, profile-view.html)
  if (typeof mssSkeleton !== 'undefined') mssSkeleton.define('overview', () => {
    const tile = (r, cls) => `<div class="pf-fav is-r${r}${cls || ''}" style="--span:${r === 1 ? 4 : 2}"><span class="pf-fav-tx"><span class="pf-fav-title">Sample title</span></span></div>`;
    const panel = t => `<article class="pf-t5"><header class="pf-t5-h"><span class="pf-t5-k" data-skel-keep>Top 5</span><h3 data-skel-keep>${t}</h3></header><ol class="pf-t5-list">${[1, 2, 3, 4, 5].map(r => `<li class="pf-t5-row${r === 1 ? ' is-lead' : ''}"><span class="pf-t5-a"><span class="pf-rk is-${r}">${r}</span><span class="pf-t5-img"></span><span class="pf-t5-tx"><b>Sample title</b><small>2024</small></span></span></li>`).join('')}</ol></article>`;
    return `<div class="pf-ov"><div class="pf-main"><section class="pf-sec"><div class="pf-sec-h"><div class="pf-sec-t"><span class="pf-eyebrow" data-skel-keep>Handpicked</span><h2 data-skel-keep>Top Favorites</h2></div></div>
      <div class="pf-favs is-n5">${[1, 2, 3, 4, 5].map(r => tile(r)).join('')}</div></section></div>
      <aside class="pf-side"><section class="pf-card pf-lib"><div class="pf-card-h"><span class="pf-eyebrow" data-skel-keep>Library</span><b>120 titles</b></div>${['TV Shows', 'Movies', 'Anime', 'Cartoons'].map(l => `<div class="pf-lib-row"><div class="pf-lib-t"><span data-skel-keep>${l}</span><small>12 of 20 watched</small></div><div class="pf-bar"><i style="width:60%"></i></div></div>`).join('')}</section>
      <section class="pf-card" style="height:170px"></section></aside>
      <div class="pf-t5-wrap"><section class="pf-sec pf-t5-sec"><div class="pf-sec-h"><div class="pf-sec-t"><span class="pf-eyebrow" data-skel-keep>Top 5</span><h2 data-skel-keep>Favorite Titles</h2></div></div>
      <div class="pf-t5-rail">${['Movies', 'TV Shows', 'Anime', 'Cartoons'].map(panel).join('')}</div></section></div></div>`;
  });

  return { header, favPreview, headView, refreshStats, overview, headSkel, page, tabsHTML, setTab, tabCount, currentBackdrop, editPhoto, editBanner, editStats, rank, favLook, statValues, statKeys, STATS, goalEdit, goalSave,
    statLabel: label, bannerURL, timeOf,
    _open: id => O()?.openEntry && O().openEntry(id) };
})();
