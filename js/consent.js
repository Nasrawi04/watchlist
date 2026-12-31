/* ══════════════════════════════════════════════════════════════════════
   consent.js — cookies & browser storage: your choices (Cookie Policy: cookies.html)
   Loaded FIRST on every page (before splash.js / i18n.js), so nothing optional is saved before
   you've said yes.

   Kinds of storage (the Cookie Policy describes each in plain words; the names live only here):
     necessary  always on: signing in, security, age checks, finishing what you asked for,
                settings you change on purpose (theme, language…), messages you've already closed
     prefs      optional "Remember my choices": recent searches, views, sorts, drafts, layouts
     speed      optional "Faster pages": copies of TMDB answers, posters and summaries on this device, and your library (msf-store.js, IndexedDB)
     outside    optional "Extra sources": AniList when you search, the wsrv.nl image helper for exports
   sessionStorage (gone when the tab closes) is always necessary: it carries what you opened between pages.

   Until you choose, the optional kinds are OFF: their keys aren't written (setItem quietly does nothing),
   and AniList / wsrv.nl aren't contacted. Turning a kind off deletes what it had saved.

   ADDING A NEW localStorage KEY? Put it in RULES below — an unlisted key counts as "prefs" (optional)
   and warns in the console — and add it to the table in cookies.html (docs/legal/README.md).

   MSSConsent.allows(kind) · .allowsKey(key) · .open() (the choices popup) · .choice() · .set({prefs, speed, outside})
   MSF_LEGAL: the current version (date) of each legal page. Change one → update docs/legal/README.md.
     terms changes   → every member is asked to agree again (nav.js, _navTermsCheck)
     cookies changes → everyone sees the cookie banner again (only when the kinds or their meaning change)
     notice          → an important change that needs no new agreement: members who joined before `on` see it once, as a small
                       note at the bottom (nav.js, _navPolicyNotice). Write a new one, with a new `on` date, for each such change
══════════════════════════════════════════════════════════════════════ */

/* The old address (public launch, msf-v314): nasrawi04.github.io/watchlist/… opens the same page on myscreenfolio.com.
   First thing on every page (this file loads first), before anything is read or saved on the old address.
   Signing in, settings and the installed app belong to an address, so members sign in once more on the new one. */
if (location.hostname === 'nasrawi04.github.io')
  location.replace('https://myscreenfolio.com/' + location.pathname.replace(/^\/watchlist\/?/, '') + location.search + location.hash);
const MSF_LEGAL = { terms: '2026-11-19', privacy: '2026-12-31', cookies: '2026-11-19', email: 'myscreenfolio@gmail.com',
  notice: { on: '2026-12-21', page: 'guidelines.html', title: 'Our policies, made clearer',
    text: 'New pages for our Community Guidelines and Copyright, and our Terms now say that ratings are members’ opinions. The rules themselves haven’t changed.' } };

