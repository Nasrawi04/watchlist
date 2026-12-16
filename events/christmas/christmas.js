/* ══════════════════════════════════════════════════════════════════════
   events/christmas/christmas.js — the Christmas event (sql/182; 24–26 December 2026): the choice pop-up, the change
   between Morning and Night, the countdown chip in the top bar, its block in Settings › Appearance and the Home banner
   for the Christmas Movie Challenge. Loaded only while it's live (js/events.js). Looks: christmas.css. How events work:
   docs/event-themes.md.

   Site theme — your choice, until the window ends (then everyone is back on Normal). The looks and how each paints the
   page are in events/registry.json; Admin › Events turns each on / off, picks the default and the order:
     Christmas          Morning in light mode, Night in dark (follows the Light / Dark switch) — the default
     Christmas Morning  always the light look           Christmas Night  always the dark look
     Normal             the usual MSF
   The challenge (sql/171: watch one of ten Christmas classics, 24–26 Dec, the Christmas 2026 medal) is its own thing:
   it counts and gives the medal whatever look you picked, Normal too. Here only the Home banner points to it
   (the event's "medals" switch), on every look.
══════════════════════════════════════════════════════════════════════ */
(() => {
  const SLUG = 'christmas', MEDAL = 'christmas-2026';
  const opts = () => MSSEvents.looks(SLUG).filter(t => t.on);                     // the looks Admin › Events left on
  const fallback = () => MSSEvents.defaultLook(SLUG)?.key || 'normal';
  const nameOf = v => (MSSEvents.looks(SLUG).find(t => t.key === v) || {}).name || 'Normal';
  const themeOf = () => MSSEvents.themeOf(SLUG) || 'normal';
  const shown = () => MSSEvents.current()?.slug === SLUG;                          // Christmas is the look on the site now
  const esc = v => escHTML(v == null ? '' : String(v));
  const day = s => new Date(s + 'T12:00:00');
  const short = s => day(s).toLocaleDateString(document.documentElement.lang || undefined, { month: 'short', day: 'numeric' });
  const daysLeft = end => Math.round((day(end) - day(new Date().toLocaleDateString('en-CA'))) / 864e5) + 1;
  const run = () => MSSEvents.state(SLUG).run;                 // [from, to] while live; null in a preview
  const runStart = () => run()?.[0] || new Date().toLocaleDateString('en-CA');
  const home = () => /\/(index\.html)?$/.test(location.pathname);

  /* ── The looks: a radiogroup of picture tiles (the pop-up and Settings) ── */
  function optsHTML(cur, labelledBy) {
    return `<div class="xm-opts" role="radiogroup" aria-labelledby="${labelledBy}">${opts().map(({ key: v, name, sub }) =>
      `<button type="button" class="xm-opt" role="radio" data-v="${esc(v)}" aria-checked="${v === cur}" tabindex="${v === cur ? 0 : -1}">
        <span class="xm-sw" data-o="${esc(v)}" aria-hidden="true"></span>
        <span class="xm-opt-txt"><b>${esc(name)}</b><small>${esc(sub || '')}</small></span><span class="xm-radio" aria-hidden="true">${icon('check', 12)}</span></button>`).join('')}</div>`;
  }
  // the medal on its own night (its stage and scene, js/medals.js), CHRISTMAS in gold
  const heroHTML = size => `<div class="${MSSMedal.stageCls(MEDAL)} xm-hero" style="${escHTML(MSSMedal.stage(MEDAL))}" aria-hidden="true"><span>${MSSMedal.official(MEDAL, { size })}</span><span class="xm-name" translate="no">Christmas</span></div>`;
  function wireOpts(box, onPick) {
    const pick = (b, focus) => {
      box.querySelectorAll('.xm-opt').forEach(x => { const sel = x === b; x.setAttribute('aria-checked', sel); x.tabIndex = sel ? 0 : -1; });
      if (focus) b.focus();
      onPick(b.dataset.v);
    };
    box.addEventListener('click', ev => { const b = ev.target.closest('.xm-opt'); if (b) pick(b); });
    box.addEventListener('keydown', ev => {
      const b = ev.target.closest('.xm-opt');
      if (!b || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return;
      ev.preventDefault();
      const all = [...box.querySelectorAll('.xm-opt')], step = ['ArrowRight', 'ArrowDown'].includes(ev.key) !== (document.dir === 'rtl') ? 1 : -1;
      pick(all[(all.indexOf(b) + step + all.length) % all.length], true);
    });
  }

  /* ── The choice pop-up: on Home, after the launch screen and any other pop-up, once per window ── */
  const busy = () => document.querySelector('.lyr.open, .confirm-overlay.open, .mss-done-overlay.open, .ob, #mssDone, #ddPick, #mssEvtPick');
  async function maybeAsk() {
    if (!MSSEvents.on(SLUG, 'choice_popup') || !MSSEvents.on(SLUG, 'site_theme') || !opts().some(t => !t.normal) || !home()) return;
    const c = MSSEvents.choice(SLUG);
    if (c.popup_seen_on === runStart()) return;
    if (typeof mssAfterLaunch === 'function') await mssAfterLaunch();
    for (let i = 0; i < 30 && busy(); i++) await new Promise(r => setTimeout(r, 1500));   // another pop-up (Dunesday's) first
    if (busy() || !MSSEvents.on(SLUG, 'choice_popup') || document.getElementById('xmPick')) return;
    ask(c.popup_seen_on && c.theme ? 'back' : 'first');
  }
  // mode: 'first' (a new window) · 'back' (it returns: your last choice) · 'change' (the chip, the footer)
  async function ask(mode) {
    await mssLoadScript('js/medals.js');
    if (document.getElementById('xmPick')) return;
    let picked = mode === 'first' ? fallback() : themeOf();
    const end = run()?.[1];
    const ov = document.createElement('div');
    ov.className = 'xm-pick-ov'; ov.id = 'xmPick';
    ov.innerHTML = `<div class="xm-pick" role="dialog" aria-labelledby="xmPickT" aria-describedby="xmPickM">
        <span class="xm-pick-grab" aria-hidden="true"></span>
        <button type="button" class="dp-close xm-pick-x" aria-label="Close">${icon('x', 18)}</button>
        ${heroHTML(130)}
        <span class="xm-pick-k">Event theme${end ? ` · until ${short(end)}` : ''}</span>
        <h2 class="xm-pick-t" id="xmPickT">${mode === 'back' ? 'Christmas is back. The same look?' : mode === 'change' ? 'Event theme' : 'Merry Christmas. Morning or night?'}</h2>
        <p class="xm-pick-m" id="xmPickM">Changes MSF’s look for Christmas. The Christmas Movie Challenge counts whichever you pick, Normal too. Change it any time ${MSSEvents.signedIn() ? 'in Settings › Appearance' : 'at the bottom of any page'}.</p>
        ${optsHTML(picked, 'xmPickT')}
        <button type="button" class="xm-go">Use ${esc(nameOf(picked))}</button>
      </div>`;
    const go = ov.querySelector('.xm-go');
    wireOpts(ov.querySelector('.xm-opts'), v => { picked = v; go.textContent = 'Use ' + nameOf(v); });
    const close = theme => {
      MSSDialog.close(ov); ov.remove();
      if (mode !== 'change' || theme) MSSEvents.choose(SLUG, { popup_seen_on: runStart(), ...(theme ? { theme } : {}) });
    };
    go.onclick = () => close(picked);
    ov.querySelector('.xm-pick-x').onclick = () => close();
    ov._mssClose = () => close();
    ov.addEventListener('click', ev => { if (ev.target === ov) close(); });
    if (typeof mssSheetDrag === 'function') mssSheetDrag(ov.firstElementChild, () => close());
    document.body.appendChild(ov);
    MSSDialog.open(ov, { focus: '.xm-opt[aria-checked="true"]' });
  }

  /* ── The countdown chip in the top bar (computers), while Christmas is the look ── */
  function chip() {
    const right = document.querySelector('#dnav .nav-right');
    if (!right) navWait();
    let el = document.getElementById('xmChip');
    if (!MSSEvents.on(SLUG, 'site_theme') || !shown()) el?.remove();
    else if (right) {
      if (!el) { el = document.createElement('button'); el.type = 'button'; el.id = 'xmChip'; el.className = 'xm-chip'; el.onclick = () => MSSEvents.ask(); right.prepend(el); }
      const end = run()?.[1], n = end ? daysLeft(end) : null;
      const when = n == null ? 'preview' : n <= 1 ? 'last day' : `${n} days left`;
      el.innerHTML = `<span class="xm-chip-n" translate="no">Christmas</span><span class="xm-chip-d">${when}</span>`;
      el.setAttribute('aria-label', `Christmas, ${when}. Change the event theme`);
    }
  }
  let waiting = null;
  function navWait() {
    if (waiting) return;
    waiting = new MutationObserver(() => { if (document.querySelector('#dnav .nav-right')) { waiting.disconnect(); waiting = null; chip(); } });
    waiting.observe(document.documentElement, { childList: true, subtree: true });
  }

  /* ── Christmas follows Light / Dark: Morning ⇄ Night, the old art fades out over the new ── */
  function change(theme, from) {
    if (!shown() || themeOf() !== 'christmas' || !from || from === theme) return;
    document.querySelectorAll('.xm-fade').forEach(x => x.remove());
    const old = document.createElement('div');
    old.className = 'xm-fade'; old.dataset.skin = from === 'dark' ? 'xmas-night' : 'xmas-morning'; old.setAttribute('aria-hidden', 'true');
    document.body.append(old);
    setTimeout(() => old.remove(), 700);
  }

  /* ── Settings › Appearance › Event theme (only while it's live, and the only event live) ── */
  async function settings(el) {
    await mssLoadScript('js/medals.js');
    const end = run()?.[1];
    el.innerHTML = `<div class="xm-set">
        <h2 class="set-sub" id="xmSetT">Event theme</h2>
        <div class="xm-stage">${heroHTML(96)}
          <span class="xm-until">${end ? `Until ${short(end)}` : 'Preview'}</span>
          ${optsHTML(themeOf(), 'xmSetT')}
          <p class="xm-note">Christmas Morning keeps MSF light and Christmas Night keeps it dark; Christmas follows your Light / Dark choice. ${end ? `After ${short(end)}` : 'When the event ends'} this section hides and everyone is back on Normal.${MSSEvents.signedIn() ? '' : ' Saved on this device.'}</p>
        </div>
      </div>`;
    wireOpts(el.querySelector('.xm-opts'), v => MSSEvents.choose(SLUG, { theme: v }));
  }

  /* ── Home: the Christmas Movie Challenge — "Christmas · 2 days left — Watch one Christmas classic for the medal · 0/1".
     On every look (Normal too). Gone once the medal is yours. ── */
  async function banner() {
    if (!home() || !MSSEvents.on(SLUG, 'medals') || !window._navUser) return;
    const grid = document.getElementById('mhGrid'); if (!grid || document.getElementById('xmBanner')) return;
    let c = null;
    try { const { data } = await sb.rpc('official_challenges_v2'); c = (Array.isArray(data) ? data : data?.list || []).find(x => x.medal === MEDAL) || null; } catch {}
    if (!c || c.my_finished_at || !document.getElementById('mhGrid') || document.getElementById('xmBanner')) return;
    const end = run()?.[1], d = end ? daysLeft(end) : null, goal = c.goal || 1, n = Math.min(goal, c.my_progress || 0), joined = c.my_status === 'joined';
    await mssLoadScript('js/medals.js');
    if (document.getElementById('xmBanner')) return;
    const html = `<a class="xm-banner" id="xmBanner" href="challenges.html">
        <span class="xm-banner-m" aria-hidden="true">${MSSMedal.official(MEDAL, { size: 52 })}</span>
        <span class="xm-banner-t"><span class="xm-banner-k">Christmas${d != null ? ` · ${d <= 1 ? 'last day' : d + ' days left'}` : ''}</span>
          <span class="xm-banner-h">${joined ? 'Watch one Christmas classic for the medal' : 'Join, then watch one Christmas classic for the medal'}</span></span>
        <span class="xm-banner-n" aria-label="${n} of ${goal}">${n}/${goal}</span></a>`;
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
      document.getElementById('xmChip')?.remove();
      document.getElementById('xmBanner')?.remove();
      waiting?.disconnect(); waiting = null;
      document.removeEventListener('mss:events', chip);
      document.removeEventListener('mss:event-choice', chip);
      const ov = document.getElementById('xmPick');
      if (ov) { MSSDialog.close(ov); ov.remove(); }
    },
    mode: change,
    ask,
    settings,
  });
})();
