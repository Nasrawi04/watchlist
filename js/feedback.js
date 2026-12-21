/* ══════════════════════════════════════════
   feedback.js — Report a bug / Post an idea (sql/191 post_feedback; 190's send_feedback if 191 isn't run yet)
   Opened by mssHelp('bug' | 'idea') (nav.js): Contact's two cards, Settings › Help, the footer's Help column.
   Signed in only (guests get the email link, as before). A side panel S — a sheet from the bottom on phones (panel.js),
   built from the site's own pieces: the report panel's choice cards, its text box, the row switch (Export, Create card).
   What goes: the kind, a title, the text and, if the switch stays on, the page you came from and your device — nothing else.
   The title and text go on Settings › Ideas & bugs (feedback-board.js) for every member to see and vote on; the page and device
   only reach the admins (Admin › Feedback).
══════════════════════════════════════════ */
const MSSFeedback = (() => {
  const MAX = 2000, MIN = 5, TMIN = 4, TMAX = 90;
  const KINDS = [['bug', 'Something isn’t working', 'A page, a button or a number that looks wrong'],
    ['idea', 'An idea', 'Something you’d like MSF to do, or do differently']];
  let panel = null, busy = false;

  // the page you were on before opening it: the one you came from when you're on Contact / Settings, else this one
  function where() {
    const name = p => (typeof _NAV_PAGE_NAMES !== 'undefined' && _NAV_PAGE_NAMES[p]) || (p.replace(/\.html$/, '').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase())) || 'Home';
    let path = location.pathname.split('/').pop() || 'index.html', search = location.search;
    try {
      const r = document.referrer && new URL(document.referrer);
      if (r && r.origin === location.origin && /^(contact|settings)\.html$/.test(path)) { path = r.pathname.split('/').pop() || 'index.html'; search = r.search; }
    } catch {}
    return { label: name(path), page: (path + search).slice(0, 300) };
  }

  async function open(kind = 'bug') {
    if (!window._navUser?.id) return false;
    if (panel) {   // already open (the panel keeps one in the history): switch it to this kind instead of opening a second
      const r = panel.body.querySelector(`input[name=fbKind][value="${kind === 'idea' ? 'idea' : 'bug'}"]`);
      if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
      panel.body.querySelector('#fbTitle')?.focus();
      return true;
    }
    await mssLoadScript('js/panel.js');
    busy = false;
    const from = where(), device = (typeof mssDeviceName === 'function' ? mssDeviceName(navigator.userAgent) : '').slice(0, 300);
    const h = MSSPanel.open({ size: 'S', kind: 'generic', title: 'Report a bug or idea',
      body: `<form class="rpt-form fb-form" novalidate>
        <p class="lyr-hint">It goes on <b>Settings › Ideas &amp; bugs</b> with your name, so other members can see it and vote. The page and device only go to the MyScreenFolio team.</p>
        <div class="rpt-reasons" role="radiogroup" aria-label="What is it?">${KINDS.map(([k, l, s]) => `
          <label class="rpt-reason"><input type="radio" name="fbKind" value="${k}"${k === kind ? ' checked' : ''}><span><b>${l}</b><small>${s}</small></span></label>`).join('')}</div>
        <div class="fb-field">
          <label class="lyr-sec-h fb-label" for="fbTitle">Title</label>
          <input class="lyr-field fb-title" id="fbTitle" maxlength="${TMAX}" autocomplete="off" placeholder="${kind === 'idea' ? 'Monthly totals in the Diary' : 'The Library freezes when I sort by rating'}">
        </div>
        <div class="fb-field">
          <label class="lyr-sec-h fb-label" for="fbText" id="fbTextL">${kind === 'idea' ? 'Your idea' : 'What happened?'}</label>
          <textarea class="lyr-field rpt-details fb-text" id="fbText" maxlength="${MAX}" rows="5" aria-describedby="fbCount"
            placeholder="${kind === 'idea' ? 'What would you like, and what would it help with?' : 'What did you do, what did you expect, and what happened instead?'}"></textarea>
          <span class="fb-count" id="fbCount" aria-live="polite">0 / ${MAX}</span>
        </div>
        <div class="xs-switches"><button type="button" class="xs-switch" role="switch" aria-checked="true" id="fbCtx">
          <span class="xs-switch-text"><b>Include the page and device</b><small>${escHTML(from.label)} · ${escHTML(device || 'Unknown device')}</small></span><i aria-hidden="true"></i></button></div>
        <div class="rpt-err" id="fbErr" role="alert"></div>
      </form>`,
      footer: { secondary: [{ label: 'Cancel', only: 'side', onClick: x => x.close() }], primary: { label: 'Post', lead: icon('send', 16), disabled: true, onClick: () => send() } },
      onClose: () => { if (panel === h) panel = null; } });
    panel = h;
    const form = h.body.querySelector('.fb-form'), text = form.querySelector('#fbText'), count = form.querySelector('#fbCount'), title = form.querySelector('#fbTitle');
    const sync = () => {
      const n = text.value.trim().length;
      count.textContent = `${text.value.length} / ${MAX}`;
      h.setPrimary({ disabled: n < MIN || title.value.trim().length < TMIN || busy });
      form.querySelector('#fbErr').textContent = '';
    };
    text.addEventListener('input', sync);
    title.addEventListener('input', sync);
    form.addEventListener('change', ev => {
      if (ev.target.name !== 'fbKind') return;
      const idea = ev.target.value === 'idea';
      form.querySelector('#fbTextL').textContent = idea ? 'Your idea' : 'What happened?';
      text.placeholder = idea ? 'What would you like, and what would it help with?' : 'What did you do, what did you expect, and what happened instead?';
      title.placeholder = idea ? 'Monthly totals in the Diary' : 'The Library freezes when I sort by rating';
    });
    form.querySelector('#fbCtx').addEventListener('click', ev => { const b = ev.currentTarget; b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')); });
    form.addEventListener('submit', ev => { ev.preventDefault(); send(); });
    if (!h.isPage) title.focus();

    async function send() {
      const msg = text.value.trim(), head = title.value.trim(), err = form.querySelector('#fbErr');
      if (busy || msg.length < MIN || head.length < TMIN) return;
      busy = true; h.setPrimary({ disabled: true, label: 'Posting…' });
      const ctx = form.querySelector('#fbCtx').getAttribute('aria-checked') === 'true', k = form.querySelector('input[name=fbKind]:checked')?.value || 'bug';
      const args = { p_kind: k, p_message: msg, p_page: ctx ? from.page : null, p_device: ctx ? device : null };
      let error;
      try {
        ({ error } = await sb.rpc('post_feedback', { ...args, p_title: head }));
        if (error?.code === 'PGRST202') ({ error } = await sb.rpc('send_feedback', { ...args, p_message: head + '\n\n' + msg }));   // 191 not run yet: to the team only
      } catch (e) { error = e; }
      busy = false;
      if (!error) {
        h.closeNow();
        if (typeof MSSBoard !== 'undefined') MSSBoard.posted(k);
        _mssToastShow(k === 'idea' ? 'Posted. Others can vote on it now.' : 'Posted. Others can say “Me too”.', { type: 'ok', label: /settings\.html$/.test(location.pathname) ? '' : 'See it', ms: 6000,
          onClick: () => { location.href = 'settings.html#ideas'; } });
        return;
      }
      console.error('Feedback:', error);
      h.setPrimary({ disabled: false, label: 'Post' });
      const t = [error?.message, error?.details, error?.hint].filter(Boolean).join(' ');
      err.innerHTML = /rate_limit/.test(t) ? 'You’ve sent quite a few this hour. Try again later, or email us at ' + mail()
        : /BANNED/.test(t) ? 'Your account can’t post right now.'
        : /FEEDBACK_TITLE/.test(t) ? 'Give it a short title.'
        : error?.code === 'PGRST202' ? 'This can’t be sent from here yet. Please email us at ' + mail()
        : 'Couldn’t send that. Check your connection and try again, or email us at ' + mail();
    }
    return true;
  }
  const mail = () => `<a href="mailto:${MSF_LEGAL.email}">${MSF_LEGAL.email}</a>.`;
  return { open };
})();
