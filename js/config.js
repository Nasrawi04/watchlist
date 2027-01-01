/* ══════════════════════════════════════════
   config.js  — Supabase init + app-wide constants
   ✏️  EDIT the two lines marked CONFIGURE below
══════════════════════════════════════════ */

/* No title wears its own look for good any more (owner, 29 Dec 2026: Dunesday is over, Dune: Part Three and Avengers:
   Doomsday go back to normal). A title is dressed up only while its event is live (js/events.js, mssEventSkins); its page
   then keeps the skin's own mode (MSS_SKIN_MODES). Looks: css/title-skins.css, also the Dunesday / Dune / Doomsday themes.
   These two still have their characters' messages (js/character-replies.js) and the Transmission card (js/create-card.js). */
const MSS_REPLY_TITLES = { 'movie:1170608': 'dune', 'movie:1003596': 'doom' };   // Dune: Part Three · Avengers: Doomsday
const mssReplySkin = (type, id) => MSS_REPLY_TITLES[`${type === 'movie' ? 'movie' : 'tv'}:${Number(id)}`] || null;
const MSS_SKIN_MODES = { dune: 'light', doom: 'dark' };
function mssSkinCss() {
  if (document.getElementById('mssSkinCss')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.id = 'mssSkinCss'; l.href = 'css/title-skins.css';
  document.head.appendChild(l);
}
/* An event's site theme (js/events.js): this device's note of the one that's on, applied before the page paints so
   it never shows the usual look first. { slug, name, css, from, until, force, light, dark } — only between its dates
   (a theme you keep in Settings has no end).
   Its looks are the title skins' (css/title-skins.css), so that file comes first. */
window.mssEventPaint = (() => {
  try {
    const p = JSON.parse(localStorage.getItem('msf_event_paint') || 'null'), d = new Date();
    const t = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!p || t < p.from || t > p.until) return null;
    mssSkinCss();
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.id = 'mssEventCss-' + p.slug; l.href = p.css;
    document.head.appendChild(l);
    return p;
  } catch { return null; }
})();
/* …and the titles the live events dress up besides (title skins): { slug, css: [files], of: { skin: slug }, from, until, map: { 'tv:123': 'x' } }.
   Renderers put mssSkinAttr(type, id) on a title's root; css/title-skins.css (and the event's own file) style [data-skin]. */
window.mssEventSkins = (() => {
  try {
    const k = JSON.parse(localStorage.getItem('msf_event_skins') || 'null'), d = new Date();
    const t = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!k || t < k.from || t > k.until) return null;
    mssSkinCss();
    [].concat(k.css).forEach(href => {                 // one file per event (an older device copy holds a single string)
      const id = 'mssEventCss-' + href.split('/')[1];
      if (document.getElementById(id)) return;
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.id = id; l.href = href;
      document.head.appendChild(l);
    });
    return k;
  } catch { return null; }
})();
function mssSkin(type, id) {
  if (!id) return null;
  const k = `${type === 'movie' ? 'movie' : 'tv'}:${Number(id)}`, s = window.mssEventSkins?.map?.[k] || null;
  if (s) mssSkinCss();
  return s;
}
function mssSkinAttr(type, id) { const s = mssSkin(type, id); return s ? ` data-skin="${s}"` : ''; }
/* A dressed-up title's own page (title.html, item.html, the Edit page) wears its skin whole — the art around
   the page, the nav, in light and dark alike (the skin keeps the page on its own mode, as an event theme does).
   title.html knows the title from its address before it paints; the others call mssSetPageSkin once they know. */
window.mssPageSkin = (() => {
  if (!/\/title\.html$/.test(location.pathname)) return null;
  const q = new URLSearchParams(location.search);
  return mssSkin(q.get('type'), q.get('id'));
})();
function mssSetPageSkin(type, id) {
  const s = mssSkin(type, id);
  if (s === window.mssPageSkin) return;
  window.mssPageSkin = s;
  document.documentElement.setAttribute('data-theme', mssPageTheme());
  mssEventSkinSync(); mssThemeBar(); mssSyncThemeSwitches();
}
// Apply saved theme immediately to avoid flash of wrong mode
document.documentElement.setAttribute('data-theme', mssPageTheme());
mssEventSkinSync();
mssThemeBar();
// the browser's bar colour follows the page (mirrors --bg-app in css/theme.css; an event theme's own when one is on)
function mssThemeBar() {
  const m = document.querySelector('meta[name="theme-color"]'), el = document.documentElement;
  if (!m) return;
  const ev = el.dataset.eventTheme && getComputedStyle(el).getPropertyValue('--bg-app').trim();
  m.content = ev || (el.getAttribute('data-theme') === 'dark' ? '#04130A' : '#F3EEDC');
}
// the page's light / dark: yours, unless an event theme keeps it on one (Doomsday dark, Dune light)
function mssPageTheme() { return MSS_SKIN_MODES[window.mssPageSkin] || window.mssEventSkins?.modes?.[window.mssPageSkin] || window.mssEventPaint?.force || mssThemeOf(mssThemeChoice()); }
// <html data-event="dunesday" data-event-theme="dune|doom"> — what the event's stylesheet keys on
function mssEventSkinSync() {
  const el = document.documentElement, p = window.mssEventPaint, ps = window.mssPageSkin;
  const skin = ps || (p && p[el.getAttribute('data-theme')]), slug = ps ? window.mssEventSkins?.of?.[ps] || window.mssEventSkins?.slug : p?.slug;
  if (slug) el.dataset.event = slug; else delete el.dataset.event;
  if (skin) el.dataset.eventTheme = skin; else delete el.dataset.eventTheme;
  if (ps) el.dataset.titleSkin = ps; else delete el.dataset.titleSkin;
}
/* App icons (owner, 18 Nov 2026). The tab's icon is the rounded Forest tile (see-through corners, reads on light
   and dark tab bars): SVG where the browser takes it, a 32px PNG otherwise. Add to Home Screen (apple-touch-icon)
   and installing the app (manifest-dark.json) follow the system's Light / Dark. A home-screen icon is saved when
   it's added, so it keeps that look after. */
function mssAppIcons() {
  const d = matchMedia('(prefers-color-scheme: dark)').matches ? '-dark' : '';
  document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach(l => l.remove());
  for (const [rel, href, sizes, type] of [['icon', 'icons/favicon.svg', 'any', 'image/svg+xml'], ['icon', 'icons/favicon-32.png', '32x32', 'image/png'],
    ['apple-touch-icon', `icons/icon${d}-180.png`, '180x180']]) {
    const l = document.createElement('link');
    Object.assign(l, { rel, href }); l.setAttribute('sizes', sizes);
    if (type) l.type = type;
    document.head.appendChild(l);
  }
  const man = document.querySelector('link[rel="manifest"]');
  if (man) man.setAttribute('href', d ? 'manifest-dark.json' : 'manifest.json');
}
mssAppIcons();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', mssAppIcons);

// ── CONFIGURE ──────────────────────────────
const SUPABASE_URL      = 'https://yqbfjtkcsgyvnablmuzp.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlxYmZqdGtjc2d5dm5hYmxtdXpwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA0OTI4MzgsImV4cCI6MjA5NjA2ODgzOH0.ST4H2cpU3ybxPQ76Q2qiNTbwAVFzq3BrEiVpFrD0KAU';
// ───────────────────────────────────────────

// The site's one public address (launch, 17 Dec 2026): canonical links, link previews and the sitemap use it, wherever the
// page is opened from (a preview deploy, localhost, the old github.io copy). The HTML's own tags and the edge worker
// (worker/index.js, SITE) say the same — change all three together.
const MSF_SITE = 'https://myscreenfolio.com/';
/* A page whose subject loads later (a title, a person, a Discover list) tells search engines and link previews about it:
   the description, og:* tags and canonical address follow the page once it knows what it shows. document.title is the
   page's own job. path: the canonical page and its query, e.g. 'title.html?type=movie&id=550'. */
function mssPageMeta({ desc, path, image } = {}) {
  const set = (sel, make, attr, v) => {
    if (v == null || v === '') return;
    let el = document.head.querySelector(sel);
    if (!el) { el = document.createElement(make.tag); Object.entries(make.at).forEach(([k, x]) => el.setAttribute(k, x)); document.head.appendChild(el); }
    el.setAttribute(attr, v);
  };
  const d = desc ? String(desc).replace(/\s+/g, ' ').trim().slice(0, 300) : '';
  const url = path != null ? MSF_SITE + path : '';
  set('meta[name="description"]', { tag: 'meta', at: { name: 'description' } }, 'content', d);
  set('meta[property="og:title"]', { tag: 'meta', at: { property: 'og:title' } }, 'content', document.title);
  set('meta[property="og:description"]', { tag: 'meta', at: { property: 'og:description' } }, 'content', d);
  if (image) document.head.querySelectorAll('meta[property^="og:image:"]').forEach(m => m.remove());   // the share picture's size and words
  set('meta[property="og:image"]', { tag: 'meta', at: { property: 'og:image' } }, 'content', image);
  set('meta[property="og:url"]', { tag: 'meta', at: { property: 'og:url' } }, 'content', url);
  set('link[rel="canonical"]', { tag: 'link', at: { rel: 'canonical' } }, 'href', url);
}


/* ── Steadier loading on phones ──
   • A read that fails on a network blip (phones switching Wi-Fi / mobile data, a waking radio) is
     tried again twice, a moment apart, before anything shows an error. Writes are never repeated.
   • Every write notes the time (mss_data_at), so a page coming back from the browser's back/forward
     cache only reloads when something actually changed since it was drawn (mssDataChangedSince) —
     no white flash for a plain "back".
   • While the page is being left, failed requests (cut off by the browser) don't show error screens. */
window._mssPageAt = Date.now();
/* The service worker's first install saves the whole site on the device (~2.5 MB). On a first visit that waits until the page is
   there and settled (8 s after it loaded, then a quiet moment): at the load event it fought the page's own main picture for a
   phone's connection (PageSpeed, 21 Dec 2026). Already installed → at once, as before: it only checks for a new version. */
function mssWhenQuiet(fn) {
  const quiet = () => typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 5000 }) : fn();
  const later = () => navigator.serviceWorker.controller ? fn() : setTimeout(quiet, 8000);
  if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true });
}
let _mssLeaving = false;
addEventListener('pagehide', () => { _mssLeaving = true; });
addEventListener('beforeunload', () => { _mssLeaving = true; });
addEventListener('pageshow', () => { _mssLeaving = false; });
/* ── Speed log (owner tool, 23 Nov 2026 — docs/performance-audit.md Phase 0) ──
   Off unless the address has ?perf=1 (then on for that tab, sessionStorage 'msf_perf'; ?perf=0 turns it off).
   Prints to the browser console: the page's own timings, each Supabase / TMDB request (how long, how big) and
   the moments pages mark with mssPerfMark('Home drawn'). Nothing is sent anywhere. */
const MSS_PERF = (() => {
  try {
    const p = new URLSearchParams(location.search).get('perf');
    if (p === '1') sessionStorage.setItem('msf_perf', '1');
    if (p === '0') sessionStorage.removeItem('msf_perf');
    return sessionStorage.getItem('msf_perf') === '1';
  } catch { return false; }
})();
function mssPerfMark(label) {
  if (!MSS_PERF) return;
  try { console.log(`[perf] ★ ${label}: ${Math.round(performance.now())} ms`); } catch {}
}
if (MSS_PERF) {
  try {
    new PerformanceObserver(list => list.getEntries().forEach(r => {
      if (!/supabase\.co|themoviedb|tmdb/.test(r.name) || r.initiatorType === 'img') return;
      const u = r.name.replace(/^https:\/\/[^/]+/, '').replace(/apikey=[^&]+/, '').slice(0, 110);
      console.log(`[perf] ${Math.round(r.startTime)}→${Math.round(r.responseEnd)} ms (${Math.round(r.duration)} ms, ${Math.round((r.transferSize || r.encodedBodySize || 0) / 1024)} KB) ${u}`);
    })).observe({ type: 'resource', buffered: true });
    addEventListener('load', () => setTimeout(() => {
      const n = performance.getEntriesByType('navigation')[0], fcp = performance.getEntriesByName('first-contentful-paint')[0];
      const res = performance.getEntriesByType('resource');
      console.log(`[perf] page ${location.pathname.split('/').pop() || 'index.html'} · first byte ${Math.round(n?.responseStart || 0)} ms · first paint ${Math.round(fcp?.startTime || 0)} ms · ready ${Math.round(n?.domContentLoadedEventEnd || 0)} ms · load ${Math.round(n?.loadEventEnd || 0)} ms · ${res.length} requests, ${res.filter(r => /supabase\.co/.test(r.name)).length} to Supabase`);
    }, 0));
  } catch {}
}
function mssDataChangedSince(t) { try { return Number(localStorage.getItem('mss_data_at') || 0) > t; } catch { return true; } }
// Coming back to a page counts as Back (nav.js _mssBackForward): your sort, filters, search and type picks stay as you left them
// (owner, 5 Dec 2026). A page that reloads itself on the way back (something changed while you were away) or a Back that has
// to go by link (the browser lost the way) marks the page it's returning to first; only that one load reads the mark.
// The page itself, whatever popup is open on it (panel.js keeps the open panel in ?panel=&pid=)
function mssPageKey(url, drop = []) { const u = new URL(url || location.href, location.href); ['panel', 'pid', ...drop].forEach(k => u.searchParams.delete(k)); return u.pathname + u.search; }
function mssMarkReturn(url) { try { sessionStorage.setItem('mssReturnTo', mssPageKey(url)); } catch {} }
function mssReloadKept() { mssMarkReturn(); location.reload(); }
const _MSS_READ_RPC = /\/rest\/v1\/rpc\/(get_|is_|search|check|list_|count_|admin_(find|overview|user_detail|recent|flagged|picture_queue|unstarred|language_requests|title)|(session_alive|mss_my_status|my_age|member_medal|shell_summary|msg_unread_count|challenge_finishes|challenge_pick_options)\b)/;
// Writes that can change your titles → MSFStore catches up: those tables (directly, or through their diary / episode
// triggers) and the only database functions that change them (found in sql/: imports, linking to TMDB, two admin tools)
const _MSS_LIB_WRITE = /\/rest\/v1\/(entries|entry_private_notes|diary_watches|episode_ratings)\b|\/rest\/v1\/rpc\/(import_|diary_add_episodes|diary_set_show|diary_finish_show|save_season|remove_season|set_favorite|link_entries_to_tmdb|admin_delete_content|admin_censor_existing)/;
async function _mssFetch(input, init = {}) {
  const url = typeof input === 'string' ? input : input?.url || String(input);
  const method = String(init.method || input?.method || 'GET').toUpperCase();
  const read = method === 'GET' || method === 'HEAD' || _MSS_READ_RPC.test(url);
  if (!read && url.includes('/rest/v1/')) { try { localStorage.setItem('mss_data_at', String(Date.now())); } catch {} }
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(input, init);
      if (!read && res.ok && _MSS_LIB_WRITE.test(url) && typeof MSFStore !== 'undefined') MSFStore.dirty();   // your library's copy (msf-store.js)
      if (res.status === 401 && url.includes('/rest/v1/')) res.clone().json().then(b => { if (b?.code === 'SESSION_ENDED') mssSessionEnded(); }).catch(() => {});
      return res;
    } catch (err) {
      if (!read || i >= 2 || init.signal?.aborted || _mssLeaving || !navigator.onLine) throw err;
      await new Promise(r => setTimeout(r, 450 * (i + 1) + Math.random() * 250));
    }
  }
}

/* The site's one genre list: every TMDB genre → [its movie genre id, its TV genre id]. Every filter,
   dropdown and saved title uses these names. TMDB's combined TV genres count as both halves
   ("Action & Adventure" is Action and Adventure), and some genres only exist on one side. */
const MSS_GENRES = {
  Action: [28, 10759], Adventure: [12, 10759], Animation: [16, 16], Comedy: [35, 35], Crime: [80, 80],
  Documentary: [99, 99], Drama: [18, 18], Family: [10751, 10751], Fantasy: [14, 10765], History: [36, null],
  Horror: [27, null], Kids: [null, 10762], Music: [10402, null], Mystery: [9648, 9648], News: [null, 10763],
  Reality: [null, 10764], Romance: [10749, null], 'Science Fiction': [878, 10765], Soap: [null, 10766],
  Talk: [null, 10767], Thriller: [53, null], 'TV Movie': [10770, null], War: [10752, 10768], Western: [37, 37],
};
// Genres TMDB doesn't have, picked on the title page or from AniList for anime (mssAnimeGenres, nav.js).
// Not in MSS_GENRES, since Browse asks TMDB by those ids; the library filters offer both.
const MSS_EXTRA_GENRES = ['Psychological', 'Slice of Life', 'Sports', 'Supernatural', 'Mecha', 'Magical Girl', 'Isekai', 'Shounen', 'Seinen', 'Shoujo', 'Josei'];
// …and the ones only the edit page (detail.html) offers
const MSS_OWN_GENRES = ['Biography', 'Heist', 'Historical', 'Medical', 'Musical', 'Political', 'Space', 'Superhero'];
// Browse finds all of those by TMDB's keyword for each (checked against TMDB: Shounen → Bleach, Isekai → Re:ZERO)
const MSS_GENRE_KEYWORDS = { Psychological: 272553, 'Slice of Life': 9914, Sports: 6075, Supernatural: 6152, Mecha: 10046, 'Magical Girl': 292887,
  Isekai: 237451, Shounen: 207826, Seinen: 195668, Shoujo: 206437, Josei: 229074,
  Biography: 5565, Heist: 10051, Historical: 15126, Medical: 208788, Musical: 4344, Political: 6078, Space: 9882, Superhero: 9715 };
// Every genre a list can offer: TMDB's, the extras and the edit page's own, A to Z
const MSS_ALL_GENRES = [...Object.keys(MSS_GENRES), ...MSS_EXTRA_GENRES, ...MSS_OWN_GENRES].sort((a, b) => a.localeCompare(b));
const _mssGenreById = {};
Object.entries(MSS_GENRES).forEach(([name, ids]) => new Set(ids).forEach(id => { if (id) (_mssGenreById[id] = _mssGenreById[id] || []).push(name); }));
// A saved or typed-in genre list → each genre once, in the site's own name (the database does the same: 096)
const _MSS_GENRE_ALIAS = { 'sci-fi': ['Science Fiction'], 'sci-fi & fantasy': ['Science Fiction', 'Fantasy'], 'action & adventure': ['Action', 'Adventure'], 'war & politics': ['War'] };
const _mssGenreCase = Object.fromEntries(MSS_ALL_GENRES.map(n => [n.toLowerCase(), n]));
function mssGenreList(list) {
  const out = new Map();
  (Array.isArray(list) ? list : []).forEach(g => {
    const key = String(g ?? '').trim();
    if (!key) return;
    (_MSS_GENRE_ALIAS[key.toLowerCase()] || [_mssGenreCase[key.toLowerCase()] || key]).forEach(n => { if (!out.has(n.toLowerCase())) out.set(n.toLowerCase(), n); });
  });
  return [...out.values()];
}
// TMDB genre ids → the site's names, in English whatever the content language
function mssGenreNames(ids) { return [...new Set((ids || []).flatMap(id => _mssGenreById[id] || []))]; }

/* Lists and Notes: Mine · Saved · Liked, then Friends · Community at the other end. The URL says which: ?view=friends | community | saved | liked
   (older links: ?mode=community). */
const MSS_VIEWS = [['mine', 'Mine'], ['saved', 'Saved', 'bookmark'], ['liked', 'Liked', 'thumbsUp'], ['friends', 'Friends'], ['community', 'Community']];
function mssViewOf(search = location.search) {
  const q = new URLSearchParams(search), v = q.get('view') || (q.get('mode') === 'community' ? 'community' : '');
  return MSS_VIEWS.some(([k]) => k === v) ? v : 'mine';
}
function mssSetView(view) {
  const url = new URL(location.href);
  url.searchParams.delete('mode');
  if (view === 'mine') url.searchParams.delete('view'); else url.searchParams.set('view', view);
  history.replaceState(history.state, '', url.pathname + url.search);
}
const mssViewToggleHTML = (id, label, cur, fn) => `<div class="pn-toggle fade-up" id="${id}" role="tablist" aria-label="${label}">${MSS_VIEWS.map(([k, l]) =>
  `<button type="button" class="pn-toggle-btn${cur === k ? ' active' : ''}" role="tab" aria-selected="${cur === k}" data-view="${k}" onclick="${fn}('${k}')">${l}</button>`).join('')}</div>`;
// The tabs above the toolbar on Notes and Lists (owner's pick, "Clean tabs", 26 Dec 2026): yours first, other people's at the other end; only Mine shows its count
function mssViewTabsHTML(label, cur, fn, mineCount) {
  return `<div class="nt-vtabs" role="tablist" aria-label="${label}">${MSS_VIEWS.map(([k, l, ic]) =>
    `<button type="button" role="tab" class="nt-vtab${k === cur ? ' is-on' : ''}" data-view="${k}" aria-selected="${k === cur}" onclick="${fn}('${k}')">${ic ? icon(ic, 15) : ''}<span>${l}</span>${k === 'mine' && mineCount != null ? `<b>${mineCount}</b>` : ''}</button>`).join('')}</div>`;
}
function mssPaintViewToggle(id, view) {
  document.querySelectorAll(`#${id} .pn-toggle-btn`).forEach(b => { const on = b.dataset.view === view; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
}
// Your friends, for a Friends view: { ids, profiles }
async function mssMyFriends(userId) {
  const accepted = (await getFriendships(userId)).filter(f => f.status === 'accepted');
  return { ids: accepted.map(f => f.friendId), profiles: Object.fromEntries(accepted.map(f => [f.friendId, f.friendProfile || {}])) };
}

/* Active Sessions (091, 092): this device was signed out from another one → leave. The short wait lets
   a normal sign-out here finish first: it ends this session too, and then there's nothing to do. */
let _mssEnding = false;
function mssSessionEnded() {
  if (_mssEnding) return;
  _mssEnding = true;
  setTimeout(async () => {
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return;
      MSSAccounts.forget(session.user.id);
      await sb.auth.signOut({ scope: 'local' });
    } catch {}
    try { localStorage.removeItem(sb.auth.storageKey); sessionStorage.clear(); } catch {}
    window.location.href = 'login.html?ended=1';
  }, 800);
}

/* Remember me (login.html): unticked → the sign-in lasts until the browser is closed.
   A cookie with no expiry date marks this browser session; when the browser
   opens again without it, the saved sign-in is cleared before Supabase starts.
   (Age checks and everything else work the same either way.) */
// Messages: this device's copy of an account's key (msg-keys.js) goes when the account leaves the device
function mssForgetKeys(id) {
  return new Promise(ok => {
    try {
      const r = indexedDB.open('msf-keys', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('keys');
      r.onerror = () => ok();
      r.onsuccess = () => { const d = r.result, t = d.transaction('keys', 'readwrite'); if (id) t.objectStore('keys').delete(id); else t.objectStore('keys').clear(); t.oncomplete = t.onerror = () => { d.close(); ok(); }; };
    } catch { ok(); }
  });
}
// …and its copies of your library (msf-store.js, home.js's snapshot) — signing out, removing the account, a session ended elsewhere
function mssForgetData(id) {
  if (!id) return;
  try { if (typeof MSFStore !== 'undefined') MSFStore.forget(id); else indexedDB.deleteDatabase('msf-data-' + id); } catch {}
  try { localStorage.removeItem('msf_home_snap_' + id); localStorage.removeItem('msf_home_friends_' + id); localStorage.removeItem('msf_friends_' + id); localStorage.removeItem('msf_you_card_' + id); localStorage.removeItem('msf_notif_' + id); } catch {}
  try { if (JSON.parse(localStorage.getItem('mss_shell_sum') || 'null')?.uid === id) localStorage.removeItem('mss_shell_sum'); } catch {}
}
const MSSRemember = {
  set(on) {
    try { localStorage.setItem('mss_remember', on ? '1' : '0'); } catch {}
    document.cookie = 'mss_live=1; path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
  },
  check() {
    try {
      if (localStorage.getItem('mss_remember') !== '0' || /(?:^|;\s*)mss_live=1/.test(document.cookie)) return;
      Object.keys(localStorage).filter(k => /^sb-.*-auth-token/.test(k)).forEach(k => localStorage.removeItem(k));
      mssForgetKeys();
      localStorage.removeItem('mss_remember');
    } catch {}
  },
};
MSSRemember.check();

let sb;
try {
  const { createClient } = window.supabase;
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { fetch: _mssFetch } });
} catch(e) {
  console.error('Supabase failed to init — check SUPABASE_URL and SUPABASE_ANON_KEY in js/config.js');
}

/* ── Word filter notice (filter: migrations 038 / 039) ──
   The database stars out blocked words as text is saved. Here, every save
   of people's own words (notes, comments, replies, lists, bio…) is checked
   with the same filter in the background, and if anything was changed the
   writer is told — without ever showing which words are on the list. */
const MSS_FILTERED = {
  entries: ['notes'], comments: ['content'], note_replies: ['content'], list_replies: ['content'],
  favorite_lists: ['title', 'description'], profiles: ['display_name', 'bio', 'location'], episode_ratings: ['note'],
};
if (sb) {
  const from = sb.from.bind(sb);
  sb.from = table => {
    const q = from(table), cols = MSS_FILTERED[table];
    if (!cols) return q;
    ['insert', 'update', 'upsert'].forEach(m => {
      const orig = q[m]?.bind(q);
      if (orig) q[m] = (values, ...rest) => { _mssWordCheck(values, cols); return orig(values, ...rest); };
    });
    return q;
  };
}
let _mssWordNoticeAt = 0;
async function _mssWordCheck(values, cols) {
  const text = [].concat(values || []).flatMap(v => cols.map(c => v?.[c])).filter(x => typeof x === 'string' && /\p{L}/u.test(x)).join('\n');
  if (!text) return;
  let out;
  try { const { data, error } = await sb.rpc('mss_censor', { t: text }); if (error) return; out = data; } catch { return; }
  if (typeof out !== 'string' || out === text || Date.now() - _mssWordNoticeAt < 4000) return;
  _mssWordNoticeAt = Date.now();
  const severe = /(^|[^*\p{L}\p{N}])\*{2,}(?=[^*\p{L}\p{N}]|$)/u.test(out);
  // wait for any popup the save itself opened (confirm / undo) to close first
  for (let i = 0; i < 20 && MSSDialog.isOpen(document.getElementById('confirmOverlay')); i++) await new Promise(r => setTimeout(r, 500));
  showConfirm({
    title: severe ? 'Some words were starred out' : 'We softened some language',
    message: severe
      ? 'A few words aren’t allowed on MyScreenFolio, so they were replaced with stars. Everything else was saved as you wrote it.'
      : 'A few words were softened to keep MyScreenFolio friendly for everyone. Everything else was saved as you wrote it.',
    confirmText: 'Got it', cancelText: null, iconName: 'eyeOff', danger: false,
  });
}

/* ── Inline SVG icon system (Lucide outline, 1.75 stroke) ── */
const ICONS = {
  sort:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="m21 8-4-4-4 4"/><path d="M17 4v16"/></svg>`,
  filter:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>`,
  home:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  tv:       `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="15" x="2" y="7" rx="2"/><polyline points="17 2 12 7 7 2"/></svg>`,
  film:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="20" x="2" y="2" rx="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/><line x1="17" y1="17" x2="22" y2="17"/></svg>`,
  sparkles: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>`,
  brush:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m9.06 11.9 8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08"/><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1 1 2.48 1.94 4 1.02a2.998 2.998 0 0 0 1-4.06"/></svg>`,
  // Create Card's Share menu: plain Lucide icons, not the apps' logos
  ghost: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 10h.01"/><path d="M15 10h.01"/><path d="M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z"/></svg>`,
  messageCircle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>`,
  // MSF's own social accounts (MSF_SOCIAL) — the brands' marks in one colour (currentColor), never their brand colours
  brandX: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.32l4.37 5.78L17.75 3Zm-1.08 16.18h1.7L7.4 4.73H5.58l11.09 14.45Z"/></svg>`,
  brandInstagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.6" cy="6.4" r=".9" fill="currentColor" stroke="none"/></svg>`,
  brandTikTok: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.6 2.6 0 0 1-2.6-2.6 2.6 2.6 0 0 1 3.4-2.47V9.67a5.68 5.68 0 0 0-.8-.06 5.69 5.69 0 0 0-5.69 5.69A5.69 5.69 0 0 0 9.86 21a5.69 5.69 0 0 0 5.69-5.69V9.01a7.33 7.33 0 0 0 4.29 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48Z"/></svg>`,
  brandTelegram: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.94 4.6 18.9 19.04c-.23 1.02-.83 1.27-1.68.79l-4.64-3.42-2.24 2.16c-.25.25-.46.46-.94.46l.33-4.73 8.61-7.78c.37-.33-.08-.52-.58-.19L7.12 13l-4.58-1.43c-1-.31-1.01-1 .21-1.48l17.9-6.9c.83-.31 1.56.19 1.29 1.41z"/></svg>`,
  arrowRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
  moreV:    `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>`,
  check:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
  users:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  user:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  logout:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
  search:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>`,
  plus:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  minus:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  play:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>`,
  bookmarkFilled: `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`,
  bookmark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`,
  trophy:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
  download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  chevup:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>`,
  chevdown: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
  chevleft: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`,
  chevright:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`,
  back:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`,
  music:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
  heart:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
  globe:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  zap:      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="17" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/></svg>`,
  clock:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  lock:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  key:      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>`,
  shield:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></svg>`,
  phone:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/></svg>`,
  unlock:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-3.24"/></svg>`,
  crop:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/></svg>`,
  image:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg>`,
  trash:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
  x:        `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  drop:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><line x1="5.3" y1="5.3" x2="18.7" y2="18.7"/></svg>`,
  pause:    `<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
  moon:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  sun:      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`,
  list:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
  focusview:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="3" width="10" height="18" rx="1"/><line x1="3" y1="8" x2="3" y2="16"/><line x1="21" y1="8" x2="21" y2="16"/></svg>`,   /* one poster, more on both sides */
  grid:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>`,
  smile:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>`,
  repeat:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>`,
  bell:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  layers:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  flag:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`,
  ban:      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>`,
  info:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
  activity: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
  skipForward: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>`,
  fastForward: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 19 22 12 13 5 13 19"/><polygon points="2 19 11 12 2 5 2 19"/></svg>`,
  shuffle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`,
  idCard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6.5 16c.5-1.3 1.4-2 2.5-2s2 .7 2.5 2"/><line x1="14" y1="10" x2="18" y2="10"/><line x1="14" y1="14" x2="18" y2="14"/></svg>`,
  episodes: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/><path d="M6 8h3"/><path d="M6 11h3"/><path d="M6 14h3"/><path d="M13 9l4 2-4 2z"/></svg>`,
  compare: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3l4 4-4 4"/><path d="M20 7H4"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h16"/></svg>`,
  ratingStar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  notebook: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>`,
  help:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  compass:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
  crown:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7z"/><path d="M5 20h14"/></svg>`,
  edit:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>`,
  copy:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
  link:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
  eye:      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>`,
  eyeOff:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
  refresh:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6"/><path d="M21.34 15.57a10 10 0 1 1-.57-8.38"/></svg>`,
  'refresh-cw': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>`,
  star:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/></svg>`,
  reply:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/></svg>`,
  comment:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  thumbsUp: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2h0a3.13 3.13 0 0 1 3 3.88Z"/></svg>`,
  thumbsDown: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22h0a3.13 3.13 0 0 1-3-3.88Z"/></svg>`,
  // Solid-fill variants — used for the "you already reacted this way"
  // state (e.g. community list like/dislike buttons), same paths as
  // thumbsUp/thumbsDown above but filled instead of outline-only.
  thumbsUpFilled: `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2h0a3.13 3.13 0 0 1 3 3.88Z"/></svg>`,
  thumbsDownFilled: `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22h0a3.13 3.13 0 0 1-3-3.88Z"/></svg>`,
  // No direct Lucide equivalent for an "anime" glyph — simple stylized
  // face (outline head, two large eyes, small smile) instead of a blank tag.
  poll:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
  share:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4"/><path d="m15.4 6.5-6.8 4"/></svg>`,
  inbox:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>`,
  send:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>`,
  mapPin:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 5.5-8 12-8 12s-8-6.5-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
  pin:      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>`,
  animeFace: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1.3" fill="currentColor" stroke="none"/><path d="M9 15c1 1 5 1 6 0"/></svg>`,
  grip:     `<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>`,
  chart:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6" rx="1"/><rect x="12" y="8" width="3" height="10" rx="1"/><rect x="17" y="5" width="3" height="13" rx="1"/></svg>`,
  // My Screen Favorite: a small framed card; the "On" one is filled in
  favorite:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M11.41 3.19Q12 1.6 12.59 3.19L14.35 7.94Q14.7 8.88 15.7 8.92L20.76 9.13Q22.46 9.2 21.13 10.26L17.15 13.4Q16.37 14.02 16.64 14.98L18.01 19.86Q18.47 21.5 17.05 20.56L12.83 17.75Q12 17.2 11.17 17.75L6.95 20.56Q5.53 21.5 5.99 19.86L7.36 14.98Q7.63 14.02 6.85 13.4L2.87 10.26Q1.54 9.2 3.24 9.13L8.3 8.92Q9.3 8.88 9.65 7.94z"/></svg>`,
  favoriteOn:`<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11.41 3.19Q12 1.6 12.59 3.19L14.35 7.94Q14.7 8.88 15.7 8.92L20.76 9.13Q22.46 9.2 21.13 10.26L17.15 13.4Q16.37 14.02 16.64 14.98L18.01 19.86Q18.47 21.5 17.05 20.56L12.83 17.75Q12 17.2 11.17 17.75L6.95 20.56Q5.53 21.5 5.99 19.86L7.36 14.98Q7.63 14.02 6.85 13.4L2.87 10.26Q1.54 9.2 3.24 9.13L8.3 8.92Q9.3 8.88 9.65 7.94z"/></svg>`,
  // Watchlist priority (sql/144): Must Watch · Want to Watch · Eventually
  flame:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`,
  ticket:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/></svg>`,
  hourglass:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/></svg>`,
};

function icon(name, size = 18) {
  const svg = ICONS[name];
  if (!svg) return '';
  return svg.replace('<svg ', `<svg width="${size}" height="${size}" `);
}

/* ── MSF on social media (owner, 19 Nov 2026): the footer on every page and the Contact page ──
   [name, icon, link, @handle] — they open in a new tab; nothing loads from these sites until you tap one */
const MSF_SOCIAL = [
  ['X', 'brandX', 'https://x.com/MyScreenFolio', '@MyScreenFolio'],
  ['Instagram', 'brandInstagram', 'https://www.instagram.com/myscreenfolio', '@myscreenfolio'],
  ['TikTok', 'brandTikTok', 'https://www.tiktok.com/@myscreenfolio', '@myscreenfolio'],
  ['Telegram', 'brandTelegram', 'https://t.me/myscreenfolio', '@myscreenfolio'],
];
const mssSocialHTML = cls => `<ul class="${cls}" aria-label="MyScreenFolio on social media">${MSF_SOCIAL.map(([name, ic, href]) =>
  `<li><a href="${href}" target="_blank" rel="noopener noreferrer me" aria-label="MyScreenFolio on ${name} (opens in a new tab)" title="${name}">${icon(ic, 18)}</a></li>`).join('')}</ul>`;

/* ── Data constants ── */
const CAT_META = {
  tv:       { label: 'TV Shows',  icon: 'tv',       singular: 'TV Show',  page: 'tv-shows.html',  emoji: '📺' },
  movies:   { label: 'Movies',    icon: 'film',      singular: 'Movie',    page: 'movies.html',    emoji: '🎬' },
  anime:    { label: 'Anime',     icon: 'animeFace',  singular: 'Anime',    page: 'anime.html',     emoji: '🎌' },
  cartoons: { label: 'Cartoons',  icon: 'brush',     singular: 'Cartoon',  page: 'cartoons.html',  emoji: '🎨' },
};

/* ── Anime / Cartoon specific ratings ── */
/* ── Rating categories: the one list every page reads ──
   Groups in order, each with its ratings. A rating is { key, label, hint, show }:
     show 'all' · 'live' (TV and movies) · 'animated' (anime and cartoons) · 'shows' (never for a movie)
   Animation Quality is part of the core for anime and cartoons, and an extra a live-action title can
   switch on (toggle). Keys are what's saved in entries.ratings: a renamed rating keeps its old key, so
   every saved score, export and comparison keeps working. Art & Visuals (art_visuals, 7 Dec 2026) is anime and cartoons'
   own look rating, named apart from live action's Cinematography & Visuals; a title rated before it existed simply has
   no value for it, and the core average only counts what's rated, so its score doesn't change. Two ratings have a separate key for anime and cartoons,
   as they always have: Acting (voice_acting) and Action (action; spectacle for live action, so an old anime score
   on a title moved to TV never starts counting). */
const MSS_RATING_GROUPS = [
  { id: 'narrative', kind: 'core', name: 'Narrative & Storytelling', items: [
    { key: 'story', label: 'Story & Plot', hint: 'Was the story strong and well told?' },
    { key: 'worldbuilding', label: 'World Building', hint: 'Does the world feel real, with rules that hold?' },
    { key: 'writing', label: 'Writing & Dialogue', hint: 'Sharp writing, and lines that sound like real people.' },
    { key: 'pacing', label: 'Pacing & Consistency', hint: 'Did it drag or rush, and did quality hold up?' },
    { key: 'ending', label: 'Ending & Payoff', hint: 'Did it land, and was it worth the wait?' },
  ] },
  { id: 'characters', kind: 'core', name: 'Characters & Performances', items: [
    { key: 'characters', label: 'Character Development', hint: 'Do the characters grow and feel real?' },
    { key: 'acting', label: 'Acting / Voice Acting', hint: 'Performances you believe, on screen or in the booth.', show: 'live' },
    { key: 'voice_acting', label: 'Acting / Voice Acting', hint: 'Performances you believe, on screen or in the booth.', show: 'animated' },
  ] },
  { id: 'visual', kind: 'core', name: 'Visual & Technical Craft', items: [
    { key: 'cinematography', label: 'Cinematography & Visuals', hint: 'How it looks: shots, colour, lighting, effects.', show: 'live' },
    { key: 'animation', label: 'Animation Quality', hint: 'The animation itself: movement, detail and style.', toggle: true },
    { key: 'art_visuals', label: 'Art & Visuals', hint: 'How it looks: art style, backgrounds, colour and lighting.', show: 'animated' },
    { key: 'char_designs', label: 'Character Designs', hint: 'Memorable, well-made character designs.', show: 'animated' },
  ] },
  { id: 'overall', kind: 'core', name: 'Overall Experience', items: [
    { key: 'enjoyment', label: 'Overall Enjoyment', hint: 'Forget the parts: how much did you enjoy it?' },
  ] },
  { id: 'intrigue', kind: 'bonus', name: 'Narrative Intrigue', items: [
    { key: 'plottwist', label: 'Plot Twist Execution', hint: 'Twists that surprise but still make sense.' },
    { key: 'intellect', label: 'Intellectual Engagement', hint: 'Makes you think and stays with you.' },
  ] },
  { id: 'emotion', kind: 'bonus', name: 'Emotional Resonance & Relationships', items: [
    { key: 'emotional', label: 'Emotional Impact', hint: 'Did it make you feel something?' },
    { key: 'comfort', label: 'Comfort & Feel-Good Appeal', hint: 'A warm, easy watch you’d happily come back to.' },
    { key: 'romance', label: 'Romantic Chemistry', hint: 'Do the couples actually work on screen?' },
    { key: 'villains', label: 'Protagonist–Antagonist Dynamic', hint: 'Is the hero and villain clash worth watching?' },
  ] },
  { id: 'atmosphere', kind: 'bonus', name: 'Atmosphere & Genre Appeal', items: [
    { key: 'suspense', label: 'Suspense & Tension', hint: 'Did it keep you on edge?' },
    { key: 'horror', label: 'Horror Effectiveness', hint: 'Did it actually scare or unsettle you?' },
    { key: 'funny', label: 'Humour & Comedy', hint: 'How often did it make you laugh?' },
  ] },
  { id: 'creative', kind: 'bonus', name: 'Creative Identity & Sound', items: [
    { key: 'originality', label: 'Originality & Uniqueness', hint: 'Fresh ideas you haven’t seen before.' },
    { key: 'music', label: 'Music & Soundtrack', hint: 'Score and songs that lift it.' },
    { key: 'sound', label: 'Sound & Dialogue Clarity', hint: 'Clear, balanced sound: can you follow every word over the music and effects? Not the soundtrack or the writing.', show: 'live' },
    { key: 'vfx', label: 'CGI & Visual Effects', hint: 'Effects that look real and serve the story, not distract from it.', show: 'live' },
  ] },
  { id: 'spectacle', kind: 'bonus', name: 'Entertainment & Spectacle', items: [
    { key: 'spectacle', label: 'Action & Spectacle', hint: 'Fights, set pieces and big moments.', show: 'live' },
    { key: 'action', label: 'Action & Spectacle', hint: 'Fights, set pieces and big moments.', show: 'animated' },
    { key: 'quotes', label: 'Memorable Dialogue & Quotes', hint: 'Lines you’ll still be quoting.' },
    { key: 'rewatch', label: 'Rewatchability', hint: 'Would you happily watch it again?' },
    { key: 'bingeable', label: 'Binge Appeal', hint: 'Hard to stop at one episode.', show: 'shows' },
  ] },
];
const MSS_RATING_LABEL = Object.fromEntries(MSS_RATING_GROUPS.flatMap(g => g.items.map(r => [r.key, r.label])));

// Which ratings a title has: animated → anime / cartoons, movie → no Binge Appeal
function mssRatingFits(r, animated, movie) {
  return !r.show || r.show === 'all' || (r.show === 'live' && !animated) || (r.show === 'animated' && animated) || (r.show === 'shows' && !movie);
}
// The groups for a title, each with only the ratings it has. Live action's Animation Quality is in its group, marked toggle.
function mssRatingGroups(cat, isMovie = cat === 'movies') {
  const animated = cat === 'anime' || cat === 'cartoons';
  return MSS_RATING_GROUPS.map(g => ({ ...g, items: g.items.filter(r => mssRatingFits(r, animated, isMovie)).map(r => ({ ...r, toggle: r.toggle && !animated })) }));
}
// One rating's value on a title, for sorting. Acting and Action have a separate key for anime and cartoons,
// so either key reads the one that fits this title.
function mssRatingValue(e, key) {
  const animated = e?.cat === 'anime' || e?.cat === 'cartoons';
  const k = { acting: 'voice_acting', voice_acting: 'voice_acting', spectacle: 'action', action: 'action' }[key];
  const real = !k ? key : animated ? k : { voice_acting: 'acting', action: 'spectacle' }[k];
  const v = e?.ratings?.[real];
  return v !== undefined && v !== null && v !== '' && !isNaN(Number(v)) ? Number(v) : null;
}
// The "Specific Rating" sort list, under each group's name. With no category (a page mixing them all),
// every rating once: Acting / Voice Acting and Action & Spectacle are one choice each.
function mssRatingSortOptions(cat) {
  const seen = new Set();
  return (cat ? mssRatingGroups(cat) : MSS_RATING_GROUPS).flatMap(g => g.items
    .filter(r => !seen.has(r.label) && seen.add(r.label))
    .map(r => ({ key: r.key, label: r.label, group: g.name })));
}
const mssRatingSortLabel = key => MSS_RATING_LABEL[key] || key;
// For the score formula and the older pages: the flat lists, with live action's optional Animation Quality left out (it's added only when rated)
function getRatings(cat, isMovie = cat === 'movies') {
  const groups = mssRatingGroups(cat, isMovie);
  const flat = kind => groups.filter(g => g.kind === kind).flatMap(g => g.items).filter(r => !r.toggle).map(({ key, label }) => ({ key, label }));
  return { core: flat('core'), bonus: flat('bonus') };
}
// A title's saved ratings, grouped: [{ id, name, kind, avg, items: [{ key, label, v }] }]. Only rated ones, empty groups left out.
function mssRatedGroups(ratings, cat, isMovie) {
  const r = ratings || {}, has = k => r[k] !== undefined && r[k] !== null && r[k] !== '' && !isNaN(Number(r[k]));
  return mssRatingGroups(cat, isMovie).map(g => {
    const items = g.items.filter(x => has(x.key)).map(x => mssEleven(r, x.key) ? { key: x.key, label: x.label, v: 10, eleven: true } : { key: x.key, label: x.label, v: Number(r[x.key]) });
    return items.length ? { id: g.id, name: g.name, kind: g.kind, items, avg: items.reduce((a, x) => a + x.v, 0) / items.length } : null;
  }).filter(Boolean);
}
// Up to 4 bonus ratings that fit a title, from its genres and type. Rated ones aren't suggested.
const MSS_RATING_SUGGEST = [
  [['Horror'], ['horror', 'suspense']],
  [['Thriller', 'Mystery', 'Crime'], ['suspense', 'plottwist']],
  [['Comedy'], ['funny', 'comfort']],
  [['Romance'], ['romance', 'emotional']],
  [['Action', 'Adventure'], ['spectacle', 'action']],
  [['Science Fiction', 'Fantasy'], ['originality', 'intellect']],
  [['Drama'], ['emotional']],
  [['Animation'], ['music']],
];
function mssRatingSuggest(cat, isMovie, genres, ratings) {
  const have = new Set(mssGenreList(genres || [])), out = [];
  const add = k => { if (!out.includes(k)) out.push(k); };
  MSS_RATING_SUGGEST.forEach(([gs, keys]) => { if (gs.some(g => have.has(g))) keys.forEach(add); });
  if (cat === 'anime' || cat === 'cartoons') add('music');
  if (!isMovie) add('bingeable');
  const r = ratings || {};
  const fits = new Set(mssRatingGroups(cat, isMovie).flatMap(g => g.items.map(x => x.key)));
  return out.filter(k => fits.has(k) && (r[k] === undefined || r[k] === null || r[k] === '')).slice(0, 4);
}

/* ── Score calculation ── */
// Final = 70% Core avg (excl. enjoyment) + 20% Enjoyment + 10% Bonus avg
// A season anthology rated season by season (mssBySeason): the average of its seasons instead.
// A joke (owner, 18 Dec 2026; sql/186): a title carrying ratings._eleven always shows its Overall Enjoyment as a rainbow 11,
// to everyone, whatever was picked. It's saved and counted as a 10, so no score or average goes past the scale.
const mssEleven = (ratings, key) => key === 'enjoyment' && !!ratings?._eleven;
function calcFinal(ratings, cat) {
  if (!ratings) return null;
  const bySeason = mssSeasonsAvg(ratings);
  if (bySeason != null) return bySeason;
  const { core: coreArr, bonus: bonusArr } = getRatings(cat, cat === 'movies' || ratings._media_type === 'movie');
  const isAnimated = cat === 'anime' || cat === 'cartoons';
  // Core keys — for non-animated, add animation if it was rated via toggle
  const coreKeys = coreArr.filter(r => r.key !== 'enjoyment').map(r => r.key);
  if (!isAnimated) {
    const av = ratings.animation;
    if (av !== undefined && av !== null && av !== '') coreKeys.push('animation');
  }
  const coreVals = coreKeys.map(k => ratings[k]).filter(v => v !== undefined && v !== null && v !== '');
  if (!coreVals.length) return null;
  const coreAvg = coreVals.reduce((a, b) => a + Number(b), 0) / coreVals.length;
  const enjoyment = ratings._eleven ? 10 : ratings['enjoyment'];
  const hasEnjoyment = enjoyment !== undefined && enjoyment !== null && enjoyment !== '';
  const bonusVals = bonusArr.map(r => ratings[r.key]).filter(v => v !== undefined && v !== null && v !== '');
  const hasBonus = bonusVals.length > 0;
  const bonusAvg = hasBonus ? bonusVals.reduce((a, b) => a + Number(b), 0) / bonusVals.length : 0;
  let score;
  if (hasEnjoyment && hasBonus) {
    score = (0.70 * coreAvg) + (0.20 * Number(enjoyment)) + (0.10 * bonusAvg);
  } else if (hasEnjoyment) {
    score = (0.70 * coreAvg) + (0.30 * Number(enjoyment));
  } else if (hasBonus) {
    score = (0.70 * coreAvg) + (0.30 * bonusAvg);
  } else {
    score = coreAvg;
  }
  return Math.min(10, Math.floor(score * 100) / 100);
}

function calcObjective(ratings, cat) {
  if (!ratings) return null;
  const { core: coreArr } = getRatings(cat);
  const isAnimated = cat === 'anime' || cat === 'cartoons';
  const coreKeys = coreArr.filter(r => r.key !== 'enjoyment').map(r => r.key);
  if (!isAnimated) {
    const av = ratings?.animation;
    if (av !== undefined && av !== null && av !== '') coreKeys.push('animation');
  }
  const coreVals = coreKeys.map(k => ratings[k]).filter(v => v !== undefined && v !== null && v !== '');
  if (!coreVals.length) return null;
  return Math.round((coreVals.reduce((a, b) => a + Number(b), 0) / coreVals.length) * 100) / 100;
}

// The three parts of the score (Core 70% · Enjoyment 20% · Bonus 10%), each an average or null — the Edit page's tab bar
function mssScoreParts(ratings, cat, isMovie) {
  const r = ratings || {}, has = v => v !== undefined && v !== null && v !== '';
  const { core, bonus } = getRatings(cat, isMovie);
  const coreKeys = core.filter(x => x.key !== 'enjoyment').map(x => x.key);
  if (cat !== 'anime' && cat !== 'cartoons' && has(r.animation)) coreKeys.push('animation');
  const avg = l => l.length ? l.reduce((a, b) => a + Number(b), 0) / l.length : null;
  return { core: avg(coreKeys.map(k => r[k]).filter(has)), enjoyment: has(r.enjoyment) ? Number(r.enjoyment) : null, bonus: avg(bonus.map(x => r[x.key]).filter(has)) };
}

/* ── Live score — always recalculate from ratings when available ── */
function liveScore(e) {
  if (!e) return null;
  const calc = e.ratings ? calcFinal(e.ratings, e.cat) : null;
  return calc != null ? calc : (e.final_score != null ? Number(e.final_score) : null);
}
// A score that counts toward averages, matches and rankings — a dropped title's never does (071)
function mssCountedScore(e) { return e && e.status !== 'dropped' ? liveScore(e) : null; }

/* ── Entertainment identity: who someone is as a viewer, from their own library (watched titles only) ──
   The profile's side card (profile-v2.js) and the Export Studio's taste image (export-image.js) both use this one.
   How much they watch a genre and how they rate it count the same (owner, 24 Dec 2026: “neither factor should overpower the other”):
     watched  its share of their titles against their most watched genre's (0–1)
     rated    its average against their overall one (0.5 = the same; ± half a point per point, 0.1–1), first pulled towards the overall
              average as if it had ID_PULL more titles scored exactly that, so a few titles can't swing it
     score    √(watched × rated) — a genre needs both; only genres with 3+ titles and 10%+ of what they watch are in it
   The highest wins; under 20% of what they watch, or a score under ID_BAR → All-Rounder. A genre counts once per title. The tags are the
   first three, the winner first, each with its own share and average — the very numbers the line under the name uses.
   picks: up to three genres they chose themselves (profile_layout.idn) come before all that, in their order: the first names them.
   Any of the site's genres (MSS_ALL_GENRES) can be picked; Automatic only ever gives one of the 19 in IDENTITY, with Kids counted as
   Family, Soap as Drama, News as Documentary and Talk as Reality. Picked, those have their own numbers (stats' folded).
   by 'watched' (Rewind: “… led your year”) → the biggest share of what they've watched, weighted a little by its scores. There Drama and
   Comedy need a bigger share (50% / 35%, others 25%; 15% is enough when they score it 0.5+ above their average). Too few titles
   carry genres → the kind they watch most (Movies, TV, Anime, Cartoons). Under MSS_ID_MIN watched titles → no name yet
   (it would only be a guess), unless they picked: { n } only.
   mssIdentity(entries, you = 'you watch', by = 'both', picks = []) → { n, avg, tags: [{ g, pct, avg }], lean, tone, name, key, why, picked }
     key: the emblem's (MSSMedal.identity) · mssIdentity.genres: [{ g, name }] to choose from · .picks(profile) → theirs, checked · .stats(entries) */
const MSS_ID_MIN = 10;
// what kind of scorer an average makes you — the identity card's trait (and the taste image's)
const mssScorerTone = avg => avg == null ? null : avg >= 8.25 ? 'Generous scorer' : avg >= 6.75 ? 'Balanced scorer' : 'Tough critic';
const mssIdentity = (() => {
  const GENRE_ALIAS = { 'Sci-Fi & Fantasy': 'Science Fiction', 'Action & Adventure': 'Action', 'War & Politics': 'War', Kids: 'Family', Soap: 'Drama', News: 'Documentary', Talk: 'Reality', 'TV Movie': null };
  const IDENTITY = {
    Drama: 'Drama Enthusiast', Comedy: 'Comedy Fan', Action: 'Action Junkie', Adventure: 'Adventure Seeker', Animation: 'Animation Lover',
    'Science Fiction': 'Sci-Fi Explorer', Fantasy: 'Fantasy Dreamer', Horror: 'Horror Hound', Thriller: 'Thriller Fan', Crime: 'Crime Buff',
    Mystery: 'Mystery Solver', Romance: 'Romantic at Heart', Documentary: 'Documentary Devotee', Family: 'Family Viewer', History: 'History Buff',
    War: 'War Story Buff', Western: 'Western Rider', Music: 'Music Lover', Reality: 'Reality Watcher',
  };
  // …and the genres you can pick but Automatic never gives
  const PICK_ONLY = {
    Kids: 'Kid at Heart', Soap: 'Soap Superfan', News: 'Headline Chaser', Talk: 'Talk Show Regular', 'TV Movie': 'TV Movie Buff',
    Psychological: 'Mind Reader', 'Slice of Life': 'Slice of Life Lover', Sports: 'Sports Fanatic', Supernatural: 'Supernatural Sleuth', Mecha: 'Mecha Pilot',
    'Magical Girl': 'Magical Girl Guardian', Isekai: 'Isekai Wanderer', Shounen: 'Shounen Hero', Seinen: 'Seinen Connoisseur', Shoujo: 'Shoujo Sweetheart', Josei: 'Josei Admirer',
    Biography: 'Life Story Collector', Heist: 'Heist Mastermind', Historical: 'Period Piece Lover', Medical: 'Medical Drama Fan', Musical: 'Show Tune Singer',
    Political: 'Political Strategist', Space: 'Space Voyager', Superhero: 'Superhero Sidekick',
  };
  const nameOf = g => IDENTITY[g] || PICK_ONLY[g] || `${short(g)} Fan`;    // a genre added to the site later can be picked at once
  const SHARE_BAR = { Drama: 0.5, Comedy: 0.35 };                        // by 'watched' only
  const ID_PULL = 10, ID_SHARE = 0.1, ID_LEAD = 0.2, ID_BAR = 0.55;
  const CAT_ID = { movies: ['Film Buff', 'movies'], tv: ['Series Binger', 'TV shows'], anime: ['Anime Fan', 'anime'], cartoons: ['Cartoon Fan', 'cartoons'] };
  const done = e => e.status === 'completed' || e.status === 'ongoing';
  const isMovie = e => typeof mssIsMovieEntry === 'function' ? mssIsMovieEntry(e) : e.cat === 'movies';
  const sc = e => { const v = mssCountedScore(e); return v == null ? null : Number(v); };
  const mean = s => s.length ? s.reduce((p, q) => p + q, 0) / s.length : null;
  const short = g => g === 'Science Fiction' ? 'Sci-Fi' : g;
  const WORD = { Kids: 'for kids', Soap: 'soaps', Talk: 'talk shows', 'TV Movie': 'TV movies', 'Magical Girl': 'magical girl stories', Sports: 'about sports',
    Heist: 'heists', Medical: 'medical drama', Musical: 'musicals', Space: 'set in space', Superhero: 'superhero stories' };   // “12% of what you watch is …”
  const word = g => typeof MSSI18n !== 'undefined' && !/^en/.test(MSSI18n.lang) ? short(g) : WORD[g] || short(g).toLowerCase();   // other languages know the genre's own name only
  // every genre in what they've watched, most watched first: { g, n titles, s scores, share, a average } — the one source of the card's numbers.
  // folded: the same for the genres Automatic counts as another one (Kids…), on their own
  function stats(entries) {
    const G = {}, F = {}, w = (entries || []).filter(done); let tagged = 0, any = 0;
    const add = (to, g, v) => { const x = to[g] || (to[g] = { g, n: 0, s: [] }); x.n++; if (v != null) x.s.push(v); };
    const rows = (of, total) => Object.values(of).map(x => ({ ...x, share: x.n / total, a: mean(x.s) })).sort((a, b) => b.n - a.n);
    w.forEach(e => {
      const own = typeof mssGenreList === 'function' ? mssGenreList(e.genres) : (e.genres || []), v = sc(e);
      if (own.length) any++;
      own.forEach(g => { if (g in GENRE_ALIAS) add(F, g, v); });
      const gs = new Set(own.map(g => g in GENRE_ALIAS ? GENRE_ALIAS[g] : g).filter(Boolean));
      if (!gs.size) return;
      tagged++;
      gs.forEach(g => add(G, g, v));
    });
    return { w, tagged, list: rows(G, tagged), folded: rows(F, any) };
  }
  const picksOf = p => { const v = p?.profile_layout?.idn; return Array.isArray(v) ? [...new Set(v)].filter(g => MSS_ALL_GENRES.includes(g)).slice(0, 3) : []; };
  function identity(entries, you = 'you watch', by = 'both', picks = []) {
    const { w, tagged, list, folded } = stats(entries), enough = w.length >= MSS_ID_MIN;
    if (!enough && !picks.length) return { n: w.length };
    const all = w.map(sc).filter(v => v != null), avg = mean(all), mv = w.length ? w.filter(isMovie).length / w.length : 0;
    const out = { n: w.length, avg, tags: [],
      lean: !enough ? null : mv >= 0.65 ? 'Mostly films' : mv <= 0.35 ? 'Mostly series' : 'Films and series',
      tone: enough ? mssScorerTone(avg) : null };
    const tag = x => ({ g: short(x.g), pct: x.n ? Math.max(1, Math.round(x.share * 100)) : null, avg: x.a });
    const line = x => `${tag(x).pct}% of what ${you} is ${word(x.g)}` + (x.a != null ? ` · rated ${x.a.toFixed(2)} across ${x.s.length} ${x.s.length === 1 ? 'title' : 'titles'}` : '');
    if (picks.length) {
      const mine = picks.map(g => (g in GENRE_ALIAS ? folded : list).find(x => x.g === g) || { g, n: 0, s: [], share: 0, a: null }), top = mine[0];
      return { ...out, picked: true, tags: mine.map(tag), name: nameOf(top.g), key: top.g, why: top.n ? line(top) : 'A favorite genre, nothing watched in it yet' };
    }
    const none = why => ({ ...out, name: 'All-Rounder', key: 'All-Rounder', why });
    if (by === 'both' && tagged >= w.length / 2) {
      const most = list.find(x => IDENTITY[x.g])?.share || 1;
      const ranked = list.filter(x => IDENTITY[x.g] && x.n >= 3 && x.share >= ID_SHARE).map(x => {
        const up = avg == null ? 0 : (x.s.reduce((p, q) => p + q, 0) + ID_PULL * avg) / (x.s.length + ID_PULL) - avg;
        return { ...x, score: Math.sqrt(x.share / most * Math.max(0.1, Math.min(1, 0.5 + up / 2))) };
      }).sort((a, b) => b.score - a.score || b.n - a.n);
      out.tags = ranked.slice(0, 3).map(tag);
      const top = ranked[0], next = ranked[1];
      if (!top || top.share < ID_LEAD || top.score < ID_BAR) return none(`${list.length} genres in what ${you} — none takes over`);
      return { ...out, name: IDENTITY[top.g], key: top.g, why: line(top) + (next && next.score >= top.score * 0.96 ? ` · ${word(next.g)} close behind` : '') };
    }
    if (tagged >= w.length / 2) {
      const lift = x => avg != null && x.s.length >= 3 ? x.a - avg : 0;
      const weight = x => x.share * (1 + Math.max(-0.5, Math.min(1, lift(x))) * 0.5);
      out.tags = list.slice(0, 3).map(tag);
      const ok = list.filter(x => IDENTITY[x.g] && (x.share >= (SHARE_BAR[x.g] || 0.25) || (x.share >= 0.15 && lift(x) >= 0.5))).sort((a, b) => weight(b) - weight(a));
      return ok.length ? { ...out, name: IDENTITY[ok[0].g], key: ok[0].g, why: line(ok[0]) } : none(`${list.length} genres in what ${you} — none takes over`);
    }
    // not enough genres: the kind of title
    const cats = Object.keys(CAT_ID).map(c => ({ c, n: w.filter(e => e.cat === c).length })).sort((a, b) => b.n - a.n);
    const top = cats[0];
    if (top.n / w.length < 0.5) return none('A bit of everything — no kind of title takes over');
    return { ...out, name: CAT_ID[top.c][0], key: top.c, why: `${Math.round(top.n / w.length * 100)}% of what ${you} is ${CAT_ID[top.c][1]}` };
  }
  return Object.assign(identity, { stats, picks: picksOf, genres: MSS_ALL_GENRES.map(g => ({ g, label: short(g), name: nameOf(g) })) });
})();

/* ── Taste match (Social → Compare, friend cards, friends' profiles) ──
   How closely two people's scores line up on the titles they've both rated:
   100% = the same scores, −12 points per point of average difference.
   pct is null until there are MSS_MATCH_MIN titles rated by both (fewer is noise). */
const MSS_MATCH_MIN = 3;
function mssTasteMatch(mine, theirs) {
  const key = e => e.tmdb_id && e.tmdb_type ? `t:${e.tmdb_type}:${e.tmdb_id}` : `n:${e.cat}:${(e.title || '').trim().toLowerCase()}`;
  const idx = {};
  (mine || []).forEach(e => { idx[key(e)] = e; });
  const pairs = [];
  (theirs || []).forEach(t => {
    const m = idx[key(t)]; if (!m) return;
    const a = mssCountedScore(m), b = mssCountedScore(t);
    pairs.push({ m, t, a: a != null ? Number(a) : null, b: b != null ? Number(b) : null });
  });
  const rated = pairs.filter(p => p.a != null && p.b != null);
  const avgDiff = rated.length ? rated.reduce((s, p) => s + Math.abs(p.a - p.b), 0) / rated.length : null;
  return { pairs, rated, shared: pairs.length, avgDiff, pct: rated.length >= MSS_MATCH_MIN ? Math.max(0, Math.round(100 - avgDiff * 12)) : null };
}

/* ── Favorites chips display helper ── */
function _favEsc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function renderFavChips(ratings, cat) {
  const f = ratings?._favorites;
  const low = ratings?._lowlights || ratings?._favorites?._lowlights;
  if (!f && !low) return '';
  const isMovies = cat === 'movies';
  const chips = [];
  if (f?.character) chips.push(`<span class="fav-chip"><span class="fav-chip-label">Fav Character</span><span class="fav-chip-val" translate="no">${_favEsc(mssCharName(f.character))}</span></span>`);
  if (f?.episode && !isMovies) chips.push(`<span class="fav-chip"><span class="fav-chip-label">Fav Episode</span><span class="fav-chip-val">${_favEsc(f.episode)}</span></span>`);
  if (f?.season && !isMovies) chips.push(`<span class="fav-chip"><span class="fav-chip-label">Fav Season</span><span class="fav-chip-val">${_favEsc(f.season)}</span></span>`);
  if (low?.character) chips.push(`<span class="fav-chip low-chip"><span class="fav-chip-label">Least Fav Character</span><span class="fav-chip-val" translate="no">${_favEsc(mssCharName(low.character))}</span></span>`);
  if (low?.episode && !isMovies) chips.push(`<span class="fav-chip low-chip"><span class="fav-chip-label">Least Fav Episode</span><span class="fav-chip-val">${_favEsc(low.episode)}</span></span>`);
  if (low?.season && !isMovies) chips.push(`<span class="fav-chip low-chip"><span class="fav-chip-label">Least Fav Season</span><span class="fav-chip-val">${_favEsc(low.season)}</span></span>`);
  return chips.length ? `<div class="fav-chips">${chips.join('')}</div>` : '';
}

/* ── Auth helpers ── */
async function getCurrentUser() {
  if (!sb) return null;
  const { data: { session } } = await sb.auth.getSession();
  return session?.user || null;
}

async function requireAuth(redirect = 'login.html') {
  const user = await getCurrentUser();
  if (!user) { window.location.href = redirect; return null; }
  return user;
}

// getProfile() lives in db.js (loaded on every page that needs it).

async function handleLogout() {
  // this account only: it's taken off the device's saved accounts and signed out;
  // any other saved account stays one tap away on the sign-in page
  try { const { data: { session } } = await sb.auth.getSession(); if (session) MSSAccounts.forget(session.user.id); } catch {}
  if (sb) await sb.auth.signOut();
  window.location.href = 'login.html';
}

/* ══════════════════════════════════════════
   MSSAccounts — several accounts on one device, Instagram-style
   (e.g. your own + msf_official). Each account you sign in to is kept here
   (its session, always the newest one, plus name + picture) so you can
   switch without typing the password again.
     MSSAccounts.list()          saved accounts [{ id, username, display_name, avatar_url }]
     MSSAccounts.switchTo(id)    become that account (back to the home page)
     MSSAccounts.add()           keep this account, sign in to another one
     MSSAccounts.forget(id)      take an account off this device
     MSSAccounts.setProfile(id, profile)   keep the name / picture current (nav.js)
   Sessions live in this browser only (like the normal sign-in does); signing
   out of an account forgets it here.
══════════════════════════════════════════ */
const MSSAccounts = (() => {
  const KEY = 'msf_accounts';
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  const write = a => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, 5))); } catch {} };
  function keep(session) {
    if (!session?.user || !session.refresh_token) return;
    const a = read(), u = session.user, i = a.findIndex(x => x.id === u.id);
    const meta = u.user_metadata || {};
    const row = { ...(i >= 0 ? a[i] : {}), id: u.id, at: session.access_token, rt: session.refresh_token };
    if (!row.username) row.username = meta.username || (u.email || '').split('@')[0];
    if (i >= 0) a[i] = row; else a.push(row);
    write(a);
  }
  // every new token goes straight in, so the saved one is never stale
  if (sb) sb.auth.onAuthStateChange((ev, session) => { if (session) keep(session); });
  const pub = x => ({ id: x.id, username: x.username, display_name: x.display_name || '', avatar_url: x.avatar_url || '' });
  function forget(id) { write(read().filter(x => x.id !== id)); mssForgetKeys(id); mssForgetData(id); }
  async function switchTo(id) {
    const t = read().find(x => x.id === id); if (!t) return false;
    const { data, error } = await sb.auth.setSession({ access_token: t.at, refresh_token: t.rt });
    if (error || !data?.session) {
      forget(id);
      showToast(`@${t.username} needs to sign in again.`, 'err');
      return false;
    }
    keep(data.session);
    sessionStorage.clear();          // per-account caches (admin check, spotlight…) start fresh
    window.location.href = 'index.html';
    return true;
  }
  async function add() {
    const { data: { session } } = await sb.auth.getSession();
    if (session) keep(session);
    // leave without signing out (that would end the saved session): just clear the active one here
    try { localStorage.removeItem(sb.auth.storageKey); } catch {}
    sessionStorage.clear();
    window.location.href = 'login.html?add=1';
  }
  function setProfile(id, p) {
    const a = read(), x = a.find(r => r.id === id); if (!x || !p) return;
    Object.assign(x, { username: p.username || x.username, display_name: p.display_name || '', avatar_url: safeURL(p.avatar_url) || '' });
    write(a);
  }
  return { list: () => read().map(pub), switchTo, add, forget, setProfile, keep };
})();

// Word filter (migration 038): false when the name has a blocked word. If the
// check can't run it says yes — the database still enforces it on save.
async function isUsernameAllowed(username) {
  try {
    const { data, error } = await sb.rpc('mss_username_allowed', { p_name: username });
    return error ? true : data !== false;
  } catch { return true; }
}
const isUsernameBlockedError = e => /USERNAME_NOT_ALLOWED/.test(e?.message || '');

/* ── Picture check (MSSImageCheck) ──
   Before a profile photo or poster is uploaded, an image-safety model
   (nsfwjs, runs on the device — the picture never goes anywhere to be
   checked) looks at it. Clearly sexual pictures are refused, the person is
   told, and a flag is logged for the admins (migration 040). Pictures it
   isn't sure about are uploaded, then sent to the admins' review queue
   (migration 041). The model (~4 MB) only downloads the first time someone
   picks a picture. If it can't load, the upload goes ahead. */
const MSSImageCheck = (() => {
  // served from this site (js/vendor) — fixed versions, and no outside server sees the upload page
  const TF = 'js/vendor/tfjs-4.22.0.min.js';
  const NSFW = 'js/vendor/nsfwjs-4.4.0.min.js';
  // the library's browser file doesn't include its model: these two give it the default one (window.model, window.group1_shard1of1)
  const MODEL = ['js/vendor/nsfwjs-model/model-4.4.0.min.js', 'js/vendor/nsfwjs-model/group1-shard1of1-4.4.0.min.js'];
  let modelP = null;
  const script = src => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.async = true; s.crossOrigin = 'anonymous'; s.onload = res; s.onerror = rej;
    document.head.appendChild(s);
  });
  const model = () => (modelP ||= (async () => {
    if (!window.tf) await script(TF);
    if (!window.nsfwjs) await script(NSFW);
    if (!window.group1_shard1of1) await Promise.all(MODEL.map(script));
    return window.nsfwjs.load();
  })().catch(err => { modelP = null; throw err; }));
  // in a worker (image-check-worker.js), so the page never freezes; a browser that can't → here on the page, as before
  let workerP = null, seq = 0;
  const worker = () => (workerP ||= new Promise((res, rej) => {
    const w = new Worker('js/image-check-worker.js');
    w.onerror = e => rej(e.message || 'worker');
    w.onmessage = e => e.data.ready ? res(w) : rej(e.data.err);
  }));
  const ask = (w, blob) => new Promise((res, rej) => {
    const id = ++seq, on = e => { if (e.data.id !== id) return; w.removeEventListener('message', on); e.data.scores ? res(e.data.scores) : rej(e.data.err); };
    w.addEventListener('message', on); w.postMessage({ id, blob });
  });
  async function image(blob) {
    const url = URL.createObjectURL(blob), img = new Image();
    try { img.src = url; await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
  }
  async function look(blob) {
    try { return await ask(await worker(), blob); }
    catch (err) { console.warn('Picture check: not in the background', err); return (await model()).classify(await image(blob)); }
  }
  // false = refused. Anything else = fine to upload; { review: score } = upload, then pass it to review().
  // where: 'profile photo' / 'poster' (for the admins' flag)
  async function allowed(blob, where) {
    let scores;
    try {
      scores = Object.fromEntries((await look(blob)).map(p => [p.className, p.probability]));
    } catch (err) { console.warn('Picture check unavailable:', err); return true; }
    const explicit = (scores.Porn || 0) + (scores.Hentai || 0);
    if (explicit < 0.6) return explicit >= 0.15 || (scores.Sexy || 0) >= 0.4 ? { review: Math.max(explicit, scores.Sexy || 0) } : true;
    sb.rpc('mss_report_image', { p_where: where }).then(() => {}, () => {});
    await showConfirm({
      title: 'This picture can’t be used',
      message: 'It looks like it doesn’t follow MyScreenFolio’s community rules. Please choose a different picture.',
      confirmText: 'Choose another', cancelText: null, iconName: 'image', danger: false,
    });
    return false;
  }
  // after the upload: borderline pictures go to the admins' queue (kind: 'avatar' / 'poster' / 'banner' / 'backdrop' — a title's, sql/161)
  function review(verdict, kind, url) {
    if (verdict?.review == null || !url) return;
    sb.rpc('mss_flag_picture', { p_kind: kind, p_url: url, p_score: Number(verdict.review.toFixed(3)) }).then(() => {}, () => {});
  }
  return { allowed, review, preload: () => worker().catch(() => {}) };
})();

/* ── Toast ──
   One at a time, bottom centre (above the bottom bar on phones); a new one replaces the old.
   showToast(message)                       4s
   showToast(message, 'err', { retry })     red ! icon, plus Retry when retry is given
   _mssToastShow(message, { lead, label, onClick, ms })  lead: HTML on the left (a new notification's avatar)
   Hovering or focusing it pauses the clock. Announced politely (role=status). */
const _mssToast = { t: null, left: 0, at: 0 };
function _mssToastEl() {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  if (!t._mssBound) {
    t._mssBound = true;
    t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite');
    const pause = () => { if (!_mssToast.t) return; clearTimeout(_mssToast.t); _mssToast.t = null; _mssToast.left -= Date.now() - _mssToast.at; t.classList.add('is-paused'); };
    const resume = () => { if (_mssToast.t || !t.classList.contains('visible') || t.matches(':hover') || t.contains(document.activeElement)) return; t.classList.remove('is-paused'); _mssToastRun(t, Math.max(800, _mssToast.left)); };
    t.addEventListener('pointerenter', pause); t.addEventListener('focusin', pause);
    t.addEventListener('pointerleave', resume); t.addEventListener('focusout', () => setTimeout(resume, 0));
  }
  return t;
}
function _mssToastRun(t, ms) {
  clearTimeout(_mssToast.t);
  _mssToast.left = ms; _mssToast.at = Date.now();
  _mssToast.t = setTimeout(() => { _mssToast.t = null; t.classList.remove('visible'); }, ms);
}
function _mssToastShow(msg, { type = 'ok', label = '', onClick = null, ms = 4000, lead = '' } = {}) {
  const t = _mssToastEl();
  t.innerHTML = `${type === 'err' ? '<span class="toast-ic" aria-hidden="true">!</span>' : lead}<span class="toast-msg"></span>${label ? '<button type="button" class="toast-undo"></button><span class="toast-bar" aria-hidden="true"></span>' : ''}`;
  t.querySelector('.toast-msg').textContent = msg;
  t.className = 'toast visible' + (type === 'err' ? ' toast-err' : '') + (label ? ' toast-has-undo' : '');
  delete t.dataset.skin;                                            // an event's title skin is only for its own save (mssEntrySaved)
  delete t.dataset.saveOf;                                          // whose save it confirms, when it's one (diary.js "Logged") — mssTxSend
  t.style.setProperty('--toast-ms', ms + 'ms');
  document.documentElement.style.setProperty('--toast-h', t.offsetHeight + 'px');   // phones: Create rises just above it (css/style.css)
  _mssToastRun(t, ms);
  const btn = t.querySelector('.toast-undo');
  if (btn) { btn.textContent = label; btn.onclick = () => { clearTimeout(_mssToast.t); _mssToast.t = null; onClick(btn, t); }; }
  return t;
}
function showToast(msg, type = 'ok', { retry } = {}) {
  if (type === 'err' && retry) return _mssToastShow(msg, { type, label: 'Retry', ms: 6000, onClick: () => { _mssToastEl().classList.remove('visible'); retry(); } });
  return _mssToastShow(msg, { type });
}

/* ── Toast with Undo ──
   showUndoToast(message, undoFn, ms = 6000): the usual toast plus an "Undo"
   button and a bar that runs down for the time left. undoFn may be async;
   when it finishes the toast says "Undone." (or explains if it couldn't).
   showActionToast(message, label, onClick, ms) is the same toast with any button. */
// The MSF logo as a canvas, for anything drawn (cards, charts, exports, PDFs): the Ivory one on dark, the Forest one on light
const _mssLogoCv = {};
function mssBrandLogo(dark) {
  const k = dark ? 'dark' : 'light';
  return _mssLogoCv[k] ||= new Promise(ok => {
    const im = new Image();
    im.onload = () => { const cv = document.createElement('canvas'); cv.width = 1401; cv.height = 594; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); ok(cv); };
    im.onerror = () => { delete _mssLogoCv[k]; ok(null); };
    im.src = `icons/logo-${k}.svg`;
  });
}
const mssBrandLogos = async () => ({ dark: await mssBrandLogo(true), light: await mssBrandLogo(false) });

// A laptop or desktop, a touch-screen Windows one too (an iPad says it's a Mac, but has a touch screen)
const mssIsComputer = () => !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && !(/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

// Save a finished canvas as a PNG — the same way everywhere (Create Card, Episodes export):
// phones / tablets get the share sheet (Save Image, Save to Files, Copy, AirDrop…);
// without one, phones show the picture in `previewEl` to long-press; computers download it.
// fileOnly: never the share sheet (Create Card on a computer has its own Share button).
// Call it straight from the tap (the share sheet needs that). Throws if the canvas can't be saved.
async function mssSaveImage(canvas, filename, previewEl, fileOnly) {
  const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
  if (!blob) throw new Error('toBlob returned null (likely a tainted canvas)');
  const file = new File([blob], filename, { type: 'image/png' });
  if (!fileOnly && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'MyScreenFolio' }); return; }
    catch (err) { if (err && err.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && previewEl) {
    previewEl.innerHTML = `<img src="${url}" alt="${escHTML(filename)}" style="width:100%;height:auto;border-radius:8px;display:block;">
      <a href="${url}" download="${escHTML(filename)}" target="_blank" rel="noopener" style="display:block;text-align:center;margin-top:10px;font-size:13px;color:var(--olive-light);">Tap here to open the full image →</a>`;
    showToast('Long-press the image to save it.');
    return;
  }
  const link = document.createElement('a');
  link.download = filename; link.href = url; link.style.display = 'none';
  document.body.appendChild(link); link.click();
  setTimeout(() => { link.remove(); URL.revokeObjectURL(url); }, 200);
}

// A toast with one button (Undo, Change, Set date…) and a bar showing the time left.
function showActionToast(msg, label, onClick, ms = 6000) { return _mssToastShow(msg, { label, onClick, ms }); }
function showUndoToast(msg, undo, ms = 6000) {
  showActionToast(msg, 'Undo', async btn => {
    btn.disabled = true; btn.textContent = 'Undoing…';
    try { await undo(); showToast('Undone.'); }
    catch (err) { console.error('Undo failed:', err); showToast('Couldn’t undo that — please try again.', 'err'); }
  }, ms);
}

/* A title was just saved (the Edit page, a review / note): the toast — with Undo when there's something to put back
   (undo: async () => …; owner, 2 Dec 2026: every save can be undone) — and 'mss:entry-saved' { entry, kind, skin } so
   a live event can answer (events/<slug>/: character replies). kind: 'rating' (its score changed) · 'note' · 'entry'.
   On an event's dressed-up title the toast wears its skin and the event's words.
   before: the whole entry as it was → Undo saves it back and reloads (works after moving to another page too).
   carry: the page is about to move on (the Edit page goes back) → shown on the next page instead (this tab only). */
// a skinned title's own page: its save moment (css/title-skins.css .dd-saved — Dune a ripple of sand, Doom the clamp + flash)
function mssSkinSaved(skin) {
  const el = document.documentElement;
  if (!skin || el.dataset.titleSkin !== skin) return;
  el.classList.add('dd-saved');
  setTimeout(() => el.classList.remove('dd-saved'), 900);
}
function mssEntrySaved(e, { kind = 'entry', msg = 'Saved!', undo = null, before = null, carry = false, tx = null } = {}) {
  // a transmission (mssTxCheck): it takes the toast's place — the save is done either way
  if (tx) {
    const skin = mssSkin(e.tmdb_type || (mssIsMovieEntry(e) ? 'movie' : 'tv'), e.tmdb_id);
    mssSkinSaved(skin);
    mssTxSend(e, tx);
    document.dispatchEvent(new CustomEvent('mss:entry-saved', { detail: { entry: e, kind, skin, tx } }));
    return;
  }
  if (carry) {
    try { sessionStorage.setItem('mss_saved_carry', JSON.stringify({ e, kind, msg, before, at: Date.now() })); } catch {}
    const skin = e ? mssSkin(e.tmdb_type || (mssIsMovieEntry(e) ? 'movie' : 'tv'), e.tmdb_id) : null;
    mssSkinSaved(skin);
    document.dispatchEvent(new CustomEvent('mss:entry-saved', { detail: { entry: e, kind, skin, carried: true } }));
    return;
  }
  if (!undo && before) undo = async () => { await saveEntry(before, before.user_id, before.id); location.reload(); };
  const skin = e ? mssSkin(e.tmdb_type || (mssIsMovieEntry(e) ? 'movie' : 'tv'), e.tmdb_id) : null;
  const text = (skin && typeof MSSEvents !== 'undefined' && MSSEvents.savedLine(skin, kind)) || msg;
  if (undo) showUndoToast(text, undo); else showToast(text);
  if (skin) _mssToastEl().dataset.skin = skin;
  mssSkinSaved(skin);
  document.dispatchEvent(new CustomEvent('mss:entry-saved', { detail: { entry: e, kind, skin } }));
}
/* The transmission (js/character-replies.js) — the Easter egg on two titles, MSS_REPLY_TITLES (owner, 11 Dec 2026; for good
   since msf-v270, no event dates). Your switch (Settings › Preferences › Character replies, kept as the Dunesday choice)
   and the admin's switch on that event say whether it's on at all. */
function mssCharReplyFor(skin) {
  if (skin !== 'dune' && skin !== 'doom') return false;
  if (typeof MSSEvents === 'undefined') return true;
  return MSSEvents.event('dunesday')?.features?.character_replies !== false && MSSEvents.choice('dunesday').replies !== false;
}
/* Does this save send one? Only when a watch is FINISHED and RATED for the first time — a first watch or a rewatch:
   the finished, rated watches after the save (mssWatchPickItems) that weren't before it. Editing a rating, a note or
   anything else changes no watch from unrated to rated, so it never sends one. Each watch at most once: this device
   also remembers every watch it sent one for (so clearing a rating and rating again doesn't send it twice).
   before: the entry as it was (null: a title added just now) → { skin, watch, score } | null */
const _MSS_TX_KEY = 'msf_tx_sent';
const _mssTxSent = () => { try { return JSON.parse(localStorage.getItem(_MSS_TX_KEY) || '{}') || {}; } catch { return {}; } };
function mssTxCheck(e, before) {
  if (!e?.id || typeof mssWatchPickItems !== 'function') return null;
  const skin = mssReplySkin(e.tmdb_type || (mssIsMovieEntry(e) ? 'movie' : 'tv'), e.tmdb_id);
  if (!mssCharReplyFor(skin)) return null;
  // finished: every watch of a Completed / To be continued title; otherwise all but the one you're on
  const rated = x => {
    if (!x) return new Map();
    const fin = mssRewatchCount(x) - (x.status === 'completed' || x.status === 'ongoing' ? 0 : 1);
    return new Map(mssWatchPickItems(x).filter(i => i.score != null && i.watch <= fin).map(i => [i.watch, i.score]));
  };
  const now = rated(e), was = rated(before), sent = _mssTxSent();
  const fresh = [...now.keys()].filter(w => !was.has(w) && !sent[e.id + ':' + w]);
  if (!fresh.length) return null;
  const watch = Math.max(...fresh);
  return { skin, watch, score: now.get(watch) };
}
/* While a transmission plays, it is the save's only confirmation (owner, 11 Dec 2026): the save's own toasts stay
   quiet — mssEntrySaved sends none, and the Diary's "Logged · …" (diary.js, which arrives on its own after the save)
   asks mssSaveQuiet(id) first and stays away for good. One already up for this title is taken down. Nothing is
   queued for later; other toasts (errors, anything not about this save) are untouched. */
const _mssTxQuiet = new Set();
const mssSaveQuiet = id => !!id && _mssTxQuiet.has(id);
function mssTxSend(e, tx) {
  try { const s = _mssTxSent(); s[e.id + ':' + tx.watch] = Date.now(); localStorage.setItem(_MSS_TX_KEY, JSON.stringify(s)); } catch {}
  _mssTxQuiet.add(e.id);
  const quietOff = ev => { if (ev.detail?.entry?.id !== e.id) return; _mssTxQuiet.delete(e.id); document.removeEventListener('mss:tx-closed', quietOff); };
  document.addEventListener('mss:tx-closed', quietOff);
  const t = document.getElementById('toast');
  if (t?.classList.contains('visible') && t.dataset.saveOf === String(e.id)) { clearTimeout(_mssToast.t); _mssToast.t = null; t.classList.remove('visible'); }
  mssLoadScript('js/character-replies.js').then(() => typeof MSSReplies !== 'undefined' && MSSReplies.transmit({ skin: tx.skin, entry: e, watch: tx.watch, score: tx.score }))
    .catch(err => { console.warn('Transmission:', err); showToast('Saved!'); for (const ev of ['mss:tx-closed', 'mss:tx-over']) document.dispatchEvent(new CustomEvent(ev, { detail: { entry: e, watch: tx.watch, kept: false } })); });
}

// "Delete entry?" — and, when the title has watches in your Diary (110), whether they go too.
// → false (cancelled) · 'keep' · 'delete'
async function mssConfirmDelete(e) {
  let n = 0;
  try { const { count } = await sb.from('diary_watches').select('id', { count: 'exact', head: true }).eq('entry_id', e.id); n = count || 0; } catch {}
  const watches = n === 1 ? 'Its 1 watch stays' : `Its ${n} watches stay`;
  const v = await showConfirm({ title: 'Delete entry?', message: `"${e.title || 'This entry'}" will be permanently removed from your library.`, confirmText: 'Delete', iconName: 'trash',
    choices: n ? [['keep', 'Keep it in my Diary', `${watches} on your calendar, with its poster and title.`],
                  ['delete', 'Also delete it from your Diary', n === 1 ? 'Removes its watch too.' : `Removes its ${n} watches too.`]] : null });
  return v === true ? 'keep' : v;
}
/* ── Delete an entry, with Undo ──
   MSSPendingDelete.run(entry, { diary, onHide, onRestore, carry })
   Nothing is deleted while Undo is on screen: the entry is hidden at once (onHide; getEntries
   leaves it out too) and the delete runs when the 6s are up — so Undo puts back everything exactly
   (ratings, episode ratings, notes, comments, list places, Diary watches…). diary 'delete' also
   removes its Diary watches (by id); 'keep' leaves them, unlinked, as before (110).
   The waiting deletes are kept in this browser: leaving or closing the page sends them straight
   away (keepalive), and anything still waiting is finished on the next page load.
   carry: true → you're about to go to another page (the full-page editor), which shows the Undo
   (a fresh 6s) instead. Undo with no onRestore reloads the page (keeps your scroll position). */
const MSSPendingDelete = (() => {
  const KEY = 'msf_pending_deletes', MS = 6000, timers = {};
  let token = null;
  if (sb) sb.auth.onAuthStateChange((ev, session) => { token = session?.access_token || null; });
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  const write = a => { try { a.length ? localStorage.setItem(KEY, JSON.stringify(a)) : localStorage.removeItem(KEY); } catch {} };
  const put = r => write([...read().filter(x => x.id !== r.id), r]);
  const drop = id => write(read().filter(x => x.id !== id));
  const ids = () => new Set(read().map(r => r.id));

  async function commit(r) {
    for (let i = 0; i < (r.watchIds || []).length; i += 200) {
      const { error } = await sb.from('diary_watches').delete().in('id', r.watchIds.slice(i, i + 200));
      if (error) throw error;
    }
    await deleteEntry(r.id, r.uid);
    drop(r.id);
  }
  function wait(r, o) {
    const left = Math.max(1500, r.until - Date.now());
    clearTimeout(timers[r.id]);
    timers[r.id] = setTimeout(() => finish(r, o), left);
    showUndoToast(`Deleted “${r.title || 'entry'}”`, async () => {
      clearTimeout(timers[r.id]); delete timers[r.id];
      drop(r.id);
      if (o.onRestore) o.onRestore(); else location.reload();
    }, left);
  }
  // A failed delete stays waiting (the next page load tries again) — or Retry now
  async function finish(r, o) {
    delete timers[r.id];
    try { await commit(r); }
    catch (err) {
      console.error('Delete entry:', err);
      showToast(`Couldn’t delete “${r.title || 'entry'}” yet.`, 'err', { retry: () => finish(r, o) });
    }
  }
  async function run(e, o = {}) {
    const uid = window._navUser?.id || (await getCurrentUser()).id;
    let watchIds = [];
    if (o.diary === 'delete') {
      const { data, error } = await sb.from('diary_watches').select('id').eq('entry_id', e.id);
      if (error) throw error;
      watchIds = (data || []).map(w => w.id);
    }
    const r = { id: e.id, uid, title: e.title || '', watchIds, until: Date.now() + MS, carry: !!o.carry };
    put(r);
    o.onHide?.(e);
    if (!r.carry) wait(r, o);
  }
  // Leaving / closing the page: send what's waiting now (keepalive outlives the page)
  function flush() {
    if (!token) return;
    const h = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` };
    read().filter(r => !r.carry).forEach(r => {
      clearTimeout(timers[r.id]); delete timers[r.id];
      for (let i = 0; i < (r.watchIds || []).length; i += 100)
        fetch(`${SUPABASE_URL}/rest/v1/diary_watches?id=in.(${r.watchIds.slice(i, i + 100).join(',')})`, { method: 'DELETE', headers: h, keepalive: true }).catch(() => {});
      fetch(`${SUPABASE_URL}/rest/v1/entries?id=eq.${encodeURIComponent(r.id)}&user_id=eq.${encodeURIComponent(r.uid)}`, { method: 'DELETE', headers: h, keepalive: true }).catch(() => {});
    });
  }
  // Page load (or coming back to it): a carried delete gets its Undo for the time left; the rest finish now
  async function resume() {
    const list = read();
    if (!list.length || !sb) return;
    const { data } = await sb.auth.getSession();
    const me = data?.session?.user?.id;
    if (!me) return;
    for (const r of list) {
      if (r.uid !== me || timers[r.id]) continue;
      // carried from the page before (just now): a fresh 6s here, since loading the page used some up
      if (r.carry && Date.now() < r.until + 10000) { const x = { ...r, carry: false, until: Date.now() + MS }; put(x); wait(x, {}); }
      else commit(r).catch(err => console.warn('Finishing a delete:', err));
    }
  }
  addEventListener('pagehide', flush);
  addEventListener('pageshow', ev => { if (ev.persisted) resume(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', resume, { once: true }); else resume();
  return { run, ids };
})();

/* ── Poster helpers ── */
/* ── Escaping helpers — use for ANY user- or API-supplied text going into innerHTML ── */
function escHTML(s) {
  return String(s == null ? '' : s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
// For passing a value into an inline handler, e.g. onclick="fn(${attrJSON(x)})".
// JSON-encodes (valid JS string) then HTML-escapes (safe inside the attribute);
// the browser decodes the entities back before the JS runs.
function attrJSON(v) { return escHTML(JSON.stringify(v == null ? '' : v)); }
// Only http(s) URLs are allowed into src/href — blocks javascript:/data: payloads
/* Canvas exports (Create Card, the episode chart) draw text with the site's
   fonts — but a canvas silently falls back to a system font for any face
   that hasn't downloaded yet. This loads every face they use first. */
function mssFontsReady() {
  if (!document.fonts?.load) return Promise.resolve();
  return Promise.all(['500 20px Oswald', '600 20px Oswald', '700 20px Oswald', '400 20px "Bebas Neue"', '400 20px Manrope', '500 20px Manrope', '600 20px Manrope']
    .map(f => document.fonts.load(f))).catch(() => {});
}

// A browser's own description (Settings › Signed-in devices, sign-in alerts) → 'iPhone · Safari' (a best guess: browsers can say anything)
function mssDeviceName(ua) {
  ua = ua || '';
  const device = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Android phone' : 'Android tablet')
    : /Macintosh|Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows PC' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux PC' : '';
  const browser = /Edg(e|A|iOS)?\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox\/|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return [device, browser].filter(Boolean).join(' · ') || 'Unknown device';
}
function safeURL(u) {
  return (typeof u === 'string' && /^https?:\/\//i.test(u.trim())) ? escHTML(u.trim()) : '';
}

// For CSS background-image. Returns url('...') with quotes/parens/spaces
// percent-encoded so the value can't break out of the url(), or 'none'.
function cssURL(u) {
  const s = (typeof u === 'string' && /^https?:\/\//i.test(u.trim())) ? u.trim() : '';
  return s ? `url('${s.replace(/["'()\\\s<>]/g, c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))}')` : 'none';
}

/* ── Jump to a scroll position instantly ──
   The site CSS uses smooth scrolling, and older Safari throws on
   scrollTo({behavior:'instant'}) — so smooth scrolling is switched off
   for the jump itself, then put back. Works in every browser. */
function mssJumpTo(y) {
  const root = document.documentElement;
  const prev = root.style.scrollBehavior;
  root.style.scrollBehavior = 'auto';
  window.scrollTo(0, y);
  root.style.scrollBehavior = prev;
}
// Back to a long page of results (Browse, a Discover list): the cards are drawn before their posters size the page, so a
// single jump can stop short. Keeps jumping as the page grows, for up to 3 s, until it's there or you scroll yourself.
function mssJumpToKeep(y) {
  mssJumpTo(y);
  if (!y) return;
  let stop = false;
  const end = () => { stop = true; ro.disconnect(); clearTimeout(timer); };
  const again = () => { if (stop) return; mssJumpTo(y); if (Math.abs(scrollY - y) < 4) end(); };
  const ro = new ResizeObserver(() => requestAnimationFrame(again));
  ro.observe(document.body);
  const timer = setTimeout(end, 3000);
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(ev => addEventListener(ev, end, { passive: true, once: true }));
}

/* ── Show more on a page that has everything already (Library, a list, notes) ── owner, 5 Dec 2026: what's on show is
   never drawn again. draw() draws the page as usual; then the cards that were on show before are put back in place of
   their new copies (same title in the same place), so their pictures stay as they are and only the new cards are new.
   root() → the element the cards are in (it may be a new one after draw) · sel: one card */
function mssShowMore(root, draw, sel) {
  const was = [...(root()?.querySelectorAll(sel) || [])];
  draw();
  const now = root()?.querySelectorAll(sel) || [], key = el => el.textContent.replace(/\s+/g, ' ').trim();
  was.forEach((el, i) => { const n = now[i]; if (n && n !== el && key(n) === key(el)) n.replaceWith(el); });
  return was.length;
}
// the pictures of cards not drawn yet (their HTML), loaded quietly now so Show more shows them at once
function mssPreloadPics(html) {
  if (!html) return;
  const box = document.createElement('div'); box.innerHTML = html;
  box.querySelectorAll('img[src]').forEach(im => { const p = new Image(); p.src = im.src; });
}

/* ── Poster images that fail to load ──
   TMDB's image server occasionally drops requests when a page asks for
   dozens of posters at once (Safari especially), leaving a broken-image
   icon even though the poster exists. Add onerror="mssImgError(this)":
   it retries once, then tries smaller sizes, and finally shows the
   title's first letter instead of a broken icon. */
/* ── Image placeholders ──
   Pictures inside a frame — posters, stills, backdrops, photos, avatars,
   cast, covers — stay hidden until they've loaded (and while a failed one
   retries), so the frame shows a soft shimmer instead of a half-drawn
   picture or a broken-image icon in its corner. Frames are matched by
   class name (see FRAMED below and the matching rules in style.css §48). */
(function mssImagePlaceholders() {
  const FRAMED = /poster|still|backdrop|photo|avatar|cast|cover|thumb|-av\b|^av\b|fr-av|snote-avatar|social-list-avatar/;
  const isFramed = el => el && el.tagName === 'IMG' && el.parentElement && FRAMED.test(el.parentElement.className || '');
  /* Only frames on (or about to come on) screen shimmer — a long Library has hundreds of posters
     waiting to lazy-load, and hundreds of always-running shimmers were too much for phones
     (Safari would run out of memory and reload the page: the white flash). */
  const near = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('fx-vis', e.isIntersecting)), { rootMargin: '200px 0px' }) : null;
  const watch = img => {
    const f = img.parentElement;
    if (!f || f._mssFx) return;
    f._mssFx = 1;
    if (near) near.observe(f); else f.classList.add('fx-vis');
  };
  const mark = img => { if (img.complete && img.naturalWidth) img.classList.add('is-loaded'); else watch(img); };
  document.documentElement.classList.add('mss-img-fx');
  document.addEventListener('load', e => {
    if (!isFramed(e.target)) return;
    e.target.classList.add('is-loaded');
    const f = e.target.parentElement; if (f && near) { near.unobserve(f); f._mssFx = 0; f.classList.remove('fx-vis'); }
  }, true);
  document.addEventListener('error', e => { if (isFramed(e.target)) { e.target.classList.remove('is-loaded'); watch(e.target); } }, true);
  const scan = root => root.querySelectorAll && root.querySelectorAll('img').forEach(img => { if (isFramed(img)) mark(img); });
  document.addEventListener('DOMContentLoaded', () => {
    scan(document);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (isFramed(n)) mark(n); scan(n); } })))
      .observe(document.body, { childList: true, subtree: true });
  });
})();


/* ── mssMorph(el, html): update el's content to html in place, touching only what changed ──
   A view that redraws itself as its data arrives (the title panel / page: details, cast, comments… each
   land separately) would otherwise rebuild every element each time — the backdrop and every poster / photo
   start hidden again and fade back in: the "blink". Here unchanged nodes stay as they are (an <img> with the
   same src is kept, loaded), changed text / attributes are set, new pieces are added, gone ones removed.
   Kept as the page's scripts left them: the classes has-bd · no-bd · is-loaded · fx-vis · is-scrolled · is-under · mss-logo-ready (a
   title's logo that has loaded), and an
   inline style when the new markup has none (the backdrop's picture and framing). */
const mssMorph = (() => {
  const KEEP = new Set(['has-bd', 'no-bd', 'is-loaded', 'fx-vis', 'is-scrolled', 'is-under', 'mss-logo-ready']);
  const sig = n => n.nodeType === 1 ? n.nodeName + '#' + (n.id || '') + '.' + (n.classList[0] || '') : '#' + n.nodeType;
  function node(a, b) {
    if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.replaceWith(b); return; }
    if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    if (a.tagName === 'IMG' && a.getAttribute('src') !== b.getAttribute('src')) { a.replaceWith(b); return; }
    for (const { name, value } of [...b.attributes]) {
      if (name === 'class') {
        const v = [value, ...[...a.classList].filter(c => KEEP.has(c) && !b.classList.contains(c))].join(' ').trim();
        if (a.getAttribute('class') !== v) a.setAttribute('class', v);
      } else if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    }
    for (const { name } of [...a.attributes]) {
      if (b.hasAttribute(name) || name === 'style') continue;
      if (name === 'class') { const v = [...a.classList].filter(c => KEEP.has(c)).join(' '); if (v) a.setAttribute('class', v); else a.removeAttribute('class'); }
      else a.removeAttribute(name);
    }
    if (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT') return;   // what's typed stays
    kids(a, b);
  }
  function kids(a, b) {
    const bn = [...b.childNodes];
    let i = 0;
    bn.forEach((x, k) => {
      let cur = a.childNodes[i];
      if (!cur) { a.appendChild(x); i++; return; }
      if (sig(cur) !== sig(x)) {
        if (bn[k + 1] && sig(cur) === sig(bn[k + 1])) { a.insertBefore(x, cur); i++; return; }        // a new piece here
        while (cur && a.childNodes[i + 1] && sig(a.childNodes[i + 1]) === sig(x) && sig(cur) !== sig(x)) { cur.remove(); cur = a.childNodes[i]; }   // a piece gone
      }
      node(cur, x); i++;
    });
    while (a.childNodes.length > i) a.lastChild.remove();
  }
  return (el, html) => {
    if (!el) return;
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    kids(el, tpl.content);
  };
})();
/* The upload rule, shown wherever you can upload a picture (profile photo, your own poster) */
function mssUploadRuleHTML() {
  return `<p class="mss-upload-rule">${icon('info', 13)}<span>Only upload pictures you own or have the right to use — not someone else’s photo or artwork without permission. Pictures that break this can be reported and removed.</span></p>`;
}

function mssImgError(img) {
  const n = Number(img.dataset.retry || 0);
  img.dataset.retry = n + 1;
  if (img.hasAttribute('srcset')) { img.removeAttribute('srcset'); img.removeAttribute('sizes'); }   // retries go through src
  const src = (img.getAttribute('src') || '').replace(/[?&]r=\d+$/, '');
  if (n === 0) {
    setTimeout(() => { img.src = src + (src.includes('?') ? '&' : '?') + 'r=' + Date.now(); }, 700 + Math.random() * 600);
    return;
  }
  const m = src.match(/^(https:\/\/image\.tmdb\.org\/t\/p\/)(w\d+|original)(\/[^?]+)/);
  const next = ['w342', 'w185'][n - 1];
  if (m && next && next !== m[2]) { img.src = m[1] + next + m[3]; return; }
  img.classList.add('is-loaded');   // done trying — stop the placeholder shimmer
  img.style.display = 'none';
  const holder = img.parentElement;
  if (holder && !holder.querySelector('.img-fallback')) {
    if (getComputedStyle(holder).position === 'static') holder.style.position = 'relative';
    holder.insertAdjacentHTML('beforeend', `<span class="img-fallback">${escHTML(((img.dataset.letter || img.alt || '?')[0] || '?').toUpperCase())}</span>`);
  }
}

/* ── Spoiler notes ──
   A note marked as a spoiler (entry.ratings._notes_spoiler) is shown
   blurred to everyone else, with a "Reveal spoiler" button. The writer
   always sees their own note normally (with a small Spoiler tag).
   innerHTML must already be escaped. */
function mssIsSpoiler(e) { return !!(e && (e.spoiler === true || (e.ratings && e.ratings._notes_spoiler === true))); }
// opts.id: the note's entry id — once revealed (on its card or in its popup)
// it stays revealed everywhere for the rest of the visit
const _mssRevealed = new Set();
// opts: compact, id (remembered once revealed), e (the title — some have their own wording, easter-egg.js)
function mssSpoilerHTML(innerHTML, opts = {}) {
  const id = opts.id != null ? String(opts.id) : '';
  if (id && _mssRevealed.has(id)) return `<div class="spoiler revealed${opts.compact ? ' spoiler-compact' : ''}"><div class="spoiler-text">${innerHTML}</div></div>`;
  const egg = _mssEggSpoiler(opts.e);
  return `<div class="spoiler${opts.compact ? ' spoiler-compact' : ''}${egg ? ' spoiler-egg' : ''}"${id ? ` data-sid="${escHTML(id)}"` : ''}>
    <div class="spoiler-text" aria-hidden="true">${innerHTML}</div>
    <button type="button" class="spoiler-reveal" onclick="mssRevealSpoiler(event, this)">
      ${egg ? `<span class="spoiler-ic" aria-hidden="true">${escHTML(egg.tag.replace(/^Rule /, ''))}</span><span><b>${escHTML(egg.title)}</b><small>${escHTML(egg.sub)}</small></span>`
        : `<span class="spoiler-ic">${icon('eyeOff', 15)}</span><span><b>Spoiler</b><small>Tap to reveal</small></span>`}
    </button>
  </div>`;
}
// a title's own spoiler wording (easter-egg.js); a page without that file shows the normal wording
const _mssEggSpoiler = e => (e && typeof MSSEgg !== 'undefined' ? MSSEgg.spoiler(e) : null);
function mssRevealSpoiler(ev, btn) {
  ev.stopPropagation(); ev.preventDefault();
  const wrap = btn.closest('.spoiler');
  wrap.classList.add('revealed');
  if (wrap.dataset.sid) _mssRevealed.add(wrap.dataset.sid);
  wrap.querySelector('.spoiler-text')?.removeAttribute('aria-hidden');
  btn.blur();   // the button disappears — don't leave keyboard focus stranded on it
}
function mssSpoilerTag(e) {
  const egg = _mssEggSpoiler(e);
  return `<span class="spoiler-tag${egg ? ' spoiler-tag-egg' : ''}">${icon('eyeOff', 11)} ${escHTML(egg ? egg.tag : 'Spoiler')}</span>`;
}
// The "Mark as spoiler" switch shown under note editors
function mssSpoilerToggleHTML(id, e) {
  return `<label class="spoiler-toggle" for="${id}">
    <input type="checkbox" id="${id}">
    <span class="spoiler-toggle-box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>
    <span class="spoiler-toggle-text"><b>${escHTML(_mssEggSpoiler(e)?.toggle || 'Mark as spoiler')}</b></span>
  </label>`;
}

/* ── Personal notes word limit (Notes page + title detail page) ── */
const NOTE_WORD_LIMIT = 500;
// Cuts text to `max` words while keeping the writer's own spacing and
// line breaks (the old version re-joined words with single spaces, which
// flattened paragraphs whenever a long paste got trimmed).
function clampWords(text, max) {
  const re = /\S+/g; let m, n = 0, end = text.length;
  while ((m = re.exec(text))) { if (++n === max) { end = m.index + m[0].length; break; } }
  return n >= max ? text.slice(0, end) : text;
}

/* ── Rich notes (MSSRich) — Letterboxd-style styling for personal notes /
   reviews. Saved as plain text with small markers, so nothing else changes:
     **bold**   *italic*   __underline__   ~~strike~~   > a quoted line
     (a star that belongs to the words, like Thunderbolts*, is kept as one — LIT below)
   MSSRich.html(text, { paras }) → safe HTML for a full note (quotes become blocks; paras: <p> per paragraph)
   MSSRich.plain(text, { cut })  → the text without markers (previews, cards, images)
     cut: the text was shortened before it got here (by the database), so a style may start and never end — its marker goes too
   MSSRich.toolbarHTML(textareaId, endHTML) + MSSRich.attach(textarea, { maxWords, onLimit })
     endHTML (optional) sits at the end of the same row — the note's spoiler toggle
     → B · I · U · S · Quote buttons over a box where styles show as you
       type (+ Ctrl/⌘ B, I, U). The textarea keeps the marker text. ── */
const MSSRich = (() => {
  // A line → runs of text, each with its styles. Markers switch a style on, the
  // same marker switches it off ("***both** italic*" works); a marker without
  // its partner stays plain text, and so does * between numbers (2*3*4).
  const KINDS = ['b', 'i', 'u', 's'], TAG = { b: 'strong', i: 'em', u: 'u', s: 's' };
  const QUOTE = /^\s*>\s?/;
  // A star that's part of the words (Thunderbolts*): saved with an invisible mark (LIT) before it when it could be
  // read as a marker. Older notes don't have the mark: at the end of a styled word, stars over the ones that close it
  // belong to the word ("***Thunderbolts****").
  const LIT = '\u2060';
  function runs(line, cut) {
    const toks = [], open = {}, used = new Set(), digit = c => !!c && /\d/.test(c);
    const add = (p, k) => {
      const n = k === 'i' ? 1 : 2, x = toks.push({ p, n, k }) - 1, before = line[p - 1], after = line[p + n];
      if (open[k] == null) { if (after && !/\s/.test(after) && !(k === 'i' && digit(before) && digit(after))) open[k] = x; }   // 2*3 is maths
      else if (before && !/\s/.test(before)) { used.add(open[k]); used.add(x); open[k] = null; }
    };
    for (let p = 0; p < line.length;) {
      if (line[p] === LIT) { p += 2; continue; }
      if (line[p] === '*') {
        let n = 1; while (line[p + n] === '*') n++;
        const need = (open.b != null ? 2 : 0) + (open.i != null ? 1 : 0), next = line[p + n];
        if (need && n > need && line[p - 1] && !/\s/.test(line[p - 1]) && (!next || !/[\p{L}\p{N}_~“‘"'(\u2060]/u.test(next))) {
          p += n - need;
          if (open.b != null) { add(p, 'b'); p += 2; }
          if (open.i != null) { add(p, 'i'); p++; }
          continue;
        }
      }
      const two = line.slice(p, p + 2), k = two === '**' ? 'b' : two === '__' ? 'u' : two === '~~' ? 's' : line[p] === '*' ? 'i' : null;
      if (k) { add(p, k); p += k === 'i' ? 1 : 2; } else p++;
    }
    if (cut) Object.values(open).forEach(x => { if (x != null) used.add(x); });
    const out = [], on = new Set();
    let at = 0;
    const push = to => { if (to > at) { const f = [...on].sort().join(''), last = out[out.length - 1]; t = line.slice(at, to).replaceAll(LIT, ''); last && last.f === f ? last.t += t : out.push({ t, f }); } };
    toks.forEach((t, x) => { if (!used.has(x)) return; push(t.p); on.has(t.k) ? on.delete(t.k) : on.add(t.k); at = t.p + t.n; });
    push(line.length);
    return out;
  }
  const runHTML = r => KINDS.filter(k => r.f.includes(k)).reduce((h, k) => `<${TAG[k]}>${h}</${TAG[k]}>`, escHTML(r.t));
  const inline = line => runs(line).map(runHTML).join('');
  // o.paras: blank lines make paragraphs (<p>) instead of <br> — reading a whole note (the title panel's Review)
  function html(text, o = {}) {
    const lines = String(text || '').trim().split(/\r?\n/);
    const out = [];
    let quote = null, para = null;
    const flush = () => { if (quote) { out.push(`<blockquote class="mss-rq">${quote.join('<br>')}</blockquote>`); quote = null; } };
    if (o.paras) {
      const end = () => { if (para) { out.push(`<p>${para.join('<br>')}</p>`); para = null; } };
      lines.forEach(raw => {
        if (QUOTE.test(raw)) { end(); (quote ||= []).push(inline(raw.replace(QUOTE, ''))); }
        else if (!raw.trim()) { end(); flush(); }
        else { flush(); (para ||= []).push(inline(raw)); }
      });
      end(); flush();
      return out.join('');
    }
    lines.forEach(raw => {
      if (QUOTE.test(raw)) { (quote ||= []).push(inline(raw.replace(QUOTE, ''))); return; }
      flush();
      out.push(inline(raw) + '<br>');
    });
    flush();
    return out.join('').replace(/(<br>)+$/, '').replace(/<br>(<blockquote)/g, '$1');
  }
  const plain = (text, o = {}) => { const ls = String(text || '').replace(o.cut ? /[*_~]+$/ : /$^/, '').split(/\r?\n/);
    return ls.map((l, x) => runs(l.replace(QUOTE, ''), o.cut && x === ls.length - 1).map(r => r.t).join('')).join('\n'); };

  /* ── Editor: what you type shows styled (bold looks bold) — a contenteditable
     box over the original <textarea>, which stays in the page (hidden) and keeps
     the note as text with markers. Pages keep using textarea.value / focus() /
     its oninput as before; setting .value redraws the box. ── */
  const BTNS = [['b', '<b>B</b>', 'Bold', 'Ctrl+B'], ['i', '<i style="font-family:Georgia,serif">I</i>', 'Italic', 'Ctrl+I'], ['u', '<u>U</u>', 'Underline', 'Ctrl+U'], ['s', '<s>S</s>', 'Strikethrough', ''],
    ['q', '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M4 18h5l2-4V6H4v8h3zM13 18h5l2-4V6h-7v8h3z"/></svg>', 'Quote', '']];
  const EXEC = { b: 'bold', i: 'italic', u: 'underline', s: 'strikeThrough' };
  const MARK = { b: '**', i: '*', u: '__', s: '~~' };
  function toolbarHTML(id, endHTML = '') {
    return `<div class="mss-rt-row"><div class="mss-rt" role="toolbar" aria-label="Text style" data-for="${id}">${BTNS.map(([k, label, name, key]) =>
      `<button type="button" class="mss-rt-btn" data-k="${k}" aria-pressed="false" onpointerdown="event.preventDefault()" onclick="MSSRich.cmd('${id}','${k}')" aria-label="${name}${key ? ` (${key})` : ''}" title="${name}${key ? ` (${key})` : ''}">${label}</button>`).join('')}`
      // laptops / desktops: emoji (MSSEmoji, below) — phones have their emoji keyboard
      + `<button type="button" class="mss-rt-btn mss-rt-emo" onpointerdown="event.preventDefault()" onclick="MSSEmoji._tb('${id}', this)" aria-label="Emoji (Ctrl + ;)" title="Emoji (Ctrl + ;)">${icon('smile', 15)}</button></div>${endHTML}</div>`;
  }
  // Styled box → text with markers: the letters with their styles, line by line,
  // then markers only where a style starts or stops. Spaces at the edge of a
  // style stay outside it ("**word** ", never "**word **").
  const BLOCK = new Set(['DIV', 'P', 'BLOCKQUOTE', 'LI']);
  function toMarkup(root) {
    const lines = [{ q: false, c: [] }];
    const cur = () => lines[lines.length - 1];
    const newLine = q => lines.push({ q, c: [] });
    function walk(node, set, q) {
      node.childNodes.forEach(n => {
        if (n.nodeType === 3) { [...n.nodeValue.replace(/\u00a0/g, ' ').replaceAll(LIT, '')].forEach(ch => ch === '\n' ? newLine(q) : cur().c.push([ch, set])); return; }
        if (n.nodeType !== 1) return;
        if (n.tagName === 'BR') { newLine(q); return; }
        if (BLOCK.has(n.tagName)) {
          const bq = q || n.tagName === 'BLOCKQUOTE';
          if (cur().c.length) newLine(bq); else cur().q = bq;
          walk(n, set, bq);
          if (cur().c.length) newLine(q); else cur().q = q;
          return;
        }
        const f = FLAGS(n), next = new Set(set);
        KINDS.forEach(k => { if (f[k]) next.add(k); });
        walk(n, next, q);
      });
    }
    walk(root, new Set(), false);
    const text = lines.map(({ q, c }) => {
      // a space keeps a style only if the letters on both sides have it
      const flags = c.map(([ch, set], x) => {
        if (!/\s/.test(ch)) return set;
        let a = x - 1, b = x + 1;
        while (a >= 0 && /\s/.test(c[a][0])) a--;
        while (b < c.length && /\s/.test(c[b][0])) b++;
        return a < 0 || b >= c.length ? new Set() : new Set([...c[a][1]].filter(k => c[b][1].has(k)));
      });
      const write = lit => {
        let out = '', on = new Set();
        const close = keep => ['s', 'u', 'i', 'b'].forEach(k => { if (on.has(k) && !keep.has(k)) { out += MARK[k]; on.delete(k); } });
        c.forEach(([ch], x) => {
          close(flags[x]);
          const was = on.size;
          KINDS.forEach(k => { if (flags[x].has(k) && !on.has(k)) { out += MARK[k]; on.add(k); } });
          out += (lit && ('*_~'.includes(ch) || on.size > was) ? LIT : '') + ch;
        });
        close(new Set());
        return out;
      };
      // does it read back as it looks? If not, a star (_, ~) in the words got mixed up with the markers (or two styles touch):
      // mark where the words are — unless they're a style typed by hand (**like this**), which is kept as one
      let out = write(false);
      if (/[*_~]/.test(out)) {
        const want = c.map(([ch], x) => ch + (/\s/.test(ch) ? '' : [...flags[x]].sort().join(''))).join('|');
        const got = runs(out).flatMap(r => [...r.t].map(ch => ch + (/\s/.test(ch) ? '' : r.f))).join('|');
        if (want !== got && !runs(c.map(([ch]) => ch).join('')).some(r => r.f)) out = write(true);
      }
      return (q ? '> ' : '') + out;
    });
    while (text.length && !text[text.length - 1].replace(/^> /, '').trim()) text.pop();   // no empty lines at the end
    return text.join('\n');
  }
  // Which styles a spot in the box has (from the tags around it)
  const FLAGS = el => {
    const t = el.tagName, st = el.style || {}, deco = st.textDecorationLine || st.textDecoration || '';
    return { b: t === 'B' || t === 'STRONG' || st.fontWeight === 'bold' || Number(st.fontWeight) >= 600, i: t === 'I' || t === 'EM' || st.fontStyle === 'italic',
             u: t === 'U' || /underline/.test(deco), s: t === 'S' || t === 'STRIKE' || t === 'DEL' || /line-through/.test(deco) };
  };
  function stylesAt(node, ed) {
    const out = new Set();
    for (let el = node && (node.nodeType === 1 ? node : node.parentElement); el && el !== ed; el = el.parentElement) {
      const f = FLAGS(el); Object.keys(f).forEach(k => { if (f[k]) out.add(k); });
    }
    return out;
  }
  // Type with exactly these styles at the cursor: step out of the style tags around
  // it (splitting them there) and put the text in fresh ones
  function insertStyled(ed, text, set) {
    const sel = getSelection(), r = sel.getRangeAt(0);
    let top = null;
    for (let el = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement; el && el !== ed && !BLOCK.has(el.tagName); el = el.parentElement) top = el;
    const txt = document.createTextNode(text);
    let node = txt;
    ['s', 'u', 'i', 'b'].forEach(k => { if (set.has(k)) { const w = document.createElement(k); w.appendChild(node); node = w; } });
    if (top) {
      const tail = document.createRange();
      tail.setStart(r.startContainer, r.startOffset); tail.setEndAfter(top);
      const rest = tail.extractContents();
      top.after(rest);
      const clone = top.nextSibling;
      if (clone && clone.nodeType === 1 && !clone.textContent && !clone.querySelector('br')) clone.remove();
      top.after(node);
      if (!top.textContent && !top.querySelector('br')) top.remove();
    } else r.insertNode(node);
    const c = document.createRange(); c.setStart(txt, txt.length); c.collapse(true);
    sel.removeAllRanges(); sel.addRange(c);
  }
  const native = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
  const boxes = new Map();          // textarea id → { ta, ed }
  // maxWords: typing stops at the limit (deleting still works); onLimit() then
  function attach(ta, o = {}) {
    if (!ta || ta._mssRich) return;
    const ed = document.createElement('div');
    ed.className = `${ta.className} mss-rte`;
    ed.contentEditable = 'true';
    ed.setAttribute('role', 'textbox'); ed.setAttribute('aria-multiline', 'true');
    ed.setAttribute('aria-label', ta.getAttribute('aria-label') || ta.placeholder || 'Review');
    ed.setAttribute('translate', 'no'); ed.spellcheck = true;
    ed.dataset.placeholder = ta.placeholder || '';
    ta.after(ed);
    ta.hidden = true;
    ta._mssRich = { ed };
    // pending: the styles the next letters get when the cursor is just sitting
    // somewhere (B / I / U / S switch them on and off), tied to that cursor spot
    const box = { ta, ed, pending: null };
    boxes.set(ta.id, box);
    const draw = v => { ed.innerHTML = v ? html(v) : ''; };
    const sync = () => {
      if (!ed.textContent.trim() && !ed.querySelector('blockquote')) ed.innerHTML = '';     // shows the placeholder again
      native.set.call(ta, toMarkup(ed));
      ta.dispatchEvent(new Event('input', { bubbles: true }));                               // word counts…
    };
    Object.defineProperty(ta, 'value', { configurable: true, get: () => native.get.call(ta), set: v => { native.set.call(ta, v); draw(v); } });
    ta.focus = () => {
      ed.focus();
      const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    };
    draw(native.get.call(ta));
    try { document.execCommand('styleWithCSS', false, false); } catch {}
    ed.addEventListener('input', sync);
    ed.addEventListener('beforeinput', ev => {
      if (!o.maxWords || !ev.inputType || !ev.inputType.startsWith('insert') || ev.inputType === 'insertParagraph') return;
      const sel = getSelection();
      if (sel && !sel.isCollapsed) return;                                  // typing over a selection is fine
      if (plain(native.get.call(ta)).trim().split(/\s+/).filter(Boolean).length >= o.maxWords) { ev.preventDefault(); o.onLimit?.(); }
    });
    // Typing where the switched-on styles differ from the text around → our own styled text
    ed.addEventListener('beforeinput', ev => {
      if (ev.defaultPrevented || ev.inputType !== 'insertText' || !ev.data || ev.isComposing) return;
      const sel = getSelection();
      if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
      const want = pendingFor(box), have = stylesAt(sel.anchorNode, ed);
      if (['b', 'i', 'u', 's'].every(k => want.has(k) === have.has(k))) return;      // the browser's own typing is right
      ev.preventDefault();
      insertStyled(ed, ev.data, want);
      box.pending = { node: sel.anchorNode, offset: sel.anchorOffset, set: want };
      sync();
    });
    ed.addEventListener('paste', ev => {                                    // pasted text comes in plain, but **bold** and *italic* in it turn into the real thing
      ev.preventDefault();
      const t = (ev.clipboardData || window.clipboardData).getData('text/plain'), styled = t.split(/\r?\n/).some(l => runs(l).some(r => r.f));
      document.execCommand(styled ? 'insertHTML' : 'insertText', false, styled ? html(t) : t);
    });
    ed.addEventListener('keydown', ev => {
      const k = ev.key.toLowerCase();
      if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && 'biu'.includes(k) && k.length === 1) { ev.preventDefault(); cmd(ta.id, k); }
    });
  }
  // The styles for the next letters: what you switched on / off here, else the text around the cursor
  function pendingFor(box) {
    const sel = getSelection(), p = box.pending;
    if (p && sel && sel.anchorNode === p.node && sel.anchorOffset === p.offset) return p.set;
    return stylesAt(sel && sel.anchorNode, box.ed);
  }
  function cmd(id, k) {
    const box = boxes.get(id);
    if (!box) return;
    const { ed } = box;
    if (document.activeElement !== ed) ed.focus();
    const sel = getSelection();
    if (k === 'q') {
      const n = sel.anchorNode, inQuote = n && (n.nodeType === 1 ? n : n.parentElement)?.closest('blockquote');
      document.execCommand('formatBlock', false, inQuote && ed.contains(inQuote) ? 'div' : 'blockquote');
    } else if (sel.rangeCount && sel.isCollapsed) {
      // nothing selected: switch the style on / off for what you type next
      const set = new Set(pendingFor(box));
      set.has(k) ? set.delete(k) : set.add(k);
      box.pending = { node: sel.anchorNode, offset: sel.anchorOffset, set };
    } else document.execCommand(EXEC[k]);       // selected text: style it / take it off
    pressed();
  }
  // Toolbar buttons light up for the style under the cursor
  function pressed() {
    const sel = getSelection(), n = sel && sel.anchorNode;
    boxes.forEach(({ ed }, id) => {
      if (!n || !ed.contains(n)) return;
      const q = (n.nodeType === 1 ? n : n.parentElement)?.closest('blockquote');
      document.querySelectorAll(`.mss-rt[data-for="${id}"] .mss-rt-btn`).forEach(b => {
        const k = b.dataset.k;
        let on = false;
        try { on = k === 'q' ? !!(q && ed.contains(q)) : sel.isCollapsed ? pendingFor(boxes.get(id)).has(k) : document.queryCommandState(EXEC[k]); } catch {}
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      });
    });
  }
  document.addEventListener('selectionchange', pressed);

  return { html, plain, toolbarHTML, attach, cmd, toMarkup };
})();

/* ══════════════════════════════════════════
   EMOJI — MSSEmoji (laptops / desktops; phones have an emoji keyboard)
   Wherever you write — notes, comments, replies, episode chat, polls, recommendations,
   list names and descriptions, the Export Studio's title, your bio, challenges, Movie
   Night — a small smiley sits in the corner of the box you're typing in (it's part of the
   page, so it scrolls with the box). In a note's B · I · U toolbar it's a button of its own.
   Like WhatsApp:
     • the smiley (or Ctrl + ;) → your 5 most-used emoji in a little bar, and +
     • + → every emoji in a popup like the site's others (page locked behind it): search,
       Recently used, every group. Picking one puts it in and closes the popup.
   The emoji go in where the cursor was (Undo works, word counts update). The list
   (js/emoji-data.js) loads the first time the popup opens.
     MSSEmoji.quick(field, anchor) · MSSEmoji.all(field)
══════════════════════════════════════════ */
const MSSEmoji = (() => {
  const FINE = matchMedia('(hover: hover) and (pointer: fine)');
  // where emoji make sense — never search boxes, usernames, numbers or dates
  const FIELDS = 'textarea:not([readonly]):not([hidden]):not([data-no-emoji]), .mss-rte, .tv-composer .tv-input, #lsName, #xsTitle, #setDisplayName, #mnT, #chT, .ch-in:not([inputmode]), input[id^="pfO"]';
  const GROUPS = [['smile', '😀', 'Smileys'], ['people', '👋', 'People'], ['nature', '🐻', 'Animals & Nature'], ['food', '🍔', 'Food & Drink'], ['activity', '⚽', 'Activities'],
    ['travel', '✈️', 'Travel & Places'], ['objects', '💡', 'Objects'], ['symbols', '❤️', 'Symbols'], ['flags', '🏁', 'Flags']];
  const STARTERS = ['😂', '❤️', '👍', '😭', '🔥'];     // until you've used five of your own
  const USE_KEY = 'mss_emoji_use', RECENT_MAX = 27;
  let data = null, loading = null, field = null, saved = null, trigger = null, bar = null, ov = null, chosen = null;
  const isRte = el => el && el.classList?.contains('mss-rte');

  /* what you've used: { emoji: [times, last used] } → most used, recently used */
  const uses = () => { try { return JSON.parse(localStorage.getItem(USE_KEY) || '{}') || {}; } catch { return {}; } };
  function used(e) {
    const u = uses(), n = u[e] || [0, 0];
    u[e] = [n[0] + 1, Date.now()];
    const keep = Object.entries(u).sort((a, b) => b[1][1] - a[1][1]).slice(0, 60);   // only the last 60 different ones
    try { localStorage.setItem(USE_KEY, JSON.stringify(Object.fromEntries(keep))); } catch {}
  }
  const top5 = () => {
    const mine = Object.entries(uses()).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]).map(x => x[0]);
    return [...mine, ...STARTERS.filter(e => !mine.includes(e))].slice(0, 5);
  };
  const recent = () => Object.entries(uses()).sort((a, b) => b[1][1] - a[1][1]).map(x => x[0]).slice(0, RECENT_MAX);

  function load() {
    if (data) return Promise.resolve(data);
    return loading || (loading = new Promise((ok, no) => {
      const sc = document.createElement('script');
      sc.src = 'js/emoji-data.js';
      // each: e = the emoji, l = its name, n = name + more words to search by
      sc.onload = () => { data = (window.MSS_EMOJI_DATA || []).map(g => g.split('~').map(x => { const i = x.indexOf('|'), rest = x.slice(i + 1), j = rest.indexOf(';'); return { e: x.slice(0, i), l: j < 0 ? rest : rest.slice(0, j), n: rest.replace(';', ' ') }; })); ok(data); };
      sc.onerror = () => { loading = null; no(new Error('Emoji didn’t load')); };
      document.head.appendChild(sc);
    }));
  }

  /* ── putting it in, where the cursor was ── */
  function remember() {
    if (!field) return;
    if (isRte(field)) { const sel = getSelection(); if (sel.rangeCount && field.contains(sel.anchorNode)) saved = sel.getRangeAt(0).cloneRange(); }
    else saved = [field.selectionStart, field.selectionEnd];
  }
  function roomFor(f, emoji) {
    if (isRte(f) || !(f.maxLength > 0) || f.value.length - Math.abs((saved?.[1] ?? 0) - (saved?.[0] ?? 0)) + emoji.length <= f.maxLength) return true;
    showToast('No room for another one here.', 'err'); return false;
  }
  // from the top-5 bar: the box keeps focus, so type it in (Undo works)
  function insert(emoji) {
    const f = field;
    if (!f || !document.contains(f) || !roomFor(f, emoji)) return;
    f.focus({ preventScroll: true });
    if (isRte(f)) {
      const sel = getSelection();
      if (saved) { sel.removeAllRanges(); sel.addRange(saved); }
      document.execCommand('insertText', false, emoji);
    } else {
      if (saved) f.setSelectionRange(saved[0], saved[1]);
      // insertText keeps Undo working; older browsers: put it in by hand
      if (!document.execCommand('insertText', false, emoji)) {
        const [a, b] = saved || [f.value.length, f.value.length];
        f.setRangeText(emoji, a, b, 'end');
        f.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    remember();
    used(emoji);
    posTrigger(); placeBar();
  }
  // from the big popup: focus stays in the popup, so put it in at the saved cursor without focusing the box
  function put(emoji) {
    const f = field;
    if (!f || !document.contains(f) || !roomFor(f, emoji)) return false;
    if (isRte(f)) {
      let r = saved && f.contains(saved.startContainer) ? saved : null;
      if (!r) { r = document.createRange(); r.selectNodeContents(f); r.collapse(false); }
      const t = document.createTextNode(emoji);
      r.deleteContents(); r.insertNode(t); r.setStartAfter(t); r.collapse(true);
      saved = r;
    } else {
      const [a, b] = saved || [f.value.length, f.value.length];
      f.setRangeText(emoji, a, b, 'end');
      saved = [a + emoji.length, a + emoji.length];
    }
    f.dispatchEvent(new Event('input', { bubbles: true }));
    used(emoji);
    return true;
  }

  /* ── the smiley in the corner of the box — part of the page, so it moves with it ── */
  function showTrigger(f) {
    if (!trigger) {
      trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'mss-emo-trigger';
      trigger.title = 'Emoji (Ctrl + ;)';
      trigger.setAttribute('aria-label', 'Add an emoji');
      trigger.setAttribute('aria-haspopup', 'true');
      trigger.innerHTML = icon('smile', 17);
      trigger.addEventListener('mousedown', ev => ev.preventDefault());   // the box keeps its cursor
      trigger.addEventListener('click', () => bar?.classList.contains('open') ? closeBar(true) : quick(field, trigger));
    }
    field = f;
    // next to the box, inside the same parent: no layout change (it's positioned), and it
    // scrolls, moves and hides with the box — in a popup too
    if (trigger.parentElement !== f.parentElement || trigger.previousElementSibling !== f) f.after(trigger);
    trigger.hidden = false;
    posTrigger();
  }
  function posTrigger() {
    if (!trigger || trigger.hidden || !field || trigger.previousElementSibling !== field) return;
    const tall = field.offsetHeight > 56, resizable = field.tagName === 'TEXTAREA' && getComputedStyle(field).resize !== 'none';
    trigger.style.top = (field.offsetTop + (tall ? field.offsetHeight - 34 : (field.offsetHeight - 28) / 2)) + 'px';
    trigger.style.left = (field.offsetLeft + field.offsetWidth - 34 - (resizable ? 14 : 0)) + 'px';
  }
  function hideTrigger() { if (trigger) { trigger.hidden = true; trigger.remove(); } }

  /* ── your top 5 + "+" (stays open while you pick; closes on a click elsewhere, Esc or the smiley) ── */
  function quick(f, anchor) {
    if (!f) return;
    field = f; remember();
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'mss-emo-quick';
      bar.setAttribute('role', 'toolbar');
      bar.setAttribute('aria-label', 'Emoji');
      bar.addEventListener('mousedown', ev => ev.preventDefault());
      bar.addEventListener('click', ev => {
        const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.more) { closeBar(); all(field); return; }
        insert(b.dataset.e);      // stays open — add as many as you like
      });
      bar.addEventListener('keydown', ev => {
        const bs = [...bar.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
        if (ev.key === 'Escape') { ev.preventDefault(); closeBar(true); }
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); bs[(i + (ev.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length].focus(); }
      });
    }
    bar.innerHTML = top5().map(e => `<button type="button" class="mss-emo-q" data-e="${e}" aria-label="${e}">${e}</button>`).join('')
      + `<button type="button" class="mss-emo-q mss-emo-more" data-more="1" aria-label="More emoji" title="More emoji">${icon('plus', 18)}</button>`;
    bar._at = anchor && anchor.isConnected ? anchor : f;
    bar._at.after(bar);            // part of the page, next to the smiley: scrolls with it, stays under the top bar
    bar.classList.add('open');
    placeBar();
  }
  // above the smiley, or below it when there's no room above (the top of the page / popup)
  function placeBar() {
    if (!bar?.classList.contains('open')) return;
    const a = bar._at, r = a.getBoundingClientRect(), w = bar.offsetWidth, h = bar.offsetHeight;
    let top = 64;   // under the top bar
    for (let el = a.parentElement; el && el !== document.body; el = el.parentElement) {
      if (/(auto|scroll|hidden)/.test(getComputedStyle(el).overflowY)) { top = Math.max(top, el.getBoundingClientRect().top); break; }
    }
    const above = r.top - h - 8 >= top;
    bar.style.top = (above ? a.offsetTop - h - 8 : a.offsetTop + a.offsetHeight + 8) + 'px';
    bar.style.left = Math.max(a.offsetLeft + a.offsetWidth - w, a.offsetLeft + a.offsetWidth - r.right + 8) + 'px';   // its right edge at the smiley's, never off the left of the screen
  }
  function closeBar(refocus) {
    if (!bar?.classList.contains('open')) return;
    bar.classList.remove('open');
    if (refocus && field?.isConnected) field.focus({ preventScroll: true });
  }

  /* ── every emoji: a popover by the box (a full page on phones) — MSSDialog: Esc, focus kept inside ── */
  function build() {
    ov = document.createElement('div');
    ov.className = 'mss-emo-ov';
    ov.innerHTML = `<div class="mss-emo" role="dialog" aria-modal="true" aria-labelledby="mssEmoT">
      <div class="mss-emo-head"><b id="mssEmoT">Emoji</b><button type="button" class="dp-close" onclick="MSSEmoji._close()" aria-label="Close">${icon('x', 18)}</button></div>
      <div class="mss-emo-search">${icon('search', 15)}<input type="text" placeholder="Search emoji…" aria-label="Search emoji" autocomplete="off" spellcheck="false" data-no-emoji></div>
      <div class="mss-emo-tabs" role="tablist">${[['recent', '🕘', 'Recently used'], ...GROUPS].map(([k, e, l]) => `<button type="button" class="mss-emo-tab" data-tab="${k}" title="${l}" aria-label="${l}">${e}</button>`).join('')}</div>
      <div class="mss-emo-grid"><div class="mss-emo-wait">Loading emoji…</div></div>
      <div class="mss-emo-foot"><span class="mss-emo-big" aria-hidden="true">😀</span><span class="mss-emo-name">Pick an emoji</span><span class="mss-emo-added" aria-live="polite"></span></div>
    </div>`;
    MSSDialog.bind(ov, () => closeAll());
    document.body.appendChild(ov);
    const grid = ov.querySelector('.mss-emo-grid'), q = ov.querySelector('input');
    grid.addEventListener('click', ev => { const b = ev.target.closest('.mss-emo-e'); if (b) pick(b.textContent); });
    const show = ev => { const b = ev.target.closest('.mss-emo-e'); if (!b) return; ov.querySelector('.mss-emo-big').textContent = b.textContent; ov.querySelector('.mss-emo-name').textContent = b.title.charAt(0).toUpperCase() + b.title.slice(1); };
    grid.addEventListener('mouseover', show); grid.addEventListener('focusin', show);
    ov.querySelector('.mss-emo-tabs').addEventListener('click', ev => {
      const t = ev.target.closest('.mss-emo-tab'); if (!t) return;
      if (q.value) { q.value = ''; fill(); }
      const sec = grid.querySelector(`[data-sec="${t.dataset.tab}"]`);
      if (sec) grid.scrollTop = sec.offsetTop - grid.offsetTop;
    });
    grid.addEventListener('scroll', mark, { passive: true });
    q.addEventListener('input', fill);
    q.addEventListener('keydown', ev => { if (ev.key === 'Enter') { const first = grid.querySelector('.mss-emo-e'); if (first) { ev.preventDefault(); pick(first.textContent); } } });
  }
  function fill() {
    const grid = ov.querySelector('.mss-emo-grid'), q = ov.querySelector('input').value.trim().toLowerCase();
    if (!data) return;
    const one = x => `<button type="button" class="mss-emo-e" title="${escHTML(x.l)}">${x.e}</button>`;
    if (q) {
      // every word has to match; best fits first: the name itself, a word of the name, a search word,
      // then names that start with it ("fire" → 🔥 before ❤️‍🔥, "tea" → 🍵 before 🧑‍🏫)
      const words = q.split(/\s+/), rank = x => x.l === q ? 0 : x.l.split(' ').includes(q) ? 1 : x.n.split(' ').includes(words[0]) ? 2 : x.l.startsWith(q) ? 3 : 4;
      const hits = data.flat().filter(x => words.every(w => x.n.includes(w))).map((x, i) => ({ x, i, r: rank(x) })).sort((a, b) => a.r - b.r || a.i - b.i).slice(0, 160).map(h => h.x);
      grid.innerHTML = hits.length ? `<div class="mss-emo-sec"><div class="mss-emo-h">Results</div><div class="mss-emo-set">${hits.map(one).join('')}</div></div>` : `<div class="mss-emo-wait">No emoji for “${escHTML(q)}”</div>`;
    } else {
      const names = new Map(data.flat().map(x => [x.e, x.l])), rec = recent();
      grid.innerHTML = (rec.length ? `<div class="mss-emo-sec" data-sec="recent"><div class="mss-emo-h">Recently used</div><div class="mss-emo-set">${rec.map(e => one({ e, l: names.get(e) || '' })).join('')}</div></div>` : '')
        + data.map((g, i) => `<div class="mss-emo-sec" data-sec="${GROUPS[i][0]}"><div class="mss-emo-h">${GROUPS[i][2]}</div><div class="mss-emo-set">${g.map(one).join('')}</div></div>`).join('');
      grid.scrollTop = 0;
    }
    mark();
  }
  // the tab for the group you're looking at lights up
  function mark() {
    const grid = ov.querySelector('.mss-emo-grid');
    let on = null;
    grid.querySelectorAll('[data-sec]').forEach(s => { if (s.offsetTop - grid.offsetTop <= grid.scrollTop + 8) on = s.dataset.sec; });
    ov.querySelectorAll('.mss-emo-tab').forEach(t => t.classList.toggle('on', t.dataset.tab === on));
  }
  function all(f) {
    chosen = null;
    if (f) { field = f; if (!saved) remember(); }
    if (!ov) build();
    ov.querySelector('input').value = '';
    MSSDialog.open(ov, { focus: '.mss-emo-search input' });
    // desktop: under (or above) the smiley / the box, kept on screen; phones: the full page (CSS)
    const card = ov.firstElementChild, a = (all._at || bar?._at || field)?.getBoundingClientRect?.();
    all._at = null;
    if (a && innerWidth >= 560) {
      const w = card.offsetWidth, h = card.offsetHeight, up = a.bottom + 6 + h > innerHeight - 8 && a.top - 6 - h > 8;
      card.style.left = Math.max(8, Math.min(a.right - w, innerWidth - w - 8)) + 'px';
      card.style.top = Math.max(8, up ? a.top - 6 - h : Math.min(a.bottom + 6, innerHeight - h - 8)) + 'px';
    } else card.style.left = card.style.top = '';
    load().then(() => { if (MSSDialog.isOpen(ov)) fill(); })
      .catch(() => { ov.querySelector('.mss-emo-grid').innerHTML = '<div class="mss-emo-wait">Emoji didn’t load — check your connection.</div>'; });
  }
  // closing hands you back to the box, cursor just after what you added
  function closeAll() {
    if (!ov || !MSSDialog.isOpen(ov)) return;
    MSSDialog.close(ov);
    if (chosen) { chosen = null; return; }
    setTimeout(() => {
      const f = field; if (!f?.isConnected) return;
      f.focus({ preventScroll: true });
      if (isRte(f)) { if (saved && f.contains(saved.startContainer)) { const sel = getSelection(); sel.removeAllRanges(); sel.addRange(saved); } }
      else if (saved) f.setSelectionRange(saved[0], saved[1]);
    }, 0);
  }
  // pick one → it goes in where you were typing; the popup stays open for more
  let addedT;
  function pick(e) {
    if (chosen) { const cb = chosen; used(e); closeAll(); cb(e); return; }
    if (!put(e)) return;
    const n = ov.querySelector('.mss-emo-added');
    n.textContent = 'Added ' + e;
    clearTimeout(addedT); addedT = setTimeout(() => { n.textContent = ''; }, 1400);
  }

  if (FINE.matches) {
    document.addEventListener('focusin', ev => {
      const t = ev.target;
      if (t === trigger || bar?.contains(t) || ov?.contains(t)) return;
      if (t.matches?.(FIELDS) && !t.disabled) {
        if (field !== t) closeBar();
        // a note: its toolbar has the button
        if (isRte(t) && document.querySelector(`.mss-rt[data-for="${t.previousElementSibling?.id}"] .mss-rt-emo`)) { field = t; hideTrigger(); return; }
        showTrigger(t);
      } else { hideTrigger(); closeBar(); }
    });
    // clicked away from the box (not onto the smiley, the bar or the popup) → the smiley goes
    document.addEventListener('focusout', () => setTimeout(() => {
      const a = document.activeElement;
      if (a === field || a === trigger || bar?.contains(a) || ov?.contains(a) || bar?.classList.contains('open') || (ov && MSSDialog.isOpen(ov))) return;
      hideTrigger();
    }, 0));
    ['selectionchange', 'keyup', 'mouseup'].forEach(k => document.addEventListener(k, () => { if (field && document.activeElement === field) remember(); }));
    document.addEventListener('input', ev => { if (ev.target === field) posTrigger(); });
    addEventListener('resize', () => { posTrigger(); placeBar(); });
    document.addEventListener('mousedown', ev => { if (bar?.classList.contains('open') && !bar.contains(ev.target) && ev.target !== trigger && !ev.target.closest('.mss-rt-emo')) closeBar(); });
    document.addEventListener('keydown', ev => {    // Ctrl + ; in a box you can write in
      const a = document.activeElement;
      if (ev.key === ';' && ev.ctrlKey && !ev.altKey && a?.matches?.(FIELDS)) {
        ev.preventDefault();
        if (bar?.classList.contains('open')) { closeBar(true); return; }
        quick(a, trigger && !trigger.hidden ? trigger : a);
        bar.querySelector('button')?.focus();
      }
    });
  }
  // the button in a note's toolbar (MSSRich.toolbarHTML)
  function fromToolbar(id, b) {
    const ta = document.getElementById(id), f = ta?._mssRich?.ed || ta;
    if (!f) return;
    if (bar?.classList.contains('open') && field === f) { closeBar(true); return; }
    if (document.activeElement !== f) ta.focus();
    hideTrigger();
    quick(f, b);
  }
  /* pick ONE emoji for something that isn’t a box (a message reaction): the same popup, on
     phones too; picking closes it and hands the emoji to cb. MSSEmoji.choose(cb, anchor) */
  function choose(cb, anchor) {
    if (!ov) build();
    all._at = anchor || null;
    all(null);
    chosen = cb;
    ov.querySelector(".mss-emo-name").textContent = "Pick an emoji";
  }
  return { quick, all, choose, _close: closeAll, _tb: fromToolbar, enabled: () => FINE.matches };
})();


function posterHTML(entry, size, sizes) {
  const letter = escHTML((entry.title || '?')[0].toUpperCase());
  const url = safeURL(entry.poster_url), lock = mssHiddenBadgeHTML(entry);   // your Friends / Only-me titles (073)
  if (url) {
    /* sizes (the poster's shown width, e.g. '64px'): a TMDB poster is fetched only as big as that
       box needs on this screen, not the saved 500px one (a big Library has hundreds) */
    const m = sizes && /^(https:\/\/image\.tmdb\.org\/t\/p\/)(?:w\d+|original)(\/.+)$/.exec(url);
    if (m) {
      const at = w => `${m[1]}w${w}${m[2]} ${w}w`;
      return `<img src="${m[1]}w185${m[2]}" srcset="${at(92)}, ${at(185)}, ${at(342)}, ${at(500)}" sizes="${sizes}" alt="" loading="lazy" decoding="async" data-letter="${letter}" onerror="mssImgError(this)">${lock}`;
    }
    return `<img src="${url}" alt="" loading="lazy" data-letter="${letter}" onerror="mssImgError(this)">${lock}`;
  }
  const sz = size === 'big' ? '52px' : size === 'sm' ? '22px' : '36px';
  return `<span style="font-size:${sz};display:flex;align-items:center;justify-content:center;width:100%;height:100%;color:var(--olive-light);font-family:var(--serif)">${letter}</span>${lock}`;
}

function genreHTML(genres, max) {
  if (!genres || !genres.length) return '';
  const once = mssGenreList(genres), shown = max ? once.slice(0, max) : once;
  return shown.map(g => `<span class="genre-dot">${escHTML(g)}</span>`).join('');
}

/* ── Rate-limit errors ──
   Used by every page that shows a "slow down" message. Covers both the
   Supabase triggers/RPCs (message contains "rate_limit_exceeded", see
   013/014 SQL) and TMDB 429s (TmdbRateLimitError from tmdbFetch). */
// The label in front of the date you finished a title — same word everywhere
const MSS_WATCHED_ON = 'Watched On:';
const RATE_LIMIT_MESSAGE = "You're doing that too fast — please wait a minute and try again.";
class TmdbRateLimitError extends Error {
  constructor(msg) { super(msg); this.name = 'TmdbRateLimitError'; }
}
function isRateLimitError(err) {
  if (!err) return false;
  if (err instanceof TmdbRateLimitError || err.name === 'TmdbRateLimitError') return true;
  const text = [err.message, err.details, err.hint, typeof err === 'string' ? err : '']
    .filter(Boolean).join(' ');
  return text.includes('rate_limit_exceeded');
}

/*
 * getTypeBadge(entry, context) — subtle text label for anime/cartoon entries only.
 * Only shown when the entry has _media_type set (Movie or TV Show).
 * Returns a plain muted text label to appear before genres, or ''.
 */
function getTypeBadge(entry, context) {
  var cat = (entry && entry.cat) || '';
  var isAnimated = cat === 'anime' || cat === 'cartoons';
  if (!isAnimated) return '';
  // Default to 'show' if not explicitly set — matches detail.html behaviour
  var mediaType = (entry && entry.ratings && entry.ratings._media_type) || 'show';
  var label = mediaType === 'movie' ? 'Movie' : 'TV Show';
  return '<span class="type-label">' + label + '</span>';
}


/* ── Keep your place ──
   Redrawing a page's sections (a title edited, hidden, moved…) or going to a
   title's Edit page and back leaves you where you were: the page's scroll and
   every row / box scrolled inside it (watchlist rows, list boxes…).
     mssKeepScroll(root, draw)  run draw(), then put root's scrolled boxes + the page back
     mssScrollReturn(root)      after a page's first draw: back from Edit → same place
   Boxes are matched by their nearest id'd parent + class + order, so a redraw finds them again. */
function _mssScrollBoxes(root, each) {
  const seen = {};
  root.querySelectorAll('*').forEach(el => {
    if (el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight) return;
    const k = (el.parentElement?.closest('[id]')?.id || '') + '|' + el.className;
    seen[k] = (seen[k] || 0) + 1;
    each(el, k + '|' + seen[k]);
  });
}
function mssScrollSnap(root) {
  const boxes = {};
  if (root) _mssScrollBoxes(root, (el, k) => { if (el.scrollLeft || el.scrollTop) boxes[k] = [el.scrollLeft, el.scrollTop]; });
  return { y: window.scrollY, boxes };
}
function mssScrollApply(root, snap) {
  if (!snap) return;
  if (root && Object.keys(snap.boxes).length) _mssScrollBoxes(root, (el, k) => { const b = snap.boxes[k]; if (b) el.scrollTo({ left: b[0], top: b[1], behavior: 'instant' }); });
  window.scrollTo({ top: snap.y, behavior: 'instant' });
}
function mssKeepScroll(root, draw) {
  const snap = mssScrollSnap(root);
  draw();
  mssScrollApply(root, snap);
}
const _mssHere = () => (location.pathname.split('/').pop() || 'index.html') + location.search;
function mssScrollReturn(root) {
  let s; try { s = JSON.parse(sessionStorage.getItem('mssScrollBack') || 'null'); } catch {}
  if (!s || s.page !== _mssHere()) return;
  sessionStorage.removeItem('mssScrollBack');
  if (Date.now() - s.t > 30 * 60e3) return;
  mssScrollApply(root, s);
  requestAnimationFrame(() => mssScrollApply(root, s));     // once more after layout settles
}
// a place saved for another page (you went somewhere else instead) is dropped
try {
  const s = JSON.parse(sessionStorage.getItem('mssScrollBack') || 'null'), page = location.pathname.split('/').pop() || 'index.html';
  if (s && page !== 'detail.html' && page !== 'item.html' && s.page.split('?')[0] !== page) sessionStorage.removeItem('mssScrollBack');   // (the Edit page and a title's page keep it for Back)
} catch {}

/* Profile photos: a 2:3 portrait (the profile shows it like a title's poster), saved as a 400×600 JPEG at 0.82
   (~40–70 kB); round avatars elsewhere crop its middle. Photos from before are square — still fine everywhere.
   Settings uses it for uploads, nav.js to shrink old ones (keeping their shape). */
const MSS_AVATAR = { px: 400, h: 600, q: 0.82, max: 110 * 1024 };   // px = width; max = a saved photo bigger than this gets redone
// Your photo's two framings (avatar-upload.js — Adjust photo): avatar_url is the circle, so every round avatar shows it;
// profile_layout.pic.poster is the 2:3 poster. pic counts only while avatar_url is still the one it was made with.
const mssPhotoPic = p => { const pic = p?.profile_layout?.pic; return pic && pic.av && pic.av === p.avatar_url && safeURL(pic.poster) && safeURL(pic.src) ? pic : null; };
// the picture for a tall (poster-shaped) photo: the poster framing, else the photo itself (older photos, posters)
const mssPhotoPoster = p => mssPhotoPic(p)?.poster || safeURL(p?.avatar_url) || '';
// Older versions saved avatar.png / avatar.jpeg, so a new photo left the old file behind.
// Removes the old files of one kind in your avatars folder, except the ones in use (keep: a URL or a list of them).
// kind: 'avatar' (your photo's circle, poster and original) · 'banner' (your own profile backdrop) · 'all' (deleting the account)
async function mssAvatarTidy(uid, keep, kind = 'avatar') {
  const names = new Set([].concat(keep || []).map(u => decodeURIComponent(String(u || '').split('?')[0].split('/').pop())));
  if (!uid) return;
  const { data } = await sb.storage.from('avatars').list(uid);
  const old = (data || []).map(f => f.name).filter(n => n && !names.has(n) && (kind === 'all' || n.startsWith(kind)));
  if (old.length) await sb.storage.from('avatars').remove(old.map(n => `${uid}/${n}`));
}

/* A picture you pick from your device for a wide place (a profile's or a title's backdrop): shrunk to at most 1920px — the biggest
   backdrop MSF shows, like TMDB's w1920 — and about 1 MB at most, so it uploads and opens quickly (owner, 7 Dec 2026) → { blob, url, w, h };
   a toast and null when it can't be used. url: a light copy (1280px at most) for showing it while you choose and frame it; blob is what's uploaded */
async function mssWidePicture(file) {
  if (!file) return null;
  if (file.size > 25 * 1024 * 1024) { showToast('That picture is over 25 MB. Try a smaller one.', 'err'); return null; }
  const im = new Image(), src = URL.createObjectURL(file);
  try { im.src = src; await im.decode(); } catch { showToast('That picture couldn’t be opened. Try a JPG or PNG.', 'err'); return null; }
  const W = im.naturalWidth, H = im.naturalHeight;
  if (W < 800) { showToast('That picture is too small. Use one at least 800 pixels wide.', 'err'); return null; }
  let blob = null, w = 0, h = 0;
  for (const [px, q] of [[1920, .85], [1920, .76], [1600, .78], [1280, .8]]) {
    const k = Math.min(1, px / Math.max(W, H));
    w = Math.round(W * k); h = Math.round(H * k);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h);
    blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    if (blob && blob.size < 1.2 * 1024 * 1024) break;
  }
  URL.revokeObjectURL(src);
  if (!blob) { showToast('That picture couldn’t be used. Try another one.', 'err'); return null; }
  const k = Math.min(1, 1280 / Math.max(W, H)), c = Object.assign(document.createElement('canvas'), { width: Math.round(W * k), height: Math.round(H * k) }), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
  const lite = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
  return { blob, url: URL.createObjectURL(lite || blob), w, h };
}
// …saved in your own folder → its address. name: 'banner' (the time is added, so a new one is never a cached old one)
async function mssWideUpload(uid, name, blob) {
  const at = Date.now(), path = `${uid}/${name}-${at}.jpg`;
  const { error } = await sb.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw error;
  return { url: sb.storage.from('avatars').getPublicUrl(path).data.publicUrl, at };
}
/* Your own picture as a title's backdrop (from mssWidePicture): checked, then uploaded to Cloudinary like your own posters
   (owner, 7 Dec 2026 — mssCloudinaryUpload, db.js) → the ratings._backdrop path (MSSBackdrop.clPath); null when the picture check refuses it */
async function mssTitleBackdropUpload(pic) {
  const verdict = await MSSImageCheck.allowed(pic.blob, 'title backdrop'); if (!verdict) return null;
  const path = MSSBackdrop.clPath((await mssCloudinaryUpload(pic.blob)).secure_url);
  if (!path) throw new Error('Unexpected upload address');
  MSSImageCheck.review(verdict, 'backdrop', MSSBackdrop.clURL(path));
  return path;
}
/* A profile's backdrop (profile_layout.banner): a title's ({ path }) or the owner's own picture ({ up }, from their own folder only —
   anything else in there is ignored). Only the profile's header shows an uploaded one, and your own menus. '' when there's none */
const mssOwnBanner = (p, b) => { const u = b?.up, base = `${SUPABASE_URL}/storage/v1/object/public/avatars/`;
  return typeof u === 'string' && u.startsWith(base + (p?.id || '')) && /^[0-9a-f-]{36}\/banner-\d{10,16}\.jpg$/.test(u.slice(base.length)) ? u : ''; };
const mssBannerURL = (p, b, size) => !b ? '' : typeof b.path === 'string' && /^\/[\w.-]{1,120}$/.test(b.path) ? MSSBackdrop.src(b.path, size || MSSBackdrop.size(null, { full: true })) : mssOwnBanner(p, b);

/* ── Navigation helpers ── */
// tab: the Edit page's tab to open on ('ratings' | 'progress' | 'review'; Info otherwise)
// frame: open Adjust framing on this place straight away ('favsp', 'fav'… — detail.html _deFrameAsked)
const _detFrame = f => { if (f) sessionStorage.setItem('detailFrame', f); else sessionStorage.removeItem('detailFrame'); };
function goToDetail(id, fromFile, tab, frame) {
  sessionStorage.setItem('detailId', id); _detFrame(frame);
  if (tab) sessionStorage.setItem('detailScrollTo', tab); else sessionStorage.removeItem('detailScrollTo');
  try { sessionStorage.setItem('mssScrollBack', JSON.stringify({ page: _mssHere(), t: Date.now(), ...mssScrollSnap(document.body) })); } catch {}
  // Coming from this very page → keep its ?query too, so Back returns to the
  // same title / list / profile (title.html without ?type&id showed nothing)
  const here = location.pathname.split('/').pop() || 'index.html';
  const from = fromFile && fromFile.split('?')[0] === here && !fromFile.includes('?') ? here + location.search : fromFile;
  sessionStorage.setItem('detailFrom', from || 'index.html');
  window.location.href = 'detail.html';
}

// One season of an anthology on the Edit page ("True Detective S1"). tab as above; Save and Cancel come back here.
async function goToSeason(show, n, tab, frame) {
  if (window.mssOpenSeason) return window.mssOpenSeason(Number(n), tab);      // (already on the Edit page: its tab)
  sessionStorage.setItem('detailId', show.id); _detFrame(frame);
  if (tab) sessionStorage.setItem('detailScrollTo', tab); else sessionStorage.removeItem('detailScrollTo');
  try { sessionStorage.setItem('mssScrollBack', JSON.stringify({ page: _mssHere(), t: Date.now(), ...mssScrollSnap(document.body) })); } catch {}
  sessionStorage.setItem('detailSeasonFrom', (location.pathname.split('/').pop() || 'index.html') + location.search);
  location.href = `detail.html?season=${Number(n)}`;
}

function goToTitle(type, id) {
  window.location.href = `title.html?type=${type}&id=${id}`;
}

// "S3 - Alabasta" — a season leads with its number, plus TMDB's name when it's more than
// "Season 3" (anime arcs, named seasons); "Season 3" otherwise. Like an episode's "S1E2 - Name".
// The title page's favourite / least favourite season saves this same text.
function mssSeasonLabel(n, name) {
  const nm = (name || '').trim();
  if (Number(n) === 0) return nm || 'Specials';   // season 0: "Specials", not "S0 - Specials"
  return !nm || /^season\s*\d+$/i.test(nm) ? `Season ${n}` : `S${n} - ${nm}`;
}

// A title in a popup header → its title page. Titles not linked to TMDB yet
// open the "Which one is it?" search (MSSInfo.discover) instead.
function mssTitleLinkHTML(e, innerHTML) {
  const type = e?.tmdb_type || e?.media_type, id = e?.tmdb_id;
  if (id && (type === 'movie' || type === 'tv')) {
    return `<a class="mss-title-link" href="title.html?type=${type}&id=${encodeURIComponent(id)}">${innerHTML}</a>`;
  }
  if (!e?.title || typeof MSSInfo === 'undefined') return innerHTML;
  const src = { title: e.title, cat: e.cat || '', media_type: type || '', ratings: e.ratings?._media_type ? { _media_type: e.ratings._media_type } : {} };
  return `<button type="button" class="mss-title-link" onclick="mssOpenTitle(${attrJSON(src)}, this)">${innerHTML}</button>`;
}
function mssOpenTitle(src, btn) {
  MSSInfo.discover(src, btn);
}
/* ── Like / dislike on someone's note, list or reply ──
   mssReactions → { like, dislike, mine:'like'|'dislike'|null }
   mssReact     → toggles your reaction, returns the new state (popups)
   mssReactFeed → same, but shows the change at once and rolls it back if
                  saving fails (feeds: Notes, Lists, title page notes/replies) */
const _MSS_REACT = {
  note: ['note_reactions', 'entry_id'], list: ['list_reactions', 'list_id'],
  noteReply: ['note_reply_reactions', 'reply_id'], listReply: ['list_reply_reactions', 'reply_id'],
  epReply: ['ep_note_reply_reactions', 'reply_id'],
};
async function mssReactions(kind, id) {
  const [t, c] = _MSS_REACT[kind], me = window._navUser?.id;
  const { data } = await sb.from(t).select('user_id, is_like').eq(c, id);
  const st = { like: 0, dislike: 0, mine: null };
  (data || []).forEach(r => { r.is_like ? st.like++ : st.dislike++; if (r.user_id === me) st.mine = r.is_like ? 'like' : 'dislike'; });
  return st;
}
function _mssNextReact(st, isLike) {
  const want = isLike ? 'like' : 'dislike', next = { like: Number(st.like) || 0, dislike: Number(st.dislike) || 0, mine: st.mine || null };
  if (next.mine) next[next.mine] = Math.max(0, next[next.mine] - 1);
  if (next.mine === want) next.mine = null; else { next.mine = want; next[want]++; }
  return next;
}
// Counts and your own reaction for many at once → { id: { like, dislike, mine } } (an id nobody reacted to isn't in it)
async function mssReactionsOf(kind, ids) {
  const [t, c] = _MSS_REACT[kind], me = window._navUser?.id, want = [...new Set(ids)], out = {};
  for (let i = 0; i < want.length; i += 200) {
    const { data } = await sb.from(t).select(`${c}, user_id, is_like`).in(c, want.slice(i, i + 200));
    (data || []).forEach(r => { const st = out[r[c]] ||= { like: 0, dislike: 0, mine: null }; r.is_like ? st.like++ : st.dislike++; if (r.user_id === me) st.mine = r.is_like ? 'like' : 'dislike'; });
  }
  return out;
}
async function _mssSaveReact(kind, id, st) {
  const [t, c] = _MSS_REACT[kind], me = window._navUser?.id, mine = st.mine;
  const { error } = mine
    ? await sb.from(t).upsert({ [c]: id, user_id: me, is_like: mine === 'like' }, { onConflict: c + ',user_id' })
    : await sb.from(t).delete().eq(c, id).eq('user_id', me);
  if (error) throw error;
  if (kind === 'list') document.dispatchEvent(new CustomEvent('mss:list-reacted'));
  document.dispatchEvent(new CustomEvent('mss:reacted', { detail: { kind, id, st } }));   // the same list / note elsewhere on the page follows
}
const _mssReactFail = err => { console.error(err); showToast(isRateLimitError?.(err) ? RATE_LIMIT_MESSAGE : 'Couldn’t save that — try again.', 'err'); };
async function mssReact(kind, id, isLike, state) {
  if (mssGuestGate(isLike ? 'like this' : 'react to this')) return state;
  if (!window._navUser?.id) return state;
  const next = _mssNextReact(state, isLike);
  try { await _mssSaveReact(kind, id, next); return next; }
  catch (err) { _mssReactFail(err); return state; }
}
async function mssReactFeed(kind, id, isLike, get, set) {
  if (mssGuestGate(isLike ? 'like this' : 'react to this')) return;
  if (!window._navUser?.id) return;
  const prev = get(), next = _mssNextReact(prev, isLike);
  set(next);
  try { await _mssSaveReact(kind, id, next); }
  catch (err) { set(prev); _mssReactFail(err); }
}
/* ── Save someone's list or note (sql/199: list_saves, note_saves — only you see them) ──
     MSSSaves.btnHTML(kind, id, ownerId, { cls, size, label }) → the Save button ('' on your own); kind: 'list' | 'note'.
       Every button for the same thing follows on its own, wherever it is on the page.
     MSSSaves.menuItem(kind, id, ownerId) → the same action for a ⋯ menu (MSSPopover), or null where there'd be no button
     MSSSaves.toggle(kind, id) · has(kind, id) · load() → what you've saved (asked once a page)
     'mss:saved' on document: { kind, id, on } — at once, and again if saving failed
   Until sql/199 has run the buttons stay hidden. */
const MSSSaves = (() => {
  const T = { note: ['note_saves', 'entry_id'], list: ['list_saves', 'list_id'] };
  const ids = { note: new Set(), list: new Set() }, busy = new Set();
  let off = false, loading = null;
  const has = (kind, id) => ids[kind].has(String(id));
  const look = (on, size, label) => icon(on ? 'bookmarkFilled' : 'bookmark', size) + (label ? `<span>${on ? 'Saved' : 'Save'}</span>` : '');
  const aria = (kind, on) => on ? 'Remove from Saved' : kind === 'list' ? 'Save this list' : 'Save this review';
  function btnHTML(kind, id, owner, { cls = '', size = 14, label = false } = {}) {
    if (!id || !owner || owner === window._navUser?.id) return '';
    if (window._navUser) load();
    const on = has(kind, id), a = aria(kind, on);
    return `<button type="button" class="${cls} mss-save${on ? ' is-on' : ''}" data-save="${escHTML(`${kind}:${id}`)}" data-size="${size}"${label ? ' data-label' : ''}${off ? ' hidden' : ''} aria-pressed="${on}" aria-label="${a}" title="${a}" onclick="event.stopPropagation();MSSSaves.toggle('${kind}', ${attrJSON(id)})">${look(on, size, label)}</button>`;
  }
  async function menuItem(kind, id, owner) {
    if (!id || !owner || owner === window._navUser?.id) return null;
    await load();                                    // so it says what's true
    if (off) return null;
    const on = has(kind, id);
    return { label: aria(kind, on), icon: on ? 'bookmarkFilled' : 'bookmark', onSelect: () => toggle(kind, id) };
  }
  function paint(only) {
    document.querySelectorAll('[data-save]').forEach(b => {
      if (only && b.dataset.save !== only) return;
      const [kind, id] = b.dataset.save.split(/:(.*)/s), on = has(kind, id), a = aria(kind, on);
      b.hidden = off;
      if (b.getAttribute('aria-pressed') === String(on)) return;
      b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', a); b.title = a;
      b.innerHTML = look(on, Number(b.dataset.size) || 14, 'label' in b.dataset);
    });
  }
  function load(again) {
    if (!window._navUser?.id) return Promise.resolve();
    if (again) loading = null;
    return loading ||= (async () => {
      const got = await Promise.all(Object.entries(T).map(async ([kind, [t, c]]) => {
        const all = [];
        for (;;) {
          const { data, error } = await sb.from(t).select(c).eq('user_id', window._navUser.id).order(c).range(all.length, all.length + 999);
          if (error) throw error;
          all.push(...data.map(r => String(r[c])));
          if (data.length < 1000) return [kind, all];
        }
      }));
      off = false;
      got.forEach(([kind, all]) => { ids[kind].clear(); all.forEach(id => ids[kind].add(id)); });
      paint();
    })().catch(err => { loading = null; if (_mssNotThere(err)) { off = true; loading = Promise.resolve(); paint(); } else console.warn('Saved:', err); });
  }
  function set(kind, id, on) {
    ids[kind][on ? 'add' : 'delete'](String(id));
    paint(`${kind}:${id}`);
    document.dispatchEvent(new CustomEvent('mss:saved', { detail: { kind, id, on } }));
  }
  async function toggle(kind, id, quiet) {
    const key = `${kind}:${id}`;
    if (mssGuestGate(kind === 'list' ? 'save lists' : 'save reviews') || !window._navUser?.id || busy.has(key)) return;
    busy.add(key);
    try {
      await load();                                  // a tap before your saves arrived still does the right thing
      const [t, c] = T[kind], me = window._navUser.id, on = !has(kind, id);
      set(kind, id, on);
      const { error } = on ? await sb.from(t).insert({ [c]: id, user_id: me }) : await sb.from(t).delete().eq(c, id).eq('user_id', me);
      if (error && error.code !== '23505') { set(kind, id, !on); throw error; }
      if (quiet) return;
      if (on) showToast(kind === 'list' ? 'Saved. Find it in Lists › Saved.' : 'Saved. Find it in Reviews › Saved.');
      else showUndoToast('Removed from Saved.', () => toggle(kind, id, true));
    } catch (err) { if (quiet) throw err; _mssReactFail(err); }   // quiet: Undo, which says so itself
    finally { busy.delete(key); }
  }
  window.addEventListener('pageshow', ev => { if (ev.persisted && loading) load(true); });   // Back to a kept page: saved or removed elsewhere meanwhile
  return { btnHTML, menuItem, toggle, has, load };
})();
// A table or function that isn't in the database yet (its sql file hasn't been run)
const _mssNotThere = err => ['PGRST202', 'PGRST205', '42883', '42P01'].includes(err?.code);

/* The Saved / Liked views of Lists and Notes: mssKept('lists' | 'notes', 'saved' | 'liked') → [{ id, at, st: { like, dislike, mine } }],
   newest first. The database (my_kept, sql/199) leaves out what you can't see any more and anyone blocked, either way round. */
async function mssKept(what, kind) {
  const r = await sb.rpc('my_kept', { p_what: what, p_kind: kind });
  if (!r.error) return (r.data || []).map(x => ({ id: x.id, at: x.kept_at, st: { like: Number(x.like_count) || 0, dislike: Number(x.dislike_count) || 0, mine: x.mine == null ? null : x.mine ? 'like' : 'dislike' } }));
  if (!_mssNotThere(r.error)) throw r.error;
  if (kind === 'saved') return [];
  // sql/199 not run yet: your likes, read directly, without the people you've blocked
  const k = what === 'lists' ? 'list' : 'note', [t, c] = _MSS_REACT[k];
  const { data, error } = await sb.from(t).select(`${c}, created_at`).eq('user_id', window._navUser?.id).eq('is_like', true).order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  const all = (data || []).map(x => x[c]);
  if (!all.length) return [];
  const [owners, blocks, counts] = await Promise.all([sb.from(what === 'lists' ? 'favorite_lists' : 'entries').select('id, user_id').in('id', all), sb.rpc('my_blocks'), mssReactionsOf(k, all)]);
  if (owners.error || blocks.error) throw owners.error || blocks.error;
  const gone = new Set((blocks.data || []).map(p => p.id)), ok = new Set((owners.data || []).filter(x => !gone.has(x.user_id)).map(x => x.id));
  return data.filter(x => ok.has(x[c])).map(x => ({ id: x[c], at: x.created_at, st: counts[x[c]] || { like: 1, dislike: 0, mine: 'like' } }));
}
/* ── Double-tap / double-click to like — everywhere there's a Like button ──
   Mark the area with data-dbl-like and its Like button with data-like
   (a title's Review tab does this already). A double tap / double click
   anywhere in the area presses that Like — only if it isn't liked yet, so
   it never un-likes and does nothing else. The button is looked for inside
   the area, then in the popup the area sits in. If the area opens something
   on a single tap (a card), that waits a moment to see if a second tap comes. ── */
(() => {
  const SKIP = 'a, button, input, textarea, select, label, summary, [onclick], [role="button"], [contenteditable]';
  const likeBtn = el => el.querySelector('[data-like]') || el.closest('[role="dialog"]')?.querySelector('[data-like]');
  const own = (ev, el) => { const t = ev.target.closest(SKIP); return t && t !== el && el.contains(t); };
  function like(el) {
    const b = likeBtn(el);
    if (b && b.getAttribute('aria-pressed') !== 'true' && !b.disabled) b.click();
  }
  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-dbl-like]');
    if (!el || own(ev, el) || ev.detail === 0 || !likeBtn(el)) return;   // inner buttons, keyboard and replayed clicks act normally
    const opens = el.hasAttribute('onclick') || el.matches('a[href], [role="button"]');
    const now = Date.now(), second = el._mssTap && now - el._mssTap < 320;
    if (second) {
      el._mssTap = 0;
      clearTimeout(el._mssTapTimer);
      if (opens) { ev.preventDefault(); ev.stopImmediatePropagation(); }
      like(el);
      return;
    }
    el._mssTap = now;
    if (!opens) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    el._mssTapTimer = setTimeout(() => { el._mssTap = 0; el.click(); }, 320);   // a single tap: open as usual
  }, true);
  // no word-selection flash when double-clicking to like on desktop
  document.addEventListener('mousedown', ev => {
    const el = ev.detail > 1 && ev.target.closest('[data-dbl-like]');
    if (el && !own(ev, el) && likeBtn(el)) ev.preventDefault();
  });
})();

// A username in a popup → their profile (your own goes to your profile)
function mssProfileLinkHTML(p, innerHTML) {
  if (!p || (!p.id && !p.username)) return innerHTML;
  const q = p.id ? 'id=' + encodeURIComponent(p.id) : 'u=' + encodeURIComponent(p.username);
  return `<a class="mss-user-link" href="profile-view.html?${q}" translate="no">${innerHTML}</a>`;
}

/* ── Dropped (071): titles you gave up on — shows and movies ──
   Where you stopped: a show's season / episode; a movie's optional time
   (ratings._dropped_at, minutes). A dropped title can be rated, but its score
   never counts (averages, rankings, Top 10s, community score). */
const mssIsMovieEntry = e => e?.cat === 'movies' || e?.ratings?._media_type === 'movie';
function mssDroppedAt(e) {
  if (mssIsMovieEntry(e)) {
    const m = Number(e.ratings?._dropped_at) || 0;
    return m ? (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`) : '';
  }
  return e.season != null && (e.episode ?? 0) > 0 ? `S${e.season} · E${e.episode}` : e.watched ? `Ep ${e.watched}` : '';
}
function mssDroppedLabel(e) { const at = mssDroppedAt(e); return at ? `Dropped at ${at}` : 'Dropped'; }
// the small tag next to a dropped title (cards, friends' activity, a title's friends)
function mssDroppedTagHTML(e, withAt = true) {
  return `<span class="dropped-tag">${icon('drop', 11)} ${escHTML(withAt ? mssDroppedLabel(e) : 'Dropped')}</span>`;
}


/* ── A show's AIRED episodes, season by season (from TMDB's /tv/{id}) ──
   TMDB lists announced seasons before they air (e.g. a season 4 premiering next year, with
   placeholder episodes and no dates). Those must not count: otherwise "+" walks you into
   episodes that don't exist yet, progress says you're not caught up, and the show looks like it
   has something new. So a season counts only up to the latest episode that has aired:
     every season before last_episode_to_air's → all its episodes; that season → up to that
     episode; anything after → not yet. (No last episode on TMDB: seasons whose premiere is past.)
   → { breakdown: [eps per aired season], seasons, eps } */
function mssAired(d) {
  const today = new Date().toISOString().slice(0, 10);
  const ss = (d?.seasons || []).filter(s => s.season_number > 0).sort((a, b) => a.season_number - b.season_number);
  const last = d?.last_episode_to_air && d.last_episode_to_air.season_number > 0 && (d.last_episode_to_air.air_date || '') <= today ? d.last_episode_to_air : null;
  const bd = [];
  for (const s of ss) {
    const n = Number(s.episode_count) || 0;
    if (last) {
      if (s.season_number < last.season_number) bd.push(n);
      else if (s.season_number === last.season_number) {
        // series-wide numbering (One Piece): the episode's place in its season
        const before = bd.reduce((a, b) => a + b, 0), k = last.episode_number > n && n ? last.episode_number - before : last.episode_number;
        bd.push(Math.max(0, Math.min(n || k, k)));
        break;
      } else break;
    } else if (s.air_date && s.air_date <= today && n) bd.push(n);
    else break;
  }
  while (bd.length && !bd[bd.length - 1]) bd.pop();
  return { breakdown: bd, seasons: bd.length || null, eps: bd.reduce((a, b) => a + b, 0) || null };
}

/* ── Where you are in a show — THE one rule (owner, 18 Dec 2026: The Devil's Hour) ──
   → { s, n, seen: episodes behind you, fixed, guess }. From your saved season · episode, with two things put right:
     • an episode past its season's end is the whole show's number (S2 · E11 of 6 + 5 → S2 · E5, fixed: true)
     • To Be Continued with no place saved (most quick adds): ratings._caught — the last episode out when you caught up, saved
       the moment more come out (MSSSchedule.sync) — else what's saved as watched, else the end of the seasons we know (guess: true)
   Never "every episode there is": a show you'd caught up on can have a new season you haven't seen. */
function mssPlace(e) {
  const bd = _mssSizes(e), sum = k => bd.slice(0, k).reduce((a, b) => a + b, 0), total = sum(bd.length);
  const at = k => { let left = k; for (let i = 0; i < bd.length; i++) { if (bd[i] && left <= bd[i]) return { s: i + 1, n: left, seen: k }; left -= bd[i]; } return null; };
  const s = Number(e?.season) || 0, n = e?.episode == null || e.episode === '' ? null : Number(e.episode) || 0;
  if (s && n != null && e.status !== 'completed') return bd[s - 1] && n > bd[s - 1] ? { ...at(Math.min(n, sum(s))), fixed: true } : { s, n, seen: sum(s - 1) + n };
  const back = mssBack(e); if (back) return { ...back.caught, seen: back.sizes.slice(0, back.caught.s - 1).reduce((a, b) => a + b, 0) + back.caught.n };   // Watched, and it came back
  if (e?.status === 'ongoing') {
    const c = e.ratings?._caught, w = Number(e.watched) || 0;
    if (c?.s) return { s: c.s, n: c.n, seen: sum(c.s - 1) + c.n };
    if (w && w <= total) return at(w);
    if (total) return { ...at(total), guess: true };
  }
  return { s: s || 1, n: n || 0, seen: (s ? sum(s - 1) : 0) + (n || 0), guess: e?.status === 'ongoing' };
}

/* To Be Continued shows with new episodes fully out (MSSSchedule.newOut, tv-schedule.js) — the
   Library pages show them in Watching's Up next (Start); the status stays 'ongoing' until you start.
   → { entryId: { s, n, air } } */
/* ── Watched shows that came back (owner, 18 Dec 2026) ──
   A Watched show with a new season since you finished it (MSSSchedule.cameBack) shows in Watching › Up next, like a To Be Continued
   one. Its status stays Watched — nothing is saved until you press Start, or “I've seen it” (mssSeenBack).
   Looked up at most twice a day, and only shows that were still running when you finished them (ended ones have
   ratings._completion_year). What was found is kept on this device ('mss_back_v1').
     mssBack(e)            → { s, n, air, caught, sizes, more } or null   (at once, from what's kept)
     mssBackCheck(entries) → looks them up when it's time */
const _MSS_BACK = 'mss_back_v1';
let _mssBackMem = null;                  // entry id → { t: when it was looked up, sig, b: what came back or null }
const _mssBackAll = () => { if (!_mssBackMem) { try { _mssBackMem = JSON.parse(localStorage.getItem(_MSS_BACK) || 'null'); } catch {} _mssBackMem ||= {}; } return _mssBackMem; };
// what it was worked out from: marked again, or “I've seen it” → worked out again
const _mssBackSig = e => [e.tmdb_id, e.progress_at || '', e.completed_date || '', e.ratings?._caught?.on || ''].join('|');
function mssBack(e) {
  if (e?.status !== 'completed' || !e.id || e._season) return null;
  const x = _mssBackAll()[e.id];
  return x?.b && x.sig === _mssBackSig(e) ? x.b : null;
}
async function mssBackCheck(entries) {
  const all = _mssBackAll(), HALF = 12 * 36e5, now = Date.now();
  const todo = (entries || []).filter(e => e.status === 'completed' && e.tmdb_id && e.tmdb_type === 'tv' && !e._season && !mssIsMovieEntry(e)
    && !mssIsAnthology(e) && !e.ratings?._completion_year && !e.ratings?._is_rewatching
    && !(all[e.id]?.sig === _mssBackSig(e) && now - all[e.id].t < HALF));
  if (!todo.length) return;
  await mssLoadScript('js/tv-schedule.js');
  let i = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (i < todo.length) {
      const e = todo[i++], sig = _mssBackSig(e);
      let d = null, b = null;
      try { d = await MSSSchedule.details(e.tmdb_id); b = await MSSSchedule.cameBack(e, d); } catch { d = null; }
      // TMDB didn't answer: what was known stays, and it's asked again in half an hour
      all[e.id] = d ? { t: now, sig, b } : { t: now - HALF + 18e5, sig, b: mssBack(e) };
    }
  }));
  for (const id in all) if (now - all[id].t > 30 * 864e5) delete all[id];      // gone from the library
  try { localStorage.setItem(_MSS_BACK, JSON.stringify(all)); } catch {}
}
// “I've seen it”: the show stays Watched, and only a season after today brings it back
async function mssSeenBack(e, userId) {
  const b = mssBack(e); if (!b) return false;
  const ratings = { ...(e.ratings || {}), _caught: { s: b.s, n: b.n, on: new Date().toISOString().slice(0, 10) }, _season_breakdown: b.sizes };
  const upd = { ratings, total_seasons: b.sizes.length, total_eps: b.sizes.reduce((a, n) => a + n, 0) };
  await updateProgress(e.id, userId, upd);
  Object.assign(e, upd);
  return true;
}

// Your shows' counts and your place, kept right by themselves (MSSSchedule.sync) → true when anything changed
async function mssSyncShows(entries, userId) {
  const shows = (entries || []).filter(e => ['watching', 'up_next', 'paused', 'ongoing'].includes(e.status) && e.tmdb_id && e.tmdb_type === 'tv' && !mssIsMovieEntry(e));
  if (!shows.length || !userId) return false;
  await mssLoadScript('js/tv-schedule.js');
  const items = [];
  for (let i = 0; i < shows.length; i += 6) {
    const part = shows.slice(i, i + 6), ds = await Promise.all(part.map(e => MSSSchedule.details(e.tmdb_id).catch(() => null)));
    part.forEach((e, j) => { if (ds[j]) items.push({ e, d: ds[j] }); });
  }
  return MSSSchedule.sync(items, userId);
}
async function mssNewEpisodes(entries) {
  const shows = entries.filter(e => e.status === 'ongoing' && e.tmdb_id && e.tmdb_type === 'tv' && e.ratings?._media_type !== 'movie');
  const found = {};
  await mssBackCheck(entries).catch(err => console.warn('Shows that came back:', err));   // Watched ones with a new season
  entries.forEach(e => { const b = mssBack(e); if (b) found[e.id] = b; });
  if (!shows.length) return found;
  await mssLoadScript('js/tv-schedule.js');
  if (typeof MSSSchedule === 'undefined') return found;
  for (let i = 0; i < shows.length; i += 4) {
    const chunk = shows.slice(i, i + 4), ds = await Promise.all(chunk.map(e => MSSSchedule.details(e.tmdb_id)));
    chunk.forEach((e, j) => { const ep = MSSSchedule.newOut(e, ds[j]); if (ep) found[e.id] = ep; });
  }
  return found;
}
// "New Season" when the new episode starts a season after yours, else "New Episodes"
const _mssNewWhat = (e, ep) => ep.s > mssPlace(e).s ? 'Season' : 'Episodes';
// …and a badge like the genre ones (its own colour): "New Season · S3"
function mssNewSeasonBadgeHTML(e, ep) {
  return ep ? `<span class="w-ep-badge mss-new-badge">${icon('sparkles', 11)} New ${_mssNewWhat(e, ep)} · S${ep.s}${_mssNewWhat(e, ep) === 'Episodes' ? ' E' + ep.n : ''}</span>` : '';
}

// Section label + count on the left, Sort / Filter (or other buttons) on the
// right — the toolbar above the Notes / Lists cards and the profile tabs.
function mssToolbarHTML(label, count, barHTML = '', noun = 'item') {
  return `<div class="mss-toolbar-label">
      <div class="mss-toolbar-title">${escHTML(label)}</div>
      <div class="mss-toolbar-count"><b>${count}</b> ${count === 1 ? noun : noun + 's'}</div>
    </div>${barHTML}`;
}

// "Who can view" (lists 068, notes 069): the private link — copies it, or a fresh one
// (fresh = the old link stops working). kind: 'list' → list-view.html, 'note' → notes.html
async function mssCopyShareLink(kind, id, fresh) {
  if (fresh && !(await showConfirm({ title: 'Make a new link?', message: 'The old link stops working — people who only had the old link lose access.', confirmText: 'New link', iconName: 'link' }))) return;
  const fn = { list: ['list_share_link', 'reset_list_share_link', 'p_list', 'list-view.html?list='], note: ['note_share_link', 'reset_note_share_link', 'p_entry', 'notes.html?note='] }[kind];
  try {
    const { data: token, error } = await sb.rpc(fresh ? fn[1] : fn[0], { [fn[2]]: id });
    if (error || !token) throw error || new Error('no link');
    await navigator.clipboard.writeText(new URL(`${fn[3]}${encodeURIComponent(id)}&k=${encodeURIComponent(token)}`, location.href).toString());
    showToast(fresh ? 'New link copied — the old one no longer works.' : 'Private link copied!');
  } catch (e) {
    console.error('Share link:', e);
    showToast('Couldn’t get the link — try again.', 'err');
  }
}
// The note "Who can view" dropdown (note editor, title edit page) + its private link
// buttons (entryId: the title the note is on — no link before it's saved)
const MSS_NOTE_VIS = [
  ['anyone', 'globe', 'Anyone', 'Everyone can read it — it shows in Community reviews.'],
  ['friends', 'users', 'Friends', 'Only your friends can read it.'],
  ['link', 'lock', 'Private', 'Only people you send it to, or who have the link.']];
// Who can see a title (073) — same control, its own three choices
const MSS_TITLE_VIS = [
  ['anyone', 'globe', 'Anyone', 'Anyone can see you have it — your profile, friends’ feeds, the title’s page.'],
  ['friends', 'users', 'Friends', 'Only your friends see it. Nobody else knows you have it.'],
  ['private', 'lock', 'Only me', 'Nobody sees it. Your rating still counts in the community score — anonymously.']];
// Who can read an episode or season note (108)
const MSS_EP_NOTE_VIS = [
  ['anyone', 'globe', 'Anyone', 'Anyone who can see this show in your library — on its Episode and Season pages.'],
  ['friends', 'users', 'Friends', 'Only your friends can read it.'],
  ['private', 'lock', 'Only me', 'Just you. It stays with your rating.']];
const _MSS_VIS_SETS = { note: MSS_NOTE_VIS, title: MSS_TITLE_VIS, epnote: MSS_EP_NOTE_VIS };

// A "who can see" control: a row of three buttons; the value lives in a hidden input #id
// (read it with .value). kind 'note' (069) adds the private-link buttons; o.onPick names a
// global function called with the new value (e.g. to save straight away).
function _mssVisHTML(kind, id, value, o = {}) {
  const set = _MSS_VIS_SETS[kind], v = set.some(x => x[0] === value) ? value : (o.fallback || 'anyone');
  if (o.hide && v === 'friends') setTimeout(() => mssHideInit(id));     // already on Friends: fill its "hide from" list once it's on the page
  return `<div class="mss-vis-box" id="${id}Box" data-kind="${kind}"${o.onPick ? ` data-pick="${o.onPick}"` : ''}${o.toggle ? ` data-toggle="1" data-empty="${escHTML(o.empty || '')}"` : ''}>
      <div class="mss-vis-head"><span class="mss-vis-l" id="${id}L">${o.label || 'Who can view'}</span></div>
      <div class="mss-vis-seg" role="radiogroup" aria-labelledby="${id}L" onkeydown="mssVisKey(event, '${id}')">${set.map(([k, ic, l]) =>
        `<button type="button" role="radio" class="mss-vis-opt${v === k ? ' on' : ''}" aria-checked="${v === k}" tabindex="${v === k ? 0 : -1}" data-v="${k}" onclick="mssVisSet('${id}', '${k}')">${icon(ic, 14)}<span>${l}</span></button>`).join('')}</div>
      <input type="hidden" id="${id}" value="${v}">
      <p class="mss-vis-hint" id="${id}Hint">${(set.find(x => x[0] === v) || [])[3] || escHTML(o.empty || '')}</p>
      ${o.hide ? `<div class="mss-hide" id="${id}Hide" data-kind="${o.hide}" data-entry="${escHTML((o.hideEntry ?? o.entryId) || '')}"${v === 'friends' ? '' : ' hidden'}></div>` : ''}
      ${o.entryId !== undefined ? `<div class="mss-vis-links" id="${id}Link" data-entry="${escHTML(o.entryId || '')}"${v === 'anyone' || !o.entryId ? ' hidden' : ''}>
        <button type="button" class="mss-vis-link" onclick="mssCopyShareLink('note', ${attrJSON(o.entryId || '')})">${icon('link', 13)} Copy private link</button>
        <button type="button" class="mss-vis-link mss-vis-new" aria-label="Make a new link" title="Make a new link — the old one stops working" onclick="mssCopyShareLink('note', ${attrJSON(o.entryId || '')}, true)">${icon('refresh', 13)}<span>New link</span></button>
      </div>` : ''}
    </div>`;
}
function mssNoteVisHTML(id, value, entryId) { return _mssVisHTML('note', id, value, { entryId: entryId || '' }); }
// o.entryId: the title it's for ('' = not added yet — MSSHideFrom.commit saves the picks after); adds "Friends, except…" (159)
function mssTitleVisHTML(id, value, onPick, o = {}) { return _mssVisHTML('title', id, value, { label: 'Who can see this title', onPick, hide: 'title', hideEntry: o.entryId }); }
// Friends, except… (159): the list under Friends (js/hide-from.js, loaded when it's needed)
function mssHideInit(id) {
  const el = document.getElementById(id + 'Hide'); if (!el || el.hidden) return;
  mssLoadScript('js/hide-from.js').then(() => MSSHideFrom.init(id)).catch(() => { el.hidden = true; });
}
function mssEpNoteVisHTML(id, value, onPick) { return _mssVisHTML('epnote', id, value, { onPick }); }
function mssVisSet(id, v, focus) {
  const box = document.getElementById(id + 'Box'), set = _MSS_VIS_SETS[box.dataset.kind];
  if (document.getElementById(id).value === v && !focus) { if (!box.dataset.toggle || !v) return; v = ''; }   // a toggle (Priority): the chosen one again → none
  document.getElementById(id).value = v;
  box.querySelectorAll('.mss-vis-opt').forEach(b => {
    const on = b.dataset.v === v;
    b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1;
    if (on && focus) b.focus();
  });
  document.getElementById(id + 'Hint').textContent = (set.find(x => x[0] === v) || [])[3] || box.dataset.empty || '';
  const links = document.getElementById(id + 'Link');
  if (links) links.hidden = v === 'anyone' || !links.dataset.entry;
  const hide = document.getElementById(id + 'Hide');
  if (hide) { hide.hidden = v !== 'friends'; mssHideInit(id); }
  if (box.dataset.pick) window[box.dataset.pick]?.(v);
}
// arrow keys move between the three, like any radio group
function mssVisKey(ev, id) {
  let d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
  if (!d) return;
  ev.preventDefault();
  if (document.documentElement.dir === 'rtl' && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) d = -d;   // right-to-left: left is "next"
  const set = _MSS_VIS_SETS[document.getElementById(id + 'Box').dataset.kind];
  const i = set.findIndex(x => x[0] === document.getElementById(id).value);
  mssVisSet(id, set[(i + d + 3) % 3][0], true);
}
// your own hidden title gets a small lock on its poster (073) — nobody else ever sees one
function mssHiddenBadgeHTML(e) {
  if (!e || !e.visibility || e.visibility === 'anyone' || e.user_id !== window._navUser?.id) return '';
  const only = e.visibility === 'private';
  return `<span class="mss-hidden-badge" title="${only ? 'Only you can see this title' : 'Only your friends can see this title'}" aria-label="${only ? 'Only you can see this' : 'Friends only'}">${icon(only ? 'lock' : 'users', 11)}</span>`;
}

// "Who can view" (lists 068, notes 069) as a small tag — none for Anyone
function mssVisBadge(visibility) {
  if (visibility === 'friends') return `<span class="list-vis-badge" title="Only friends can view">${icon('users', 11)} Friends</span>`;
  if (visibility === 'link') return `<span class="list-vis-badge" title="Only people with the link">${icon('lock', 11)} Private</span>`;
  return '';
}

/* ══════════════════════════════════════════
   THE STANDARD ITEM CARD — MSSCard.poster (.msf-card, style.css §60)
   One card for every movie, show, anime and cartoon in a grid or rail:
   Home, Discover + its lists, search, Title, Person, the Library and the
   category pages, lists, ratings bands, profiles, Movie Night, Blend…
     MSSCard.poster({
       title, year,
       poster: url  |  posterHTML: '<img…>'     (e.g. posterHTML(entry, 'big', MSF_CARD_SIZES))
       onclick: 'js…' | href: 'page.html' | attrs: 'onclick="…" data-…'
       type: 'movie' | 'tv' | { label, tv }     (bottom-left tag — mssTypeOf)
       rank | rankHTML,                         (top-left: MSF's rank tab, or a rating badge)
       rewatch, status: 'up_next' | 'paused',   (top-right)
       fav: MSSFav.card(entry),                 (My Screen Favorite: the frame, and its star on hover — the Library only)
       score (yours, 2 decimals) | tmdb ('8.1'), off (a dropped score)
       meta: { long, short } | 'text',  sub,    (line 2 left / an extra line under the title)
       progress: { badge, count, pct, muted },  (Watching / Taking a Break instead of line 2)
       controls, below, over, cls, label, age, tk, bd: 'tv:1396' (a row's TMDB backdrop), art (its fallback: the poster),
       decor: true                              (just the look, inside a dialog or link that says it all)
     })
   MSSCard.row(o) draws the same options as a list row (list views).
   mssEntryCard(e, o) builds those options from one of your titles, MSSCard.tmdb(it, o) from a
   TMDB item (your status + score when it's in your library — MSSMine). Keyboard: links, or
   role="button" + Enter / Space. Badges are aria-hidden; the card's aria-label says it all once.
══════════════════════════════════════════ */
const MSF_CARD_SIZES = '(max-width:600px) 130px, (max-width:1100px) 190px, (min-width:2200px) 270px, 230px';
// A rating with one decimal, never rounded up (owner): 8.78 → "8.7", 9.99 → "9.9", 10 → "10.0". Differences
// (+0.46 / −0.46) are cut towards zero the same way. The 1e-9 keeps 8.7 from showing as 8.6 (8.7 × 10 = 86.99999…).
function mssR1(v) {
  const n = Number(v);
  if (!isFinite(n)) return String(v);
  const t = Math.trunc(n * 10 + (n < 0 ? -1e-9 : 1e-9)) / 10;
  return (Object.is(t, -0) ? 0 : t).toFixed(1);
}
// The same with two decimals, also never rounded up: an outside score (TMDB, MSF's community) in a full page's big
// score tiles (a title page beside your ring) — 7.786 → "7.78" (owner, 6 Dec 2026). Small cards use mssR1.
function mssR2(v) {
  const n = Number(v);
  if (!isFinite(n)) return String(v);
  const t = Math.trunc(n * 100 + (n < 0 ? -1e-7 : 1e-7)) / 100;
  return (Object.is(t, -0) ? 0 : t).toFixed(2);
}
/* ── THE RATING SCALE — 9 tiers, the one place every score's colour comes from ──
   CSS: --st-<key> (the colour) / --st-<key>-on (text on it) in css/theme.css, light + dark.
   The class .st-<key> (or the filled .ep-band-<key>) sets --st / --st-on / --st-fill on an element: rings,
   numbers and bars use var(--st); chips, badges and heatmap cells use var(--st-fill) + var(--st-on).
   Anything always on a dark backdrop (photos, the title hero) gets the dark values (.st-dark in theme.css).
   JS: mssScoreTier(v) → { key, name, min, cls, bg, fg, ink, gold, fill } — hex for the current theme, or
   o.dark: true for the dark values (canvas, photo backdrops). o.dropped: never gold.
   Judged on the number as shown (2 decimals). Masterpiece (9.90+) is gold. */
const MSS_TIERS = [
  { min: 9.9, key: 'masterpiece', name: 'Masterpiece', light: '#C9A227', dark: '#C9A227', onL: '#241800', onD: '#241800', inkL: '#9A7208', inkD: '#E3C45C', gold: true },
  { min: 9.5, key: 'outstanding', name: 'Outstanding', light: '#0B5E46', dark: '#19C08A', onL: '#FFFFFF', onD: '#05261B' },   // deep emerald (owner, 25 Nov 2026; was blue)
  { min: 9.0, key: 'excellent',   name: 'Excellent',   light: '#2A7D3F', dark: '#3CAD5B', onL: '#FFFFFF', onD: '#FFFFFF' },   // fresh forest (owner, 25 Nov 2026)
  { min: 8.0, key: 'great',       name: 'Great',       light: '#4A9443', dark: '#6BBF5E', onL: '#FFFFFF', onD: '#10200D' },
  { min: 7.0, key: 'decent',      name: 'Decent',      light: '#8C8710', dark: '#DED948', onL: '#242204', onD: '#242204' },   // lemon-lime (owner, 25 Nov 2026)
  { min: 6.0, key: 'mixed',       name: 'Mixed',       light: '#D98E2B', dark: '#F0A64A', onL: '#241503', onD: '#241503' },
  { min: 5.0, key: 'weak',        name: 'Weak',        light: '#C2541A', dark: '#E7743A', onL: '#FFFFFF', onD: '#241005' },
  { min: 4.0, key: 'bad',         name: 'Bad',         light: '#9E1F1A', dark: '#D2423A', onL: '#FFFFFF', onD: '#FFFFFF' },
  { min: 0,   key: 'garbage',     name: 'Garbage',     light: '#4E2A84', dark: '#8B5CD6', onL: '#FFFFFF', onD: '#FFFFFF' },
];
// Masterpiece's gold, for canvas gradients (addColorStop) and CSS fills
const MSS_GOLD_STOPS = [[0, '#F3DC8A'], [0.5, '#C9A227'], [1, '#8A6300']];
const MSS_GOLD_FILL = 'linear-gradient(135deg, #F3DC8A 0%, #C9A227 50%, #8A6300 100%)';
function mssScoreTier(v, o = {}) {
  if (v == null || v === '' || isNaN(v)) return null;
  const n = Number(Number(v).toFixed(2));
  let t = MSS_TIERS.find(x => n >= x.min) || MSS_TIERS[MSS_TIERS.length - 1];
  if (t.gold && o.dropped) t = MSS_TIERS[1];
  const dark = o.dark != null ? !!o.dark : document.documentElement.getAttribute('data-theme') !== 'light';
  const bg = dark ? t.dark : t.light;
  return { key: t.key, name: t.name, min: t.min, cls: 'st-' + t.key, gold: !!t.gold, bg, fg: dark ? t.onD : t.onL,
    ink: t.gold ? (dark ? t.inkD : t.inkL) : bg, fill: t.gold ? MSS_GOLD_FILL : bg };
}
// ' st-<key>' for a class list ('' with no score)
function mssTierCls(v, o) { const t = mssScoreTier(v, o); return t ? ' ' + t.cls : ''; }
// Swap an element's tier class in place (live inputs, sliders): no score → no tier class
function mssSetTier(el, v, o) {
  if (!el) return;
  [...el.classList].forEach(c => { if (c.startsWith('st-')) el.classList.remove(c); });
  const t = mssScoreTier(v, o); if (t) el.classList.add(t.cls);
}
// The top tier (Masterpiece, 9.90+) is gold — judged on the number as shown (2 decimals)
function mssIsGold(v) { return v != null && v !== '' && !isNaN(v) && Number(Number(v).toFixed(2)) >= 9.9; }
// 9.80+ — an event's title skin swaps MSF gold for its own special glow from here (events/<slug>/)
const mssHiCls = v => v != null && v !== '' && !isNaN(v) && Number(Number(v).toFixed(2)) >= 9.8 ? ' is-hi' : '';
// MSF's rating number: "★ 9.65" (a member's own score, 2 decimals) · o.tmdb: an outside score (TMDB, MSF's community),
// 1 decimal rounded down (mssR1: 6.653 → "6.6" — owner, 6 Dec 2026). Coloured by its tier
/* A title as the Library's list card (.lp-card): its backdrop on the right, poster (with the rank badge in a ranked list),
   type · year, title, runtime / seasons, and your score as the ring on the right — every list view (a list page, Ratings)
   uses it, so they look like the Library on every screen size.
     o.rank (1, 2, 3…; 0 = none) · o.onclick · o.real (false: a TMDB-only title, no score) · o.type ('Movie', 'TV Show'…) · o.cls */
function mssListCard(e, o = {}) {
  // o.tmdb: TMDB's score where there's none of theirs (a list page) — in the same ring
  const real = o.real !== false, own = real ? liveScore(e) : null, sc = own ?? o.tmdb ?? null, m = real ? mssMetaOf(e) : {};
  const bd = e.tmdb_id || e.ratings?._backdrop ? MSSBackdrop.key(e) : '', art = safeURL(e.poster_url) ? safeURL(e.poster_url).replace(/\/(w\d+|original)\//, '/w342/') : '';
  const frame = real ? MSSBackdrop.style(e, false, 'card') : '';
  const yr = e.year ? String(e.year).slice(0, 4) : '';
  // the year sits in the kicker (Movie · 2014) on a computer and right after the title on a phone (.lp-yr — owner, 19 Nov 2026)
  const kicker = `${escHTML(o.type || '')}${yr ? `<span class="lp-k-yr">${o.type ? ' · ' : ''}${yr}</span>` : ''}`;
  const r = o.rank || 0, badge = r ? `<span class="cg-rank-badge ${r === 1 ? 'cg-rank-1' : r === 2 ? 'cg-rank-2' : r === 3 ? 'cg-rank-3' : 'cg-rank-other'}" aria-hidden="true">${r}</span>` : '';
  const label = [r ? '#' + r : '', e.title, sc != null ? `${own != null ? 'your score ' + Number(sc).toFixed(2) : 'TMDB score ' + mssR1(sc)}` : ''].filter(Boolean).join(', ');
  return `<article class="lp-card lv-lp${o.cls ? ' ' + o.cls : ''}" role="button" tabindex="0" onclick="${o.onclick || ''}" onkeydown="if(event.key==='Enter'){event.preventDefault();this.click()}" aria-label="${escHTML(label)}"${MSSAge.attr(e.tmdb_type || e.media_type, e.tmdb_id, 'soft')}${mssSkinAttr(e.tmdb_type || e.media_type || (mssIsMovieEntry(e) ? 'movie' : 'tv'), e.tmdb_id)}>
    ${bd || art ? `<span class="msf-row__art lp-art${bd ? ' is-bd' : ''}"${bd ? ` data-bd="${escHTML(bd)}"` : ''}${art ? ` data-poster="${escHTML(art)}"` : ''}${!bd && art ? ` style="background-image:url('${art}')"` : frame ? ` style="${escHTML(frame)}"` : ''} aria-hidden="true"></span>` : ''}
    <span class="lp-shade" aria-hidden="true"></span>
    <span class="lp-poster" aria-hidden="true">${posterHTML(e, '', '(max-width:640px) 110px, 150px')}${badge}</span>
    <div class="lp-body">
      <div class="lp-kicker"><span>${kicker}</span>${real && mssRewatchCount(e) > 1 ? mssRewatchBadgeHTML(mssRewatchCount(e)) : ''}</div>
      <div class="lp-titlerow"><h3 class="lp-title" translate="no">${escHTML(e.title)}</h3>${yr ? `<span class="lp-yr">${yr}</span>` : ''}</div>
      ${m.long ? `<div class="lp-scoreline"><span class="lp-meta">${escHTML(m.long)}</span></div>` : ''}
    </div>
    ${real || sc != null ? `<div class="lp-ringbox">${mssScoreRing(own ?? (sc != null ? Number(mssR1(sc)) : null), '', own == null)}</div>` : ''}
  </article>`;
}
// Your score as the site's ring (.tv-ring) — the Library's list cards (.lp-ring), its podium, and every list view
// that uses those cards (a list page, Ratings), so they all look the same. tmdb: an outside score — 1 decimal, rounded down
function mssScoreRing(v, cls, tmdb){
  var has = v != null && !isNaN(v), r = 44, c = 2 * Math.PI * r, f = has ? Math.max(0, Math.min(1, Number(v) / 10)) : 0, s = has ? (tmdb ? mssR1(v) : Number(v).toFixed(2)) : '';
  return '<div class="tv-ring '+(cls || 'lp-ring')+(has ? mssTierCls(v)+(mssIsGold(v) ? ' is-gold' : '') : ' is-empty')+'" role="img" aria-label="'+(has ? (tmdb ? 'TMDB score ' : 'Your score ')+s+' out of 10' : 'Not rated')+'">'
    + '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="tv-ring-track" cx="50" cy="50" r="'+r+'"/><circle class="tv-ring-fill" cx="50" cy="50" r="'+r+'" stroke-dasharray="'+(c * f).toFixed(2)+' '+c.toFixed(2)+'"/></svg>'
    + '<b aria-hidden="true">'+(has ? s : '—')+'</b></div>';
}
function mssScoreHTML(v, o = {}) {
  if (v == null || v === '' || isNaN(v)) return '';
  if (o.tmdb) { const t = mssR1(v); return `<span class="msf-score is-tmdb${mssTierCls(t)}${mssIsGold(t) ? ' is-gold' : ''}${o.cls ? ' ' + o.cls : ''}" aria-label="TMDB score ${t}">★ ${t}</span>`; }
  const s = Number(v).toFixed(2);
  return `<span class="msf-score${o.off ? ' is-off' : mssTierCls(v) + (mssIsGold(v) ? ' is-gold' : '') + mssHiCls(v)}${o.cls ? ' ' + o.cls : ''}"${o.off ? ' title="Doesn’t count"' : ''}>★ ${s}</span>`;
}
// The type tag says the format — Movie or TV Show — for anime and cartoons too (owner, 7 Dec 2026), coloured by it (film brown, TV blue — .type-label)
function mssTypeOf(cat, isMovie) {
  return { label: isMovie ? 'Movie' : 'TV Show', tv: !isMovie };
}
// The badges under a title on the big backdrop cards (profile & Home Top Favorites, the Watched podium) — one look everywhere:
// the type tag (Movie brown / TV blue, .type-label), then year, seasons (shows) and o.genres genres as glass chips (.mss-tag)
function mssPhotoTagsHTML(e, o = {}) {
  const movie = mssIsMovieEntry(e), t = mssTypeOf(e.cat, movie), y = e.year ? String(e.year).slice(0, 4) : '';
  const seasons = !movie && typeof mssMetaOf === 'function' ? String(mssMetaOf(e).long || '').split(' · ')[0] : '';
  const gs = o.genres ? (Array.isArray(e.genres) ? e.genres.slice(0, o.genres) : []) : [];
  const chip = s => `<span class="mss-tag">${escHTML(s)}</span>`;
  return `<span class="mss-tags${o.cls ? ' ' + o.cls : ''}" aria-hidden="true"><span class="type-label${t.tv ? ' type-label-tv' : ''}">${t.label}</span>${y ? chip(y) : ''}${/season/i.test(seasons) ? chip(seasons) : ''}${gs.map(chip).join('')}</span>`;
}
// A title's favourite character / episode / season (then the least favourites, muted) as small gold chips (.lp-fav) — the Library
// cards, the Watched podium and the profile's Top Favorites. cls: the row's class (default 'lp-favs'). '' when there are none.
function mssFavChipsHTML(e, cls) {
  const r = e?.ratings; if (!r || (!r._favorites && !r._lowlights)) return '';
  const f = r._favorites || {}, low = r._lowlights || f._lowlights || {}, mv = e.cat === 'movies';
  const item = (what, v, lo) => {
    if (!v) return '';
    const m = what === 'episode' && /^S(\d+)E(\d+)\b/.exec(v), shown = m ? 'S' + m[1] + ' E' + m[2] : v;
    return `<span class="lp-fav${lo ? ' is-low' : ''}" title="${escHTML((lo ? 'Least favourite ' : 'Favourite ') + what + ': ' + v)}">${icon({ character: 'user', episode: 'episodes', season: 'layers' }[what], 11)}<b translate="no">${escHTML(shown)}</b></span>`;
  };
  const html = item('character', mssCharName(f.character)) + (mv ? '' : item('episode', f.episode) + item('season', f.season))
    + item('character', mssCharName(low.character), true) + (mv ? '' : item('episode', low.episode, true) + item('season', low.season, true));
  return html ? `<div class="${cls || 'lp-favs'}">${html}</div>` : '';
}
// The rewatch badge (.rewatch-badge) — shown from 2 watches: the number inside a gold loop
function mssRewatchBadgeHTML(n) {
  return n > 1 ? `<span class="rewatch-badge${n > 9 ? ' is-wide' : ''}" title="Watched ${n} times"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.98 9.59A9.3 9.3 0 1 1 15.48 3.38"/><path d="M16.35 1.24L14.62 5.51L19.33 6.27z"/></svg><b>${n}</b></span>` : '';
}
// Up Next / Taking a Break — the only two status badges: a green pill (icon only on small cards)
const MSS_STATUS = { up_next: ['Up Next', 'skipForward'], paused: ['Taking a Break', 'pause'] };
function mssStatusPillHTML(status) {
  const st = MSS_STATUS[status];
  return st ? `<span class="msf-card__status" title="${st[0]}">${icon(st[1], 11)}<span class="msf-card__status-t">${st[0]}</span></span>` : '';
}
const mssRewatchCount = e => Number(e?.ratings?._rewatch_count) || 1;
/* A note for every watch (msf-v257, sql/165). entries.notes is the latest note; ratings._note_watch says which
   watch it was written on (missing → the watch you're on, minus one while a rewatch is in progress — the same
   rule as the database's _note_watch). Earlier watches' notes: entry_note_history (mssNoteWatches, db.js). */
const _MSS_WATCH_WORDS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
function mssWatchLabel(n, short) {
  n = Math.max(1, Number(n) || 1);
  if (short) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  return `${_MSS_WATCH_WORDS[n - 1] || mssWatchLabel(n, true)} Watch`;
}
function mssNoteWatchOf(e) {
  const w = parseInt(e?.ratings?._note_watch);
  return w > 0 ? w : Math.max(1, mssRewatchCount(e) - (e?.ratings?._is_rewatching ? 1 : 0));
}
// The watch you'd write a note for now: the one you're on
const mssCurrentWatch = e => mssRewatchCount(e);
/* A rating for every watch (msf-v262, sql/167). The rating categories at the top of entries.ratings stay THE rating:
   the latest rated watch's, so liveScore / final_score (and every library, list, Discover, profile and stats view)
   show it unchanged. ratings._rating_watch says which watch that is (missing → the same rule as _note_watch).
   Every other rated watch keeps its own categories in ratings._watch_ratings = { "1": { story: 8, …, _score: 8.2 } }
   (_score: its score, so the database can mirror it into the Diary; a migrated one from the Diary has only _score).
   Readable wherever the title's score is — friends see every watch's rating too. A watch with no rating is simply
   missing: it never changes another watch's. */
const _mssHas = v => v !== undefined && v !== null && v !== '';
function mssRatingWatchOf(e) {
  const w = parseInt(e?.ratings?._rating_watch);
  // a rewatch in progress (a finished title's left-over flag doesn't count)
  const on = e?.ratings?._is_rewatching && !(e.status === 'completed' || e.status === 'ongoing');
  return w > 0 ? w : Math.max(1, mssRewatchCount(e) - (on ? 1 : 0));
}
// a watch's own rating: its category values (+ _score when it has nothing else)
function mssRatingCats(r) {
  const o = {};
  Object.keys(r || {}).forEach(k => { if ((!k.startsWith('_') || k === '_score') && _mssHas(r[k])) o[k] = r[k]; });
  return o;
}
// a watch's score from its categories (the title's own formula), else the score it was saved with
function mssWatchScore(e, cats) {
  if (!cats) return null;
  const s = calcFinal({ ...cats, _media_type: e?.ratings?._media_type, _eleven: e?.ratings?._eleven }, e?.cat);
  return s != null ? s : _mssHas(cats._score) ? Number(cats._score) : null;
}
// every rated watch, oldest first: [{ watch, score, cats, latest }] — [] when it isn't rated
function mssWatchRatings(e) {
  const r = e?.ratings || {}, cur = mssRatingWatchOf(e), out = [];
  const map = r._watch_ratings && typeof r._watch_ratings === 'object' ? r._watch_ratings : {};
  Object.keys(map).forEach(k => {
    const w = parseInt(k); if (!(w > 0) || w === cur) return;
    const s = mssWatchScore(e, map[k]); if (s != null) out.push({ watch: w, score: s, cats: mssRatingCats(map[k]), latest: false });
  });
  const s = liveScore(e);
  if (s != null) out.push({ watch: cur, score: s, cats: mssRatingCats(r), latest: true });
  out.sort((a, b) => a.watch - b.watch);
  out.forEach((x, i) => { x.latest = i === out.length - 1; });
  return out;
}
/* every finished watch for a picker, oldest first (msf-v264): rated ones with their score, the rest { empty } —
   "Not rated". A watch you didn't rate never takes a score: the title's score stays the latest RATED watch's. */
function mssWatchPickItems(e) {
  const list = mssWatchRatings(e), done = e?.status === 'completed' || e?.status === 'ongoing';
  const n = Math.max(mssRewatchCount(e) - (done ? 0 : 1), 0, ...list.map(x => x.watch));
  const by = Object.fromEntries(list.map(x => [x.watch, x]));
  return Array.from({ length: n }, (_, i) => i + 1).map(w => by[w] ? { watch: w, score: by[w].score, latest: by[w].latest } : { watch: w, empty: true });
}
// the latest watch with a rating (null: none) — its score is the title's score
const mssLatestRatedWatch = e => { const l = mssWatchRatings(e); return l.length ? l[l.length - 1].watch : null; };
// one watch's score (null: that watch has no rating)
const mssScoreAtWatch = (e, w) => mssWatchRatings(e).find(x => x.watch === w)?.score ?? null;
// the entry as of one watch's rating — for a ring, a card or the category bars (w null / the latest → e itself)
function mssAtWatch(e, w) {
  if (!e || w == null || w === mssRatingWatchOf(e)) return e;
  const x = mssWatchRatings(e).find(y => y.watch === w);
  if (!x) return e;
  const meta = {}; Object.keys(e.ratings || {}).forEach(k => { if (k.startsWith('_') && k !== '_seasons') meta[k] = e.ratings[k]; });   // (_seasons: this watch's own score, not the seasons' average)
  return { ...e, ratings: { ...meta, ...x.cats }, final_score: x.score, _atWatch: w };
}
/* every watch's rating as one map { watch: cats } (the Edit page edits this) and back: the latest rated watch's
   categories go on top, the others into _watch_ratings, each with its _score */
function mssWatchRatingMap(e) {
  const m = {}; mssWatchRatings(e).forEach(x => { m[x.watch] = Object.keys(x.cats).length ? { ...x.cats } : { _score: x.score }; });
  return m;
}
function mssApplyWatchRatings(ratings, map, cat) {
  const r = { ...(ratings || {}) }, probe = { ratings: r, cat };
  Object.keys(r).forEach(k => { if (!k.startsWith('_')) delete r[k]; });
  delete r._watch_ratings; delete r._rating_watch;
  if (r._imported && 'score' in r._imported) { r._imported = { ...r._imported }; delete r._imported.score; }   // it's in the map when it counts
  const ws = Object.keys(map || {}).map(Number).filter(w => w > 0 && mssWatchScore(probe, map[w]) != null).sort((a, b) => a - b);
  if (!ws.length) return r;
  const top = ws.pop(), cats = mssRatingCats(map[top]);
  delete cats._score;
  Object.assign(r, cats);
  r._rating_watch = top;
  // the latest one has only a score (from the Diary / an import): it stays the title's score
  if (!Object.keys(cats).length) r._imported = { ...(r._imported || {}), score: Number(map[top]._score) };
  if (ws.length) r._watch_ratings = Object.fromEntries(ws.map(w => {
    const c = mssRatingCats(map[w]), s = mssWatchScore(probe, c);
    return [String(w), { ...c, _score: Math.round(s * 100) / 100 }];
  }));
  return r;
}
/* The watch selector (msf-v262): one premium segmented control for every "which watch" choice — ratings on the
   title panel / page, title.html, profiles and the Edit page. items: [{ watch, score?, latest?, empty? }] oldest first.
   o: { sel, group, big, label, add } — group names it for the 'mss:watchpick' event ({ group, watch }) it fires.
   ← → / Home / End move along it; the latest carries a dot; a score shows in its tier colour. */
function mssWatchPickHTML(items, o = {}) {
  if (!items?.length) return '';
  const short = items.length > 3 || (items.length > 2 && items.some(x => x.empty || x.score != null)), sel = o.sel ?? items[items.length - 1].watch;
  return `<div class="nw-switch mss-wpick${o.big ? ' is-big' : ''}" role="tablist" aria-label="${escHTML(o.label || 'Ratings by watch')}" data-wgroup="${escHTML(o.group || '')}">
    ${items.map(x => {
      const on = x.watch === sel, name = mssWatchLabel(x.watch);
      return `<button type="button" role="tab" class="nw-tab${x.empty ? ' is-empty' : ''}" data-watch="${x.watch}" aria-selected="${on}" tabindex="${on ? 0 : -1}"
        aria-label="${escHTML(name)}${x.score != null ? ', ' + Number(x.score).toFixed(2) : x.empty ? ', ' + escHTML(o.add || 'not rated') : ''}${x.latest ? ', latest' : ''}"
        title="${escHTML(name)}${x.latest ? ' · latest' : ''}${x.empty ? ' · not rated yet' : ''}">${x.latest ? '<i class="nw-dot" aria-hidden="true"></i>' : ''}<span class="nw-l">${escHTML(short ? mssWatchLabel(x.watch, true) : name)}</span><span class="nw-s">${escHTML(mssWatchLabel(x.watch, true))}</span>${
        x.score != null ? `<b class="nw-sc ${mssTierCls(x.score).trim()}">${Number(x.score).toFixed(2)}</b>` : x.empty ? `<b class="nw-sc is-none">${o.add || 'Not rated'}</b>` : ''}</button>`;
    }).join('')}
  </div>`;
}
document.addEventListener('click', ev => {
  const b = ev.target.closest?.('.mss-wpick .nw-tab'); if (!b) return;
  ev.stopPropagation();
  const box = b.closest('.mss-wpick');
  box.querySelectorAll('.nw-tab').forEach(x => { const on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; });
  box.dispatchEvent(new CustomEvent('mss:watchpick', { bubbles: true, detail: { group: box.dataset.wgroup, watch: Number(b.dataset.watch) } }));
}, true);
document.addEventListener('keydown', ev => {
  const b = ev.target.closest?.('.mss-wpick .nw-tab'), k = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[ev.key];
  if (!b || !k) return;
  ev.preventDefault();
  const tabs = [...b.closest('.mss-wpick').querySelectorAll('.nw-tab')], i = Math.max(0, Math.min(tabs.length - 1, tabs.indexOf(b) + k));
  tabs[i].focus(); tabs[i].click();
});
/* Rewatches count in the time and episode totals (owner, 8 Dec 2026). A title on its nth watch (_rewatch_count = n)
   was finished n−1 times before; a Watched / To Be Continued one has been finished n times. Title counts and averages
   still count each title once. Shows: the episodes watched now + every earlier full watch (its episode count).
   Films: the runtime × each finished watch (a film you're rewatching right now counts its earlier ones). */
function mssEpsWatched(e) {
  const done = e.status === 'completed' || e.status === 'ongoing', planned = e.status === 'queue' || e.status === 'up_next';
  if (mssSeasonsWatched(e).length || (mssBySeason(e) && Array.isArray(e.ratings?._seasons_watched))) {   // an anthology: only the seasons you watched (and the one you're on)
    const seen = mssSeasonsEps(e);
    return (planned ? 0 : mssAnthologyEpsNow(e)) + (mssRewatchCount(e) - 1) * seen;
  }
  const now = done ? (Number(e.total_eps) || Number(e.watched) || 0) : planned ? 0 : (Number(e.watched) || 0);
  const full = Number(e.total_eps) || (done ? now : 0);
  return now + (mssRewatchCount(e) - 1) * full;
}
/* ── Anthology shows (owner, 11 Dec 2026) ──
   Every season is its own story (True Detective, Black Mirror, Fargo): finishing any season can count the show as
   Watched. TMDB's "anthology" keyword (MSS_ANTHOLOGY_KEYWORD) marks them — saved as ratings._anthology: true the first
   time it's seen (mssCheckAnthology, nav.js) — or MSS_ANTHOLOGY_IDS for one TMDB doesn't tag. Ordinary shows never
   get any of this. ratings._seasons_watched: the seasons finished ([1] → "Watched · Season 1"); only their episodes
   count (here, and sql/173 for medals and the Diary). */
const MSS_ANTHOLOGY_KEYWORD = 9706;
const MSS_ANTHOLOGY_IDS = new Set([113988,      // Monster (Netflix): an anthology TMDB doesn't tag
  // …and the ones it tags where every season is a new story: known straight away, without asking TMDB
  // True Detective, Fargo, American Horror Story, The White Lotus, The Sinner, American Crime Story, BEEF, The Terror, Castle Rock…
  46648, 60622, 1413, 111803, 39852, 64513, 154385, 75191, 71116, 72597, 120462, 64387, 98201, 65784, 78950, 67752, 91425, 70128, 61555, 69851,
  93749, 86799, 60791, 102316, 87984, 69190, 13796, 137635, 197103, 73199, 212055, 69222, 14424, 38583, 40774, 121612, 212385, 258231, 293531,
  246066, 36729, 210240, 298477, 105248]);
/* Tagged "anthology" too, but a new story every EPISODE (Black Mirror, Love, Death & Robots, Inside No. 9, The Twilight Zone),
   or one long story (Sherlock): one entry, rated as a whole. Any other tagged show is rated season by season (mssAnthologyKind).
   Checked against every tagged show with 2+ seasons, Dec 2026. Someone can switch their own copy: ratings._anth_kind. */
const MSS_WHOLE_ANTHOLOGY_IDS = new Set([
  250, 810, 854, 895, 948, 1026, 1350, 1386, 1627, 1737, 1918, 2143, 2199, 2391, 2751, 2913, 3073, 3470, 3604, 3741, 4038, 4259,
  4318, 4405, 4520, 4603, 4779, 4981, 4994, 5273, 5835, 6075, 6323, 6357, 6521, 8271, 8591, 9454, 9855, 9961, 10029, 10217, 10282,
  10370, 10377, 10642, 10643, 10809, 10962, 11035, 11267, 11290, 11303, 11442, 11447, 11448, 11477, 11576, 11617, 11706, 12089,
  12272, 12277, 12369, 12447, 12964, 13126, 13178, 13455, 13654, 13813, 14328, 14628, 14668, 14722, 14944, 14976, 15487, 15826,
  17340, 18021, 18162, 18337, 18473, 18538, 18567, 18696, 18899, 18914, 19125, 19449, 19463, 19885, 20532, 20619, 20869, 21031,
  21309, 21504, 21545, 21552, 21561, 21728, 21868, 22097, 22468, 22523, 22615, 22892, 22893, 23633, 23695, 23931, 24225, 24608,
  24684, 25020, 25643, 26310, 26452, 26592, 27033, 27068, 27119, 27616, 27750, 28157, 29854, 29917, 30504, 31613, 32419, 32940,
  32970, 33841, 35401, 37478, 38258, 39388, 39426, 39479, 42009, 43712, 44495, 44587, 44697, 44844, 45658, 45719, 45832, 48070,
  48262, 56875, 57749, 58321, 58974, 59969, 61006, 61385, 61395, 61746, 61898, 67780, 68845, 70260, 71488, 72432, 72581, 72874,
  77757, 78036, 80250, 80336, 81901, 83135, 83639, 86831, 87846, 89007, 90235, 90815, 90961, 91363, 91602, 91605, 94251, 95673,
  98007, 98430, 98815, 99306, 99308, 99312, 103926, 103981, 107867, 109433, 111843, 112226, 112973, 113036, 114478, 115009, 119916,
  120197, 123737, 132891, 135373, 138476, 153342, 154290, 158141, 203940, 205764, 206816, 211134, 227554, 229279, 235565, 236312,
  241006, 242334, 251608, 258925, 283665, 290655, 292879, 293182, 293831, 295205, 295897, 299052, 301520, 304303, 305605, 312719,
  316416, 316809, 317520, 324362, 325335, 326911, 327536, 327565, 331522, 331526, 334924, 340036]);
function mssIsAnthology(e) {
  if (!e || e._season || mssIsMovieEntry(e)) return false;   // (one season of a show — mssSeasonCard — is never one itself)
  return e.ratings?._anthology === true || (!!e.tmdb_id && e.tmdb_type === 'tv' && MSS_ANTHOLOGY_IDS.has(Number(e.tmdb_id)));
}
// The seasons you finished, in order: [1, 3]
function mssSeasonsWatched(e) {
  const s = e?.ratings?._seasons_watched;
  return Array.isArray(s) ? [...new Set(s.map(Number).filter(n => Number.isInteger(n) && n > 0))].sort((a, b) => a - b) : [];
}
const _mssSizes = e => Array.isArray(e?.ratings?._season_breakdown) ? e.ratings._season_breakdown.map(n => Number(n) || 0) : [];
// The episodes in the seasons you finished
function mssSeasonsEps(e, list = mssSeasonsWatched(e)) {
  const bd = _mssSizes(e);
  return list.reduce((a, s) => a + (bd[s - 1] || 0), 0);
}
// …and the season you're on now, when it isn't one of them (Watching / Taking a Break / Dropped)
function mssAnthologyEpsNow(e) {
  const list = mssSeasonsWatched(e), on = Number(e.season) || 0;
  const now = ['watching', 'paused', 'dropped'].includes(e.status) && on && !list.includes(on) ? Number(e.episode) || 0 : 0;
  return mssSeasonsEps(e, list) + now;
}
// Did you finish every season TMDB has? Then it's just "Watched".
function mssAllSeasonsWatched(e) {
  const bd = _mssSizes(e), list = mssSeasonsWatched(e);
  const aired = bd.map((n, i) => n > 0 ? i + 1 : 0).filter(Boolean);
  return !!aired.length && aired.every(s => list.includes(s));
}
// "Season 1" · "Seasons 1 & 3" · "Seasons 1, 2 & 4"
function mssSeasonsLabel(list) {
  if (!list.length) return '';
  if (list.length === 1) return `Season ${list[0]}`;
  return `Seasons ${list.slice(0, -1).join(', ')} & ${list[list.length - 1]}`;
}
// A finished anthology that isn't every season: what it says after "Watched" ('' otherwise)
function mssAnthologyDoneLabel(e) {
  if (!e || (e.status !== 'completed' && e.status !== 'ongoing')) return '';
  const list = mssSeasonsWatched(e);
  return list.length && !mssAllSeasonsWatched(e) ? mssSeasonsLabel(list) : '';
}
/* ══ Season by season (owner, 12 Dec 2026; sql/175) ══
   A show with a new story every season (True Detective, Fargo, Monster): every season is its own entry — its own card, status,
   rating form, score, note, dates and poster. The show stays ONE row (so stats, medals, community scores and alerts count one
   show); its seasons are on it as ratings._seasons = { "1": { status, episode, score, r: {categories}, note, has_note, start,
   end, poster, added, at } }, a copy the database keeps of season_entries. Nobody writes it from here: mssSaveSeason (db.js).
     mssAnthologyKind(e)     'season' · 'episode' (one entry, rated as a whole) · '' (not an anthology)
     mssBySeason(e)          true → its seasons are separate entries (it has 2+ seasons, or one is saved already)
     mssSeasonNums(e)        its season numbers                       mssSeasonState(e, n)  { status, episode } or null (not in the library)
     mssSeasonCard(e, n)     that season as an entry of its own, for cards: id "<show id>~s1", title "True Detective S1",
                             _show = the real entry, _season = 1
     mssSeasonCards(list)    a list of entries with every season anthology replaced by its seasons' cards (one card once all are rated: mssOneCard)
     mssSeasonScores(e)      [{ season, score }], rated seasons only  mssSeasonsAvg(ratings)  their average (null: none rated) */
function mssAnthologyKind(e) {
  if (!mssIsAnthology(e)) return '';
  const own = e.ratings?._anth_kind;
  return own === 'season' || own === 'episode' ? own : MSS_WHOLE_ANTHOLOGY_IDS.has(Number(e.tmdb_id)) ? 'episode' : 'season';
}
const _mssSeasonRow = (e, n) => e?.ratings?._seasons?.[n] || null;
function mssSeasonNums(e) {
  const out = new Set(_mssSizes(e).map((n, i) => n > 0 ? i + 1 : 0).filter(Boolean));
  if (!out.size) for (let i = 1; i <= Math.min(Number(e?.total_seasons) || 0, 200); i++) out.add(i);
  Object.keys(e?.ratings?._seasons || {}).forEach(k => { if (Number(k) > 0) out.add(Number(k)); });
  return [...out].sort((a, b) => a - b);
}
const mssBySeason = e => mssAnthologyKind(e) === 'season' && (mssSeasonNums(e).length > 1 || !!Object.keys(e.ratings?._seasons || {}).length);
// The seasons you've finished. A show marked Watched before seasons could be picked counts all of them; part-way through
// one, the ones before it (the database works it out the same way: _seasons_seen, sql/175)
function mssSeasonsSeen(e) {
  if (Array.isArray(e?.ratings?._seasons_watched)) return mssSeasonsWatched(e);
  const st = e?.status, on = Number(e?.season) || 0, nums = mssSeasonNums(e), sizes = _mssSizes(e);
  if (st === 'completed') return nums;
  if (st === 'ongoing') return nums.filter(n => !on || n < on || (n === on && (Number(e.episode) || 0) >= Math.max(sizes[n - 1] || 0, 1)));
  return ['watching', 'paused', 'dropped'].includes(st) ? nums.filter(n => n < on) : [];
}
function mssSeasonState(e, n) {
  const row = _mssSeasonRow(e, n), size = _mssSizes(e)[n - 1] || 0, done = e.status === 'completed' || e.status === 'ongoing';
  const at = !done && (Number(e.season) || 1) === n;
  if (at && e.ratings?._is_rewatching) return { status: e.status, episode: Number(e.episode) || 0 };   // watching it again
  if (mssSeasonsSeen(e).includes(n)) return { status: 'completed', episode: size || Number(row?.episode) || 0 };
  if (at) return { status: e.status, episode: Number(e.episode) || 0 };
  if (e.status === 'ongoing' && Number(e.season) === n) return { status: 'watching', episode: Number(e.episode) || 0 };
  return row ? { status: row.status === 'completed' ? 'queue' : row.status, episode: Number(row.episode) || 0 } : null;
}
// The average of the seasons you rated (a dropped one doesn't count, as with any title)
function mssSeasonsAvg(ratings) {
  const s = ratings?._seasons;
  if (!s || typeof s !== 'object' || ratings._anth_kind === 'episode') return null;
  const v = Object.values(s).filter(x => x && x.score != null && x.status !== 'dropped').map(x => Number(x.score));
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 100) / 100 : null;
}
function mssSeasonScores(e) {
  if (!e || mssAnthologyKind(e) !== 'season') return [];
  return Object.entries(e.ratings?._seasons || {}).filter(([, x]) => x?.score != null).map(([k, x]) => ({ season: Number(k), score: Number(x.score) })).sort((a, b) => a.season - b.season);
}
// Each category averaged over the rated seasons — the show's own bars on its title page
function mssSeasonsCats(e) {
  const sum = {}, n = {};
  mssSeasonScores(e).forEach(({ season }) => Object.entries(mssRatingCats(_mssSeasonRow(e, season).r)).forEach(([k, v]) => {
    if (!k.startsWith('_') && !isNaN(Number(v))) { sum[k] = (sum[k] || 0) + Number(v); n[k] = (n[k] || 0) + 1; } }));
  return Object.fromEntries(Object.keys(sum).map(k => [k, Math.round(sum[k] / n[k] * 10) / 10]));
}
// Season posters: the one saved with your season, else TMDB's (asked once per show, kept on the device 30 days)
const _MSS_SPOSTER_KEY = 'mss_season_posters_v1';
let _mssSPosters = null;
const _mssSPosterMap = () => _mssSPosters || (_mssSPosters = (() => { try { return JSON.parse(localStorage.getItem(_MSS_SPOSTER_KEY) || '{}') || {}; } catch { return {}; } })());
function mssSeasonPoster(e, n) {
  const p = _mssSPosterMap()[e?.tmdb_id]?.p?.[n];
  return _mssSeasonRow(e, n)?.poster || (p ? 'https://image.tmdb.org/t/p/w500' + p : '');
}
function mssKeepSeasonPosters(id, data) {
  const m = _mssSPosterMap(), p = {}, y = {}, v = {}, l = [], now = new Date().toISOString().slice(0, 10);   // (the year each season came out, TMDB's score for it, and which are out)
  (data?.seasons || []).forEach(s => { if (s.season_number > 0) { if (s.poster_path) p[s.season_number] = s.poster_path; if (s.air_date) y[s.season_number] = s.air_date.slice(0, 4);
    if (s.vote_average) v[s.season_number] = s.vote_average; if (s.air_date && s.air_date <= now && s.episode_count > 0) l.push(s.season_number); } });
  m[id] = { t: Date.now(), p, y, v, l };
  const keys = Object.keys(m); if (keys.length > 80) keys.sort((a, b) => m[a].t - m[b].t).slice(0, keys.length - 80).forEach(k => delete m[k]);
  try { localStorage.setItem(_MSS_SPOSTER_KEY, JSON.stringify(m)); } catch {}
}
// Asks TMDB for the posters these shows don't have yet; resolves true when there's something new to draw
const _mssSPAsked = new Map();                     // once per page each, whatever TMDB answers: id → the request (everyone asking waits for it)
const mssLoadSeasonPosters = async list => mssAskSeasons((list || []).filter(mssBySeason).map(e => e.tmdb_id));
async function mssAskSeasons(list) {
  if (typeof tmdbFetch !== 'function') return false;
  const ids = [...new Set((list || []).map(Number).filter(Boolean))].filter(id => { const c = _mssSPosterMap()[id]; return !c?.l || Date.now() - c.t > 7 * 864e5; });
  let got = false;
  for (let i = 0; i < ids.length; i += 4) await Promise.all(ids.slice(i, i + 4).map(async id => {
    if (!_mssSPAsked.has(id)) _mssSPAsked.set(id, (async () => { try { const r = await tmdbFetch(`${TMDB_BASE}/tv/${id}?language=en-US`); if (r.ok) { mssKeepSeasonPosters(id, await r.json()); return true; } } catch {} return false; })());
    if (await _mssSPAsked.get(id)) got = true;
  }));
  return got;
}
/* ── Season anthologies on Discover (a TMDB title, not an entry of yours) ──
   Discover shows one card and one page for the whole show, its score everyone's together (owner, 12 Dec 2026): seasons are
   rated in the Library. Only a season somebody put in a list ("tmdb:tv:46648~s1") is a TMDB season on its own.
     mssSeasonItem(it)         an item with ._season → its season's title, poster, year and TMDB score ("True Detective S4") */
function mssSeasonItem(it) {
  const n = it?._season, c = n && _mssSPosterMap()[it.id ?? it.tmdb_id]; if (!n) return it;
  return { ...it, title: `${it.title} S${n}`, poster_url: c?.p?.[n] ? 'https://image.tmdb.org/t/p/w500' + c.p[n] : it.poster_url, year: c?.y?.[n] || it.year, score: c?.v?.[n] || it.score };
}
// A season's favourite and least favourite character and episode (Edit page → Review; owner, 13 Dec 2026): its own once you've
// picked them there (kept in its ratings), else what you picked for the whole show that's about this season — an episode of it,
// and the character when the show's favourite season (or episode) is this one. own = false: only what comes from the show.
function mssSeasonPicks(e, n, own = true) {
  const R = e?.ratings || {}, r = (own && _mssSeasonRow(e, n)?.r) || {}, F = R._favorites || {}, L = R._lowlights || F._lowlights || {};
  const of = v => Number((/^\s*S(?:eason\s*)?(\d+)/i.exec(v || '') || [])[1]) || 0;
  const from = p => ({ character: (of(p.season) || of(p.episode)) === Number(n) ? mssCharName(p.character) : '', episode: of(p.episode) === Number(n) ? p.episode : '' });
  return { _favorites: r._favorites || from(F), _lowlights: r._lowlights || from(L) };
}
const mssSeasonTitle = (e, n) => `${e?.title || ''} S${n}`;
/* The day a title was watched, 'YYYY-MM-DD' ('' = none): completed_date, your own calendar day, the same one the Diary has (sql/200).
   Never cut it out of completed_at: that's a moment in UTC, so a film at 1 am in Dubai would read as the day before.
   mssDoneKey: for sorting by it — the day, then the moment on that day */
function mssDoneDay(e) {
  if (e?.completed_date) return String(e.completed_date).slice(0, 10);
  const d = e?.completed_at ? new Date(e.completed_at) : null;
  return d && !isNaN(d) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';
}
const mssDoneKey = e => { const d = mssDoneDay(e); return d && d + ' ' + (e.completed_at ? new Date(e.completed_at).toISOString() : ''); };
function mssSeasonCard(e, n) {
  const st = mssSeasonState(e, n) || { status: 'queue', episode: 0 }, row = _mssSeasonRow(e, n) || {}, size = _mssSizes(e)[n - 1] || 0, R = e.ratings || {};
  const at = !['completed', 'ongoing'].includes(e.status) && (Number(e.season) || 1) === n, keep = {};
  ['_media_type', '_ep_runtime', '_rewatch_count', '_is_rewatching', '_director', '_cast_names', '_last_episode_date', '_notes_spoiler'].forEach(k => { if (k in R) keep[k] = R[k]; });
  // its own backdrop and framing (Edit page), else the show's
  if (!row.r?._backdrop) ['_backdrop', '_backdrop_pos'].forEach(k => { if (R[k]) keep[k] = R[k]; });
  if (R._logo) keep._logo = R._logo;                            // …and its logo
  if (st.status !== 'completed' && !at) { delete keep._rewatch_count; delete keep._is_rewatching; }
  return { ...e, id: `${e.id}~s${n}`, _show: e, _season: n, title: mssSeasonTitle(e, n), status: st.status, season: n, episode: st.episode, watched: st.episode,
    total_seasons: null, total_eps: size || null, year: _mssSPosterMap()[e.tmdb_id]?.y?.[n] || e.year, poster_url: mssSeasonPoster(e, n) || e.poster_url,
    ratings: { ...keep, ...(row.r || {}), ...mssSeasonPicks(e, n), _season_breakdown: Array.from({ length: n }, (_, i) => i === n - 1 ? size : 0) },
    final_score: row.score ?? null, notes: row.note || null, created_at: row.added || e.created_at,
    updated_at: at ? e.updated_at : row.at || e.updated_at,
    // a date of its own; a show finished before its seasons were split: the show's, on the season it ended on
    completed_date: st.status !== 'completed' ? null : row.end || (Number(e.season) === n || !e.season ? e.completed_date : null),
    completed_at: st.status !== 'completed' ? null : row.end ? row.end + 'T12:00:00Z' : e.completed_at };
}
// Every season watched and rated (seasons that aren't out yet don't count): the show is one card again, with their average,
// unless its owner asked for a card per season on the Edit page (ratings._season_cards; owner, 12 Dec 2026)
function mssAllSeasonsRated(e, rated = n => _mssSeasonRow(e, n)?.score != null && (mssSeasonState(e, n)?.status === 'completed' || !!e.ratings?._is_rewatching)) {
  if (!e || !mssBySeason(e)) return false;
  const out = _mssSPosterMap()[e.tmdb_id]?.l, all = mssSeasonNums(e), nums = out?.length ? all.filter(n => out.includes(n)) : all;
  return nums.length > 1 && nums.every(n => rated(n));
}
const mssOneCard = e => !e?.ratings?._season_cards && mssAllSeasonsRated(e);
// split: every season whatever its owner chose (activity: each season is news of its own)
const mssSeasonCards = (list, split) => (list || []).flatMap(e => {
  if (!mssBySeason(e) || (!split && mssOneCard(e))) return [e];
  const nums = mssSeasonNums(e).filter(n => mssSeasonState(e, n));
  return nums.length ? nums.map(n => mssSeasonCard(e, n)) : [e];
});
// A card's id back to its entry: the show's own, or "<show id>~s1" → that season
const mssShowId = id => String(id ?? '').replace(/~s\d+$/, '');   // "<title id>~s1" → its title's id (any other id as it is)
const mssSeasonOfId = id => Number(/~s(\d+)$/.exec(String(id))?.[1]) || 0;
function mssSeasonById(list, id) {
  const [, show, n] = /^(.+)~s(\d+)$/.exec(String(id)) || [], e = (list || []).find(x => x.id === (show || id));
  return e && n ? mssSeasonCard(e, Number(n)) : e;
}
// The show's old score, while none of its seasons is rated yet (null otherwise)
const mssWholeScore = e => e && mssBySeason(e) && !mssSeasonScores(e).length ? liveScore(e) : null;
/* Every season of a show with its score, or "Not rated", and the average of them (title page, Edit page).
   o: { own, cur (the season to mark), name ("Your" / "Their"), onChange }. Yours: a row opens that season's Edit page (data-sz, below). */
const _mssSeasonLists = {};                         // the shows whose list is on the page (yours): id → { e, onChange }
document.addEventListener('click', ev => {
  const b = ev.target.closest?.('[data-sz], [data-sz-move]'), L = b && _mssSeasonLists[b.dataset.szId]; if (!L) return;
  if (b.dataset.szMove) { b.disabled = true; mssMoveScore(L.e, Number(b.dataset.szMove), L.onChange).then(ok => { if (!ok) b.disabled = false; }); }
  else mssSeasonForm(L.e, Number(b.dataset.sz), { focus: 'ratings', onChange: L.onChange });
});
function mssSeasonListHTML(e, o = {}) {
  if (o.own) _mssSeasonLists[e.id] = { e, onChange: o.onChange };
  const your = o.name || 'Your', avg = mssSeasonsAvg(e.ratings), n = mssSeasonScores(e).filter(x => _mssSeasonRow(e, x.season).status !== 'dropped').length, whole = mssWholeScore(e), one = o.own && mssMoveSeason(e);
  const date = d => { try { return new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString(MSSI18n.locale, { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ''; } };
  const rows = mssSeasonNums(e).map(s => {
    const st = mssSeasonState(e, s), row = _mssSeasonRow(e, s), size = _mssSizes(e)[s - 1] || 0, pic = safeURL(mssSeasonPoster(e, s) || e.poster_url), sc = row?.score;
    const word = !st ? (o.own ? 'Not in your library' : 'Not watched') : { completed: 'Watched', watching: 'Watching', paused: 'On a break', queue: 'Watchlist', up_next: 'Up next', dropped: 'Dropped' }[st.status] || '';
    const sub = [word, st?.status === 'completed' && row?.end ? date(row.end) : st && ['watching', 'paused'].includes(st.status) && size ? `${st.episode} of ${size} episodes` : size ? `${size} ${size === 1 ? 'episode' : 'episodes'}` : ''].filter(Boolean).join(' · ');
    const inner = `<span class="sl-p">${pic ? `<img src="${pic.replace(/\/(w\d+|original)\//, '/w185/')}" alt="" loading="lazy">` : ''}</span><span class="sl-t"><b>Season ${s}</b><small>${escHTML(sub)}</small></span>
      ${sc != null ? `<b class="sl-s${mssTierCls(sc)}">${Number(sc).toFixed(2)}</b>` : '<span class="sl-s is-none">Not rated</span>'}`;
    const cls = `sl-row${st ? '' : ' is-out'}${s === o.cur ? ' is-cur' : ''}`;
    return `<li>${o.own ? `<button type="button" class="${cls}" data-sz="${s}" data-sz-id="${escHTML(e.id)}"${s === o.cur ? ' aria-current="true"' : ''}>${inner}<span class="sl-go" aria-hidden="true">${icon(sc != null ? 'edit' : 'ratingStar', 14)}</span><span class="sr-only">${sc != null ? 'Edit' : 'Rate'}</span></button>` : `<div class="${cls}">${inner}</div>`}</li>`;
  }).join('');
  const head = avg != null ? `<div class="sl-avg"><span>${n > 1 ? `Average of ${your.toLowerCase()} ${n} rated seasons` : 'From the one season rated so far'}</span><b class="${mssTierCls(avg).trim()}">${avg.toFixed(2)}</b></div>`
    : whole != null ? `<div class="sl-avg"><span>${escHTML(your)} score for the whole show${o.own ? '. It stays until you rate a season' : ''}</span><b class="${mssTierCls(whole).trim()}">${whole.toFixed(2)}</b></div>` : '';
  return `<div class="sl">${head}${one ? `<button type="button" class="lc-btn sl-move" data-sz-move="${one}" data-sz-id="${escHTML(e.id)}">${icon('ratingStar', 15)}<span>Use ${mssR1(whole)} for Season ${one}</span></button>` : ''}<ul>${rows}</ul></div>`;
}
function mssMovieMinsWatched(e) {
  const done = e.status === 'completed' || e.status === 'ongoing';
  return ((Number(e.runtime_h) || 0) * 60 + (Number(e.runtime_m) || 0)) * Math.max(0, mssRewatchCount(e) - (done ? 0 : 1));
}
// Runtime for films; "4 Seasons · 86 Eps" (short "S4 · E86") for shows
function mssMetaOf(e, all) {                        // all: the whole show, whichever seasons of an anthology you watched (Discover)
  if (mssIsMovieEntry(e)) {
    const h = Number(e.runtime_h) || 0, m = Number(e.runtime_m) || 0;
    const t = h || m ? (h ? `${h}h ${m}m` : `${m}m`) : '';
    return { long: t, short: t };
  }
  if (e._season) { const k = Number(e.total_eps) || 0, t = k ? `${k} ${k === 1 ? 'Ep' : 'Eps'}` : ''; return { long: t, short: t }; }   // one season of an anthology
  const bd = Array.isArray(e.ratings?._season_breakdown) ? e.ratings._season_breakdown.filter(n => parseInt(n) > 0).map(Number) : [];
  const s = bd.length || Number(e.total_seasons) || 0, n = bd.length ? bd.reduce((a, b) => a + b, 0) : Number(e.total_eps) || 0;
  const anth = all ? '' : mssAnthologyDoneLabel(e);
  if (anth) {   // a finished anthology: the seasons you watched — "Season 1 of 4 · 8 Eps" (short "S1 of 4")
    const list = mssSeasonsWatched(e), k = mssSeasonsEps(e, list);
    const L = [`${anth}${s ? ` of ${s}` : ''}`, k ? `${k} ${k === 1 ? 'Ep' : 'Eps'}` : ''].filter(Boolean).join(' · ');
    return { long: L, short: `${list.length === 1 ? `S${list[0]}` : `${list.length} seasons`}${s ? ` of ${s}` : ''}` };
  }
  const L = [s ? `${s} ${s === 1 ? 'Season' : 'Seasons'}` : '', n ? `${n} ${n === 1 ? 'Ep' : 'Eps'}` : ''].filter(Boolean).join(' · ');
  const S = [s ? `S${s}` : '', n ? `E${n}` : ''].filter(Boolean).join(' · ');   // short: "S9 · E91"
  return { long: L, short: S };
}
// The same details as plain text for list rows ("2h 44m", "4 Seasons · 86 Eps", short "S4 · E86" on phones)
function mssRowMetaHTML(e) {
  const m = mssMetaOf(e);
  return m.long ? `<span class="msf-row-meta"><span class="is-long">${escHTML(m.long)}</span><span class="is-short">${escHTML(m.short)}</span></span>` : '';
}
// One of your titles → card options (status, score, meta or progress, type, rewatch)
// the small "Comments" strip under a list row → that title's Comments tab
function mssCommentsStripHTML(onclick) {
  return `<button type="button" class="cc-strip" onclick="${onclick}">${icon('comment', 11)}<span>Comments</span></button>`;
}
/* The List · Grid · Focus switch above a list of titles (a list, the Ratings curve's page, Discover lists, Browse Results);
   fn: a global function's name, called with 'list' | 'grid' | 'focus'; noFocus: List and Grid only (Search).
   The Library has its own look for it (library-view.js). */
/* The fan-project notice: the footer (nav.js) and wherever a film or series theme is picked (js/events.js, events/) */
const MSF_FAN_NOTICE = 'MyScreenFolio is an independent fan project. It isn’t affiliated with, endorsed or sponsored by any studio, network or rights holder. Titles, characters and logos belong to their owners.';
function mssGridSwitchHTML(view, fn, noFocus) {
  return [['list', 'List view', 'list'], ['grid', 'Grid view', 'grid'], ...(noFocus ? [] : [['focus', 'Focus view', 'focusview']])].map(([v, l, ic]) =>
    `<button type="button" class="vt-btn${view === v ? ' active' : ''}" onclick="${fn}('${v}')" title="${l}" aria-label="${l}" aria-pressed="${view === v}">${icon(ic, 13)}</button>`).join('');
}
function mssEntryCard(e, o = {}) {
  const movie = mssIsMovieEntry(e), st = e.status;
  const c = { title: e.title, year: e.year, posterHTML: posterHTML(e, 'big', MSF_CARD_SIZES), art: e.poster_url, bd: MSSBackdrop.key(e), bdStyle: MSSBackdrop.style(e, false, 'list'), type: mssTypeOf(e.cat, movie),
    rewatch: mssRewatchCount(e), dropped: st === 'dropped', skin: mssSkin(e.tmdb_type || (movie ? 'movie' : 'tv'), e.tmdb_id) };
  if (e._season) { c.title = e._show.title; c.titleEnd = `S${e._season}`; }      // its own piece, so a long title never cuts it off
  if (st === 'up_next' || st === 'paused') c.status = st;
  if ((st === 'watching' || st === 'paused') && !movie && (e.total_eps || e.season != null || e.watched)) {
    const pct = e.total_eps ? Math.round(((e.watched ?? 0) / e.total_eps) * 100) : null;
    c.progress = { badge: e.season != null ? `S${e.season} · E${e.episode ?? 0}` : (e.watched ? `Ep ${e.watched}` : ''),
      count: e.total_eps ? `${e.watched ?? 0} / ${e.total_eps} eps` : '', pct, muted: st === 'paused' };
  } else c.meta = mssMetaOf(e);
  if (st === 'completed' || st === 'ongoing' || st === 'dropped') { const s = liveScore(e); if (s != null) { c.score = s; c.off = st === 'dropped'; } }
  if (st === 'dropped' && !movie && e.total_eps) c.meta = { long: `Dropped · ${e.watched ?? 0} / ${e.total_eps} eps`, short: `${e.watched ?? 0}/${e.total_eps}` };
  return Object.assign(c, o);
}

/* ══════════════════════════════════════════
   MY SCREEN FAVORITE — MSSFav (owner, 31 Dec 2026; sql/203)
   "I loved it, whatever the score": a brass frame around the card. Only you turn it on or off, on a title of yours you've
   started or finished; it never changes the score, status, dates or order. Back on the Watchlist it's hidden, not forgotten.
   It lives in the Library and nowhere else (owner, 1 Jan 2027): your library and its tabs on a profile, and a panel or ⋯ opened
   from there. library-view.js hands `fav` to its cards; no other page does, and here() keeps the button and ⋯ row to it.
   entries.favorite_at (one season of an anthology: favorite_seasons). Until sql/203 has run, no row has them and nothing shows.
     MSSFav.can(e)            → may this title (or season card) be one: yours, started, and the database has it
     MSSFav.here(e)           → can(e), and the Library is what's on screen
     MSSFav.on(e) / at(e)     → is it one now / since when
     MSSFav.set(e, on)        → at once on screen, then saved, with Undo; put back (and said) if it couldn't be saved
     MSSFav.card(e)           → { key, on } for MSSCard (frame, and the star on hover) — null when it can't be one
     MSSFav.attr(card) / badge()  → a card's attribute / a list row's small "Favorite" (shown by .is-fav)
     MSSFav.btnHTML(e, cls)   → the button, just the star (panels) · rowHTML(e) → it with "Loved it, whatever the score." (Watched popup) — '' outside the Library
     MSSFav.menuItem(e)       → the ⋯ Actions row
     MSSFav.sync(map)         → what the database says now (msf-store.js)
   Every card and button of that title on the page follows by itself; 'mss:favorite' { key, on } tells the page.
══════════════════════════════════════════ */
const MSSFav = (() => {
  const NAME = 'My Screen Favorite', now = new Map(), seen = new Map(), saved = new Map(), touched = new Map(), jobs = new Map();   // now: key → when (null = off), newer than the page's copies
  const showOf = e => e._show || e, keyOf = e => showOf(e).id + (e._season ? '~s' + e._season : '');
  const stored = e => (e._season ? showOf(e).favorite_seasons?.[e._season] : showOf(e).favorite_at) || null;
  const started = e => !['queue', 'up_next'].includes(e.status);
  const has = e => !!e && showOf(e).id && 'favorite_at' in showOf(e);
  let uid = null;                                            // who's signed in: nav.js says so before the page draws anything
  const me = id => { uid = id; };
  const mine = e => !!uid && showOf(e).user_id === uid;
  const can = e => has(e) && mine(e) && started(e);           // yours to turn on or off
  const here = e => can(e) && !!document.getElementById('libPanel')?.offsetWidth;      // library-view.js's list, showing
  const at = e => { const k = keyOf(e); return now.has(k) ? now.get(k) : stored(e); };
  const on = e => has(e) && started(e) && !!at(e);           // anyone's: theirs on their profile, as they left it
  const note = e => { const k = keyOf(e); seen.set(k, e); return k; };
  const card = e => can(e) ? { key: note(e), on: !!at(e) } : on(e) ? { on: true } : null;   // someone else's: just the frame (no key, so no star and nothing to press)
  const attr = c => c?.key ? ` data-fav="${escHTML(c.key)}"` : '';
  const inner = '<span class="fav-ic" aria-hidden="true">' + icon('favorite', 22) + icon('favoriteOn', 22) + '</span>';
  const btnHTML = (e, cls = '') => here(e) ? `<button type="button" class="tv-btn is-icon fav-btn${cls ? ' ' + cls : ''}" data-fav-btn="${escHTML(note(e))}" aria-pressed="${on(e)}" aria-label="Favorite" title="Favorite">${inner}</button>` : '';
  const rowHTML = e => here(e) ? `<div class="fav-row">${btnHTML(e)}<span>Loved it, whatever the score.</span></div>` : '';
  const menuItem = e => ({ label: on(e) ? 'Remove from Favorites' : 'Add to Favorites', icon: on(e) ? 'favoriteOn' : 'favorite', onSelect: () => set(e, !on(e)) });

  /* The frame draws itself: a line from the middle of the top edge down both sides, meeting at the bottom, at an even pace all the
     way (owner, 31 Dec 2026). Turned off, the same backwards; changed halfway, it turns round from where it is. */
  function draw(el, is) {
    const old = el.querySelector(':scope > .fav-draw'), from = old ? parseFloat(getComputedStyle(old.firstChild).strokeDashoffset) : is ? 1 : 0;
    old?.remove(); el.classList.remove('is-fav-new', 'is-fav-out');
    if (!el.offsetWidth || !el.matches('.msf-card, .msf-row, .lp-card, .lib-pod-in, .mfv-art') || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const cs = getComputedStyle(el), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'fav-draw'); svg.setAttribute('aria-hidden', 'true');
    el.classList.add(is ? 'is-fav-new' : 'is-fav-out'); el.appendChild(svg);
    const w = svg.clientWidth, h = svg.clientHeight, r = Math.max(0, (parseFloat(cs.borderTopLeftRadius) || 0) - 1);
    const half = (x, d) => `<path pathLength="1" d="M${w / 2} 1H${x - d * r}A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${x} ${1 + r}V${h - 1 - r}A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${x - d * r} ${h - 1}H${w / 2}"/>`;
    svg.innerHTML = half(w - 1, 1) + half(1, -1);
    const to = is ? 0 : 1, time = { duration: Math.max(250, 1150 * Math.abs(to - from)), easing: 'cubic-bezier(.45, .05, .3, 1)', fill: 'both' };
    const runs = [...svg.children].map(p => p.animate([{ strokeDashoffset: from }, { strokeDashoffset: to }], time));
    runs[0].onfinish = () => { svg.remove(); el.classList.remove('is-fav-new', 'is-fav-out'); };
  }
  // every card and button of this title on the page
  function paint(key, is, fresh) {
    const q = CSS.escape(key);
    document.querySelectorAll(`button[data-fav-btn="${q}"]`).forEach(b => b.setAttribute('aria-pressed', is));
    document.querySelectorAll(`[data-fav="${q}"]`).forEach(el => {
      const was = el.classList.contains('is-fav');
      el.classList.toggle('is-fav', is);
      if (is ? fresh : was) draw(el, is);
      // the card says it all once, in its label
      [el, ...el.querySelectorAll('.msf-card__main, .msf-row__main, .lp-poster, .lp-title > button')].forEach(x => {
        const l = x.getAttribute('aria-label'); if (l == null) return;
        const plain = l.replace(', ' + NAME, '');
        x.setAttribute('aria-label', is ? plain + ', ' + NAME : plain);
      });
    });
    document.dispatchEvent(new CustomEvent('mss:favorite', { detail: { key, on: is } }));
  }
  // one save at a time per title; quick taps only send the last choice
  function save(e, key) {
    let j = jobs.get(key);
    if (!j) {
      j = { saved: saved.has(key) ? saved.get(key) : stored(e) };
      j.run = (async () => {
        for (;;) {
          const want = now.get(key);
          if (!!want === !!j.saved) break;
          const { data, error } = await sb.rpc('set_favorite', { p_entry: showOf(e).id, p_on: !!want, p_season: e._season || null, p_at: want || null });
          if (error) throw error;
          j.saved = data || null;
          if (!!now.get(key) === !!data) now.set(key, j.saved);
        }
      })().catch(err => { now.set(key, j.saved); paint(key, !!j.saved); throw err; })
        .finally(() => { saved.set(key, j.saved); touched.set(key, Date.now()); jobs.delete(key); });
      jobs.set(key, j);
    }
    return j.run;
  }
  function put(e, is, when) { const key = note(e); now.set(key, is ? when || new Date().toISOString() : null); paint(key, is, is); return save(e, key); }
  async function set(e, is) {
    if (!can(e) || on(e) === is) return;
    const was = at(e), t = e.title || 'This title', run = put(e, is, null);
    showUndoToast(is ? `Added “${t}” to your Favorites.` : `Removed “${t}” from your Favorites.`, () => put(e, !!was, was));
    try { await run; }
    catch (err) {
      console.error('My Screen Favorite:', err);
      showToast(navigator.onLine ? 'Couldn’t save that Favorite, so it’s back as it was.' : 'You’re offline, so that Favorite wasn’t saved.', 'err', { retry: () => set(e, is) });
    }
  }
  // the database's answer: { "<title id>": { at, s } }. A choice being saved here, or saved while this answer was on its way, stays
  function sync(map) {
    for (const key of [...now.keys()]) {
      if (jobs.has(key) || Date.now() - (touched.get(key) || 0) < 5000) continue;
      const [id, s] = key.split('~s'), f = map[id], v = (s ? f?.s?.[s] : f?.at) || null;
      saved.set(key, v);
      if (!!now.get(key) !== !!v) { now.set(key, v); paint(key, !!v); } else now.set(key, v);
    }
  }

  /* The star on a card's poster, made of glass (clear, or gold for a Favorite) with a thin light edge: only while the mouse is over the card (at rest a Favorite has just its
     frame). Pressing it turns it on or off. It's for the mouse only (never in the tab order, and unread by screen readers: a button
     can't sit inside a card that is one itself; the card's label says it's a Favorite) — the keyboard and phones have the button in
     the title's panel and in ⋯. */
  const star = c => c?.key ? `<span class="fav-star" data-fav-btn="${escHTML(c.key)}" title="${NAME}" aria-hidden="true"><span class="fav-glass"><i></i>${icon('favorite', 24)}</span></span>` : '';
  // before the card's own click (it would open the title)
  document.addEventListener('click', ev => {
    const b = ev.target.closest?.('[data-fav-btn]'); if (!b) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const e = seen.get(b.dataset.favBtn);
    if (e) set(e, !on(e));
  }, true);
  return { NAME, me, here, on, at, set, card, attr, star, draw, btnHTML, rowHTML, menuItem, sync, has };
})();

/* Your library, for cards on mixed pages (Discover, Home rails, Title, Person, Search):
   Up Next / Taking a Break / rewatch badges only — no watching progress (S·E badge, eps, % bar: that's
   the Library's and Home's Continue watching, owner 17 Nov 2026); the rating is always TMDB's here —
   your MSF score shows only in your library and lists.
   A page that already has your entries hands them over (MSSMine.set); otherwise they're loaded
   once, and the cards already drawn are redrawn with your status. */
const MSSMine = (() => {
  let map = null, loading = null;
  const reg = [];                                  // what each drawn card was made from (data-tki)
  const k = (t, id) => `${t === 'movie' ? 'movie' : 'tv'}:${id}`;
  function set(entries) {
    map = new Map();
    (entries || []).forEach(e => { if (e.tmdb_id) map.set(k(e.tmdb_type || (mssIsMovieEntry(e) ? 'movie' : 'tv'), e.tmdb_id), e); });
    document.querySelectorAll('.msf-card[data-tki], .msf-row[data-tki]').forEach(el => {
      const r = reg[el.dataset.tki];
      if (!r || !map.has(el.dataset.tk)) return;
      const t = document.createElement('template');
      t.innerHTML = MSSCard.tmdb(r.it, r.o).trim();
      const next = t.content.firstElementChild;
      // keep what the page added after drawing it (e.g. Discover lists' "dl-in-view" fade-in) — without it the row stays invisible
      el.classList.forEach(c => { if (!/^(msf-|is-|has-)/.test(c)) next.classList.add(c); });
      el.replaceWith(next);
    });
  }
  function load() {
    if (map || loading || typeof getEntries !== 'function') return loading;
    return loading = (async () => {
      for (let i = 0; i < 40 && !window._navUser; i++) await new Promise(r => setTimeout(r, 250));   // signed in? (nav.js)
      if (window._navUser && !map) set(await getEntries(window._navUser.id));
    })().catch(() => {});
  }
  return { set, load, get: (t, id) => (map ? map.get(k(t, id)) : null) || null, key: k, reg };
})();

const MSSCard = (() => {
  const KEYS = `onkeydown="if(event.target===this&&(event.key==='Enter'||event.key===' ')){event.preventDefault();this.click()}"`;
  const RANK = r => r === 1 ? 'cg-rank-1' : r === 2 ? 'cg-rank-2' : r === 3 ? 'cg-rank-3' : 'cg-rank-other';
  const STATUS = MSS_STATUS;
  function img(url, title) {
    const u = safeURL(url), letter = escHTML((title || '?')[0].toUpperCase());
    if (!u) return `<span class="msf-card__letter" aria-hidden="true">${letter}</span>`;
    const m = /^(https:\/\/image\.tmdb\.org\/t\/p\/)(?:w\d+|original)(\/.+)$/.exec(u);
    const set = m ? ` srcset="${m[1]}w185${m[2]} 185w, ${m[1]}w342${m[2]} 342w, ${m[1]}w500${m[2]} 500w" sizes="${MSF_CARD_SIZES}"` : '';
    return `<img src="${m ? `${m[1]}w342${m[2]}` : u}"${set} alt="" loading="lazy" decoding="async" data-letter="${letter}" onerror="mssImgError(this)">`;
  }
  const typeObj = t => !t ? null : typeof t === 'object' ? t : t === 'movie' ? { label: 'Movie', tv: false } : t === 'tv' ? { label: 'TV Show', tv: true } : { label: t, tv: !/movie/i.test(t) };
  function typeTag(t) {
    t = typeObj(t);
    return t ? `<span class="type-label${t.tv ? ' type-label-tv' : ''} msf-card__type" aria-hidden="true">${escHTML(t.label)}</span>` : '';
  }
  const metaTxt = m => !m ? null : typeof m === 'string' ? { long: m, short: m } : m;
  function label(o, t) {
    const p = [o.titleEnd ? `${o.title} ${o.titleEnd}` : o.title, o.year ? String(o.year).slice(0, 4) : '', t && t.label];
    if (o.status) p.push(STATUS[o.status][0]);
    if (o.progress) p.push([o.progress.badge, o.progress.count, o.progress.pct != null ? `${o.progress.pct}% watched` : ''].filter(Boolean).join(', '));
    if (o.score != null) p.push(`your score ${Number(o.score).toFixed(2)}${o.off ? ', doesn’t count' : ''}`);
    else if (o.tmdb != null) p.push(`TMDB score ${mssR1(o.tmdb)}`);
    if (o.labelExtra) p.push(o.labelExtra);
    if (o.rewatch > 1) p.push(`watched ${o.rewatch} times`);
    if (o.fav?.on) p.push(MSSFav.NAME);
    if (o.rank) p.push(`rank ${o.rank}`);
    return p.filter(Boolean).join(', ');
  }
  // a title a live event dresses up: found from o.age's [type, id] when the caller didn't say
  const skinOf = o => { if (o.skin === undefined && o.age) o.skin = mssSkin(o.age[0], o.age[1]); };
  function poster(o) {
    skinOf(o);
    const t = typeObj(o.type), m = metaTxt(o.meta), pr = o.progress;
    const st = o.status && STATUS[o.status];
    const tr = o.rewatch > 1 ? mssRewatchBadgeHTML(o.rewatch) : '', br = mssStatusPillHTML(o.status);   // Up Next / Taking a Break: bottom-right of the poster
    const score = o.score != null ? mssScoreHTML(o.score, { off: o.off }) : o.tmdb != null ? mssScoreHTML(o.tmdb, { tmdb: true }) : '';
    const line2 = pr ? `<div class="msf-card__prog"><div class="msf-card__prog-row">${pr.badge ? `<span class="w-ep-badge">${escHTML(pr.badge)}</span>` : ''}<span class="msf-card__count">${escHTML(pr.count || '')}</span></div>
          ${pr.pct != null ? `<div class="msf-card__bar${pr.muted ? ' is-muted' : ''}"><i style="width:${Math.min(100, Math.max(0, pr.pct))}%"></i></div><div class="msf-card__pl">${pr.pct}% watched</div>` : ''}</div>`
      : `<div class="msf-card__line2">${m && (m.long || m.short) ? `<span class="msf-card__meta"><span class="is-long">${escHTML(m.long || m.short)}</span><span class="is-short">${escHTML(m.short || m.long)}</span></span>` : '<span class="msf-card__meta"></span>'}${score}</div>`;
    const body = `<div class="msf-card__poster">${o.posterHTML != null ? o.posterHTML : img(o.poster, o.title)}
        ${o.rankHTML || (o.rank ? `<span class="cg-rank-badge ${RANK(o.rank)}" aria-hidden="true">${o.rank}</span>` : '')}
        ${tr ? `<div class="msf-card__tr" aria-hidden="true">${tr}</div>` : ''}${br ? `<div class="msf-card__br" aria-hidden="true">${br}</div>` : ''}${typeTag(t)}${o.over || ''}${o.decor ? '' : MSSFav.star(o.fav)}</div>
      <div class="msf-card__info">
        <div class="msf-card__line1"><span class="msf-card__title" translate="no">${escHTML(o.title || '')}</span>${o.titleEnd ? `<span class="msf-card__end">${escHTML(o.titleEnd)}</span>` : ''}${o.year ? `<span class="msf-card__year">${escHTML(String(o.year).slice(0, 4))}</span>` : ''}</div>
        ${o.sub ? `<div class="msf-card__sub">${o.sub}</div>` : ''}${line2}${o.below || ''}
      </div>`;
    const controls = o.controls ? `<div class="msf-card__controls" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()">${o.controls}</div>` : '';
    const cls = 'msf-card' + (o.fav?.on ? ' is-fav' : '') + (o.dropped ? ' is-dropped' : '') + (o.cls ? ' ' + o.cls : '');
    const aria = ` aria-label="${escHTML(o.label || label(o, t))}"`;
    const tk = MSSFav.attr(o.fav) + (o.tk ? ` data-tk="${escHTML(o.tk)}" data-tki="${o.tki}"` : '') + (o.skin ? ` data-skin="${escHTML(o.skin)}"` : '');   // o.skin: an event's title skin (mssSkin)
    // o.age: [type, id] → locked for 13–17 accounts when mature; [type, id, true] → left out (MSSAge)
    const age = o.age ? MSSAge.attr(o.age[0], o.age[1], o.age[2]) : '';
    if (o.decor) return `<div class="${cls} is-decor" aria-hidden="true">${body}</div>`;   // inside something that already says it all (a dialog, a link)
    if (o.href) return `<a class="${cls}" href="${escHTML(o.href)}"${aria}${tk}${age}>${body}</a>`;
    const click = o.attrs || (o.onclick ? `onclick="${o.onclick}"` : '');
    // with buttons (category pages): the poster + info is the button, the buttons sit beside it — never one inside the other
    if (controls) return `<div class="${cls} has-controls"${tk}${age}><div class="msf-card__main" ${click} role="button" tabindex="0" ${KEYS}${aria}>${body}</div>${controls}</div>`;
    return `<div class="${cls}" ${click} role="button" tabindex="0" ${KEYS}${aria}${tk}${age}>${body}</div>`;
  }
  /* The same title as a list row (list views): poster on the left; title · year, rewatch + status;
     type tag + details; progress (or notes / extras via `below`). The category pages' buttons sit
     at the edge of the cream side, next to the rating; the right side carries the title's TMDB backdrop.
     Same options as poster(). */
  function row(o) {
    skinOf(o);
    const t = typeObj(o.type), m = metaTxt(o.meta), pr = o.progress;
    const score = o.score != null ? mssScoreHTML(o.score, { off: o.off }) : o.tmdb != null ? mssScoreHTML(o.tmdb, { tmdb: true }) : '';
    const artU = safeURL(o.art || o.poster), art = artU ? artU.replace(/\/(w\d+|original)\//, '/w342/') : '';
    const main = `<div class="msf-row__poster">${o.posterHTML != null ? o.posterHTML : img(o.poster, o.title)}
        ${o.rankHTML || (o.rank ? `<span class="cg-rank-badge ${RANK(o.rank)}" aria-hidden="true">${o.rank}</span>` : '')}${o.over || ''}${MSSFav.star(o.fav)}</div>
      <div class="msf-row__body">
        <div class="msf-row__line1"><span class="msf-row__title" translate="no">${escHTML([o.title, o.titleEnd].filter(Boolean).join(' '))}</span>${o.year ? `<span class="msf-row__year">${escHTML(String(o.year).slice(0, 4))}</span>` : ''}
          ${o.rewatch > 1 || o.status ? `<span class="msf-row__badges" aria-hidden="true">${o.rewatch > 1 ? mssRewatchBadgeHTML(o.rewatch) : ''}${mssStatusPillHTML(o.status)}</span>` : ''}</div>
        <div class="msf-row__tags" aria-hidden="true">${t ? `<span class="type-label${t.tv ? ' type-label-tv' : ''}">${escHTML(t.label)}</span>` : ''}${pr && pr.badge ? `<span class="w-ep-badge">${escHTML(pr.badge)}</span>` : ''}${
          !pr && m && (m.long || m.short) ? `<span class="msf-row-meta"><span class="is-long">${escHTML(m.long || m.short)}</span><span class="is-short">${escHTML(m.short || m.long)}</span></span>` : ''}${o.sub ? `<span class="msf-row__sub">${o.sub}</span>` : ''}</div>
        ${pr && pr.pct != null ? `<div class="msf-row__prog"><div class="msf-card__bar${pr.muted ? ' is-muted' : ''}"><i style="width:${Math.min(100, Math.max(0, pr.pct))}%"></i></div>
          <div class="msf-row__pl">${escHTML(pr.count ? pr.count + ' · ' : '')}${pr.pct}% watched</div></div>` : ''}${o.below || ''}
      </div>`;
    // the right side: the title's TMDB backdrop (loaded when the row comes into view — MSSBackdrop); the poster if it has none
    const artEl = `${o.bd || art ? `<span class="msf-row__art${o.bd ? ' is-bd' : ''}"${o.bd ? ` data-bd="${escHTML(o.bd)}"` : ''}${art ? ` data-poster="${escHTML(art)}"` : ''}${!o.bd && art ? ` style="background-image:url('${art}')"` : o.bd && o.bdStyle ? ` style="${escHTML(o.bdStyle)}"` : ''} aria-hidden="true"></span>` : ''}`;
    const sc = `<div class="msf-row__score">${score}</div>`;   // on the cream side, next to the backdrop — never over it
    const cls = 'msf-row' + (o.fav?.on ? ' is-fav' : '') + (o.bd || art ? ' has-art' : '') + (o.dropped ? ' is-dropped' : '') + (o.cls ? ' ' + o.cls : '');
    const aria = ` aria-label="${escHTML(o.label || label(o, t))}"`, tk = MSSFav.attr(o.fav) + (o.tk ? ` data-tk="${escHTML(o.tk)}" data-tki="${o.tki}"` : '') + (o.skin ? ` data-skin="${escHTML(o.skin)}"` : '');
    const age = o.age ? MSSAge.attr(o.age[0], o.age[1], o.age[2]) : '';
    const click = o.attrs || (o.onclick ? `onclick="${o.onclick}"` : '');
    if (o.href) return `<a class="${cls}" href="${escHTML(o.href)}"${aria}${tk}${age}><div class="msf-row__main">${main}</div>${sc}${artEl}</a>`;
    // with buttons: the poster + text is the button; the buttons sit beside it at the edge of the cream area — never one inside the other
    if (o.controls) return `<div class="${cls} has-controls"${tk}${age}><div class="msf-row__main" ${click} role="button" tabindex="0" ${KEYS}${aria}>${main}</div>${sc}
      <div class="msf-row__controls" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()">${o.controls}</div>${artEl}</div>`;
    return `<div class="${cls}" ${click} role="button" tabindex="0" ${KEYS}${aria}${tk}${age}><div class="msf-row__main">${main}</div>${sc}${artEl}</div>`;
  }
  // A TMDB item ({ id, media_type, title, year, poster_url, score }) — with your status when it's yours
  function tmdb(it, o = {}) {
    const type = it.media_type === 'movie' ? 'movie' : 'tv', was = it, sn = it._season;
    let e = it.id != null && it.media_type ? MSSMine.get(type, it.id) : null;
    if (sn) { it = { ...mssSeasonItem(it), title: it.title }; e = e && mssSeasonState(e, sn) ? mssSeasonCard(e, sn) : null; }   // one season of an anthology
    let c;
    if (e) {
      c = mssEntryCard(e, { title: it.title || e.title, year: it.year || e.year });
      if (safeURL(it.poster_url)) { delete c.posterHTML; c.poster = it.poster_url; }
      // outside your library the rating is always TMDB's, and no watching progress — the card looks like
      // any other Discover card (details + TMDB score); only the small status / rewatch badges show it's yours
      delete c.score; delete c.off;
      if (c.progress || (!sn && mssIsAnthology(e))) { delete c.progress; c.meta = it.meta || mssMetaOf(e, true); }
      if (it.meta) c.meta = it.meta;
      if (it.score != null) c.tmdb = it.score;
    } else c = { title: it.title, year: it.year, poster: it.poster_url, type: mssTypeOf(it.cat, type === 'movie'), tmdb: it.score != null ? it.score : undefined, meta: it.meta,
      bd: it.id != null && it.media_type ? `${type}:${Number(it.id)}` : '' };
    if (sn) c.titleEnd = `S${sn}`;
    if (it.id != null && it.media_type) {
      c.skin = mssSkin(type, it.id);
      const key = MSSMine.key(type, it.id);
      c.tk = key; c.tki = MSSMine.reg.push({ it: was, o }) - 1;
      MSSMine.load();
    }
    return (o.asRow ? row : poster)(Object.assign(c, o));   // asRow: a list row instead of a card
  }
  // Loading placeholders in the card's own shape
  const skel = n => Array.from({ length: n }, () => '<div class="msf-card is-skel" aria-hidden="true"><div class="msf-card__poster"></div><div class="msf-card__info"><div class="msf-card__skl"></div><div class="msf-card__skl"></div></div></div>').join('');
  return { poster, row, tmdb, img, typeTag, skel };
})();

/* A title's backdrop — THE one place every page gets it from (headers, panels, list rows, the Library
   menu, Diary, episode pages…). Each person can pick their own for a title on its Edit page; it's kept
   with their entry (ratings._backdrop, a TMDB image path), so everyone who sees that entry sees it.
     · an entry (has .ratings): its owner's choice, else TMDB's
     · a TMDB title ({ tmdb_id, tmdb_type | media_type } or a panel's { type, id }): your own choice for
       it (if it's in your library), else TMDB's
   Keys (list rows' data-bd, path()): 'p:/x.jpg' a chosen picture · 'd:tv:1396' TMDB's own ·
   'tv:1396' yours, else TMDB's. TMDB's are fetched once and kept for the visit (sessionStorage);
   list rows load theirs when they come near the screen (no backdrop → the poster, softly blurred). */
const MSSBackdrop = (() => {
  const KEY = 'msf_bd_v1', MINE = 'msf_bd_mine_v1', mem = {}, ask = {};
  try { Object.assign(mem, JSON.parse(sessionStorage.getItem(KEY) || '{}')); } catch {}
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
  const okPath = p => typeof p === 'string' && /^\/[\w.-]{1,120}$/.test(p);
  /* Your own picture as a title's backdrop (Edit page › Change backdrop › Upload your own, 7 Dec 2026): on Cloudinary, like your
     own posters (msf/posters/<your id>/<name>.jpg), kept in ratings._backdrop as '/msf-cl.<cloud>.<your id>.<name>.jpg'. src() asks
     Cloudinary for the size a place needs (c_limit,w_780 / 1280 / 1920, q_auto, f_auto), so one upload serves every place.
     Also read: '/msf-bd.<your id>.<time>.jpg' (+ a -s small copy) — the first hour of uploads (msf-v251), in Supabase storage —
     and '/msf-bd.<time>.jpg', the site owner's Dune: Part Three picture (5 Dec 2026), from his folder. */
  const OWNER = '7baef46e-1495-4290-a416-4b2093bdb71a';
  /* Which TMDB size a place needs: sharp on its screen, no heavier than that (owner, 5 Dec 2026). Pictures are 16:9 and cover their
     box, so a tall box needs a wide one. w780 ≈ 60 KB · w1280 ≈ 200 KB · w1920 ≈ 400 KB (the original can be megabytes: never).
     el: the box it fills; none → a page's header (a phone's is taller than it's wide: 560, a profile's 900). Phones get w1280 at most (a header shows a slice of it), except o.full (a profile's
     own header). Phones' 3× screens count as 2.5×: past that nobody sees it. Data saver on: one size down. */
  function size(el, o = {}) {
    const phone = innerWidth < 768, w = el ? el.clientWidth : phone ? (o.full ? 900 : 560) : Math.min(innerWidth, 1500), h = el?.clientHeight || 0;
    if (el && !w) return 'w1280';                                       // not on screen yet
    const need = Math.max(w, h * 16 / 9) * Math.min(2.5, devicePixelRatio || 1) * (navigator.connection?.saveData ? .5 : 1);
    return need <= 900 ? 'w780' : need <= 1500 || (phone && !o.full) ? 'w1280' : 'w1920';
  }
  // a path → the picture's address at a TMDB size
  const src = (p, s = size()) => { if (CL.test(p || '')) return clURL(p, String(s).slice(1)); const m = /^\/msf-bd\.(?:([0-9a-f-]{36})\.)?(\d{10,16})\.jpg$/.exec(p || ''); return m ? `${SUPABASE_URL}/storage/v1/object/public/avatars/${m[1] || OWNER}/bd-${m[2]}${m[1] && s !== 'w1920' ? '-s' : ''}.jpg` : `https://image.tmdb.org/t/p/${s}${p}`; };
  const CL = /^\/msf-cl\.([a-z0-9_-]{1,40})\.([0-9a-f-]{36})\.([a-z0-9]{8,40})\.jpg$/i;
  // a Cloudinary upload's address → what ratings._backdrop keeps ('' when it isn't one of ours)
  const clPath = u => { const m = /^https:\/\/res\.cloudinary\.com\/([a-z0-9_-]{1,40})\/image\/upload\/(?:v\d+\/)?msf\/posters\/([0-9a-f-]{36})\/([a-z0-9]{8,40})\.\w+$/i.exec(u || ''); return m ? `/msf-cl.${m[1]}.${m[2]}.${m[3]}.jpg` : ''; };
  // …and back: its address at a width (none → the plain address, as the admins' queue and My uploads' delete know it)
  const clURL = (p, w) => { const m = CL.exec(p || ''); return m ? `https://res.cloudinary.com/${m[1]}/image/upload/${w ? `c_limit,w_${w},q_auto,f_auto/` : ''}msf/posters/${m[2]}/${m[3]}.jpg` : ''; };
  const isEntry = x => !!x && typeof x === 'object' && 'ratings' in x;
  const chosen = e => okPath(e?.ratings?._backdrop) ? e.ratings._backdrop : null;
  // 'tv:1396' for a title, or '' when it isn't linked to TMDB
  function tkey(x) {
    if (!x) return '';
    if (!x.tmdb_id && x.type) return (x.type === 'movie' || x.type === 'tv') && Number(x.id) ? `${x.type}:${Number(x.id)}` : '';   // a panel's { type, id }
    const type = x.tmdb_type || x.media_type || (x.cat === 'movies' || (isEntry(x) && typeof mssIsMovieEntry === 'function' && mssIsMovieEntry(x)) ? 'movie' : 'tv');
    const id = Number(x.tmdb_id);
    return id && (type === 'movie' || type === 'tv') ? `${type}:${id}` : '';
  }
  function tmdb(k, first) {                                             // first: before the other TMDB requests waiting their turn (a picture on screen now)
    if (k in mem) return Promise.resolve(mem[k]);
    if (!ask[k]) { const [t, id] = k.split(':');
      ask[k] = (typeof tmdbFetch === 'function' && typeof TMDB_BASE !== 'undefined' ? tmdbFetch(`${TMDB_BASE}/${t}/${id}?language=en-US`, first ? { first: true } : {}).then(r => r.ok ? r.json() : null) : Promise.resolve(null))
        .then(d => { mem[k] = d?.backdrop_path || null; save(); return mem[k]; }).catch(() => null); }
    return ask[k];
  }
  // your own choices ('tv:1396' → path), read once per visit: only the entries that have one
  let mine = null;
  function loadMine() {
    if (mine) return mine;
    return (mine = (async () => {
      const uid = window._navUser?.id || (typeof sb !== 'undefined' && sb ? (await sb.auth.getSession()).data.session?.user?.id : null);
      if (!uid) return {};
      try { const c = JSON.parse(sessionStorage.getItem(MINE) || 'null'); if (c?.uid === uid) return c.map; } catch {}
      const data = await mssAllRows(() => sb.from('entries').select('tmdb_id,tmdb_type,cat,ratings->_backdrop').eq('user_id', uid).not('ratings->_backdrop', 'is', null).order('id'));
      const map = {};
      data.forEach(r => { const k = tkey({ tmdb_id: r.tmdb_id, tmdb_type: r.tmdb_type || (r.cat === 'movies' ? 'movie' : 'tv') }); if (k && okPath(r._backdrop)) map[k] = r._backdrop; });
      try { sessionStorage.setItem(MINE, JSON.stringify({ uid, map })); } catch {}
      return map;
    })().catch(() => ({})));
  }
  // after you save a title with (or without) a chosen backdrop
  function remember(e) {
    const k = tkey(e); if (!k) return;
    loadMine().then(map => {
      if (chosen(e)) map[k] = chosen(e); else delete map[k];
      try { const c = JSON.parse(sessionStorage.getItem(MINE) || 'null'); if (c) sessionStorage.setItem(MINE, JSON.stringify({ ...c, map })); } catch {}
    });
  }
  // the key for a list row / card: an entry carries its owner's choice
  function key(x) {
    if (isEntry(x) && chosen(x)) return 'p:' + chosen(x);
    const k = tkey(x);
    return k ? (isEntry(x) ? 'd:' + k : k) : '';
  }
  async function path(k) {
    if (!k) return null;
    if (k.startsWith('p:')) return okPath(k.slice(2)) ? k.slice(2) : null;
    if (k.startsWith('d:')) return tmdb(k.slice(2));
    const own = (await loadMine())[k];
    return own || tmdb(k);
  }
  function paint(el) {
    el.dataset.bdOn = '1';
    path(el.dataset.bd).then(p => {
      if (p) { const u = src(p, size(el)), im = new Image(); im.onload = () => { el.style.backgroundImage = `url('${u}')`; el.classList.add('in'); }; im.src = u; }
      else if (el.dataset.poster) { el.style.backgroundImage = `url('${el.dataset.poster}')`; el.classList.add('in', 'is-poster'); }
    });
  }
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); paint(e.target); } }), { rootMargin: '400px 0px' }) : null;
  new MutationObserver(() => document.querySelectorAll('.msf-row__art[data-bd]:not([data-bd-seen])').forEach(el => { el.dataset.bdSeen = '1'; io ? io.observe(el) : paint(el); }))
    .observe(document.documentElement, { childList: true, subtree: true });
  // → the picture's URL, or null when there's none. s: a TMDB size, or the box it goes in (its size is worked out); none → a page's header
  async function url(x, s) {
    const p = await path(key(x));
    return p ? src(p, typeof s === 'string' ? s : size(s)) : null;
  }
  /* How the owner framed it (Edit page → Adjust): ratings._backdrop_pos = { x: 0–100 (% from the left), y: 0–100 (% from the top), z: 1–2.5 (zoom) }.
     → { x, y, z } or null (the default: centred, 25% from the top, no zoom). style(e, img) → inline CSS for a background box, or for an
     <img> (img = true). Every place that draws an entry's backdrop uses it, so it looks the same everywhere. */
  // t: 'desk' (a header on a computer / tablet) · 'phone' (a header on a phone) · 'big' (the Library's big Watching card, full width)
  //    · 'card' (Library cards: Watching, the list view) · 'top' (the Watched top 3 — follows 'card' until framed on its own)
  //    · 'bigph' / 'cardph' / 'topph' (those three on a phone — owner, 19 Dec 2026; style() picks them, they follow the computer's until framed)
  //    · 'list' (list rows: Home, Ratings…) · 'fav' (its Top Favorites tile on the profile) · 'favph' (that tile on a phone — another shape)
  //    · 'favsp' (Top Favorites as Spotlight, MSSFavLooks; favspph on a phone)
  //    · 'banner' (the profile banner, when it's the #1 favourite and no banner was chosen)
  //    · 'ccwall' / 'cca4' (Create Card's backdrop band: Wallpaper / A4). Unframed places follow a close one (FOLLOW).
  function pos(e, t = 'desk') {
    const raw = e?.ratings?._backdrop_pos;
    if (!raw || typeof raw !== 'object') return null;
    // framed for each place, or (older) one for all. Places with no framing of their own follow a close one:
    // the big card → the card · a Top Favorites tile (profiles) → the card · its phone tile → the tile · the profile banner (your #1 favourite's) → the desktop header
    // · Create Card's Wallpaper → the desktop header · its A4 → the Wallpaper (then the desktop header)
    const FOLLOW = { big: 'card', top: 'card', fav: 'card', favph: 'fav', favsp: 'fav', favspph: 'favsp', banner: 'desk', ccwall: 'desk', cca4: 'ccwall', bigph: 'big', cardph: 'card', topph: 'top' };
    const keyed = ['desk', 'phone', 'big', 'card', 'top', 'list', 'fav', 'favph', 'favsp', 'favspph', 'banner', 'ccwall', 'cca4', 'bigph', 'cardph', 'topph'].some(k => raw[k]);
    let p = keyed ? raw[t] : raw;
    for (let f = t; keyed && !p && FOLLOW[f]; ) { f = FOLLOW[f]; p = raw[f]; }
    if (!p || typeof p !== 'object') return null;
    const x = Number(p.x), y = Number(p.y), z = Number(p.z);
    if (!isFinite(y)) return null;
    return { x: isFinite(x) ? Math.max(0, Math.min(100, x)) : 50, y: Math.max(0, Math.min(100, y)), z: isFinite(z) ? Math.max(1, Math.min(2.5, z)) : 1 };
  }
  const PH = matchMedia('(max-width:700px)');                           // the Library's phone layout
  function style(e, img, t) {
    if (PH.matches && (t === 'big' || t === 'card' || t === 'top')) t += 'ph';
    const p = pos(e, t); if (!p) return '';
    return `${img ? 'object-position' : 'background-position'}:${p.x}% ${p.y}%;${p.z > 1 ? `transform:scale(${p.z});transform-origin:${p.x}% ${p.y}%;` : ''}`;
  }
  /* A list's backdrop (favorite_lists.backdrop_item, sql/124): "<item id>|<TMDB path>|<framing>" — the path and the framing may be
     empty. framing: { desk, phone }, each as ratings._backdrop_pos keeps it → { id, path, pos: an entry-like thing for style() / pos(), or null } */
  function listPick(v) {
    const [id, p, f] = String(v || '').split('|');
    let pos = null; try { const x = f && JSON.parse(f); if (x && typeof x === 'object' && (x.desk || x.phone)) pos = { ratings: { _backdrop_pos: x } }; } catch {}
    return { id: id || null, path: okPath(p) ? p : null, pos };
  }
  // a title's own backdrop, when a page has just read its details for something else
  const learn = (k, p) => { if (!(k in mem)) { mem[k] = okPath(p) ? p : null; save(); } };
  return { listPick, path, url, src, clPath, clURL, size, key, learn, tmdb: (k, first) => tmdb(k, first), chosen, remember, pos, style };
})();

/* A rail of cards: swipe on touch, arrows on desktop (one view per press, faded at either end) */
function mssRail(id, cards, cls = '') {
  return `<div class="grid-nav-wrap msf-rail-wrap">
    <button type="button" class="grid-nav-btn arr-left" onclick="event.stopPropagation();mssRailGo('${id}',-1)" aria-label="Scroll left" aria-disabled="true">${icon('chevleft', 14)}</button>
    <button type="button" class="grid-nav-btn arr-right" onclick="event.stopPropagation();mssRailGo('${id}',1)" aria-label="Scroll right">${icon('chevright', 14)}</button>
    <div class="msf-rail${cls ? ' ' + cls : ''}" id="${id}">${cards}</div></div>`;
}
/* A title's two columns, on a computer (.tv-cols.is-fit: the title page's Overview, your copy's Title Info): no empty space beside
   them (owner, 2 Dec 2026). The sections on the left stay beside the right column only while there's something there; from then on
   they take the full width. Friends, fan favourites and details make the right column tall (Interstellar) or short (a title none of
   your friends has), so it's measured: of every place to stop, the one that leaves the smallest blank area. Measured again when
   something arrives or the window changes. Phones and one-column windows: the page as written. */
function mssFitCols(cols) {
  if (!cols) return;
  if (!cols._fit) {
    let raf = 0;
    const again = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => cols.isConnected && mssFitCols(cols)); };
    cols._fit = { w: new ResizeObserver(again), m: new MutationObserver(again) };
    cols._fit.w.observe(cols);
    cols._fit.m.observe(cols, { childList: true, subtree: true });
  }
  const main = cols.querySelector(':scope > .tv-main'), side = cols.querySelector(':scope > .tv-side');
  if (!main || !side) return;
  const kids = [...main.children];
  // as written: two columns, each its own height
  cols.classList.remove('is-laid', 'is-level'); cols.style.gridTemplateRows = ''; kids.forEach(x => x.classList.remove('is-full'));
  if (innerWidth <= 1100 || cols.closest('.is-phone') || !cols.offsetHeight) return;
  const gap = parseFloat(getComputedStyle(cols).rowGap) || 0, shown = kids.filter(x => x.offsetHeight), S = side.offsetHeight;
  if (!shown.length || !S) return;
  const mw = main.offsetWidth, sw = side.offsetWidth;
  let best = null, h = -gap, stop = false;
  shown.forEach((x, i) => {
    if (stop) return;
    h += x.offsetHeight + gap;
    // a rail of cards ("If you like this") never hangs past the right column with a blank under it: it stays
    // beside only when it fits there, else it and everything after it take the full width (owner, 2 Dec 2026)
    if (i && h > S + 24 && x.querySelector('.msf-rail-wrap')) { stop = true; return; }
    const blank = h < S ? (S - h) * mw : (h - S) * sw;
    if (!best || blank < best.blank) best = { k: i + 1, blank, off: Math.abs(h - S) };
  });
  shown.slice(best.k).forEach(x => x.classList.add('is-full'));
  cols.style.setProperty('--k', best.k);
  cols.style.gridTemplateRows = 'auto '.repeat(best.k - 1) + '1fr';
  cols.classList.add('is-laid');
  cols.classList.toggle('is-level', best.off <= 160);       // nearly level: the shorter column's last box grows to match
}
// Few films in a full-width box: up to 4 as the Library's list cards (mssListCard: the score ring on the right),
// side by side, so they fill it; more → the usual rail. draw(wide) → the films' HTML, one each
function mssWideRail(id, n, draw) {
  if (n > 4) return mssRail(id, draw(false).join(''));
  // your library arrives a moment later: drawn again, with your scores
  MSSMine.load()?.then(() => { const el = document.getElementById(id); if (el?.classList.contains('is-fill')) el.innerHTML = draw(true).join(''); });
  return `<div class="msf-rows is-fill" id="${id}" style="--n:${n === 4 ? 2 : n}">${draw(true).join('')}</div>`;
}
// A TMDB film ({ id, title, year, poster_url, score }) as that card: your own copy when it's in your library — your score, else TMDB's
function mssWideCard(it, onclick) {
  const e = MSSMine.get('movie', it.id);
  return mssListCard(e || { tmdb_id: it.id, tmdb_type: 'movie', title: it.title, year: it.year, poster_url: it.poster_url }, { real: !!e, type: 'Movie', tmdb: it.score, onclick });
}
function mssRailEdges(rail) {
  const w = rail && rail.closest('.msf-rail-wrap');
  if (!w) return;
  const end = rail.scrollWidth - rail.clientWidth - 2, x = Math.abs(rail.scrollLeft);
  w.classList.toggle('is-static', end <= 0);                 // nothing to scroll: no arrows
  w.querySelector('.arr-left')?.setAttribute('aria-disabled', x <= 2);
  w.querySelector('.arr-right')?.setAttribute('aria-disabled', x >= end);
}
function mssRailGo(id, dir) {
  const rail = document.getElementById(id), c = rail && rail.firstElementChild;
  if (!c) return;
  const gap = parseFloat(getComputedStyle(rail).columnGap) || 0, per = c.getBoundingClientRect().width + gap;
  const n = Math.max(1, Math.floor((rail.clientWidth + gap) / per));
  rail.scrollBy({ left: dir * n * per * (document.documentElement.dir === 'rtl' ? -1 : 1), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
document.addEventListener('scroll', ev => { if (ev.target.classList?.contains('msf-rail')) mssRailEdges(ev.target); }, { capture: true, passive: true });
document.addEventListener('pointerover', ev => { const w = ev.target.closest?.('.msf-rail-wrap'); if (w) mssRailEdges(w.querySelector('.msf-rail')); }, { passive: true });
// a rail just drawn (or resized) sets its arrows straight away
const _mssRailRO = typeof ResizeObserver === 'function' ? new ResizeObserver(es => es.forEach(e => mssRailEdges(e.target))) : null;
if (_mssRailRO) new MutationObserver(() => document.querySelectorAll('.msf-rail:not([data-ro])').forEach(r => { r.dataset.ro = '1'; _mssRailRO.observe(r); }))
  .observe(document.documentElement, { childList: true, subtree: true });

/* ══════════════════════════════════════════
   NOT INTERESTED — MSSNotInterested (owner, 19 Nov 2026)
   Titles you never want recommended again (Discover's Picked for your taste, Home's Recommended for you,
   its See all), listed in Settings › Appearance & Preferences › Recommendations with Show again.
   Kept on your account (public.not_interested, sql/136 — only you can read it); until that SQL has run,
   on this device (msf_not_interested_<your id>), moved to your account the first time the table is there.
   Guests: nothing is kept.
     await MSSNotInterested.load()          → loads once per page (later calls reuse it)
     MSSNotInterested.has(type, id)         → true / false (after load)
     MSSNotInterested.add({ type, id, title, poster })   (poster: TMDB path "/abc.jpg" or a full TMDB URL)
     MSSNotInterested.remove(type, id)
     MSSNotInterested.list()                → [{ type, id, title, poster, at }] newest first
   Each change fires 'mss:not-interested' on document.
══════════════════════════════════════════ */
const MSSNotInterested = (() => {
  const T = 'not_interested', k = (type, id) => `${type === 'movie' ? 'movie' : 'tv'}:${Number(id)}`;
  let rows = new Map(), loading = null, remote = null;   // remote: true (the table is there) / false (not yet) / null (unknown)
  const uid = () => window._navUser?.id || null;
  const LKEY = () => 'msf_not_interested_' + uid();
  const missing = err => !!err && (['42P01', 'PGRST205', 'PGRST202'].includes(err.code) || err.status === 404 || /not_interested/.test(err.message || '') && /does not exist|schema cache/.test(err.message || ''));
  const pathOf = p => { const m = String(p || '').match(/\/[A-Za-z0-9_-]{5,64}\.(jpg|jpeg|png)$/); return m ? m[0] : null; };
  const readLocal = () => { try { return JSON.parse(localStorage.getItem(LKEY()) || '[]'); } catch { return []; } };
  const writeLocal = () => { try { localStorage.setItem(LKEY(), JSON.stringify([...rows.values()])); } catch {} };
  const fire = () => document.dispatchEvent(new CustomEvent('mss:not-interested'));
  const put = r => rows.set(k(r.type, r.id), { type: r.type === 'movie' ? 'movie' : 'tv', id: Number(r.id), title: String(r.title || '').slice(0, 300) || 'Untitled', poster: pathOf(r.poster), at: r.at || new Date().toISOString() });
  function load(fresh) {
    if (loading && !fresh) return loading;      // fresh: ask again (a page back from the bfcache, where another page may have changed it)
    return (loading = (async () => {
      rows = new Map();
      if (!uid() || typeof sb === 'undefined' || !sb) return rows;
      const local = readLocal();
      const { data, error } = await sb.from(T).select('tmdb_type, tmdb_id, title, poster_path, created_at').eq('user_id', uid()).order('created_at', { ascending: false });
      if (error) {
        remote = missing(error) ? false : null;
        if (!remote) console.warn('Not interested:', error.message || error);
        local.forEach(put);                                       // the device's list meanwhile
        return rows;
      }
      remote = true;
      (data || []).forEach(r => put({ type: r.tmdb_type, id: r.tmdb_id, title: r.title, poster: r.poster_path, at: r.created_at }));
      // a list kept on this device before the table existed: onto your account, then off the device
      const move = local.filter(r => !rows.has(k(r.type, r.id)));
      if (move.length) {
        const { error: e2 } = await sb.from(T).upsert(move.map(r => ({ user_id: uid(), tmdb_type: r.type, tmdb_id: r.id, title: r.title, poster_path: pathOf(r.poster), created_at: r.at })), { onConflict: 'user_id,tmdb_type,tmdb_id', ignoreDuplicates: true });
        if (!e2) { move.forEach(put); try { localStorage.removeItem(LKEY()); } catch {} }
      } else if (local.length) { try { localStorage.removeItem(LKEY()); } catch {} }
      return rows;
    })());
  }
  const has = (type, id) => rows.has(k(type, id));
  const list = () => [...rows.values()].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  async function add(t) {
    if (!uid() || !t || !Number(t.id)) return false;
    await load();
    put(t); fire();
    const r = rows.get(k(t.type, t.id));
    if (remote === false) { writeLocal(); return true; }
    const { error } = await sb.from(T).upsert({ user_id: uid(), tmdb_type: r.type, tmdb_id: r.id, title: r.title, poster_path: r.poster }, { onConflict: 'user_id,tmdb_type,tmdb_id', ignoreDuplicates: true });
    if (error) {
      if (missing(error)) { remote = false; writeLocal(); return true; }
      rows.delete(k(t.type, t.id)); fire(); throw error;
    }
    return true;
  }
  async function remove(type, id) {
    if (!uid()) return false;
    await load();
    const key = k(type, id), was = rows.get(key);
    if (!was) return false;
    rows.delete(key); fire();
    if (remote === false) { writeLocal(); return true; }
    const { error } = await sb.from(T).delete().eq('user_id', uid()).eq('tmdb_type', was.type).eq('tmdb_id', was.id);
    if (error) {
      if (missing(error)) { remote = false; writeLocal(); return true; }
      rows.set(key, was); fire(); throw error;
    }
    return true;
  }
  return { load, has, add, remove, list };
})();

/* ══════════════════════════════════════════
   TUNE YOUR RECOMMENDATIONS — MSSRecPrefs (owner, 27 Nov 2026)
   Choices that steer MSSRecs (Discover's Picked for your taste, Home's Recommended for you, its See all):
     a title → More like this (a strong starting point, whatever you scored it — even one you're still watching)
             · Less like this (never a starting point, even a favourite or a 9+; what's only like it is left out)
     a category → off as a source ("Recommend from": Movies · TV Shows · Anime · Cartoons) — its titles don't drive
             picks; a great one can still be recommended
   Kept on your account (public.rec_prefs, sql/148 — only you can read it); until that SQL has run, on this device
   (msf_rec_prefs_<your id>), moved to your account the first time the table is there. Guests: nothing is kept.
     await MSSRecPrefs.load()                 once per page (later calls reuse it)
     MSSRecPrefs.of(type, id)                 → 'more' | 'less' | null (after load)
     MSSRecPrefs.set({ type, id, title, poster }, mode)   mode 'more' | 'less' | null (back to normal)
     MSSRecPrefs.on(cat) / setOn(cat, on)     a category as a source (cat: 'movies' | 'tv' | 'anime' | 'cartoons')
     MSSRecPrefs.titles(mode)                 → [{ type, id, title, poster, at }] newest first
     MSSRecPrefs.sig()                        a short fingerprint of every choice (MSSRecs rebuilds when it changes)
   Each change fires 'mss:rec-prefs' on document.
══════════════════════════════════════════ */
const MSSRecPrefs = (() => {
  const T = 'rec_prefs', CATS = ['movies', 'tv', 'anime', 'cartoons'];
  const tk = (type, id) => `${type === 'movie' ? 'movie' : 'tv'}:${Number(id)}`;
  let titles = new Map(), off = new Set(), loading = null, remote = null;
  const uid = () => window._navUser?.id || null;
  const LKEY = () => 'msf_rec_prefs_' + uid();
  const missing = err => !!err && (['42P01', 'PGRST205', 'PGRST202'].includes(err.code) || err.status === 404 || /rec_prefs/.test(err.message || '') && /does not exist|schema cache/.test(err.message || ''));
  const pathOf = p => { const m = String(p || '').match(/\/[A-Za-z0-9_-]{5,64}\.(jpg|jpeg|png)$/); return m ? m[0] : null; };
  const rowsNow = () => [...[...titles.values()].map(t => ({ kind: 'title', key: tk(t.type, t.id), mode: t.mode, title: t.title, poster_path: t.poster, created_at: t.at })),
    ...[...off].map(c => ({ kind: 'source', key: c, mode: 'off', title: null, poster_path: null, created_at: new Date().toISOString() }))];
  const readLocal = () => { try { return JSON.parse(localStorage.getItem(LKEY()) || '[]'); } catch { return []; } };
  const writeLocal = () => { try { localStorage.setItem(LKEY(), JSON.stringify(rowsNow())); } catch {} };
  const fire = () => document.dispatchEvent(new CustomEvent('mss:rec-prefs'));
  function put(r) {
    if (r.kind === 'source') { if (CATS.includes(r.key) && r.mode === 'off') off.add(r.key); return; }
    const [type, id] = String(r.key || '').split(':');
    if (!Number(id) || !['more', 'less'].includes(r.mode)) return;
    titles.set(tk(type, id), { type: type === 'movie' ? 'movie' : 'tv', id: Number(id), mode: r.mode, title: String(r.title || '').slice(0, 300) || 'Untitled', poster: pathOf(r.poster_path), at: r.created_at || new Date().toISOString() });
  }
  function load(fresh) {
    if (loading && !fresh) return loading;
    return (loading = (async () => {
      titles = new Map(); off = new Set();
      if (!uid() || typeof sb === 'undefined' || !sb) return;
      const local = readLocal();
      const { data, error } = await sb.from(T).select('kind, key, mode, title, poster_path, created_at').eq('user_id', uid());
      if (error) {
        remote = missing(error) ? false : null;
        if (!remote) console.warn('Recommendation choices:', error.message || error);
        local.forEach(put);                                       // the device's choices meanwhile
        return;
      }
      remote = true;
      (data || []).forEach(put);
      // choices kept on this device before the table existed: onto your account, then off the device
      const have = new Set((data || []).map(r => r.kind + '|' + r.key)), move = local.filter(r => !have.has(r.kind + '|' + r.key));
      if (move.length) {
        const { error: e2 } = await sb.from(T).upsert(move.map(r => ({ user_id: uid(), kind: r.kind, key: r.key, mode: r.mode, title: r.title || null, poster_path: pathOf(r.poster_path) })), { onConflict: 'user_id,kind,key', ignoreDuplicates: true });
        if (!e2) { move.forEach(put); try { localStorage.removeItem(LKEY()); } catch {} }
      } else if (local.length) { try { localStorage.removeItem(LKEY()); } catch {} }
    })());
  }
  const of = (type, id) => titles.get(tk(type, id))?.mode || null;
  const on = cat => !off.has(cat);
  const list = mode => [...titles.values()].filter(t => t.mode === mode).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const sig = () => [...[...titles.entries()].map(([k, t]) => k + t.mode[0]).sort(), ...[...off].sort()].join(',');
  async function save(row, del) {        // row: { kind, key, mode, title, poster_path }
    if (remote === false) { writeLocal(); return; }
    const q = del ? sb.from(T).delete().eq('user_id', uid()).eq('kind', row.kind).eq('key', row.key)
      : sb.from(T).upsert({ user_id: uid(), ...row }, { onConflict: 'user_id,kind,key' });
    const { error } = await q;
    if (error) { if (missing(error)) { remote = false; writeLocal(); return; } throw error; }
  }
  async function set(t, mode) {
    if (!uid() || !t || !Number(t.id)) return false;
    await load();
    const key = tk(t.type, t.id), was = titles.get(key);
    if (mode) put({ kind: 'title', key, mode, title: t.title, poster_path: t.poster }); else titles.delete(key);
    fire();
    try { await save({ kind: 'title', key, mode: mode || was?.mode, title: titles.get(key)?.title || null, poster_path: titles.get(key)?.poster || null }, !mode); }
    catch (err) { if (was) titles.set(key, was); else titles.delete(key); fire(); throw err; }
    return true;
  }
  async function setOn(cat, yes) {
    if (!uid() || !CATS.includes(cat)) return false;
    await load();
    if (yes) off.delete(cat); else off.add(cat);
    fire();
    try { await save({ kind: 'source', key: cat, mode: 'off', title: null, poster_path: null }, yes); }
    catch (err) { if (yes) off.add(cat); else off.delete(cat); fire(); throw err; }
    return true;
  }
  return { load, of, set, on, setOn, titles: list, sig, CATS };
})();

/* ══════════════════════════════════════════
   WATCHLIST PRIORITY — MSSPriority (member's survey idea, owner-approved names 26 Nov 2026)
   A title on your Watchlist (status 'queue') can have a priority: Must Watch · Want to Watch · Eventually.
   Not every title needs one (owner): no priority = no tag anywhere; it sorts between Want to Watch and
   Eventually, and Sort & Filter / Pick for me can pick "No priority". Every title added before this has none.
   The Add to Library panel starts on Want to Watch (owner).
   Kept on the title (entries.priority, sql/144; NULL = no priority). Until that SQL has run, on this device
   (msf_watch_priority_<your id>: { entryId: level }), moved onto your account the first time the column is
   there. Only ever shown to you (the title panel / page, Sort & Filter, Pick for me).
     MSSPriority.LEVELS                 → [{ key, label, icon, line }] highest first
     MSSPriority.of(e)                  → 'must' | 'want' | 'eventually' | null (none)
     MSSPriority.rank(e)                → 1 Must Watch · 2 Want to Watch · 2.5 none · 3 Eventually
     MSSPriority.level(key)             → its { key, label, icon, line } (null for none)
     await MSSPriority.set(e, key)      → saves it (null clears it; updates e); throws if it couldn't
     MSSPriority.pillHTML(e)            → the tag for the title panel / page ('' when none)
     MSSPriority.pickerHTML(id, value, onPick) → the choice in the add flows and Title Info (read #id.value; '' = none)
     MSSPriority.menuItem(btn, e, onDone) → the ⋯ Actions row; choose(btn, e, onDone) → its chooser (MSSPopover)
   Each change fires 'mss:priority' { id, key } on document.
══════════════════════════════════════════ */
const MSSPriority = (() => {
  const LEVELS = [
    { key: 'must', label: 'Must Watch', icon: 'flame', line: 'Can’t wait — these come first.' },
    { key: 'want', label: 'Want to Watch', icon: 'ticket', line: 'On the list, in good time.' },
    { key: 'eventually', label: 'Eventually', icon: 'hourglass', line: 'Some day, when the mood strikes.' }];
  const NONE = { key: null, label: 'No priority', icon: 'minus', line: 'No tag on it.' };
  const DEFAULT = 'want', ok = k => LEVELS.some(l => l.key === k) ? k : null;
  const uid = () => window._navUser?.id || null;
  const LKEY = () => 'msf_watch_priority_' + uid();
  let remote = null, moving = null;   // remote: true (the column is there) / false (not yet) / null (unknown)
  const missing = err => !!err && (['PGRST204', '42703'].includes(err.code) || /priority/.test(err.message || '') && /column|schema cache/.test(err.message || ''));
  let cache = null, cacheFor = null;   // this device's levels, read once per account (sorting asks often)
  const readLocal = () => {
    if (!cache || cacheFor !== uid()) { cacheFor = uid(); try { cache = uid() ? JSON.parse(localStorage.getItem(LKEY()) || '{}') || {} : {}; } catch { cache = {}; } }
    return cache;
  };
  const writeLocal = m => { cache = { ...m }; cacheFor = uid(); try { Object.keys(m).length ? localStorage.setItem(LKEY(), JSON.stringify(m)) : localStorage.removeItem(LKEY()); } catch {} };
  const fire = (id, key) => document.dispatchEvent(new CustomEvent('mss:priority', { detail: { id, key } }));
  const level = k => LEVELS.find(l => l.key === k) || null;
  function of(e) {
    if (!e) return null;
    // the column is on this row and this device still holds levels from before it was there → move them up (once)
    if (e.priority !== undefined && !moving && uid() && Object.keys(readLocal()).length) moving = moveUp();
    return ok(e.priority) || ok(readLocal()[e.id]);
  }
  const rank = e => ({ must: 1, want: 2, eventually: 3 })[of(e)] || 2.5;
  async function save(id, key) {
    const { error } = await sb.from('entries').update({ priority: key }).eq('id', id).eq('user_id', uid());
    if (error) { if (missing(error)) { remote = false; return false; } throw error; }
    remote = true; return true;
  }
  async function moveUp() {
    const m = { ...readLocal() }, left = { ...m };
    for (const [id, key] of Object.entries(m)) {
      try { if (!(await save(id, ok(key)))) return; delete left[id]; } catch (err) { console.warn('Watchlist priority:', err); }
    }
    writeLocal(left);
    if (typeof MSFStore !== 'undefined') MSFStore.dirty();
  }
  async function set(e, key) {
    key = ok(key);
    if (!e || !uid() || of(e) === key) return;
    const m = { ...readLocal() };
    if (remote !== false && await save(e.id, key)) { e.priority = key; delete m[e.id]; }
    else if (key) m[e.id] = key; else delete m[e.id];
    writeLocal(m);
    fire(e.id, key);
  }
  const pillHTML = e => { const l = level(of(e)); if (!l) return '';
    return `<span class="mss-prio is-${l.key}" title="Watchlist priority"><span class="mss-prio-ic" aria-hidden="true">${icon(l.icon, 13)}</span><span class="sr-only">Priority: </span>${escHTML(l.label)}</span>`; };
  // ⋯ Actions › Priority (the card's and the title's ⋯) opens this: the three levels and No priority, the current one ticked
  function choose(btn, e, onDone) {
    const cur = of(e);
    MSSPopover.open(btn, { title: 'Priority', subtitle: e.title, label: 'Priority for ' + (e.title || 'this title'),
      items: [...LEVELS, NONE].map(l => ({ label: l.label, sub: l.line, icon: l.icon, on: l.key === cur, onSelect: async () => {
        if (l.key === cur) return;
        try { await set(e, l.key); showToast(l.key ? `“${e.title}” is now ${l.label}.` : `“${e.title}” has no priority now.`); onDone?.(e, l.key); }
        catch (err) { console.error('Watchlist priority:', err); showToast('Couldn’t save that — try again.', 'err'); }
      } })) });
  }
  // the Actions row: "Priority", the current level under it
  const menuItem = (btn, e, onDone) => { const l = level(of(e)) || NONE;
    return { label: 'Priority', sub: l.label, icon: l.icon, onSelect: () => choose(btn, e, onDone) }; };
  // The add flows and Title Info: the "Who can see this title" control's look, its own three choices (value in a hidden
  // input #id, '' = none). Tapping the chosen one again clears it. onPick: a global function's name (saves straight away)
  _MSS_VIS_SETS.prio = LEVELS.map(l => [l.key, l.icon, l.label, l.line]);
  const pickerHTML = (id, value, onPick) => _mssVisHTML('prio', id, ok(value) || '', { label: 'Priority', fallback: '', empty: 'No priority — pick one if you like.', toggle: true, onPick });
  return { LEVELS, NONE, DEFAULT, of, rank, level, set, pillHTML, pickerHTML, choose, menuItem };
})();


/* ══════════════════════════════════════════
   LOADING SKELETONS — mssSkeleton(kind)
   While a page loads, every .page-loading box is filled with a shimmering
   copy of what the page will look like. The placeholders are built from the
   page's REAL classes (.page-stats, .section-block, .msf-row, .msf-card,
   .msf-grid / .msf-rail, .nc-card…), so they take the same sizes as the finished page
   at every screen width — phones included — and follow its media queries.

   Which layout a box gets: data-skel="kind" on the .page-loading, else its
   container (SKEL_BY_PARENT), else the page (SKEL_BY_PAGE), else 'grid'.
   Empty stat rows that load separately (<div class="page-stats" data-skel-stats="6">)
   get that many stat-box placeholders until the page fills them; they are
   cleared once no loading box is left on the page.
   Kinds: library, sections, grid, row, notes, lists, title,
   person, profile, overview, detail, rows, episodes, homerow.
   Boxes added later (tab switches, re-renders) are filled automatically.
══════════════════════════════════════════ */
const mssSkeleton = (() => {
  const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const line = (w, cls = '') => `<span class="skel skel-line ${cls}" style="width:${w}"></span>`;
  const stats = n => `<div class="page-stats">${rep(n, () => `<div class="page-stat"><span class="skel skel-num"></span>${line('62%', 'skel-xs')}</div>`)}</div>`;
  const wcard = i => `<div class="msf-row is-skel"><div class="msf-row__main"><div class="msf-row__poster skel"></div><div class="msf-row__body">${line(['48%', '38%', '56%'][i % 3], 'skel-title')}${line('26%', 'skel-badge')}${line('72%', 'skel-sm')}</div></div></div>`;
  const section = rows => `<div class="section-block"><div class="section-block-header">${line('min(34%, 180px)', 'skel-head')}</div><div class="skel-section-body">${rep(rows, wcard)}</div></div>`;
  // the standard card's own shape (MSSCard.skel), so a row keeps its height when it fills in
  const grid = n => `<div class="msf-grid">${MSSCard.skel(n)}</div>`;
  const ncard = () => `<div class="nc-card"><div class="nc-poster skel"></div><div class="nc-main skel-col">${line('52%', 'skel-title')}${line('34%', 'skel-badge')}${line('96%')}${line('88%')}${line('58%')}</div></div>`;
  const row = () => `<div class="skel-row"><span class="skel skel-avatar"></span><div class="skel-col">${line('min(58%, 320px)')}${line('min(34%, 180px)', 'skel-sm')}</div></div>`;
  const head = () => `<div class="skel-head-row">${line('min(40%, 240px)', 'skel-h1')}${line('min(26%, 160px)', 'skel-sm')}</div>`;
  const media = (round) => `<div class="skel-media"><span class="skel skel-cover${round ? ' skel-round' : ''}"></span><div class="skel-col">${line('min(60%, 380px)', 'skel-h1')}${line('min(42%, 260px)')}${line('90%', 'skel-sm')}${line('84%', 'skel-sm')}${line('64%', 'skel-sm')}</div></div>`;
  const KINDS = {
    library:   () => stats(5) + section(2) + section(2) + section(2),
    sections:  () => section(2) + section(2) + section(2),
    grid:      () => grid(8),
    row:       () => MSSCard.skel(6),
    notes:     () => `<div class="skel-stack">${rep(3, ncard)}</div>`,
    lists:     () => `<div class="skel-tiles">${rep(4, () => `<span class="skel skel-tile"></span>`)}</div>`,
    title:     () => `<span class="skel skel-hero"></span>` + media(false) + line('min(30%, 160px)', 'skel-head skel-gap') + grid(6),
    person:    () => media(true) + line('min(30%, 160px)', 'skel-head skel-gap') + grid(8),
    profile:   () => media(true) + stats(6) + line('100%', 'skel-tabs') + grid(6),
    overview:  () => line('min(30%, 160px)', 'skel-head') + grid(4) + line('min(30%, 160px)', 'skel-head skel-gap') + grid(4),
    detail:    () => media(false) + rep(5, () => line('100%', 'skel-field')),
    rows:      () => `<div class="skel-stack">${rep(6, row)}</div>`,
    episodes:  () => head() + grid(8),
    homerow:   () => line('min(22%, 120px)', 'skel-sm') + line('min(40%, 240px)', 'skel-title') + grid(6),   // a home page row
  };
  const SKEL_BY_PARENT = [
    ['#libraryLoading', 'library'], ['.msf-rail, .msf-grid', 'row'],
    ['#overviewContent, #pvOverviewContent', 'overview'], ['#listsTabContent', 'lists'], ['#notesTabContent', 'notes'],
    ['#episodesTabContent, #pvEpisodesContent', 'eph'], ['#npList, #frContent', 'rows'], ['#collabList', 'rows'],
  ];
  const SKEL_BY_PAGE = {
    'notes.html': 'notes', 'lists.html': 'lists', 'episodes.html': 'episodes',
    'title.html': 'title', 'person.html': 'person', 'detail.html': 'detail', 'list-view.html': 'grid',
    'user.html': 'profile', 'profile-view.html': 'profile', 'friends.html': 'rows', 'activity.html': 'rows', 'compare.html': 'rows', 'blend.html': 'rows', 'movie-night.html': 'rows', 'challenges.html': 'rows', 'polls.html': 'rows', 'episode-chat.html': 'rows', 'messages.html': 'rows', 'notifications.html': 'rows', 'cabinet.html': 'grid',
  };
  const page = location.pathname.split('/').pop() || 'index.html';
  function kindFor(el) {
    if (el.dataset.skel) return el.dataset.skel;
    for (const [sel, k] of SKEL_BY_PARENT) if (el.parentElement?.closest(sel)) return k;
    return SKEL_BY_PAGE[page] || 'grid';
  }
  function fill(el, again) {
    if (el.dataset.skelDone && !again) return;
    const k = kindFor(el), f = KINDS[k] || KINDS.grid;
    el.dataset.skelDone = k;
    el.classList.add('has-skel');
    el.classList.toggle('skel-exact', EXACT.has(k));
    el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); el.setAttribute('aria-busy', 'true');
    el.inert = true;
    let html;
    try { html = f(el); } catch (err) { console.warn('Skeleton', k, err); html = KINDS.grid(); }
    el.innerHTML = `<span class="sr-only">Loading…</span>` + html;
    if (EXACT.has(k)) mask(el);
  }

  /* ── Exact skeletons: a page's own markup, masked ──
     A page (or its script) can describe its loading state with its REAL markup — the same
     classes, headings, buttons and card structure it draws when loaded, with sample text
     in place of the data — and register it with mssSkeleton.define(kind, html => …).
     mask() then turns that sample into placeholders: each piece of text becomes a
     shimmering bar exactly as wide as the text, posters / photos / avatars shimmer,
     badges and pills keep their size but go blank. Anything inside [data-skel-keep]
     (section names, tab labels, fixed buttons) is left as it is, so the loading page
     reads like the finished one. Boxes already showing that kind are redrawn. */
  const EXACT = new Set();
  const MEDIA = '[class*="poster"]:not([class*="poster-overlay"]):not([class*="posters"]), [class*="still"], [class*="backdrop"], [class*="avatar"], [class*="-cover"], [class*="photo"], .hf-av, .skel-media-box';
  const GHOST = '.type-label, .msf-card__status, .w-ep-badge, .section-pill, .cg-rank-badge, .dropped-tag, .rewatch-badge, .skel-ghost-box';
  function mask(root) {
    const kept = el => el.closest('[data-skel-keep]');
    root.querySelectorAll(MEDIA).forEach(el => {
      if (kept(el)) return;
      el.classList.add('skel');
      [...el.children].forEach(c => { if (!c.matches(GHOST)) c.remove(); });
      [...el.childNodes].forEach(n => { if (n.nodeType === 3) n.remove(); });
    });
    root.querySelectorAll(GHOST + ', button:not(.cc-strip), .btn').forEach(el => { if (!kept(el)) el.classList.add('skel-ghost'); });
    root.querySelectorAll('[class*="prog-fill"], [class*="-fill"]').forEach(el => { if (!kept(el)) el.style.visibility = 'hidden'; });
    root.querySelectorAll('svg').forEach(el => { if (!kept(el)) el.classList.add('skel-icon'); });
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), texts = [];
    while (walk.nextNode()) { const n = walk.currentNode; if (n.nodeValue.trim() && !n.parentElement.closest('.sr-only, .skel-ghost, [data-skel-keep]')) texts.push(n); }
    texts.forEach(n => { const s = document.createElement('span'); s.className = 'skel-txt'; n.replaceWith(s); s.appendChild(n); });
    root.querySelectorAll('input, textarea').forEach(el => { if (!kept(el)) { el.placeholder = ''; el.value = ''; } });
  }
  function define(kind, f) {
    KINDS[kind] = f;
    EXACT.add(kind);
    // after every script on the page has loaded (the builder may use helpers from later files)
    const redo = () => document.querySelectorAll(`.page-loading[data-skel-done="${kind}"]`).forEach(el => fill(el, true));
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', redo); else redo();
  }
  const scan = root => root.querySelectorAll?.('.page-loading:not([data-skel-done])').forEach(fill);
  const statBox = () => `<div class="page-stat skel-stat" aria-hidden="true"><span class="skel skel-num"></span>${line('62%', 'skel-xs')}</div>`;
  function fillStats() {
    document.querySelectorAll('[data-skel-stats]').forEach(el => {
      if (!el.children.length) el.innerHTML = rep(Number(el.dataset.skelStats) || 6, statBox);
    });
  }
  // Nothing left loading → drop stat placeholders a page never replaced (e.g. guests)
  function sweepStats() {
    if (document.querySelector('.page-loading')) return;
    document.querySelectorAll('[data-skel-stats] > .skel-stat').forEach(b => b.remove());
  }
  /* ── When the content replaces its loader, it rises in (.mss-arrive, style.css) ── */
  const LOADER = '.page-loading, [id$="Loading"]';
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const arrive = el => {
    if (still.matches || el.nodeType !== 1 || el.matches(LOADER) || el.closest('.mss-arrive')) return;
    // A block with its own entrance (.fade-up) already rises in; swapping animations would replay it
    if (getComputedStyle(el).animationName !== 'none') return;
    el.classList.add('mss-arrive');
    setTimeout(() => el.classList.remove('mss-arrive'), 1100);
  };
  const shown = el => !!el.getClientRects().length || [...el.children].some(c => c.getClientRects().length);
  /* ── A slow load says so: after 1.5s a floating pill in the toast spot (over the page, never in it), with a line for the
     page, changing every 2.5s; after 8s it says the connection seems slow (or that you're offline). A change fades the old
     words out and the new in while the pill eases to its new width (owner, 14 Nov 2026: back to the pill from before the
     popups redesign). Announced politely, once per change. ── */
  const FIRST = { 'index.html': 'Getting your home ready…', '': 'Getting your home ready…', 'library.html': 'Pulling your library…', 'tv-shows.html': 'Pulling your library…',
    'movies.html': 'Pulling your library…', 'anime.html': 'Pulling your library…', 'cartoons.html': 'Pulling your library…',
    'discover.html': 'Finding something to watch…', 'discover-list.html': 'Finding something to watch…', 'releases.html': 'Checking what’s coming out…', 'episode-guide.html': 'Lining up the episodes…', 'upcoming-seasons.html': 'Checking what’s coming back…', 'friends.html': 'Catching up with your friends…', 'activity.html': 'Catching up with your friends…', 'compare.html': 'Lining up your tastes…', 'blend.html': 'Mixing your tastes…', 'movie-night.html': 'Dimming the lights…', 'challenges.html': 'Checking the scoreboard…', 'polls.html': 'Counting the votes…', 'episode-chat.html': 'Catching up on the chat…', 'messages.html': 'Checking your messages…',
    'title.html': 'Fetching the details…', 'person.html': 'Fetching the details…', 'episodes.html': 'Lining up the episodes…', 'lists.html': 'Gathering the lists…',
    'list-view.html': 'Gathering the list…', 'notes.html': 'Gathering the reviews…', 'profile.html': 'Loading the profile…', 'profile-view.html': 'Loading the profile…',
    'ratings.html': 'Lining up the ratings…', 'cabinet.html': 'Polishing the trophies…' };
  const MORE = ['Dusting off the posters…', 'Rewinding the tape…', 'Almost there…'];
  let slowT = 0, slowIv = 0, slowAt = 0, chip = null;
  const busy = () => [...document.querySelectorAll('.page-loading')].some(el => {
    if (!shown(el) || el.closest('.has-mss-err')) return false;
    const r = (el.getClientRects().length ? el : el.firstElementChild).getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  });
  function slowShow() {
    if (!chip) {
      chip = document.createElement('div');
      chip.className = 'mss-slow';
      chip.setAttribute('role', 'status'); chip.setAttribute('aria-live', 'polite');
      chip.innerHTML = '<span class="mss-slow-logo" aria-hidden="true"></span><span class="mss-slow-tx"></span>';   // the MSF logo, turning as it loads
    }
    if (!chip.isConnected) document.body.appendChild(chip);
    const tx = chip.lastElementChild, page = location.pathname.split('/').pop();
    let i = -1;
    chip.style.width = '';
    tx.textContent = FIRST[page] || 'Loading…';
    requestAnimationFrame(() => chip.classList.add('show'));
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    slowIv = setInterval(() => {
      if (!busy()) return slowHide();
      const next = !navigator.onLine ? 'You’re offline — waiting for a connection…'
        : Date.now() - slowAt > 8000 ? 'Still loading — your connection seems slow.' : MORE[++i % MORE.length];
      if (next === tx.textContent) return;
      tx.classList.add('is-out');
      setTimeout(() => {
        const w0 = chip.offsetWidth;
        tx.textContent = next;
        if (!calm) {                                  // ease from the old width to the new one
          chip.style.width = 'auto'; const w1 = chip.offsetWidth;
          chip.style.width = w0 + 'px'; void chip.offsetWidth; chip.style.width = w1 + 'px';
        }
        tx.classList.remove('is-out');
      }, calm ? 120 : 200);
    }, 2500);
  }
  function slowHide() {
    clearTimeout(slowT); clearInterval(slowIv); slowT = slowIv = 0;
    if (!chip) return;
    chip.classList.remove('show');
    setTimeout(() => { if (chip && !chip.classList.contains('show')) chip.remove(); }, 300);
  }
  let raf = 0;
  const slowCheck = () => {
    raf = 0;
    if (!busy()) return slowHide();
    if (!slowT && !slowIv) { slowAt = Date.now(); slowT = setTimeout(() => { slowT = 0; if (busy()) slowShow(); }, 1500); }
  };
  function start() {
    scan(document);
    fillStats();
    new MutationObserver(ms => {
      ms.forEach(m => {
        if (m.type === 'attributes') {
          // a loader hidden with style="display:none" → the content next to it arrives
          if (m.target.matches(LOADER) && !shown(m.target)) requestAnimationFrame(() => [...m.target.parentElement?.children || []].forEach(c => { if (c !== m.target && shown(c)) arrive(c); }));
          return;
        }
        const gone = [...m.removedNodes].some(n => n.nodeType === 1 && (n.matches(LOADER) || n.querySelector?.(LOADER)));
        m.addedNodes.forEach(n => {
          if (n.nodeType !== 1) return;
          if (n.matches('.page-loading')) fill(n); else { scan(n); if (gone) arrive(n); }
        });
      });
      sweepStats();
      if (!raf) raf = requestAnimationFrame(slowCheck);
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
    slowCheck();
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  const api = kind => (KINDS[kind] || KINDS.grid)();
  api.define = define;   // mssSkeleton.define('library', el => html) — exact skeleton from the page's own markup
  api.mask = mask;
  // A page's stat boxes while it loads: its real labels, shimmering numbers (cleared with the other placeholders)
  api.stats = (el, labels) => {
    if (!el) return;
    el.dataset.skelStats = labels.length;
    el.innerHTML = labels.map(l => `<div class="page-stat skel-stat"><div class="page-stat-num">12</div><div class="page-stat-label" data-skel-keep>${escHTML(l)}</div></div>`).join('');
    mask(el);
  };
  // Remembered shape of a page (how many stats / cards / which rows it had last time), so the next
  // loading state draws the same amount — per device, tiny, never anything personal beyond counts.
  api.shape = (key, value) => {
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem('mss_skel_' + key) || 'null');
      localStorage.setItem('mss_skel_' + key, JSON.stringify(value));
    } catch { return null; }
  };
  return api;
})();

/* ══════════════════════════════════════════
   LIST ORDER — MSSOrder (a list's sort_mode)
   Used by the lists (MSSList, list-popup.js), the List Studio, and db.js, which
   re-sorts your lists that keep an order whenever a title in them changes.
══════════════════════════════════════════ */
const MSSOrder = (() => {
  /* ── List order (sort_mode) — ranked and unranked lists ──
     'picked' (or none) = your own order. Any other mode keeps the list in that
     order automatically: titles added later slot into place. Titles without the
     value (e.g. a Discover pick you haven't watched has no watch date) go last. */
  // Named like the site's Sort menus (sort-filter.js): "Ratings: Highest", "Release Date: Latest"…
  // A third name is the short one for the List Studio's buttons, where four share a row.
  const ORDER_GROUPS = [
    ['Ratings',         [['highest', 'Highest'], ['lowest', 'Lowest']]],
    ['Date Watched',    [['watched_new', 'Latest'], ['watched_old', 'Earliest']]],
    ['Release Date',    [['release_new', 'Latest'], ['release_old', 'Earliest']]],
    ['Alphabetical',    [['az', 'A → Z'], ['za', 'Z → A']]],
    ['Specific Rating', [['enjoyment', 'Overall Enjoyment', 'Enjoyment'], ['story', 'Story & Plot', 'Story'], ['acting', 'Acting / Voice Acting', 'Acting'], ['ending', 'Ending & Payoff', 'Ending']]],
  ];
  function orderLabel(mode) {
    for (const [h, opts] of ORDER_GROUPS) { const o = opts.find(x => x[0] === mode); if (o) return `${h}: ${o[1]}`; }
    return 'My Order';
  }
  const subRating = (e, concept) => mssRatingValue(e, concept);
  const watchedOn = e => String(e?.completed_date || e?.completed_at || '').slice(0, 10) || null;
  const releasedOn = e => String(e?.released || e?.release_date || e?.first_air_date || e?.year || '').slice(0, 10) || null;
  // The value a mode sorts by (null = unknown → last); desc = bigger first. Ratings: the list owner's own
  // score, else TMDB's for a Discover pick (MSSList.tmdbScore, list-popup.js); a library title they haven't rated has none
  function orderValue(e, mode) {
    if (mode === 'highest' || mode === 'lowest') {
      const v = liveScore(e) ?? (typeof MSSList !== 'undefined' ? MSSList.tmdbScore(e) : null);
      return v != null ? Number(v) : null;
    }
    if (mode === 'watched_new' || mode === 'watched_old') return watchedOn(e);
    if (mode === 'release_new' || mode === 'release_old') return releasedOn(e);
    if (mode === 'az' || mode === 'za') return (e?.title || '').toLowerCase();
    return subRating(e, mode);
  }
  const DESC = new Set(['highest', 'watched_new', 'release_new', 'za', 'enjoyment', 'story', 'acting', 'ending']);
  // Sorts [{ id, item }] by mode (stable); returns a new array
  function sortBy(rows, mode) {
    if (!mode || mode === 'picked') return rows.slice();
    return rows.map((r, i) => ({ r, i, v: orderValue(r.item, mode) })).sort((a, b) => {
      if (a.v == null || b.v == null) return (a.v == null) - (b.v == null) || a.i - b.i;
      const c = typeof a.v === 'number' ? a.v - b.v : String(a.v).localeCompare(String(b.v));
      return (DESC.has(mode) ? -c : c) || a.i - b.i;
    }).map(x => x.r);
  }
  // Puts list.items in its mode's order. Titles this page can't look up (resolve → null) keep their
  // places; the rest are sorted into the remaining places. Returns true when the order changed.
  function reorder(list, mode, resolve) {
    if (!mode || mode === 'picked') return false;
    const items = list.items || [], rows = items.map((id, i) => ({ id, i, item: resolve(id) }));
    const known = rows.filter(r => r.item), sorted = sortBy(known, mode);
    const next = items.slice();
    known.forEach((r, k) => { next[r.i] = sorted[k].id; });
    const changed = next.some((id, i) => id !== items[i]);
    list.items = next;
    return changed;
  }
  // Short line for a title under a mode ("Watched 3 Mar 2026", "Released 2014", "8.25")
  function orderHint(e, mode) {
    const v = orderValue(e, mode);
    if (mode === 'watched_new' || mode === 'watched_old') return v ? 'Watched ' + new Date(v + 'T12:00:00').toLocaleDateString(MSSI18n.locale, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not watched yet';
    if (mode === 'release_new' || mode === 'release_old') return v ? 'Released ' + (v.length > 4 ? new Date(v + 'T12:00:00').toLocaleDateString(MSSI18n.locale, { month: 'short', year: 'numeric' }) : v) : 'Release date unknown';
    return '';
  }
  // The short chip on a list card ("By your score", "Your order") — own: the viewer's list
  function byLabel(mode, own, owner) {
    const S = { highest: own ? 'By your score' : 'By score', lowest: 'Lowest score first', watched_new: 'Latest watched', watched_old: 'First watched',
      release_new: 'Newest first', release_old: 'Oldest first', az: 'A–Z', za: 'Z–A', enjoyment: 'By enjoyment', story: 'By story', acting: 'By acting', ending: 'By ending' };
    return S[mode] || (own ? 'Your order' : `${MSSPeople.pro(owner).Their} order`);
  }
  return { ORDER_GROUPS, orderLabel, byLabel, orderValue, sortBy, reorder, orderHint };
})();

/* ── Page scroll lock — every popup, panel and dropdown that stops the page
   scrolling uses this pair, with its own key (an id or the overlay element).
   iPhone Safari ignores overflow:hidden on <body>, so the page is pinned
   where it is (position:fixed) and put back at the same spot once the last
   key is released. Releasing a key that isn't locked does nothing.
   Touch screens: while locked, a swipe only moves something that can still
   scroll that way (a long popup, a list inside it, a sideways row). Anything
   else — the backdrop, the end of a list, a short popup — is held still, so
   the page behind never drags or bounces along with your finger. ── */
const _mssLocks = new Set();
let _mssLockY = 0, _mssTouch = null;
function _mssCanScroll(el, dx, dy) {
  const vertical = Math.abs(dy) >= Math.abs(dx);
  for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const cs = getComputedStyle(el);
    if (vertical) {
      if (!/(auto|scroll)/.test(cs.overflowY) || el.scrollHeight <= el.clientHeight + 1) continue;
      if (dy > 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
    } else {
      if (!/(auto|scroll)/.test(cs.overflowX) || el.scrollWidth <= el.clientWidth + 1) continue;
      const max = el.scrollWidth - el.clientWidth, at = Math.abs(el.scrollLeft), rtl = cs.direction === 'rtl';
      const revealLeft = dx > 0;                          // finger moving right shows what's on the left
      if (revealLeft ? (rtl ? at < max - 1 : at > 0) : (rtl ? at > 0 : at < max - 1)) return true;
    }
  }
  return false;
}
function _mssTouchStart(ev) { const t = ev.touches[0]; _mssTouch = t ? { x: t.clientX, y: t.clientY } : null; }
function _mssTouchMove(ev) {
  if (!_mssTouch || ev.touches.length !== 1 || !ev.cancelable) return;
  if (ev.target.closest?.('input[type="range"]')) return;       // sliders drag sideways themselves
  const t = ev.touches[0], dx = t.clientX - _mssTouch.x, dy = t.clientY - _mssTouch.y;
  // The first few pixels of a swipe wobble (a little sideways, a little back): blocking one of them kills
  // the whole swipe on iPhone, which left dropdown lists that wouldn't scroll. So while the move is still
  // small, anything under the finger that scrolls at all keeps it; only a clear swipe is judged.
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 12 && _mssHasScroller(ev.target)) return;
  if (!_mssCanScroll(ev.target, dx, dy)) ev.preventDefault();
}
function _mssHasScroller(el) {
  for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const cs = getComputedStyle(el);
    if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) return true;
    if (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) return true;
  }
  return false;
}
function mssLockScroll(key = 'page') {
  if (_mssLocks.has(key)) return;
  _mssLocks.add(key);
  if (_mssLocks.size > 1) return;
  _mssLockY = window.scrollY;
  mssLockScroll.bar = Math.max(0, innerWidth - document.documentElement.clientWidth);   // the scrollbar it hides (Adjust framing's previews: backdrop-tools.js)
  Object.assign(document.body.style, { overflow: 'hidden', position: 'fixed', top: `-${_mssLockY}px`, left: '0', right: '0', width: '100%' });
  document.documentElement.classList.add('mss-scroll-locked');
  document.addEventListener('touchstart', _mssTouchStart, { passive: true });
  document.addEventListener('touchmove', _mssTouchMove, { passive: false });
}
function mssUnlockScroll(key = 'page') {
  if (!_mssLocks.delete(key) || _mssLocks.size) return;
  document.removeEventListener('touchstart', _mssTouchStart);
  document.removeEventListener('touchmove', _mssTouchMove);
  _mssTouch = null;
  document.documentElement.classList.remove('mss-scroll-locked');
  Object.assign(document.body.style, { overflow: '', position: '', top: '', left: '', right: '', width: '' });
  window.scrollTo({ top: _mssLockY, behavior: 'instant' });
}

/* ── Your country (MSSRegion) — Where to Watch (title.html) and release
   notifications (tv-schedule.js). guess() → country codes, best first: the
   one you picked in Where to Watch, then your time zone, your browser's
   languages, the site language, and finally US. ── */
const MSSRegion = (() => {
  const KEY = 'mss_wtw_region';
  const TZ = { 'Asia/Dubai':'AE', 'Asia/Muscat':'OM', 'Asia/Riyadh':'SA', 'Asia/Qatar':'QA', 'Asia/Kuwait':'KW', 'Asia/Bahrain':'BH',
    'Asia/Tehran':'IR', 'Asia/Baghdad':'IQ', 'Asia/Amman':'JO', 'Asia/Beirut':'LB', 'Africa/Cairo':'EG', 'Africa/Casablanca':'MA',
    'Europe/Zagreb':'HR', 'Europe/Belgrade':'RS', 'Europe/Sarajevo':'BA', 'Europe/London':'GB', 'Europe/Dublin':'IE', 'Europe/Madrid':'ES',
    'Europe/Lisbon':'PT', 'Europe/Paris':'FR', 'Europe/Brussels':'BE', 'Europe/Amsterdam':'NL', 'Europe/Berlin':'DE', 'Europe/Vienna':'AT',
    'Europe/Zurich':'CH', 'Europe/Rome':'IT', 'Europe/Stockholm':'SE', 'Europe/Oslo':'NO', 'Europe/Copenhagen':'DK', 'Europe/Helsinki':'FI',
    'Europe/Warsaw':'PL', 'Europe/Prague':'CZ', 'Europe/Budapest':'HU', 'Europe/Athens':'GR', 'Europe/Istanbul':'TR', 'Europe/Moscow':'RU',
    'Europe/Kyiv':'UA', 'Europe/Kiev':'UA', 'Asia/Kolkata':'IN', 'Asia/Calcutta':'IN', 'Asia/Karachi':'PK', 'Asia/Dhaka':'BD', 'Asia/Tokyo':'JP',
    'Asia/Seoul':'KR', 'Asia/Shanghai':'CN', 'Asia/Hong_Kong':'HK', 'Asia/Taipei':'TW', 'Asia/Singapore':'SG', 'Asia/Manila':'PH',
    'Asia/Jakarta':'ID', 'Asia/Bangkok':'TH', 'Asia/Kuala_Lumpur':'MY', 'Australia/Sydney':'AU', 'Australia/Melbourne':'AU',
    'Pacific/Auckland':'NZ', 'America/Toronto':'CA', 'America/Vancouver':'CA', 'America/Mexico_City':'MX', 'America/Sao_Paulo':'BR',
    'America/Argentina/Buenos_Aires':'AR', 'America/Bogota':'CO', 'America/Santiago':'CL', 'America/Lima':'PE', 'Africa/Johannesburg':'ZA',
    'Africa/Lagos':'NG', 'Africa/Nairobi':'KE' };
  function guess() {
    const out = [];
    try { const r = localStorage.getItem(KEY); if (r) out.push(r); } catch {}
    try { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; if (TZ[tz]) out.push(TZ[tz]); } catch {}
    (navigator.languages || [navigator.language]).forEach(l => { const m = String(l || '').match(/-([A-Z]{2})$/i); if (m) out.push(m[1].toUpperCase()); });
    const own = (MSSLang.code.split('-')[1] || '').toUpperCase(); if (own && !MSSLang.isDefault) out.push(own);
    out.push('US');
    return out;
  }
  return { KEY, guess };
})();

/* ── Share with friends (lands in their Messages) ──
   item: a title { tmdb_id, media_type: 'movie'|'tv', title, poster_url, year },
   or a list { kind: 'list', list_id, title, count }.
   js/social.js is loaded the first time it's needed. */
// Loads a script once, even when two places ask at the same time (or it's already on the page)
const _mssScripts = {};
// Popups that open by themselves (Spotlight, On This Day, the Member medal) wait for the launch screen (splash.js),
// and for the welcome / Set up your folio while it's due or open (onboarding.js sets window._mssOnboarding)
function mssAfterLaunch() {
  return new Promise(res => {
    const go = () => {
      if (window.mssLaunchOpen?.()) return document.addEventListener('mss:launch-done', go, { once: true });
      if (window._mssOnboarding) return document.addEventListener('mss:onboarding-done', go, { once: true });
      res();
    };
    go();
  });
}
function mssLoadScript(src) {
  if (_mssScripts[src]) return _mssScripts[src];
  return (_mssScripts[src] = new Promise(res => {
    const old = document.querySelector(`script[src="${src}"]`);
    if (old && old.dataset.loaded !== '0') return res();              // a normal <script> tag has already run
    const sc = old || document.createElement('script');
    sc.addEventListener('load', res); sc.addEventListener('error', res);
    if (!old) { sc.src = src; sc.async = true; sc.dataset.loaded = '0'; sc.addEventListener('load', () => { sc.dataset.loaded = '1'; }); document.head.appendChild(sc); }
  }));
}
// A phone frame's status bar (Welcome slides, Help & Guides — §73 Device frames): the time, signal, Wi-Fi and battery,
// so a screenshot inside .dvf-ph reads like a real phone instead of running under the camera
function mssPhoneBar() {
  return `<span class="dvf-sb" aria-hidden="true"><b>9:41</b><i><svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx=".8"/><rect x="5" y="5.5" width="3" height="6.5" rx=".8"/><rect x="10" y="3" width="3" height="9" rx=".8"/><rect x="15" y="0" width="3" height="12" rx=".8"/></svg>`
    + `<svg viewBox="0 0 16 12"><path d="M8 2.2c2.4 0 4.6.9 6.2 2.5l1.3-1.3A10.6 10.6 0 0 0 8 .4 10.6 10.6 0 0 0 .5 3.4l1.3 1.3A8.8 8.8 0 0 1 8 2.2Zm0 3.6c1.4 0 2.7.5 3.7 1.5l1.3-1.3A7 7 0 0 0 8 4a7 7 0 0 0-5 2l1.3 1.3c1-1 2.3-1.5 3.7-1.5Zm0 3.6c.5 0 1 .2 1.3.5L8 11.6 6.7 9.9c.3-.3.8-.5 1.3-.5Z"/></svg>`
    + `<svg viewBox="0 0 27 12"><rect x=".5" y=".5" width="22" height="11" rx="3" fill="none" stroke="currentColor" opacity=".45"/><rect x="2.5" y="2.5" width="16" height="7" rx="1.6"/><rect x="24" y="4" width="2" height="4" rx="1" opacity=".45"/></svg></i></span>`;
}
// Loads a stylesheet once (or resolves at once if the page already links it) — e.g. Set up your folio needs profile.css
function mssLoadStyle(href) {
  if (_mssScripts[href]) return _mssScripts[href];
  return (_mssScripts[href] = new Promise(res => {
    if (document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) return res();
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = href;
    l.addEventListener('load', res); l.addEventListener('error', res);
    document.head.appendChild(l);
  }));
}
/* Report something — js/report.js loads the first time (MSSReport, 086_reports.sql).
   kind: user · comment · note_reply · list_reply · note · entry · list · poll · poll_comment · episode_chat ·
         ep_note · ep_note_reply (episode / season notes and their replies, 109) */
function mssReport(kind, id, opts) {
  if (!window._navUser?.id) return typeof mssJoin === 'function' ? mssJoin('report things') : null;
  mssLoadScript('js/report.js').then(() => typeof MSSReport !== 'undefined'
    ? MSSReport.open(kind, id, opts) : showToast('Couldn’t open that right now — try again.', 'err'));
}
function mssRecommend(item) {
  if (typeof MSSShare !== 'undefined') return MSSShare.open(item);
  const sc = document.createElement('script');
  sc.src = 'js/social.js';
  sc.onload = () => MSSShare.open(item);
  sc.onerror = () => showToast('Couldn’t open that right now — try again.', 'err');
  document.head.appendChild(sc);
}

/* ══════════════════════════════════════════
   FOCUS RINGS — MSSFocusRing
   The ring around what has focus shows only while you move with the keyboard (Tab, the arrow keys,
   Home / End): a tap or a click hides it again (<html class="mss-kbd"> while it's keyboard). Settings →
   Focus rings can turn them off for good on this device (<html class="mss-rings-off">). Text boxes keep
   theirs (where you're typing). Styles: style.css "Focus rings".
   The site's dropdowns (.td-dd: Sort, Filter, genres…) answer the keys too: ↓ / ↑ open them and move
   through the options, Home / End, Enter or Space picks, Esc closes back onto the button. Menus with
   role="menu" / "listbox" that don't handle the keys themselves get ↑ ↓ Home End as well.
     MSSFocusRing.on() → rings allowed · MSSFocusRing.set(on)
══════════════════════════════════════════ */
const MSSFocusRing = (() => {
  const KEY = 'mss_focus_rings', root = document.documentElement;
  const off = () => { try { return localStorage.getItem(KEY) === 'off'; } catch { return false; } };
  const paint = () => root.classList.toggle('mss-rings-off', off());
  paint();
  const NAV = new Set(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']);
  addEventListener('keydown', ev => { if (NAV.has(ev.key) && !ev.metaKey && !ev.ctrlKey && !ev.altKey) root.classList.add('mss-kbd'); }, true);
  addEventListener('pointerdown', () => root.classList.remove('mss-kbd'), true);
  addEventListener('storage', ev => { if (ev.key === KEY) paint(); });

  /* ── keys in dropdowns and menus ── */
  const shown = el => !el.hidden && el.offsetParent !== null;
  const OPT = '.td-dd-opt, .sf-check-row, [role="option"], .td-dd-menu button, .td-dd-menu label';
  const opts = menu => [...new Set([...menu.querySelectorAll(OPT)].map(o => o.closest('.sf-check-row') || o))].filter(shown);
  const move = (list, i, key) => {
    const k = { ArrowDown: i + 1, ArrowUp: i < 0 ? list.length - 1 : i - 1, Home: 0, End: list.length - 1 }[key];
    const el = list[(k + list.length) % list.length]; if (!el) return;
    if (el.matches('label')) { const box = el.querySelector('input'); if (box) { box.focus(); el.scrollIntoView?.({ block: 'nearest' }); return; } }
    if (!el.matches('button, a, input, [tabindex]')) el.tabIndex = -1;
    el.focus({ preventScroll: false });
    el.scrollIntoView?.({ block: 'nearest' });
  };
  // the dropdowns first (capture: before the page's own Esc handlers)
  document.addEventListener('keydown', ev => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const key = ev.key, t = ev.target;
    const dd = t.closest?.('.td-dd');
    if (dd && !t.closest('[role="combobox"]') && !dd.querySelector('[role="combobox"]')) {   // a typed one (Pick for me's genres) has its own keys
      const trigger = dd.querySelector('.td-dd-trigger, .sf-dd-trigger'), menu = dd.querySelector('.td-dd-menu');
      if (!trigger || !menu) return;
      const inMenu = menu.contains(t), typing = t.matches('input[type="text"], input[type="search"], input:not([type])');
      if (key === 'Escape' && dd.classList.contains('open')) {
        ev.preventDefault(); ev.stopPropagation();
        trigger.click();                       // its own toggle closes it
        if (dd.classList.contains('open')) dd.classList.remove('open');
        trigger.focus(); return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key) || (typing && (key === 'Home' || key === 'End'))) {
        if (inMenu && (key === 'Enter' || key === ' ') && !t.matches('button, a, input, label') && !typing) { ev.preventDefault(); t.click(); }
        return;
      }
      ev.preventDefault(); ev.stopPropagation();
      const wasOpen = dd.classList.contains('open');
      if (!wasOpen) trigger.click();
      (wasOpen ? f => f() : requestAnimationFrame)(() => {
        const list = opts(menu); if (!list.length) return;
        if (inMenu && !typing) { move(list, list.findIndex(o => o === t || o.contains(t)), key); return; }
        const act = list.findIndex(o => o.classList.contains('active') || o.getAttribute('aria-selected') === 'true');
        move(list, key === 'ArrowUp' ? (act >= 0 ? act + 1 : 0) : key === 'ArrowDown' ? (act >= 0 ? act - 1 : -1) : 0, key);
      });
    }
  }, true);
  document.addEventListener('keydown', ev => {
    if (ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const key = ev.key, t = ev.target;
    // any other menu / list box that doesn't move with the keys itself
    const box = t.closest?.('[role="menu"], [role="listbox"]');
    if (!box || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) return;
    if (t.matches('input, textarea') && (key === 'Home' || key === 'End')) return;
    const list = [...box.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"]')].filter(o => shown(o) && o.getAttribute('aria-disabled') !== 'true');
    if (!list.length) return;
    ev.preventDefault();
    move(list, list.indexOf(t), key);
  });

  return { on: () => !off(), set(on) { try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch {} paint(); } };
})();

/* ══════════════════════════════════════════
   DIALOG SHELL — MSSDialog
   One open/close behaviour for every popup:
     • backdrop click + Esc close the TOP popup only (popups stack)
     • page scroll locks while any popup is open
     • focus moves into the popup, Tab stays inside it, and focus
       returns to the button that opened it when it closes
     • role="dialog" + aria-modal on the card
   A popup = an overlay element (shown with .open, styled in style.css)
   holding one card. Usage:
     MSSDialog.bind(overlay, closeFn)       // once, when injected (backdrop + Esc call closeFn)
     MSSDialog.open(overlay, { focus })     // in the popup's open(); focus = element / selector
     MSSDialog.close(overlay)               // in the popup's close()
     MSSDialog.isOpen(overlay) / MSSDialog.top()
══════════════════════════════════════════ */
// Menus close before any popup, panel or confirm opens: the You / Library mega menu, select
// dropdowns, pickers and ⋯ popovers (so nothing is left open underneath, e.g. Switch account)
function mssCloseMenus() {
  if (typeof _dmHide === 'function') _dmHide();
  if (typeof _closeAllDropdownsExcept === 'function') _closeAllDropdownsExcept();
  if (typeof MSSPicker !== 'undefined') MSSPicker.closeOpen();
  if (typeof MSSPopover !== 'undefined') MSSPopover.close();
}
const MSSDialog = (() => {
  const stack = [];                 // [{ ov, returnTo }] — last = top
  let handoff = null;               // focus target kept for a popup that replaces the one just closed
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  const cardOf = ov => ov.querySelector('[role="dialog"], [role="alertdialog"]') || ov.firstElementChild || ov;
  const find = ov => stack.findIndex(d => d.ov === ov);
  const visible = el => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const focusEl = el => { try { el.focus({ preventScroll: true }); } catch {} };

  function bind(ov, close) {
    if (!ov || ov._mssClose) return;
    ov._mssClose = close;
    ov.addEventListener('click', ev => { if (ev.target === ov) close(); });
  }

  function open(ov, o = {}) {
    if (!ov) return;
    const card = cardOf(ov);
    if (!card.getAttribute('role')) card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    if (!card.hasAttribute('tabindex')) card.setAttribute('tabindex', '-1');
    const i = find(ov);
    if (i === -1) {
      mssCloseMenus();                                     // menus never stay open under a popup
      const active = document.activeElement;
      stack.push({ ov, returnTo: handoff || (active && active !== document.body && !ov.contains(active) ? active : null) });
    } else stack.push(stack.splice(i, 1)[0]);            // already open → bring to the top
    handoff = null;
    ov.classList.add('open');
    mssLockScroll('mss-dialog');
    const target = typeof o.focus === 'string' ? ov.querySelector(o.focus) : o.focus;
    if (target) focusEl(target);
    else if (!ov.contains(document.activeElement)) focusEl(card);
  }

  function close(ov) {
    if (!ov) return;
    ov.classList.remove('open');
    const i = find(ov);
    if (i === -1) return;
    const [d] = stack.splice(i, 1);
    if (stack.length) {
      if (i === stack.length) {                            // it was the top one
        const under = stack[stack.length - 1].ov;
        focusEl(d.returnTo && under.contains(d.returnTo) ? d.returnTo : cardOf(under));
      }
      return;
    }
    mssUnlockScroll('mss-dialog');
    // Another popup opened straight away (Info → Ratings switch) keeps the
    // original opener; otherwise focus goes back to it.
    handoff = d.returnTo;
    setTimeout(() => {
      if (stack.length || handoff !== d.returnTo) return;
      handoff = null;
      if (d.returnTo?.isConnected) focusEl(d.returnTo);
    }, 0);
  }

  const isOpen = ov => !!ov && find(ov) !== -1;
  const top = () => stack[stack.length - 1]?.ov || null;

  document.addEventListener('keydown', ev => {
    if (!stack.length) return;
    const ov = top();
    if (ev.key === 'Escape') {
      // Capture phase + stop: only the top popup closes, not page popups underneath
      ev.preventDefault(); ev.stopImmediatePropagation();
      if (MSSPicker.closeOpen()) return;              // an open picker in it closes first
      if (typeof MSSPopover !== 'undefined' && MSSPopover.closeOpen()) return;   // …a ⋯ menu over it
      const own = document.activeElement?.closest?.('[data-esc-closes]');   // …a list that closes itself (a time field's, MSSDiary.timeField)
      if (own) { own.dispatchEvent(new Event('mss:close-list')); return; }
      const cb = document.activeElement;
      if (cb?.getAttribute('role') === 'combobox' && cb.getAttribute('aria-expanded') === 'true') { cb.dispatchEvent(new Event('mss:close-list')); return; }   // …a search's result list
      const dd = cardOf(ov).querySelector('.sf-dd.open');   // …and so does an open dropdown (Filter, Pick for me's genre…)
      if (dd) { dd.classList.remove('open'); const m = dd.querySelector('.td-dd-menu'); if (m) m.style.cssText = ''; dd.querySelector('[aria-expanded]')?.setAttribute('aria-expanded', 'false'); dd.dispatchEvent(new Event('mss:dd-closed', { bubbles: true })); return; }
      (ov._mssClose || (() => close(ov)))();
      return;
    }
    if (ev.key !== 'Tab') return;
    const card = cardOf(ov), active = document.activeElement;
    if (active && active !== document.body && !card.contains(active)) return;   // focus is somewhere else on purpose
    const items = [...card.querySelectorAll(FOCUSABLE)].filter(el => visible(el) && el.tabIndex >= 0);   // only what Tab stops at: counting a tabindex=-1 one as the last let Tab out of the popup
    if (!items.length) { ev.preventDefault(); focusEl(card); return; }
    const first = items[0], last = items[items.length - 1];
    const outside = !card.contains(active);              // nothing focused yet (body)
    if (ev.shiftKey && (outside || active === first || active === card)) { ev.preventDefault(); focusEl(last); }
    else if (!ev.shiftKey && (outside || active === last)) { ev.preventDefault(); focusEl(first); }
  }, true);

  return { bind, open, close, isOpen, top };
})();

/* ══════════════════════════════════════════
   MSSPicker — the site's dropdown with type-to-search (Settings → Language,
   Where to watch → Country). Same look as the other dropdowns (.td-dd):
   a field-style button, a menu joined underneath with an olive edge.

     MSSPicker.mount(el, {
       id, label, describedBy?,            // ids + aria-label (+ aria-describedby)
       value,                              // selected value
       groups: [{ label?, items: [{ value, label, keys?, lang? }] }],
       search: 'Search options…',          // placeholder in the search box
       placeholder?,                       // shown on the button while nothing is picked
       onChange(value),
     })
     MSSPicker.closeOpen() → true when one was open (Esc / outside tap)
     typed: true → for small fields: you type right in the field and the list filters under it. The
     list floats over everything and stays on screen (flips up, follows scrolling, rotation and the
     phone keyboard). An item's `short` shows in the field; `inputmode` sets the keyboard. Leaving the
     field keeps what was typed if it matches one item; the chevron opens the list without a keyboard.
   Typing matches the label and any extra keys (e.g. a language's English
   name and code), ignoring case and accents. ↑ ↓ Enter Esc work; the list is
   an ARIA listbox driven from the search box (combobox). Labels are names
   (countries / languages in their own words) so they're never translated.
══════════════════════════════════════════ */
const MSSPicker = (() => {
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  let openOne = null;

  function mount(el, o) {
    const id = o.id, listId = id + '-list';
    const all = o.groups.flatMap(g => g.items);
    const typed = !!o.typed, coarse = () => matchMedia('(pointer:coarse)').matches;
    let value = o.value, active = -1, shown = [], typing = false;
    const cur = () => all.find(i => i.value === value);
    el.classList.add('mss-pick');
    if (typed) el.classList.add('mss-pick-typed');
    const chevron = `<svg class="mss-pick-chevron" width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true"><path d="M1 1L5 5L9 1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    el.innerHTML = typed ? `<div class="mss-pick-trigger">
        <input type="text" id="${id}" role="combobox" aria-expanded="false" aria-haspopup="listbox" aria-autocomplete="list" aria-controls="${listId}" aria-label="${escHTML(o.label)}" placeholder="${escHTML(o.placeholder || '')}"${o.inputmode ? ` inputmode="${o.inputmode}"` : ''} autocomplete="off" spellcheck="false" translate="no">
        ${chevron}
      </div>
      <div class="mss-pick-menu"><ul class="mss-pick-list" id="${listId}" role="listbox" aria-label="${escHTML(o.label)}"></ul></div>` : `<button type="button" class="mss-pick-trigger" id="${id}" aria-haspopup="listbox" aria-expanded="false" aria-label="${escHTML(o.label)}"${o.describedBy ? ` aria-describedby="${o.describedBy}"` : ''}>
        <span class="mss-pick-value" translate="no"></span>
        ${chevron}
      </button>
      <div class="mss-pick-menu">
        <div class="mss-pick-search">${icon('search', 14)}<input type="text" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="${listId}" aria-label="${escHTML(o.search || 'Type to search…')}" placeholder="${escHTML(o.search || 'Type to search…')}" autocomplete="off" spellcheck="false"></div>
        <ul class="mss-pick-list" id="${listId}" role="listbox" aria-label="${escHTML(o.label)}"></ul>
      </div>`;
    const btn = el.querySelector('.mss-pick-trigger'), input = el.querySelector('input'), list = el.querySelector('.mss-pick-list'), menu = el.querySelector('.mss-pick-menu');
    const ctl = typed ? input : btn;                                 // the one that says open / closed
    const paintValue = () => {                                       // nothing picked → the placeholder, if any
      const c = cur();
      if (typed) { input.value = c?.short || c?.label || ''; return; }
      const v = el.querySelector('.mss-pick-value');
      v.textContent = c?.label || o.placeholder || '';
      v.classList.toggle('mss-pick-placeholder', !c && !!o.placeholder);
      btn.setAttribute('aria-label', c ? `${mssT(o.label)}: ${c.label}` : o.label);   // says what's picked, as the field shows it
    };

    function render() {
      const q = !typed || typing ? norm(input.value.trim()) : '';
      shown = [];
      let html = '';
      o.groups.forEach(g => {
        const items = g.items.filter(i => !q || norm(i.label).includes(q) || (i.keys || []).some(k => norm(k).includes(q)));
        if (!items.length) return;
        if (g.label && !q) html += `<li class="mss-pick-group" role="presentation">${escHTML(g.label)}</li>`;
        items.forEach(i => {
          const n = shown.push(i) - 1;
          html += `<li class="mss-pick-opt${i.value === value ? ' selected' : ''}" role="option" id="${id}-o${n}" data-n="${n}" aria-selected="${i.value === value}"${i.lang ? ` lang="${escHTML(i.lang)}"` : ''} translate="no">${escHTML(i.label)}</li>`;
        });
      });
      list.innerHTML = html || `<li class="mss-pick-none" role="presentation">No matches</li>`;
      setActive(shown.findIndex(i => i.value === value) >= 0 && !q ? shown.findIndex(i => i.value === value) : (shown.length ? 0 : -1), !q);
      place();
    }
    // typed: keep the list on the visible screen, under the field or else over it
    function place() {
      if (!typed || !el.classList.contains('open')) return;
      const vv = window.visualViewport, gap = 8;
      const top = vv ? vv.offsetTop : 0, left = vv ? vv.offsetLeft : 0;
      const bottom = top + (vv ? vv.height : innerHeight), right = left + (vv ? vv.width : innerWidth);
      const r = btn.getBoundingClientRect();
      menu.style.animation = 'none';                                 // measured where it ends up, not mid-way through opening (it used to jump)
      const w = Math.min(Math.max(r.width, 160), right - left - gap * 2);
      const below = bottom - r.bottom - gap - 4, above = r.top - top - gap - 4;
      const under = below >= 200 || below >= above;
      menu.style.width = w + 'px';
      list.style.maxHeight = Math.max(88, Math.min(280, under ? below : above)) + 'px';
      const h = menu.offsetHeight, rtl = getComputedStyle(el).direction === 'rtl';
      const x = Math.max(left + gap, Math.min(rtl ? r.right - w : r.left, right - w - gap));
      const y = Math.max(top + gap, Math.min(under ? r.bottom + 4 : r.top - h - 4, bottom - h - gap));
      // A page block with a transform (like its fade-in) becomes what "fixed" is measured from,
      // so check where the list really landed and take the difference off
      menu.style.left = x + 'px'; menu.style.top = y + 'px';
      const m = menu.getBoundingClientRect();
      menu.style.left = (2 * x - m.left) + 'px'; menu.style.top = (2 * y - m.top) + 'px';
      if (fresh) { fresh = false; menu.style.animation = ''; }       // opening plays once, in its place; following the field never replays it
    }
    // scrolling, rotating, the phone keyboard sliding in: at most once a frame
    let raf = 0, fresh = false;
    const soon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; place(); }); };
    const onMove = ev => { if (ev.target !== list) soon(); };
    function follow(on) {
      if (!typed) return;
      const fn = on ? 'addEventListener' : 'removeEventListener';
      window[fn]('scroll', onMove, { capture: true, passive: true });
      window[fn]('resize', soon);
      window.visualViewport?.[fn]('resize', soon);
      window.visualViewport?.[fn]('scroll', soon);
    }
    // typed: what's in the field when you leave it → the item it matches, or back to the last one
    function commit() {
      const q = norm(input.value.trim());
      const hit = !q ? null : all.find(i => [i.label, i.short, ...(i.keys || [])].some(k => k && norm(k) === q)) || (shown.length === 1 ? shown[0] : undefined);
      if (hit === undefined) return;
      const v = hit ? hit.value : '';
      if (v !== value) { value = v; o.onChange?.(value); }
    }
    function setActive(n, scroll = true) {
      active = n;
      list.querySelectorAll('.mss-pick-opt.active').forEach(x => x.classList.remove('active'));
      const li = n >= 0 ? list.querySelector(`[data-n="${n}"]`) : null;
      if (li) { li.classList.add('active'); input.setAttribute('aria-activedescendant', li.id); if (scroll) li.scrollIntoView({ block: 'nearest' }); }
      else input.removeAttribute('aria-activedescendant');
    }
    function open() {
      if (openOne && openOne !== api) openOne.close(false, true);
      el.classList.add('open'); ctl.setAttribute('aria-expanded', 'true');
      openOne = api;
      if (!typed) input.value = '';
      fresh = typed;
      follow(true);
      render();
      if (!typed) input.focus({ preventScroll: true });
    }
    function close(refocus, keepTyped) {
      if (!el.classList.contains('open')) return;
      if (typed) { if (keepTyped && typing) commit(); typing = false; paintValue(); }
      el.classList.remove('open'); ctl.setAttribute('aria-expanded', 'false');
      follow(false);
      if (openOne === api) openOne = null;
      if (refocus) ctl.focus({ preventScroll: true });
    }
    function pick(n) {
      const i = shown[n];
      if (!i) return;
      const changed = i.value !== value;
      value = i.value;
      close(!typed || !coarse());
      if (typed && coarse()) input.blur();                           // phone: the keyboard goes away with the list
      if (!changed) return;
      paintValue();
      o.onChange?.(value);
    }
    if (typed) {
      btn.addEventListener('click', ev => {
        const onField = ev.target === input;
        if (el.classList.contains('open')) { if (!onField) close(true, true); return; }
        open();
        if (onField) input.select();
        else if (!coarse()) { input.focus({ preventScroll: true }); input.select(); }
      });
    } else {
      btn.addEventListener('click', () => (el.classList.contains('open') ? close(true) : open()));
      btn.addEventListener('keydown', ev => { if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); open(); } });
    }
    input.addEventListener('input', () => { typing = typed; if (typed && !el.classList.contains('open')) open(); else render(); });
    input.addEventListener('keydown', ev => {
      if (typed && !el.classList.contains('open')) {                 // closed: arrows open it, Enter is the form's
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); open(); }
        return;
      }
      if (ev.key === 'ArrowDown') { ev.preventDefault(); if (shown.length) setActive(Math.min(active + 1, shown.length - 1)); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); if (shown.length) setActive(Math.max(active - 1, 0)); }
      else if (ev.key === 'Enter') { ev.preventDefault(); pick(active); }
      else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(true); }
      else if (ev.key === 'Tab') close(false, true);
    });
    list.addEventListener('mousedown', ev => ev.preventDefault());         // keep focus in the search box
    list.addEventListener('click', ev => { const li = ev.target.closest('.mss-pick-opt'); if (li) pick(+li.dataset.n); });
    paintValue();
    const api = { close, open, get value() { return value; }, set value(v) { value = v; paintValue(); }, el };
    el._picker = api;
    return api;
  }

  document.addEventListener('pointerdown', ev => { if (openOne && !openOne.el.contains(ev.target)) openOne.close(false, true); }, true);
  function closeOpen() { if (!openOne) return false; openOne.close(true); return true; }
  return { mount, closeOpen };
})();

/* ══════════════════════════════════════════
   CONFIRM DIALOG
   One card for every "are you sure?" (styles: §14 in style.css). Desktop / tablet: a 400px modal;
   narrow screens: a card at the bottom with a drag handle (drag it down = Cancel) and the main
   action on top. Focus starts on Cancel, so Enter never runs a red action by accident.
══════════════════════════════════════════ */
// danger (default true) → red main button + red icon tile; danger:false → MSF green
// (for actions that can be undone, like signing out or starting a rewatch).
// cancelText:null → a single-button notice (neutral tile; resolves true when dismissed).
// choices: [[value, label, hint]] → a pick-one list in the popup (the first picked); then it resolves to
// the picked value instead of true (false when cancelled)
function showConfirm({ title = 'Are you sure?', message = '', confirmText = 'Confirm', cancelText = 'Cancel', iconName = 'x', iconHTML = '', tone = '', danger = true, choices = null, altText = null, multi = false } = {}) {
  // multi: the choices are tick boxes ([value, label, hint, on]) and Save resolves the values ticked (an array)
  return new Promise((resolve) => {
    const overlay  = document.getElementById('confirmOverlay');
    if (!overlay) { resolve(window.confirm(message || title)); return; }
    const notice = cancelText == null;
    const card = overlay.querySelector('.confirm-card');

    const btnOk     = document.getElementById('confirmOk');
    const btnCancel = document.getElementById('confirmCancel');
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMsg').textContent   = message;
    document.getElementById('confirmIcon').innerHTML    = iconHTML || icon(iconName, 20);
    overlay.dataset.tone = tone;           // a one-off look (e.g. 'egg' — easter-egg.js)
    card.classList.toggle('is-danger', !notice && danger);
    card.classList.toggle('is-safe', !notice && !danger);
    btnOk.textContent = confirmText;
    btnOk.classList.toggle('is-safe', !danger);
    btnCancel.textContent = notice ? '' : cancelText;
    btnCancel.hidden = notice;
    // a third answer (altText) → resolves 'alt'; it sits on its own row under the other two
    const btnAlt = document.getElementById('confirmAlt');
    if (btnAlt) { btnAlt.hidden = !altText; btnAlt.textContent = altText || ''; btnAlt.parentElement.classList.toggle('has-alt', !!altText); }
    const box = document.getElementById('confirmChoices');
    let picked = choices?.[0]?.[0];
    const ticked = new Set(multi ? (choices || []).filter(c => c[3]).map(c => String(c[0])) : []);
    if (box) {
      box.hidden = !choices?.length;
      box.classList.toggle('is-multi', !!multi);
      box.setAttribute('role', multi ? 'group' : 'radiogroup');   // tick boxes are a group, not a radio group
      const on = (v, i) => multi ? ticked.has(String(v)) : !i;
      box.innerHTML = (choices || []).map(([v, label, hint], i) => `<button type="button" class="confirm-choice${on(v, i) ? ' on' : ''}" role="${multi ? 'checkbox' : 'radio'}" aria-checked="${on(v, i)}" data-v="${escHTML(v)}">
          <span class="confirm-choice-dot" aria-hidden="true">${multi ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' : ''}</span><span class="confirm-choice-l"><b>${escHTML(label)}</b>${hint ? `<small>${escHTML(hint)}</small>` : ''}</span></button>`).join('');
      box.onclick = ev => {
        const c = ev.target.closest('.confirm-choice'); if (!c) return;
        if (multi) {   // a tick box: on / off
          const v = c.dataset.v, now = !ticked.has(v);
          if (now) ticked.add(v); else ticked.delete(v);
          c.classList.toggle('on', now); c.setAttribute('aria-checked', String(now));
          return;
        }
        picked = c.dataset.v;
        box.querySelectorAll('.confirm-choice').forEach(x => { const on = x === c; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
      };
      // arrow keys move the pick, like any radio group
      box.onkeydown = ev => {
        const all = [...box.querySelectorAll('.confirm-choice')], i = all.indexOf(document.activeElement);
        if (i < 0 || !['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(ev.key)) return;
        ev.preventDefault();
        const next = all[(i + (ev.key === 'ArrowDown' || ev.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length];
        next.focus(); if (!multi) next.click();   // tick boxes: the arrows only move; Space / Enter ticks
      };
    }

    let closing = false;
    function done(val) {
      if (closing) return;
      closing = true;
      btnOk.removeEventListener('click', onOk);
      btnCancel.removeEventListener('click', onCancel);
      btnAlt?.removeEventListener('click', onAlt);
      overlay._mssClose = null;
      mssConfirmClose(overlay, () => resolve(val));
    }
    const onOk     = () => done(multi ? (choices || []).map(c => String(c[0])).filter(v => ticked.has(v)) : choices?.length ? picked : true);
    const onCancel = () => done(notice);
    const onAlt    = () => done('alt');
    btnAlt?.addEventListener('click', onAlt);
    btnOk.addEventListener('click', onOk);
    btnCancel.addEventListener('click', onCancel);
    if (!overlay._mssBound) { overlay._mssBound = true; overlay.addEventListener('click', ev => { if (ev.target === overlay) overlay._mssClose?.(); }); }
    overlay._mssClose = onCancel;          // backdrop, Esc, drag down
    mssConfirmOpen(overlay, { focus: notice ? btnOk : btnCancel });
  });
}
// Shared by showConfirm and the other confirms built on the same card (Drop):
// a confirm over an open popup gets the lighter scrim; on narrow screens the main action goes on
// top (in the page order too, so Tab follows what you see) and the card can be dragged down to cancel.
const MSS_CF_SHEET = '(max-width:559px)';
function mssConfirmOpen(overlay, o) {
  const card = overlay.querySelector('.confirm-card'), acts = card.querySelector('.confirm-actions');
  overlay.classList.remove('is-leaving');
  overlay.classList.toggle('is-over', !!MSSDialog.top() && MSSDialog.top() !== overlay);
  const ok = acts.querySelector('.confirm-ok');
  if (matchMedia(MSS_CF_SHEET).matches) acts.prepend(ok); else acts.append(ok);
  if (!card._mssDrag) { card._mssDrag = true; mssSheetDrag(card, () => overlay._mssClose?.()); }
  MSSDialog.open(overlay, o);
}
// Fades it out (120ms; the bottom card also slides 24px), then closes it and calls then()
function mssConfirmClose(overlay, then) {
  overlay.classList.add('is-leaving');
  setTimeout(() => {
    overlay.classList.remove('is-leaving');
    const card = overlay.querySelector('.confirm-card'); card.style.transform = '';
    MSSDialog.close(overlay);
    then?.();
  }, matchMedia(MSS_CF_SHEET).matches ? 180 : 120);
}
// Drag a bottom card down to dismiss it (narrow screens only). Buttons and fields keep their taps.
function mssSheetDrag(card, onDismiss) {
  let y0 = 0, t0 = 0, dy = 0, id = null, pts = [];
  card.addEventListener('pointerdown', ev => {
    if (!matchMedia(MSS_CF_SHEET).matches || ev.button > 0 || ev.target.closest('button, a, input, select, textarea, label')) return;
    id = ev.pointerId; y0 = ev.clientY; t0 = Date.now(); dy = 0; pts = [];
    card.setPointerCapture?.(id);
  });
  card.addEventListener('pointermove', ev => {
    if (ev.pointerId !== id) return;
    dy = Math.max(0, ev.clientY - y0);
    pts.push([dy, ev.timeStamp]); if (pts.length > 5) pts.shift();      // the last few moves: the speed at the moment of letting go
    if (dy > 4) { card.classList.add('is-dragging'); card.style.transform = `translateY(${dy}px)`; }
  });
  const end = ev => {
    if (ev.pointerId !== id) return;
    id = null;
    card.classList.remove('is-dragging');
    const a = pts[0], b = pts[pts.length - 1], v = a && b && b[1] > a[1] ? (b[0] - a[0]) / (b[1] - a[1]) : 0;   // px per ms, + is down
    if (dy > 80 || dy / Math.max(1, Date.now() - t0) > 0.6) {
      // motion pass (msf-v282): a flick keeps going at the speed it was let go with (touch only; the drag only runs on
      // narrow screens), so the card is thrown off rather than stopping dead and fading where the finger left it.
      // Only transform animates. A sheet with its own leaving animation (.lyr-sheet's lyrSink) overrides this, and that is fine.
      if (dy > 4 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        card.style.transition = 'transform .18s cubic-bezier(.2,.6,.4,1)';
        card.style.transform = `translateY(${Math.round(dy + Math.max(.5, Math.min(3, v)) * 180)}px)`;
        setTimeout(() => { card.style.transition = ''; }, 200);       // gone by then; the next drag follows the finger again
      }
      onDismiss(); return;
    }
    card.style.transition = 'transform .18s var(--layer-in)'; card.style.transform = '';
    setTimeout(() => { card.style.transition = ''; }, 200);
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
}

/* ══════════════════════════════════════════
   GUESTS — look around everything, sign up to do anything
   initPage / initPageGuest (nav.js) set window._navGuest for a signed-out
   visitor. Every action that saves something starts with
     if (mssGuestGate('like notes')) return;
   which shows "Sign up to like notes" (Create account / Sign in / Not now).
   Signing in from any Sign in link brings you back to the page you were on (mssAfterLogin).
══════════════════════════════════════════ */
function mssGuestGate(what) {
  if (!window._navGuest) return false;
  mssJoin(what);
  return true;
}
/* ── Empty states: one design for every "nothing here yet" (see the "Empty states" styles) ──
   mssEmpty({ art, title, text, perks:[…], actions:[{ label, icon, href | onclick, primary }], link:{ label, href }, compact, starter })
   art = a little line illustration in the theme's colours (MSS_ART); starter = 'movies' | 'tv' | 'anime' |
   'cartoons' | 'all' adds a row of popular titles to add in one tap (only where an empty page would leave
   you stuck — an empty Watchlist). mssArt(name) is just the picture, for older layouts (.fr-empty etc.). */
const MSS_ART = {
  watchlist: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="58" ry="7"/>
    <g transform="rotate(-8 70 60)"><rect class="i-fill" x="34" y="38" width="76" height="44" rx="6"/><rect class="i-line" x="34" y="38" width="76" height="44" rx="6" opacity=".5"/></g>
    <g class="bob"><path class="i-fill" d="M48 46h76v14a6 6 0 0 0 0 12v14H48V72a6 6 0 0 0 0-12z"/><path class="i-line" d="M48 46h76v14a6 6 0 0 0 0 12v14H48V72a6 6 0 0 0 0-12z"/>
    <path class="i-line" d="M100 50v32" stroke-dasharray="3 4" opacity=".6"/><path class="i-line" d="M60 60h28M60 70h18" opacity=".5"/>
    <path class="i-acc" d="M108 40v22l6-5 6 5V40"/></g></svg>`,
  watching: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="62" ry="7"/>
    <rect class="i-fill" x="34" y="24" width="92" height="62" rx="8"/><rect class="i-line" x="34" y="24" width="92" height="62" rx="8"/>
    <path class="i-line" d="M64 98h32M80 86v12"/><path class="i-line" d="M68 14l12 10 12-10"/>
    <g class="blink"><path class="i-acc" d="M72 46v16l13-8z"/></g>
    <circle class="i-dot" cx="118" cy="80" r="2"/></svg>`,
  watched: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="56" ry="7"/>
    <path class="i-line" d="M40 98h80"/><path class="i-line" d="M44 98V78M116 98V78"/>
    <g class="bob"><path class="i-fill" d="M64 30h32v16a16 16 0 0 1-32 0z"/><path class="i-gold" d="M64 30h32v16a16 16 0 0 1-32 0z"/>
    <path class="i-gold" d="M64 36h-8a8 8 0 0 0 8 12M96 36h8a8 8 0 0 1-8 12M80 62v12M70 78h20"/></g>
    <path class="i-line" d="M58 22l-4-5M102 22l4-5M80 18v-6" opacity=".6"/></svg>`,
  paused: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="54" ry="7"/>
    <g class="bob"><rect class="i-fill" x="58" y="18" width="44" height="80" rx="14"/><rect class="i-line" x="58" y="18" width="44" height="80" rx="14"/>
    <circle class="i-line" cx="80" cy="44" r="12"/><path class="i-acc" d="M76 39v10M84 39v10"/>
    <circle class="i-line" cx="70" cy="72" r="2.5"/><circle class="i-line" cx="90" cy="72" r="2.5"/><circle class="i-line" cx="80" cy="84" r="2.5"/></g>
    <text x="112" y="34" class="zz" font-family="Oswald" font-size="13" fill="var(--olive-light)">z</text><text x="120" y="24" class="zz d2" font-family="Oswald" font-size="10" fill="var(--olive-light)">z</text></svg>`,
  dropped: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="56" ry="7"/>
    <path class="i-fill" d="M56 44h48l-5 56H61z"/><path class="i-line" d="M56 44h48l-5 56H61z"/><path class="i-line" d="M50 44h60M70 44v-6h20v6"/>
    <path class="i-line" d="M72 56v34M88 56v34" opacity=".55"/>
    <g class="bob"><path class="i-acc" d="M104 22c8 2 12 8 10 16"/><circle class="i-dot" cx="114" cy="40" r="2.4"/></g></svg>`,
  search: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="56" ry="7"/>
    <rect class="i-fill" x="30" y="34" width="70" height="44" rx="5"/><rect class="i-line" x="30" y="34" width="70" height="44" rx="5"/>
    <path class="i-line" d="M30 44h70M30 68h70M40 34v10M52 34v10M64 34v10M76 34v10M88 34v10M40 68v10M52 68v10M64 68v10M76 68v10M88 68v10" opacity=".6"/>
    <g class="bob"><circle class="i-fill" cx="104" cy="56" r="20"/><circle class="i-acc" cx="104" cy="56" r="20"/><path class="i-acc" d="M118 70l14 14"/>
    <path class="i-line" d="M97 52q7-6 14 0"/><circle cx="99" cy="60" r="1.6" fill="currentColor"/><circle cx="109" cy="60" r="1.6" fill="currentColor"/></g></svg>`,
  filter: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="56" ry="7"/>
    <path class="i-fill" d="M42 26h76l-28 34v28l-20 10V60z"/><path class="i-line" d="M42 26h76l-28 34v28l-20 10V60z"/>
    <g class="bob"><circle class="i-acc" cx="58" cy="16" r="5"/><circle class="i-acc" cx="80" cy="12" r="5"/><circle class="i-acc" cx="102" cy="16" r="5"/></g></svg>`,
  friends: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="62" ry="7"/>
    <path class="i-fill" d="M32 52h40v40H32z"/><path class="i-line" d="M32 92V56a6 6 0 0 1 6-6h28a6 6 0 0 1 6 6v36M28 76h48M34 92v8M70 92v8"/>
    <path class="i-line" d="M88 92V56a6 6 0 0 1 6-6h28a6 6 0 0 1 6 6v36M84 76h48M90 92v8M126 92v8" opacity=".55" stroke-dasharray="4 5"/>
    <g class="bob"><path class="i-acc" d="M52 40a8 8 0 1 0 0-.1M40 50c2-6 22-6 24 0"/></g>
    <path class="i-acc" d="M106 30c-3-5-11-1-7 5l7 7 7-7c4-6-4-10-7-5z"/></svg>`,
  notes: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="54" ry="7"/>
    <rect class="i-fill" x="48" y="20" width="58" height="78" rx="6"/><rect class="i-line" x="48" y="20" width="58" height="78" rx="6"/>
    <path class="i-line" d="M58 38h38M58 50h30" opacity=".55"/><path class="i-acc" d="M58 62h8" />
    <g class="bob"><path class="i-line" d="M100 86l20-36 8 4-20 36-10 4z"/><path class="i-acc" d="M116 58l8 4"/></g></svg>`,
  lists: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="58" ry="7"/>
    <rect class="i-fill" x="40" y="22" width="80" height="76" rx="8"/><rect class="i-line" x="40" y="22" width="80" height="76" rx="8"/>
    <text x="50" y="45" font-family="Oswald" font-size="13" fill="var(--olive-light)">1</text><text x="50" y="65" font-family="Oswald" font-size="13" fill="currentColor" opacity=".55">2</text><text x="50" y="85" font-family="Oswald" font-size="13" fill="currentColor" opacity=".55">3</text>
    <path class="i-acc" d="M64 40h36"/><path class="i-line" d="M64 60h28M64 80h20" opacity=".45" stroke-dasharray="3 5"/>
    <g class="bob"><circle class="i-soft" cx="118" cy="26" r="11"/><path class="i-acc" d="M118 20v12M112 26h12"/></g></svg>`,
  inbox: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="54" ry="7"/>
    <path class="i-line" d="M80 98V66"/><path class="i-fill" d="M50 38h50a14 14 0 0 1 14 14v18H50z"/><path class="i-line" d="M64 38h36a14 14 0 0 1 14 14v18H50V52a14 14 0 0 1 14-14 14 14 0 0 1 14 14v18"/>
    <g class="bob" style="animation-duration:2.4s"><path class="i-acc" d="M114 52V30h12v8h-12"/></g>
    <path class="i-line" d="M30 30q8-6 14 0" opacity=".45"/><circle class="i-dot" cx="38" cy="22" r="2"/></svg>`,
  bell: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="52" ry="7"/>
    <g class="bob"><path class="i-fill" d="M58 80V58a22 22 0 0 1 44 0v22l6 8H52z"/><path class="i-line" d="M58 80V58a22 22 0 0 1 44 0v22l6 8H52z"/>
    <path class="i-line" d="M72 96a8 8 0 0 0 16 0"/><path class="i-line" d="M70 60q4 3 8 0M84 60q4 3 8 0"/></g>
    <text x="108" y="38" class="zz" font-family="Oswald" font-size="14" fill="var(--olive-light)">z</text><text x="118" y="26" class="zz d2" font-family="Oswald" font-size="11" fill="var(--olive-light)">z</text></svg>`,
  episodes: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="60" ry="7"/>
    <path class="i-line" d="M30 94h100M30 94V26" opacity=".6"/>
    <rect class="i-fill" x="40" y="74" width="12" height="20" rx="3"/><rect class="i-line" x="40" y="74" width="12" height="20" rx="3" stroke-dasharray="3 4"/>
    <rect class="i-line" x="60" y="62" width="12" height="32" rx="3" stroke-dasharray="3 4"/><rect class="i-line" x="80" y="68" width="12" height="26" rx="3" stroke-dasharray="3 4"/>
    <g class="bob"><rect class="i-soft" x="100" y="46" width="12" height="48" rx="3"/><rect class="i-acc" x="100" y="46" width="12" height="48" rx="3"/><path class="i-gold" d="M106 30l2.4 5 5.4.6-4 3.7 1.1 5.3-4.9-2.7-4.9 2.7 1.1-5.3-4-3.7 5.4-.6z"/></g></svg>`,
  popcorn: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="56" ry="7"/>
    <path class="i-fill" d="M56 50h48l-7 50H63z"/><path class="i-line" d="M56 50h48l-7 50H63z"/><path class="i-acc" d="M70 50l3 50M90 50l-3 50"/>
    <g class="bob"><path class="i-line" d="M56 50a9 9 0 0 1 8-12 10 10 0 0 1 16-6 10 10 0 0 1 16 6 9 9 0 0 1 8 12"/>
    <circle class="i-line" cx="112" cy="30" r="5"/><circle class="i-line" cx="46" cy="36" r="4"/></g></svg>`,
  poll: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="58" ry="7"/>
    <rect class="i-fill" x="36" y="22" width="88" height="76" rx="10"/><rect class="i-line" x="36" y="22" width="88" height="76" rx="10"/>
    <rect class="i-line" x="48" y="36" width="64" height="12" rx="6" opacity=".5"/><rect class="i-line" x="48" y="56" width="64" height="12" rx="6" opacity=".5"/><rect class="i-line" x="48" y="76" width="64" height="12" rx="6" opacity=".5"/>
    <g class="bob"><rect class="i-soft" x="48" y="56" width="40" height="12" rx="6"/><path class="i-acc" d="M48 62h38"/><path class="i-acc" d="M120 30l4 4 8-9"/></g></svg>`,
  chat: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="58" ry="7"/>
    <path class="i-fill" d="M34 30h60a8 8 0 0 1 8 8v28a8 8 0 0 1-8 8H58l-14 12V74H34a8 8 0 0 1-8-8V38a8 8 0 0 1 8-8z"/><path class="i-line" d="M34 30h60a8 8 0 0 1 8 8v28a8 8 0 0 1-8 8H58l-14 12V74H34a8 8 0 0 1-8-8V38a8 8 0 0 1 8-8z"/>
    <g class="bob"><path class="i-acc" d="M112 46h18a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6h-6v10l-10-10h-2a6 6 0 0 1-6-6V52a6 6 0 0 1 6-6z"/></g>
    <circle cx="50" cy="52" r="2.6" fill="currentColor"/><circle cx="64" cy="52" r="2.6" fill="currentColor"/><circle cx="78" cy="52" r="2.6" fill="currentColor" class="blink"/></svg>`,
  compare: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="60" ry="7"/>
    <rect class="i-fill" x="30" y="28" width="40" height="60" rx="6"/><rect class="i-line" x="30" y="28" width="40" height="60" rx="6"/>
    <rect class="i-fill" x="90" y="28" width="40" height="60" rx="6"/><rect class="i-line" x="90" y="28" width="40" height="60" rx="6" stroke-dasharray="4 5" opacity=".7"/>
    <g class="bob"><circle class="i-soft" cx="80" cy="58" r="12"/><path class="i-acc" d="M74 54h12l-3-3M86 62H74l3 3"/></g></svg>`,
  blend: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="56" ry="7"/>
    <circle class="i-fill" cx="64" cy="58" r="28"/><circle class="i-line" cx="64" cy="58" r="28"/>
    <g class="bob"><circle class="i-soft" cx="96" cy="58" r="28"/><circle class="i-acc" cx="96" cy="58" r="28"/></g>
    <path class="i-gold" d="M80 50l2 4 4.4.5-3.2 3 .9 4.3L80 59.6l-4.1 2.2.9-4.3-3.2-3 4.4-.5z"/></svg>`,
  medal: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="50" ry="7"/>
    <path class="i-line" d="M62 14l14 34M98 14 84 48" opacity=".7"/><path class="i-acc" d="M70 14l10 24 10-24"/>
    <g class="bob"><circle class="i-fill" cx="80" cy="70" r="24"/><circle class="i-gold" cx="80" cy="70" r="24"/><circle class="i-gold" cx="80" cy="70" r="16" opacity=".55"/>
    <path class="i-gold" d="M80 60l3 6.2 6.8.9-5 4.7 1.2 6.7L80 75.3l-6 3.2 1.2-6.7-5-4.7 6.8-.9z"/></g>
    <path class="i-line" d="M116 40l4-4M122 52h6M42 40l-4-4M32 52h6" opacity=".5"/></svg>`,
  podium: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="62" ry="7"/>
    <rect class="i-fill" x="62" y="58" width="36" height="42" rx="3"/><rect class="i-line" x="62" y="58" width="36" height="42" rx="3"/>
    <rect class="i-fill" x="26" y="72" width="36" height="28" rx="3"/><rect class="i-line" x="26" y="72" width="36" height="28" rx="3"/>
    <rect class="i-fill" x="98" y="80" width="36" height="20" rx="3"/><rect class="i-line" x="98" y="80" width="36" height="20" rx="3"/>
    <text x="80" y="86" text-anchor="middle" font-family="Oswald" font-size="14" fill="currentColor" opacity=".6">1</text>
    <text x="44" y="92" text-anchor="middle" font-family="Oswald" font-size="12" fill="currentColor" opacity=".5">2</text>
    <text x="116" y="96" text-anchor="middle" font-family="Oswald" font-size="11" fill="currentColor" opacity=".5">3</text>
    <g class="bob"><circle class="i-gold" cx="80" cy="40" r="9"/><path class="i-gold" d="M80 36v8"/></g>
    <circle class="i-silver" cx="44" cy="58" r="7"/><circle class="i-bronze" cx="116" cy="68" r="6"/></svg>`,
  person: `<svg viewBox="0 0 160 120"><ellipse class="i-ground" cx="80" cy="106" rx="54" ry="7"/>
    <rect class="i-fill" x="50" y="18" width="60" height="80" rx="8"/><rect class="i-line" x="50" y="18" width="60" height="80" rx="8"/>
    <g class="bob"><circle class="i-acc" cx="80" cy="48" r="11"/><path class="i-acc" d="M62 80c3-12 33-12 36 0"/></g></svg>`,
};
const mssArt = (name, cls = '') => MSS_ART[name] ? `<div class="mss-es-art${cls ? ' ' + cls : ''}" aria-hidden="true">${MSS_ART[name]}</div>` : '';
function mssEmpty(o = {}) {
  const act = a => {
    const inner = `${a.icon ? icon(a.icon, 15) : ''}<span>${escHTML(a.label)}</span>`, cls = `mss-es-btn${a.primary ? ' primary' : ''}`;
    return a.href ? `<a class="${cls}" href="${escHTML(a.href)}">${inner}</a>`
      : `<button type="button" class="${cls}" onclick="${escHTML(a.onclick || '')}">${inner}</button>`;
  };
  const acts = (o.actions || []).filter(Boolean);
  return `<div class="mss-es${o.compact ? ' compact' : ''}${o.cls ? ' ' + o.cls : ''}">
    ${mssArt(o.art)}
    ${o.title ? `<div class="mss-es-title">${o.titleHTML || escHTML(o.title)}</div>` : ''}
    ${o.text || o.textHTML ? `<div class="mss-es-text">${o.textHTML || escHTML(o.text)}</div>` : ''}
    ${o.perks ? `<ul class="mss-es-perks">${o.perks.map(p => `<li>${icon('check', 15)}<span>${escHTML(p)}</span></li>`).join('')}</ul>` : ''}
    ${acts.length ? `<div class="mss-es-acts">${acts.map(act).join('')}</div>` : ''}
    ${o.link ? `<a class="mss-es-link" href="${escHTML(o.link.href)}">${escHTML(o.link.label)}</a>` : ''}
    ${o.starter ? MSSStarter.slot(o.starter) : ''}
  </div>`;
}

/* What a signed-out visitor sees instead of a page that needs an account: what the page is for, with a
   little humour, so someone new can decide it's worth joining. One entry per page, one design. */
const MSS_GUEST = {
  diary: { art: 'episodes', title: 'When did you watch that, again?', text: 'Your Diary keeps every movie and episode on the day you watched it, rewatches included. Only you can see it.',
    perks: ['Every watch on a calendar, by day, week, month or year', 'Rewatches and how your rating changed', 'Find the day you watched anything'] },
  movies: { art: 'popcorn', title: '“I’ll remember that movie.” You won’t.', text: 'Save everything you mean to watch, and answer “what should we watch tonight?” in under an hour.', starter: 'movies',
    perks: ['A watchlist that never forgets a recommendation', 'Rate what you finish and rank your favourites', 'Pick for Me decides when nobody else can'] },
  tv: { art: 'watching', title: 'Wait, which episode were we on?', text: 'Track every show down to the episode, so that question never starts another argument on the sofa.', starter: 'tv',
    perks: ['Tick off episodes as you go', 'Rate episodes and see each season’s best and worst', 'Get a heads-up on new releases'] },
  anime: { art: 'episodes', title: '1,000 episodes won’t track themselves', text: 'Long runners, seasonal hits and that one series you swear you’ll finish. All in one place.', starter: 'anime',
    perks: ['Anime movies and shows, side by side', 'Pick up exactly where you left off', 'Rank your favourites, then defend them'] },
  cartoons: { art: 'watchlist', title: 'Cartoons are serious business', text: 'No judgment here. Saturday mornings deserve a proper record too.', starter: 'cartoons',
    perks: ['Cartoon movies and shows, side by side', 'Rewatches count. Obviously.', 'Rate them like the classics they are'] },
  library: { art: 'watchlist', title: 'Your whole watching life, on one page', text: 'Movies, shows, anime and cartoons in one folio. Way better than that note on your phone from 2019.', starter: 'all',
    perks: ['See what you’re watching, finished, paused or dropped', 'Search and filter everything you’ve ever added', 'Your stats build up as you go'] },
  ratings: { art: 'medal', title: 'You already have opinions. Give them numbers.', text: 'Rate everything you finish and see exactly how harsh you really are.',
    perks: ['Your ratings, sorted and filtered your way', 'See TMDB’s score beside yours', 'Discover how often you hand out a Masterpiece'] },
  episodes: { art: 'episodes', title: 'Was that finale really that bad?', text: 'Rate every episode and see the whole show on one chart. Now you’ll have proof.',
    perks: ['Score episodes one by one, or all in a run', 'Spot a season’s best and worst at a glance', 'Compare your scores with TMDB’s'] },
  profile: { art: 'person', title: 'This could be your folio', text: 'Your stats, favourites and top picks on one page. Like a CV, but for everything you watched instead of working.',
    perks: ['Show off your favourites', 'Watch your stats grow', 'Share it with friends'] },
  cabinet: { art: 'medal', title: 'Finally, medals for watching TV', text: 'Hit milestones, win challenges and fill your cabinet. All that sofa time was training.',
    perks: ['Earn medals as you watch', 'Win gold in challenges with friends', 'Display them on your profile'] },
  export: { art: 'inbox', title: 'Your taste, ready to take anywhere', text: 'All that watching deserves more than a screenshot.',
    perks: ['Export as a PDF, image or spreadsheet', 'Keep a backup of your library', 'It’s your data, take it with you'] },
  activity: { art: 'friends', title: 'See what your friends are really watching', text: 'Their ratings, their finishes and their questionable choices, all in one feed.',
    perks: ['A live feed of what friends watch and rate', 'React and join the conversation', 'Find your next show from people you trust'] },
  compare: { art: 'compare', title: 'Find out who has the bad taste', text: 'Line your taste up against a friend’s, side by side. No more guessing who’s wrong.',
    perks: ['See what you both loved', 'Find where you completely disagree', 'Settle it with actual numbers'] },
  blend: { art: 'blend', title: 'Pick something you’ll both actually like', text: 'Blend mixes two folios into picks for you both. Fewer “anything but that” moments.',
    perks: ['Picks based on both your tastes', 'Works with any friend', 'Saves about 45 minutes of scrolling'] },
  'movie-night': { art: 'popcorn', title: 'Stop scrolling, start watching', text: 'Invite friends, suggest titles and settle on one before the snacks run out.',
    perks: ['Pick a date and invite your friends', 'Everyone suggests and votes', 'No more “I don’t mind, you choose”'] },
  challenges: { art: 'podium', title: 'Competitive watching is a sport now', text: 'Race your friends to a watching goal. 1st gets gold, 2nd gets silver, and everyone else gets to try again.',
    perks: ['Set a goal and a finish line', 'Follow the race as it happens', 'Win medals for your cabinet'] },
  polls: { art: 'poll', title: 'Let democracy pick tonight’s movie', text: 'Ask your followers, or everyone, what to watch next. Then blame them if it’s bad.',
    perks: ['Ask your followers or the whole site', 'Vote on what others should watch', 'Never be responsible for a bad pick again'] },
  'episode-chat': { art: 'chat', title: 'Talk about it, spoiler-free', text: 'A chat only unlocks once you’ve reached that episode, so the friend three seasons ahead stays harmless.',
    perks: ['One chat for every episode', 'Unlocks with your progress, no rating needed', 'Finally, somewhere to say “WHAT was that ending?”'] },
  messages: { art: 'inbox', title: 'Your friends need to hear about this show', text: 'Private chats about what you’re watching, with every recommendation one tap from your watchlist.',
    perks: ['Chat with friends one to one', 'Send titles and lists right in the chat', 'Open a recommendation in one tap'] },
  notifications: { art: 'bell', title: 'Nothing to report, because you’re not here yet', text: 'Join, and this fills up with new releases, likes, replies and friends who want your opinion.',
    perks: ['New releases from your watchlist', 'Likes and replies on your reviews', 'Friends, followers and list invites'] },
};
function mssGuestEmpty(page) {
  return mssEmpty({ ...MSS_GUEST[page], cls: 'mss-es-guest fade-up', actions: [
    { label: 'Get Started', href: 'login.html#signup', primary: true },
    { label: 'Log In', href: 'login.html' },
  ] });
}

/* Starter titles under an empty Watchlist: what's popular right now in this category (Movies → popular
   movies, Anime → popular anime …; Library → the top one from each). Asked for only when that empty state
   shows, from lists the whole site shares (one TMDB call per category every 6 hours, kept on the device),
   so it never slows anything else down. Titles already in your library are skipped (the page says which: mssStarterSkip()). + adds it (the usual
   Add to Library popup, in the right category); the poster opens the title page. */
const MSSStarter = (() => {
  const SRC = {
    movies:   ['movie', '/movie/popular?language=en-US&page=1'],
    tv:       ['tv', '/tv/popular?language=en-US&page=1'],
    anime:    ['tv', '/discover/tv?language=en-US&page=1&sort_by=popularity.desc&with_genres=16&with_original_language=ja'],
    cartoons: ['tv', '/discover/tv?language=en-US&page=1&sort_by=popularity.desc&with_genres=16&with_original_language=en'],
  };
  const LABEL = { movies: 'movies', tv: 'shows', anime: 'anime', cartoons: 'cartoons' };
  const items = {};                                 // the shown titles, by slot id
  let n = 0;
  // starter = a category, or { cat, open: 'episodes', label } to show posters that open somewhere else (no +)
  const modes = {};
  function slot(starter) {
    const id = 'mssStart' + (++n), o = typeof starter === 'object' ? starter : { cat: starter }, cat = o.cat;
    modes[id] = o;
    setTimeout(() => fill(id, cat), 0);
    return `<div class="mss-es-start" id="${id}" hidden>
      <div class="mss-es-start-h">${o.label ? escHTML(o.label) : `${cat === 'all' ? 'Popular right now' : `Popular ${LABEL[cat] || 'titles'} right now`} · tap + to add`}</div>
      <div class="mss-es-start-row"></div></div>`;
  }
  async function top(cat) {
    const [type, path] = SRC[cat];
    const get = typeof tmdbFetch === 'function' ? u => tmdbFetch(u) : u => fetch(u);
    const res = await get(`${SUPABASE_URL}/functions/v1/tmdb${path}`);
    if (!res.ok) throw res;
    return ((await res.json()).results || []).filter(r => r.poster_path)
      .map(r => ({ tmdb_id: r.id, media_type: type, cat, title: r.title || r.name, year: (r.release_date || r.first_air_date || '').slice(0, 4), poster_path: r.poster_path }));
  }
  async function fill(id, cat) {
    const box = document.getElementById(id);
    if (!box) return;
    try {
      const own = new Set((typeof mssStarterSkip === 'function' ? mssStarterSkip() || [] : []).map(e => `${e.tmdb_type || ''}:${e.tmdb_id}`));
      const fresh = r => !own.has(`${r.media_type}:${r.tmdb_id}`);
      let list;
      if (cat === 'all') {
        const per = await Promise.all(Object.keys(SRC).map(c => top(c).catch(() => [])));
        const seen = new Set();
        list = per.map(l => l.find(r => fresh(r) && !seen.has(r.tmdb_id) && seen.add(r.tmdb_id))).filter(Boolean);
      } else list = (await top(cat)).filter(fresh).slice(0, 4);
      if (!list.length || !document.getElementById(id)) return;
      items[id] = list;
      const eps = modes[id]?.open === 'episodes';
      box.querySelector('.mss-es-start-row').innerHTML = list.map((r, i) => `<div class="mss-es-start-item">
        <div class="mss-es-start-pic"><a class="mss-es-start-poster" href="${eps ? `episodes.html?show=${r.tmdb_id}` : `title.html?type=${r.media_type}&id=${r.tmdb_id}`}" title="${escHTML(r.title)}">
          <img src="https://image.tmdb.org/t/p/w342${escHTML(r.poster_path)}" alt="${escHTML(r.title)}" loading="lazy"></a>
          ${eps ? '' : `<button type="button" class="mss-es-start-add" onclick="MSSStarter.add('${id}', ${i})" aria-label="Add ${escHTML(r.title)}">${icon('plus', 14)}</button>`}</div>
        <span class="mss-es-start-name" translate="no" aria-hidden="true">${escHTML(r.title)}</span></div>`).join('');
      box.hidden = false;
    } catch (err) { console.warn('Starter titles:', err); }
  }
  function add(id, i) {
    const r = items[id]?.[i];
    if (!r) return;
    if (typeof MSSInfo === 'undefined' || !MSSInfo.addToLibrary) { location.href = `title.html?type=${r.media_type}&id=${r.tmdb_id}`; return; }
    MSSInfo.addToLibrary({ tmdb_id: r.tmdb_id, media_type: r.media_type, title: r.title, year: r.year, cat: r.cat,
      poster_url: 'https://image.tmdb.org/t/p/w500' + r.poster_path },
      { onAdded: entry => { if (entry) document.dispatchEvent(new CustomEvent('mss:library-changed', { detail: { entry } })); } });
  }
  return { slot, add };
})();

/* ── Input masks: fields that fix themselves as you type. Put data-mask on an input:
     username — lowercase letters, numbers and _ (a pasted "@name" loses the @), up to the field's maxlength
     email    — no spaces
     int      — digits only (years, days, goals…)
     rating   — 0–10, one decimal ("8,5" → "8.5", "12" → "10")
   Number fields without a step (seasons, episodes, minutes…) also refuse e / + / - / . keys.
   This runs before the field's own handlers, so they always see the tidied value. ── */
const MSSMask = {
  username: (v, max) => v.replace(/^@+/, '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, max > 0 ? max : 40),
  email: v => v.replace(/\s+/g, ''),
  int: (v, max) => v.replace(/\D/g, '').slice(0, max > 0 ? max : 12),
  rating: v => {
    v = v.replace(/,/g, '.').replace(/[^\d.]/g, '').replace(/^(\d*\.\d?).*$/, '$1').replace(/^0+(\d)/, '$1');
    const m = v.match(/^\d{0,2}(\.\d?)?/); v = m ? m[0] : '';
    return parseFloat(v) > 10 ? '10' : v;
  },
};
document.addEventListener('input', e => {
  const el = e.target, fn = el?.dataset && MSSMask[el.dataset.mask];
  if (!fn) return;
  const v = fn(el.value, el.maxLength);
  if (v === el.value) return;
  let pos = null;
  try { pos = el.selectionStart - (el.value.length - v.length); } catch {}
  el.value = v;
  try { if (pos != null) el.setSelectionRange(Math.max(0, pos), Math.max(0, pos)); } catch { /* email fields can't */ }
}, true);
document.addEventListener('keydown', e => {
  const el = e.target;
  if (el?.type === 'number' && !el.step && !e.ctrlKey && !e.metaKey && ['e', 'E', '+', '-', '.', ','].includes(e.key)) e.preventDefault();
}, true);

/* Search-as-you-type: wait this long after the last key before asking TMDB, so "Avengers" is one
   search, not eight. Every TMDB search box uses it (Enter searches straight away where there's a box
   to press it in); searches also need 2+ characters, and answers to older searches are dropped. */
const MSS_SEARCH_MS = 300;

/* ══════════════════════════════════════════
   PASSWORDS — MSSPass: the one rule (8–64 characters) and the live guide under a new-password field
   (sign-up, reset and Settings). MSSPass.mount(boxId, inputId, names?) fills the box with a strength
   bar + word, a counter that only shows near the limit, and a checklist that ticks off as you type.
   names() → words the password shouldn't contain (username, email name) — caps it at "Weak".
   MSSPass.mount(boxId, inputId, names, { compact: true }) → the same rules as one line: a bar and a
   sentence naming the next thing to add ("Good. Add a number or symbol.") — the sign-up form.
   Only the length is enforced (MSSPass.error(p)); the rest is advice. Styles: "Password guide".
══════════════════════════════════════════ */
const MSSPass = (() => {
  const MIN = 8, MAX = 64, NEAR = 10;
  const error = p => p.length < MIN || p.length > MAX ? `Your password needs to be ${MIN}–${MAX} characters.` : '';
  function score(p, names = []) {
    const low = p.toLowerCase();
    const has = { len: p.length >= MIN && p.length <= MAX, case: /[a-z]/.test(p) && /[A-Z]/.test(p), num: /\d|[^A-Za-z0-9]/.test(p), long: p.length >= 12 };
    const named = names.map(n => (n || '').trim().toLowerCase()).some(n => n.length >= 3 && low.includes(n));
    const extras = has.case + has.num + has.long;            // valid → Fair (0–1 extras), Good (2), Strong (all 3)
    let s = !p ? 0 : !has.len ? 1 : 2 + (extras >= 2) + (extras >= 3);
    if (named && s > 2) s = 2;
    return { s, has, named, word: ['Password strength', 'Too short', named ? 'Weak' : 'Fair', 'Good', 'Strong'][s] };
  }
  // compact: one line — a bar and one sentence with the next thing to add (sign-up); same rules
  const NEXT = { case: 'Add upper and lowercase letters.', num: 'Add a number or symbol.', long: '12 or more characters makes it stronger.' };
  function line(p, r) {
    if (!p) return `${MIN}–${MAX} characters.`;
    if (!r.has.len) return p.length < MIN ? `Too short. Use at least ${MIN} characters.` : `Too long. ${MAX} characters at most.`;
    if (r.named) return 'Weak. Leave your username or email out of it.';
    const next = ['case', 'num', 'long'].find(k => !r.has[k]);
    return `${r.word}.${next ? ' ' + NEXT[next] : ''}`;
  }
  function mount(boxId, inputId, names, o = {}) {
    const box = document.getElementById(boxId), input = document.getElementById(inputId);
    if (!box || !input) return () => {};
    input.maxLength = MAX;
    input.setAttribute('aria-describedby', boxId + 'Rules');
    box.classList.add('mss-pw');
    if (o.compact) {
      box.classList.add('is-compact');
      box.innerHTML = `<span class="mss-pw-bar" aria-hidden="true"><i></i></span><span class="mss-pw-line" id="${boxId}Rules" aria-live="polite"></span>`;
      const say = box.querySelector('.mss-pw-line');
      const update = () => { const p = input.value, r = score(p, names ? names() : []); box.dataset.s = r.s; say.textContent = line(p, r); };
      input.addEventListener('input', update);
      update();
      return update;
    }
    box.innerHTML = `<div class="mss-pw-meter" data-s="0" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="mss-pw-row"><span class="mss-pw-word" aria-live="polite">Password strength</span><span class="mss-pw-count" hidden></span></div>
      <ul class="mss-pw-rules" id="${boxId}Rules">
        <li data-r="len"><i aria-hidden="true"></i>${MIN}–${MAX} characters <em>Required</em></li>
        <li data-r="case"><i aria-hidden="true"></i>Upper and lowercase letters</li>
        <li data-r="num"><i aria-hidden="true"></i>At least one number or symbol</li>
        <li data-r="long"><i aria-hidden="true"></i>12 or more characters for extra strength</li>
        ${names ? '<li data-r="name"><i aria-hidden="true"></i>Avoid using your username or email in it</li>' : ''}
      </ul>`;
    const meter = box.querySelector('.mss-pw-meter'), word = box.querySelector('.mss-pw-word'), count = box.querySelector('.mss-pw-count');
    const update = () => {
      const p = input.value, r = score(p, names ? names() : []);
      meter.dataset.s = r.s; word.textContent = r.word; box.dataset.s = r.s;
      count.hidden = p.length < MAX - NEAR;                   // only once you're near the limit
      count.textContent = `${p.length} / ${MAX}`;
      box.querySelectorAll('li[data-r]').forEach(li => {
        const k = li.dataset.r;
        li.classList.toggle('ok', k !== 'name' && !!r.has[k]);
        li.classList.toggle('warn', k === 'len' ? p.length > 0 && !r.has.len : k === 'name' && r.named);
      });
    };
    input.addEventListener('input', update);
    update();
    return update;
  }
  return { MIN, MAX, error, score, mount };
})();

/* ══════════════════════════════════════════
   JOIN — the way in for a guest (owner, 19 Nov 2026): a side panel on a computer, a sheet that slides up
   on a phone (drag it down, tap outside or Esc to close). Never a pop-up in the middle of the page.
     mssJoin('like notes')        → "Sign up to like notes" (any action that needs an account — mssGuestGate)
     mssJoin({ topic, href })     → a part of MSF that needs an account (MSS_JOIN_PAGES: Diary, the social
                                    pages, Medals, Export, Settings); href = the page that was picked, so it's marked
   Create account / Sign in remember this page, so you come back to it (like every Sign in link).
══════════════════════════════════════════ */
// The pages a guest can't open, and which explanation each one gets (nav.js sends their links here)
const MSS_JOIN_PAGES = { 'diary.html': 'diary', 'activity.html': 'social', 'compare.html': 'social', 'blend.html': 'social', 'movie-night.html': 'social',
  'challenges.html': 'social', 'polls.html': 'social', 'episode-chat.html': 'social', 'messages.html': 'social', 'cabinet.html': 'medals', 'export.html': 'export', 'export-studio.html': 'export',
  'settings.html': 'settings', 'notifications.html': 'social' };
const MSS_JOIN = {
  diary: { eyebrow: 'Library · Diary', art: 'episodes', ...MSS_GUEST.diary },
  social: { eyebrow: 'Social', art: 'friends', title: 'Better with friends',
    text: 'Friends is open to everyone: search people and look around their profiles. Everything else here is for members.',
    rows: [['activity', 'activity.html', 'Activity', 'What friends just watched and rated'], ['compare', 'compare.html', 'Compare', 'Your taste side by side, scores and all'],
      ['shuffle', 'blend.html', 'Blend', 'Picks you’ll both actually like'], ['film', 'movie-night.html', 'Movie Night', 'Invite friends, vote, settle on one'],
      ['trophy', 'challenges.html', 'Challenges', 'Race to a watching goal for a medal'], ['poll', 'polls.html', 'Polls', 'Let everyone pick tonight’s movie'],
      ['comment', 'episode-chat.html', 'Episode Chat', 'Talk about an episode, spoiler-free'], ['inbox', 'messages.html', 'Messages', 'Chats and recommendations'],
      ['bell', 'notifications.html', 'Notifications', 'New releases, likes and replies']] },
  medals: { eyebrow: 'You · Medals', ...MSS_GUEST.cabinet },
  export: { eyebrow: 'You · Export', ...MSS_GUEST.export },
  settings: { eyebrow: 'Settings', art: 'person', title: 'Settings come with your folio', text: 'Your profile, privacy, notifications and how MSF looks for you. The Light / Dark switch in the footer works for everyone.',
    perks: ['Choose who sees your profile', 'Pick the notifications you want', 'Your folio follows you to every device'] },
  action: { eyebrow: 'Free account', art: 'watchlist', text: 'It’s free: track what you watch, rate it, write reviews, make lists and join the conversation.',
    perks: ['Track movies, shows, anime and cartoons', 'Rate every episode and see your stats', 'No ads, and your data is never sold'] },
};
function _mssJoinBody(J, href) {
  const rows = J.rows ? `<ul class="jn-rows">${J.rows.map(([ic, h, label, line]) => `<li class="jn-row${h === href ? ' is-picked' : ''}"${h === href ? ' aria-current="true"' : ''}>
      <span class="jn-row-ic" aria-hidden="true">${icon(ic, 17)}</span><span class="jn-row-tx"><b>${label}${h === href ? '<span class="jn-row-tag">You picked this</span>' : ''}</b><small>${line}</small></span></li>`).join('')}</ul>` : '';
  return `<div class="jn"><div class="shp-posters jn-posters" aria-hidden="true">${mssArt(J.art, 'jn-art')}</div>
      ${J.rows ? '' : `<p class="jn-p">${escHTML(J.text)}</p>`}
      ${J.rows ? `<p class="jn-p">${escHTML(J.text)}</p>${rows}` : ''}
      ${J.perks ? `<ul class="mss-es-perks jn-perks">${J.perks.map(x => `<li>${icon('check', 15)}<span>${escHTML(x)}</span></li>`).join('')}</ul>` : ''}
      <p class="jn-fine">Free, no ads, and your data is never sold.</p></div>`;
}
// The posters on top: Admin → Guest showcase's promo posters for that area (MSSFolio.promo), the drawing until they're in
const _MSS_JOIN_POSTERS = { diary: 'lib', social: 'social' };
function _mssJoinPosters(root, topic) {
  mssLoadScript('js/folio-cards.js').then(() => {
    const box = root.querySelector('.jn-posters');
    if (!box || typeof MSSFolio === 'undefined') return;
    const list = MSSFolio.promo(_MSS_JOIN_POSTERS[topic] || 'you').slice(0, 4);
    if (list.length) box.innerHTML = list.map(p => `<span class="shp-poster"><img src="https://image.tmdb.org/t/p/w342${escHTML(p.poster)}" alt="" loading="lazy"></span>`).join('');
  }).catch(() => {});
}
let _mssJoinOpen = null;
async function mssJoin(o = 'do that') {
  if (typeof o === 'string') o = { what: o };
  const J = o.what ? { ...MSS_JOIN.action, title: 'Sign up to ' + o.what } : MSS_JOIN[o.topic] || MSS_JOIN.action;
  const go = signup => {
    const page = location.pathname.split('/').pop() || 'index.html';
    try { if (page !== 'login.html') sessionStorage.setItem('mss_next', page + location.search); } catch {}
    location.href = signup ? 'login.html#signup' : 'login.html';
  };
  _mssJoinOpen?.();
  // a phone (the narrow screens where the site's sheets slide up): a sheet you can drag down
  if (matchMedia(MSS_CF_SHEET).matches) {
    const ov = document.createElement('div');
    ov.className = 'lyr-sheet-ov jn-ov';
    ov.innerHTML = `<section class="lyr-sheet jn-sheet" role="dialog" aria-modal="true" aria-labelledby="jnT" tabindex="-1">
        <span class="lyr-sheet-grab" aria-hidden="true"></span>
        <button type="button" class="dp-close jn-x" aria-label="Close">${icon('x', 18)}</button>
        <p class="jn-eyebrow">${escHTML(J.eyebrow)}</p><h2 class="lyr-title jn-t" id="jnT">${escHTML(J.title)}</h2>
        ${_mssJoinBody(J, o.href)}
        <div class="jn-acts"><button type="button" class="jn-btn is-main" data-go="up">${icon('sparkles', 16)}<span>Create a free account</span></button><button type="button" class="jn-btn" data-go="in"><span>Sign in</span></button></div></section>`;
    const close = () => { if (!ov.isConnected) return; _mssJoinOpen = null; MSSDialog.close(ov); setTimeout(() => ov.remove(), 250); };
    ov.querySelector('.jn-x').onclick = close;
    ov.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go === 'up'));
    MSSDialog.bind(ov, close);
    mssSheetDrag(ov.firstElementChild, close);
    document.body.appendChild(ov);
    MSSDialog.open(ov, { focus: '.jn-btn.is-main' });
    _mssJoinPosters(ov, o.topic);
    _mssJoinOpen = close;
    return;
  }
  // a computer / tablet: the site's side panel
  await mssLoadScript('js/panel.js');
  const h = MSSPanel.open({ kind: 'generic', size: 'S', title: J.title, subtitle: J.eyebrow, label: J.title, body: _mssJoinBody(J, o.href),
    footer: { secondary: [{ label: 'Sign in', onClick: () => go(false) }], primary: { label: 'Create a free account', lead: icon('sparkles', 16), onClick: () => go(true) } },
    onClose: () => { _mssJoinOpen = null; } });
  _mssJoinPosters(h.body, o.topic);
  _mssJoinOpen = () => h.closeNow();
}
/* ══════════════════════════════════════════
   JUST WATCHED — mssWatchedPopup(entry, { onRate, onLater })
   After you finish something that isn't rated yet: "Added to Watched" (or To Be Continued),
   and Rate it · Later. Closing it (✕, backdrop, Esc) counts as Later.
   (Already rated → pages skip it and just carry on.)
   REWATCH COMPLETE — mssRewatchDonePopup(entry, { onRating, onNote, onClose })
   Replaces it when a rewatch is finished (msf-v256): "Rewatch complete" · Watch #n and
   Update Rating · Update Note (both open the title's Edit page on that section).

   msf-v259 — one card for both:
     the title's backdrop across the top (the poster, softly blurred, until it loads), a small
     status chip on it, the poster seated on the card's edge below with the title beside it,
     and the buttons in a footer. Computers / tablets: a 560px card. Phones: a floating card
     at the bottom — poster centred, buttons stacked — that pops up (no drag-to-dismiss).
══════════════════════════════════════════ */
function _mssDoneCard(entry, { kind, chipIcon, chip, msg, primary, secondary, focus, onGo, onDismiss, poster, after, actions }) {
  document.getElementById('mssDone')?.remove();
  const url = safeURL(entry.poster_url);
  const letter = escHTML((entry.title || '?')[0].toUpperCase());
  const ov = document.createElement('div');
  ov.className = 'mss-done-overlay';
  ov.id = 'mssDone';
  ov.innerHTML = `<div class="mss-done is-${kind}" role="dialog" aria-modal="true" aria-labelledby="mssDoneT" aria-describedby="mssDoneM">
      <div class="mss-done-hero" aria-hidden="true">
        <div class="mss-done-bg">${url ? `<img class="is-poster" src="${url}" alt="">` : ''}</div>
      </div>
      <span class="mss-done-chip"><i>${icon(chipIcon, 12)}</i><span>${chip}</span></span>
      <button type="button" class="mss-done-x" aria-label="Close">${icon('x', 16)}</button>
      <div class="mss-done-body">
        ${poster ? poster(url, letter) : `<div class="mss-done-poster" aria-hidden="true">${url ? `<img src="${url}" alt="">` : `<span>${letter}</span>`}</div>`}
        <div class="mss-done-main">
          <h2 class="mss-done-title" id="mssDoneT" translate="no">${escHTML(entry.title || 'Untitled')}</h2>
          <p class="mss-done-msg" id="mssDoneM">${msg}</p>
        </div>
      </div>
      ${after || ''}
      ${actions || `<div class="mss-done-actions">
        <button type="button" class="mss-done-btn is-ghost" data-go="${secondary.go}">${secondary.icon ? icon(secondary.icon, 16) : ''}<span>${secondary.label}</span></button>
        <button type="button" class="mss-done-btn" data-go="${primary.go}">${icon(primary.icon, 16)}<span>${primary.label}</span></button>
      </div>`}
    </div>`;
  document.body.appendChild(ov);
  // the backdrop replaces the blurred poster once it has loaded (none → the poster stays)
  if (typeof MSSBackdrop !== 'undefined' && (entry.tmdb_id || MSSBackdrop.chosen(entry))) MSSBackdrop.url(entry, 'w1280').then(u => {
    if (!u) return;
    const im = new Image();
    im.onload = () => { const bg = ov.querySelector('.mss-done-bg'); if (bg) bg.innerHTML = `<img class="is-backdrop" src="${u}" alt="">`; };
    im.src = u;
  }).catch(() => {});
  let done = false;
  const finish = go => {
    if (done) return;
    done = true;
    MSSDialog.close(ov);
    setTimeout(() => ov.remove(), 250);
    (go ? onGo(go) : onDismiss)?.();
  };
  MSSDialog.bind(ov, () => finish(null));
  ov.querySelector('.mss-done-x').addEventListener('click', () => finish(null));
  ov.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => finish(b.dataset.go)));
  MSSDialog.open(ov, { focus });
}
function mssWatchedPopup(entry, { onRate, onLater } = {}) {
  const tbc = entry.status === 'ongoing';
  _mssDoneCard(entry, {
    kind: 'watched', chipIcon: 'check', chip: tbc ? 'Added to To Be Continued' : 'Added to Watched',
    msg: tbc ? 'Caught up! Rate what you’ve seen so far to rank it in your collection.' : 'Nice one! Rate it now to rank it among everything you’ve watched.',
    after: MSSFav.rowHTML(entry),
    primary: { go: 'rate', icon: 'ratingStar', label: 'Rate it' }, secondary: { go: 'later', label: 'Later' },
    focus: '[data-go="rate"]',
    onGo: go => go === 'rate' ? onRate : onLater, onDismiss: onLater });
}
/* JUST DROPPED (owner, 17 Dec 2026) — the same card: "Why did you drop it?" opens the title's Review so you can say
   what made you stop; the note shows in the title's Community and the Notes page, tagged Dropped (for whoever your
   note setting allows). Not now just closes it. */
function mssDroppedPopup(entry, { onWhy, onLater } = {}) {
  const had = !!String(entry.notes || '').trim();
  _mssDoneCard(entry, {
    kind: 'dropped', chipIcon: 'drop', chip: 'Moved to Dropped',
    msg: had ? 'Want to add why you stopped? Your review shows on the title’s Community page, marked Dropped.'
      : 'What made you stop? Say it in a review — it shows on the title’s Community page, marked Dropped, so others know.',
    primary: { go: 'why', icon: 'notebook', label: 'Why did you drop it?' }, secondary: { go: 'later', label: 'Not now' },
    focus: '[data-go="why"]',
    onGo: go => go === 'why' ? onWhy : onLater, onDismiss: onLater });
}
/* REWATCH COMPLETE (msf-v260) — the same card with a look of its own: a gold accent instead of olive,
   the poster on a small stack (one ghost card per earlier watch, up to two), a track of the watches
   (1st · 2nd · [3rd]) and two big tiles — Update Rating (with the current score) and Update Note
   (this watch's note, or "write one"). Phones: the tiles stack as full-width rows. */
function mssRewatchDonePopup(entry, { onRating, onNote, onClose } = {}) {
  const n = mssRewatchCount(entry), word = mssWatchLabel(n);
  const score = entry.final_score != null && entry.final_score !== '' ? Number(entry.final_score) : null;
  const hasNote = !!String(entry.notes || '').trim() && mssNoteWatchOf(entry) === n;
  const ghosts = Math.min(n - 1, 2);
  // the watches so far: all of them up to 5, else the first, a gap and the last three
  const nums = n <= 5 ? Array.from({ length: n }, (_, i) => i + 1) : [1, 0, n - 2, n - 1, n];
  const track = `<ol class="mss-rw-track" aria-label="Watched ${n} times">${nums.map(k => k === 0
    ? '<li class="is-gap" aria-hidden="true">…</li>'
    : `<li class="${k === n ? 'is-now' : ''}"${k === n ? ' aria-current="step"' : ''}>${k === n ? icon('refresh', 11) : ''}<span>${mssWatchLabel(k, true)}</span></li>`).join('<li class="mss-rw-line" aria-hidden="true"></li>')}</ol>`;
  const tile = (go, ic, label, sub, main) => `<button type="button" class="mss-rw-act${main ? ' is-main' : ''}" data-go="${go}">
      <span class="mss-rw-ic">${icon(ic, 18)}</span>
      <span class="mss-rw-txt"><b>${label}</b><small>${sub}</small></span>
      <span class="mss-rw-go" aria-hidden="true">${icon('chevright', 16)}</span>
    </button>`;
  _mssDoneCard(entry, {
    kind: 'rewatch', chipIcon: 'refresh', chip: 'Rewatch complete',
    msg: `That’s your ${word.toLowerCase()} in the books. Did it hold up? Revisit your rating or capture what stood out this time.`,
    poster: (url, letter) => `<div class="mss-rw-stack" aria-hidden="true" style="--ghosts:${ghosts}">
        ${Array.from({ length: ghosts }, (_, i) => `<i class="mss-rw-ghost" style="--i:${i + 1};--s:${i % 2 ? -1 : 1}">${url ? `<img src="${url}" alt="">` : ''}</i>`).reverse().join('')}
        <div class="mss-done-poster">${url ? `<img src="${url}" alt="">` : `<span>${letter}</span>`}</div>
        <span class="mss-rw-count">×${n}</span>
      </div>`,
    after: `<div class="mss-rw-meta">${track}</div>`,
    actions: `<div class="mss-rw-acts">
        ${tile('rating', 'ratingStar', 'Update Rating', score != null ? `Currently ★ ${score.toFixed(2)}` : 'Not rated yet', true)}
        ${tile('note', 'notebook', 'Update Review', hasNote ? 'Edit this watch’s review' : 'Add one for this watch')}
      </div>`,
    focus: '[data-go="rating"]',
    onGo: go => ({ rating: onRating, note: onNote }[go]), onDismiss: onClose });
}
// Any Sign in / Create account link remembers this page, so you come back to it
document.addEventListener('click', ev => {
  const a = ev.target.closest?.('a[href^="login.html"]'), page = location.pathname.split('/').pop() || 'index.html';
  if (a && page !== 'login.html') try { sessionStorage.setItem('mss_next', page + location.search); } catch {}
}, true);
// login.html: where to go once signed in — back to the page that asked, or Home
function mssAfterLogin() {
  let next = '';
  try { next = sessionStorage.getItem('mss_next') || ''; sessionStorage.removeItem('mss_next'); } catch {}
  return /^[a-z0-9-]+\.html(\?[^#]*)?$/i.test(next) && !next.startsWith('login.html') ? next : 'index.html';
}

/* ══════════════════════════════════════════
   THEME SYSTEM
══════════════════════════════════════════ */
// The choice is 'light', 'dark' or 'system'. The page itself is only ever light or dark.
function mssThemeChoice() { try { return localStorage.getItem('wl-theme') || 'light'; } catch { return 'light'; } }
function mssThemeOf(choice) {
  if (choice !== 'system') return choice;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function setTheme(choice, quiet) {
  try { localStorage.setItem('wl-theme', choice); } catch {}
  const from = document.documentElement.getAttribute('data-theme'), theme = mssPageTheme();
  document.documentElement.classList.add('theme-transitioning');
  document.documentElement.setAttribute('data-theme', theme);
  mssEventSkinSync();
  mssThemeBar();
  if (theme !== from && typeof MSSEvents !== 'undefined') MSSEvents.modeChanged(theme, from);
  mssSyncThemeSwitches();
  if (typeof syncThemeButtons === 'function') syncThemeButtons();   // Settings
  setTimeout(() => document.documentElement.classList.remove('theme-transitioning'), 320);
  // a theme that's always light or always dark doesn't follow the switch: say so, with the way to another one (Settings has its own line)
  const p = window.mssEventPaint;
  if (!quiet && p?.force && p.name && !window.mssPageSkin && !document.getElementById('setModeNote') && mssThemeOf(choice) !== p.force) {
    const msg = p.force === 'dark' ? `${p.name} is always dark.` : `${p.name} is always light.`;
    if (window._navUser) showActionToast(msg, 'Change theme', () => { location.href = 'settings.html#appearance/setThemes'; }); else showToast(msg);
  }
}
// On System, the site changes with the device, even while it's open
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (mssThemeChoice() === 'system') setTheme('system', true);
});

/* The Light / Dark switch — one component for the account menu, the phone Account page and the
   footer (nav.js). Shows the theme in use (System → whichever the device is on); choosing one sets
   it. Settings keeps its own three-way picker; both save the same choice ('wl-theme').
     mssThemeSwitch(labelledBy) → HTML (a radio group; ← → move between the two) */
function mssThemeSwitch(labelledBy) {
  const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  return `<div class="mss-theme-sw" role="radiogroup" data-theme-sw${labelledBy ? ` aria-labelledby="${labelledBy}"` : ' aria-label="Theme"'}>${[['light', 'sun', 'Light'], ['dark', 'moon', 'Dark']].map(([v, ic, l]) =>
    `<button type="button" role="radio" class="mss-theme-opt${cur === v ? ' on' : ''}" aria-checked="${cur === v}" tabindex="${cur === v ? 0 : -1}" data-v="${v}">${icon(ic, 14)}<span>${l}</span></button>`).join('')}</div>`;
}
function mssSyncThemeSwitches() {
  const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  document.querySelectorAll('[data-theme-sw] .mss-theme-opt').forEach(b => { const on = b.dataset.v === cur; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
}
document.addEventListener('click', ev => { const b = ev.target.closest?.('[data-theme-sw] .mss-theme-opt'); if (b) setTheme(b.dataset.v); });
document.addEventListener('keydown', ev => {
  const b = ev.target.closest?.('[data-theme-sw] .mss-theme-opt');
  if (!b || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return;
  ev.preventDefault();
  const other = [...b.parentElement.children].find(x => x !== b);
  setTheme(other.dataset.v); other.focus();
});

/* ══════════════════════════════════════════
   CONTENT LANGUAGE — MSSLang
   The language TMDB content comes in (titles, posters, descriptions,
   seasons, episodes, biographies). Every TMDB request goes through
   tmdbFetch (nav.js), which asks for this language and fills anything
   TMDB has no translation for from English.

   Kept on the device (localStorage) AND on the profile
   (profiles.language, migration 035) so it follows the account to
   every device and only changes when the user changes it.

     MSSLang.code            → 'en-US' | 'es-ES' | 'ar-SA' …
     MSSLang.list()          → [{ code, name }] every TMDB language, native names
     MSSLang.set(code)       → saves (device + profile), clears cached TMDB data;
                               the page reloads after it (site text: MSSI18n, i18n.js)
     MSSLang.adopt(profile)  → nav.js, after sign-in: the profile's choice wins (→ reload)
     MSSLang.localize(url)   → a TMDB API URL in the chosen language
══════════════════════════════════════════ */
const MSSLang = (() => {
  const KEY = 'mss_lang', DEFAULT = 'en-US';
  // TMDB /configuration/primary_translations
  const CODES = ('af-ZA ar-AE ar-BH ar-EG ar-IQ ar-JO ar-LY ar-MA ar-QA ar-SA ar-TD ar-YE be-BY bg-BG bn-BD bn-IN br-FR ca-AD ca-ES ch-GU cs-CZ cy-GB da-DK de-AT de-CH de-DE el-CY el-GR '
    + 'en-AG en-AU en-BB en-BZ en-CA en-CM en-GB en-GG en-GH en-GI en-GY en-IE en-JM en-KE en-LC en-MW en-NZ en-PG en-TC en-US en-ZM en-ZW eo-EO '
    + 'es-AR es-CL es-DO es-EC es-ES es-GQ es-GT es-HN es-MX es-NI es-PA es-PE es-PY es-SV es-UY et-EE eu-ES fa-IR fi-FI '
    + 'fr-BF fr-CA fr-CD fr-CI fr-FR fr-GF fr-GP fr-MC fr-ML fr-MU fr-PF ga-IE gd-GB gl-ES he-IL hi-IN hr-HR hu-HU hy-AM id-ID it-IT it-VA ja-JP ka-GE kk-KZ kn-IN ko-KR ku-TR ky-KG '
    + 'lt-LT lv-LV ml-IN mr-IN ms-MY ms-SG nb-NO ne-NP nl-BE nl-NL no-NO oc-FR pa-IN pl-PL pt-AO pt-BR pt-MZ pt-PT ro-MD ro-RO ru-RU si-LK sk-SK sl-SI so-SO sq-AL sq-XK sr-ME sr-RS sv-SE sw-TZ '
    + 'ta-IN te-IN th-TH tl-PH tr-TR uk-UA ur-PK uz-UZ vi-VN zh-CN zh-HK zh-SG zh-TW zu-ZA').split(' ');
  const RTL = new Set(['ar', 'he', 'fa', 'ur', 'ku']);
  // Device caches that hold TMDB text / posters — emptied when the language changes
  const CACHES = ['mss_tmdb_', 'mss_cast_', 'mss_explore_', 'mss_ep_seasons', 'mss_tv_sched'];
  const SESSION_CACHES = ['disc_cache_', 'dl_state_'];

  const valid = c => CODES.includes(c);
  let code = DEFAULT;
  try { const c = localStorage.getItem(KEY); if (valid(c)) code = c; } catch {}
  const base = c => c.split('-')[0];

  function paint() {
    document.documentElement.toggleAttribute('data-content-rtl', RTL.has(base(code)));
  }
  paint();

  function name(c) {
    try {
      const n = new Intl.DisplayNames([c], { type: 'language' }).of(c);
      return n ? n[0].toLocaleUpperCase(c) + n.slice(1) : c;
    } catch { return c; }
  }
  let _list = null;
  function list() {
    return _list ||= CODES.map(c => ({ code: c, name: name(c) })).sort((a, b) => a.name.localeCompare(b.name));
  }

  function clearCaches() {
    const wipe = (store, prefixes) => {
      try { Object.keys(store).filter(k => prefixes.some(p => k.startsWith(p))).forEach(k => store.removeItem(k)); } catch {}
    };
    wipe(localStorage, CACHES);
    wipe(sessionStorage, SESSION_CACHES);
  }

  function setLocal(c) {
    code = c;
    try { localStorage.setItem(KEY, c); } catch {}
    clearCaches();
    paint();
  }

  // Settings → Language. The site's own words (MSSI18n) are downloaded first,
  // so the reload that follows is already in the new language. Throws
  // 'profile' when only the account copy couldn't be saved (the device has it).
  async function set(c) {
    if (!valid(c) || c === code) return;
    await MSSI18n.prepare(c);
    setLocal(c);
    const uid = window._navUser?.id;
    if (!uid) return;
    const { error } = await sb.from('profiles').update({ language: c }).eq('id', uid);
    if (error) throw Object.assign(error, { profile: true });
  }

  // After sign-in: the account's language wins; a device choice made before
  // the account had one is saved to it. Resolves true when the page must reload.
  async function adopt(profile) {
    if (!profile || !('language' in profile)) return false;   // migration 035 not run yet
    const p = profile.language;
    if (valid(p) && p !== code) {
      try { await MSSI18n.prepare(p); } catch { return false; }  // offline: try again next time
      setLocal(p);
      return true;
    }
    if (!valid(p) && code !== DEFAULT && window._navUser?.id) {
      sb.from('profiles').update({ language: code }).eq('id', window._navUser.id).then(() => {}, () => {});
    }
    return false;
  }

  function localize(url) {
    if (code === DEFAULT || typeof url !== 'string' || !url.startsWith(TMDB_BASE + '/')) return url;   // TMDB requests (through our proxy — nav.js)
    try {
      const u = new URL(url), b = base(code);
      // the poster / backdrop pickers ask for /images with no language: every language TMDB has, for everyone (owner, 6 Dec 2026)
      if (/\/images$/.test(u.pathname) && !u.searchParams.has('include_image_language')) return url;
      u.searchParams.set('language', code);
      if (/videos/.test(u.pathname + u.search)) u.searchParams.set('include_video_language', `${b},en,null`);
      if (/images/.test(u.pathname + u.search)) u.searchParams.set('include_image_language', `${b},en,null`);
      return u.toString();
    } catch { return url; }
  }

  return {
    get code() { return code; },
    get base() { return base(code); },
    get isDefault() { return code === DEFAULT; },
    DEFAULT, list, name, set, adopt, localize,
  };
})();

/* ══════════════════════════════════════════
   SCORE BADGE SYSTEM
══════════════════════════════════════════ */
function scoreColor(score) {
  // the rating scale's tier (mssScoreTier) — CSS variables, so it follows the theme
  const t = mssScoreTier(score);
  return t ? { bg: 'var(--st-fill)', text: 'var(--st-on)', tier: t } : null;   // with the .st-<key> class scoreBadge adds
}

/* How many of the six columns a Top Favorites tile takes (profile, Home, setup — owner, 27 Nov 2026): 1 → the full width;
   2 → both full width, one above the other; 3 → #1 full width, #2 and #3 halves under it; 4 → #1 full width, #2–#4 thirds under it;
   5 → #1 4/6 with #2 2/6 beside it, #3–#5 thirds under */
function mssFavSpan(r, n) {
  if (n <= 2) return 6;
  if (n === 3) return r === 1 ? 6 : 3;
  if (n === 4) return r === 1 ? 6 : 2;
  return r === 1 ? 4 : r === 2 ? 2 : Math.round(6 / Math.max(1, n - 2));
}
/* How your Top Favorites look (owner, 24 Dec 2026): the profile's (profile_layout.fav, js/profile-v2.js) and Home's own choice
   (home_layout.look.favs, js/home.js — owner, 24 Dec 2026) are drawn from here, so a design is the same on both. css: style.css .pf-fx
     tiles      the default; each page draws its own
     spotlight  one big backdrop at a time, the posters pick which     (framed on its own: favsp / favspph)
     hand       the posters fanned out like playing cards, over #1's blurred backdrop
     podium     the posters standing on a podium, #1 in the middle and highest, over the same backdrop; on a phone one row to swipe (4·2·1·3·5,
                from #1): the one in the middle is big, the others shrink (owner, 30 Dec 2026)
   html(look, list, { open, on }) → markup (open(id) → the onclick; on: the title that's up in Spotlight, or in the middle of a phone's podium) · wire(root, onShow): their posters and swipes
   narrow(el): the section is a phone's shape (the same width as the css) → its backdrops use the phone framing
   panel({ subtitle, now, set, list, adjust, note, onClose }) → the Design panel */
const MSSFavLooks = (() => {
  const esc = s => escHTML(s == null ? '' : String(s));
  const LOOKS = [['tiles', 'Tiles', 'A backdrop each, #1 the biggest'], ['spotlight', 'Spotlight', 'One big backdrop at a time — tap a poster to switch'],
    ['hand', 'Hand of cards', 'Your posters fanned out like playing cards'], ['podium', 'Podium', 'Your posters on a podium, #1 in the middle']];
  const FRAME = { tiles: 'fav', spotlight: 'favsp', hand: 'fav', podium: 'fav' };   // which framing its backdrops use (MSSBackdrop.pos)
  const POSTERS = ['hand', 'podium'];                                 // these show posters: nothing to frame
  const valid = d => LOOKS.some(x => x[0] === d) ? d : 'tiles';
  const narrow = el => (el?.clientWidth || 0) <= 676;
  const act = (e, r, open) => { const sv = liveScore(e); return `onclick="${open(e.id)}" aria-label="#${r} ${esc(e.title)}${sv != null ? ', ' + Number(sv).toFixed(2) : ''}"`; };
  const rank = r => `<span class="cg-rank-badge pf-fav-rank ${r <= 3 ? 'cg-rank-' + r : 'cg-rank-other'}" aria-hidden="true">${r}</span>`;
  const sub = e => `<span class="pf-fx-sub">${esc([mssTypeOf(e.cat, mssIsMovieEntry(e)).label, e && e.year ? String(e.year).slice(0, 4) : ''].filter(Boolean).join(' · '))}</span>`;
  // a backdrop with the title's name, details and score on it (Spotlight's pictures)
  const hero = (e, r, open, cls, attrs = '') => { const sv = liveScore(e);
    return `<button type="button" class="pf-fx-hero st-dark ${cls}" data-fav="${esc(e.id)}" ${attrs} ${act(e, r, open)}>
      <span class="pf-fav-bg" aria-hidden="true"></span><span class="pf-fx-shade" aria-hidden="true"></span>${rank(r)}
      <span class="pf-fx-tx"><span class="pf-fav-title" translate="no">${esc(e.title)}</span>${sub(e)}${mssFavChipsHTML(e, 'lp-favs lib-pod-favs pf-fx-favs')}</span>
      ${sv != null ? `<span class="pf-fx-ring" aria-hidden="true">${MSSViews.ring(sv, '', e.status === 'dropped')}</span>` : ''}</button>`; };
  // Hand of cards: where each card sits, in card widths from the middle (computer, phone) and how far it's turned
  const HAND = { 1: [[0, 0, 0]], 2: [[-.56, -.56, -4], [.56, .56, 4]], 3: [[0, 0, 0], [-.98, -.72, -7], [.98, .72, 7]],
    4: [[-.5, -.4, -3], [-1.42, -1.02, -10], [.5, .4, 3], [1.42, 1.02, 10]], 5: [[0, 0, 0], [-.98, -.68, -7], [.98, .68, 7], [-1.84, -1.18, -14], [1.84, 1.18, 14]] };
  const HTML = {
    spotlight: (list, n, open, on) => { const at = Math.max(0, list.findIndex(e => e.id === on));
      return `<div class="pf-fx pf-sp is-n${n}" data-pv-box><div class="pf-sp-main">${list.map((e, i) => hero(e, i + 1, open, `pf-sp-s${i === at ? ' is-on' : ''}`, i === at ? '' : 'inert')).join('')}</div>
        ${n > 1 ? `<div class="pf-sp-row" role="group" aria-label="Show another favourite">${list.map((e, i) => `<button type="button" class="pf-sp-p" data-sp="${i}" aria-pressed="${i === at}" aria-label="#${i + 1} ${esc(e.title)}">${posterHTML(e, '', '92px')}<span class="pf-sp-n" aria-hidden="true">${i + 1}</span></button>`).join('')}</div>` : ''}</div>`; },
    hand: (list, n, open) => `<div class="pf-fx pf-hc is-n${n}" data-fav="${esc(list[0].id)}"><span class="pf-hc-art" aria-hidden="true"><span class="pf-fav-bg"></span></span>${list.map((e, i) => { const sv = liveScore(e), [x, p, t] = HAND[n][i];
      return `<button type="button" class="pf-hc-c is-r${i + 1}${x > .4 ? ' is-end' : x ? '' : ' is-mid'}" style="--hx:${x};--hp:${p};--ht:${t}deg;--hy:${Math.round(x * x * 14)};z-index:${5 - i}" ${act(e, i + 1, open)}>
        <span class="pf-hc-img">${posterHTML(e, 'big', '(max-width:700px) 30vw, 260px')}${rank(i + 1)}</span>
        <span class="pf-hc-f">${sv != null ? `<span class="pf-hc-ring" aria-hidden="true">${MSSViews.ring(sv, 's', e.status === 'dropped')}</span>` : ''}<span class="pf-hc-t"><b translate="no">${esc(e.title)}</b></span></span></button>`; }).join('')}</div>`,
    podium: (list, n, open, on) => `<div class="pf-fx pf-pd is-n${n}" data-fav="${esc(list[0].id)}"><span class="pf-hc-art" aria-hidden="true"><span class="pf-fav-bg"></span></span><div class="pf-pd-row" data-at="${Math.max(0, list.findIndex(e => e.id === on))}"><div class="pf-pd-track" style="--n:${n}">${list.map((e, i) => `<i class="pf-pd-stop" style="--i:${i}"></i>`).join('')}<div class="pf-pd-stage">${list.map((e, i) => { const sv = liveScore(e);
      return `<button type="button" class="pf-pd-c is-r${i + 1}" data-id="${esc(e.id)}" ${act(e, i + 1, open)}>
        <span class="pf-pd-img">${posterHTML(e, 'big', '(max-width:700px) 50vw, 260px')}${rank(i + 1)}</span>
        <span class="pf-pd-b${sv != null ? '' : ' is-unrated'}">${sv != null ? `<span class="pf-pd-ring" aria-hidden="true">${MSSViews.ring(sv, 's', e.status === 'dropped')}</span>` : ''}<b class="pf-pd-t" translate="no">${esc(e.title)}</b>${mssFavChipsHTML(e, 'lp-favs lib-pod-favs pf-fx-favs')}</span></button>`; }).join('')}</div></div></div></div>`,
  };
  const html = (look, list, { open, on } = {}) => HTML[look](list, list.length, open, on);
  /* The podium on a phone. The row scrolls and snaps by itself, one stop per title, but the cards stand still in it (css: the sticky stage): each frame they're
     all placed from one position that glides after the scroll, so nothing shakes. A tap beside the middle brings that card there; a tap on the middle opens it.
     On a computer none of these are boxes: nothing to do */
  const LIFT = [.14, .12, .045, -.065, -.065];                          // how high each rank stands when it's beside the middle, in card widths: 1, 2, 3, then 4 and 5
  function wirePodium(row, onShow) {
    const btns = [...row.querySelectorAll('.pf-pd-c')], cards = [3, 1, 0, 2, 4].filter(i => btns[i]).map(i => btns[i]);   // left to right: 4·2·1·3·5
    const parts = cards.map(c => ({ rank: btns.indexOf(c), tag: c.querySelector('.cg-rank-badge'), tx: [...c.querySelectorAll('.pf-pd-t, .pf-fx-favs')] }));
    const still = matchMedia('(prefers-reduced-motion:reduce)'), on = () => getComputedStyle(row).display !== 'contents' && row.clientWidth > 0;
    let at = cards.indexOf(btns[+row.dataset.at] || btns[0]), pos = at, raf = 0, last = 0, w = 0, cw = 0, step = 1, rtl = false;
    const want = () => Math.abs(row.scrollLeft) / step;
    const place = () => cards.forEach((c, i) => {
      const d = i - pos, a = Math.abs(d), t = Math.min(1, a), s = t * t * (3 - 2 * t), p = parts[i];   // s: eased, so a card leaves and settles softly
      const x = Math.sign(d) * (.7 * s + .4 * t * (1 - t) + .3 * Math.max(0, a - 1)) * cw * (rtl ? -1 : 1);   // halfway they're side by side: one passes in front unseen
      c.style.transform = `translate3d(${x.toFixed(2)}px,${(-LIFT[p.rank] * s * cw).toFixed(2)}px,0) scale(${(1 - .22 * s).toFixed(4)})`;
      c.style.zIndex = 9 - Math.round(a);
      p.tx.forEach(el => { el.style.opacity = Math.max(0, 1 - 2 * t).toFixed(3); });
      c.classList.toggle('is-after', d > .5);                           // its rank tag goes to the side that shows, fading over
      p.tag.style.opacity = d > 0 && d < 1 ? Math.abs(1 - 2 * d).toFixed(3) : '';
    });
    const frame = now => {
      raf = 0; if (!w || !row.isConnected) return;
      const to = want(), gap = to - pos;
      pos = still.matches || Math.abs(gap) < .002 ? to : pos + gap * (1 - Math.exp(-Math.min(50, now - last || 16) / 55)); last = now;
      place();
      const near = Math.max(0, Math.min(cards.length - 1, Math.round(to)));
      if (near !== at) { at = near; onShow?.(cards[at].dataset.id); }     // it stays in the middle if the section is drawn again
      if (pos !== to) raf = requestAnimationFrame(frame);
    };
    const go = (i, smooth) => row.scrollTo({ left: i * step * (rtl ? -1 : 1), behavior: smooth && !still.matches ? 'smooth' : 'instant' });
    row.addEventListener('scroll', () => { if (!raf && row.clientWidth === w) { last = 0; raf = requestAnimationFrame(frame); } }, { passive: true });
    row.addEventListener('click', ev => {
      const i = cards.indexOf(ev.target.closest('.pf-pd-c')); if (i < 0 || i === at || !ev.detail || !w) return;   // no detail: the keyboard, straight to the title
      ev.preventDefault(); ev.stopPropagation(); go(i, true);
    }, true);
    row.addEventListener('focusin', ev => { const i = cards.indexOf(ev.target.closest('.pf-pd-c')); if (i >= 0 && w && ev.target.matches(':focus-visible')) go(i, true); });
    // first shown, or its width changed: the same card stays in the middle. Not a phone's width any more: what was set here comes off
    const fit = () => {
      const now = on() ? row.clientWidth : 0; if (now === w) return; w = now;
      if (!w) { cards.forEach((c, i) => { c.style.transform = c.style.zIndex = parts[i].tag.style.opacity = ''; c.classList.remove('is-after'); parts[i].tx.forEach(el => { el.style.opacity = ''; }); }); return; }
      rtl = getComputedStyle(row).direction === 'rtl'; row.style.setProperty('--rw', w + 'px'); cw = cards[0].offsetWidth;
      step = cards.length > 1 ? (row.scrollWidth - w) / (cards.length - 1) : 1;
      go(at); pos = at; place();
    };
    fit(); new ResizeObserver(fit).observe(row);
  }
  // Spotlight: a poster (or a swipe on the picture) brings its title up
  function wire(root, onShow) {
    const pod = root.querySelector('.pf-pd-row'); if (pod) return wirePodium(pod, onShow);
    const box = root.querySelector('.pf-sp'); if (!box) return;
    const all = [...box.querySelectorAll('.pf-sp-s')], btns = [...box.querySelectorAll('.pf-sp-p')], main = box.querySelector('.pf-sp-main');
    const show = i => {
      all.forEach((s, k) => { s.classList.toggle('is-on', k === i); s.inert = k !== i; });
      btns.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
      onShow?.(all[i].dataset.fav);                                       // it stays up if the section is drawn again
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
  const PIC = { tiles: '<rect x="1" y="1" width="41" height="25" rx="3"/><rect x="45" y="1" width="20" height="25" rx="3"/><rect x="1" y="29" width="20" height="14" rx="3"/><rect x="23" y="29" width="20" height="14" rx="3"/><rect x="45" y="29" width="20" height="14" rx="3"/>',
    spotlight: '<rect x="1" y="1" width="64" height="42" rx="4" opacity=".45"/><rect x="25" y="26" width="8" height="13" rx="1.5"/><rect x="35" y="28" width="7" height="11" rx="1.5"/><rect x="44" y="28" width="7" height="11" rx="1.5"/><rect x="53" y="28" width="7" height="11" rx="1.5"/>',
    hand: '<g opacity=".45"><rect x="7" y="13" width="17" height="26" rx="2.5" transform="rotate(-16 15 26)"/><rect x="42" y="13" width="17" height="26" rx="2.5" transform="rotate(16 51 26)"/></g><g opacity=".7"><rect x="15" y="9" width="17" height="28" rx="2.5" transform="rotate(-8 23 23)"/><rect x="34" y="9" width="17" height="28" rx="2.5" transform="rotate(8 43 23)"/></g><rect x="23" y="4" width="20" height="34" rx="3"/>',
    podium: '<rect x="2" y="17" width="9" height="14" rx="1.5"/><rect x="14" y="10" width="11" height="17" rx="1.5"/><rect x="27" y="3" width="12" height="19" rx="1.5"/><rect x="41" y="12" width="11" height="17" rx="1.5"/><rect x="55" y="17" width="9" height="14" rx="1.5"/><path opacity=".45" d="M1 32.500h11V43H1ZM13 28.500h13V43H13ZM26.500 23.500h13V43h-13ZM40 30.500h13V43H40ZM54 32.500h11V43H54Z"/>' };
  /* Design: pick a look (the page behind follows at once); under it, for a look with backdrops, each picture's own framing —
     adjust(e) opens the title's Edit page straight on it (goToDetail's frame) */
  async function panel({ subtitle, now, set, list, adjust, note = '', onClose }) {
    await mssLoadScript('js/panel.js');
    const h = MSSPanel.open({ size: 'S', kind: 'generic', title: 'Top Favorites design', subtitle, body: '<div id="pfLook"></div>', onClose });
    const draw = focus => {
      const box = document.getElementById('pfLook'); if (!box) return;
      const look = now(), flat = POSTERS.includes(look), framed = flat ? [] : list();
      box.innerHTML = `<div class="pf-look" role="radiogroup" aria-label="Design">${LOOKS.map(([k, l, d]) => `<button type="button" role="radio" class="mss-choice" data-look="${k}" aria-checked="${k === look}" tabindex="${k === look ? 0 : -1}">
        <svg class="pf-look-pic" viewBox="0 0 66 44" fill="currentColor" aria-hidden="true">${PIC[k]}</svg><span class="mss-choice-t"><b>${l}</b><small>${d}</small></span></button>`).join('')}</div>
      ${framed.length ? `<h3 class="pf-ph-h">Adjust the backdrops</h3>${note ? `<p class="pf-muted pf-look-note">${note}</p>` : ''}<div class="pf-ph-list">${framed.map((e, i) => `<button type="button" class="pf-go" data-frame="${i}"><span class="pf-look-po">${posterHTML(e, '', '40px')}</span>
        <span><b translate="no">${esc(e.title)}</b><small>Move or zoom its backdrop</small></span>${icon('chevright', 16)}</button>`).join('')}</div>` : flat ? '<p class="pf-muted pf-rk-note">This design shows posters, so there’s no backdrop to adjust.</p>' : ''}`;
      if (focus) box.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
    };
    const pick = k => { if (k !== now()) set(k, draw); };
    draw();
    h.body.addEventListener('click', ev => {
      const b = ev.target.closest('[data-look]'); if (b) return pick(b.dataset.look);
      const f = ev.target.closest('[data-frame]'), e = f && list()[+f.dataset.frame]; if (e) adjust(e);
    });
    h.body.addEventListener('keydown', ev => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ev.key], b = step && ev.target.closest('[data-look]'); if (!b) return;
      ev.preventDefault();
      pick(LOOKS[(LOOKS.findIndex(x => x[0] === b.dataset.look) + step + LOOKS.length) % LOOKS.length][0]);
    });
  }
  // a title's (or a season's) Edit page, straight on this design's framing
  const adjust = (e, look, ph, from) => { const key = FRAME[look] + (ph ? 'ph' : ''); if (e._season) goToSeason(e._show, e._season, '', key); else goToDetail(e.id, from, '', key); };
  return { LOOKS, FRAME, valid, narrow, html, wire, panel, adjust };
})();
/* The score ring (css .tv-ring): fills to score / 10 in its tier's colour (mssScoreTier) — Masterpiece gold never for a dropped
   title; no score → an empty ring with "—". size '' · 's' · 'l'. The title view, Top Favorites, Discover's Featured, the Library menu… */
function mssRingHTML(v, size, dropped) {
  const has = v != null, r = 44, c = 2 * Math.PI * r, f = has ? Math.max(0, Math.min(1, v / 10)) : 0;
  const gold = has && !dropped && mssIsGold(v), two = Number(v).toFixed(2);
  return `<div class="tv-ring${has ? mssTierCls(v, { dropped }) : ''}${gold ? ' is-gold' : ''}${has && !dropped ? mssHiCls(v) : ''}${size ? ' is-' + size : ''}${has ? '' : ' is-empty'}" role="img" aria-label="${has ? `Score ${two} out of 10` : 'Not rated yet'}">
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="tv-ring-track" cx="50" cy="50" r="${r}"/><circle class="tv-ring-fill" cx="50" cy="50" r="${r}" stroke-dasharray="${(c * f).toFixed(2)} ${c.toFixed(2)}"/></svg>
      <b aria-hidden="true">${has ? two : '—'}</b></div>`;
}
// …while its score is on the way: the empty track with a shimmering bar where the number goes. Never a sample number
function mssRingLoadingHTML(size) {
  return `<div class="tv-ring is-empty is-loading${size ? ' is-' + size : ''}" role="img" aria-label="Loading…">
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="tv-ring-track" cx="50" cy="50" r="44"/></svg><b aria-hidden="true"><span class="tv-ring-sk"></span></b></div>`;
}
function scoreBadge(score, size) {
  const clr = scoreColor(score);
  if (!clr) return '';
  const sz = size || 'md';
  return `<span class="score-badge score-badge-${sz} ${clr.tier.cls}" style="background:${clr.bg};color:${clr.text}">${Number(score).toFixed(2)}</span>`;
}

/* ══════════════════════════════════════════
   ERROR SCREENS — one look for everything that can go wrong
   The retro TV from offline.html, with its own screen for each error.
     mssErrorPage('title')                          → takes over the page (.page-wrap)
     mssErrorPage(mssErrorKind(err), { error: err }) → offline / rate limit / server / signed out / crash
     mssErrorPage('private', { text: 'Only Sam’s friends can see this list.' })
   opts: { eyebrow, title, text, actions, error, retry, in }
   in: an element — the screen replaces just that section's content (a tab or panel that
   failed), with a smaller heading and no automatic retry; the rest of the page stays.
   404.html uses it for links that don't exist; an uncaught error that leaves the
   page stuck loading shows 'crash' on its own.
══════════════════════════════════════════ */
const MSS_ERRORS = {
  notfound:  { screen: 'static',  plate: 'CH 404',          eyebrow: 'Error 404',           title: 'This page isn’t on the guide',        text: 'The link may be broken, or the page has moved.', actions: ['home', 'discover'] },
  badlink:   { screen: 'static',  plate: 'NO INPUT',        eyebrow: 'Broken link',         title: 'This link is missing something',      text: 'It doesn’t point to anything we can open. Check the link, or find what you were after with search.', actions: ['search', 'home'] },
  title:     { screen: 'static',  plate: 'OFF THE AIR',     eyebrow: 'Title not found',     title: 'We can’t find this title',            text: 'It may have been removed from TMDB, or the link is wrong.', actions: ['search', 'discover'] },
  person:    { screen: 'static',  plate: 'OFF THE AIR',     eyebrow: 'Person not found',    title: 'We can’t find this person',           text: 'They may have been removed from TMDB, or the link is wrong.', actions: ['search', 'discover'] },
  user:      { screen: 'static',  plate: 'OFF THE AIR',     eyebrow: 'Profile not found',   title: 'This profile doesn’t exist',          text: 'The username may have changed, or the account was deleted.', actions: ['friends', 'home'] },
  list:      { screen: 'lock',    plate: 'OFF THE AIR',     eyebrow: 'List unavailable',    title: 'This list isn’t available',           text: 'It’s private, or its owner deleted it. If someone shared it with you, ask them for a fresh link.', actions: ['lists', 'home'] },
  entry:     { screen: 'static',  plate: 'OFF THE AIR',     eyebrow: 'Not in your library', title: 'This title isn’t in your library',    text: 'It may have been removed, or the link points to someone else’s library.', actions: ['library', 'home'] },
  private:   { screen: 'lock',    plate: 'PRIVATE',         eyebrow: 'Private',             title: 'This is private',                     text: 'Its owner is keeping it to themselves.', actions: ['back', 'home'] },
  expired:   { screen: 'lock',    plate: 'SESSION ENDED',   eyebrow: 'Signed out',          title: 'Your session has ended',              text: 'For your security you were signed out. Sign in again to pick up where you left off.', actions: ['signin', 'home'] },
  ratelimit: { screen: 'bars',    plate: 'PLEASE STAND BY', eyebrow: 'Too many requests',   title: 'Taking a quick breather',             text: 'We’re getting a lot of requests right now. We’ll try again on our own in a moment.', actions: ['retry'], auto: 30 },
  server:    { screen: 'card',    plate: 'TECHNICAL DIFFICULTIES', eyebrow: 'Service unavailable', title: 'We’re having technical difficulties', text: 'MyScreenFolio can’t reach its servers right now. It’s on our end, not yours — your library is safe.', actions: ['retry', 'home'], auto: 20 },
  tmdb:      { screen: 'card',    plate: 'TECHNICAL DIFFICULTIES', eyebrow: 'TMDB unavailable', title: 'Title info isn’t loading',           text: 'Show and movie details come from TMDB, and it isn’t answering right now. Your library is safe.', actions: ['retry', 'home'], auto: 20 },
  offline:   { screen: 'static',  plate: 'NO SIGNAL',       eyebrow: 'Connection lost',     title: 'You’re offline',                      text: 'Check your Wi-Fi or mobile data. We’ll load this page as soon as you’re back.', actions: ['retry'], auto: 15 },
  age:       { screen: 'lock',    plate: 'AGE RESTRICTED',  eyebrow: 'Age-restricted',      title: 'This title is age-restricted',        text: 'It’s rated for older viewers, so it isn’t available on your account.', actions: ['back', 'discover'] },
  crash:     { screen: 'cracked', plate: 'ERROR',           eyebrow: 'Something broke',     title: 'This page ran into a problem',        text: 'Something went wrong on our side. Reloading usually fixes it.', actions: ['reload', 'home', 'details'] },
};

// What went wrong, from a fetch Response, a Supabase error or a thrown Error
function mssErrorKind(x) {
  if (!navigator.onLine) return 'offline';
  if (isRateLimitError(x)) return 'ratelimit';
  const s = Number(x?.status ?? x?.statusCode) || 0, m = String(x?.message || '');
  if (s === 429) return 'ratelimit';
  if (s === 401 || x?.code === 'PGRST301' || /jwt expired|invalid jwt|refresh token/i.test(m)) return 'expired';
  if (s >= 500 || /failed to fetch|networkerror|load failed|timed? ?out/i.test(m)) return 'server';
  return 'crash';
}
// A TMDB response that wasn't ok: missing (404) → notFound ('title' / 'person'), else rate limit / offline / TMDB down
const mssTmdbErrorKind = (res, notFound) => res && (res.status === 404 || res.status === 422) ? notFound
  : (k => k === 'server' || k === 'crash' ? 'tmdb' : k)(mssErrorKind(res));

const _MSS_ERR_ACTS = {
  home:     ['Go home', 'home'],
  discover: ['Discover', 'compass'],
  search:   ['Search', 'search'],
  back:     ['Go back', 'back'],
  friends:  ['Find friends', 'users'],
  lists:    ['Your lists', 'layers'],
  library:  ['Your library', 'grid'],
  signin:   ['Sign in', 'user'],
  retry:    ['Try again', 'refresh'],
  reload:   ['Reload page', 'refresh'],
  details:  ['Copy error details', 'copy'],
};
const _MSS_ERR_HREF = { home: 'index.html', discover: 'discover.html', friends: 'friends.html', lists: 'lists.html', library: 'library.html', signin: 'login.html' };

function _mssErrScreen(d) {
  const bars = `<div class="mss-err-bars"><div>${['#C9C2B6', '#C9A34A', '#3E8C8C', '#4F8A3F', '#8A4A8C', '#B2463F', '#3D5BA8'].map(c => `<span style="background:${c}"></span>`).join('')}</div>`
    + `<div>${['#3D5BA8', '#111', '#8A4A8C', '#111', '#3E8C8C', '#111', '#C9C2B6'].map(c => `<span style="background:${c}"></span>`).join('')}</div>`
    + `<div><span style="background:#1B2A4A"></span><span style="background:#EDEDED"></span><span style="background:#2A1A3A"></span><span style="background:#0A0A0A;flex:2.6"></span></div></div>`;
  const noise = '<canvas class="mss-err-noise" width="160" height="100"></canvas>';
  const layer = {
    static:  bars + noise,
    bars:    bars,
    lock:    '<div class="mss-err-lockbg"></div>',
    card:    '<div class="mss-err-card"><span></span></div>',
    cracked: bars + noise + `<svg class="mss-err-crack" viewBox="0 0 160 100" preserveAspectRatio="none" fill="none" stroke="#fff" stroke-linecap="round"><path d="M104 38 L96 18 L99 4 M104 38 L122 26 L140 22 L160 12 M104 38 L128 50 L146 70 L156 100 M104 38 L98 58 L84 74 L78 100 M104 38 L84 40 L60 30 L36 34 L0 26 M96 18 L84 14 M128 50 L140 46 M98 58 L112 70 M60 30 L54 18" stroke-width=".9"/><circle cx="104" cy="38" r="2.4" fill="#fff" stroke="none"/></svg>`,
  }[d.screen];
  const lock = d.screen === 'lock' ? icon('lock', 22) : '';
  return `<div class="mss-err-tv" aria-hidden="true">
    <svg class="mss-err-ant" viewBox="0 0 200 60" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><g><line x1="100" y1="60" x2="30" y2="4"/><line x1="100" y1="60" x2="170" y2="4"/><circle cx="30" cy="4" r="5" fill="currentColor"/><circle cx="170" cy="4" r="5" fill="currentColor"/></g></svg>
    <div class="mss-err-body">
      <div class="mss-err-screen is-${d.screen}">${layer}<div class="mss-err-lines"></div><div class="mss-err-vig"></div>
        <div class="mss-err-plate" style="--n:${d.plate.length + (lock ? 2 : 0)}">${lock}<span>${escHTML(d.plate)}</span></div></div>
      <div class="mss-err-foot"><span class="mss-err-grille"><i></i><i></i><i></i><i></i></span><span class="mss-err-knobs"><i class="mss-err-led"></i><i></i><i></i></span></div>
    </div>
    <div class="mss-err-legs"><i></i><i></i></div>
  </div>`;
}

// A short code under the buttons for support: the HTTP status, else (crashes) the error's code or type
function _mssErrCode(err, crash) {
  if (!err) return '';
  const s = err.status ?? err.statusCode;
  if (s) return 'Error ' + s;
  if (isRateLimitError(err)) return 'Error 429';
  return crash ? (err.code ? 'Error ' + err.code : err.name && err.name !== 'Error' ? err.name : '') : '';
}

function mssErrorPage(kind, opts = {}) {
  if (_mssLeaving) return;                 // the page is being left — a request cut off on the way out isn't an error
  const k = MSS_ERRORS[kind] ? kind : 'crash', d = { ...MSS_ERRORS[k], ...opts }, inline = !!opts.in;
  const host = opts.in || document.querySelector('.page-wrap') || document.body, h = inline ? 'h2' : 'h1';
  if (inline) { d.auto = 0; if (k === 'crash' && !opts.title) d.title = 'This section ran into a problem'; }
  host.querySelector(':scope > .mss-err')?._mssStop?.();
  host.querySelector(':scope > .mss-err')?.remove();

  const code = _mssErrCode(d.error, k === 'crash');
  const acts = d.actions.map((a, i) => {
    const [label, ic] = _MSS_ERR_ACTS[a], cls = `mss-err-btn${i ? ' is-ghost' : ''}`, inner = `${icon(ic, 16)}<span>${label}</span>`;
    return _MSS_ERR_HREF[a] ? `<a class="${cls}" href="${_MSS_ERR_HREF[a]}" data-act="${a}">${inner}</a>` : `<button type="button" class="${cls}" data-act="${a}">${inner}</button>`;
  }).join('');
  const sec = document.createElement('section');
  sec.className = 'mss-err fade-up' + (inline ? ' is-inline' : '');
  sec.dataset.kind = k;
  sec.innerHTML = `<div class="mss-err-grid">` + _mssErrScreen(d) + `<div class="mss-err-copy">
      <div class="mss-err-eyebrow">${escHTML(d.eyebrow)}</div>
      <${h} class="mss-err-title" tabindex="-1">${escHTML(d.title)}</${h}>
      <p class="mss-err-text">${escHTML(d.text)}</p>
      <div class="mss-err-acts">${acts}</div>
      ${d.auto ? `<div class="mss-err-auto" role="status" aria-live="polite"><svg class="mss-err-ring" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="9"/><circle class="v" cx="11" cy="11" r="9"/></svg><span></span></div>` : ''}
      ${code ? `<div class="mss-err-code">${escHTML(code)}</div>` : ''}
    </div></div>`;
  if (inline) host.replaceChildren(sec);
  else { host.classList.add('has-mss-err'); host.appendChild(sec); document.title = d.title + ' — MyScreenFolio'; }
  sec.setAttribute('aria-label', d.title);

  const retry = () => { if (typeof d.retry === 'function') { sec._mssStop(); d.retry(); } else location.reload(); };
  const run = {
    search: () => {
      if (typeof mssOpenSearch === 'function') mssOpenSearch();
      else location.href = 'discover.html';
    },
    back: () => { if (history.length > 1 && document.referrer.startsWith(location.origin)) history.back(); else location.href = 'index.html'; },
    retry, reload: () => location.reload(),
    details: async (btn) => {
      const e = d.error, txt = [`MyScreenFolio — ${d.title}`, `Page: ${location.href}`, `Time: ${new Date().toISOString()}`,
        `Browser: ${navigator.userAgent}`, e ? `Error: ${e.name || 'Error'}: ${e.message || e}` : '', e?.stack ? String(e.stack).split('\n').slice(0, 8).join('\n') : ''].filter(Boolean).join('\n');
      try { await navigator.clipboard.writeText(txt); btn.querySelector('span').textContent = 'Copied'; showToast('Error details copied — paste them in your report.'); }
      catch { showToast('Couldn’t copy — your browser blocked it.', 'err'); }
    },
  };
  sec.querySelectorAll('button[data-act]').forEach(b => b.addEventListener('click', () => run[b.dataset.act](b)));

  // Auto retry: a countdown that backs off on each reload of the same page (kept for 10 minutes)
  let timer = null, raf = 0;
  const onOnline = () => retry();
  sec._mssStop = () => { clearInterval(timer); cancelAnimationFrame(raf); window.removeEventListener('online', onOnline); };
  if (d.auto) {
    let n = 0;
    try { const s = JSON.parse(sessionStorage.getItem('mss_err_try')) || {}; n = s.u === location.href && Date.now() - s.t < 600000 ? s.n + 1 : 0; sessionStorage.setItem('mss_err_try', JSON.stringify({ u: location.href, t: Date.now(), n })); } catch {}
    const total = Math.min(d.auto * 2 ** n, 300), ring = sec.querySelector('.mss-err-ring .v'), label = sec.querySelector('.mss-err-auto span');
    let left = total;
    const tick = () => { label.textContent = `Trying again in ${left >= 60 ? Math.ceil(left / 60) + ' min' : left + 's'}`; ring.style.strokeDashoffset = String(56.55 * (left / total)); };
    tick();
    timer = setInterval(() => { if (document.hidden) return; if (--left <= 0) { sec._mssStop(); label.textContent = 'Trying again…'; retry(); } else tick(); }, 1000);
    if (k === 'offline') window.addEventListener('online', onOnline);
  }

  // TV static (one still frame for reduced motion)
  const cv = sec.querySelector('.mss-err-noise');
  if (cv) {
    const cx = cv.getContext('2d'), img = cx.createImageData(cv.width, cv.height), px = img.data;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let last = 0;
    const frame = t => {
      if (!sec.isConnected) return;
      if (!document.hidden && t - last > 70) {
        last = t;
        for (let i = 0; i < px.length; i += 4) { px[i] = px[i + 1] = px[i + 2] = Math.random() * 255 | 0; px[i + 3] = 255; }
        cx.putImageData(img, 0, 0);
      }
      if (!still) raf = requestAnimationFrame(frame);
    };
    frame(100);
  }

  if (!inline) { window.scrollTo({ top: 0, behavior: 'instant' }); sec.querySelector('h1').focus({ preventScroll: true }); }
  return sec;
}

// An uncaught error that leaves the page stuck loading → the crash screen (checked twice, 4s apart in total)
(() => {
  let t = 0;
  const stuck = () => {
    const wrap = document.querySelector('.page-wrap');
    if (!wrap || wrap.querySelector(':scope > .mss-err')) return false;
    const h = [...wrap.querySelectorAll('.page-loading, [id$="Loading"]')].filter(el => el.offsetParent !== null && !el.parentElement.closest('.page-loading'))
      .reduce((a, el) => a + el.getBoundingClientRect().height, 0);
    return h > 150 && h > wrap.scrollHeight * 0.4;
  };
  const caught = err => {
    const m = String(err?.message || err || '');
    if (!err || err.name === 'AbortError' || /ResizeObserver|^Script error\.?$/i.test(m)) return;
    clearTimeout(t);
    t = setTimeout(() => {
      if (!stuck()) return;
      t = setTimeout(() => { if (stuck()) mssErrorPage(mssErrorKind(err), { error: err instanceof Error ? err : new Error(m) }); }, 2500);
    }, 1500);
  };
  window.addEventListener('error', e => caught(e.error || e.message));
  window.addEventListener('unhandledrejection', e => caught(e.reason));
})();


/* ══════════════════════════════════════════
   SCREENSAVER — an Easter egg: leave the site alone (3 minutes on a computer,
   1 minute on a phone) and the logo bounces around the dimmed screen, DVD-style
   (js/screensaver.js — loaded only the first time it starts).
   Never while you're typing, a popup / video is open, a page is loading or
   showing an error, on the sign-in page, with reduced motion, or when it's
   switched off in Settings (this device). mssIdle.arm() restarts the wait. It only counts while you're on
   the site — tab showing and its window in use — and stops the moment you switch away.
══════════════════════════════════════════ */
const mssScreensaverOn = () => { try { return localStorage.getItem('mss_screensaver') !== 'off'; } catch { return true; } };
function mssSetScreensaver(on) {
  try { if (on) localStorage.removeItem('mss_screensaver'); else localStorage.setItem('mss_screensaver', 'off'); } catch {}
  mssIdle.arm();
}
const mssIdle = (() => {
  const WAIT = matchMedia('(pointer: coarse)').matches ? 60000 : 180000;
  const seen = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  let t = 0;
  function busy() {
    const a = document.activeElement;
    if (a?.matches?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return true;               // typing
    if ([...document.querySelectorAll('[aria-modal="true"], [role="dialog"]')].some(seen)) return true;                   // a popup is open
    if ([...document.querySelectorAll('video, audio')].some(m => !m.paused && !m.ended)) return true;                     // something's playing
    if ([...document.querySelectorAll('iframe[src*="youtube"], iframe[src*="vimeo"]')].some(seen)) return true;          // a trailer's open
    if ([...document.querySelectorAll('.page-loading')].some(seen) || document.querySelector('.mss-err')) return true;    // loading / an error screen
    return false;
  }
  async function fire() {
    t = 0;
    const page = location.pathname.split('/').pop();
    if (!mssScreensaverOn() || page === 'login.html' || page === 'offline.html' || !here()
      || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (busy()) return arm();
    await mssLoadScript('js/screensaver.js');
    window.MSSScreensaver?.start();
  }
  // Only while you're actually on the site: its tab is showing AND its window is the one you're using.
  // In another tab, another window or another app, the wait doesn't run — it starts fresh when you come back.
  const here = () => !document.hidden && document.hasFocus();
  let at = 0;
  function arm(ev) {
    if (ev && t && Date.now() - at < 1000) return;            // a moving mouse: restart the wait at most once a second
    clearTimeout(t); t = 0; at = Date.now();
    if (window.MSSScreensaver?.on || !here()) return;
    t = setTimeout(fire, WAIT);
  }
  // Left the site (switched tab / window / app): no waiting, and a running screensaver stops
  function away() {
    clearTimeout(t); t = 0;
    if (window.MSSScreensaver?.on) window.MSSScreensaver.stop();
  }
  ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, arm, { passive: true, capture: true }));
  addEventListener('scroll', arm, { passive: true });   // the page itself only — rows that scroll on their own (Home's carousel) don't count
  document.addEventListener('visibilitychange', () => document.hidden ? away() : arm());
  addEventListener('blur', () => setTimeout(() => { if (!document.hasFocus()) away(); }, 0));   // (not when focus just moved into a trailer's frame)
  addEventListener('focus', () => arm());
  arm();
  return { arm: () => arm() };
})();

// A date as day / month / year dropdowns you can also type in, plus a calendar button (date-range.js).
// mssDateFields(el, prefix, { onChange, label, oldest, max, view }): oldest = earliest year; max = latest date, default today
// mssDateParts(prefix) → { d, m, y } (0 = empty) · mssDateSet(prefix, 'YYYY-MM-DD' | null, silent) fills all three
// mssBirthValue(prefix) → 'YYYY-MM-DD', 'invalid' (31 February…) or ''
const _mssTodayIso = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };
function mssDateFields(el, prefix, o = {}) {
  const month = (i, style, loc) => new Intl.DateTimeFormat(loc, { month: style, timeZone: 'UTC' }).format(Date.UTC(2000, i, 1));
  const num = (v, pad) => ({ value: String(v), label: String(v), keys: pad ? [String(v).padStart(2, '0')] : [] });
  const max = o.max || _mssTodayIso(), newest = +max.slice(0, 4), oldest = o.oldest || newest - 100;
  const parts = {
    D: { label: 'Day', inputmode: 'numeric', items: Array.from({ length: 31 }, (_, i) => num(i + 1, true)) },
    M: { label: 'Month', items: Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: month(i, 'long', MSSI18n.locale), short: month(i, 'short', MSSI18n.locale), keys: [String(i + 1), String(i + 1).padStart(2, '0'), month(i, 'long', 'en'), month(i, 'short', 'en')] })) },
    Y: { label: 'Year', inputmode: 'numeric', items: Array.from({ length: newest - oldest + 1 }, (_, i) => num(newest - i)) },
  };
  el.innerHTML = Object.keys(parts).map(k => `<div class="mss-birth-${k.toLowerCase()}"></div>`).join('')
    + `<button type="button" class="mss-date-cal" aria-label="${escHTML(mssT('Pick from a calendar'))}" title="${escHTML(mssT('Pick from a calendar'))}">${icon('calendar', 18)}</button>`;
  Object.entries(parts).forEach(([k, p]) => {
    const label = mssT(p.label);
    MSSPicker.mount(el.querySelector(`.mss-birth-${k.toLowerCase()}`), { id: prefix + k, label, placeholder: label, value: '', inputmode: p.inputmode, typed: true, groups: [{ items: p.items }], onChange: () => o.onChange?.() });
  });
  el.querySelector('.mss-date-cal').addEventListener('click', async ev => {
    const anchor = ev.currentTarget;
    await mssLoadScript('js/date-range.js');
    const v = mssBirthValue(prefix), value = v && v !== 'invalid' && v <= max ? v : null;
    MSSDateRange.pickDate({ value, min: `${oldest}-01-01`, max, label: o.label, view: o.view, anchor, onPick: iso => mssDateSet(prefix, iso) });
  });
  el._mssDateChange = o.onChange;
  // the calendar's code, fetched as soon as you head for the fields, so the first tap opens it straight away
  const ready = () => { mssLoadScript('js/date-range.js'); if (innerWidth < 560) mssLoadScript('js/panel.js'); };
  ['pointerenter', 'pointerdown', 'focusin'].forEach(ev => el.addEventListener(ev, ready, { once: true, passive: true }));
}
const _mssDatePick = (prefix, k) => document.getElementById(prefix + k)?.closest('.mss-pick')._picker;
function mssDateParts(prefix) {
  const part = k => Number(_mssDatePick(prefix, k)?.value) || 0;
  return { d: part('D'), m: part('M'), y: part('Y') };
}
function mssDateSet(prefix, iso, silent) {
  const [y, m, d] = iso ? iso.split('-').map(Number) : ['', '', ''];
  _mssDatePick(prefix, 'D').value = String(d); _mssDatePick(prefix, 'M').value = String(m); _mssDatePick(prefix, 'Y').value = String(y);
  if (!silent) _mssDatePick(prefix, 'D').el.closest('.mss-birth-row')._mssDateChange?.();
}
function mssBirthValue(prefix) {
  const { d, m, y } = mssDateParts(prefix);
  if (!d || !m || !y) return '';
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return 'invalid';
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
// Whole years old on today's date, from 'YYYY-MM-DD'
function mssAgeFrom(iso) {
  const [y, m, d] = iso.split('-').map(Number), now = new Date();
  return now.getFullYear() - y - ((now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) ? 1 : 0);
}

/* ══════════════════════════════════════════
   AGE RESTRICTIONS — MSSAge (088_age_restrictions.sql)
   Each title has a level from TMDB's ratings (public.title_ratings, filled by
   the tmdb edge function /age): 1 all ages · 2 older kids · 3 13–15 · 4 16+ ·
   5 18+ (and anything with no rating anywhere). Accounts get up to:
     13–15 ('teen13') → 3    16–17 ('teen16') → 4    18+ ('adult') → 5
     signed in without a date of birth yet ('unknown') → 3    guests → 5
   The database also refuses a title above that going into a library.

   Mark a title anywhere on the page:
     <div data-age="movie:550">…</div>         → blurred + 16+/18+ lock, taps blocked (search, someone's library…)
     <div data-age="tv:1396" data-age-hide>    → left out entirely (Discover, recommendations)
   Nothing else is needed — marked titles stay blurred until they're known to
   be fine (no flash of a restricted poster), then unblur or lock.
     MSSAge.restricted()            → true when this account has a limit
     await MSSAge.allowed(type, id) → false when it's above the limit
     await MSSAge.guard(type, id)   → same, and tells them why
     await MSSAge.filter(list, fn)  → the list without what they can't see (fn(item) → [type, id])
     MSSAge.attr(type, id, hide)    → ' data-age="…"' to drop into markup
══════════════════════════════════════════ */
const MSSAge = (() => {
  const LV_KEY = 'mss_age_lv2', G_KEY = 'mss_age_g';
  const MAX = { adult: 5, teen16: 4, teen13: 3, unknown: 3, child: 0 };
  let group = null, observer = null, timer = null, readyRes;
  const readyP = new Promise(r => { readyRes = r; });
  // the account's group is known (nav.js) — or 4 s passed, so a page never hangs on it
  const ready = () => Promise.race([readyP, new Promise(r => setTimeout(r, 4000))]);
  const levels = new Map();                       // 'movie:550' → 1…5
  try { localStorage.removeItem('mss_age_lv'); Object.entries(JSON.parse(localStorage.getItem(LV_KEY) || '{}')).forEach(([k, v]) => levels.set(k, v)); } catch {}
  const keyOf = (type, id) => {
    const t = String(type || '').toLowerCase();
    return (t === 'movie' || t === 'tv') && /^\d+$/.test(String(id || '')) ? `${t}:${id}` : '';
  };
  function persist() {
    try { localStorage.setItem(LV_KEY, JSON.stringify(Object.fromEntries([...levels.entries()].slice(-4000)))); } catch {}
  }
  const max = () => (group in MAX ? MAX[group] : 5);
  const restricted = () => max() < 5;
  const MSG = 'This title is age-restricted for your account.';

  // The account's group — remembered per account on this device, so a restricted
  // account's pages blur from the first paint, before the database answers.
  function setGroup(uid, g) {
    group = g || null;
    try { uid && group ? localStorage.setItem(G_KEY, JSON.stringify({ uid, g: group })) : localStorage.removeItem(G_KEY); } catch {}
    unwatch();
    document.documentElement.classList.toggle('mss-teen', restricted());
    if (restricted()) watch();
    readyRes();
  }

  // Levels for many titles: this device's copy → the shared table → the edge function (fills the table)
  async function load(keys) {
    const want = [...new Set(keys.filter(Boolean))].filter(k => !levels.has(k));
    if (!want.length) return;
    try {
      const by = { movie: [], tv: [] };
      want.forEach(k => { const [t, i] = k.split(':'); by[t].push(i); });
      const or = ['movie', 'tv'].filter(t => by[t].length).map(t => `and(tmdb_type.eq.${t},tmdb_id.in.(${by[t].join(',')}))`).join(',');
      const { data } = await sb.from('title_ratings').select('tmdb_type, tmdb_id, level').or(or);
      (data || []).forEach(r => levels.set(`${r.tmdb_type}:${r.tmdb_id}`, r.level));
    } catch {}
    const rest = want.filter(k => !levels.has(k));
    for (let i = 0; i < rest.length; i += 40) {
      try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/tmdb/age?ids=${rest.slice(i, i + 40).join(',')}`, { headers: { apikey: SUPABASE_ANON_KEY } });
        if (res.ok) Object.entries(await res.json()).forEach(([k, v]) => { if (v && v.level) levels.set(k, v.level); });
      } catch {}
    }
    persist();
  }
  const ok = k => levels.has(k) && levels.get(k) <= max();
  async function allowed(type, id) {
    await ready();
    if (!restricted()) return true;
    const k = keyOf(type, id);
    if (!k) return true;                           // not a TMDB title (added by hand) — nothing to check
    await load([k]);
    return ok(k);
  }
  async function guard(type, id) {
    if (await allowed(type, id)) return true;
    showToast(MSG, 'err');
    return false;
  }
  async function filter(list, fn) {
    await ready();
    if (!restricted() || !Array.isArray(list)) return list;
    const keys = list.map(x => { const [t, i] = fn(x) || []; return keyOf(t, i); });
    await load(keys);
    return list.filter((x, n) => !keys[n] || ok(keys[n]));
  }
  // hide: true → left out · 'soft' → blurred + locked, but taps go through to what it sits in
  function attr(type, id, hide) {
    const k = keyOf(type, id);
    return k ? ` data-age="${k}"${hide === 'soft' ? ' data-age-soft' : hide ? ' data-age-hide' : ''}` : '';
  }
  // '16+' / '18+' for a title above the limit, else ''
  const badge = k => levels.has(k) && !ok(k) ? (levels.get(k) >= 5 ? '18+' : '16+') : '';

  // Marked titles on the page → unblurred (fine) or locked / left out
  async function scan() {
    if (!restricted()) return;
    const els = [...document.querySelectorAll('[data-age]:not(.age-ok):not(.age-locked)')];
    if (!els.length) return;
    await load(els.map(el => el.dataset.age));
    els.forEach(el => {
      const k = el.dataset.age;
      if (!levels.has(k)) return;                  // not answered — stays blurred, tried again on the next change
      if (ok(k)) el.classList.add('age-ok');
      else { el.classList.add('age-locked'); el.dataset.ageBadge = badge(k); el.setAttribute('aria-disabled', 'true'); if (!el.title) el.title = 'Age-restricted'; }
    });
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(scan, 60); };
  function watch() {
    if (observer || typeof MutationObserver === 'undefined') return;
    const start = () => {
      observer = new MutationObserver(soon);
      observer.observe(document.body, { childList: true, subtree: true });
      soon();
    };
    document.body ? start() : document.addEventListener('DOMContentLoaded', start, { once: true });
  }
  function unwatch() {
    observer?.disconnect(); observer = null;
    document.querySelectorAll('.age-locked, .age-ok').forEach(el => { el.classList.remove('age-locked', 'age-ok'); el.removeAttribute('aria-disabled'); delete el.dataset.ageBadge; });
  }
  // A tap on a locked (or still-checking) title does nothing but say why
  document.addEventListener('click', ev => {
    if (!restricted()) return;
    const el = ev.target.closest?.('[data-age]:not(.age-ok):not([data-age-soft])');   // soft: a poster inside something else (a list card) — that still opens
    if (!el) return;
    ev.preventDefault(); ev.stopPropagation();
    const locked = el.classList.contains('age-locked');
    showToast(locked ? MSG : 'Checking this title’s age rating…', locked ? 'err' : 'ok');
  }, true);

  // A restricted account's pages blur from the start (nav.js confirms the account)
  try { const r = JSON.parse(localStorage.getItem(G_KEY) || 'null'); if (r && r.g in MAX && MAX[r.g] < 5) { group = r.g; document.documentElement.classList.add('mss-teen'); watch(); } } catch {}

  // A whole page for a title (title.html, episodes.html): false → the age screen is shown instead
  async function page(type, id) {
    if (await allowed(type, id)) return true;
    const b = badge(keyOf(type, id));
    mssErrorPage('age', { plate: b ? b + ' ONLY' : 'AGE RESTRICTED' });
    return false;
  }

  return { restricted, allowed, guard, filter, attr, setGroup, ready, page, keyOf, load, badge, MSG, group: () => group, max, scan };
})();

// Site events (sql/151): what's on, and only then the event's own files (js/events.js). Titles shown before it
// loads are remembered ('mss:title-shown' — title-page.js, title-view.js) so it can still add its countdown.
window._mssTitlesShown = [];
document.addEventListener('mss:title-shown', ev => { window._mssTitlesShown.push(ev.detail); if (window._mssTitlesShown.length > 6) window._mssTitlesShown.shift(); });
if (typeof sb !== 'undefined' && sb) mssLoadScript('js/events.js');
// A save carried over from the page before (mssEntrySaved carry): its toast and Undo here — once the events are known,
// so a dressed-up title's toast and reply look right
(() => {
  let c = null;
  try { c = JSON.parse(sessionStorage.getItem('mss_saved_carry') || 'null'); sessionStorage.removeItem('mss_saved_carry'); } catch {}
  if (!c || Date.now() - c.at > 15000) return;
  const go = () => mssEntrySaved(c.e, { kind: c.kind, msg: c.msg, before: c.before });
  if (typeof sb === 'undefined' || !sb) return go();
  const start = () => mssLoadScript('js/events.js').then(() => typeof MSSEvents !== 'undefined' ? MSSEvents.ready : null).then(go, go);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
})();
