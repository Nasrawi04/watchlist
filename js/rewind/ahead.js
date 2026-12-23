/* ══════════════════════════════════════════
   rewind/ahead.js — gets a year's Rewind ready before it opens (js/nav.js loads it from 29 December to 7 January)
   • Once a day, on whatever page you're on and once it has settled: reads the slow part (who made each title, how long each episode is)
     a few at a time and keeps it on this device, so the Rewind opens quickly on 1 January. What you watched is always read fresh when
     you open it, so nothing you add on the 31st is missed. Only with "Faster pages" on, never with Data Saver; nothing is shown.
   • While it's open: the one notification about it (sql/196 makes it once per account).
══════════════════════════════════════════ */
const MSSRewindAhead = (() => {
  const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  async function run(user, now = new Date()) {
    const year = now.getMonth() ? now.getFullYear() : now.getFullYear() - 1, live = !now.getMonth(); if (year < 2026) return;
    if (live) {
      const k = 'msf_rewind_n_' + user.id; let told = null; try { told = localStorage.getItem(k); } catch {}
      if (told !== String(year)) { const { error } = await sb.rpc('rewind_notify', { p_day: day(now) }); if (!error) try { localStorage.setItem(k, year); } catch {} }
    }
    if (/\/rewind(\.html)?$/.test(location.pathname) || !MSSConsent.allows('speed') || navigator.connection?.saveData || typeof MSFStore === 'undefined') return;
    const had = await MSFStore.side(user.id, 'rewind'); if (had?.year === year && had.day === day(now)) return;
    await mssLoadScript('js/rewind/numbers.js'); await mssLoadScript('js/rewind/data.js');
    await MSSRewindData.read({ year, user, calm: true, day: day(now) });
  }
  return { run };
})();
