/* ══════════════════════════════════════════
   rewind/sound.js — the Rewind's music (assets/rewind/music.m4a) and the small sounds of moving through it
   MSSRewindSound.make({ changed }) → { on, toggle(), wake(), move(kind), hush(on), stop() }
   A browser only lets a page make sound after a tap or a key, so it starts with the first one. The music has a quiet opening,
   then a part that repeats without a seam. Made for MyScreenFolio: nobody else's recording is in it.
══════════════════════════════════════════ */
const MSSRewindSound = (() => {
  const FILE = 'assets/rewind/music.m4a', FROM = 11.25, TO = 81.25, LOUD = .5, KEY = 'mss_rewind_quiet';
  const quiet = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; } };
  function make({ changed = () => {} } = {}) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    let on = !quiet(), ctx = null, out = null, src = null, noise = null, hidden = document.hidden, low = false, dead = false, file = null;
    const fetched = () => file ??= fetch(FILE).then(r => { if (!r.ok) throw Error('music ' + r.status); return r.arrayBuffer(); });
    const level = (v, s = .6) => { if (!out) return; const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(v, t, s / 3); };
    const target = () => on && !hidden ? (low ? LOUD * .45 : LOUD) : 0;
    async function begin() {
      if (ctx || dead) return; ctx = new AC(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
      try { const b = await ctx.decodeAudioData(await fetched()); if (dead) return; src = ctx.createBufferSource(); src.buffer = b; src.loop = true; src.loopStart = FROM; src.loopEnd = Math.min(TO, b.duration); src.connect(out); src.start(); level(target(), 1.5); }
      catch (e) { console.warn('Rewind music:', e); file = null; }
    }
    function wake() { if (!on || dead || hidden) return; begin(); if (ctx?.state !== 'running') ctx?.resume?.().catch(() => {}); }
    /* a breath of air as the camera sets off, and a soft landing */
    function move(kind) {
      if (!on || !src || ctx.state !== 'running') return; const t = ctx.currentTime + .02, far = kind === 'through', len = far ? 3.4 : 2.1, top = far ? .3 : .13;
      if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; n.loop = true; f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(220, t); f.frequency.exponentialRampToValueAtTime(far ? 2600 : 1700, t + len * .5); f.frequency.exponentialRampToValueAtTime(240, t + len);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(top, t + len * .48); g.gain.exponentialRampToValueAtTime(.0002, t + len); n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + len + .05);
      if (kind === 'win') [76, 79, 83, 88].forEach((m, i) => { const o = ctx.createOscillator(), a = ctx.createGain(), at = t + 2.5 + i * .1; o.frequency.value = 440 * 2 ** ((m - 69) / 12); a.gain.setValueAtTime(.0001, at); a.gain.linearRampToValueAtTime(.12, at + .015); a.gain.exponentialRampToValueAtTime(.0003, at + 2); o.connect(a); a.connect(out); o.start(at); o.stop(at + 2.05); });
      const o = ctx.createOscillator(), a = ctx.createGain(), at = t + len * (far ? .8 : .95); o.frequency.setValueAtTime(82, at); o.frequency.exponentialRampToValueAtTime(34, at + 1.1); a.gain.setValueAtTime(.0001, at); a.gain.linearRampToValueAtTime(far ? .5 : .24, at + .01); a.gain.exponentialRampToValueAtTime(.0004, at + 1.4); o.connect(a); a.connect(out); o.start(at); o.stop(at + 1.45);
    }
    const seen = () => { hidden = document.hidden; if (!ctx) return; if (hidden) { level(0, .15); setTimeout(() => hidden && ctx.state === 'running' && ctx.suspend(), 300); } else if (on) { ctx.resume().catch(() => {}); level(target()); } }, first = e => { if (!e.target.closest?.('.rw-sound')) wake(); };
    document.addEventListener('visibilitychange', seen); ['pointerup', 'keydown', 'touchend'].forEach(k => document.addEventListener(k, first, { passive: true }));
    if (on) fetched().catch(() => { file = null; });
    return {
      get on() { return on; }, get playing() { return !!src && ctx.state === 'running' && on; }, get time() { return ctx?.currentTime || 0; }, wake, move,
      toggle() { on = !on; try { on ? sessionStorage.removeItem(KEY) : sessionStorage.setItem(KEY, '1'); } catch {} if (on) { wake(); level(target()); } else level(0, .3); changed(on); return on; },
      hush(v) { low = v; level(target()); },      // a sheet is open: softer, not gone
      stop() { dead = true; document.removeEventListener('visibilitychange', seen); ['pointerup', 'keydown', 'touchend'].forEach(k => document.removeEventListener(k, first)); ctx?.close?.().catch(() => {}); },
    };
  }
  return { make };
})();
