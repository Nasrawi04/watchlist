/* ══════════════════════════════════════════
   rewind/door.js — the way in to the Rewind: a card on your own profile (js/profile-v2.js, one line across, above Top Favorites)
   and on Home (js/home.js, under the greeting; there only while it's open, and you can close it)
   MSSRewindDoor.fill(box, { uid, entries, home })   puts the card in box when you may open it, else leaves it empty
   Everyone: 1 to 7 January, on your own calendar. Admins: from 1 December too, marked as a preview (the server says who is one,
   and rewind.html asks it again).
══════════════════════════════════════════ */
const MSSRewindDoor = (() => {
  /* which year it's about, and whether it's open. Every year by itself: a year's Rewind opens on 1 January and stays for a week;
     admins can look at the year's own from 1 December (owner, 23 Dec 2026). The rest of the year there's nothing to open, only the record being kept (sql/195) */
  function when(now = new Date()) { const y = now.getFullYear(), live = now.getMonth() === 0 && now.getDate() <= 7; return { year: Math.max(2026, live ? y - 1 : y), live: live && y > 2026, early: now.getMonth() === 11, last: y - 1 }; }
  async function admin(uid) {
    try { const c = sessionStorage.getItem('mss_admin'); if (c && c.startsWith(uid + ':')) return c.endsWith('1'); } catch {}      // nav.js asks once a session
    try { const { data, error } = await sb.rpc('is_app_admin'); return !error && data === true; } catch { return false; }
  }
  /* three of the year's best, for the fan of cards */
  function posters(entries, YEAR) {
    const year = e => String(e.completed_at || e.completed_date || '').slice(0, 4) === String(YEAR), has = (entries || []).filter(e => e.poster_url && !e._show), mine = has.filter(year);
    return (mine.length >= 3 ? mine : has).slice().sort((a, b) => (Number(b.final_score) || 0) - (Number(a.final_score) || 0)).slice(0, 3).map(e => safeURL(String(e.poster_url).replace(/(image\.tmdb\.org\/t\/p\/)[^/]+/, '$1w342'))).filter(Boolean);
  }
  function html(entries, preview, YEAR, home) {
    const p = posters(entries, YEAR);
    return `<a class="rwd" href="rewind.html" translate="no" lang="en" dir="ltr">
      <span class="rwd-t"><span class="rwd-k">${preview ? 'Preview, only admins see this' : 'Open until 7 January'}</span><b>Your ${YEAR} Rewind</b><span class="rwd-s">Your year on screen, one card at a time.</span></span>
      <span class="rwd-fan n${p.length}" aria-hidden="true">${p.map(u => `<img src="${escHTML(u)}" alt="" loading="lazy" onerror="this.remove()">`).join('')}</span>
      <span class="rwd-go">${icon('play', 14)}<span>${preview ? 'Open the preview' : 'Watch it'}</span></span></a>${home ? `<button type="button" class="rwd-x" aria-label="Hide this from Home" translate="no">${icon('x', 16)}</button>` : ''}`;
  }
  async function fill(box, { uid, entries, home }) {
    if (!box || !uid) return; const { live, early, year } = when(), K = 'msf_rewind_hide_' + uid;
    if (home) { let hid = null; try { hid = localStorage.getItem(K); } catch {} if (!live || hid === String(year)) return; } else if (!live && !(early && await admin(uid))) return;
    if (!box.isConnected) return; box.innerHTML = html(entries, !live, year, home);
    const x = box.querySelector('.rwd-x'); if (x) x.onclick = () => { try { localStorage.setItem(K, year); } catch {} box.innerHTML = ''; document.getElementById('mhCustom')?.focus({ preventScroll: true }); };
  }
  return { fill, when };
})();