const MSSConsent = (() => {
  const KEY = 'msf_consent', KINDS = ['prefs', 'speed', 'outside'];
  // [pattern, kind] — first match wins; strings match exactly, RegExps by pattern
  const RULES = [
    // necessary — signing in and security
    [/^sb-.*-auth-token/, 'necessary'], [/^lswt-/, 'necessary'] /* Supabase's own can-I-store test */, ['mss_remember', 'necessary'], ['msf_accounts', 'necessary'], [KEY, 'necessary'],
    [/^msf_pub_/, 'necessary'], [/^mss_age_/, 'necessary'], ['msf_pending_deletes', 'necessary'], ['mss_data_at', 'necessary'],
    // necessary — settings you change on purpose
    ['wl-theme', 'necessary'], ['msf_events', 'necessary'], ['msf_event_mine', 'necessary'], ['msf_event_paint', 'necessary'], ['msf_event_preview', 'necessary'], ['msf_event_skins', 'necessary'], [/^msf_secret_seen_/, 'necessary'], ['mss_lang', 'necessary'], ['mss_notif_popups', 'necessary'], ['mss_wtw_region', 'necessary'],
    ['msf_ep_spoilers', 'necessary'], ['mss_screensaver', 'necessary'], [/^msf_not_interested_/, 'necessary'] /* until sql/136 runs */, [/^msf_rec_prefs_/, 'necessary'] /* until sql/148 runs */,
    [/^msf_watch_priority_/, 'necessary'] /* Watchlist priority, until sql/144 runs */,
    // necessary — one-time messages you've already seen, and checks that run at most every few minutes / once a day
    ['msf_guest_intro', 'necessary'], [/^mss_welcomed_/, 'necessary'], [/^mss_member_seen_/, 'necessary'], [/^msf_year_seen_/, 'necessary'], [/^msf_artvis_/, 'necessary'] /* Art & Visuals' one-week popup: answered */, ['mss_pick_asked', 'necessary'],
    [/^msf_otd_n:/, 'necessary'], [/^msf_rewind_(n|hide)_/, 'necessary'] /* the Rewind: told once, closed on Home */, ['mss_notif_popped', 'necessary'], ['msf_msg_tip_hidden', 'necessary'], [/^msf_pf_make_/, 'necessary'],
    [/^mss_ava_tidy_/, 'necessary'], ['mss_tmdb_tidy', 'necessary'], ['mss_fin_chk', 'necessary'], ['mss_ach_sync', 'necessary'], ['mss_mn_rem', 'necessary'],
    // prefs — remembered to save you time
    [/^mss_recent_search:/, 'prefs'], ['mss_create_recent', 'prefs'], ['mss_emoji_use', 'prefs'], [/^msf_note_draft_/, 'prefs'],
    [/^msf_sort_defaults_/, 'prefs'], [/^msf_list_view_/, 'prefs'], [/^msf_list_bd_/, 'prefs'], [/^pv_view_/, 'prefs'], ['rt_view', 'prefs'],
    ['mss_ep_mode', 'prefs'], [/^mss_notif_display_/, 'prefs'], ['msf_export_prefs', 'prefs'], ['msf_export_recent', 'prefs'],
    ['mss_card_prefs', 'prefs'], ['mss_card_priv', 'prefs'], [/^msf_diary_/, 'prefs'], [/^mss_onboarding_/, 'prefs'],
    [/^msf_home_layout_/, 'prefs'], [/^msf_pinned_note_/, 'prefs'], ['mss_spot_turn', 'prefs'], ['mss_browse_q_v2', 'prefs'],
    // speed — copies kept so pages open faster
    [/^msf_home_friends_/, 'speed'], [/^msf_friends_/, 'speed'], [/^msf_you_card_/, 'speed'], [/^msf_notif_/, 'speed'], ['mss_shell_sum', 'speed'], ['mss_ep_seasons_v3', 'speed'], ['mss_browse_prov_v3', 'speed'], ['mss_top_eps_v2', 'speed'], ['mss_up_seasons_v1', 'speed'], ['mss_back_v1', 'speed'], ['mss_recs_v4', 'speed'],
    ['mss_tmdb_posters_v1', 'speed'], ['mss_season_posters_v1', 'speed'], ['mss_explore_posters_v1', 'speed'], ['mss_anilist_genres_v1', 'speed'], ['mss_cast_v3', 'speed'], ['mss_fav_people_v1', 'speed'],
    [/^mss_skel_/, 'speed'], ['msf_showcase', 'speed'], ['msf_wall', 'speed'], [/^msf_bd_/, 'speed'],
    ['msf_export_thumbs', 'speed'], ['mss_tv_season_v1', 'speed'], ['mss_movie_release_v1', 'speed'], [/^msf_dl_full_/, 'speed'],
  ];
  const warned = new Set();
  function kindOf(k) {
    for (const [p, kind] of RULES) if (typeof p === 'string' ? p === k : p.test(k)) return kind;
    if (!warned.has(k)) { warned.add(k); console.warn(`MSSConsent: "${k}" isn’t listed in js/consent.js — treated as optional (prefs). Add it there and describe it in cookies.html.`); }
    return 'prefs';
  }

  let ls = null;
  try { ls = window.localStorage; } catch {}
  const rawSet = Storage.prototype.setItem;
  function read() {
    try { const c = JSON.parse(ls.getItem(KEY) || 'null'); return c && c.v === MSF_LEGAL.cookies ? c : null; } catch { return null; }
  }
  let state = read();
  const allows = kind => kind === 'necessary' || !!state?.[kind];
  const allowsKey = k => allows(kindOf(String(k)));

  // The guard: optional localStorage keys are only written with your OK (sessionStorage is untouched)
  Storage.prototype.setItem = function (k, v) {
    if (ls && this === ls && !allowsKey(k)) return;
    return rawSet.call(this, k, v);
  };

  // Deletes what a kind you've turned off had saved (and the TMDB copies in Cache Storage, nav.js)
  function purge() {
    if (!ls) return;
    try { Object.keys(ls).forEach(k => { if (!allowsKey(k)) ls.removeItem(k); }); } catch {}
    if (!allows('speed') && 'caches' in window) caches.delete('tmdb-data-v1').catch(() => {});
    // …and every account's copy of its library (msf-store.js)
    if (!allows('speed') && indexedDB?.databases) indexedDB.databases().then(l => l.forEach(d => { if (/^msf-data-/.test(d.name || '')) indexedDB.deleteDatabase(d.name); })).catch(() => {});
  }

  function set(c) {
    state = { v: MSF_LEGAL.cookies, at: new Date().toISOString() };
    KINDS.forEach(k => { state[k] = !!c[k]; });
    try { rawSet.call(ls, KEY, JSON.stringify(state)); } catch {}
    purge();
    hideBanner();
    document.dispatchEvent(new CustomEvent('msf:consent', { detail: { ...state } }));
  }
  const all = on => set({ prefs: on, speed: on, outside: on });

  /* ── The banner: bottom of the page until you choose (not a blocker — the page works behind it) ── */
  let banner = null;
  const ic = (n, s) => (typeof icon === 'function' ? icon(n, s) : '');
  const policy = () => (/cookies\.html$/.test(location.pathname) ? '' : ' <a href="cookies.html">Read the Cookie Policy</a>.');
  function showBanner() {
    // Global Privacy Control (the browser's "don't sell or share" signal) counts as Reject optional — no banner
    if (state || banner || navigator.globalPrivacyControl === true || document.documentElement.hasAttribute('data-no-consent')) return;
    banner = document.createElement('section');
    banner.className = 'ck-banner';
    banner.setAttribute('aria-labelledby', 'ckBannerT');
    banner.innerHTML = `<div class="ck-b-txt"><h2 class="ck-b-t" id="ckBannerT">${ic('shield', 16)}Cookies &amp; storage</h2>
        <p>MSF uses one cookie and your browser’s storage to keep you signed in and safe — that part is always on. With your OK we also
        remember handy things, keep copies so pages open faster, and ask AniList for more anime results.${policy()}</p></div>
      <div class="ck-b-acts"><button type="button" class="ck-btn" data-ck="none">Reject optional</button>
        <button type="button" class="ck-btn" data-ck="choose">Choose…</button>
        <button type="button" class="ck-btn is-primary" data-ck="all">Accept all</button></div>`;
    banner.addEventListener('click', ev => {
      const b = ev.target.closest('[data-ck]'); if (!b) return;
      const a = b.dataset.ck;
      if (a === 'all') all(true); else if (a === 'none') all(false); else open();
    });
    document.body.appendChild(banner);
  }
  function hideBanner() { banner?.remove(); banner = null; }
  // Tab reaches something underneath a banner (this one, or nav.js's "policies changed"): the banner steps aside until focus moves on
  document.addEventListener('focusin', ev => {
    const b = document.querySelector('.ck-banner'); if (!b) return;
    const look = () => {
      const e = ev.target; if (document.activeElement !== e || !e.getBoundingClientRect) return;
      const r = e.getBoundingClientRect(), q = b.getBoundingClientRect();
      b.classList.toggle('is-aside', !b.contains(e) && e.matches(':focus-visible') && r.bottom > q.top && r.top < q.bottom && r.right > q.left && r.left < q.right);
    };
    look(); setTimeout(look, 350);      // again once the page has scrolled to it
  });

  /* ── The choices popup (banner › Choose…, footer › Cookie settings, Settings › Privacy, cookies.html) ── */
  const ROWS = [
    ['necessary', 'Necessary', 'Keeps you signed in, keeps your account and messages secure, checks your age group, and remembers settings you change on purpose (Light / Dark, language) and messages you’ve already closed. MSF can’t work without it.', 'lock'],
    ['prefs', 'Remember my choices', 'Recent searches, the views and sorts you pick, unsent review drafts, your Home layout and where you were in setup — on this device.', 'bookmark'],
    ['speed', 'Faster pages', 'Copies of title details, posters and summaries — and of your own library and Diary — kept on this device, so pages open without asking again.', 'zap'],
    ['outside', 'Extra sources', 'Searching also asks AniList (an anime database) for more anime, and exported images can fetch posters through wsrv.nl. Your search words and IP address reach them.', 'globe'],
  ];
  let ov = null;
  function open() {
    if (!ov) {
      ov = document.createElement('div');
      ov.className = 'confirm-overlay ck-ov';
      ov.innerHTML = `<div class="confirm-card ck-card" role="dialog" aria-labelledby="ckT" aria-describedby="ckD">
          <h2 class="confirm-title" id="ckT">Cookies &amp; storage</h2>
          <p class="ck-d" id="ckD">Choose what MSF may keep on this device. You can change this any time from the footer (Cookie settings) or Settings › Privacy.
            ${/cookies\.html$/.test(location.pathname) ? '' : '<a href="cookies.html">What each one does</a>'}</p>
          <div class="ck-rows">${ROWS.map(([k, name, desc, icn]) => `<div class="ck-row">
              <span class="ck-ic" aria-hidden="true">${ic(icn, 16)}</span>
              <div class="ck-row-t"><div class="ck-name" id="ckN-${k}">${name}</div><div class="ck-desc" id="ckS-${k}">${desc}</div></div>
              ${k === 'necessary' ? `<span class="ck-always">${ic('check', 13)}Always on</span>`
                : `<button type="button" class="push-switch" role="switch" data-kind="${k}" aria-checked="false" aria-labelledby="ckN-${k}" aria-describedby="ckS-${k}"><span aria-hidden="true"></span></button>`}
            </div>`).join('')}</div>
          <div class="ck-acts"><button type="button" class="ck-btn" data-ck="none">Reject optional</button><button type="button" class="ck-btn" data-ck="all">Accept all</button>
            <button type="button" class="ck-btn is-primary" data-ck="save">Save my choices</button></div>
        </div>`;
      document.body.appendChild(ov);
      const close = () => { if (typeof MSSDialog !== 'undefined') MSSDialog.close(ov); else ov.classList.remove('open'); };
      if (typeof MSSDialog !== 'undefined') MSSDialog.bind(ov, close);
      ov.addEventListener('click', ev => {
        const sw = ev.target.closest('.push-switch[data-kind]');
        if (sw) { sw.setAttribute('aria-checked', String(sw.getAttribute('aria-checked') !== 'true')); return; }
        const b = ev.target.closest('[data-ck]'); if (!b) return;
        const a = b.dataset.ck;
        if (a === 'save') { const c = {}; ov.querySelectorAll('[data-kind]').forEach(s => { c[s.dataset.kind] = s.getAttribute('aria-checked') === 'true'; }); set(c); }
        else all(a === 'all');
        close();
        if (typeof showToast === 'function') showToast('Cookie choices saved on this device.');
      });
    }
    ov.querySelectorAll('[data-kind]').forEach(s => s.setAttribute('aria-checked', String(allows(s.dataset.kind))));
    if (typeof MSSDialog !== 'undefined') MSSDialog.open(ov, { focus: '.push-switch' }); else ov.classList.add('open');
    return false;
  }

  function start() {
    const go = () => (state ? null : showBanner());
    if (typeof mssAfterLaunch === 'function') mssAfterLaunch().then(go); else go();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // One word for Settings › Privacy › Cookies & storage
  const summary = () => { const n = KINDS.filter(k => allows(k)).length; return n === KINDS.length ? 'All on' : n ? 'Some on' : 'Necessary only'; };
  return { allows, allowsKey, open, set, summary, choice: () => (state ? { ...state } : null), KINDS };
})();

/* ── The size of the site on phones ──
   Everything is laid out a little smaller (93%, owner, 4 Dec 2026 — 90% felt a bit too small; on every page alike):
   the page is as wide as the phone ÷ 0.93 and drawn to fit. One number for the whole site — don't shrink pages one by one. The main buttons are a
   little bigger in the CSS to make up for it (style.css, "Touch screens"), so they never feel small.
   Here because this file runs first on every page, before anything is drawn. Tablets and computers: untouched. Pinching and the
   browser's text size still work; on iPhone, maximum-scale only stops the jump in when you tap a field (pinching ignores it). */
const MSF_PHONE_SCALE = .93;
if (Math.min(screen.width, screen.height) < 600 && matchMedia('(pointer:coarse)').matches) {
  const vp = document.querySelector('meta[name="viewport"]');
  if (vp) vp.content = `width=device-width, initial-scale=${MSF_PHONE_SCALE}` + (/iPhone|iPod/.test(navigator.userAgent) ? `, maximum-scale=${MSF_PHONE_SCALE}` : '')
    + (/viewport-fit=cover/.test(vp.content) ? ', viewport-fit=cover' : '');
}
