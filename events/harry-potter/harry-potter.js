/* ══════════════════════════════════════════════════════════════════════
   events/harry-potter/harry-potter.js — the Harry Potter event (sql/183; 25–31 December 2026, the HBO series' premiere
   week): the choice pop-up, the change between Great Hall and Castle at Night, the countdown chip in the top bar, its
   block in Settings › Appearance and the Home banner for the Harry Potter Challenge. Loaded only while it's live
   (js/events.js). Looks: harry-potter.css. How events work: docs/event-themes.md (built like events/christmas/).

   Site theme — your choice, until the window ends (then everyone is back on Normal). The looks are in events/registry.json;
   Admin › Events turns each on / off, picks the default and the order:
     Harry Potter     Great Hall in light mode, Castle at Night in dark (follows the Light / Dark switch) — the default
     Great Hall       always the light parchment look          Castle at Night  always the dark look
     Normal           the usual MSF
   Title skins (the event's switch): the eight films and the series wear Castle at Night on their pages, panels and cards
   during the window (event_titles, skin hp-night, kept dark: skinModes).
   The challenge (sql/183: all eight films Watched + the series in your library, 25–31 Dec, the Harry Potter 2026 medal)
   is its own thing: it counts and gives the medal whatever look you picked, Normal too. Here only the Home banner points
   to it (the event's "medals" switch), on every look.
══════════════════════════════════════════════════════════════════════ */
(() => {
  const SLUG = 'harry-potter', MEDAL = 'harry-potter-2026';
  const opts = () => MSSEvents.looks(SLUG).filter(t => t.on);                     // the looks Admin › Events left on
  const fallback = () => MSSEvents.defaultLook(SLUG)?.key || 'normal';
  const nameOf = v => (MSSEvents.looks(SLUG).find(t => t.key === v) || {}).name || 'Normal';
  const themeOf = () => MSSEvents.themeOf(SLUG) || 'normal';
  const shown = () => MSSEvents.current()?.slug === SLUG;                          // Harry Potter is the look on the site now
  const esc = v => escHTML(v == null ? '' : String(v));
  const day = s => new Date(s + 'T12:00:00');
  const short = s => day(s).toLocaleDateString(document.documentElement.lang || undefined, { month: 'short', day: 'numeric' });
  const daysLeft = end => Math.round((day(end) - day(new Date().toLocaleDateString('en-CA'))) / 864e5) + 1;
  const run = () => MSSEvents.state(SLUG).run;                 // [from, to] while live; null in a preview
  const runStart = () => run()?.[0] || new Date().toLocaleDateString('en-CA');
  const home = () => /\/(index\.html)?$/.test(location.pathname);

  /* ── The looks: a radiogroup of picture tiles (the pop-up and Settings) ── */
  function optsHTML(cur, labelledBy) {
    return `<div class="hp-opts" role="radiogroup" aria-labelledby="${labelledBy}">${opts().map(({ key: v, name, sub }) =>
      `<button type="button" class="hp-opt" role="radio" data-v="${esc(v)}" aria-checked="${v === cur}" tabindex="${v === cur ? 0 : -1}">
        <span class="hp-sw" data-o="${esc(v)}" aria-hidden="true"></span>
        <span class="hp-opt-txt"><b>${esc(name)}</b><small>${esc(sub || '')}</small></span><span class="hp-radio" aria-hidden="true">${icon('check', 12)}</span></button>`).join('')}</div>`;
  }
  // the medal on its own night (its stage and scene, js/medals.js), HARRY POTTER in antique gold
  const heroHTML = size => `<div class="${MSSMedal.stageCls(MEDAL)} hp-hero" style="${escHTML(MSSMedal.stage(MEDAL))}" aria-hidden="true"><span>${MSSMedal.official(MEDAL, { size })}</span><span class="hp-name" translate="no">Harry Potter</span></div>`;
  function wireOpts(box, onPick) {
    const pick = (b, focus) => {
      box.querySelectorAll('.hp-opt').forEach(x => { const sel = x === b; x.setAttribute('aria-checked', sel); x.tabIndex = sel ? 0 : -1; });
      if (focus) b.focus();
      onPick(b.dataset.v);
    };
    box.addEventListener('click', ev => { const b = ev.target.closest('.hp-opt'); if (b) pick(b); });
    box.addEventListener('keydown', ev => {
      const b = ev.target.closest('.hp-opt');
      if (!b || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return;
      ev.preventDefault();
      const all = [...box.querySelectorAll('.hp-opt')], step = ['ArrowRight', 'ArrowDown'].includes(ev.key) !== (document.dir === 'rtl') ? 1 : -1;
      pick(all[(all.indexOf(b) + step + all.length) % all.length], true);
    });
  }

  /* ── The choice pop-up: on Home, after the launch screen and any other pop-up, once per window ── */
  const busy = () => document.querySelector('.lyr.open, .confirm-overlay.open, .mss-done-overlay.open, .ob, #mssDone, #ddPick, #xmPick, #mssEvtPick');
  async function maybeAsk() {
    if (!MSSEvents.on(SLUG, 'choice_popup') || !MSSEvents.on(SLUG, 'site_theme') || !opts().some(t => !t.normal) || !home()) return;
    const c = MSSEvents.choice(SLUG);
    if (c.popup_seen_on === runStart()) return;
    if (typeof mssAfterLaunch === 'function') await mssAfterLaunch();
    for (let i = 0; i < 30 && busy(); i++) await new Promise(r => setTimeout(r, 1500));   // another pop-up (Christmas's) first
    if (busy() || !MSSEvents.on(SLUG, 'choice_popup') || document.getElementById('hpPick')) return;
    ask(c.popup_seen_on && c.theme ? 'back' : 'first');
  }
  // mode: 'first' (a new window) · 'back' (it returns: your last choice) · 'change' (the chip, the footer)
  async function ask(mode) {
    await mssLoadScript('js/medals.js');
    if (document.getElementById('hpPick')) return;
    let picked = mode === 'first' ? fallback() : themeOf();
    const end = run()?.[1];
    const ov = document.createElement('div');
    ov.className = 'hp-pick-ov'; ov.id = 'hpPick';
    ov.innerHTML = `<div class="hp-pick" role="dialog" aria-labelledby="hpPickT" aria-describedby="hpPickM">
        <span class="hp-pick-grab" aria-hidden="true"></span>
        <button type="button" class="dp-close hp-pick-x" aria-label="Close">${icon('x', 18)}</button>
        ${heroHTML(130)}
        <span class="hp-pick-k">Event theme${end ? ` · until ${short(end)}` : ''}</span>
        <h2 class="hp-pick-t" id="hpPickT">${mode === 'back' ? 'Harry Potter is back. The same look?' : mode === 'change' ? 'Event theme' : 'The new series is here. Candlelight or midnight?'}</h2>
        <p class="hp-pick-m" id="hpPickM">Changes MSF’s look for the premiere week. The Harry Potter Challenge counts whichever you pick, Normal too. Change it any time ${MSSEvents.signedIn() ? 'in Settings › Appearance' : 'at the bottom of any page'}.</p>
        ${optsHTML(picked, 'hpPickT')}
        <button type="button" class="hp-go">Use ${esc(nameOf(picked))}</button>
      </div>`;
    const go = ov.querySelector('.hp-go');
    wireOpts(ov.querySelector('.hp-opts'), v => { picked = v; go.textContent = 'Use ' + nameOf(v); });
    const close = theme => {
      MSSDialog.close(ov); ov.remove();
      if (mode !== 'change' || theme) MSSEvents.choose(SLUG, { popup_seen_on: runStart(), ...(theme ? { theme } : {}) });
    };
    go.onclick = () => close(picked);
    ov.querySelector('.hp-pick-x').onclick = () => close();
    ov._mssClose = () => close();
    ov.addEventListener('click', ev => { if (ev.target === ov) close(); });
    if (typeof mssSheetDrag === 'function') mssSheetDrag(ov.firstElementChild, () => close());
    document.body.appendChild(ov);
    MSSDialog.open(ov, { focus: '.hp-opt[aria-checked="true"]' });
  }

  /* ── The countdown chip in the top bar (computers), while Harry Potter is the look ── */
  function chip() {
    const right = document.querySelector('#dnav .nav-right');
    if (!right) navWait();
    let el = document.getElementById('hpChip');
    if (!MSSEvents.on(SLUG, 'site_theme') || !shown()) el?.remove();
    else if (right) {
      if (!el) { el = document.createElement('button'); el.type = 'button'; el.id = 'hpChip'; el.className = 'hp-chip'; el.onclick = () => MSSEvents.ask(); right.prepend(el); }
      const end = run()?.[1], n = end ? daysLeft(end) : null;
      const when = n == null ? 'preview' : n <= 1 ? 'last day' : `${n} days left`;
      el.innerHTML = `<span class="hp-chip-n" translate="no">Harry Potter</span><span class="hp-chip-d">${when}</span>`;
      el.setAttribute('aria-label', `Harry Potter, ${when}. Change the event theme`);
    }
  }
  let waiting = null;
  function navWait() {
    if (waiting) return;
    waiting = new MutationObserver(() => { if (document.querySelector('#dnav .nav-right')) { waiting.disconnect(); waiting = null; chip(); } });
    waiting.observe(document.documentElement, { childList: true, subtree: true });
  }

  /* ── Harry Potter follows Light / Dark: Great Hall ⇄ Castle at Night, the old art fades out over the new ── */
  function change(theme, from) {
    if (!shown() || themeOf() !== 'harry-potter' || !from || from === theme) return;
    document.querySelectorAll('.hp-fade').forEach(x => x.remove());
    const old = document.createElement('div');
    old.className = 'hp-fade'; old.dataset.skin = from === 'dark' ? 'hp-night' : 'hp-hall'; old.setAttribute('aria-hidden', 'true');
    document.body.append(old);
    setTimeout(() => old.remove(), 700);
  }

  /* ── Settings › Appearance › Event theme (only while it's live, and the only event live) ── */
  async function settings(el) {
    await mssLoadScript('js/medals.js');
    const end = run()?.[1];
    el.innerHTML = `<div class="hp-set">
        <h2 class="set-sub" id="hpSetT">Event theme</h2>
        <div class="hp-stage">${heroHTML(96)}
          <span class="hp-until">${end ? `Until ${short(end)}` : 'Preview'}</span>
          ${optsHTML(themeOf(), 'hpSetT')}
          <p class="hp-note">Great Hall keeps MSF light and Castle at Night keeps it dark; Harry Potter follows your Light / Dark choice. ${end ? `After ${short(end)}` : 'When the event ends'} this section hides and everyone is back on Normal.${MSSEvents.signedIn() ? '' : ' Saved on this device.'}</p>
        </div>
      </div>`;
    wireOpts(el.querySelector('.hp-opts'), v => MSSEvents.choose(SLUG, { theme: v }));
  }

  /* ── Home: the Harry Potter Challenge — "Harry Potter · 6 days left — All eight films watched and the series in your library · 7/9".
     On every look (Normal too). Gone once the medal is yours. ── */
  async function banner() {
    if (!home() || !MSSEvents.on(SLUG, 'medals') || !window._navUser) return;
    const grid = document.getElementById('mhGrid'); if (!grid || document.getElementById('hpBanner')) return;
    let c = null;
    try { const { data } = await sb.rpc('official_challenges_v2'); c = (Array.isArray(data) ? data : data?.list || []).find(x => x.medal === MEDAL) || null; } catch {}
    if (!c || c.my_finished_at || !document.getElementById('mhGrid') || document.getElementById('hpBanner')) return;
    const end = run()?.[1], d = end ? daysLeft(end) : null, goal = c.goal || 1, n = Math.min(goal, c.my_progress || 0), joined = c.my_status === 'joined';
    await mssLoadScript('js/medals.js');
    if (document.getElementById('hpBanner')) return;
    const html = `<a class="hp-banner" id="hpBanner" href="challenges.html">
        <span class="hp-banner-m" aria-hidden="true">${MSSMedal.official(MEDAL, { size: 48 })}</span>
        <span class="hp-banner-t"><span class="hp-banner-k">Harry Potter${d != null ? ` · ${d <= 1 ? 'last day' : d + ' days left'}` : ''}</span>
          <span class="hp-banner-h">${joined ? 'All eight films watched and the series in your library' : 'Join: all eight films watched, the series in your library'}</span></span>
        <span class="hp-banner-n" aria-label="${n} of ${goal}">${n}/${goal}</span></a>`;
    grid.insertAdjacentHTML('beforebegin', html);
  }

  MSSEvents.register(SLUG, {
    start() {
      chip();
      document.addEventListener('mss:events', chip);
      document.addEventListener('mss:event-choice', chip);
      const go = () => { maybeAsk(); setTimeout(() => banner().catch(() => {}), 1200); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { chip(); go(); }, { once: true });
      else go();
    },
    stop() {
      document.getElementById('hpChip')?.remove();
      document.getElementById('hpBanner')?.remove();
      waiting?.disconnect(); waiting = null;
      document.removeEventListener('mss:events', chip);
      document.removeEventListener('mss:event-choice', chip);
      const ov = document.getElementById('hpPick');
      if (ov) { MSSDialog.close(ov); ov.remove(); }
    },
    mode: change,
    ask,
    settings,
    skinModes: { 'hp-night': 'dark' },
  });
})();
