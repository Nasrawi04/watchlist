/* ══════════════════════════════════════════
   hide-from.js — MSSHideFrom: "Friends, except…" (sql/159, owner 5 Dec 2026)
   Under "Who can see this title" / "Who can view this note", choosing Friends shows a row
   "Hide from some friends" that opens a list of your friends right under it (like the
   notifications' Hide from…). Ticked friends don't see it; the rest of your friends still do.
   The database enforces it (entry_hidden_from + _can_view_entry / _can_view_note).

     _mssVisHTML(kind, id, value, { hide: 'title' | 'note', entryId })   adds the box (config.js)
     MSSHideFrom.init(id)        fills the box (called by mssVisSet / after the control is drawn)
     MSSHideFrom.commit(id, entryId)   a new title (the add flow): save the picks once it exists
   With an entry, every tick is saved (set_entry_hidden); without one, the picks wait for commit.
══════════════════════════════════════════ */
const MSSHideFrom = (() => {
  const S = {};                 // box id → { kind, entry, sel:Set, open, q }
  let friends = null, failed = false;
  const LIST_SEARCH_AT = 8;     // a search field once you have this many friends
  const box = id => document.getElementById(id + 'Hide');
  const av = f => `<span class="ns-av" aria-hidden="true">${safeURL(f?.avatar_url) ? `<img src="${safeURL(f.avatar_url)}" alt="">` : escHTML(((f?.username || '?')[0]).toUpperCase())}</span>`;
  const who = id => friends?.find(f => f.id === id);
  const noun = n => `${n} friend${n === 1 ? '' : 's'}`;

  async function loadFriends() {
    if (friends) return friends;
    const me = window._navUser?.id || (await getCurrentUser())?.id;
    if (!me) return (friends = []);
    const f = await getFriendships(me);
    friends = f.filter(z => z.status === 'accepted').map(z => ({ id: z.friendId, username: z.friendProfile?.username || 'friend', avatar_url: z.friendProfile?.avatar_url || null }))
      .sort((a, b) => a.username.localeCompare(b.username));
    return friends;
  }
  async function loadPicks(entry, kind) {
    const { data, error } = await sb.from('entry_hidden_from').select('user_id').eq('entry_id', entry).eq('kind', kind);
    if (error) throw error;
    return (data || []).map(r => r.user_id);
  }

  async function init(id) {
    const el = box(id); if (!el) return;
    if (failed) { el.hidden = true; return; }
    let s = S[id];
    const entry = el.dataset.entry || '', kind = el.dataset.kind;
    if (!s || s.entry !== entry || s.kind !== kind || !s.el?.isConnected || s.el !== el) {
      s = S[id] = { kind, entry, sel: s && !s.entry && !entry ? s.sel : new Set(), open: false, q: '', el, ready: false };
      el.innerHTML = '';
      try {
        const [, picks] = await Promise.all([loadFriends(), entry ? loadPicks(entry, kind) : Promise.resolve(null)]);
        if (picks) s.sel = new Set(picks);
      } catch (err) {
        // before sql/159 has run (no table yet) or offline: no picker, nothing pretends to hide anything
        console.warn('Hide from friends unavailable:', err?.message || err);
        if (/entry_hidden_from|relation|schema cache/i.test(err?.message || '')) failed = true;
        el.hidden = true; return;
      }
      s.ready = true;
    }
    draw(id);
  }

  function draw(id) {
    const s = S[id], el = box(id); if (!s?.ready || !el) return;
    const mine = [...s.sel].filter(who);
    if (!friends.length) { el.innerHTML = `<p class="mss-hide-none">${icon('users', 13)} You don't have friends on MSF yet — when you do, you can hide it from some of them here.</p>`; return; }
    const n = mine.length, thing = s.kind === 'note' ? 'review' : 'title';
    const rows = friends.filter(f => !s.q || f.username.toLowerCase().includes(s.q.toLowerCase()));
    el.innerHTML = `
      <button type="button" class="mss-hide-btn${n ? ' has' : ''}" aria-expanded="${s.open}" aria-controls="${id}HideList" onclick="MSSHideFrom._toggle('${id}')">
        ${icon(n ? 'eyeOff' : 'users', 14)}<span>${n ? `Hidden from ${noun(n)}` : 'Hide from some friends'}</span>${icon('chevdown', 14)}</button>
      ${n && !s.open ? `<div class="ns-chips mss-hide-chips" aria-label="Hidden from">${mine.map(fid => `<span class="ns-chip" translate="no">${av(who(fid))}@${escHTML(who(fid).username)}</span>`).join('')}</div>` : ''}
      <div class="mss-hide-panel" id="${id}HideList"${s.open ? '' : ' hidden'}>
        <p class="mss-hide-hint">Tick the friends who shouldn't see this ${thing}. All your other friends still can.</p>
        ${friends.length >= LIST_SEARCH_AT ? `<div class="lyr-search mss-hide-q"><span class="lyr-search-ic" aria-hidden="true">${icon('search', 16)}</span>
          <input type="search" class="lyr-field" id="${id}HideQ" autocomplete="off" spellcheck="false" placeholder="Search your friends…" aria-label="Search your friends" value="${escHTML(s.q)}" oninput="MSSHideFrom._q('${id}', this.value)"></div>` : ''}
        <div class="ns-pick-list mss-hide-list" role="group" aria-label="Hide this ${thing} from">${rows.map(f => {
          const on = s.sel.has(f.id);
          return `<button type="button" class="ns-pick-row${on ? ' on' : ''}" role="checkbox" aria-checked="${on}" data-id="${escHTML(f.id)}" onclick="MSSHideFrom._tick('${id}', this)">
            ${av(f)}<span class="ns-pick-name" translate="no">@${escHTML(f.username)}</span><span class="mss-hide-state">${on ? 'Hidden' : ''}</span><span class="ns-pick-box" aria-hidden="true">${on ? icon('check', 13) : ''}</span></button>`;
        }).join('') || '<div class="ns-pick-none">Nobody matches.</div>'}</div>
        ${n ? `<button type="button" class="mss-hide-clear" onclick="MSSHideFrom._clear('${id}')">Show it to all my friends</button>` : ''}
      </div>`;
  }

  function toggle(id) {
    const s = S[id]; if (!s) return;
    s.open = !s.open; draw(id);
    const el = box(id);
    (s.open ? (el.querySelector('.mss-hide-q input') || el.querySelector('.ns-pick-row')) : el.querySelector('.mss-hide-btn'))?.focus({ preventScroll: !s.open });
    if (s.open) el.querySelector('.mss-hide-panel')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function search(id, q) {
    const s = S[id]; if (!s) return;
    s.q = q; draw(id);
    const i = document.getElementById(id + 'HideQ'); if (i) { i.focus(); i.setSelectionRange(q.length, q.length); }
  }
  function tick(id, btn) {
    const s = S[id], fid = btn.dataset.id; if (!s) return;
    s.sel.has(fid) ? s.sel.delete(fid) : s.sel.add(fid);
    draw(id);
    box(id)?.querySelector(`.ns-pick-row[data-id="${CSS.escape(fid)}"]`)?.focus();
    queueSave(id);
  }
  function clear(id) {
    const s = S[id]; if (!s) return;
    s.sel.clear(); draw(id);
    box(id)?.querySelector('.mss-hide-btn')?.focus();
    queueSave(id);
  }

  // an existing title: saved shortly after the last tick (one call for a run of ticks)
  const timers = {};
  function queueSave(id) {
    const s = S[id]; if (!s?.entry) return;            // a new title: commit() saves it
    clearTimeout(timers[id]);
    timers[id] = setTimeout(() => save(id), 500);
  }
  async function save(id, entry) {
    const s = S[id]; if (!s) return;
    const ids = [...s.sel].filter(who), thing = s.kind === 'note' ? 'review' : 'title';
    const { error } = await sb.rpc('set_entry_hidden', { p_entry: entry || s.entry, p_kind: s.kind, p_users: ids });
    if (error) { console.error('Hide from friends:', error); showToast('Couldn’t save who it’s hidden from — try again.', 'err'); return false; }
    if (!entry) showToast(ids.length ? `This ${thing} is hidden from ${noun(ids.length)}.` : `All your friends can see this ${thing} again.`);
    return true;
  }
  // a title that didn't exist yet (the add flow): save its picks now — only while it's on Friends
  async function commit(id, entryId) {
    const s = S[id]; if (!s || !entryId || !s.sel.size) return true;
    if (document.getElementById(id)?.value !== 'friends') return true;
    return save(id, entryId);
  }

  return { init, commit, _toggle: toggle, _q: search, _tick: tick, _clear: clear };
})();
