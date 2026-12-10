/* ══════════════════════════════════════════════════════════════════════
   events.js — MSSEvents: site events (sql/151). Loaded on every page by config.js; a few KB.

   An event is LIVE when its master switch is on AND today — the viewer's own local date, midnight to
   midnight — is inside one of its windows (overlapping or touching windows merge into one run).
   An admin can PREVIEW an event on their own device (Admin › Events): it's live for them only.
   Each of its features (site_theme, choice_popup, title_skins, character_replies, medals, countdown)
   also has its own switch.

   Only a live event's own folder is loaded: events/<slug>/<slug>.css and .js. Outside a window
   nothing from events/ is downloaded. The module registers itself:
     MSSEvents.register(slug, {
       paint(choice) → { force: 'light'|'dark'|null, light: skin|null, dark: skin|null } | null   the site theme
       start()   it's live (again) — draw what it adds        stop()   it isn't any more
       mode(theme, from)   the page's light / dark just changed (the Light / Dark switch)
       skinModes           { skin: 'light' | 'dark' } — the mode a dressed-up title's page keeps
       savedLine(skin, kind)  the save toast's words for one of its titles (or null)
       answers(skin, kind)    true when it will reply to this save (Dunesday's character replies are for good now:
                              js/character-replies.js, loaded by config.js — the one bit of events/ fetched outside a window is its lines.json)
       settings(el)        Settings › Appearance: its block (only while live)
     })

   The config (events + windows + titles) is read in one GET, kept on this device ('msf_events') and
   answered at once by the service worker while it refreshes (sw.js), so no page waits on it. The site
   theme in use is noted on the device too ('msf_event_paint'), and config.js applies it before the
   page paints (mssEventPaint). Your choices — the event theme, the window the choice pop-up was shown
   for, Character replies — are on your account (event_choices); a guest's stay on this device
   ('msf_event_mine'), and go to the account they sign in to if it has none yet.

     MSSEvents.ready                → resolves once the first check is done
     MSSEvents.live(slug)           → true / false          MSSEvents.on(slug, feature) → live and that switch on
     MSSEvents.state(slug)          → { state: 'off'|'scheduled'|'live'|'ended', run: [from, to] | null, next, preview }
     MSSEvents.stateOf(ev)          → the same for any event's config ({ slug, master, windows })
     MSSEvents.event(slug)          → its config            MSSEvents.titles(slug) → [{ tmdb_id, type, skin, title }]
     MSSEvents.choice(slug)         → { theme, popup_seen_on, replies }
     MSSEvents.choose(slug, patch)  → saves your choice (account or device) and repaints
     MSSEvents.preview(slug|null)   → admins: preview on this device / stop
     MSSEvents.refresh()            → asks again (Admin › Events after a change)
     MSSEvents.settings(el)         → Settings › Appearance: the live event's block (hidden when none)
   A title's skin: mssSkin(type, tmdbId) / mssSkinAttr(type, tmdbId) in config.js (MSS_TITLE_SKINS for good, plus 'msf_event_skins').
   Fires mss:events on document whenever what's live changes.
══════════════════════════════════════════════════════════════════════ */
const MSSEvents = (() => {
  const CFG = 'msf_events', MINE = 'msf_event_mine', PAINT = 'msf_event_paint', PREVIEW = 'msf_event_preview', SKINS = 'msf_event_skins';
  const SELECT = 'id,slug,name,master,features,updated_at,event_windows(id,starts_on,ends_on,label),event_titles(tmdb_id,type,skin,title)';
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const nextDay = s => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + 1); return iso(d); };
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  let cfg = Array.isArray(read(CFG)) ? read(CFG) : [];
  let mine = read(MINE) || { uid: null, ev: {} };
  let uid = null;
  const mods = {}, started = new Set();
  const loading = {};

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
  const previewing = () => { try { return localStorage.getItem(PREVIEW); } catch { return null; } };
  // any event's config (also Admin › Events, from what it just read)
  function stateOf(ev) {
    const d = today();
    if (!ev) return { state: 'off', run: null, next: null, preview: false };
    const r = runs(ev), run = r.find(([a, b]) => a <= d && d <= b) || null, next = r.find(([a]) => a > d) || null;
    const s = !ev.master ? 'off' : run ? 'live' : next ? 'scheduled' : r.length ? 'ended' : 'off';
    return { state: s, run, next, preview: previewing() === ev.slug };
  }
  const state = slug => stateOf(find(slug));
  const live = slug => { const s = state(slug); return s.state === 'live' || s.preview; };
  const on = (slug, feature) => live(slug) && find(slug)?.features?.[feature] !== false;

  /* ── Your choices ── */
  const choice = slug => ({ theme: null, popup_seen_on: null, replies: true, ...(mine.ev?.[slug] || {}) });
  async function choose(slug, patch) {
    const ev = find(slug); if (!ev) return;
    mine.ev = mine.ev || {};
    mine.ev[slug] = { ...choice(slug), ...patch };
    write(MINE, mine);
    paint();
    document.dispatchEvent(new CustomEvent('mss:event-choice', { detail: { slug } }));
    if (uid) {
      const c = mine.ev[slug];
      const { error } = await sb.from('event_choices').upsert({ user_id: uid, event_id: ev.id, theme: c.theme, popup_seen_on: c.popup_seen_on, replies: c.replies });
      if (error) console.warn('Event choice:', error.message);
    }
  }
  // signed in: your account's choices; a guest choice on this device goes to an account that has none yet
  async function syncMine() {
    try { const { data: { session } } = await sb.auth.getSession(); uid = session?.user?.id || null; } catch { uid = null; }
    if (!uid) { if (mine.uid) { mine = { uid: null, ev: {} }; write(MINE, mine); } return; }
    if (!cfg.length) return;
    const { data, error } = await sb.from('event_choices').select('event_id,theme,popup_seen_on,replies');
    if (error) return;
    const bySlug = {};
    (data || []).forEach(r => { const ev = cfg.find(e => e.id === r.event_id); if (ev) bySlug[ev.slug] = { theme: r.theme, popup_seen_on: r.popup_seen_on, replies: r.replies }; });
    const guest = mine.uid ? {} : (mine.ev || {});
    mine = { uid, ev: bySlug };
    write(MINE, mine);
    for (const slug of Object.keys(guest)) if (!bySlug[slug] && find(slug)) await choose(slug, guest[slug]);
  }

  /* ── The site theme: what config.js paints before the page shows ── */
  function paint() {
    const d = today();
    let p = null;
    for (const ev of cfg) {
      if (!on(ev.slug, 'site_theme') || !mods[ev.slug]?.paint) continue;
      const r = mods[ev.slug].paint(choice(ev.slug));
      if (!r) break;
      const s = state(ev.slug), run = s.state === 'live' ? s.run : [d, d];
      p = { slug: ev.slug, css: `events/${ev.slug}/${ev.slug}.css`, from: run[0], until: run[1], force: r.force || null, light: r.light || null, dark: r.dark || null };
      break;
    }
    write(PAINT, p);
    window.mssEventPaint = p;
    // the titles an event dresses up (title_skins) — whatever site theme you picked
    let k = null;
    for (const ev of cfg) {
      if (!on(ev.slug, 'title_skins') || !(ev.titles || []).length) continue;
      const s = state(ev.slug), run = s.state === 'live' ? s.run : [d, d];
      k = { slug: ev.slug, css: `events/${ev.slug}/${ev.slug}.css`, from: run[0], until: run[1], map: Object.fromEntries(ev.titles.map(t => [`${t.type}:${t.tmdb_id}`, t.skin])),
        modes: mods[ev.slug]?.skinModes || {} };
      break;
    }
    write(SKINS, k);
    window.mssEventSkins = k;
    if (window.mssPageSkin && !MSS_SKIN_MODES[window.mssPageSkin] && !k?.map) window.mssPageSkin = null;   // an event-only skin ended while you were on its title (the two permanent ones stay)
    document.documentElement.setAttribute('data-theme', mssPageTheme());
    mssEventSkinSync();
    mssThemeBar();
    mssSyncThemeSwitches();
    if (typeof syncThemeButtons === 'function') syncThemeButtons();
  }
  // the page's light / dark changed (the switch, or System following the device)
  function modeChanged(theme, from) { for (const slug of started) mods[slug]?.mode?.(theme, from); }

  /* ── Loading a live event's folder; letting go of one that ended ── */
  function load(slug) {
    if (!loading[slug]) loading[slug] = new Promise(res => {
      const id = 'mssEventCss-' + slug;
      if (!document.getElementById(id)) {
        const l = document.createElement('link');
        l.rel = 'stylesheet'; l.id = id; l.href = `events/${slug}/${slug}.css`;
        document.head.appendChild(l);
      }
      mssLoadScript(`events/${slug}/${slug}.js`).then(res);
    });
    return loading[slug];
  }
  let firstApply = true, lastSig = '';
  async function apply() {
    for (const slug of [...started]) if (!live(slug)) { mods[slug]?.stop?.(); started.delete(slug); }
    for (const ev of cfg) {
      if (!live(ev.slug)) { if (!started.has(ev.slug)) { document.getElementById('mssEventCss-' + ev.slug)?.remove(); delete loading[ev.slug]; } continue; }
      await load(ev.slug);
      if (!started.has(ev.slug) && mods[ev.slug]) { started.add(ev.slug); mods[ev.slug].start?.(); }
    }
    paint();
    // tell the page when what's on changed — an event starting / ending, or a switch, window or title changing
    const sig = [...started].join() + JSON.stringify(cfg);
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
  // Settings › Appearance: the live event's own block (its theme options), or nothing
  function settings(el) {
    const slug = [...started].find(s => mods[s]?.settings && on(s, 'site_theme'));
    el.hidden = !slug;
    if (slug) mods[slug].settings(el); else el.innerHTML = '';
  }

  /* ── The config ── */
  const norm = rows => (rows || []).map(e => ({ id: e.id, slug: e.slug, name: e.name, master: !!e.master, features: e.features || {}, updated_at: e.updated_at,
    windows: (e.event_windows || []).map(w => ({ id: w.id, starts_on: w.starts_on, ends_on: w.ends_on, label: w.label })),
    titles: (e.event_titles || []).map(t => ({ tmdb_id: t.tmdb_id, type: t.type, skin: t.skin, title: t.title })) }));
  async function refresh() {
    const { data, error } = await sb.from('events').select(SELECT);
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
  async function preview(slug) {
    try { slug ? localStorage.setItem(PREVIEW, slug) : localStorage.removeItem(PREVIEW); } catch {}
    await apply();
  }

  /* ── The countdown on an event's titles before a window starts (its "countdown" switch) — here, since the event's
     own folder only loads while it's live: "Dunesday in 15D : 04H : 12M", to your own midnight; the last 30 days ── */
  const pad2 = n => String(n).padStart(2, '0');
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
        el.innerHTML = `<b>${escHTML(ev.name)} in</b><time datetime="${s.next[0]}" aria-label="${d} days, ${h} hours and ${m} minutes">${d}D : ${pad2(h)}H : ${pad2(m)}M</time>`;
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
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh().catch(() => {}); });

  const ready = (async () => {
    try { await apply(); } catch (err) { console.warn('Events (device copy):', err); }
    try { await syncMine(); await refresh(); await checkPreview(); } catch (err) { console.warn('Events:', err); }
    (window._mssTitlesShown || []).forEach(t => countdown(t.root, t.type, t.id));   // titles drawn before this loaded
    // nothing live: the event files the service worker kept (sw.js EVENT_CACHE) go
    if (!started.size && 'caches' in window) caches.keys().then(ks => ks.filter(k => /^msf-v\d+-event$/.test(k)).forEach(k => caches.delete(k))).catch(() => {});
    atMidnight();
  })();

  return { ready, live, on, state, event: find, titles: slug => find(slug)?.titles || [], runs: slug => runs(find(slug) || {}),
    choice, choose, preview, refresh, register, modeChanged, settings, stateOf, today, savedLine, answers, signedIn: () => !!uid };
})();
