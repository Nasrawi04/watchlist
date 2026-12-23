/* ══════════════════════════════════════════
   rewind/page.js — opens rewind.html: when it's open, whose it is, what's shown when it isn't
   Every year, open from 1 January to 7 January on your own calendar (door.js, when); admins from 1 December (the server says who is one).
   The site's own scripts (sign-in, your titles, TMDB) are fetched here, only when the year has to be read.
══════════════════════════════════════════ */
(async () => {
  const { year: YEAR, live, early, last } = MSSRewindDoor.when(), root = document.getElementById('rewind');
  document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr';      // in English for everyone (owner, 23 Dec 2026)
  document.title = `${YEAR} Rewind — MyScreenFolio`; root.querySelector('h1').textContent = `${YEAR} Rewind`;
  const step = v => { const p = root.querySelector('progress'); if (p) p.value = Math.max(p.value, v); };
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error(src)); document.body.append(s); });
  const note = (title, text, link = ['Back to Home', 'index.html']) => {
    root.className = 'rw rw-few'; const b = document.createElement('div'); b.className = 'rw-note'; const h = document.createElement('h1'), p = document.createElement('p'), r = document.createElement('div'), a = document.createElement('a');
    h.textContent = title; p.textContent = text; r.className = 'rw-row'; a.className = 'rw-next'; a.textContent = link[0]; a.href = link[1]; r.append(a); b.append(h, p, r); root.replaceChildren(b);
  };
  try {
    /* on this computer or its own network only: a saved year, for trying the animation (docs/ is never published) */
    const demo = new URLSearchParams(location.search).get('demo'), home = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname);
    if (home && demo && /^[\w-]+$/.test(demo)) { const input = await (await fetch(`docs/rewind/demo-${demo}.json`)).json(); step(.3); window.theRewind = await MSSRewind.open(root, input, { step, awards: MSSRewindAwards.store({ uid: 'demo-' + demo, year: YEAR }) }); return; }

    for (const s of ['js/vendor/supabase-2.118.0.js', 'js/config.js', 'js/db.js', 'js/msf-store.js', 'js/nav.js', 'js/rewind/data.js']) await script(s);
    const user = await requireAuth(); if (!user) return; step(.08);
    let admin = false; try { admin = (await sb.rpc('is_app_admin')).data === true; } catch {}
    if (!live) {
      if (!early || !admin) return last < 2026 || new Date().getMonth() > 5 ? note('Not open yet', 'There’s nothing here just now.') : note(`The ${last} Rewind has ended`, 'It was open for the first week of January. Everything you logged is still in your Diary.', ['Open your Diary', 'diary.html']);
    }
    window.theRewind = await MSSRewind.open(root, await MSSRewindData.read({ year: YEAR, user, step }), { step, awards: MSSRewindAwards.store({ sb, uid: user.id, year: YEAR, preview: !live, from: live && admin ? new Date(YEAR + 1, 0, 1) : null }) });
  } catch (err) {
    console.error('Rewind:', err); note('That didn’t load', 'Your Rewind couldn’t be put together just now. Check your connection and try again.', ['Try again', location.href]);
  }
})();
