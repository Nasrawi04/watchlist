/* ══════════════════════════════════════════
   rewind/player.js — the Rewind's page: the words, the buttons and Explore all stats, over the moving picture (engine.js)
   MSSRewind.open(root, input, { awards })   input: rewind/data.js · awards: where the picks are kept (awards.js store)
   Chapter one is the year in numbers; chapter two, the awards, is ceremony.js on the same stage.
   Every word is real text on the page (screen readers, the site's own translations); only the big numbers are drawn in 3D.
══════════════════════════════════════════ */
const MSSRewind = (() => {
  const N = MSSRewindNumbers, E = MSSRewindEngine, { S, K, O } = E.wave;
  const el = (tag, cls, text, attrs) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; if (attrs) for (const k in attrs) x.setAttribute(k, attrs[k]); return x; };
  const T = s => typeof mssT === 'function' ? mssT(s) : s, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const LATE = { first: 1.5, ep: 1.15, third: 1.2, two: 1.2, streak: 1.6, gtop: 1.5, ctop: 1.5, dtop: 1.5, atop: 1.5, intro: 1.4, award: .5, board: 1 };

  /* ── the pictures on the cards ── */
  const sized = (p, size) => !p ? '' : p.startsWith('/') ? `https://image.tmdb.org/t/p/${size}${p}` : p.replace(/(image\.tmdb\.org\/t\/p\/)[^/]+/, `$1${size}`);
  const load = src => new Promise((ok, no) => { if (!src) return no(Error('no picture')); const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; const t = setTimeout(() => no(Error('slow picture')), 15000); i.onload = () => { clearTimeout(t); ok(i); }; i.onerror = () => { clearTimeout(t); no(Error('picture ' + src)); }; i.src = src; });
  const nomAt = (o, p, w) => sized(p, o.face && p === o.p ? (w > 420 ? 'w600_and_h900_bestv2' : 'h632') : w > 342 ? 'w780' : 'w500');
  let logo; const theLogo = () => logo ??= load('icons/logo-dark.svg').catch(() => null);
  const board = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return [c, g]; };
  function cover([c, g], im) { const k = Math.max(c.width / im.width, c.height / im.height); g.drawImage(im, (c.width - im.width * k) / 2, (c.height - im.height * k) / 2, im.width * k, im.height * k); return c; }
  function plate([c, g], gold) { const w = c.width, h = c.height, k = w / 1000, f = g.createLinearGradient(0, 0, w, h); (gold ? ['#0E3A22', '#061C10', '#0B2E1B'] : ['#0C3520', '#061C10', '#0C3520']).forEach((x, i) => f.addColorStop(i / 2, x)); g.fillStyle = f; g.fillRect(0, 0, w, h); g.strokeStyle = '#C9A45C'; g.lineWidth = 7 * k; g.beginPath(); g.roundRect(46 * k, 46 * k, w - 92 * k, h - 92 * k, 60 * k); g.stroke(); return k; }
  const fitted = (g, s, x, y, w, px, font) => { let f = px; do g.font = font.replace('$', f); while (g.measureText(s).width > w && (f -= 2) > 14); g.fillText(s, x, y); };
  /* no picture to be had: its name, on the back of a card */
  function named(b, name) {
    const [c, g] = b, w = c.width, h = c.height, k = plate(b); g.fillStyle = '#F4EEDC'; g.textAlign = 'center'; const words = name.split(' '), lines = []; words.forEach(x => { const l = lines[lines.length - 1]; if (l && (l + ' ' + x).length < 13) lines[lines.length - 1] = l + ' ' + x; else lines.push(x); });
    lines.slice(0, 6).forEach((l, i) => fitted(g, l, w / 2, h / 2 + (i - (Math.min(6, lines.length) - 1) / 2) * 150 * k, 800 * k, Math.round(140 * k), '400 $px "Bebas Neue"')); return c;
  }
  async function picture(kind, w, h, o, spare) {
    const b = board(w, h), [c, g] = b;
    if (kind === 'poster') {
      for (const p of [o.card.p, spare]) try { return cover(b, await load(sized(p, w > 780 ? 'original' : w > 342 ? 'w780' : 'w342'))); } catch {}      // a saved poster TMDB has since removed: today's one
      return named(b, o.card.t);
    }
    if (kind === 'nom') {            // an awards nominee: a poster, or a person's photo
      for (const p of [o.p, o.spare]) try { if (p) return cover(b, await load(nomAt(o, p, w))); } catch {}
      return named(b, o.l);
    }
    if (kind === 'gold') {           // the envelope that opens the awards
      const f = g.createLinearGradient(0, 0, w, h), k = w / 1000; f.addColorStop(0, '#F0D699'); f.addColorStop(.45, '#C99C4A'); f.addColorStop(1, '#8E6424'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.scale(k, k); g.strokeStyle = g.fillStyle = '#0A2115'; g.lineWidth = 10; g.beginPath(); g.roundRect(56, 56, 888, 1388, 60); g.stroke();
      g.save(); g.translate(500, 600); g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 118 : 270, a = i * Math.PI / 5; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 34; g.stroke(); g.fill(); g.restore();
      g.textAlign = 'center'; fitted(g, String(o.year), 500, 1130, 820, 250, '400 $px "Bebas Neue"'); fitted(g, 'Screenfolio Awards', 500, 1230, 780, 74, '500 $px Oswald'); return c;
    }
    if (kind === 'face') { try { if (o.p) return cover(b, await load(sized(o.p, 'h632'))); } catch {} const k = plate(b); g.fillStyle = '#C9A45C'; g.beginPath(); g.arc(w / 2, 560 * k, 170 * k, 0, 7); g.fill(); g.beginPath(); g.ellipse(w / 2, 1120 * k, 320 * k, 290 * k, 0, Math.PI, 0); g.fill(); return c; }
    const im = await theLogo();
    if (kind === 'back' || !o.badge) { plate(b); if (im) { const lw = w / 2, lh = lw * im.height / im.width; g.drawImage(im, w / 4, (h - lh) / 2, lw, lh); } return c; }
    /* the back of number one: a ring with a mark for each one that counted */
    const k = plate(b, 1), B = o.badge, gold = '#E2BE74'; g.save(); g.scale(k, k); g.save(); g.translate(500, 600);
    const n = Math.max(8, B.ring), rw = n > 15 ? 27 : 44; for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * Math.PI * 2); g.fillStyle = i < B.gold ? gold : '#F4EEDC'; g.beginPath(); g.roundRect(-rw, -355, rw * 2, 84, 12); g.fill(); g.restore(); }
    g.strokeStyle = gold; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 236, 0, 7); g.stroke(); g.lineWidth = 46; g.lineCap = g.lineJoin = 'round'; g.beginPath(); if (B.icon === 'check') { g.moveTo(-108, 8); g.lineTo(-30, 86); g.lineTo(118, -80); } else for (const x of [-95, 15]) { g.moveTo(x, -88); g.lineTo(x + 88, 0); g.lineTo(x, 88); } g.stroke(); g.restore();
    g.textAlign = 'center'; g.fillStyle = '#F4EEDC'; fitted(g, T(B.t), 500, 1190, 840, 172, '400 $px "Bebas Neue"'); g.fillStyle = gold; fitted(g, T(B.card), 500, 1290, 820, 46, '500 $px Oswald'); g.restore(); return c;
  }

  /* ══ */
  async function open(root, input, { awards = null, step = () => {}, close = () => history.length > 1 ? history.back() : location.assign('index.html') } = {}) {
    let names = null; try { names = new Intl.DisplayNames(['en'], { type: 'region' }); } catch {}
    const country = c => { try { return names?.of(c) || c; } catch { return c; } };
    const d = N.compute(input), plan = N.plan(d, { name: input.name, handle: input.handle, identity: input.identity, country });
    if (plan.few) return few(root, plan, input, close);
    const small = Math.min(innerWidth, innerHeight) < 700, G = E.stage(d, plan, { cap: small ? 120 : 150, rowCap: small ? 22 : 40, awards: !!awards }), kept = awards ? await awards.load() : {}; let secs = plan.sections, chap = 1;
    await Promise.all(['40px "Bebas Neue"', '500 40px Oswald'].map(f => document.fonts.load(f).catch(() => {})));

    root.className = 'rw'; root.dir = 'ltr'; root.replaceChildren();
    const canvas = el('canvas', 'rw-canvas', null, { 'aria-hidden': 'true' }), marks = el('div', 'rw-marks', null, { 'aria-hidden': 'true' }), says = el('div', 'rw-says', null, { 'aria-live': 'polite' }), bars = el('div', 'rw-bars', null, { role: 'img' });
    const x = el('button', 'rw-close', null, { 'aria-label': 'Close', type: 'button' }); x.innerHTML = icon('M6 6l12 12M18 6 6 18');
    const ctl = el('div', 'rw-ctl'), back = el('button', 'rw-back', null, { 'aria-label': 'Back', type: 'button' }), more = el('button', 'rw-more', 'Explore all stats', { type: 'button' }), next = el('button', 'rw-next', null, { type: 'button' });
    back.innerHTML = icon('M15 5l-7 7 7 7'); const word = el('span', '', 'Next'); next.append(word); next.insertAdjacentHTML('beforeend', icon('M9 5l7 7-7 7')); ctl.append(back, more, next);
    const mark = el('img', 'rw-logo', null, { src: 'icons/logo-dark.svg', alt: '' }); const tools = el('div', 'rw-tools'), keep = el('button', 'rw-save', null, { 'aria-label': 'Save this picture', title: 'Save this picture', type: 'button' }), snd = el('button', 'rw-sound', null, { type: 'button' }), told = el('p', 'rw-told', null, { role: 'status' });
    keep.innerHTML = icon('M12 3v12M7 10.5l5 5 5-5M4 20h16'); tools.append(snd, keep, x); root.append(el('h1', 'rw-sr', input.year + ' Rewind'), canvas, marks, says, mark, bars, tools, ctl, told);
    const heard = on => { snd.innerHTML = icon(on ? 'M4 9.5v5h3.5L12 18.5V5.5L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11' : 'M4 9.5v5h3.5L12 18.5V5.5L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5'); snd.setAttribute('aria-label', on ? 'Turn the music off' : 'Turn the music on'); snd.title = on ? 'Music on' : 'Music off'; }, music = MSSRewindSound.make({ changed: heard }); if (music) { heard(music.on); snd.onclick = () => music.toggle(); } else snd.remove();

    let eng = null, at = -1, lay = null, follow = [];
    const cer = awards ? MSSRewindCeremony.make({ root, marks, el, icon, d, input, year: input.year, whose: plan.whose, store: awards, rows: kept, eng: () => eng, lay: () => lay, sized, say, rebuild, changed: covered, early: ps => { const w = small ? 400 : 600; ps.forEach(p => { if (p.p) load(nomAt(p, p.p, w)).catch(() => {}); }); }, won: () => music?.move('win'), go: (i, held) => go(i ?? at, { again: true, held }) }) : null, two = s => chap === 2 && s.id !== 'end';
    try { eng = E.create(canvas, G, { picture: (kind, w, h, o) => picture(kind, w, h, o, input.info?.[o.card?.k]?.p), small, pixels: small ? 2.5 : 2, onframe: frame }); } catch (err) { console.warn('Rewind:', err); }
    if (calm()) { eng?.stop(); eng = null; }
    if (eng) eng.letters(secs.filter(s => s.word && drawn(s)).map(s => T(s.big)));
    if (!eng) keep.remove(); if (eng) await eng.pictures(p => step(.85 + .15 * p)); else { canvas.remove(); root.classList.add('rw-still'); }

    let saving = false, warp = 0;      // warp: this section is reached through the tunnel, so its words wait a little
    /* ── where the words stand ── */
    const edges = () => { const c = getComputedStyle(root); return { top: parseFloat(c.getPropertyValue('--rw-top')) || 0, bottom: parseFloat(c.getPropertyValue('--rw-bottom')) || 0 }; };
    function place() {
      if (saving) return; stand();
    }
    function stand() {
      const w = root.clientWidth, h = root.clientHeight; lay = eng ? eng.size(w, h, edges()) : E.layout(w, h, edges()); root.classList.toggle('rw-wide', lay.wide);
      const [k, l, t] = lay.head; root.style.setProperty('--u', k + 'px'); says.style.left = l + 84 * k + 'px'; says.style.top = t + 'px'; mark.style.cssText = lay.wide ? '' : `left:${l + 996 * k}px;top:${t + 188 * k}px`;
      if (at >= 0) spots(secs[at], true);
    }
    /* the words that stand in the scene itself: names of the rows, counts on the piles, numbers under the bars */
    function spots(s) {
      marks.classList.remove('live'); if (chap === 2) { follow = []; if (two(s)) return cer.spots(s); }
      const [k, l, t] = lay.scene(s.id), M = eng?.moves; follow = []; marks.replaceChildren(); marks.style.setProperty('--m', k + 'px');
      if (s.rows) { const face = s.id === 'dtop' || s.id === 'atop', box = el('ol', 'rw-rows'); s.rows.forEach((r, i) => { const li = el('li', '', null, { style: `left:${l + (face ? 236 : 84) * k}px;top:${t + ((M ? M.RY : [762, 957, 1152, 1347, 1542])[i] - (face ? 34 : 52)) * k}px;width:${(face ? 760 : 912) * k}px;--i:${i}` }); const b = el('b', '', r.l); if (face) b.setAttribute('translate', 'no'); li.append(b, el('span', '', (r.n === 1 ? '1 title' : `${r.n} titles`) + (r.pct ? ` · ${r.pct}` : ''))); box.append(li); }); marks.append(box); return; }
      if (!M) return;
      const tag = (p, big, text, cls = '') => { const e = el('div', 'rw-tag ' + cls); if (big != null) e.append(el('b', '', String(big))); e.append(el('span', '', text)); marks.append(e); follow.push([e, p]); };
      if (s.id === 'cats') { const st = d.stats; [['movies', 'Movie', 'Movies'], ['tv', 'TV show', 'TV shows'], ['anime', 'Anime', 'Anime'], ['cartoons', 'Cartoon', 'Cartoons']].forEach(([c, a, b], r) => { if (st[c] && M.CATS[r].length) tag(M.SHELF.tags[r], st[c], st[c] === 1 ? a : b, 'lip'); }); }
      if (s.id === 'ep') { const many = M.BARS.length > 12; M.BARS.forEach((b, i) => tag([M.BX(i), -.02, .25], null, String(b.e), 'under' + (many ? ' tiny' : '') + (b.v >= M.TOPV - 1e-9 ? ' best' : '')));
        const cut = M.BARS.map((b, i) => !i || b.s !== M.BARS[i - 1].s ? i : -1).filter(i => i >= 0); if (cut.length > 1) cut.forEach((a, k) => { const b = (cut[k + 1] ?? M.BARS.length) - 1; tag([(M.BX(a) + M.BX(b)) / 2, -.02, .25], null, `Season ${M.BARS[a].s}`, 'under season'); }); }
    }
    function frame() { if (chap === 2 && eng) cer.frame(eng.now - t0); for (const [e, p] of follow) { const [a, b] = eng.toScreen(p); e.style.transform = `translate(${a.toFixed(1)}px,${b.toFixed(1)}px)`; } }

    /* ── the headline ── */
    /* drawn in 3D when the headline font has every letter; plain text otherwise (Arabic, Persian …) */
    function drawn(s) { return !!eng && s.big != null && /^[\x20-\x7e\u00c0-\u017f]+$/.test(s.word ? T(s.big) : String(s.big)); }
    function head(s) {
      if (chap === 2) return cer.head(s); if (!drawn(s)) return null; const a = s.id === 'one' ? 3.9 : (LATE[s.id] ?? 1.75) + warp, v = s.big;
      if (s.word) { const w = T(v); return { at: a, all: w, text: () => w }; }
      if (s.id === 'streak') { const M = eng.moves; return { at: a, text: () => { const r = Math.max(0, M.day(eng.now - t0) + 1) / M.DN; return String(Math.max(1, Math.min(v, r > .985 ? v : N.cut(r * v + (M.DN === v ? .5 : 0))))); } }; }
      if (typeof v === 'number') return { at: a, text: t => String(N.cut(v * O(K(t, 0, 1.9)))) };
      if (/^\d+(\.\d)?$/.test(v) && s.id !== 'open') return { at: a, text: t => t > 2.2 ? v : N.score(+v * O(K(t, 0, 2.2))) };        // never past where it stops
      return { at: a, text: () => v };
    }
    let t0 = 0;
    function say(s) {
      says.querySelectorAll('.rw-say').forEach(e => { e.classList.add('out'); e.setAttribute('aria-hidden', 'true'); setTimeout(() => e.remove(), 750); });
      if (!s) return; const a = s.at != null ? s.at : eng ? (s.id === 'one' ? 2.2 : LATE[s.id] ?? 1.75) + warp : .1, later = eng && s.id === 'one' ? 1.7 : 0, box = el('section', 'rw-say' + (s.big != null ? ' has-big' : '') + (s.kick ? '' : ' no-kick'));
      const line = (cls, text, delay, own) => { const o = el('span', 'rw-line ' + cls), i = el('span', '', text, { style: `animation-delay:${delay.toFixed(2)}s`, dir: 'auto' }); if (own) i.setAttribute('translate', 'no'); o.append(i); return o; };
      if (s.kick) box.append(line('kick', s.kick, a, /^film/.test(s.id)));
      if (s.big != null) { const b = el('span', 'rw-big' + (drawn(s) ? ' drawn' : '')); if (drawn(s)) b.append(el('span', 'rw-sr', String(s.big))); else { const w = s.word ? T(s.big) : String(s.big), n = line('num', w, a + later + .1); n.style.setProperty('--fit', Math.min(1, 6 / w.length).toFixed(3)); b.append(n); } box.append(b); }
      const h = el('h2', 'rw-label'), names = new Set(d.all.map(c => c.t)); (s.label || []).forEach((l, i) => { const o = line('', l, a + later + .2 + i * .1, s.own || names.has(l) || s.id === 'ep' && s.label.length === 1 && !/perfect|share/.test(l)); if (l.length > 24) o.classList.add(l.length > 40 ? 'xlong' : 'long'); h.append(o); }); box.append(h);
      if (s.sub?.length) { const p = el('p', 'rw-sub'); s.sub.forEach((l, i) => p.append(line('', l, a + later + .45 + i * .08))); box.append(p); }
      says.append(box);
    }
    function still(s) {            // no moving picture (or none wanted): the same titles, standing still
      root.querySelector('.rw-grid')?.remove(); if (s.rows) return; const byK = new Map(d.all.map(c => [c.k, c])), ks = s.k ? [s.k] : s.items || (s.g ? d.fin.filter(c => c.genres.includes(s.g)).map(c => c.k) : d.fin.map(c => c.k)), g = el('div', 'rw-grid n' + Math.min(12, ks.length), null, { 'aria-hidden': 'true' });
      ks.slice(0, 12).forEach(k => { const im = el('img', '', null, { src: sized(byK.get(k)?.p, 'w342'), alt: '' }); im.onerror = () => { const p = input.info?.[k]?.p; if (p && !im.dataset.again) { im.dataset.again = 1; im.src = sized(p, 'w342'); } else im.remove(); }; g.append(im); }); root.insertBefore(g, marks);
    }

    /* ── going through it ── */
    /* pressed again and again: each section gets at least a moment, so the cards never pile up in too many moves at once */
    let wait = 0, since = -1e9;
    /* from one chapter into the other */
    function turn(c, i) { chap = c; secs = c === 2 ? cer.sections() : plan.sections; at = -1; ticks(); go(i < 0 ? secs.length - 1 : i, { now: true }); }
    function ticks() { bars.replaceChildren(...secs.map(() => el('i'))); }
    /* the awards changed: their sections again, still at the same one */
    function rebuild(all) { if (all) { const k = secs[at]?.key; secs = cer.sections(); ticks(); const i = Math.max(0, secs.findIndex(s => s.key === k)); at = i; if (secs[i].id === 'board' || secs[i].id === 'intro') { go(i, { again: true }); return; } } dress(); }
    function dress() {
      const s = secs[at], end = at === secs.length - 1; [...bars.children].forEach((b, k) => { b.className = k < at ? 'done' : k === at ? 'on' : ''; }); bars.setAttribute('aria-label', `${at + 1} / ${secs.length}`);
      const [a, b] = chap === 2 ? cer.buttons(s) : ['Explore all stats', end ? (cer?.any() ? 'Your awards' : 'Done') : 'Next']; more.hidden = !a; more.textContent = a || ''; word.textContent = b; back.disabled = at === 0 && chap === 1; next.classList.toggle('last', end && !(chap === 1 && cer?.any())); root.classList.toggle('rw-up', chap === 1 && end && !!cer?.any());
    }
    function go(i, { again = false, held = false, now = false } = {}) {
      if (i < 0) { if (chap === 2) turn(1, -1); return; } if (i === at && !again) return; const early = eng && !now ? 900 - (performance.now() - since) : 0; clearTimeout(wait); if (early > 0) { wait = setTimeout(go, early, i, { again, held }); return; } since = performance.now(); if (i >= secs.length) return chap === 1 && cer?.any() ? turn(2, 0) : close(); const from = secs[at]?.id; at = i; const s = secs[i]; warp = eng && from === 'open' && s.id === 'count' ? 1.35 : 0; if (from) music?.move(warp ? 'through' : 'on'); root.dataset.at = s.id;
      const then = secs[i + 1]?.id ?? (chap === 1 && cer?.any() ? 'intro' : null);
      if (eng) { t0 = eng.now; eng.go(s.id, head(s), then === 'award' || then === 'board' ? null : then, two(s) ? cer.show(s, held) : null); } else if (two(s)) root.querySelector('.rw-grid')?.remove(); else still(s);
      if (two(s)) cer.enter(s); else say(s); if (lay) spots(s); dress();
    }
    /* ── a picture to keep: the screen as it stands, laid out for a computer or a phone ── */
    async function save() {
      if (saving || !eng || sheetOn()) return; saving = true; keep.disabled = true; const s = secs[at], q = MSSRewindSave.size(lay.wide); told.textContent = 'Making your picture'; told.classList.add('on'); await new Promise(r => setTimeout(r, 60)); let out = null;
      try {
        const shot = z => {
          const css = root.style.cssText, wide = root.classList.contains('rw-wide'), done = () => root.getAnimations({ subtree: true }).forEach(a => { try { if (!a.effect.target.closest('.out')) a.finish(); } catch {} });
          root.classList.add('rw-shot'); root.style.cssText = css + `;inset:0 auto auto 0;width:${z.w}px;height:${z.h}px`; let c = null;
          try { eng.shoot(z.w, z.h, z.wide ? {} : { top: 40, bottom: 14 }, z.px, cv => {
            lay = eng.at; root.classList.toggle('rw-wide', lay.wide); const [k, l, t] = lay.head; root.style.setProperty('--u', k + 'px'); says.style.left = l + 84 * k + 'px'; says.style.top = t + 'px'; spots(s); frame(); done();
            c = document.createElement('canvas'); c.width = z.w * z.px; c.height = z.h * z.px; const g = c.getContext('2d'); g.drawImage(cv, 0, 0, c.width, c.height); MSSRewindSave.words(g, [says, marks], z.px, root.getBoundingClientRect());
            if (logoIm) { const h = (z.wide ? 32 : 21) * z.px, w = h * logoIm.width / logoIm.height; g.drawImage(logoIm, z.wide ? .05 * c.width : c.width - w - 26 * z.px, z.wide ? 56 * z.px : 34 * z.px, w, h); } }); }
          finally { root.classList.remove('rw-shot'); root.style.cssText = css; root.classList.toggle('rw-wide', wide); saving = false; stand(); done(); saving = true; }
          return c; };
        const logoIm = await theLogo(); out = shot(q) || shot({ ...q, px: 1 }); if (!out) throw Error('the picture came out empty');
        const how = await MSSRewindSave.give(await MSSRewindSave.blob(out), `${input.year}-rewind-${String(chap === 2 && s.a ? s.a.l : { open: 'cover', count: 'titles', cats: 'shelf', one: 'number-one', two: 'number-two', third: 'number-three', ep: 'best-episode', gtop: 'top-genres', ctop: 'top-countries', dtop: 'top-directors', atop: 'top-actors' }[s.id] || s.id).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`);
        told.textContent = how === 'closed' ? '' : how === 'shared' ? 'Shared' : 'Picture saved';
      } catch (err) { console.warn('Rewind picture:', err); told.textContent = 'That picture couldn’t be made. Try again.'; }
      saving = false; keep.disabled = false; setTimeout(() => { if (!saving) told.classList.remove('on'); }, told.textContent ? 2200 : 0); return out;
    }
    const sheetOn = () => panel.on || !!cer?.on;
    function covered(on) { [canvas, marks, says, ctl, tools, bars].forEach(e => { e.inert = on; }); music?.hush(on); if (on && !lay.wide) setTimeout(() => sheetOn() && eng?.pause(), 600); else if (!document.hidden) eng?.play(); }
    const panel = explore(root, d, country, on => { covered(on); if (!on) more.focus(); }, async (body, name, b) => {
      if (b.disabled) return; b.disabled = true; told.textContent = 'Making your picture'; told.classList.add('on'); await new Promise(r => setTimeout(r, 60));
      try { const c = MSSRewindSave.page(root, body, MSSRewindSave.size(lay.wide), `${plan.whose || ''}`, `${input.year}: ${T(name)}`, await theLogo()), how = await MSSRewindSave.give(await MSSRewindSave.blob(c), `${input.year}-rewind-stats-${name.toLowerCase()}.jpg`); told.textContent = how === 'closed' ? '' : how === 'shared' ? 'Shared' : 'Picture saved'; }
      catch (err) { console.warn('Rewind picture:', err); told.textContent = 'That picture couldn’t be made. Try again.'; }
      b.disabled = false; setTimeout(() => told.classList.remove('on'), told.textContent ? 2200 : 0);
    });
    next.onclick = () => go(at + 1); back.onclick = () => go(at - 1); more.onclick = () => chap === 2 ? cer.more(secs[at]) : panel.open(); x.onclick = () => close(); keep.onclick = save;
    const key = e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (sheetOn()) { if (e.key === 'Escape') { panel.close(); cer?.close(); } return; } const on = document.activeElement; if (e.key === 'ArrowRight' || e.key === 'Enter' && !(on && on.closest?.('button'))) go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1); else if (e.key === 'Escape') close(); else return; e.preventDefault(); };
    const seen = () => document.hidden || sheetOn() && !lay.wide ? eng?.pause() : eng?.play(), size = new ResizeObserver(place); size.observe(root); document.addEventListener('keydown', key); document.addEventListener('visibilitychange', seen);
    addEventListener('pagehide', e => { if (!e.persisted) { eng?.stop(); music?.stop(); } });
    /* at the end of the numbers: swipe up (or scroll down) into the awards */
    let y0 = null; root.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true }); root.addEventListener('touchend', e => { if (y0 != null && root.classList.contains('rw-up') && !sheetOn() && y0 - e.changedTouches[0].clientY > 70) go(at + 1); y0 = null; }, { passive: true });
    root.addEventListener('wheel', e => { if (e.deltaY > 30 && root.classList.contains('rw-up') && !sheetOn()) go(at + 1); }, { passive: true });
    ticks(); place(); go(0); eng?.play();
    return { go, save, music, engine: eng, awards: cer, chapter: turn, get sections() { return secs; }, plan, data: d, stage: G, get at() { return at; }, stop() { size.disconnect(); document.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', seen); eng?.stop(); music?.stop(); } };
  }

  /* ══ hardly anything logged: said kindly, with a way to begin ══ */
  function few(root, plan, input, close) {
    root.className = 'rw rw-few'; root.dir = 'ltr'; root.replaceChildren(); const n = Object.keys(input.titles).length, b = el('div', 'rw-note');
    b.append(el('h1', '', n ? 'A quiet year on screen' : `Nothing in your ${input.year} yet`), el('p', '', n ? `You logged ${n === 1 ? 'one title' : `${n} titles`} in ${input.year}, which is a little short for a Rewind.` : `Your Rewind is made from what you log. There was nothing dated ${input.year} in your Diary.`), el('p', '', `Log what you watch in ${input.year + 1}, and next year’s will have a story to tell.`));
    const a = el('a', 'rw-next', 'Find something to watch', { href: 'discover.html' }), x = el('button', 'rw-more', 'Close', { type: 'button' }); x.onclick = close; const r = el('div', 'rw-row'); r.append(a, x); b.append(r); root.append(b); return { few: true, plan, stop() {} };
  }

  /* ══ Explore all stats: a sheet over the section, which is still there when you close it ══ */
  function explore(root, d, country, changed, save) {
    let box = null, X = null, page = ''; const api = { on: false, open, close };
    const table = (rows, cols, own) => { const m = Math.max(...rows.map(r => r.n), 1), t = el('div', 'rw-table'); rows.forEach((r, i) => { const e = el('div', 'rw-tr'); e.style.setProperty('--w', (r.n / m * 100).toFixed(2) + '%'); const l = el('b', '', r.l); if (own) l.setAttribute('translate', 'no'); e.append(el('i', '', String(i + 1)), l, el('span', '', r.n === 1 ? '1 title' : `${r.n} titles`)); if (cols) e.append(el('span', 'pct', r.pct)); e.append(el('em', '', r.avg || '–')); t.append(e); }); return t; };
    const chart = (vals, names) => { const m = Math.max(...vals, 1), c = el('div', 'rw-chart'); vals.forEach((v, i) => { const e = el('div', v === m ? 'top' : ''); e.style.setProperty('--h', (v / m * 100).toFixed(2) + '%'); e.append(el('b', '', v ? String(v) : ''), el('i'), el('span', '', names[i])); c.append(e); }); return c; };
    const tiles = a => { const g = el('div', 'rw-tiles'); a.forEach(([l, v]) => { const e = el('div'); e.append(el('span', '', l), el('b', '', String(v))); g.append(e); }); return g; }, h = s => el('h3', '', s);
    const pairs = (a) => { const o = el('ol', 'rw-pairs'); a.forEach(([t, v]) => { const li = el('li'); li.append(el('b', '', v), el('span', '', t, { translate: 'no' })); o.append(li); }); return o; };
    const PAGES = {
      Overview: () => [tiles(X.over)], Genres: () => [table(X.genres, 1)],
      Ratings: () => { const r = X.ratings, two = el('div', 'rw-two'), a = el('div'), b = el('div'); a.append(h('Highest'), pairs(r.high)); b.append(h('Lowest'), pairs(r.low)); two.append(a, b); return [tiles(r.top), h('How you scored the year'), chart(r.hist, r.hist.map((_, i) => String(i + 1))), two]; },
      Habits: () => [tiles(X.habits.facts), h('Month by month'), chart(X.habits.months, ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']), h('Day by day'), chart([...X.habits.week.slice(1), X.habits.week[0]], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])],
      Countries: () => [table(X.countries)], People: () => [h('Directors'), table(X.people.directors, 0, 1), h('Actors'), table(X.people.actors, 0, 1)],
      Titles: () => { const o = el('ol', 'rw-pairs all'); X.titles.forEach(t => { const li = el('li'); li.append(el('b', '', t.v || '–'), el('span', '', t.t, { translate: 'no' }), el('small', '', t.date)); o.append(li); }); return [o]; },
    };
    const has = { Ratings: () => X.ratings, Genres: () => X.genres.length, Countries: () => X.countries.length, People: () => X.people.directors.length || X.people.actors.length };
    function open() {
      if (api.on) return; api.on = true;
      if (!box) {
        X = N.explore(d, { country }); box = el('div', 'rw-sheet', null, { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'All your stats' });
        const top = el('div', 'rw-sheet-top'), b = el('button', 'rw-next', null, { type: 'button' }), tabs = el('div', 'rw-tabs', null, { role: 'tablist' }), body = el('div', 'rw-body', null, { role: 'tabpanel', tabindex: '0' }); b.innerHTML = icon('M15 5l-7 7 7 7'); b.append(el('span', '', 'Back')); b.onclick = close; const k = el('button', 'rw-keep', null, { type: 'button', 'aria-label': 'Save this page as a picture', title: 'Save this page as a picture' }); k.innerHTML = icon('M12 3v12M7 10.5l5 5 5-5M4 20h16'); k.onclick = () => save(body, page, k); top.append(el('h2', '', 'All your stats'), k, b);
        const names = Object.keys(PAGES).filter(n => !has[n] || has[n]()), show = (n, focus) => { page = n; [...tabs.children].forEach(t => { const on = t.dataset.n === n; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) { t.scrollIntoView({ block: 'nearest', inline: 'center' }); if (focus) t.focus(); } }); body.replaceChildren(...PAGES[n]()); body.scrollTop = 0; };
        names.forEach(n => { const t = el('button', '', n, { type: 'button', role: 'tab', 'data-n': n }); t.onclick = () => show(n); tabs.append(t); });
        tabs.onkeydown = e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return; e.preventDefault(); show(names[(names.indexOf(document.activeElement.dataset.n) + k + names.length) % names.length], 1); };
        box.append(top, tabs, body); root.append(box); show(names[0]); box.getBoundingClientRect();
        box.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = [...box.querySelectorAll('button:not([tabindex="-1"]),[tabindex="0"]')], a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } });
      }
      box.inert = false; box.classList.add('on'); changed(true); const f = () => box.querySelector('.rw-next').focus({ preventScroll: true }); f(); setTimeout(() => { if (api.on && !box.contains(document.activeElement)) f(); }, 60);      // with Reduce Motion it can't take the focus until it shows
    }
    function close() { if (!api.on) return; api.on = false; box.classList.remove('on'); box.inert = true; changed(false); }
    return api;
  }
  return { open };
})();
