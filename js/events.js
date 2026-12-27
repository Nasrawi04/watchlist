/* ══════════════════════════════════════════════════════════════════════
   events.js — MSSEvents: site events and their themes (sql/151, sql/181). Loaded on every page by config.js; a few KB.
   How to add an event: docs/event-themes.md.

   An event is LIVE when its master switch is on AND today — the viewer's own local date, midnight to
   midnight — is inside one of its windows (overlapping or touching windows merge into one run).
   An admin can PREVIEW an event (or one of its looks) on their own device (Admin › Events): it's live for them only.
   Each of its features (site_theme, choice_popup, title_skins, character_replies, medals, countdown)
   also has its own switch.

   Its LOOKS (theme variations) are listed in events/registry.json: each paints <html data-event-theme="<skin>">
   for light and dark (force keeps the page on one mode); "normal" is the usual MSF. Admin › Events turns each
   look on / off (events.themes), picks the default look (default_theme) and the order (priority) — a look that's
   turned off is never deleted: whoever picked it gets the default, and their pick comes back when it's on again.

   Several events can be live at once. Only one paints the site: your latest pick (event_choices.theme_at), else
   the first live event (priority) whose default isn't Normal. Picking Normal sets every live event to Normal.
   Each event's stylesheet keys on its own skins, so one never changes another's look.

   KEPT THEMES — every look in the registry is also a theme anyone can keep for good, event or no event: Settings ›
   Appearance › Theme (settings()), plus MyScreenFolio (the default, id 'normal'). A kept theme (event_choices.kept_theme /
   kept_at, sql/197) paints whether or not its event is on, and an event's automatic look never replaces it. Only a look
   you pick yourself in an event's picker, later, does — until that event ends, then the kept one is back. Nobody who
   hasn't kept a theme sees any difference: events come and go by themselves. Admin's look switches are for the event only.

   Only a live event's own folder is loaded (or the kept theme's): events/<slug>/<slug>.css and .js, plus css/event-themes.css
   (the shared parts: the footer's Event theme button, the picker when several events are live, the theme tiles). Otherwise
   nothing from events/ is downloaded, except by Settings › Appearance (every event's CSS, for the tiles' pictures). The module registers itself:
     MSSEvents.register(slug, {
       start()   it's live (again) — draw what it adds        stop()   it isn't any more   (never called for a kept theme)
       mode(theme, from)   the page's light / dark just changed (the Light / Dark switch)
       ask(mode)           its own picker ('change': from the footer, when it's the only event live)
       skinModes           { skin: 'light' | 'dark' } — the mode a dressed-up title's page keeps
       savedLine(skin, kind)  the save toast's words for one of its titles (or null)
       answers(skin, kind)    true when it will reply to this save (Dunesday's character replies are for good now:
                              js/character-replies.js, loaded by config.js — the one bit of events/ fetched outside a window is its lines.json)
     })

   The config (events + windows + titles) is read in one GET, kept on this device ('msf_events') and
   answered at once by the service worker while it refreshes (sw.js), so no page waits on it. The site
   theme in use is noted on the device too ('msf_event_paint'), and config.js applies it before the
   page paints (mssEventPaint). Your choices — the look, when you picked it, the window the choice pop-up was
   shown for, Character replies — are on your account (event_choices); a guest's stay on this device
   ('msf_event_mine'), and go to the account they sign in to if it has none yet.

     MSSEvents.ready                → resolves once the first check is done
     MSSEvents.live(slug)           → true / false          MSSEvents.on(slug, feature) → live and that switch on
     MSSEvents.state(slug)          → { state: 'off'|'scheduled'|'live'|'ended', run: [from, to] | null, next, preview }
     MSSEvents.stateOf(ev)          → the same for any event's config ({ slug, master, windows })
     MSSEvents.event(slug)          → its config            MSSEvents.titles(slug) → [{ tmdb_id, type, skin, title }]
     MSSEvents.registry()           → (promise) events/registry.json's events: { slug: { name, themes, skins, … } }
     MSSEvents.looks(slug)          → its looks [{ key, name, sub, normal, on }]   (on: not turned off in Admin)
     MSSEvents.themeOf(slug)        → the look key in use for it (your pick if it's on, else its default)
     MSSEvents.current()            → { slug, look, kept } — the theme painting the site, or null (Normal); kept: for good
     MSSEvents.choice(slug)         → { theme, theme_at, popup_seen_on, replies, keep, keep_at }
     MSSEvents.keep(id)             → keep a theme for good: 'normal' or '<slug>:<look key>'
     MSSEvents.library()            → every theme to keep so far, once the registry is in: [{ slug, look }], MyScreenFolio first
     MSSEvents.choose(slug, patch)  → saves your choice (account or device) and repaints
     MSSEvents.ask()                → the picker: the event's own when it's the only one live, else the shared one
     MSSEvents.preview(slug|null, look?)  → admins: preview on this device / stop
     MSSEvents.refresh()            → asks again (Admin › Events after a change)
     MSSEvents.settings(el)         → Settings › Appearance › Theme: every theme, to keep
     MSSEvents.hasManager()         → sql/181 has been run (priority, default look, looks on / off)
   A title's skin: mssSkin(type, tmdbId) / mssSkinAttr(type, tmdbId) in config.js (MSS_TITLE_SKINS for good, plus 'msf_event_skins').
   Fires mss:events on document whenever what's live changes, and mss:event-choice when a pick changes.
══════════════════════════════════════════════════════════════════════ */
const MSSEvents = (() => {
  const CFG = 'msf_events', MINE = 'msf_event_mine', PAINT = 'msf_event_paint', PREVIEW = 'msf_event_preview', SKINS = 'msf_event_skins';
  const BASE = 'id,slug,name,master,features,updated_at,event_windows(id,starts_on,ends_on,label),event_titles(tmdb_id,type,skin,title)';
  const SELECT = BASE + ',priority,default_theme,themes';          // sql/181
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const nextDay = s => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + 1); return iso(d); };
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  let cfg = Array.isArray(read(CFG)) ? read(CFG) : [];
  let has181 = cfg.some(e => 'priority' in e), has197 = false;
  let mine = read(MINE) || { uid: null, ev: {} };
  let uid = null;
  const mods = {}, started = new Set();
  const loading = {};
  let reg = {};                                                     // events/registry.json › events

  /* ── When is it on ── */
  // the event's windows as merged runs [from, to], oldest first
  function runs(ev) {
    const w = (ev.windows || []).map(x => [x.starts_on, x.ends_on]).filter(([a, b]) => a && b && b >= a).sort((x, y) => x[0].localeCompare(y[0]));
    const out = [];
    w.forEach(([a, b]) => {
      const last = out[out.length - 1];
      if (last && a <= nextDay(last[1])) { if (b > last[1]) last[1] = b; } else out.push([a, b]);
    });
    return out;
  }
  const find = slug => cfg.find(e => e.slug === slug) || null;
  // the preview flag: "slug" (the whole event) or "slug|look" (one of its looks)
  const previewing = () => { try { const [slug, look] = (localStorage.getItem(PREVIEW) || '').split('|'); return slug ? { slug, look: look || null } : null; } catch { return null; } };
  // any event's config (also Admin › Events, from what it just read)
  function stateOf(ev) {
    const d = today();
    if (!ev) return { state: 'off', run: null, next: null, preview: false };
    const r = runs(ev), run = r.find(([a, b]) => a <= d && d <= b) || null, next = r.find(([a]) => a > d) || null;
    const s = !ev.master ? 'off' : run ? 'live' : next ? 'scheduled' : r.length ? 'ended' : 'off';
    return { state: s, run, next, preview: previewing()?.slug === ev.slug };
  }
  const state = slug => stateOf(find(slug));
  const live = slug => { const s = state(slug); return s.state === 'live' || s.preview; };
  const on = (slug, feature) => live(slug) && find(slug)?.features?.[feature] !== false;
  const byPriority = (a, b) => (a.priority ?? 100) - (b.priority ?? 100) || cfg.indexOf(a) - cfg.indexOf(b);

  /* ── Its looks (events/registry.json), as Admin › Events set them ── */
  let regLoad = null;
  const registry = () => regLoad || (regLoad = fetch('events/registry.json').then(r => r.ok ? r.json() : {}).then(j => (reg = j?.events || {}), () => (regLoad = null, reg)));
  function looks(slug) {
    const ev = find(slug), off = ev?.themes || {};
    return (reg[slug]?.themes || []).map(t => ({ ...t, normal: !!t.normal, on: off[t.key] !== false }));
  }
  function defaultLook(slug) {
    const all = looks(slug), ok = all.filter(t => t.on), ev = find(slug);
    return ok.find(t => t.key === ev?.default_theme) || ok.find(t => t.key === reg[slug]?.default) || ok.find(t => !t.normal) || ok[0] || null;
  }
  const lookOf = slug => {
    const pv = previewing(), all = looks(slug);
    if (pv?.slug === slug && pv.look) { const t = all.find(x => x.key === pv.look); if (t) return t; }   // a previewed look, even one that's off
    const c = choice(slug).theme;
    return all.find(t => t.on && t.key === c) || defaultLook(slug);
  };
  const themeOf = slug => {
    const k = keptNow();                                            // a kept theme is what's in use, whatever the event's default
    if (k && !k.look) return (looks(slug).find(t => t.normal && t.on) || lookOf(slug))?.key || null;
    return (k?.slug === slug ? k.look : lookOf(slug))?.key || null;
  };
  // the live events with a site theme to choose, in their order (priority)
  const themed = () => cfg.filter(ev => started.has(ev.slug) && on(ev.slug, 'site_theme') && looks(ev.slug).some(t => t.on && !t.normal)).sort(byPriority);
  const picked = ev => { const c = choice(ev.slug); return !!c.theme && looks(ev.slug).some(t => t.on && t.key === c.theme); };
  const at = ev => picked(ev) ? Date.parse(choice(ev.slug).theme_at || '') || 0 : 0;   // only a real pick's time counts

  /* ── The theme you keep (Settings › Appearance › Theme) ── */
  // the last one you kept: { id: 'normal' | 'slug:look', slug, at } or null. Kept on an event_choices row; the newest counts
  function kept() {
    let k = null;
    Object.values(mine.ev || {}).forEach(c => { const t = c.keep ? Date.parse(c.keep_at || '') || 1 : 0; if (t > (k?.at || 0)) k = { id: c.keep, slug: c.keep === 'normal' ? null : c.keep.split(':')[0], at: t }; });
    return k;
  }
  const libLook = id => { const [slug, key] = id.split(':'); return (reg[slug]?.themes || []).find(t => t.key === key && !t.normal) || null; };
  // …when it's the one painting: not during an admin's preview, nor after a later pick in a live event's own picker
  function keptNow() {
    const k = kept(), pv = previewing();
    if (!k) return null;
    const evs = themed();
    if (evs.some(ev => ev.slug === pv?.slug || at(ev) > k.at)) return null;
    if (!k.slug) return { slug: null, look: null, kept: true };
    const look = libLook(k.id);
    return look ? { slug: k.slug, look, kept: true } : null;
  }

  // the theme painting the site: a preview, then your latest pick (kept, or in a live event's picker), then the first
  // live event whose default isn't Normal
  function current() {
    const k = keptNow();
    if (k) return k.look ? k : null;
    const pv = previewing();
    const list = themed().map(ev => ({ ev, look: lookOf(ev.slug) })).filter(x => x.look && !x.look.normal);
    list.sort((a, b) => (b.ev.slug === pv?.slug) - (a.ev.slug === pv?.slug) || picked(b.ev) - picked(a.ev) || at(b.ev) - at(a.ev) || byPriority(a.ev, b.ev));
    return list[0] ? { slug: list[0].ev.slug, look: list[0].look } : null;
  }

  /* ── Your choices ── */
  const choice = slug => ({ theme: null, theme_at: null, popup_seen_on: null, replies: true, keep: null, keep_at: null, ...(mine.ev?.[slug] || {}) });
  async function save(slug) {
    const ev = find(slug), c = mine.ev[slug];
    if (!uid || !ev) return;
    const row = { user_id: uid, event_id: ev.id, theme: c.theme, popup_seen_on: c.popup_seen_on, replies: c.replies, ...(has181 ? { theme_at: c.theme_at } : {}), ...(has197 ? { kept_theme: c.keep || null, kept_at: c.keep_at || null } : {}) };
    const { error } = await sb.from('event_choices').upsert(row);
    if (error) console.warn('Event choice:', error.message);
  }
  // an admin's own pick beats their preview: it ends, or (another look of the same event) goes on without its fixed look.
  // → the preview there was, when that changed something
  function yieldPreview(slug) {
    const pv = previewing();
    if (!pv || (slug && pv.slug === slug && !pv.look)) return null;
    try { slug && pv.slug === slug ? localStorage.setItem(PREVIEW, slug) : localStorage.removeItem(PREVIEW); } catch {}
    return pv;
  }
  async function choose(slug, patch) {
    if (!find(slug)) return;
    const pv = 'theme' in patch ? yieldPreview(slug) : null;
    mine.ev = mine.ev || {};
    const now = new Date().toISOString();
    const set = (s, p) => { mine.ev[s] = { ...choice(s), ...p, ...('theme' in p ? { theme_at: now } : {}) }; };
    set(slug, patch);
    const look = looks(slug).find(t => t.key === patch.theme);
    // Normal is Normal everywhere: every other live event goes to its own Normal look too
    const also = look?.normal ? themed().filter(ev => ev.slug !== slug).map(ev => [ev.slug, looks(ev.slug).find(t => t.normal && t.on)]).filter(([, t]) => t) : [];
    also.forEach(([s, t]) => set(s, { theme: t.key }));
    write(MINE, mine);
    paint();
    document.dispatchEvent(new CustomEvent('mss:event-choice', { detail: { slug } }));
    if (pv) await apply();
    await Promise.all([slug, ...also.map(([s]) => s)].map(save));
  }
  // keep a theme for good. It lives on its event's row (MyScreenFolio: the first event's); the newest one counts
  async function keep(id) {
    const slug = id === 'normal' ? null : id.split(':')[0];
    if (slug) { await registry(); if (!libLook(id)) return; await css(slug); }
    const row = slug && find(slug) ? slug : cfg[0]?.slug || slug || 'normal';
    mine.ev = mine.ev || {};
    mine.ev[row] = { ...choice(row), keep: id, keep_at: new Date(Math.max(Date.now(), (kept()?.at || 0) + 1)).toISOString() };   // newest, even after a device whose clock runs ahead
    write(MINE, mine);
    const pv = yieldPreview();                                       // the theme you tap is the one you get, an admin's preview or not
    const root = document.documentElement;
    root.classList.add('theme-transitioning');                       // the same soft change as Light / Dark
    paint();
    setTimeout(() => root.classList.remove('theme-transitioning'), 320);
    document.dispatchEvent(new CustomEvent('mss:event-choice', { detail: { slug: row } }));
    if (slug) load(slug);                                            // its change between light and dark
    if (pv) { await apply(); showToast(`${find(pv.slug)?.name || 'Event'} preview ended.`); }
    if (has197) await save(row);                                     // before 197: on this device, sent up later (syncMine)
  }
  // signed in: your account's choices; a guest choice on this device goes to an account that has none yet
  async function syncMine() {
    try { const { data: { session } } = await sb.auth.getSession(); uid = session?.user?.id || null; } catch { uid = null; }
    if (!uid) { if (mine.uid) { mine = { uid: null, ev: {} }; write(MINE, mine); } return; }
    if (!cfg.length) return;
    const cols = 'event_id,theme,popup_seen_on,replies';
    let { data, error } = await sb.from('event_choices').select(cols + ',theme_at,kept_theme,kept_at');
    has197 = !error;
    if (noColumn(error)) ({ data, error } = await sb.from('event_choices').select(cols + (has181 ? ',theme_at' : '')));   // 197 not run yet: a kept theme stays on this device
    if (has181 && noColumn(error)) { has181 = false; ({ data, error } = await sb.from('event_choices').select(cols)); }   // this device's copy was ahead of the database
    if (error) return;
    const bySlug = {};
    (data || []).forEach(r => { const ev = cfg.find(e => e.id === r.event_id); if (ev) bySlug[ev.slug] = { theme: r.theme, theme_at: r.theme_at || null, popup_seen_on: r.popup_seen_on, replies: r.replies, keep: r.kept_theme || null, keep_at: r.kept_at || null }; });
    const guest = mine.uid ? {} : (mine.ev || {});
    // a theme kept on this device that the account doesn't have yet (you left the page as it saved, or 197 wasn't run) goes up now
    const late = mine.uid !== uid ? [] : Object.entries(mine.ev || {}).filter(([slug, c]) => c.keep && Date.parse(c.keep_at || '') > (Date.parse(bySlug[slug]?.keep_at || '') || 0));
    mine = { uid, ev: bySlug };
    late.forEach(([slug, c]) => { mine.ev[slug] = { ...choice(slug), keep: c.keep, keep_at: c.keep_at }; });
    write(MINE, mine);
    if (has197) for (const [slug] of late) await save(slug);
    for (const slug of Object.keys(guest)) if (!bySlug[slug] && find(slug)) { mine.ev[slug] = { ...choice(slug), ...guest[slug] }; write(MINE, mine); await save(slug); }
  }

  /* ── The site theme: what config.js paints before the page shows ── */
  function paint() {
    const d = today();
    let p = null;
    const cur = current();
    if (cur) {
      const s = state(cur.slug), run = cur.kept ? ['0001-01-01', '9999-12-31'] : s.state === 'live' ? s.run : [d, d], t = cur.look;
      p = { slug: cur.slug, look: t.key, name: t.name, css: `events/${cur.slug}/${cur.slug}.css`, from: run[0], until: run[1], force: t.force || null, light: t.light || null, dark: t.dark || null };
    } else if (window.mssEventPaint && (started.has(window.mssEventPaint.slug) || kept()?.slug === window.mssEventPaint.slug) && !reg[window.mssEventPaint.slug]) p = window.mssEventPaint;   // the registry didn't load (offline): keep the look you had

    if (p) mssSkinCss();                 // the looks' shared layer (palettes, art behind the page): css/title-skins.css
    write(PAINT, p);
    window.mssEventPaint = p;
    // the titles the live events dress up (title_skins) — whatever site theme you picked. Every live event's together, so
    // one event's titles never hide another's (the first in the order wins a title both dress up).
    // { slug (the first), css: [their stylesheets], of: { skin: slug }, from, until (the shortest run: a device copy never
    //   outlives any of them), map: { 'tv:123': skin }, modes: { skin: 'light' | 'dark' } }
    let k = null;
    for (const ev of [...cfg].sort(byPriority)) {
      if (!on(ev.slug, 'title_skins') || !(ev.titles || []).length) continue;
      const s = state(ev.slug), run = s.state === 'live' ? s.run : [d, d];
      if (!k) k = { slug: ev.slug, css: [], of: {}, from: run[0], until: run[1], map: {}, modes: {} };
      k.css.push(`events/${ev.slug}/${ev.slug}.css`);
      if (run[0] > k.from) k.from = run[0];
      if (run[1] < k.until) k.until = run[1];
      ev.titles.forEach(t => { const key = `${t.type}:${t.tmdb_id}`; if (!(key in k.map)) { k.map[key] = t.skin; k.of[t.skin] = ev.slug; } });
      k.modes = { ...(mods[ev.slug]?.skinModes || {}), ...k.modes };
    }
    write(SKINS, k);
    window.mssEventSkins = k;
    // an event-only skin ended while you were on its title (the two permanent ones stay; another event's skins don't keep it)
    if (window.mssPageSkin && !MSS_SKIN_MODES[window.mssPageSkin] && !Object.values(k?.map || {}).includes(window.mssPageSkin)) window.mssPageSkin = null;
    document.documentElement.setAttribute('data-theme', mssPageTheme());
    mssEventSkinSync();
    mssThemeBar();
    mssSyncThemeSwitches();
    if (typeof syncThemeButtons === 'function') syncThemeButtons();
    foot();
    // the theme's name in the account menu, and Settings' tiles: they follow a pick made anywhere (the footer, a pop-up)
    document.querySelectorAll('[data-theme-name]').forEach(x => { x.textContent = p?.name || 'MyScreenFolio'; });
    libNotes();
    const id = nowId();
    document.querySelectorAll('.mss-evt-set .mss-evt-opt').forEach(b => { const sel = b.dataset.v === id; b.setAttribute('aria-checked', sel); b.tabIndex = sel ? 0 : -1; });
  }
  // the page's light / dark changed (the switch, or System following the device)
  function modeChanged(theme, from) { for (const slug of new Set([...started, kept()?.slug])) mods[slug]?.mode?.(theme, from); }

  /* ── Loading a live event's folder; letting go of one that ended ── */
  function sharedCss() {
    if (document.getElementById('mssEventShared')) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.id = 'mssEventShared'; l.href = 'css/event-themes.css';
    document.head.appendChild(l);
  }
  // an event's stylesheet → resolves once it's in (or couldn't be had)
  function css(slug) {
    const id = 'mssEventCss-' + slug;
    if (document.getElementById(id)) return Promise.resolve();
    return new Promise(res => {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.id = id; l.href = `events/${slug}/${slug}.css`;
      l.onload = l.onerror = res;
      document.head.appendChild(l);
    });
  }
  // needed though its event isn't on: the kept theme's, and all of them while Settings shows the tiles
  const wanted = slug => (!!slug && kept()?.slug === slug) || !!document.querySelector('.mss-lib');
  function load(slug) {
    if (!loading[slug]) loading[slug] = new Promise(res => {
      sharedCss();
      css(slug);
      Promise.all([registry(), mssLoadScript(`events/${slug}/${slug}.js`)]).then(res, res);
    });
    return loading[slug];
  }
  let firstApply = true, lastSig = '';
  async function apply() {
    for (const slug of [...started]) if (!live(slug)) { mods[slug]?.stop?.(); started.delete(slug); }
    for (const ev of [...cfg].sort(byPriority)) {
      if (!live(ev.slug)) { if (!started.has(ev.slug) && !wanted(ev.slug)) { document.getElementById('mssEventCss-' + ev.slug)?.remove(); delete loading[ev.slug]; } continue; }
      await load(ev.slug);
      if (!started.has(ev.slug) && mods[ev.slug]) { started.add(ev.slug); mods[ev.slug].start?.(); }
    }
    const k = kept()?.slug;
    if (k) { await Promise.all([registry(), css(k)]); load(k); }
    if (!started.size && !k && !wanted()) document.getElementById('mssEventShared')?.remove();
    paint();
    // tell the page when what's on changed — an event starting / ending, or a switch, window, look or title changing
    const sig = [...started].join() + JSON.stringify(cfg) + (localStorage.getItem(PREVIEW) || '');
    if (firstApply || sig !== lastSig) document.dispatchEvent(new CustomEvent('mss:events'));
    firstApply = false; lastSig = sig;
  }
  function register(slug, mod) { mods[slug] = mod; }
  // a save toast's words for an event's dressed-up title (mssEntrySaved), or null for the usual
  function savedLine(skin, kind) { for (const slug of started) { const t = mods[slug]?.savedLine?.(skin, kind); if (t) return t; } return null; }
  // will this save get a character reply? The Edit page then stays put so you see it (board 15). The replies are
  // for good since msf-v270, live event or not (config.js mssCharReplyFor, js/character-replies.js)
  const answers = (skin, kind) => typeof mssCharReplyFor === 'function' ? mssCharReplyFor(skin, kind)
    : [...started].some(slug => mods[slug]?.answers?.(skin, kind));

  /* ── Choosing a look: the event's own picker when it's the only one live, else the shared one (every look of
     every live event, then Normal), from the footer's Event theme button. The pick is for the event. ── */
  const esc = v => escHTML(v == null ? '' : String(v));
  const shortDay = s => new Date(s + 'T12:00:00').toLocaleDateString(document.documentElement.lang || undefined, { month: 'short', day: 'numeric' });
  // every look you can pick now: [{ slug, look }] — one Normal at the end (when any live event offers it)
  function options() {
    const out = [], evs = themed();
    evs.forEach(ev => looks(ev.slug).filter(t => t.on && !t.normal).forEach(look => out.push({ slug: ev.slug, look })));
    const n = evs.map(ev => ({ slug: ev.slug, look: looks(ev.slug).find(t => t.on && t.normal) })).find(x => x.look);
    if (n) out.push({ ...n, look: { ...n.look, name: 'Normal', sub: 'The usual MyScreenFolio' } });
    return out;
  }
  const optId = o => o.look.normal ? 'normal' : `${o.slug}:${o.look.key}`;
  const nowId = () => { const c = current(); return c ? `${c.slug}:${c.look.key}` : 'normal'; };
  const nowName = () => { const c = current(); return c ? (themed().length > 1 && !c.kept ? `${find(c.slug).name} · ${c.look.name}` : c.look.name) : 'Normal'; };
  // looks named after somebody's film or series: whose they are, right where you pick one (Christmas is nobody's)
  const FILMS = ['dunesday', 'harry-potter'];
  const fanHTML = opts => opts.some(o => FILMS.includes(o.slug)) ? `<p class="mss-evt-fan">${MSF_FAN_NOTICE}</p>` : '';
  function sharedHTML(opts, cur, labelledBy) {
    const groups = [], first = opts.some(o => optId(o) === cur) ? cur : opts[0] && optId(opts[0]);   // where Tab lands
    opts.forEach(o => { const g = o.look.normal ? '' : o.slug; let x = groups.find(y => y.g === g); if (!x) groups.push(x = { g, opts: [] }); x.opts.push(o); });
    return `<div class="mss-evt-opts" role="radiogroup" aria-labelledby="${labelledBy}">${groups.map(({ g, opts }) => {
      const end = g && live(g) && state(g).run?.[1];
      return `${g ? `<span class="mss-evt-g"><bdi translate="no">${esc(reg[g]?.name || find(g)?.name)}</bdi>${end ? ` <span>On now, until ${shortDay(end)}</span>` : ''}</span>` : ''}
        <div class="mss-evt-row">${opts.map(o => { const id = optId(o), sel = id === cur;
          return `<button type="button" class="mss-evt-opt" role="radio" data-v="${esc(id)}" aria-checked="${sel}" tabindex="${id === first ? 0 : -1}">
            <span class="mss-evt-sw ${o.look.normal ? '' : esc(reg[o.slug]?.swatch || '')}" data-o="${esc(o.look.normal ? 'normal' : o.look.key)}" aria-hidden="true"></span>
            <span class="mss-evt-txt"><b>${esc(o.look.name)}</b><small>${esc(o.look.sub || '')}</small></span><span class="mss-evt-tick" aria-hidden="true">${icon('check', 12)}</span></button>`; }).join('')}</div>`;
    }).join('')}</div>`;
  }
  // click / arrow keys move the choice; onPick(id) says what it does
  function wire(box, onPick) {
    const pick = (b, focus) => {
      box.querySelectorAll('.mss-evt-opt').forEach(x => { const sel = x === b; x.setAttribute('aria-checked', sel); x.tabIndex = sel ? 0 : -1; });
      if (focus) b.focus();
      onPick(b.dataset.v);
    };
    box.addEventListener('click', ev => { const b = ev.target.closest('.mss-evt-opt'); if (b) pick(b); });
    box.addEventListener('keydown', ev => {
      const b = ev.target.closest('.mss-evt-opt');
      if (!b || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return;
      ev.preventDefault();
      const all = [...box.querySelectorAll('.mss-evt-opt')], step = ['ArrowRight', 'ArrowDown'].includes(ev.key) !== (document.dir === 'rtl') ? 1 : -1;
      pick(all[(all.indexOf(b) + step + all.length) % all.length], true);
    });
  }
  function pickId(id) {
    const o = options().find(x => optId(x) === id); if (!o) return;
    choose(o.slug, { theme: o.look.key });
  }
  const optName = id => options().find(o => optId(o) === id)?.look.name || 'Normal';
  function ask() {
    const evs = themed();
    if (!evs.length) return;
    if (evs.length === 1 && mods[evs[0].slug]?.ask) return mods[evs[0].slug].ask('change');
    if (document.getElementById('mssEvtPick')) return;
    let picked = options().some(o => optId(o) === nowId()) ? nowId() : optId(options()[0]);   // a kept theme may not be one of them
    const ov = document.createElement('div');
    ov.className = 'mss-evt-ov'; ov.id = 'mssEvtPick';
    ov.innerHTML = `<div class="mss-evt-pick" role="dialog" aria-labelledby="mssEvtPickT" aria-describedby="mssEvtPickM">
        <span class="mss-evt-grab" aria-hidden="true"></span>
        <div class="mss-evt-head"><div><span class="mss-evt-k">Event theme</span>
          <h2 class="mss-evt-t" id="mssEvtPickT">${evs.length} events are on. Pick your look.</h2></div>
          <button type="button" class="dp-close" aria-label="Close">${icon('x', 18)}</button></div>
        <p class="mss-evt-m" id="mssEvtPickM">One look at a time, for the whole site. Change it any time ${signedIn() ? 'in Settings › Appearance' : 'at the bottom of any page'}.</p>
        ${sharedHTML(options(), picked, 'mssEvtPickT')}
        ${fanHTML(options())}
        <button type="button" class="mss-evt-go">Use ${esc(optName(picked))}</button>
      </div>`;
    const go = ov.querySelector('.mss-evt-go');
    wire(ov.querySelector('.mss-evt-opts'), v => { picked = v; go.textContent = 'Use ' + optName(v); });
    const close = () => { MSSDialog.close(ov); ov.remove(); };
    go.onclick = () => { close(); if (picked !== nowId()) pickId(picked); };
    ov.querySelector('.dp-close').onclick = close;
    ov._mssClose = close;
    ov.addEventListener('click', ev => { if (ev.target === ov) close(); });
    if (typeof mssSheetDrag === 'function') mssSheetDrag(ov.firstElementChild, close);
    document.body.appendChild(ov);
    MSSDialog.open(ov, { focus: '.mss-evt-opt[aria-checked="true"]' });
  }
  /* ── Settings › Appearance › Theme: MyScreenFolio, then each event's looks (registry order), from the day the event first
     starts (its earliest window in Admin › Events, your own local date) and for good after that. A tap keeps it. An admin
     previewing an event sees its looks early; "library": false in the registry keeps an event's looks out altogether. ── */
  const arrived = slug => previewing()?.slug === slug || kept()?.slug === slug || (find(slug)?.windows || []).some(w => w.starts_on <= today());
  const library = () => [{ slug: null, look: { key: 'normal', name: 'MyScreenFolio', sub: 'The default look, in light and dark', normal: true } },
    ...Object.entries(reg).filter(([slug, e]) => e.library !== false && arrived(slug)).flatMap(([slug, e]) => (e.themes || []).filter(t => !t.normal).map(look => ({ slug, look })))];
  async function settings(el) {
    await registry();
    sharedCss();
    const html = `<div class="mss-evt-set mss-lib">${sharedHTML(library(), nowId(), 'setThemesT')}${fanHTML(library())}</div>`;
    if (el._html !== html) {
      el._html = html; el.innerHTML = html; el.style.minHeight = 0;     // the room it kept while loading (css/settings.css)
      wire(el.querySelector('.mss-evt-opts'), keep);
      Object.keys(reg).forEach(css);                                 // the tiles' pictures (each file only styles its own look)
    }
    libNotes();
  }
  // the two lines under Settings' headings: what the theme does to Light / Dark, and how long the one you see lasts
  function libNotes() {
    const mode = document.getElementById('setModeNote'), note = document.getElementById('setThemesNote');
    if (!note) return;
    const c = current(), k = kept(), force = c?.look.force, end = c && !c.kept && state(c.slug).run?.[1];
    mode.hidden = !force;
    mode.textContent = force ? (force === 'dark' ? `${c.look.name} is always dark. Your choice here comes back with another theme.` : `${c.look.name} is always light. Your choice here comes back with another theme.`) : '';
    note.textContent = k && !keptNow() ? `Your event look shows until the event ends, then ${k.slug ? libLook(k.id)?.name || 'your theme' : 'MyScreenFolio'} is back.`
      : end ? `${c.look.name} is on for the event, until ${shortDay(end)}. Pick a theme to keep it for good.`
      : 'For all of MSF. It stays until you change it, even when an event is on.';
  }
  /* The footer's Appearance column, every page (phones too — guests have no Settings): "Event theme: Dune" */
  let waiting = null;
  function foot() {
    const ft = document.querySelector('.site-footer .ft-theme');
    const has = themed().length > 0;
    if (!has) { document.querySelectorAll('.mss-evt-foot').forEach(x => x.remove()); return; }
    if (!ft) {                         // the footer is drawn once the page knows who you are
      if (!waiting && document.documentElement) {
        waiting = new MutationObserver(() => { if (document.querySelector('.site-footer .ft-theme')) { waiting.disconnect(); waiting = null; foot(); } });
        waiting.observe(document.documentElement, { childList: true, subtree: true });
      }
      return;
    }
    const spots = [ft, document.querySelector('.site-footer .ft-quick-row .mss-theme-sw')].filter(Boolean);   // computers · phones
    spots.forEach(spot => {
      let fb = spot.nextElementSibling?.classList.contains('mss-evt-foot') ? spot.nextElementSibling : null;
      if (!fb) { fb = document.createElement('button'); fb.type = 'button'; fb.className = 'mss-evt-foot'; fb.onclick = ask; spot.after(fb); }
      fb.innerHTML = `${icon('sparkles', 14)}<span>Event theme: <b>${esc(nowName())}</b></span>`;
    });
  }

  /* ── The config ── */
  const norm = rows => (rows || []).map(e => ({ id: e.id, slug: e.slug, name: e.name, master: !!e.master, features: e.features || {}, updated_at: e.updated_at,
    ...('priority' in e ? { priority: e.priority ?? 100, default_theme: e.default_theme || null, themes: e.themes || {} } : {}),
    windows: (e.event_windows || []).map(w => ({ id: w.id, starts_on: w.starts_on, ends_on: w.ends_on, label: w.label })),
    titles: (e.event_titles || []).map(t => ({ tmdb_id: t.tmdb_id, type: t.type, skin: t.skin, title: t.title })) }));
  // a column that isn't there yet (sql/181 not run): ask for the 151 ones
  const noColumn = error => error?.code === '42703' || /column .* does not exist|could not find the .* column/i.test(error?.message || '');
  // one question at a time: calls that arrive while one is out share it, and coming back to the tab asks at most every 5 minutes
  let asking = null, askedAt = 0;
  function refresh() {
    if (!asking) asking = fetchConfig().finally(() => { asking = null; askedAt = Date.now(); });
    return asking;
  }
  async function fetchConfig() {
    let { data, error } = await sb.from('events').select(SELECT);
    has181 = !error;
    if (noColumn(error)) ({ data, error } = await sb.from('events').select(BASE));
    if (error) {                        // 151 not run yet: nothing is on
      if (/events/.test(error.message || '') || error.code === '42P01' || error.code === 'PGRST205') { cfg = []; write(CFG, null); }
      return apply();
    }
    const next = norm(data);
    if (JSON.stringify(next) !== JSON.stringify(cfg)) { cfg = next; write(CFG, cfg); }
    return apply();
  }

  // A preview only counts for an admin (the flag is set from Admin › Events; anyone else's is cleared)
  async function checkPreview() {
    if (!previewing()) return;
    let ok = false;
    try {
      const c = sessionStorage.getItem('mss_admin');
      if (c && uid && c.startsWith(uid + ':')) ok = c.endsWith('1');
      else if (uid) { const { data } = await sb.rpc('is_app_admin'); ok = data === true; }
    } catch {}
    if (!ok) { try { localStorage.removeItem(PREVIEW); } catch {} await apply(); }
  }
  async function preview(slug, look) {
    try { slug ? localStorage.setItem(PREVIEW, look ? `${slug}|${look}` : slug) : localStorage.removeItem(PREVIEW); } catch {}
    await apply();
  }

  /* ── The countdown on an event's titles before a window starts (its "countdown" switch) — here, since the event's
     own folder only loads while it's live: "Dunesday in 15D : 04H : 12M", to your own midnight; the last 30 days ── */
  function countdown(root, type, id) {
    if (!root?.isConnected) return;
    root.querySelector('.mss-ev-count')?.remove();
    for (const ev of cfg) {
      const s = stateOf(ev);
      if (s.state !== 'scheduled' || s.preview || ev.features?.countdown === false) continue;
      if (!(ev.titles || []).some(t => t.type === type && Number(t.tmdb_id) === Number(id))) continue;
      const start = new Date(s.next[0] + 'T00:00:00');
      if (start - Date.now() > 30 * 864e5) continue;
      // the title page: on top of the scores, over Will you like it? · your own title's page / panel: under its text
      const scores = root.querySelector('.tp-scores'), host = scores || root.querySelector('.tv-hero-txt'); if (!host) return;
      const el = document.createElement('div');
      el.className = 'mss-ev-count';
      const draw = () => {
        const ms = Math.max(0, start - Date.now()), d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
        el.innerHTML = `<b>${escHTML(ev.name)} in</b><time datetime="${s.next[0]}" aria-label="${d} days, ${h} hours and ${m} minutes">${d}D : ${pad(h)}H : ${pad(m)}M</time>`;
      };
      draw(); scores ? host.prepend(el) : host.append(el);
      const iv = setInterval(() => { if (!el.isConnected) return clearInterval(iv); if (Date.now() >= start) { clearInterval(iv); el.remove(); apply(); } else draw(); }, 30000);
      return;
    }
  }
  document.addEventListener('mss:title-shown', ev => { const { root, type, id } = ev.detail || {}; countdown(root, type, id); });

  // a window can start or end while the site is open: at local midnight, and when you come back to it
  function atMidnight() {
    const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 5);
    setTimeout(() => { apply(); atMidnight(); }, m - n);
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - askedAt > 300000) refresh().catch(() => {}); });

  const signedIn = () => !!uid;
  const ready = (async () => {
    try { await apply(); } catch (err) { console.warn('Events (device copy):', err); }
    try { await syncMine(); await refresh(); await checkPreview(); } catch (err) { console.warn('Events:', err); }
    (window._mssTitlesShown || []).forEach(t => countdown(t.root, t.type, t.id));   // titles drawn before this loaded
    // nothing live: the event files the service worker kept (sw.js EVENT_CACHE) go
    if (!started.size && !kept()?.slug && 'caches' in window) caches.keys().then(ks => ks.filter(k => /^msf-v\d+-event$/.test(k)).forEach(k => caches.delete(k))).catch(() => {});
    atMidnight();
  })();

  return { ready, live, on, state, event: find, titles: slug => find(slug)?.titles || [], runs: slug => runs(find(slug) || {}),
    registry, looks, themeOf, current, defaultLook, ask,
    choice, choose, keep, library, preview, refresh, register, modeChanged, settings, stateOf, today, savedLine, answers, signedIn, hasManager: () => has181 };
})();
