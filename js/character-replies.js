/* ══════════════════════════════════════════════════════════════════════
   character-replies.js — MSSReplies: the Easter egg on Dune: Part Three and Avengers: Doomsday (owner, 11 Dec 2026:
   "a mysterious, exclusive transmission from the movie's universe").

   WHEN: a watch of one of the two is finished AND rated for the first time — a first watch or a rewatch, each watch
   once (config.js mssTxCheck: the finished, rated watches before the save vs after it, plus this device's memory).
   Editing a rating, a note or anything else never sends it. Off with Settings › Preferences › Character replies
   (the Dunesday choice 'replies') or the admin's switch on that event — as before.

   WHAT: in place of the save toast, a transmission in three stages —
     1. the interruption: the page dims, "Incoming transmission" in the site's own type, held long enough to read;
     2. the transformation: that alert opens into the title's world — Dune: dusk desert, drifting sand, warm gold,
        a prophetic message; Doom: dark gunmetal, deep green, scan lines, an encrypted channel — and the sender;
     3. the messages: one by one, as if being sent (Dune: they settle out of the sand; Doom: they decrypt), each
        staying, each with time to be read. It never closes itself: ✕ (or Esc) closes, "Preserve This Moment" opens
        Create card on its Transmission card for that watch.
     Either way the moment ends once: 'mss:tx-over' { entry } — after ✕, or when that Create card closes (the Edit page leaves then).
   The lines and the moods are events/dunesday/lines.json (unchanged): low under 8.00 · mid · high 9.80 and up, the
   score being that watch's. pick(skin, score) is shared with Create card (create-card.js), which always works it
   out again from the watch's CURRENT score — the animation shows the score it was sent for.
   Looks: css/title-skins.css (.tx). Reduced motion: no dust, no scrambling — the stages fade, the messages arrive together.

     MSSReplies.pick(skin, score)               → Promise<{ who, name, mark, mood, label, lines } | null>
     MSSReplies.transmit({ skin, entry, watch, score })
   ══════════════════════════════════════════════════════════════════════ */
