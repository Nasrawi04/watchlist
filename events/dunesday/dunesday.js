/* ══════════════════════════════════════════════════════════════════════
   events/dunesday/dunesday.js — the Dunesday event (sql/151): the site theme, the choice pop-up, the wipe,
   the countdown chip in the top bar, and its block in Settings › Appearance. Loaded only while it's live
   (js/events.js). Looks: dunesday.css. Title skins, character replies and medals plug in here later.

   Site theme — your choice, until the window ends (then everyone is back on Normal):
     Dunesday  Arrakis in light mode, Doom in dark (follows the Light / Dark switch, with the wipe) — the default
     Doomsday  always the Doom look (the page stays dark)      Dune  always Arrakis (the page stays light)
     Normal    the usual MSF
   Choice pop-up — on Home, after the launch screen and the welcome / setup, once per window (a new window,
   e.g. a re-release, asks again: "It's back", with your last choice already picked). Closing it keeps the
   default. Off when its switch is off.
   Session 2 — the two titles (event_titles: doom / dune), each behind its own switch:
     title_skins        "Will you survive …?" with your real scores and the event's save-toast words. Their look itself is
                        permanent (owner, 6 Dec 2026): css/title-skins.css, config.js MSS_TITLE_SKINS / mssSkin / mssSetPageSkin
     character_replies  Doctor Doom / Paul Atreides answer a saved rating or note with every line of that mood, one by one
                        (lines.json — add lines there);
                        your "Character replies" switch (Settings › Appearance) turns them off
     medals             the Home banner (both medals: n / 2) and the secret's reveal; the medals themselves are
                        official challenges (sql/152) — earned medals stay forever
══════════════════════════════════════════════════════════════════════ */
(() => {
  const SLUG = 'dunesday', DEFAULT = 'dunesday';
  const OPTS = [
    ['dunesday', 'Dunesday', 'Arrakis in light mode, Doom in dark'],
    ['doom', 'Doomsday', 'Always the dark Doom look'],
    ['dune', 'Dune', 'Always the light Arrakis look'],
    ['normal', 'Normal', 'The usual MyScreenFolio'],
  ];
  const nameOf = v => (OPTS.find(o => o[0] === v) || OPTS[0])[1];
  const themeOf = () => MSSEvents.choice(SLUG).theme || DEFAULT;
  const day = s => new Date(s + 'T12:00:00');
  const short = s => day(s).toLocaleDateString(document.documentElement.lang || undefined, { month: 'short', day: 'numeric' });
  const daysLeft = end => Math.round((day(end) - day(new Date().toLocaleDateString('en-CA'))) / 864e5) + 1;
  const run = () => MSSEvents.state(SLUG).run;                 // [from, to] while live; null in a preview
  const runStart = () => run()?.[0] || new Date().toLocaleDateString('en-CA');

  /* ── The four options: a radiogroup (the pop-up and Settings) — each a tile with a picture of its world ── */
  function optsHTML(cur, labelledBy) {
    return `<div class="dd-opts" role="radiogroup" aria-labelledby="${labelledBy}">${OPTS.map(([v, name, sub]) =>
      `<button type="button" class="dd-opt" role="radio" data-v="${v}" aria-checked="${v === cur}" tabindex="${v === cur ? 0 : -1}">
        <span class="dd-sw" data-o="${v}" aria-hidden="true"></span>
        <span class="dd-opt-txt"><b>${name}</b><small>${sub}</small></span><span class="dd-radio" aria-hidden="true">${icon('check', 12)}</span></button>`).join('')}</div>`;
  }
  /* The event's stage, as on its challenges (docs/official-challenges-design.md): the desert and Doomsday's window,
     their two medals in front, DUNESDAY across them. js/medals.js draws the medals. */
  const MEDALS = ['arrakis', 'doomsday-clock'];
  const heroHTML = size => `<div class="cxd-hero dd-hero" aria-hidden="true">${MEDALS.map(k =>
    `<div class="${MSSMedal.stageCls(k)}" style="${escHTML(MSSMedal.stage(k))}"><span>${MSSMedal.official(k, { size })}</span></div>`).join('')}<span class="cxd-name" translate="no">Dunesday</span></div>`;
  // click / arrow keys move the choice; onPick(v) says what it does
  function wireOpts(box, onPick) {
    const pick = (b, focus) => {
      box.querySelectorAll('.dd-opt').forEach(x => { const on = x === b; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; });
      if (focus) b.focus();
      onPick(b.dataset.v);
    };
    box.addEventListener('click', ev => { const b = ev.target.closest('.dd-opt'); if (b) pick(b); });
    box.addEventListener('keydown', ev => {
      const b = ev.target.closest('.dd-opt');
      if (!b || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return;
      ev.preventDefault();
      const all = [...box.querySelectorAll('.dd-opt')], step = ['ArrowRight', 'ArrowDown'].includes(ev.key) !== (document.dir === 'rtl') ? 1 : -1;
      pick(all[(all.indexOf(b) + step + all.length) % all.length], true);
    });
  }

  /* ── The choice pop-up ── */
  const busy = () => document.querySelector('.lyr.open, .confirm-overlay.open, .mss-done-overlay.open, .ob, #mssDone');
  async function maybeAsk() {
    if (!MSSEvents.on(SLUG, 'choice_popup') || !MSSEvents.on(SLUG, 'site_theme')) return;
    if (!/\/(index\.html)?$/.test(location.pathname)) return;
    const c = MSSEvents.choice(SLUG);
    if (c.popup_seen_on === runStart()) return;
    if (typeof mssAfterLaunch === 'function') await mssAfterLaunch();
    for (let i = 0; i < 20 && busy(); i++) await new Promise(r => setTimeout(r, 1500));   // another pop-up first
    if (busy() || !MSSEvents.on(SLUG, 'choice_popup') || document.getElementById('ddPick')) return;
    ask(c.popup_seen_on && c.theme ? 'back' : 'first');
  }
  // mode: 'first' (a new window) · 'back' (a re-release: your last choice) · 'change' (the chip, the footer)
  async function ask(mode) {
    await mssLoadScript('js/medals.js');
    if (document.getElementById('ddPick')) return;
    let picked = mode === 'first' ? DEFAULT : themeOf();
    const end = run()?.[1];
    const ov = document.createElement('div');
    ov.className = 'dd-pick-ov'; ov.id = 'ddPick';
    ov.innerHTML = `<div class="dd-pick" role="dialog" aria-labelledby="ddPickT" aria-describedby="ddPickM">
        <span class="dd-pick-grab" aria-hidden="true"></span>
        <button type="button" class="dp-close dd-pick-x" aria-label="Close">${icon('x', 18)}</button>
        ${heroHTML(130)}
        <span class="dd-pick-k">Event theme${end ? ` · until ${short(end)}` : ''}</span>
        <h2 class="dd-pick-t" id="ddPickT">${mode === 'back' ? 'Dunesday is back. Same side of the screen?' : mode === 'change' ? 'Event theme' : 'It’s Dunesday week. Pick your side of the screen.'}</h2>
        <p class="dd-pick-m" id="ddPickM">Changes MSF’s look while the event is on. Change it any time ${MSSEvents.signedIn() ? 'in Settings › Appearance' : 'at the bottom of any page'}.</p>
        ${optsHTML(picked, 'ddPickT')}
        <button type="button" class="dd-pick-go">Use ${nameOf(picked)}</button>
      </div>`;
    const go = ov.querySelector('.dd-pick-go');
    wireOpts(ov.querySelector('.dd-opts'), v => { picked = v; go.textContent = 'Use ' + nameOf(v); });
    const close = theme => {
      MSSDialog.close(ov); ov.remove();
      if (mode !== 'change' || theme) MSSEvents.choose(SLUG, { popup_seen_on: runStart(), ...(theme ? { theme } : {}) });
    };
    go.onclick = () => close(picked);
    ov.querySelector('.dd-pick-x').onclick = () => close();
    ov._mssClose = () => close();                         // backdrop, Esc
    ov.addEventListener('click', ev => { if (ev.target === ov) close(); });
    if (typeof mssSheetDrag === 'function') mssSheetDrag(ov.firstElementChild, () => close());
    document.body.appendChild(ov);
    MSSDialog.open(ov, { focus: '.dd-opt[aria-checked="true"]' });
  }

  /* ── The countdown chip in the top bar (computers), and "Event theme" in the footer's Appearance column
     (every page, phones too — guests have no Settings): both open the four options ── */
  function chip() {
    const right = document.querySelector('#dnav .nav-right'), ft = document.querySelector('.site-footer .ft-theme');
    if (!right || !ft) navWait();
    const spots = ft ? [ft, document.querySelector('.site-footer .ft-quick-row .mss-theme-sw')].filter(Boolean) : [];   // computers · phones
    const on = MSSEvents.on(SLUG, 'site_theme');
    let el = document.getElementById('ddChip');
    if (!on || themeOf() === 'normal') el?.remove();
    else if (right) {
      if (!el) { el = document.createElement('button'); el.type = 'button'; el.id = 'ddChip'; el.className = 'dd-chip'; el.onclick = () => ask('change'); right.prepend(el); }
      const end = run()?.[1], n = end ? daysLeft(end) : null;
      const when = n == null ? 'preview' : n <= 1 ? 'last day' : `${n} days left`;
      el.innerHTML = `<span class="dd-chip-n" translate="no">Dunesday</span><span class="dd-chip-d">${when}</span>`;
      el.setAttribute('aria-label', `Dunesday, ${when}. Change the event theme`);
    }
    if (!on) { document.querySelectorAll('.dd-foot').forEach(x => x.remove()); return; }
    spots.forEach(spot => {
      let fb = spot.nextElementSibling?.classList.contains('dd-foot') ? spot.nextElementSibling : null;
      if (!fb) { fb = document.createElement('button'); fb.type = 'button'; fb.className = 'dd-foot'; fb.onclick = () => ask('change'); spot.after(fb); }
      fb.innerHTML = `${icon('sparkles', 14)}<span>Event theme: <b>${nameOf(themeOf())}</b></span>`;
    });
  }

  // the top bar is drawn once the page knows who you are: the chip goes in as soon as it's there
  let waiting = null;
  function navWait() {
    if (waiting) return;
    waiting = new MutationObserver(() => {
      if (document.querySelector('#dnav .nav-right') && document.querySelector('.site-footer .ft-theme')) { waiting.disconnect(); waiting = null; chip(); }
    });
    waiting.observe(document.documentElement, { childList: true, subtree: true });
  }

  /* ── The wipe: Dunesday's light ⇄ dark repaints the art layer only ── */
  function wipe(theme, from) {
    if (themeOf() !== 'dunesday' || !from || from === theme) return;
    document.querySelectorAll('.dd-wipe, .dd-edge').forEach(x => x.remove());
    const dir = theme === 'dark' ? 'to-dark' : 'to-light';
    const old = document.createElement('div'), edge = document.createElement('div');
    old.className = 'dd-wipe ' + dir; old.dataset.skin = from === 'dark' ? 'doom' : 'dune';
    edge.className = 'dd-edge ' + dir;
    old.setAttribute('aria-hidden', 'true'); edge.setAttribute('aria-hidden', 'true');
    document.body.append(old, edge);
    setTimeout(() => { old.remove(); edge.remove(); }, 760);
  }

  /* ── Settings › Appearance › Event theme (only while it's live) ── */
  async function settings(el) {
    await mssLoadScript('js/medals.js');
    const end = run()?.[1], replies = MSSEvents.on(SLUG, 'character_replies');
    el.innerHTML = `<div class="dd-set">
        <h2 class="set-sub" id="ddSetT">Event theme</h2>
        <div class="dd-stage">${heroHTML(96)}
          <span class="dd-until">${end ? `Until ${short(end)}` : 'Preview'}</span>
          ${optsHTML(themeOf(), 'ddSetT')}
          <p class="dd-note">Doomsday and Dune keep MSF on dark or light; Dunesday follows your Light / Dark choice. ${end ? `After ${short(end)}` : 'When the event ends'} this section hides and everyone is back on Normal.${MSSEvents.signedIn() ? '' : ' Saved on this device.'}</p>
        </div>
        ${replies ? `<div class="set-card"><div class="set-row">
          <span class="set-ic">${icon('comment', 18)}</span>
          <div class="set-txt"><div class="set-name" id="ddRepL">Character replies</div><div class="set-desc" id="ddRepD">On the event’s two films, a character answers when you save a rating or a note.</div></div>
          <div class="set-ctl"><button type="button" class="push-switch" id="ddRepSw" role="switch" aria-checked="${MSSEvents.choice(SLUG).replies !== false}" aria-labelledby="ddRepL" aria-describedby="ddRepD"><span aria-hidden="true"></span></button></div>
        </div></div>` : ''}
      </div>`;
    wireOpts(el.querySelector('.dd-opts'), v => MSSEvents.choose(SLUG, { theme: v }));
    const sw = el.querySelector('#ddRepSw');
    if (sw) sw.onclick = () => { const on = sw.getAttribute('aria-checked') !== 'true'; sw.setAttribute('aria-checked', on); MSSEvents.choose(SLUG, { replies: on }); };
  }


  /* ════ Session 2 — the two titles ════ */
  const MEDAL = { dune: 'arrakis', doom: 'doomsday-clock' };          // each skin's official challenge (sql/152)
  const WHO = { doom: 'doom', dune: 'paul' };
  const skinsOn = () => MSSEvents.on(SLUG, 'title_skins');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = () => matchMedia('(max-width: 767px)').matches;
  const esc = v => escHTML(v == null ? '' : String(v));
  const scoreOf = e => { const v = e?.final_score ?? (e?.ratings ? calcFinal(e.ratings, e.cat) : null); return v == null || isNaN(v) ? null : Number(v); };

  // the save toast's words (config.js mssEntrySaved)
  const SAVED = {
    dune: { note: 'Note saved — written in the sand.', rating: 'Ratings saved — the desert remembers.', entry: 'Saved — written in the sand.' },
    doom: { note: 'Note saved. Locked in.', rating: 'Ratings saved. Locked in.', entry: 'Saved. Locked in.' },
  };
  const savedLine = (skin, kind) => skinsOn() ? SAVED[skin]?.[kind] || null : null;
  const answers = (skin, kind) => !!WHO[skin] && skinsOn() && (kind === 'rating' || kind === 'note')
    && MSSEvents.on(SLUG, 'character_replies') && MSSEvents.choice(SLUG).replies !== false;

  /* ── A save: (once the page has settled) the character's reply ── */
  function onSaved(ev) {
    const { entry: e, kind, skin, carried } = ev.detail || {};
    if (!skin || !skinsOn() || carried) return;                       // (the save moment itself is config.js mssSkinSaved)                                               // the reply comes on the page you go back to
    if (answers(skin, kind)) reply(skin, e, kind);
  }

  /* ── Character replies (lines.json) ── */
  let lines = null;
  const loadLines = () => lines || (lines = fetch('events/dunesday/lines.json').then(r => r.json()));
  async function reply(skin, e, kind) {
    let L;
    try { L = (await loadLines())[skin]; } catch { return; }
    if (!L) return;
    const v = scoreOf(e);
    const mood = kind === 'note' ? 'note' : v == null ? null : v < 8 ? 'low' : v >= 9.8 ? 'high' : 'mid';
    if (!mood || !L[mood]?.length) return;
    // every line of that mood, said one after another (owner, 2 Dec 2026: all of them, like a chat — not one)
    const said = L[mood].map(l => l.replace(/%S%/g, v != null ? v.toFixed(2) : ''));
    show({ who: WHO[skin], name: L.name, mark: L.mark, label: L.label[mood], lines: said, low: skin === 'doom' && mood === 'low', entry: e });
  }
  /* One card at a time; never takes focus. The lines arrive one by one (a beat of "typing" before each); a screen
     reader hears the whole reply once. It goes 6 s after the last line (paused while you're on it). */
  const GAP = 1100;                                                   // between lines
  function show(r) {
    document.querySelector('.dd-reply')?.remove();
    const el = document.createElement('div');
    el.className = 'dd-reply' + (r.low ? ' is-low' : '');
    el.dataset.who = r.who;
    el.innerHTML = `<span class="dd-mono" aria-hidden="true">${esc(r.mark)}</span>
      <div class="dd-said"><div class="dd-who">${esc(r.name)} · ${esc(r.label)}</div>
        <span class="sr-only" role="status">${esc(r.name)}: ${r.lines.map(esc).join(' ')}</span>
        <div class="dd-lines" aria-hidden="true"></div></div>
      <button type="button" class="dd-x" aria-label="Close">${icon('x', 16)}</button>
      ${r.low ? `<div class="dd-acts" hidden><button type="button" class="is-main" data-a="reconsider">Reconsider my score</button><button type="button" data-a="stand">Stand my ground</button></div>` : ''}`;
    let t = null, gone = false, done = false;
    const timers = [];
    const close = () => {
      if (gone) return; gone = true; clearTimeout(t); timers.forEach(clearTimeout);
      document.removeEventListener('pointerdown', outside, true);
      if (reduced()) { el.remove(); return; }
      el.classList.add('is-out'); setTimeout(() => el.remove(), 230);
    };
    const arm = () => { clearTimeout(t); if (done) t = setTimeout(close, 6000); };
    const outside = ev => { if (phone() && !el.contains(ev.target)) close(); };   // phones: a tap outside
    el.querySelector('.dd-x').onclick = close;
    el.addEventListener('click', ev => {
      const a = ev.target.closest('[data-a]')?.dataset.a; if (!a) return;
      close();
      // never changes the score — it takes you to it
      if (a === 'reconsider') typeof _deSetTab === 'function' ? _deSetTab('ratings', true) : goToDetail(r.entry.id, location.pathname.split('/').pop() || 'index.html', 'ratings');
    });
    el.addEventListener('pointerenter', () => clearTimeout(t)); el.addEventListener('pointerleave', arm);
    el.addEventListener('focusin', () => clearTimeout(t)); el.addEventListener('focusout', arm);
    let y0 = null;                                                    // phones: swipe it down
    el.addEventListener('pointerdown', ev => { y0 = ev.clientY; });
    el.addEventListener('pointerup', ev => { if (y0 != null && ev.clientY - y0 > 40) close(); y0 = null; });
    document.body.appendChild(el);
    setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
    const box = el.querySelector('.dd-lines');
    const finish = () => { done = true; const acts = el.querySelector('.dd-acts'); if (acts) acts.hidden = false; arm(); };
    if (reduced()) { box.innerHTML = r.lines.map(l => `<p class="dd-line">${esc(l)}</p>`).join(''); finish(); return; }
    r.lines.forEach((l, i) => timers.push(setTimeout(() => {
      box.querySelector('.dd-typing')?.remove();
      box.insertAdjacentHTML('beforeend', `<p class="dd-line">${esc(l)}</p>`);
      if (i < r.lines.length - 1) box.insertAdjacentHTML('beforeend', '<span class="dd-typing"><i></i><i></i><i></i></span>');
      else finish();
    }, i * GAP + (i ? 0 : 150))));
  }

  /* ── "Will you survive …?" — your real scores for the earlier films and your medal progress ── */
  let board = null;
  const official = () => board || (board = sb.rpc('official_challenges').then(({ data }) => {
    const list = Array.isArray(data) ? data : (data?.list || []);
    return Object.fromEntries(Object.entries(MEDAL).map(([skin, medal]) => [skin, list.find(c => c.medal === medal) || null]));
  }).catch(() => ({})));
  const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
  async function history(root, skin) {
    if (!MSSEvents.on(SLUG, 'medals')) return;
    const ch = (await official())[skin];
    if (!ch || !root.isConnected) return;
    const me = window._navUser?.id;
    const mine = me && typeof getEntries === 'function' ? await getEntries(me).catch(() => []) : [];
    const byId = new Map(mine.map(e => [`${e.tmdb_type || (mssIsMovieEntry(e) ? 'movie' : 'tv')}:${e.tmdb_id}`, e]));
    const films = [...(ch.titles || [])].sort((a, b) => (b.anytime ? 1 : 0) - (a.anytime ? 1 : 0) || 0);
    const earlier = films.filter(t => t.anytime), done = films.filter(t => t.done).length, seen = earlier.filter(t => t.done).length;
    const run = run_(), win = run ? `${short(run[0]).toUpperCase()} – ${short(run[1]).toUpperCase()}` : '';
    const html = `<section class="dd-hist" data-skin="${skin}" aria-labelledby="ddHistT-${skin}">
        <div class="dd-hist-top"><span class="dd-hist-k" id="ddHistT-${skin}">${skin === 'dune' ? 'Will you survive Arrakis?' : 'Will you survive Doomsday?'} · Your history</span>
          <span class="dd-hist-m">${me ? `Medal: ${done} of ${films.length}` : 'Sign in to earn the medal'}</span></div>
        <p class="dd-hist-t">${!me ? (skin === 'dune' ? 'The desert keeps score.' : 'Every stand counts.')
          : skin === 'dune' ? (seen ? `You’ve crossed this desert ${times(seen)} already.` : 'The desert is waiting for you.')
          : (seen ? `You’ve already stood with them ${times(seen)}.` : 'Your first stand is coming.')}</p>
        <ul class="dd-hist-films">${films.map(t => {
          const e = byId.get(`${t.tmdb_type}:${t.tmdb_id}`), v = scoreOf(e);
          return t.anytime
            ? `<li class="dd-film"><span class="dd-film-t" translate="no">${esc(t.title)}</span>${v != null ? `<span class="dd-film-s">${v.toFixed(2)}</span>` : ''}<span class="dd-film-w">${t.done ? '✓ Watched' : 'Not yet'}</span></li>`
            : `<li class="dd-film is-new"><span class="dd-film-t" translate="no">${esc(t.title)}</span><span class="dd-film-s">${t.done ? (v != null ? v.toFixed(2) : '✓') : esc(win)}</span><span class="dd-film-w">${t.done ? '✓ Watched in the window' : 'Watch it while Dunesday is on'}</span></li>`;
        }).join('')}</ul></section>`;
    root.querySelector('.dd-hist')?.remove();
    const panelBody = root.matches('.lyr-card') ? root.querySelector('.lyr-body') : null;
    if (panelBody) panelBody.insertAdjacentHTML('afterbegin', html);
    else root.querySelector('.tv-hero')?.insertAdjacentHTML('afterend', html);
  }
  const run_ = () => MSSEvents.state(SLUG).run;
  function onTitle(ev) {
    const { root, type, id } = ev.detail || {};
    const skin = skinsOn() && root ? mssSkin(type, id) : null;
    if (skin) history(root, skin);
  }

  /* ── Home: both medals, n / 2 (board 07) ── */
  async function banner() {
    if (!/\/(index\.html)?$/.test(location.pathname) || !MSSEvents.on(SLUG, 'medals') || !window._navUser) return;
    const grid = document.getElementById('mhGrid'); if (!grid || document.getElementById('ddBanner')) return;
    const b = await official(), all = Object.values(b).filter(Boolean);
    if (!all.length) return;
    const n = all.filter(c => (c.titles || []).length && c.titles.every(t => t.done)).length;
    if (n >= all.length) return;                                       // both earned: nothing left to ask
    const end = run_()?.[1], d = end ? daysLeft(end) : null;
    await mssLoadScript('js/medals.js');
    if (document.getElementById('ddBanner')) return;
    grid.insertAdjacentHTML('beforebegin', `<a class="dd-banner" id="ddBanner" href="challenges.html">
        <span class="dd-banner-m" aria-hidden="true">${MEDALS.map(k => MSSMedal.official(k, { size: 52 })).join('')}</span>
        <span class="dd-banner-t"><span class="dd-banner-k">Dunesday week${d != null ? ` · ${d <= 1 ? 'last day' : d + ' days left'}` : ''}</span>
          <span class="dd-banner-h">Watch both${end ? ` before ${short(end)}` : ''} for the medals</span></span>
        <span class="dd-banner-n" aria-label="${n} of ${all.length} medals">${n}/${all.length}</span></a>`);
  }

  /* ── The secret: Both Sides of the Screen — revealed once, the first page after it's yours ── */
  async function secretReveal() {
    const me = window._navUser?.id; if (!me || !MSSEvents.on(SLUG, 'medals')) return;
    try { if (localStorage.getItem('msf_secret_seen_both-sides')) return; } catch { return; }
    const { data } = await sb.rpc('my_badges', { p_user: me });
    const b = (data || []).find(x => x.kind === 'secret' && x.medal === 'both-sides');
    if (!b) return;
    try { localStorage.setItem('msf_secret_seen_both-sides', '1'); } catch {}
    if (typeof mssAfterLaunch === 'function') await mssAfterLaunch();
    await mssLoadScript('js/medals.js');
    const ov = document.createElement('div');
    ov.className = 'dd-pick-ov'; ov.id = 'ddReveal';
    ov.innerHTML = `<div class="dd-pick dd-reveal" role="dialog" aria-labelledby="ddRevT" aria-describedby="ddRevM">
        <button type="button" class="dp-close dd-pick-x" aria-label="Close">${icon('x', 18)}</button>
        <div class="dd-reveal-art" aria-hidden="true">${MSSMedal.secret('both-sides', { size: 150 })}</div>
        <span class="dd-hist-k">Secret medal</span>
        <h2 class="dd-pick-t" id="ddRevT">Both Sides of the Screen</h2>
        <p class="dd-pick-m" id="ddRevM">${esc(MSSMedal.SECRET['both-sides'].about)} It’s in your Achievement Cabinet now, and it stays.</p>
        <a class="dd-pick-go" href="cabinet.html">Open the cabinet</a></div>`;
    const close = () => { MSSDialog.close(ov); ov.remove(); };
    ov.querySelector('.dd-pick-x').onclick = close; ov._mssClose = close;
    ov.addEventListener('click', ev => { if (ev.target === ov) close(); });
    document.body.appendChild(ov);
    MSSDialog.open(ov, { focus: '.dd-pick-go' });
  }

  MSSEvents.register(SLUG, {
    paint(c) {
      const t = c.theme || DEFAULT;
      if (t === 'doom') return { force: 'dark', light: 'doom', dark: 'doom' };
      if (t === 'dune') return { force: 'light', light: 'dune', dark: 'dune' };
      if (t === 'dunesday') return { force: null, light: 'dune', dark: 'doom' };
      return null;                                      // Normal
    },
    start() {
      chip();
      document.addEventListener('mss:events', chip);
      document.addEventListener('mss:event-choice', chip);
      document.addEventListener('mss:entry-saved', onSaved);
      document.addEventListener('mss:title-shown', onTitle);
      const go = () => {
        maybeAsk();
        // a title already drawn before this loaded: its page (title.html, item.html) or an open panel
        const ps = window.mssPageSkin;
        if (ps) document.querySelectorAll('#tdContent, .tv-page').forEach(root => skinsOn() && history(root, ps));
        document.querySelectorAll('.lyr-card[data-skin]').forEach(root => skinsOn() && history(root, root.dataset.skin));
        setTimeout(() => { banner(); secretReveal().catch(() => {}); }, 1200);   // once the page is there
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { chip(); go(); }, { once: true });
      else go();
    },
    stop() {
      document.getElementById('ddChip')?.remove();
      document.querySelectorAll('.dd-foot').forEach(x => x.remove());
      waiting?.disconnect(); waiting = null;
      document.removeEventListener('mss:events', chip);
      document.removeEventListener('mss:event-choice', chip);
      document.removeEventListener('mss:entry-saved', onSaved);
      document.removeEventListener('mss:title-shown', onTitle);
      document.querySelectorAll('.dd-reply, .dd-hist, #ddBanner').forEach(x => x.remove());
      const ov = document.getElementById('ddPick');
      if (ov) { MSSDialog.close(ov); ov.remove(); }
    },
    mode: wipe,
    settings,
    savedLine,
    answers,
  });
})();
