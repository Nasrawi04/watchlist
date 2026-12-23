/* ══════════════════════════════════════════
   rewind/save.js — a picture of the screen you're on, to keep or share
   MSSRewindSave.size() → a computer gets a wide picture (3840 × 2160), a phone a tall one (1080 × 1920), whichever way it's held
   MSSRewindSave.words(g, roots, px) draws the page's real words onto it, exactly where they stand · give(blob, name) hands it over
══════════════════════════════════════════ */
const MSSRewindSave = (() => {
  const touch = () => matchMedia('(pointer: coarse)').matches, phone = () => touch() && Math.min(screen.width, screen.height) < 700;
  const size = wide => phone() || touch() && !wide ? { w: 432, h: 768, px: 2.5, wide: false } : { w: 1920, h: 1080, px: 2, wide: true };
  /* every line of text under these elements, in its own font, colour and shadow */
  function words(g, roots, px, box) {
    for (const root of roots) {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
      while ((n = walk.nextNode())) {
        const s = n.textContent, el = n.parentElement; if (!s.trim() || el.closest('.out,.rw-sr')) continue; const c = getComputedStyle(el); if (c.visibility === 'hidden') continue;
        const r = document.createRange(), lines = []; for (let i = 0; i < s.length; i++) { r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getClientRects()[0]; if (!b || !b.width && !s[i].trim()) continue; const l = lines[lines.length - 1]; if (l && Math.abs(l.y - b.top) < b.height * .4) { l.t += s[i]; l.x = Math.min(l.x, b.left); l.r = Math.max(l.r, b.right); } else lines.push({ t: s[i], x: b.left, r: b.right, y: b.top, h: b.height }); }
        g.save(); g.scale(px, px); g.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; if ('letterSpacing' in g) g.letterSpacing = c.letterSpacing === 'normal' ? '0px' : c.letterSpacing; g.fillStyle = c.color; g.textBaseline = 'alphabetic'; g.direction = c.direction; g.textAlign = c.direction === 'rtl' ? 'right' : 'left'; g.shadowColor = 'rgba(0,12,6,.75)'; g.shadowBlur = 9 * px; g.shadowOffsetY = px;
        for (const l of lines) { const t = c.textTransform === 'uppercase' ? l.t.toUpperCase() : l.t, m = g.measureText(t), a = m.fontBoundingBoxAscent, k = l.h / (a + m.fontBoundingBoxDescent); g.fillText(t, (c.direction === 'rtl' ? l.r : l.x) - box.left, l.y - box.top + a * k); }
        g.restore();
      }
    }
  }
  const blob = (c, type = 'image/jpeg', q = .95) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error('no picture')), type, q));
  /* a page of Explore all stats: laid out again at the picture's own width, then drawn box by box. A long one makes a longer picture */
  function page(root, body, { w, h, px, wide }, whose, title, logo) {
    const box = document.createElement('div'), head = document.createElement('div'), t = document.createElement('h2'), copy = body.cloneNode(true); box.className = 'rw-print' + (wide ? ' wide' : ''); box.style.width = w + 'px'; t.textContent = title; head.className = 'rw-print-head';
    if (whose) { const p = document.createElement('p'); p.textContent = whose; p.setAttribute('translate', 'no'); head.append(p); } head.append(t); ['id', 'role', 'tabindex'].forEach(a => copy.removeAttribute(a)); box.append(head, copy); root.append(box);
    try {
      const o = box.getBoundingClientRect(), tall = Math.max(h, Math.ceil(o.height)), k = Math.min(px, 16000 / tall, Math.sqrt(30e6 / (w * tall))), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(tall * k);
      const g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, c.height); f.addColorStop(0, '#0D3822'); f.addColorStop(.5, '#072114'); f.addColorStop(1, '#04140C'); g.fillStyle = f; g.fillRect(0, 0, c.width, c.height);
      const fill = (x, y, W, H, r, colour) => { if (W <= 0 || H <= 0) return; g.fillStyle = colour; g.beginPath(); g.roundRect((x - o.left) * k, (y - o.top) * k, W * k, H * k, r * k); g.fill(); };
      copy.querySelectorAll('*').forEach(e => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); if (s.backgroundColor !== 'rgba(0, 0, 0, 0)') fill(b.left, b.top, b.width, b.height, Math.min(parseFloat(s.borderTopLeftRadius) || 0, b.width / 2, b.height / 2), s.backgroundColor); if (parseFloat(s.borderBottomWidth) > 0 && s.borderBottomStyle === 'solid') fill(b.left, b.bottom - 1, b.width, 1, 0, s.borderBottomColor);
        if (e.classList.contains('rw-tr')) { const x = b.left + 38, W = b.width - 38; fill(x, b.bottom - 9, W, 4, 2, 'rgba(244,238,220,.1)'); fill(x, b.bottom - 9, W * parseFloat(e.style.getPropertyValue('--w')) / 100, 4, 2, '#C9A45C'); } });
      words(g, [box], k, o); if (logo) { const H = (wide ? 40 : 24) * k, W = H * logo.width / logo.height; g.drawImage(logo, c.width - W - (wide ? 80 : 26) * k, (wide ? 64 : 34) * k, W, H); } return c;
    } finally { box.remove(); }
  }
  /* a phone opens its share sheet (save to photos, stories, chats); a computer downloads the file */
  async function give(b, name) {
    const f = new File([b], name, { type: b.type });
    if (touch() && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'closed'; }
    const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); return 'saved';
  }
  return { size, words, page, blob, give };
})();
