/* ══════════════════════════════════════════════════════════════════════
   character-replies.js — MSSReplies: the Easter egg on Dune: Part Three and Avengers: Doomsday. Save a rating
   or a note on one of them and Paul Atreides / Doctor Doom answers with every line of that mood, one by one.
   Started with the Dunesday event; on for good from 10 Dec 2026 (owner: "start showing them from now and keep
   it forever") — no dates, the event being live or not doesn't matter. The two titles are config.js
   MSS_TITLE_SKINS (their skins are permanent too); the lines are events/dunesday/lines.json (add lines there).
   Off with Settings › Preferences › Character replies (kept as the Dunesday event choice 'replies', so an
   earlier choice carries over), or the admin's Character replies switch on the Dunesday event.
   config.js loads this on the first such save (mss:entry-saved → mssCharReplyFor). Looks: css/title-skins.css.

     MSSReplies.reply(skin, entry, kind)   kind 'rating' | 'note'
   ══════════════════════════════════════════════════════════════════════ */
const MSSReplies = (() => {
  const WHO = { doom: 'doom', dune: 'paul' };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = () => matchMedia('(max-width: 767px)').matches;
  const esc = v => escHTML(v == null ? '' : String(v));
  // the score as the site shows it (worked out from the ratings — the saved final_score keeps one decimal)
  const scoreOf = e => { const v = e?.ratings ? calcFinal(e.ratings, e.cat) : null; const s = v ?? e?.final_score; return s == null || isNaN(s) ? null : Number(s); };

  let lines = null;
  const loadLines = () => lines || (lines = fetch('events/dunesday/lines.json').then(r => r.json()).catch(err => { lines = null; throw err; }));
  async function reply(skin, e, kind) {
    if (!WHO[skin]) return;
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

  return { reply };
})();
