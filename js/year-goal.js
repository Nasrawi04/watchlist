/* ═══════════════════════════════════════════════════════════════
   year-goal.js — MSSGoal: the Year goal, one for Home (js/home.js, the Year goal widget) and your Profile
   (js/profile-v2.js, the Overview's side column)

   The goal is where it always was: profiles.home_layout.goal = { year, n } (sql/132), with this device's copy of the
   home layout (localStorage msf_home_layout_<id>) until the account's is in. Both pages read it, count it and draw it
   from here, so the number, the pace and the ring are the same everywhere:
     MSSGoal.clean(g)              → { year, n } | null (n 1–9999)
     MSSGoal.active(g)             → the goal when it's for this year, else null
     MSSGoal.count(entries)        → titles finished this year (movies, and shows you finished / are up to date with)
     MSSGoal.stats(done, n)        → { done, n, pct, expect, left, reached, pace }
     MSSGoal.mine(uid)             → your active goal (the account's copy once it's here, else this device's)
     MSSGoal.save(uid, goal)       → keeps the rest of your home layout, saves on the device and the account →
                                     'account' | 'device' | 'error' (Profile; Home saves its whole layout itself)
     MSSGoal.watch(uid, fn)        → fn(goal) when another tab / page changes it, or Back brings a kept page back
     MSSGoal.ring(v, size)         → the At a glance ring (v 0–10)
     MSSGoal.body(o) / .form(o)    → the tracker and its Change form (Home's markup, .mh-goal — style.css "Year goal")
═══════════════════════════════════════════════════════════════ */
const MSSGoal = (() => {
  const esc = s => escHTML(s == null ? '' : String(s));
  const KEY = uid => 'msf_home_layout_' + uid;
  const thisYear = () => new Date().getFullYear();
  const clean = g => g && Number(g.n) > 0 ? { year: Number(g.year) || thisYear(), n: Math.min(9999, Math.round(Number(g.n))) } : null;
  const active = g => { const x = clean(g); return x && x.year === thisYear() ? x : null; };

  const doneAt = e => e.completed_at || e.completed_date || '';
  function count(entries, y = thisYear()) {
    return (entries || []).filter(e => {
      if (e.status !== 'completed' && e.status !== 'ongoing') return false;
      const d = new Date(doneAt(e));
      return !isNaN(d) && d.getFullYear() === y;
    }).length;
  }
  function stats(done, n) {
    const y = thisYear(), start = new Date(y, 0, 1), end = new Date(y + 1, 0, 1), f = (Date.now() - start) / (end - start);
    const expect = Math.round(n * f), pct = Math.min(100, Math.round(done / n * 100)), reached = done >= n;
    const pace = reached ? 'Goal reached — nice.' : done >= expect ? `On track · ${n - done} to go` : `${expect - done} behind pace · ${n - done} to go`;
    return { done, n, pct, expect, left: Math.max(0, n - done), reached, pace };
  }

  /* ── Your goal: the account's layout once it's here (Home's rule), else this device's ── */
  function local(uid) { try { return JSON.parse(localStorage.getItem(KEY(uid)) || 'null'); } catch { return null; } }
  function layoutOf(uid) {
    const p = window._navUserProfile;
    if (p && p.id === uid && p.home_layout && typeof p.home_layout === 'object') return p.home_layout;
    return local(uid);
  }
  const mine = uid => uid ? active(layoutOf(uid)?.goal) : null;
  async function save(uid, goal) {
    const lay = { ...(layoutOf(uid) || {}), goal: clean(goal) };
    try { localStorage.setItem(KEY(uid), JSON.stringify(lay)); } catch {}
    const p = window._navUserProfile;
    if (!(p && p.id === uid && 'home_layout' in p)) return 'device';   // before sql/132: this device only (as Home)
    p.home_layout = lay;
    try { const { error } = await sb.from('profiles').update({ home_layout: lay }).eq('id', uid); if (error) throw error; return 'account'; }
    catch (err) { console.warn('Saving your goal:', err); return 'error'; }
  }
  // another tab or page saved it (the layout's key on this device), or Back brought back a page the browser kept
  function watch(uid, fn) {
    addEventListener('storage', ev => {
      if (ev.key !== KEY(uid)) return;
      let lay = null; try { lay = JSON.parse(ev.newValue || 'null'); } catch {}
      const p = window._navUserProfile;
      if (p && p.id === uid && lay) p.home_layout = lay;   // this page's copy of your profile keeps up
      fn(clean(lay?.goal));
    });
    addEventListener('pageshow', ev => { if (ev.persisted) fn(clean(layoutOf(uid)?.goal)); });
  }

  /* ── Markup ── */
  function ring(v, size) {
    const r = size / 2 - 5, c = 2 * Math.PI * r, f = v == null ? 0 : Math.max(0, Math.min(1, v / 10));
    return `<svg class="lg-ring-svg${mssTierCls(v)}" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="lg-ring-bg"/>`
      + `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="lg-ring-fg" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
  }
  // o = { done, n, change (onclick JS, your own goal only), cls }
  function body(o) {
    const s = stats(o.done, o.n), y = thisYear(), label = `Change your goal for ${y}`;
    return `<div class="mh-goal${o.cls ? ' ' + o.cls : ''}"><span class="mh-ring is-sm">${ring(s.pct / 10, 84)}<span class="mh-ring-v"><b>${s.done}</b><small>of ${s.n}</small></span></span>
      <div class="mh-goal-t"><b>${s.pct}%</b><span>${esc(s.pace)}</span>${o.change ? `<button type="button" class="lc-btn" onclick="event.stopPropagation();${o.change}" aria-label="${esc(label)}" title="${esc(label)}">${icon('edit', 15)}<span>Change</span></button>` : ''}</div></div>`;
  }
  // o = { id, value, save (onsubmit JS; the form is `this`), cancel (onclick JS) }
  function form(o) {
    const y = thisYear();
    return `<form class="mh-goal-form" onsubmit="event.preventDefault();${o.save}"><label for="${o.id}">How many titles do you want to finish in ${y}?</label>
      <div class="mh-goal-row"><input id="${o.id}" type="number" inputmode="numeric" min="1" max="9999" required value="${o.value || 50}">
      <button type="submit" class="lc-btn is-primary"><span>Save</span></button><button type="button" class="lc-btn" onclick="${o.cancel}"><span>Cancel</span></button></div></form>`;
  }
  const read = f => Math.round(Number(f.querySelector('input').value));

  return { clean, active, count, stats, mine, save, watch, ring, body, form, read, year: thisYear };
})();
