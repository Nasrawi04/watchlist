/* ══════════════════════════════════════════
   feedback-board.js — Settings › Ideas & bugs (sql/191: feedback_board, vote_feedback, delete_my_feedback)
   Everyone signed in sees members' ideas and bugs and shows what they want: I want this / Me too, or Not for me.
   Ideas | Bugs, Top (most wanted) or New, Open or Done; 30 at a time (Show more). Write one → feedback.js (MSSFeedback).
   Built from Settings' own pieces (set-seg toggles, set-card rows, set-btn) — css/settings.css "Ideas & bugs".
   Nobody sees who voted, only the totals. The page and device a post was sent from are never on the board.
══════════════════════════════════════════ */
const MSSBoard = (() => {
  const S = { kind: 'idea', sort: 'top', show: 'open', rows: [], more: false, busy: false, seq: 0 };
  const STATUS = { new: ['New', 'sparkles'], planned: ['Planned', 'calendar'], done: ['Done', 'check'], declined: ['Not planned', 'x'] };
  const UP = { idea: 'I want this', bug: 'Me too' };
  let box = null;
  const $ = s => box?.querySelector(s);
  const ago = d => {
    const s = (new Date(d) - Date.now()) / 1000, a = Math.abs(s);
    const [v, u] = a < 3600 ? [s / 60, 'minute'] : a < 86400 ? [s / 3600, 'hour'] : a < 86400 * 30 ? [s / 86400, 'day'] : a < 86400 * 365 ? [s / 2592000, 'month'] : [s / 31536000, 'year'];
    try { return new Intl.RelativeTimeFormat(MSSI18n?.locale, { numeric: 'auto' }).format(Math.round(v), u); } catch { return new Date(d).toLocaleDateString(); }
  };
  const seg = (name, label, opts, cur) => `<div class="pn-toggle set-seg fbb-seg" role="radiogroup" aria-label="${label}">${opts.map(([v, l]) =>
    `<button type="button" class="pn-toggle-btn${v === cur ? ' active' : ''}" role="radio" aria-checked="${v === cur}" data-${name}="${v}">${l}</button>`).join('')}</div>`;

  function mount(el) {
    if (box === el && box.dataset.ready) return load(true);
    box = el; box.dataset.ready = '1';
    box.innerHTML = `<div class="fbb-bar">
        ${seg('kind', 'Ideas or bugs', [['idea', 'Ideas'], ['bug', 'Bugs']], S.kind)}
        <button type="button" class="set-btn is-primary fbb-write">${icon('plus', 14)}<span>${S.kind === 'bug' ? 'Report a bug' : 'Post an idea'}</span></button>
      </div>
      <div class="fbb-bar fbb-sub">
        ${seg('sort', 'Sort', [['top', 'Most wanted'], ['new', 'Newest']], S.sort)}
        ${seg('show', 'Show', [['open', 'Open'], ['closed', 'Done & not planned']], S.show)}
      </div>
      <ul class="set-card fbb-list" id="fbbList" aria-live="polite" aria-busy="true"></ul>
      <div class="fbb-more" id="fbbMore"></div>`;
    box.addEventListener('click', onClick);
    load(true);
  }
  function onClick(ev) {
    const t = ev.target.closest('button'); if (!t || !box.contains(t)) return;
    if (t.dataset.kind || t.dataset.sort || t.dataset.show) {
      const [k, v] = Object.entries(t.dataset)[0];
      if (S[k] === v) return;
      S[k] = v;
      t.parentElement.querySelectorAll('[role=radio]').forEach(b => { b.setAttribute('aria-checked', String(b === t)); b.classList.toggle('active', b === t); });
      if (k === 'kind') $('.fbb-write span').textContent = v === 'bug' ? 'Report a bug' : 'Post an idea';
      return load(true);
    }
    if (t.classList.contains('fbb-write')) return mssHelp(S.kind);
    if (t.dataset.vote) return vote(+t.closest('[data-id]').dataset.id, +t.dataset.vote);
    if (t.dataset.del) return remove(+t.closest('[data-id]').dataset.id);
    if (t.dataset.open) { const row = t.closest('.fbb-row'); const open = row.classList.toggle('is-open'); t.setAttribute('aria-expanded', String(open)); t.textContent = open ? 'Less' : 'More'; return; }
    if (t.id === 'fbbMoreBtn') return load(false);
    if (t.dataset.retry) return load(true);
  }

  async function load(fresh) {
    if (!box) return;
    const my = ++S.seq, list = $('#fbbList');
    if (fresh) { S.rows = []; list.innerHTML = Array.from({ length: 3 }, () => `<li class="fbb-row is-skel"><span class="skel fbb-skel-vote"></span><span class="fbb-main">
      <span class="skel skel-line" style="width:46%"></span><span class="skel skel-line" style="width:88%"></span><span class="skel skel-line" style="width:30%"></span></span></li>`).join(''); }
    list.setAttribute('aria-busy', 'true');
    const btn = $('#fbbMoreBtn'); if (btn) { btn.disabled = true; btn.textContent = 'Loading…'; }
    let data, error;
    try { ({ data, error } = await sb.rpc('feedback_board', { p_kind: S.kind, p_sort: S.sort, p_show: S.show, p_offset: fresh ? 0 : S.rows.length })); } catch (e) { error = e; }
    if (my !== S.seq) return;
    list.setAttribute('aria-busy', 'false');
    if (error) {
      console.error('Ideas & bugs:', error);
      list.innerHTML = `<li class="fbb-state">${mssEmpty({ compact: true, art: 'search', title: error.code === 'PGRST202' ? 'Not open yet' : 'Couldn’t load these',
        text: error.code === 'PGRST202' ? 'The board isn’t switched on yet. You can still send us a bug or an idea.' : 'Check your connection and try again.' })}
        <div class="fbb-state-acts">${error.code === 'PGRST202' ? '' : '<button type="button" class="set-btn" data-retry="1">Try again</button>'}</div></li>`;
      $('#fbbMore').innerHTML = '';
      return;
    }
    S.rows = fresh ? data : S.rows.concat(data);
    S.more = data.length === 30;
    draw();
  }
  function draw() {
    const list = $('#fbbList');
    if (!S.rows.length) {
      const open = S.show === 'open', idea = S.kind === 'idea';
      list.innerHTML = `<li class="fbb-state">${mssEmpty({ compact: true, art: idea ? 'poll' : 'watched', title: open ? (idea ? 'No ideas yet' : 'No bugs reported') : 'Nothing closed yet',
        text: open ? (idea ? 'Be the first: what would you like MSF to do?' : 'Something not working? Tell us, and others can say “Me too”.') : 'Ideas and bugs we’ve finished, or decided against, show up here.' })}</li>`;
    } else list.innerHTML = S.rows.map(rowHTML).join('');
    $('#fbbMore').innerHTML = S.more ? '<button type="button" class="set-btn" id="fbbMoreBtn">Show more</button>' : '';
  }
  // A post sent while the board's database step wasn't ready yet has no title: its title was put on the text's first line
  // (feedback.js, send_feedback). The board then shows that first line as the title and the rest as the text.
  function split(f) {
    const msg = f.message || '', t = f.title || '';
    if (!t || !msg.startsWith(t) || !/\n/.test(msg)) return { title: t, message: msg };
    const [first, ...rest] = msg.split('\n');
    return { title: first.trim(), message: rest.join('\n').trim() };
  }
  function rowHTML(f) {
    ({ title: f.title, message: f.message } = split(f));
    const [sl, si] = STATUS[f.status] || STATUS.new, who = f.by?.name || f.by?.username || 'A member', long = (f.message || '').length > 220 || (f.message || '').split('\n').length > 3;
    const voteBtn = (v, n, label, ic) => `<button type="button" class="fbb-vote${f.vote === v ? ' is-on' : ''}" data-vote="${f.vote === v ? 0 : v}" aria-pressed="${f.vote === v}"
      ${f.mine ? 'disabled title="You can’t vote on your own"' : ''} aria-label="${label}, ${n} ${n === 1 ? 'vote' : 'votes'}">${icon(ic, 15)}<b>${n}</b><span class="fbb-vote-l">${label}</span></button>`;
    return `<li class="fbb-row" data-id="${Number(f.id)}">
      <span class="fbb-main">
        <span class="fbb-top"><span class="fbb-status is-${escHTML(f.status)}">${icon(si, 12)}${sl}</span><b class="fbb-title">${escHTML(f.title || '')}</b></span>
        <span class="fbb-text${long ? ' is-long' : ''}" id="fbbT${Number(f.id)}">${escHTML(f.message || '')}</span>
        ${long ? `<button type="button" class="set-link fbb-more-t" data-open="1" aria-expanded="false" aria-controls="fbbT${Number(f.id)}">More</button>` : ''}
        <span class="fbb-meta"><span translate="no">${escHTML(who)}</span><span aria-hidden="true">·</span><span>${ago(f.created_at)}</span>${f.mine ? `<span aria-hidden="true">·</span><button type="button" class="set-link fbb-del" data-del="1">Delete</button>` : ''}</span>
      </span>
      <span class="fbb-votes" role="group" aria-label="Votes">${voteBtn(1, f.up, UP[f.kind] || UP.idea, 'thumbsUp')}${voteBtn(-1, f.down, 'Not for me', 'thumbsDown')}</span>
    </li>`;
  }

  async function vote(id, v) {
    const f = S.rows.find(r => r.id === id); if (!f || f.mine || S.busy) return;
    const before = { up: f.up, down: f.down, vote: f.vote };
    // shown at once; put back if it didn't save
    if (f.vote === 1) f.up--; if (f.vote === -1) f.down--;
    if (v === 1) f.up++; if (v === -1) f.down++;
    f.vote = v || null; redrawRow(f);
    S.busy = true;
    let data, error;
    try { ({ data, error } = await sb.rpc('vote_feedback', { p_id: id, p_vote: v })); } catch (e) { error = e; }
    S.busy = false;
    if (error || !data) { Object.assign(f, before); redrawRow(f); showToast(/FEEDBACK_GONE/.test(error?.message || '') ? 'That post isn’t there any more.' : 'Couldn’t save your vote. Try again.', 'err'); return; }
    Object.assign(f, { up: data.up, down: data.down, vote: data.vote ?? null }); redrawRow(f);
  }
  function redrawRow(f) {
    const old = box.querySelector(`.fbb-row[data-id="${f.id}"]`); if (!old) return;
    const open = old.classList.contains('is-open'), focus = document.activeElement?.dataset?.vote != null ? (document.activeElement.closest('.fbb-votes') && [...old.querySelectorAll('.fbb-vote')].indexOf(document.activeElement)) : -1;
    old.insertAdjacentHTML('afterend', rowHTML(f)); const row = old.nextElementSibling; old.remove();
    if (open) { row.classList.add('is-open'); const t = row.querySelector('[data-open]'); if (t) { t.setAttribute('aria-expanded', 'true'); t.textContent = 'Less'; } }
    if (focus >= 0) row.querySelectorAll('.fbb-vote')[focus]?.focus();
  }
  async function remove(id) {
    if (!(await showConfirm({ title: 'Delete this post?', message: 'It comes off the board, with its votes. This can’t be undone.', confirmText: 'Delete', iconName: 'trash', danger: true }))) return;
    let data, error;
    try { ({ data, error } = await sb.rpc('delete_my_feedback', { p_id: id })); } catch (e) { error = e; }
    if (error || !data) { showToast('Couldn’t delete that. Try again.', 'err'); return; }
    S.rows = S.rows.filter(r => r.id !== id); draw(); showToast('Deleted.');
  }
  // a post just sent from the form (feedback.js) → the board shows it, on its own tab
  function posted(kind) {
    if (!box?.isConnected) return;
    if (S.kind !== kind || S.sort !== 'new' || S.show !== 'open') {
      S.kind = kind; S.sort = 'new'; S.show = 'open';
      box.querySelectorAll('.fbb-seg [role=radio]').forEach(b => { const [k, v] = Object.entries(b.dataset)[0]; b.setAttribute('aria-checked', String(S[k] === v)); b.classList.toggle('active', S[k] === v); });
      $('.fbb-write span').textContent = kind === 'bug' ? 'Report a bug' : 'Post an idea';
    }
    load(true);
  }
  return { mount, posted };
})();
