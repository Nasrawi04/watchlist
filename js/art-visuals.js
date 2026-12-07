/* ══════════════════════════════════════════
   art-visuals.js — the Art & Visuals catch-up (owner, 7 Dec 2026)
   Anime and cartoons got their own look rating, Art & Visuals (art_visuals, config.js MSS_RATING_GROUPS).
   For one week (7–14 Dec 2026, the device's own days) a member with anime or cartoons to rate is asked once:
     "New rating: Art & Visuals" — Rate them now · Later · Don't show again (the shared confirm, showConfirm).
     Later (or Esc / tapping outside) → asked again next visit (sessionStorage), only within the week.
     Rate them now or Don't show again → never asked again on this device (localStorage msf_artvis_<id>).
   Rate them now opens the quick rater: a side panel on desktop, a full page on phones (MSSPanel, panel.js).
   One title at a time — poster, title, only the new rating — Save & next / Skip, "3 of 24", then All done.
   Back / ✕ / Esc / the phone's Back gesture close it; what was saved stays saved. Only titles you've already
   rated (a core rating) and that don't have Art & Visuals yet are listed — a title with no ratings, or only an
   imported score, isn't asked about: one look rating alone would become its whole score.
   Saves through updateProgress (db.js) with the score worked out again (calcFinal), like every rating change.
   The rater also opens from ?panel=artvisuals on any page (the Help guide links to it), any time.

     MSSArtVisuals.check(user)   the week's popup, when it's due (nav.js _navArtVisuals)
     MSSArtVisuals.open()        the quick rater
   Requires config.js, db.js (getEntries, updateProgress), panel.js, rate-form.js (loaded here).
══════════════════════════════════════════ */
const MSSArtVisuals = (() => {
  const KEY = 'art_visuals';
  const LABEL = MSS_RATING_LABEL[KEY];
  const HINT = MSS_RATING_GROUPS.flatMap(g => g.items).find(r => r.key === KEY).hint;
  const END = new Date(2026, 11, 15);                    // the popup's last day is 14 Dec 2026 (local)
  const seenKey = uid => 'msf_artvis_' + uid, LATER = 'msf_artvis_later';
  const has = v => v !== undefined && v !== null && v !== '' && !isNaN(Number(v));
  const isMovie = e => e.cat === 'movies' || e.ratings?._media_type === 'movie' || e.tmdb_type === 'movie';
  const when = e => Date.parse(e.completed_at || e.completed_date || e.updated_at || e.created_at) || 0;

  // anime and cartoons with at least one core rating and no Art & Visuals yet — the most recently watched first
  const todo = list => (list || [])
    .filter(e => (e.cat === 'anime' || e.cat === 'cartoons') && !e._hidden && !has(e.ratings?.[KEY])
      && mssRatedGroups(e.ratings, e.cat, isMovie(e)).some(g => g.kind === 'core'))
    .sort((a, b) => when(b) - when(a));
  const uidNow = async () => window._navUser?.id || (await getCurrentUser())?.id;

  async function check(user) {
    if (!user || Date.now() >= END.getTime()) return;
    try { if (localStorage.getItem(seenKey(user.id)) || sessionStorage.getItem(LATER)) return; } catch { return; }
    const list = todo(await getEntries(user.id).catch(() => []));
    if (!list.length) return;                            // nothing to rate: nothing to ask (asked again if that changes this week)
    await mssAfterLaunch();
    if (MSSDialog.top()) return;                         // something else is asking — the next page asks
    const n = list.length;
    const v = await showConfirm({ title: `New rating: ${LABEL}`,
      message: `Anime and cartoons now have their own rating for how they look: art style, backgrounds, colour and lighting. You have ${n} ${n === 1 ? 'title' : 'titles'} to rate — one tap each, and your scores update as you go.`,
      confirmText: 'Rate them now', cancelText: 'Later', altText: 'Don’t show again', iconName: 'brush', danger: false });
    try {
      if (v === true || v === 'alt') localStorage.setItem(seenKey(user.id), v === true ? 'rated' : 'never');
      else sessionStorage.setItem(LATER, '1');
    } catch {}
    if (v === true) open(list);
  }

  let busy = false;
  async function open(ready) {
    if (busy || (typeof MSSPanel !== 'undefined' && MSSPanel.current()?.artVisuals)) return;
    busy = true;
    try {
      await Promise.all([mssLoadScript('js/panel.js'), mssLoadScript('js/rate-form.js')]);
      const uid = await uidNow();
      if (!uid) return;
      run(uid, ready || todo(await getEntries(uid)));
    } finally { busy = false; }
  }

  function run(uid, all) {
    const S = { queue: all.slice(), i: 0, saved: 0, skipped: [], v: null, total: all.length };
    const cur = () => S.queue[S.i];

    const titleHTML = e => {
      const poster = safeURL(e.poster_url), sc = liveScore(e), kind = CAT_META[e.cat]?.singular || '';
      return `<div class="av-title">
          <span class="av-poster">${poster ? `<img src="${escHTML(poster.replace(/\/(w\d+|original)\//, '/w342/'))}" alt="" onerror="mssImgError(this)">` : icon(CAT_META[e.cat]?.icon || 'film', 28)}</span>
          <div class="av-title-txt">
            <span class="av-kind">${escHTML([kind, e.year].filter(Boolean).join(' · '))}</span>
            <h3 class="av-name">${escHTML(e.title)}</h3>
            ${sc != null ? `<p class="av-score">Your score <b class="av-num${mssTierCls(sc)}" data-av-score>${mssR2(sc)}</b><span class="av-tier" data-av-tier>${escHTML(mssScoreTier(sc).name)}</span></p>` : ''}
          </div>
        </div>`;
    };
    const progHTML = () => {
      const at = Math.min(S.i + 1, S.queue.length), n = S.queue.length;
      return `<div class="av-prog"><span class="av-prog-t" id="avProg"><b>${at}</b> of ${n}</span>
        <span class="av-prog-bar" role="progressbar" aria-labelledby="avProg" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${S.i}"><i style="width:${(S.i / Math.max(1, n)) * 100}%"></i></span></div>`;
    };
    const stepHTML = e => `<div class="av-q">${progHTML()}${titleHTML(e)}
        <div class="av-rate">
          <p class="av-what">${escHTML(HINT)}</p>
          <div class="rf-wrap"><div class="rf-rows">${MSSRateForm.row(KEY, LABEL, null)}</div></div>
        </div>
        <p class="av-tip">${icon('info', 14)}<span>Tap or drag the bar, use − and +, or type a number. Skip any you’d rather not rate.</span></p>
      </div>`;
    const doneHTML = () => {
      const s = S.saved, k = S.skipped.length;
      const text = !S.total ? `Every anime and cartoon you’ve rated already has ${LABEL}. New ones get it on their Edit page.`
        : `${s ? `${s} ${s === 1 ? 'title has' : 'titles have'} ${LABEL} now, and ${s === 1 ? 'its score is' : 'their scores are'} up to date.` : 'Nothing was rated this time.'}${k ? ` You skipped ${k} — rate ${k === 1 ? 'it' : 'them'} now, or any time from the title’s Edit page.` : ''}`;
      return `<div class="av-done">${mssEmpty({ art: 'medal', title: S.total ? 'All done' : 'Nothing left to rate', text })}</div>`;
    };

    // a live preview of the new score while you pick
    const preview = v => {
      const e = cur(), b = P.body.querySelector('[data-av-score]'); if (!e || !b) return;
      const sc = v == null ? liveScore(e) : calcFinal({ ...(e.ratings || {}), [KEY]: v }, e.cat);
      if (sc == null) return;
      b.textContent = mssR2(sc); mssSetTier(b, sc);
      P.body.querySelector('[data-av-tier]').textContent = mssScoreTier(sc).name;
    };
    const draw = () => {
      const e = cur();
      S.v = null;
      if (!e) {
        P.setBody(doneHTML());
        P.setFooter({ secondary: S.skipped.length ? [{ label: `Rate ${S.skipped.length} skipped`, onClick: again }] : [], primary: { label: 'Done', onClick: () => P.closeNow() } });
        P.body.closest('.lyr-body').scrollTop = 0;
        P.ov?.querySelector('.lyr-foot .is-primary')?.focus({ preventScroll: true });
        return;
      }
      P.setBody(stepHTML(e));
      const last = S.i === S.queue.length - 1;
      P.setFooter({ secondary: [{ label: 'Skip', onClick: skip }], primary: { label: last ? 'Save & finish' : 'Save & next', onClick: save, disabled: true } });
      MSSRateForm.wire(P.body, (k, v) => { S.v = v; P.setPrimary({ disabled: v == null }); preview(v); });
      P.body.closest('.lyr-body').scrollTop = 0;
      P.body.querySelector('.rf-bar')?.focus({ preventScroll: true });
    };
    async function save() {
      const e = cur(); if (!e || S.v == null) return;
      const ratings = { ...(e.ratings || {}), [KEY]: S.v };
      const final_score = calcFinal(ratings, e.cat) ?? e.final_score ?? null;
      await updateProgress(e.id, uid, { ratings, final_score });   // throws → the panel's banner offers Try again
      Object.assign(e, { ratings, final_score });
      S.saved++; S.i++;
      draw();
    }
    function skip() { const e = cur(); if (e) S.skipped.push(e); S.i++; draw(); }
    function again() { S.queue = S.skipped; S.skipped = []; S.i = 0; draw(); }

    const P = MSSPanel.open({
      size: 'S', sheet: false, route: 'artvisuals',
      title: `Rate ${LABEL}`, subtitle: 'The new look rating for anime and cartoons',
      body: '', dirty: () => S.v != null && !!cur(),
      onClose: () => {
        if (!S.saved) return;
        document.dispatchEvent(new CustomEvent('mss:library-changed'));
        showToast(`Saved ${LABEL} for ${S.saved} ${S.saved === 1 ? 'title' : 'titles'}`);
      },
    });
    P.artVisuals = true;
    P.ov = P.body.closest('.lyr');
    P.ov.classList.add('is-artvis');
    draw();
  }

  // ?panel=artvisuals (the Help guide's link, a reload, Forward) opens the rater
  mssLoadScript('js/panel.js').then(() => { if (typeof MSSPanel !== 'undefined') MSSPanel.route('artvisuals', () => open()); });

  return { check, open };
})();
