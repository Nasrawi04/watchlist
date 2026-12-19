/* ═══════════════════════════════════════════════════════════════
   share-card.js — your profile's share card (MSSShareCard): your picture on top; under it your name, @username,
   "Add me on MyScreenFolio" and the QR code (owner's design, 2 Dec 2026). Only ever your own card.

   One drawing (a 1080px canvas) is the card in Settings, the card in the panel and the image you save or share,
   so they can't differ. On the page, your name and username are a real link laid over it.

   What you choose (profiles.profile_layout.card, saved as you tap; nothing saved = the defaults):
     pic   'photo' (default) | 'backdrop'     btm   'ticket' (default) | 'film'     tone   'dark' (default) | 'light'
   The picture: your profile photo — as a poster, its poster framing; shown round, its square one — else the backdrop you
   chose (37:30, the Title page header's shape; framed in profile_layout.banner.pos.card). Neither: the QR code is the
   picture, over your favourites, or over MSF's own film reel when there are none.
   The bottom is the same height on every card; a poster photo makes the whole card 9:16.

     MSSShareCard.url(profile)                     the profile's public link: the QR code, the link and Copy link all use it
     MSSShareCard.mount(el, { profile })           the card in el (called again = redrawn, e.g. after a new photo)
     MSSShareCard.share(profile) / save(profile)   the card as an image: the share sheet with the link / a file
     MSSShareCard.open({ profile, onChange })      the Share card panel: preview, the choices, Copy link · Copy image · Save · Share
                                                   (profile is the page's own object: its profile_layout changes with your choices)
     MSSShareCard.frameTarget(path, profile)       the card's place in Adjust framing (MSSBdTools.frame targets)
     MSSShareCard.canShare()                       does this device have a share sheet for images?
   Needs config.js, db.js; loads js/qr.js, js/panel.js and js/backdrop-tools.js when they're needed. Styles: style.css "Share card" (.sc-*).
═══════════════════════════════════════════════════════════════ */
const MSSShareCard = (() => {
  const IMG = 'https://image.tmdb.org/t/p/', W = 1080, U = W / 100;      // U: 1% of the card's width — every size below is in it
  const BTM = 36;                                                        // the bottom's height, the same on every card
  const PIC = { poster: 141.78, square: 100, backdrop: 100 * 30 / 37, wall: 104, plain: 112 };
  // artwork colours (the saved image has no stylesheet): MSF's Forest, Ivory and Gold from css/theme.css
  const TONE = {
    dark:  { base: '#1F4D33', ink: '#F3EEDC', line: '#C5A15B', hole: '#04130A', field: '#163B27', reel: '#22543A', logo: 'icons/logo-dark.svg' },
    light: { base: '#F3EEDC', ink: '#1F4D33', line: '#7A5A22', hole: '#1F4D33', field: '#E9E3CC', reel: '#D8D0B4', logo: 'icons/logo-light.svg' } };
  const NAME = 'Oswald, Manrope, sans-serif', TEXT = 'Manrope, sans-serif', ADD = 'Add me on MyScreenFolio';

  const layoutOf = p => (p?.profile_layout && typeof p.profile_layout === 'object') ? p.profile_layout : {};
  const bannerOf = p => { const b = layoutOf(p).banner; return b && typeof b.path === 'string' && /^\/[\w.-]{1,120}$/.test(b.path) ? b : null; };
  const url = p => location.href.split(/[?#]/)[0].replace(/[^/]*$/, '') + 'profile-view.html?u=' + encodeURIComponent(p?.username || '');
  const choice = p => { const c = layoutOf(p).card || {}; return { pic: c.pic === 'backdrop' ? 'backdrop' : 'photo', btm: c.btm === 'film' ? 'film' : 'ticket', tone: c.tone === 'light' ? 'light' : 'dark' }; };
  // which picture this card really has
  const picOf = (p, c) => { const ph = !!safeURL(p?.avatar_url), bd = !!bannerOf(p); return c.pic === 'backdrop' && bd ? 'backdrop' : ph ? 'photo' : bd ? 'backdrop' : 'code'; };

  /* ── Pictures: kept for the visit; a failed one is asked for again past the cache (a copy saved without CORS), then skipped ── */
  const imgs = new Map();
  function img(src) {
    if (!src) return Promise.resolve(null);
    if (!imgs.has(src)) imgs.set(src, new Promise(res => {
      const im = new Image(), t = setTimeout(() => done(null), 12000), done = x => { clearTimeout(t); if (!x) imgs.delete(src); res(x); };
      im.crossOrigin = 'anonymous';
      im.onload = () => done(im);
      im.onerror = () => { const b = new Image(); b.crossOrigin = 'anonymous'; b.onload = () => done(b); b.onerror = () => done(null); b.src = src + (src.includes('?') ? '&' : '?') + '_cb=' + Date.now(); };
      im.src = src;
    }));
    return imgs.get(src);
  }
  // the logo's own shapes, drawn as shapes (sharp at any size, the same in every browser)
  const logos = {};
  const logo = src => logos[src] ||= fetch(src).then(r => r.text()).then(t => [...new DOMParser().parseFromString(t, 'image/svg+xml').querySelectorAll('path')]
    .map(x => ({ d: new Path2D(x.getAttribute('d')), fill: x.getAttribute('fill'), rule: x.getAttribute('fill-rule') || 'nonzero' }))).catch(() => { delete logos[src]; return []; });
  // your favourites' posters: Top Favorites, else your other Top 5s. Never a title only you can see.
  const favs = {};
  function favPosters(p) {
    const ids = [...new Set([p.top_picks, p.fav_movies, p.fav_tv, p.fav_anime, p.fav_cartoons].flatMap(x => Array.isArray(x) ? x : []).filter(x => typeof x === 'string'))].slice(0, 8), k = ids.join();
    if (!ids.length) return Promise.resolve([]);
    return favs[k] ||= mssEntriesById(ids).then(({ data, error }) => {
      if (error) { delete favs[k]; return []; }
      const by = Object.fromEntries((data || []).map(e => [e.id, e]));
      return ids.map(id => by[id]).filter(e => e && e.visibility !== 'private' && safeURL(e.poster_url)).slice(0, 5).map(e => e.poster_url.replace(/\/(w\d+|original)\//, '/w342/'));
    });
  }

  /* ── Drawing ── */
  function rr(g, x, y, w, h, r) {   // r: one number, or [top left, top right, bottom right, bottom left]
    const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r];
    g.beginPath(); g.moveTo(x + a, y); g.lineTo(x + w - b, y); g.arcTo(x + w, y, x + w, y + b, b); g.lineTo(x + w, y + h - c); g.arcTo(x + w, y + h, x + w - c, y + h, c);
    g.lineTo(x + d, y + h); g.arcTo(x, y + h, x, y + h - d, d); g.lineTo(x, y + a); g.arcTo(x, y, x + a, y, a); g.closePath();
  }
  // a picture filling a box; pos = { x, y, z }: % from the left / top and zoom, as Adjust framing saves it
  function cover(g, im, x, y, w, h, pos = {}) {
    const iw = im.naturalWidth, ih = im.naturalHeight, z = Math.max(1, Number(pos.z) || 1), px = (pos.x ?? 50) / 100, py = (pos.y ?? 50) / 100, k = Math.max(w / iw, h / ih) * z;
    const ox = x + w * px, oy = y + h * py;   // the zoom's fixed point
    g.drawImage(im, ox - iw * k * px, oy - ih * k * py, iw * k, ih * k);
  }
  // a photo framed in Adjust photo: f = [centre x, centre y, zoom] for a frame of that shape (fh = the frame's height for a width of w)
  function framed(g, im, x, y, w, h, fh, f) {
    const iw = im.naturalWidth, ih = im.naturalHeight, k = Math.max(w / iw, fh / ih) * Math.max(1, f[2]);
    g.drawImage(im, x + w / 2 - iw * k * f[0], y + h / 2 - ih * k * f[1], iw * k, ih * k);
  }
  function qr(g, text, x, y, size) {   // on its white tile: whole pixels per square, so it stays crisp
    const m = MSSQR.matrix(text), n = m.length + 4, cell = Math.floor(size / n), o = (size - cell * n) / 2;
    const x0 = Math.round(x + o), y0 = Math.round(y + o);
    g.fillStyle = '#000';
    m.forEach((r, j) => r.forEach((on, i) => { if (on) g.fillRect(x0 + (i + 2) * cell, y0 + (j + 2) * cell, cell, cell); }));
  }
  function mark(g, shapes, x, y, w) {
    g.save(); g.translate(x, y); g.scale(w / 467, w / 467); g.translate(-20, -61);
    shapes.forEach(s => { g.fillStyle = s.fill; g.fill(s.d, s.rule); });
    g.restore();
  }
  // a name in the width it has: smaller first, then cut
  function fitText(g, text, font, size, min, room) {
    let s = size, t = text;
    const at = v => { g.font = `${font.w} ${v}px ${font.f}`; return g.measureText(t).width; };
    while (s > min && at(s) > room) s -= U * .2;
    if (at(s) > room) { const ch = [...text]; while (ch.length > 1 && (t = ch.join('').trimEnd() + '…', at(s) > room)) ch.pop(); }
    return { t, s, w: at(s) };
  }

  // → { link: the name's place on the card, as % } ; pics: what has arrived (nothing yet → the card without its picture)
  function paint(cv, p, c, kind, pics) {
    const T = TONE[c.tone], code = kind === 'wall' || kind === 'plain', ph = PIC[kind] * U, H = Math.round((PIC[kind] + BTM) * U), bh = H - ph;
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), name = (p.display_name || '').trim() || p.username || '', link = url(p);
    g.imageSmoothingQuality = 'high';
    g.save(); rr(g, 0, 0, W, H, 4.5 * U); g.clip();
    g.fillStyle = T.base; g.fillRect(0, 0, W, H);

    /* the picture */
    g.save(); g.beginPath(); g.rect(0, 0, W, ph); g.clip();
    g.fillStyle = kind === 'plain' ? T.field : '#04130A'; g.fillRect(0, 0, W, ph);
    if (kind === 'wall') {
      const l = pics.favs || [], cw = 33 * U, hh = cw * 1.5, gp = 2 * U;
      g.save(); g.translate(W / 2, ph / 2); g.rotate(-9 * Math.PI / 180);
      [0, 3, 1, 4].forEach((k, col) => { for (let i = 0; i < 5; i++) {
        const im = l.length ? l[(i * 2 + k) % l.length] : null, x = (col - 2) * (cw + gp) + gp / 2, y = (i - 2.5) * (hh + gp) + (col % 2 ? 0 : 17 * U);
        if (im) { g.save(); rr(g, x, y, cw, hh, 1.6 * U); g.clip(); cover(g, im, x, y, cw, hh); g.restore(); }
      } });
      g.restore(); g.fillStyle = 'rgba(4,14,8,.22)'; g.fillRect(0, 0, W, ph);
    } else if (kind === 'plain') {
      const cx = W / 2, cy = 68.5 * U, dot = (x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); };
      dot(cx, cy, 60 * U, T.reel);
      for (let i = 0; i < 6; i++) { const a = (i * 60 + 30) * Math.PI / 180; dot(cx + Math.cos(a) * 41 * U, cy + Math.sin(a) * 41 * U, 13.4 * U, T.field); }
    } else if (pics.main) {
      const pic = pics.pic, round = kind === 'square';
      if (pic) framed(g, pics.main, 0, 0, W, ph, round ? W : W * 1.5, round ? pic.fc : pic.fp);
      else cover(g, pics.main, 0, 0, W, ph, kind === 'backdrop' ? { x: 50, y: 25, z: 1, ...(bannerOf(p)?.pos?.card || {}) } : {});
    }
    g.restore();

    /* the logo, on the card's own colour so it reads over any picture */
    if (kind === 'plain') {
      mark(g, pics.logo || [], W / 2 - 9.5 * U, 6.5 * U, 19 * U);
      g.fillStyle = T.ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `600 ${10.4 * U}px ${NAME}`; g.fillText('MyScreenFolio', W / 2, 27 * U);
    } else {
      const w = 20.5 * U, x = code ? (W - w) / 2 : 6 * U;
      rr(g, x, 0, w, 12.2 * U, [0, 0, 2.2 * U, 2.2 * U]); g.fillStyle = T.base; g.fill();
      mark(g, pics.logo || [], x + 3 * U, 3.4 * U, 14.5 * U);
    }
    if (code) {   // the code is the picture
      const s = (kind === 'plain' ? 54 : 60) * U, x = (W - s) / 2, y = kind === 'plain' ? 41.5 * U : 25 * U;
      rr(g, x - 1.7 * U, y - 1.7 * U, s + 3.4 * U, s + 3.4 * U, 6.5 * U); g.strokeStyle = T.line; g.lineWidth = .6 * U; g.stroke();
      rr(g, x, y, s, s, 5 * U); g.fillStyle = '#fff'; g.fill();
      qr(g, link, x + 2.4 * U, y + 2.4 * U, s - 4.8 * U);
    }

    /* the bottom */
    const film = c.btm === 'film', tile = (film ? 24 : 27) * U;
    if (film) {
      g.fillStyle = T.hole;
      [ph + 1.9 * U, H - 5.1 * U].forEach(y => { for (let i = 0; i < 16; i++) { rr(g, (1.4 + i * 6.24) * U, y, 3.7 * U, 3.2 * U, .9 * U); g.fill(); } });
    } else {
      g.save(); g.globalAlpha = .55; g.fillStyle = T.ink;
      for (let x = 6.4; x <= 93.8; x += 2.4) { g.beginPath(); g.arc(x * U, ph + 1.6 * U, .38 * U, 0, 7); g.fill(); }
      g.restore();
    }
    const room = code ? 84 * U : 88 * U - tile - 4 * U, sz = film ? { n: code ? 9 : 9.8, a: 4.2, m: 3.6, g: 0, h: 1.1 } : { n: code ? 9 : 11, a: 4.4, m: 3.7, g: .5, h: 2.4 };
    const tallScript = /[^\u0000-\u04FF\u2000-\u206F]/.test(name) ? .78 : 1;   // Arabic, Hindi, Japanese… need more room above and below
    const n = fitText(g, name, { w: 600, f: NAME }, sz.n * U * tallScript, 5.6 * U, room), a = fitText(g, '@' + (p.username || ''), { w: 700, f: TEXT }, sz.a * U, 3 * U, room);
    const hN = n.s * 1.1, hA = a.s * 1.25, hM = sz.m * U * 1.25, tall = hN + sz.g * U + hA + sz.h * U + hM, x = code ? W / 2 : 6 * U;
    let y = ph + (bh - tall) / 2 + (film ? 0 : .4 * U);
    const y0 = y;
    g.fillStyle = T.ink; g.textAlign = code ? 'center' : 'left'; g.textBaseline = 'alphabetic';
    g.font = `600 ${n.s}px ${NAME}`; g.fillText(n.t, x, y + n.s * 1.002); y += hN + sz.g * U;
    g.font = `700 ${a.s}px ${TEXT}`; g.fillText(a.t, x, y + a.s * 1.008); y += hA;
    const y1 = y, lw = Math.max(n.w, a.w);
    y += sz.h * U;
    g.globalAlpha = .88; g.font = `600 ${sz.m * U}px ${TEXT}`; g.fillText(ADD, x, y + sz.m * U * 1.008); g.globalAlpha = 1;
    if (!code) {
      const qx = W - 6 * U - tile, qy = ph + (bh - tile) / 2;
      rr(g, qx, qy, tile, tile, 2.2 * U); g.fillStyle = '#fff'; g.fill();
      qr(g, link, qx + U, qy + U, tile - 2 * U);
    }
    g.restore();
    if (!film) {   // the notches where the stub tears off
      g.save(); g.globalCompositeOperation = 'destination-out';
      [0, W].forEach(cx => { g.beginPath(); g.arc(cx, ph, 3.4 * U, 0, 7); g.fill(); });
      g.restore();
    }
    const pc = (v, of) => (v / of * 100).toFixed(2) + '%';
    return { left: pc(code ? x - lw / 2 : x, W), top: pc(y0, H), width: pc(lw, W), height: pc(y1 - y0, H) };
  }

  // Everything a card needs, then the drawing. hi: the sharpest pictures TMDB has (for the saved image)
  // step(): called as soon as the bottom can be drawn, before the picture is there
  // noPic: the picture couldn't be loaded → the card for someone without one
  async function render(p, c, o = {}) {
    const { hi, cv = document.createElement('canvas'), step, alive = () => true, noPic } = o;
    const what = noPic ? 'code' : picOf(p, c), b = bannerOf(p), pic = what === 'photo' ? mssPhotoPic(p) : null, lay = layoutOf(p), round = lay.photo === 'circle';
    const size = u => u && hi ? u.replace(/(image\.tmdb\.org\/t\/p\/)w\d+\//, '$1original/') : u && u.replace(/(image\.tmdb\.org\/t\/p\/)w(?:92|154|185|342|500)\//, '$1w780/');
    const src = what === 'backdrop' ? `${IMG}${hi ? 'original' : 'w1280'}${b.path}` : what === 'photo' ? size(pic ? pic.src : p.avatar_url) : null;
    const name = (p.display_name || '') + p.username;
    const [posters] = await Promise.all([what === 'code' ? favPosters(p) : [], mssLoadScript('js/qr.js'), mssFontsReady(),
      document.fonts?.load ? Promise.all([document.fonts.load('600 40px Oswald', name), document.fonts.load('700 40px Manrope', name)]).catch(() => {}) : null]);
    let kind = what === 'backdrop' ? 'backdrop' : what === 'photo' ? (round ? 'square' : 'poster') : posters.length ? 'wall' : 'plain';
    const pics = { pic: pic && Array.isArray(pic.fp) && Array.isArray(pic.fc) ? pic : null, logo: await logo(TONE[c.tone].logo) };
    if (!alive()) return null;
    step?.(paint(cv, p, c, kind, pics));
    if (kind === 'wall') pics.favs = (await Promise.all(posters.map(img))).filter(Boolean);
    else if (src) pics.main = await img(src) || (hi ? await img(src.replace('/original/', what === 'backdrop' ? '/w1280/' : '/w780/')) : null);
    if (!alive()) return null;
    if (src && !pics.main) return render(p, c, { ...o, noPic: true });
    if (kind === 'wall' && !pics.favs.length) kind = 'plain';
    // a photo from before posters (a square one) keeps its own shape
    if (kind === 'poster' && !pics.pic && pics.main && pics.main.naturalWidth / pics.main.naturalHeight > .85) kind = 'square';
    const link = paint(cv, p, c, kind, pics);
    return { cv, link };
  }

  /* ── The image ready to share: made ahead, so the tap that shares it doesn't wait (the share sheet needs the tap) ── */
  const sig = p => JSON.stringify([p?.username, p?.display_name, p?.avatar_url, p?.profile_layout, p?.top_picks, p?.profile_layout?.card]);
  let made = null;   // { sig, cv, blob, p: the promise }
  function prepare(p) {
    const k = sig(p);
    if (made?.sig === k) return made.p;
    const m = made = { sig: k };
    const take = async r => { if (!r) return; m.blob = await new Promise(res => r.cv.toBlob(res, 'image/png')); m.cv = r.cv; };
    m.p = (async () => { await take(await render(p, choice(p))); if (made === m) await take(await render(p, choice(p), { hi: true })); })().catch(err => { console.error('Share card:', err); if (made === m) made = null; });
    return m.p;
  }
  // the best one there is now; nothing yet → wait for the first
  async function image(p) {
    prepare(p);
    const m = made;
    for (let i = 0; m && !m.blob && i < 120; i++) await new Promise(r => setTimeout(r, 100));
    if (!m?.blob) throw new Error('The card could not be drawn');
    return m;
  }
  const fileOf = (m, p) => new File([m.blob], `myscreenfolio-${p.username || 'profile'}.png`, { type: 'image/png' });
  const canShare = () => { try { return !!navigator.canShare?.({ files: [new File([new Blob(['x'], { type: 'image/png' })], 'x.png', { type: 'image/png' })] }); } catch { return false; } };
  async function share(p) {
    try {
      const files = [fileOf(await image(p), p)], title = `@${p.username} on MyScreenFolio`, full = { files, title, url: url(p) };
      await navigator.share(navigator.canShare(full) ? full : { files, title });
    } catch (err) { if (err?.name !== 'AbortError') { console.error('Share card:', err); showToast('Couldn’t share it here. Try Save image.', 'err'); } }
  }
  async function save(p) {
    try { await mssSaveImage((await image(p)).cv, `myscreenfolio-${p.username || 'profile'}.png`); }
    catch (err) { console.error('Save card:', err); showToast('Couldn’t save the image. Try again.', 'err'); }
  }
  async function copyImage(p) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': image(p).then(m => m.blob) })]);   // Safari: the write has to start in the tap
      showToast('Image copied. Paste it anywhere.');
    } catch (err) { console.error('Copy card:', err); showToast('Couldn’t copy the image here. Use Save image instead.', 'err'); }
  }
  const copyLink = p => navigator.clipboard?.writeText(url(p)).then(() => showToast('Link copied'), () => showToast('Couldn’t copy the link.', 'err'));

  /* ── The card on a page ── */
  function mount(el, { profile: p, choice: c = choice(p) } = {}) {
    if (!el || !p?.username) return;
    const run = el._sc = (el._sc || 0) + 1, alive = () => el._sc === run && el.isConnected, what = picOf(p, c);
    if (!el.querySelector('canvas')) el.innerHTML = `<div class="sc-card"><canvas role="img"></canvas><a class="sc-link" target="_blank" rel="noopener"><span class="sr-only"></span></a></div>`;
    const cv = el.querySelector('canvas'), a = el.querySelector('.sc-link'), name = (p.display_name || '').trim() || '@' + p.username;
    cv.setAttribute('aria-label', `Your share card: ${what === 'photo' ? 'your profile picture' : what === 'backdrop' ? 'your backdrop' : 'your QR code'}, ${name}, @${p.username}, ${ADD}${what === 'code' ? '' : ', and your QR code'}`);
    a.href = url(p); a.firstElementChild.textContent = `Open @${p.username}’s profile`;
    const place = l => Object.assign(a.style, l), first = !el._scDrawn, off = document.createElement('canvas');
    // shrunk here, smoothly, to about twice the size it shows at: left to the browser, small text comes out rough
    const show = (from, l) => {
      const w = Math.min(from.width, Math.round((el.clientWidth || from.width) * Math.max(2, devicePixelRatio || 1)));
      cv.width = w; cv.height = Math.round(from.height * w / from.width);
      const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, cv.width, cv.height);
      place(l); el._scDrawn = true;
    };
    // the first time: the card's bottom at once, the picture when it's there; later: the new card replaces the old one in one go
    return render(p, c, { cv: off, alive, step: l => first && show(off, l) }).then(r => { if (r) show(off, r.link); }).catch(err => console.error('Share card:', err));
  }

  /* ── The Share card panel ── */
  let B = null;
  async function open({ profile: p, onChange } = {}) {
    if (!p?.username) return;
    await Promise.all([mssLoadScript('js/panel.js'), mssLoadScript('js/qr.js')]);
    const me = B = { p, onChange }, sh = canShare(), clip = !!navigator.clipboard?.write && typeof ClipboardItem !== 'undefined';
    const b = (label, ic, fn) => [{ label, lead: icon(ic, 15), only: 'side', onClick: () => fn(p) }, { label, icon: ic, only: 'page', onClick: () => fn(p) }];
    const h = MSSPanel.open({ size: 'L', kind: 'generic', sheet: false, title: 'Share card', subtitle: 'The code and your name open your profile',
      body: '<div class="sc-ed"><div class="sc-pv" id="scPv"></div><div class="sc-ctl" id="scCtl"></div></div>',
      footer: { secondary: [...b('Copy link', 'link', copyLink), ...(clip ? b('Copy image', 'copy', copyImage) : []), ...(sh ? b('Save image', 'download', save) : [])],
        primary: sh ? { label: 'Share', lead: icon('share', 15), onClick: () => share(p) } : { label: 'Save image', lead: icon('download', 15), onClick: () => save(p) } },
      onClose: () => { if (B === me) B = null; } });
    me.h = h;
    h.body.addEventListener('click', ev => {
      const o = ev.target.closest('#scCtl .lyr-seg-opt');
      if (o) { const k = o.closest('[data-sck]').dataset.sck; pick(k, mssSegPick(o)); return; }
      if (ev.target.closest('[data-scframe]')) frame();
      if (ev.target.closest('.sc-note a')) h.closeNow();
    });
    draw();
  }
  function controls() {
    const p = B.p, c = choice(p), ph = !!safeURL(p.avatar_url), bd = !!bannerOf(p), now = picOf(p, c);
    const seg = (k, label, value, options) => `<div data-sck="${k}"><h3 class="sc-lab" id="scL-${k}">${label}</h3>${mssSegHTML({ labelledby: `scL-${k}`, strong: true, value, options })}</div>`;
    const note = !ph && !bd ? 'Add a profile photo or a backdrop in <a href="settings.html#profile">My Profile</a> to put it here.'
      : !bd ? 'To use a backdrop, choose one in <a href="settings.html#profile">My Profile</a>.' : !ph ? 'To use a photo, add one in <a href="settings.html#profile">My Profile</a>.' : '';
    return seg('pic', 'Picture', now, [['photo', 'Profile picture', !ph], ['backdrop', 'Backdrop', !bd]])
      + (now === 'backdrop' ? `<button type="button" class="lyr-btn sc-frame" data-scframe>${icon('edit', 15)} Adjust framing</button>` : '') + (note ? `<p class="sc-note">${note}</p>` : '')
      + seg('btm', 'Bottom', c.btm, [['ticket', 'Ticket'], ['film', 'Film strip']]) + seg('tone', 'Colour', c.tone, [['dark', 'Dark'], ['light', 'Light']]);
  }
  function draw(keepControls) {
    if (!B) return;
    if (!keepControls) document.getElementById('scCtl').innerHTML = controls();
    const me = B;
    mount(document.getElementById('scPv'), { profile: B.p })?.then(() => { if (B === me) prepare(me.p); });
  }
  // saved as you tap: the card changes at once, and goes back if it couldn't be saved. Taps in a row are saved one after another
  let queue = Promise.resolve();
  function put(change) {
    const me = B, p = me.p, before = p.profile_layout, lay = { ...layoutOf(p) };
    change(lay);
    p.profile_layout = lay;
    const job = queue = queue.then(() => updateProfile(p.id, { profile_layout: lay })).then(() => {
      if (window._navUserProfile?.id === p.id) window._navUserProfile.profile_layout = p.profile_layout;
      me.onChange?.();
    }).catch(err => {
      console.error('Share card:', err);
      if (p.profile_layout === lay) { p.profile_layout = before; if (B === me) draw(); }
      showToast('Couldn’t save that. Try again.', 'err');
    });
    return job;
  }
  function pick(k, v) {
    put(lay => {
      const c = { ...choice({ profile_layout: lay }), [k]: v }, keep = {};
      if (c.pic === 'backdrop') keep.pic = c.pic; if (c.btm === 'film') keep.btm = c.btm; if (c.tone === 'light') keep.tone = c.tone;   // the defaults aren't kept
      if (Object.keys(keep).length) lay.card = keep; else delete lay.card;
    });
    if (k === 'pic') { document.getElementById('scCtl').innerHTML = controls(); document.querySelector('#scCtl [data-sck="pic"] [aria-checked="true"]')?.focus(); }
    draw(true);
  }
  // the card's place in Adjust framing (also in Edit profile › Profile backdrop, so both edit the same one)
  // p: whose card; it's drawn for real, with the framing as it's dragged
  const frameTarget = (path, p) => ({ label: 'Share card', short: 'Share card', where: 'The picture on your share card, when you choose your backdrop', device: 'phone', aspect: 37 / 30,
    canvas: async () => {
      const c = { ...choice(p), pic: 'backdrop' }, name = (p.display_name || '') + p.username;
      const [main, marks] = await Promise.all([img(`${IMG}w1280${path}`), logo(TONE[c.tone].logo), mssLoadScript('js/qr.js'), mssFontsReady(),
        document.fonts?.load ? Promise.all([document.fonts.load('600 40px Oswald', name), document.fonts.load('700 40px Manrope', name)]).catch(() => {}) : null]);
      if (!main) return null;
      const lay = layoutOf(p);
      return { box: [W, PIC.backdrop * U], draw: (pos, cv) => paint(cv, { ...p, profile_layout: { ...lay, banner: { ...lay.banner, path, pos: { card: pos } } } }, c, 'backdrop', { main, logo: marks }) };
    } });
  async function frame() {
    const b = B && bannerOf(B.p); if (!b) return;
    await mssLoadScript('js/backdrop-tools.js');
    MSSBdTools.frame({ url: `${IMG}w1280${b.path}`, title: b.title || '', targets: { card: frameTarget(b.path, B.p) }, ps: b.pos || {}, target: 'card',
      onApply: all => {
        put(lay => {
          const pos = { ...(lay.banner.pos || {}) };
          if (MSSBdTools.isDef(all.card)) delete pos.card; else pos.card = MSSBdTools.round(all.card);
          lay.banner = { ...lay.banner }; if (Object.keys(pos).length) lay.banner.pos = pos; else delete lay.banner.pos;
        });
        draw(true);
      } });
  }

  return { url, mount, prepare, share, save, open, frameTarget, canShare };
})();
