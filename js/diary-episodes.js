/* ══════════════════════════════════════════
   diary-episodes.js — Diary › ⋯ › Episodes (MSSDiaryEpisodes.open(row, D)); loaded from diary-views.js when first opened

   A side panel S (sheet on phones), one season at a time (owner, 30 Dec 2026):
     • Add     the episodes that aren't in the Diary, one by one, a range, a season or all → then their days
               (one day · a day per season · a few a day · I don't remember) → diary_add_episodes (sql/202)
     • Remove  the ones that are
   Always the show's seasons and episodes, even with none in the Diary: the sizes come from TMDB, else from the title, and
   are saved on it (diary_set_show). No TMDB link → "Which show is this?" (show-match.js), or how many episodes it has.
   "The whole show" (logged without episodes): adding episodes turns that row into the show's last episode, with its day,
   score and "Finished". Never both, or that watch counts twice; a show that already has both gets a button that fixes it.
   Ticks stay from season to season. Episodes not in the Diary have no name here (no spoilers).

   D = what diary-views.js shares: { st, esc, plural, shortDate, today, daysText, seasonsText, showWatches, changed, TICK }
══════════════════════════════════════════ */
const MSSDiaryEpisodes = (() => {
  const FAIL = 'Couldn’t save that — check your connection and try again.';
  const MSG = { FUTURE_DAY: 'That day hasn’t come yet. Pick today or earlier.', NOT_FOUND: 'That watch isn’t in your Diary any more. Close this and open it again.', DUPLICATE: 'That show is already in your library.',
    AGE_RESTRICTED: 'This title is age-restricted for your account.', AGE_CHECK: 'Checking this title’s age rating — try again.' };
  const say = err => { const m = String(err?.message || ''), k = Object.keys(MSG).find(x => m.includes(x)); return k ? MSG[k] : /PGRST202|schema cache/.test((err?.code || '') + m) ? 'Adding episodes isn’t ready yet. Try again a little later.' : FAIL; };

  async function open(r0, D) {
    const { st, esc, plural, shortDate, today, daysText, seasonsText, showWatches, changed, TICK } = D;
    const r = { ...r0 }, gone = new Set(), adds = new Map();      // ticked to remove (row ids) · ticked to add ('watch|season|episode')
    let ofShow = showWatches(r), rows = [], whole = [], sizes = [], specials = 0, det = null, mode = '', season = null, no = r.rewatch_no || 1, seq = 0, dirty = false, lastOf = new Map(), found = [], pickedShow = null, step = '';
    const h = MSSPanel.open({ size: 'S', fit: true, kind: 'generic', title: 'Episodes', subtitle: r.title, body: '', onClose: () => { if (dirty) changed(null); } });
    const entry = () => st.entries.get(r.entry_id);
    const tmdb = () => Number(r.tmdb_id || entry()?.tmdb_id) || null;
    const spin = '<div class="page-loading"><div class="spinner"></div></div>';
    const key = (w, s, e) => `${w}|${s}|${e}`, un = k => { const [w, s, e] = k.split('|').map(Number); return { w, s, e }; };
    const inSeason = n => rows.filter(x => x.season === n);
    const logged = (w, s) => new Set(rows.filter(x => x.rewatch_no === w && x.season === s).map(x => x.episode));
    const nos = () => [...new Set([...rows, ...whole].map(x => x.rewatch_no))].sort((a, b) => a - b);
    const size = n => n === 0 ? specials : Number(sizes[n - 1]) || 0;
    const wholeOf = w => whole.find(x => x.rewatch_no === w) || null;
    const cancel = { label: 'Cancel', only: 'side', onClick: x => x.close() };
    const focusFirst = sel => { if (!h.isPage) h.body.querySelector(sel || 'button, input, select')?.focus({ preventScroll: true }); };
    // "The whole show" stands for its last episode, until episodes are added: with its own day it can't be ticked
    const held = (w, s, e) => { const x = wholeOf(w), l = lastOf.get(w); return !!x?.watched_date && l?.s === s && l?.e === e; };
    const missing = (w, s) => { const on = logged(w, s); return Array.from({ length: size(s) }, (_, i) => i + 1).filter(e => !on.has(e) && !held(w, s, e)); };
    const seasons = () => { const ss = new Set(sizes.map((n, i) => n > 0 ? i + 1 : 0).filter(Boolean)); rows.forEach(x => ss.add(x.season)); if (specials) ss.add(0); return [...ss].sort((a, b) => a - b); };
    const own = () => { const e = entry(); return e ? mssSeasonsWatched(e) : []; };

    /* ── What's there: the watches, then the show ── */
    async function load() {
      h.setTitle('Episodes', r.title); h.setBody(spin); h.setFooter(null); h.banner('');
      let all;
      try { all = await mssAllRows(() => ofShow(sb.from('diary_watches').select('id,season,episode,watched_date,rewatch_no,completes_title').eq('user_id', st.user.id)).order('id')); }
      catch (err) { console.error(err); h.setBody(''); return h.banner('Couldn’t load the episodes — check your connection and try again.', load); }
      rows = all.filter(x => x.season != null).sort((a, b) => a.season - b.season || a.episode - b.episode || String(a.watched_date || '').localeCompare(String(b.watched_date || '')));
      whole = all.filter(x => x.season == null).sort((a, b) => b.completes_title - a.completes_title || String(b.watched_date || '').localeCompare(String(a.watched_date || '')));
      if (!all.length) { h.setBody('<p class="dy-sd-intro">This show isn’t in your Diary any more.</p>'); return; }
      const kept = (Array.isArray(entry()?.ratings?._season_breakdown) ? entry().ratings._season_breakdown : []).map(n => Number(n) || 0);
      sizes = kept.some(n => n > 0) ? kept : sizes;
      if (tmdb()) {
        try {
          await mssLoadScript('js/show-match.js');
          const x = await MSSShowMatch.show(tmdb());
          det = x.detail;
          if (x.sizes.length) {
            const save = r.entry_id && !kept.some(n => n > 0);
            sizes = x.sizes;
            if (save) await setShow(tmdb(), sizes, null).catch(err => console.error('Season sizes:', err));      // saved on the title, so it has them everywhere
          }
          const sp = (det.seasons || []).find(z => z.season_number === 0 && z.episode_count > 0);
          specials = sp ? (await MSSEp.seasonEpisodes(tmdb(), 0).catch(() => [])).filter(e => e.air && e.air <= today()).length : 0;
        } catch (err) {
          console.error('TMDB:', err);
          if (!sizes.length && !rows.length) { h.setBody(''); return h.banner('TMDB isn’t answering, so the seasons can’t be shown yet. Your Diary is unchanged.', load); }
        }
      }
      if (!sizes.some(n => n > 0) && !rows.length) return tmdb() ? count() : which();
      if (!nos().includes(no)) no = nos()[0];
      lastOf = new Map();
      for (const w of whole) if (!lastOf.has(w.rewatch_no)) lastOf.set(w.rewatch_no, await lastFor(w));
      if (!h.body.isConnected) return;
      if (!mode) mode = rows.length && !whole.length ? 'remove' : 'add';
      if (!rows.length) mode = 'add';
      const ss = seasons();
      if (!ss.includes(season)) season = ss.includes(r.season) ? r.season : own().find(n => ss.includes(n)) || ss.find(n => n && missing(no, n).length) || ss[ss.length - 1];
      list();
    }
    // the show's last episode when that watch ended: out by its day (a day's grace), in the seasons you watched
    async function lastFor(w) {
      const mine = own();
      let ss = sizes.map((n, i) => n > 0 ? i + 1 : 0).filter(Boolean).reverse();
      if (mine.some(n => ss.includes(n))) ss = ss.filter(n => mine.includes(n));
      const top = ss.length ? { s: ss[0], e: size(ss[0]) } : null, d = w.watched_date;
      if (!det || !d || d.endsWith('-01-01')) return top;            // 1 January is what "only the year" is saved as
      const next = new Date(d + 'T12:00:00Z'); next.setUTCDate(next.getUTCDate() + 1);
      const by = next.toISOString().slice(0, 10);
      for (const s of ss) {
        const z = (det.seasons || []).find(q => q.season_number === s);
        if (z?.air_date && z.air_date > by) continue;
        const eps = await MSSEp.seasonEpisodes(tmdb(), s).catch(() => []), out = eps.filter(e => e.air && e.air <= by && e.n <= size(s));
        if (out.length) return { s, e: out[out.length - 1].n };
        if (!eps.some(e => e.air)) return { s, e: size(s) };
      }
      return top;
    }

    /* ── The list ── */
    function list() {
      step = 'list';
      const ss = mode === 'remove' ? [...new Set(rows.map(x => x.season))] : seasons();
      if (!ss.includes(season)) season = ss[ss.length - 1];
      const w = wholeOf(no), l = lastOf.get(no), both = w && rows.some(x => x.rewatch_no === no), many = nos().length > 1;
      const nothing = w && !seasons().some(s => missing(no, s).length);
      const day = w?.watched_date ? shortDate(w.watched_date) : '';
      const note = mode !== 'add' || !w || !l ? '' : `<div class="dy-sd-note dy-ep-note">${icon('info', 15)}<div><p>${both
        ? 'This show is logged twice for this watch: as “The whole show” and as episodes, so it counts one time too many.'
        : `${day ? `Logged as “The whole show” on ${esc(day)}.` : 'Logged as “The whole show”, without a day.'}`}</p>
        <p>${both || nothing ? `You can turn that row into the last episode, S${l.s}\u00a0E${l.e}.` : `When you add episodes, that row becomes the last one, S${l.s}\u00a0E${l.e}.`} Its day, score and Finished stay.</p>
        ${both || nothing ? '<button type="button" class="dy-chip" data-act="fix">Remove the extra row</button>' : ''}</div></div>`;
      h.setTitle('Episodes', r.title);
      h.setBody(`<div class="dy-sd-modes">${mssSegHTML({ label: 'Add or remove episodes', strong: true, value: mode, data: { g: 'mode' }, options: [['add', 'Add'], ['remove', 'Remove', !rows.length]] })}</div>
        <p class="dy-sd-intro">${mode === 'add' ? 'Tick the episodes you watched. Next, you say when.' : 'Tick the episodes to take out of your Diary. The show stays in your library.'}</p>
        ${mode === 'add' && many ? `<div class="dy-ep-season"><label class="lyr-sec-h" for="dyEpNo">Which watch</label><div class="dy-ep-pick"><select class="lyr-field" id="dyEpNo">${nos().map(n => `<option value="${n}"${n === no ? ' selected' : ''}>${esc(mssWatchLabel(n))}</option>`).join('')}</select>${icon('chevdown', 16)}</div></div>` : ''}
        ${note}
        ${ss.length > 1 ? `<div class="dy-ep-season"><label class="lyr-sec-h" for="dyEpSeason">Season</label><div class="dy-ep-pick"><select class="lyr-field" id="dyEpSeason">${ss.sort((a, b) => a - b).map(n => `<option value="${n}"${n === season ? ' selected' : ''}></option>`).join('')}</select>${icon('chevdown', 16)}</div></div>` : ''}
        <div id="dyEpList"></div>
        ${mode === 'add' && !tmdb() ? '<div class="dy-ep-more"><button type="button" class="dy-chip" data-act="which">Find this show on TMDB</button></div>' : ''}`);
      h.setFooter({ secondary: [cancel], primary: mode === 'add' ? { label: 'Add', disabled: true, onClick: () => dates() } : { label: 'Remove', danger: true, disabled: true, onClick: remove } });
      draw();
    }
    const removeQuick = k => { const m = inSeason(season), top = Math.max(...m.map(x => x.episode)); return m.filter(x => k === 'all' || x.episode !== top); };
    // every episode out (up to where that watch ended), without the specials
    const everything = () => { const l = wholeOf(no) ? lastOf.get(no) : null, mine = own(); return seasons().filter(s => s > 0 && (!mine.length || mine.includes(s))).flatMap(s => missing(no, s).filter(e => !l || s < l.s || (s === l.s && e <= l.e)).map(e => key(no, s, e))); };
    const addQuick = k => k === 'season' ? missing(no, season).map(e => key(no, season, e)) : everything();
    const optText = n => {
      if (mode === 'remove') { const on = inSeason(n).filter(x => gone.has(x.id)).length; return `${mssSeasonLabel(n)} · ${on ? `${on} selected` : plural(inSeason(n).length, 'episode')}`; }
      const m = missing(no, n), on = m.filter(e => adds.has(key(no, n, e))).length;
      return `${mssSeasonLabel(n)} · ${on ? `${on} selected` : m.length ? `${m.length} to add` : 'In your Diary'}`;
    };
    const box = `<span class="dy-sr-box" aria-hidden="true">${TICK}</span>`;
    const text = (name, n, sub) => `<span class="dy-sd-badge" aria-hidden="true">E${n}</span><span class="dy-sd-text"><b${name ? ' translate="no"' : ''}>${esc(name || `Episode ${n}`)}</b><small>${esc(sub)}</small></span>`;
    const tickRow = (k, inner) => `<li><button type="button" class="dy-sd-row dy-sr" role="checkbox" aria-checked="false" data-k="${k}">${inner}${box}</button></li>`;
    const restRow = (inner, on) => `<li class="dy-sd-row dy-sr ${on ? 'is-in' : 'is-off'}">${inner}${on ? `<span class="dy-sd-ok" aria-hidden="true">${icon('check', 12)}</span>` : ''}</li>`;
    function paint() {
      const on = mode === 'add' ? adds : gone;
      h.body.querySelectorAll('.dy-sr[data-k]').forEach(b => { const y = on.has(b.dataset.k); b.setAttribute('aria-checked', String(y)); b.classList.toggle('is-set', y); });
      h.body.querySelectorAll('[data-pick]').forEach(b => {
        const want = mode === 'add' ? addQuick(b.dataset.pick) : removeQuick(b.dataset.pick).map(x => x.id), all = want.length > 0 && want.every(k => on.has(k));
        b.setAttribute('aria-pressed', String(all && (mode === 'add' || b.dataset.pick === 'all' || inSeason(season).filter(x => gone.has(x.id)).length === want.length)));
      });
      h.body.querySelectorAll('#dyEpSeason option').forEach(o => { const t = optText(Number(o.value)); if (o.dataset.t !== t) { o.dataset.t = t; o.textContent = t; } });
      const n = on.size;
      h.setPrimary({ label: `${mode === 'add' ? 'Add' : 'Remove'}${n ? ' ' + plural(n, 'episode') : ''}`, disabled: !n });
    }
    async function draw() {
      const el = h.body.querySelector('#dyEpList'), me = ++seq; if (!el) return;
      el.innerHTML = spin;
      const eps = tmdb() ? await MSSEp.seasonEpisodes(tmdb(), season).catch(() => []) : [];
      if (me !== seq || !el.isConnected) return;
      const mine = inSeason(season), name = n => eps[n - 1]?.name;
      const sub = x => [...(name(x.episode) ? [] : [`S${x.season}`]), ...daysText([x]), ...(x.completes_title ? ['Finished'] : [])].join(' · ');
      const ul = xs => `<ul class="dy-sd-list">${xs.sort((a, b) => a[0] - b[0]).map(x => x[1]).join('')}</ul>`;
      const chip = (k, t) => `<button type="button" class="dy-chip" data-pick="${k}" aria-pressed="false">${esc(t)}</button>`;
      if (mode === 'remove') {
        const ws = [...new Set(mine.map(x => x.rewatch_no))].sort((a, b) => a - b), top = Math.max(...mine.map(x => x.episode));
        const li = x => [x.episode, tickRow(x.id, text(name(x.episode), x.episode, sub(x)))];
        el.innerHTML = `${mine.length > 1 ? `<div class="dy-days dy-sr-quick" role="group" aria-label="Choose several episodes">${new Set(mine.map(x => x.episode)).size > 1 ? chip('but', `All but E${top}`) : ''}${chip('all', 'Select all')}</div>` : ''}
          ${ws.length > 1 ? ws.map(w => `<section class="lyr-sec" aria-labelledby="dyEr${w}"><h3 class="lyr-sec-h" id="dyEr${w}">${esc(mssWatchLabel(w))}</h3>${ul(mine.filter(x => x.rewatch_no === w).map(li))}</section>`).join('') : ul(mine.map(li))}`;
        return paint();
      }
      const off = missing(no, season), have = mine.filter(x => x.rewatch_no === no), l = lastOf.get(no), w = wholeOf(no), all = everything();
      const opts = on => off.map(e => `<option value="${e}"${e === on ? ' selected' : ''}>E${e}</option>`).join('');
      el.innerHTML = `${off.length > 1 || all.length > off.length ? `<div class="dy-days dy-sr-quick" role="group" aria-label="Choose several episodes">${off.length > 1 ? chip('season', 'Whole season') : ''}${all.length > off.length ? chip('all', 'All seasons') : ''}</div>` : ''}
        ${off.length > 2 ? `<div class="dy-ep-range" role="group" aria-label="Choose a range"><label for="dyEpFrom">From</label><div class="dy-ep-pick"><select class="lyr-field" id="dyEpFrom">${opts(off[0])}</select>${icon('chevdown', 16)}</div><label for="dyEpTo">to</label><div class="dy-ep-pick"><select class="lyr-field" id="dyEpTo">${opts(off[off.length - 1])}</select>${icon('chevdown', 16)}</div><button type="button" class="dy-chip" data-act="range">Tick them</button></div>` : ''}
        ${ul([...have.map(x => [x.episode, restRow(text(name(x.episode), x.episode, ['In your Diary', sub(x)].join(' · ')), true)]),
          ...(w && l?.s === season && held(no, l.s, l.e) && !logged(no, l.s).has(l.e) ? [[l.e, restRow(text('', l.e, ['The whole show', ...daysText([w])].join(' · ')), true)]] : []),
          ...off.map(e => [e, tickRow(key(no, season, e), text('', e, 'Not in your Diary'))])])}`;
      paint();
    }

    /* ── When? ── */
    async function dates() {
      const picks = [...adds.keys()].map(un).sort((a, b) => a.w - b.w || a.s - b.s || a.e - b.e);
      if (!picks.length) return;
      const xs = picks.map(p => ({ ...p, season: p.s, episode: p.e, title: r.title, tmdb_type: 'tv', cat: r.cat }));
      const w = [...new Set(picks.map(p => p.w))].map(wholeOf).find(x => x?.watched_date);
      step = 'dates';
      h.setTitle('When did you watch them?', `${r.title} · ${plural(xs.length, 'episode')}`);
      h.setBody(`<p class="dy-sd-intro">You can change the day of any episode later, from its ⋯ menu.</p><div class="dy-sd"></div>`);
      const label = `Add ${plural(xs.length, 'episode')}`;
      const ctl = await MSSDiary.seasons(h.body.querySelector('.dy-sd'), xs, { max: today(), near: w?.watched_date || null, pace: xs.length > 1, unsure: 'I don’t remember', onChange: () => { h.banner(''); h.setPrimary({ disabled: ctl.left() > 0 }); } });
      h.setFooter({ secondary: [{ label: 'Back', onClick: list }], primary: { label, disabled: ctl.left() > 0, onClick: async () => {
        if (ctl.left()) return;
        const out = ctl.plan().flatMap(p => p.rows.map(x => ({ w: x.w, s: x.s, e: x.e, d: p.date || null, u: !!p.unknown })));
        const res = await send(out, null); if (!res) return;
        dirty = false; h.closeNow();
        showToast(res.added ? `Added ${plural(res.added, 'episode')} to your Diary` : 'Those episodes are already in your Diary');
        await changed(null);
      } } });
      focusFirst('[role="radio"][aria-checked="true"]');
    }
    async function send(out, one) {
      const ws = one != null ? [one] : [...new Set(out.map(x => x.w))], ls = ws.map(w => lastOf.get(w)).filter(Boolean);
      const at = (rows[0] || whole[0]).id;
      try {
        // one request, all or nothing; watches that ended on different episodes (a season came out in between) go one by one
        const same = ls.every(l => l.s === ls[0].s && l.e === ls[0].e);
        const sum = { added: 0, replaced: 0 };
        for (const [part, l] of same ? [[out, ls[0]]] : ws.map(w => [out.filter(x => x.w === w), lastOf.get(w)])) {
          const { data, error } = await sb.rpc('diary_add_episodes', { p_watch: rows.find(x => part.some(p => p.w === x.rewatch_no))?.id || at, p_rows: part, p_last: l || null, p_no: one });
          if (error) throw error;
          sum.added += data?.added || 0; sum.replaced += data?.replaced || 0;
        }
        return sum;
      } catch (err) { console.error('Add episodes:', err); h.banner(say(err)); return null; }
    }
    async function fix(btn) {
      const w = wholeOf(no), l = lastOf.get(no); if (!w || !l) return;
      if (!await showConfirm({ title: 'Remove the extra row?', message: `“The whole show” goes, and S${l.s} E${l.e} becomes the episode you finished it on${w.watched_date ? `, on ${shortDate(w.watched_date)}` : ''}. Your other episodes, your score and your library stay as they are.`, confirmText: 'Remove', danger: false, iconName: 'episodes' })) return;
      btn.disabled = true;
      const res = await send([], no);
      if (!res) { btn.disabled = false; return; }
      dirty = true; adds.clear(); mode = '';
      showToast('Done. This watch counts once now.');
      await load();
    }

    /* ── Which show is it? (no TMDB link) ── */
    async function setShow(id, sz, sn, join = null) {
      const { data, error } = await sb.rpc('diary_set_show', { p_watch: (rows[0] || whole[0]).id, p_tmdb: id, p_sizes: sz, p_season: sn || null, p_join: join });
      if (error) throw error;
      dirty = true;
      if (data?.entry) { st.entries.set(data.entry.id, data.entry); r.entry_id = data.entry.id; r.cat = data.entry.cat; r.title = data.entry.title; }
      if (id || join) { r.tmdb_id = id || data?.entry?.tmdb_id || null; r.tmdb_type = 'tv'; }
      ofShow = showWatches(r);
    }
    async function which() {
      step = 'which';
      await mssLoadScript('js/show-match.js');
      h.setTitle('Which show is this?', r.title);
      h.setBody(`<p class="dy-sd-intro">Pick it and its seasons and episodes show here.</p>
        <div class="lyr-search"><span class="lyr-search-ic" aria-hidden="true">${icon('search', 16)}</span><label class="sr-only" for="dyWhichQ">Search for a show</label><input class="lyr-field" id="dyWhichQ" type="search" autocomplete="off" enterkeyhint="search" value="${esc(MSSShowMatch.base(r.title))}"></div>
        <div id="dyWhichRes" aria-live="polite"></div>`);
      h.setFooter({ secondary: [sizes.some(n => n > 0) || rows.length ? { label: 'Back', onClick: load } : cancel, { label: 'It’s not here', onClick: count }] });
      const q = h.body.querySelector('#dyWhichQ'); let timer;
      q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => look(q.value), 350); };
      look(found.length ? null : r.title);
    }
    async function look(q) {
      const me = ++seq, el = h.body.querySelector('#dyWhichRes'); if (!el) return;
      const show = () => { el.innerHTML = found.length ? MSSShowMatch.rows(found) : '<p class="lyr-rows-msg">Nothing found. Try another title.</p>'; };
      if (q == null) return show();
      if (q.trim().length < 2) return;
      el.innerHTML = spin;
      try { const l = await MSSShowMatch.find(q, { year: entry()?.year }); if (me !== seq || !el.isConnected) return; found = l; show(); }
      catch (err) { console.error(err); if (me === seq && el.isConnected) { el.innerHTML = '<p class="lyr-rows-msg">TMDB isn’t answering. Your Diary is unchanged.</p>'; h.banner('Couldn’t search — check your connection and try again.', () => look(q)); } }
    }
    async function picked(x) {
      const have = [...st.entries.values()].find(e => Number(e.tmdb_id) === x.id && e.tmdb_type === 'tv' && e.id !== r.entry_id);
      pickedShow = x;
      if (have) return dupe(x, have);
      if (!x.sizes) { try { x = pickedShow = await MSSShowMatch.show(x.id); } catch { return h.banner('TMDB isn’t answering. Try again.', () => picked(x)); } }
      if (!x.sizes.length) return h.banner('No episodes of this show are out yet.');
      const guess = MSSShowMatch.seasonIn(r.title);
      if (r.entry_id && x.sizes.length > 1 && (r.cat === 'anime' || guess)) {
        step = 'season';
        h.setTitle('The whole show, or one season?', r.title);
        h.setBody(MSSShowMatch.seasonHTML(x, guess));
        h.setFooter({ secondary: [{ label: 'Back', onClick: which }] });
        return focusFirst(guess ? '.dy-sr.is-set' : '.dy-sr');
      }
      await link(x, null);
    }
    async function link(x, sn) {
      h.body.inert = true;
      try { await setShow(x.id, x.sizes, sn); sizes = x.sizes; season = sn || null; adds.clear(); mode = ''; await load(); }
      catch (err) { console.error(err); h.banner(say(err)); }
      finally { h.body.inert = false; }
    }
    function dupe(x, e) {
      step = 'dupe';
      h.setTitle('You already have this show', r.title);
      h.setBody(`<ul class="lyr-rows">${mssRowHTML({ img: e.poster_url, title: e.title, sub: 'Already in your library', attrs: 'data-act="other"' })}</ul>
        <p class="dy-sd-intro dy-ep-gap">${r.entry_id ? 'So MSF doesn’t link it a second time. Open the one you have, or keep this title separate and say how many episodes it has.' : 'These watches can go with the show in your library, or stay on their own.'}</p>
        <div class="dy-days">${r.entry_id ? '<button type="button" class="dy-chip" data-act="other">Open the one I have</button>' : '<button type="button" class="dy-chip" data-act="join">Put them together</button>'}<button type="button" class="dy-chip" data-act="count">Keep it separate</button></div>`);
      h.setFooter({ secondary: [{ label: 'Back', onClick: which }] });
      h._other = e; h._otherShow = x;
      focusFirst();
    }
    async function other() {
      const e = h._other;
      const { data } = await sb.from('diary_watches').select('id,entry_id,tmdb_id,tmdb_type,cat,title,season,episode,rewatch_no,watched_date').eq('entry_id', e.id).order('watched_date', { ascending: false, nullsFirst: false }).limit(1);
      h.closeNow();
      if (data?.[0]) open(data[0], D); else goToDetail(e.id, 'diary.html');
    }
    // not on TMDB: how many episodes, as Season 1
    function count() {
      step = 'count';
      const e = entry(), n = Number(e?.total_eps) || Math.max(0, ...rows.filter(x => x.season === 1).map(x => x.episode)) || '';
      h.setTitle('How many episodes does it have?', r.title);
      h.setBody(`<label class="lyr-sec-h" for="dyEpCount">Episodes</label><input class="lyr-field" id="dyEpCount" type="number" inputmode="numeric" min="1" max="5000" step="1" value="${n}">
        <p class="dy-sd-intro dy-ep-gap">They’re listed as Season 1. You can link the show to TMDB later.</p>`);
      h.setFooter({ secondary: [tmdb() ? cancel : { label: 'Back', onClick: which }], primary: { label: 'Show the episodes', onClick: async () => {
        const inp = h.body.querySelector('#dyEpCount'), v = Number(inp.value);
        if (!Number.isInteger(v) || v < 1 || v > 5000) return h.fieldError(inp, 'Type a number from 1 to 5000.');
        try { await setShow(tmdb(), [v], null); } catch (err) { console.error(err); return h.banner(say(err)); }
        sizes = [v]; season = 1; mode = ''; await load();
      } } });
      focusFirst('#dyEpCount');
    }

    /* ── Taps ── */
    h.body.addEventListener('change', ev => {
      if (ev.target.id === 'dyEpSeason') { season = Number(ev.target.value); draw(); }
      if (ev.target.id === 'dyEpNo') { no = Number(ev.target.value); list(); h.body.querySelector('#dyEpNo')?.focus(); }
    });
    h.body.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b || b.disabled) return;
      const x = b.dataset;
      if (step === 'list') {
        const on = mode === 'add' ? adds : gone, flip = k => { if (!on.delete(k)) mode === 'add' ? adds.set(k, 1) : gone.add(k); };
        const put = k => mode === 'add' ? adds.set(k, 1) : gone.add(k);
        if (x.g === 'mode') { if (x.v !== mode) { mode = x.v; list(); h.body.querySelector(`[data-g="mode"][data-v="${mode}"]`)?.focus(); } return; }
        if (x.k) { flip(x.k); return paint(); }
        if (x.pick) {      // tapped again: none
          const was = b.getAttribute('aria-pressed') === 'true', want = mode === 'add' ? addQuick(x.pick) : removeQuick(x.pick).map(y => y.id);
          if (mode === 'remove') inSeason(season).forEach(y => gone.delete(y.id)); else want.forEach(k => adds.delete(k));
          if (!was) want.forEach(put);
          return paint();
        }
        if (x.act === 'range') {
          const a = Number(h.body.querySelector('#dyEpFrom').value), z = Number(h.body.querySelector('#dyEpTo').value);
          missing(no, season).filter(e => e >= Math.min(a, z) && e <= Math.max(a, z)).forEach(e => put(key(no, season, e)));
          return paint();
        }
        if (x.act === 'fix') return fix(b);
        if (x.act === 'which') return which();
      }
      if (x.show) { const s = found.find(y => y.id === Number(x.show)); if (s) picked(s); return; }
      if (x.sz) return link(pickedShow, Number(x.sz) || null);
      if (x.act === 'other') return other();
      if (x.act === 'count') return count();
      if (x.act === 'join') { h.body.inert = true; setShow(null, null, null, h._other.id).then(() => { mode = ''; season = null; return load(); }).catch(err => { console.error(err); h.banner(say(err)); }).finally(() => { h.body.inert = false; }); }
    });

    async function remove() {
      const on = rows.filter(x => gone.has(x.id)); if (!on.length) return;
      const ws = new Set(on.map(x => x.rewatch_no)), lead = new Set(rows.map(x => x.rewatch_no)).size > 1 && ws.size === 1 ? mssWatchLabel(on[0].rewatch_no) : '';
      const one = on.length === 1, what = [lead, ...(one ? [`S${on[0].season} E${on[0].episode}`] : [seasonsText(on.map(x => x.season)), plural(on.length, 'episode')])].filter(Boolean).join(' · ');
      if (!await showConfirm({ title: 'Remove from your Diary?', message: `“${r.title}” — ${what}. ${one ? 'It stops' : 'They stop'} counting in your Rewind and Diary stats. The show stays in your library: its status, progress, ratings and reviews don’t change. This can’t be undone.`, confirmText: 'Remove', iconName: 'trash' })) return;
      // one request, so it's all of them or none: by season and episode numbers (short, even for hundreds); an episode
      // logged twice in the same watch with only one of the two ticked goes by its id
      const same = x => key(x.rewatch_no, x.season, x.episode), keep = new Set(rows.filter(x => !gone.has(x.id)).map(same));
      const by = new Map(), ids = [];
      on.forEach(x => { if (keep.has(same(x))) return ids.push(x.id); const k = `${x.rewatch_no}|${x.season}`; if (!by.has(k)) by.set(k, new Set()); by.get(k).add(x.episode); });
      const runs = [...by].map(([k, e]) => { const [w, s] = k.split('|'); return `and(rewatch_no.eq.${w},season.eq.${s},episode.in.(${[...e].join(',')}))`; });
      if (ids.length) runs.push(`id.in.(${ids.join(',')})`);
      const { error } = await ofShow(sb.from('diary_watches').delete().eq('user_id', st.user.id)).or(runs.join(','));
      if (error) { console.error(error); showToast('Couldn’t remove them — try again.', 'err'); return; }
      dirty = false; h.closeNow();
      showToast('Removed from your Diary');
      await changed(null);
    }
    await load();
  }
  return { open };
})();