const MSSReplies = (() => {
  const WHO = { doom: 'doom', dune: 'paul' };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = v => escHTML(v == null ? '' : String(v));
  // each title's own voice around the messages (the messages themselves are lines.json)
  const WORLD = {
    dune: { alert: 'Incoming transmission', sub: 'A signal from the deep desert', from: 'A message from Arrakis' },
    doom: { alert: 'Incoming transmission', sub: 'Encrypted channel · Origin: Latveria', from: 'Classified · Latverian channel' },
  };

  let lines = null;
  const loadLines = () => lines || (lines = fetch('events/dunesday/lines.json').then(r => r.json()).catch(err => { lines = null; throw err; }));
  const moodOf = v => v == null ? null : v < 8 ? 'low' : v >= 9.8 ? 'high' : 'mid';
  // the messages for a score — every line of its mood, in order, %S% = that score
  async function pick(skin, score) {
    if (!WHO[skin] || score == null || isNaN(score)) return null;
    let L;
    try { L = (await loadLines())[skin]; } catch { return null; }
    const v = Number(score), mood = moodOf(v);
    if (!L || !L[mood]?.length) return null;
    return { who: WHO[skin], name: L.name, mark: L.mark, mood, label: L.label[mood], lines: L[mood].map(l => l.replace(/%S%/g, v.toFixed(2))) };
  }

  /* ── the transmission ── */
  let live = null;
  async function transmit({ skin, entry, watch, score }) {
    const done = kept => {
      document.dispatchEvent(new CustomEvent('mss:tx-closed', { detail: { entry, watch, kept } }));
      if (!kept) document.dispatchEvent(new CustomEvent('mss:tx-over', { detail: { entry } }));
    };
    const r = await pick(skin, score);
    if (!r || live) { if (!live) showToast('Saved!'); done(false); return; }   // couldn't send it: the usual toast
    // its looks (css/title-skins.css) in place before anything shows — never a frame of it unstyled
    if (typeof mssSkinCss === 'function') mssSkinCss();
    const css = document.getElementById('mssSkinCss');
    if (css && !css.sheet) await new Promise(ok => { css.addEventListener('load', ok, { once: true }); css.addEventListener('error', ok, { once: true }); setTimeout(ok, 3000); });
    const W = WORLD[skin], rm = reduced(), many = (Number(entry?.ratings?._rewatch_count) || 1) > 1;
    const el = document.createElement('div');
    el.className = 'tx';
    el.dataset.who = r.who;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'txName');
    el.innerHTML = `<div class="tx-dim" aria-hidden="true"></div>
      <div class="tx-world" aria-hidden="true"><canvas class="tx-dust"></canvas><i class="tx-scan"></i><i class="tx-glow"></i></div>
      <div class="tx-alert" role="status"><i class="tx-pulse" aria-hidden="true"></i><span class="tx-alert-t"><b>${esc(W.alert)}</b><small>${esc(W.sub)}</small></span></div>
      <section class="tx-panel">
        <i class="tx-corner is-tl" aria-hidden="true"></i><i class="tx-corner is-tr" aria-hidden="true"></i><i class="tx-corner is-bl" aria-hidden="true"></i><i class="tx-corner is-br" aria-hidden="true"></i>
        <header class="tx-id">
          <span class="tx-mono" aria-hidden="true">${esc(r.mark)}</span>
          <div class="tx-id-t"><small class="tx-from">${esc(W.from)}</small><h2 class="tx-name" id="txName">${esc(r.name)}</h2>
            <span class="tx-meta"><b>${esc(r.label)}</b> · ${many ? esc(mssWatchLabel(watch)) + ' · ' : ''}${Number(score).toFixed(2)}</span></div>
        </header>
        <ol class="tx-msgs" aria-live="polite"></ol>
        <div class="tx-acts"><button type="button" class="tx-keep">${icon('image', 16)}<span>Preserve This Moment</span></button></div>
      </section>
      <button type="button" class="tx-x" aria-label="Close transmission">${icon('x', 18)}</button>`;
    const opener = document.activeElement;
    let gone = false, stopDust = () => {};
    const timers = [];
    const close = (kept = false) => {
      if (gone) return; gone = true; live = null;
      done(kept);
      timers.forEach(clearTimeout); stopDust();
      document.removeEventListener('keydown', onKey, true);
      el.classList.add('is-out');
      setTimeout(() => { el.remove(); mssUnlockScroll('tx'); try { opener?.focus?.({ preventScroll: true }); } catch {} }, rm ? 120 : 520);
    };
    const onKey = ev => {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); return; }
      if (ev.key !== 'Tab') return;                                    // keep Tab inside: ✕ and (once there) the button
      const f = [...el.querySelectorAll('button')].filter(b => getComputedStyle(b).visibility !== 'hidden');
      const i = f.indexOf(document.activeElement);
      ev.preventDefault();
      f[(i + (ev.shiftKey ? f.length - 1 : 1)) % f.length]?.focus();
    };
    el.querySelector('.tx-x').onclick = () => close();
    el.querySelector('.tx-keep').onclick = async () => {
      close(true);
      const over = () => document.dispatchEvent(new CustomEvent('mss:tx-over', { detail: { entry } }));
      try {
        if (typeof createShareCard !== 'function') await mssLoadScript('js/create-card.js');
        await createShareCard(entry, 4, false, { watch, onClose: over });
      } catch (err) { if (typeof _cardPanel === 'undefined' || !_cardPanel) over(); console.error('Create card:', err); showToast('Couldn’t open Create card — try again from the title.', 'err'); }
    };
    live = el;
    mssLockScroll('tx');
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(el);
    el.querySelector('.tx-x').focus({ preventScroll: true });
    const list = el.querySelector('.tx-msgs');
    const later = (ms, fn) => timers.push(setTimeout(fn, ms));

    if (rm) {   // reduced motion: the same stages, as fades — every message at once
      el.classList.add('is-s1');
      later(1400, () => {
        el.classList.add('is-s2', 'is-s3', 'is-done');
        list.innerHTML = r.lines.map((l, i) => lineHTML(r, l, i)).join('');
      });
      return;
    }
    // 1 · the interruption
    void el.offsetWidth;                       // laid out first, so the dim and the alert transition in
    later(20, () => el.classList.add('is-s1'));
    // 2 · the transformation: the alert opens into the world, then the sender
    later(2500, () => { el.classList.add('is-s2'); stopDust = dust(el.querySelector('.tx-dust'), skin); });
    later(3700, () => el.classList.add('is-s3'));
    // 3 · the messages, one by one: a beat of "receiving", then the line; each gets time to be read
    let at = 4900;
    r.lines.forEach((l, i) => {
      later(at, () => list.insertAdjacentHTML('beforeend', `<li class="tx-wait" aria-hidden="true"><i></i><i></i><i></i></li>`));
      at += 850;
      later(at, () => {
        list.querySelector('.tx-wait')?.remove();
        list.insertAdjacentHTML('beforeend', lineHTML(r, l, i));
        const li = list.lastElementChild;
        if (r.who === 'doom') decrypt(li.querySelector('.tx-msg-t'), l);
        li.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      });
      at += Math.min(4200, Math.max(2200, 1100 + l.split(/\s+/).length * 240));   // reading time, by the words in it
    });
    later(at - 1200, () => el.classList.add('is-done'));
  }
  // Doom's messages each carry his initial on a circle — the site's own no-photo avatar (.soc-av, css/style.css)
  const lineHTML = (r, l) => `<li class="tx-msg">${r.who === 'doom' ? `<span class="soc-av tx-msg-av" aria-hidden="true">${esc((r.mark || r.name || '?')[0].toUpperCase())}</span>` : ''}<p class="tx-msg-t">${esc(l)}</p></li>`;

  // Doom: the line decrypts — scrambled letters settling left to right (the real text is there for screen readers)
  function decrypt(p, text) {
    const glyphs = '▚▞▙▟░▒#%&$@01ΛΣΞ/<>', n = text.length, dur = Math.min(1200, 420 + n * 14), t0 = performance.now();
    p.setAttribute('aria-label', text);
    const step = t => {
      if (!p.isConnected) return;
      const k = Math.min(1, (t - t0) / dur), upto = Math.floor(k * n);
      let s = '';
      for (let i = 0; i < n; i++) s += i < upto || text[i] === ' ' ? text[i] : glyphs[(Math.random() * glyphs.length) | 0];
      p.textContent = s;
      if (k < 1) requestAnimationFrame(step); else { p.textContent = text; p.removeAttribute('aria-label'); }
    };
    requestAnimationFrame(step);
  }

  // The world's own air: Dune — warm grains drifting on the wind; Doom — slow green motes rising through the dark
  function dust(cv, skin) {
    if (!cv?.getContext) return () => {};
    const ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), dune = skin === 'dune';
    let w = 0, h = 0, raf = 0, on = true;
    const size = () => { w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); addEventListener('resize', size);
    const N = Math.round(Math.max(40, Math.min(120, (w * h) / 9000)));
    const P = Array.from({ length: N }, () => ({ x: Math.random() * w, y: Math.random() * h, r: dune ? .5 + Math.random() * 1.6 : .6 + Math.random() * 1.2,
      vx: dune ? .25 + Math.random() * .7 : (Math.random() - .5) * .12, vy: dune ? (Math.random() - .3) * .18 : -(.08 + Math.random() * .25), a: .15 + Math.random() * .5, t: Math.random() * 6 }));
    const col = dune ? '236,190,120' : '150,220,170';
    const frame = () => {
      if (!on) return;
      ctx.clearRect(0, 0, w, h);
      P.forEach(p => {
        p.t += .016; p.x += p.vx + (dune ? Math.sin(p.t) * .15 : 0); p.y += p.vy;
        if (p.x > w + 4) p.x = -4; if (p.x < -4) p.x = w + 4; if (p.y < -4) p.y = h + 4; if (p.y > h + 4) p.y = -4;
        ctx.fillStyle = `rgba(${col},${p.a * (.6 + .4 * Math.sin(p.t * 1.3))})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { on = false; cancelAnimationFrame(raf); removeEventListener('resize', size); };
  }

  return { pick, transmit, moodOf };
})();
