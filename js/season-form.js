/* ══════════════════════════════════════════
   season-form.js — one season of an anthology, as an entry of its own ("True Detective S1")
   Opened with mssSeasonForm(show, n, o) (db.js), which loads this file. A side panel L, a full page on phones
   (MSSPanel): its score, status, start / finish dates, the full rating form (MSSRateForm, rate-form.js) and a note.
   Saves only that season (mssSaveSeason → save_season, sql/175); the other seasons and the show's own rating stay.

     MSSSeasonForm.open(show, n, { finished, focus, onChange })
       finished   just marked Watched → "Rate it now or later"; the ratings come first
       focus      'ratings' → the ratings first · 'note' → the note box
       onChange(show)   after a save
   Requires config.js, db.js; loads panel.js and rate-form.js. Styles: "Season by season" in style.css (.sf-*).
══════════════════════════════════════════ */
const MSSSeasonForm = (() => {
  const STATUS = [['watching', 'Watching'], ['completed', 'Watched'], ['queue', 'Watchlist'], ['up_next', 'Up next'], ['paused', 'On a break'], ['dropped', 'Dropped']];
  const has = v => v !== undefined && v !== null && v !== '';
  const cats = r => Object.fromEntries(Object.entries(r || {}).filter(([k, v]) => has(v) && (!k.startsWith('_') || k === '_imported')));
  const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

  async function open(show, n, o = {}) {
    await Promise.all([mssLoadScript('js/panel.js'), mssLoadScript('js/rate-form.js')]);
    const own = show.ratings?._seasons?.[n] || {}, st = mssSeasonState(show, n) || { status: '', episode: 0 }, name = mssSeasonTitle(show, n);
    // a note only you (or friends) can read isn't on the show's copy: your own row has it
    let note = own.note || '';
    if (own.has_note && !own.note) {
      const { data, error } = await sb.from('season_entries').select('notes').eq('entry_id', show.id).eq('season', n).maybeSingle();
      if (error) { showToast('Couldn’t open this season. Try again.', 'err'); return; }
      note = data?.notes || '';
    }
    const was = { status: st.status, start: own.start || '', end: own.end || (st.status === 'completed' ? mssSeasonCard(show, n).completed_date || '' : ''), r: cats(own.r), note };
    // not in your library yet: rating it means you've seen it
    const start = was.status || (o.focus === 'ratings' ? 'completed' : 'queue');
    const D = { status: start, r: { ...(own.r || {}) } };
    if (has(D.r.animation)) D.r._animEnabled = true;
    const score = () => calcFinal({ ...D.r, _media_type: show.ratings?._media_type }, show.cat) ?? (D.r._imported?.score != null ? Number(D.r._imported.score) : null);
    const whole = mssWholeScore(show), size = _mssSizes(show)[n - 1] || 0, first = o.finished || o.focus === 'ratings';

    const body = document.createElement('div');
    body.className = 'sf';
    const ratings = `<section class="lyr-sec sf-rate"><h3 class="lyr-sec-h">Ratings <small>for Season ${n} only</small></h3><div id="sfRate"></div></section>`;
    const status = `<section class="lyr-sec"><h3 class="lyr-sec-h" id="sfStL">Status</h3>${mssSegHTML({ labelledby: 'sfStL', options: STATUS, value: D.status, cols: 3, strong: true })}
      <div class="sf-dates"><div><span class="field-label" id="sfStartL">Started</span><div class="mss-birth-row" id="sfStart" role="group" aria-labelledby="sfStartL"></div></div>
        <div id="sfEndBox"><span class="field-label" id="sfEndL">Finished</span><div class="mss-birth-row" id="sfEnd" role="group" aria-labelledby="sfEndL"></div></div></div></section>`;
    body.innerHTML = `<div class="sf-top"><div id="sfRing"></div><div class="sf-top-t"><b>${o.finished ? `You finished Season ${n}` : `Season ${n}`}</b>
          <span>${o.finished ? 'Rate it now, or any time later.' : size ? `${size} ${size === 1 ? 'episode' : 'episodes'}` : 'Its own rating, note and dates'}</span></div></div>
      ${whole != null && D.status === 'completed' && was.status ? `<div class="sf-whole" id="sfWhole"><span>You rated the whole show <b>${mssR1(whole)}</b>. It stays until you rate a season.</span>
          <button type="button" class="lc-btn" id="sfMove">Use ${mssR1(whole)} for Season ${n}</button></div>` : ''}
      ${first ? ratings + status : status + ratings}
      <section class="lyr-sec"><h3 class="lyr-sec-h">Note <small>read by the same people as the show’s note</small></h3>
        <div id="sfTools">${MSSRich.toolbarHTML('sfNote')}</div>
        <textarea class="lyr-field sf-note" id="sfNote" placeholder="Your thoughts on Season ${n}…" aria-label="Note for ${escHTML(name)}">${escHTML(note)}</textarea></section>`;

    const $ = id => body.querySelector('#' + id);
    const dates = () => ({ start: mssBirthValue('sfS_'), end: mssBirthValue('sfE_') });
    const dirty = () => { const d = dates(); return D.status !== start || d.start !== was.start || (D.status === 'completed' && d.end !== was.end) || !same(cats(D.r), was.r) || $('sfNote').value.trim() !== was.note.trim(); };
    const ring = () => { $('sfRing').innerHTML = mssScoreRing(score()); };
    const paintStatus = () => { $('sfEndBox').hidden = D.status !== 'completed'; };

    const h = MSSPanel.open({ size: 'L', kind: 'generic', title: name, subtitle: String(mssSeasonCard(show, n).year || '').slice(0, 4), poster: mssSeasonPoster(show, n) || show.poster_url, label: name, body, dirty,
      footer: { secondary: [{ label: o.finished ? 'Later' : 'Cancel', onClick: x => x.close() }], primary: { label: 'Save', onClick: save } } });

    ring();
    MSSRateForm.mount($('sfRate'), { cat: show.cat, isMovie: false, genres: show.genres, ratings: D.r, onChange: ring });
    mssDateFields($('sfStart'), 'sfS_', { label: `Started ${name}` }); mssDateFields($('sfEnd'), 'sfE_', { label: `Finished ${name}` });
    if (was.start) mssDateSet('sfS_', was.start, true);
    if (was.end) mssDateSet('sfE_', String(was.end).slice(0, 10), true);
    was.end = dates().end;
    paintStatus();
    MSSRich.attach($('sfNote'), { maxWords: NOTE_WORD_LIMIT, onLimit: () => showToast(`A note can be up to ${NOTE_WORD_LIMIT} words.`) });
    body.addEventListener('click', ev => {
      const b = ev.target.closest('.lyr-seg-opt');
      if (b) {
        D.status = mssSegPick(b); paintStatus();
        if (D.status === 'completed' && was.status !== 'completed' && !dates().end) mssDateSet('sfE_', mssToday(), true);
      }
    });
    $('sfMove')?.addEventListener('click', async ev => {
      ev.currentTarget.disabled = true;
      if (await mssMoveScore(show, n, o.onChange)) h.closeNow(); else ev.target.disabled = false;
    });
    if (o.focus === 'note') setTimeout(() => $('sfNote').focus(), 250);

    async function save() {
      const d = dates(), p = {};
      if (d.start === 'invalid' || d.end === 'invalid') { h.banner('One of the dates isn’t a real day.'); return false; }
      if (d.start && d.end && D.status === 'completed' && d.start > d.end) { h.banner('It can’t be finished before it was started.'); return false; }
      if (D.status !== was.status) p.status = D.status;
      if (d.start !== was.start) p.started_date = d.start || null;
      if (D.status === 'completed' ? d.end !== was.end : was.status === 'completed') p.completed_date = D.status === 'completed' ? d.end || null : null;
      if (!same(cats(D.r), was.r)) {
        const r = { ...D.r };
        if (Object.keys(cats(r)).some(k => k !== '_imported') && calcFinal(r, show.cat) != null) delete r._imported;   // rated in detail now: that's the score
        p.ratings = r; p.score = score();
      }
      const txt = $('sfNote').value.trim();
      if (txt !== was.note.trim()) p.notes = txt || null;
      if (Object.keys(p).length) {
        await mssSaveSeason(show, n, p);
        o.onChange?.(show);
        document.dispatchEvent(new CustomEvent('mss:season-saved', { detail: { entry: show, season: n } }));
        showToast(`Saved ${name}.`);
      }
      h.closeNow();
    }
    return h;
  }
  return { open };
})();
