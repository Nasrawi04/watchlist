/* ══════════════════════════════════════════
   rewind/ceremony.js — chapter two of the Rewind: the member's own awards, on the same stage as chapter one
   MSSRewindCeremony.make(c) → what player.js asks for while chapter two is on: sections, words, buttons, who's on stage.
   The cards themselves are moved by engine.js; every name and button here is real, so it works by touch, mouse, keyboard
   and screen reader, and without a moving picture.
══════════════════════════════════════════ */
const MSSRewindCeremony = (() => {
  const A = MSSRewindAwards, MOST = 12, OWN = 8;
  const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];

  function make({ root, marks, el, icon, d, input, year, whose, store, rows, eng, lay, sized, say, won: cheer, go, rebuild, changed, early }) {
    const list = A.ceremony(d, input, rows), on = () => list.filter(a => a.shown), info = x => input.info?.[x.key?.slice(2).split(':')[0]]?.p || '';
    const pic = x => ({ kind: 'nom', l: x.l, p: x.p, face: x.face, spare: x.face ? '' : info(x) }), src = (x, w) => sized(x.p, x.face ? 'h632' : w);
    const keep = (...a) => store.save(a.map(A.row)), winners = () => on().filter(A.won);
    let now = null, phase = '', since = 0, told = false, clock = 0;

    /* ── the sections ── */
    function sections() {
      const a = on(), n = a.length, o = [{ id: 'intro', key: 'intro', label: ['Now, let’s talk', 'about the stories', 'that made your year'] }];
      a.forEach((x, i) => o.push({ id: 'award', key: x.id, a: x, i, n })); o.push({ id: 'board', key: 'board' }, { id: 'end', key: 'end', kick: `${whose} ${year}`, label: ['See you next year'], get sub() { const w = winners().length; return [w ? `${w === 1 ? 'One winner' : `${NUM[w] || w} winners`}, all picked by you` : 'Your awards are here whenever you want them']; } }); return o;
    }
    const opening = () => { const n = on().length; return { id: 'intro', kick: 'Welcome to your', big: String(year), label: ['Screenfolio Awards'], sub: [`${n === 1 ? 'One award' : `${NUM[n] || n} awards`}. You choose the winners.`], at: .1 }; };
    const asking = s => { const n = A.noms(s.a).length; return { id: 'award', kick: `Award ${s.i + 1} of ${s.n}`, label: [s.a.l], own: s.a.own, sub: [n ? (n === 1 ? 'Pick your winner, or add more nominees' : 'Pick your winner') : 'Nobody is nominated yet. Add your own.'], at: .5 }; };
    const telling = (s, at) => { const w = A.won(s.a); return { id: 'award', kick: s.a.l, label: [w.l], own: 1, sub: [w.s.replace(/^Your score /, 'You gave it ')], at }; };
    const board = () => { const w = winners(), more = w.length - MOST; return { id: 'board', kick: `${whose} ${year} awards`, label: ['Your winners'], sub: w.length ? (more > 0 ? [`And ${more} more`] : store.state === 'tab' ? ['Only kept until you close this tab'] : []) : ['You haven’t picked any winners yet'], at: 1 }; };

    /* ── what the engine needs to put on stage, and what's said when a section opens ── */
    const show = (s, held) => s.id === 'intro' ? { pics: [{ kind: 'gold', year }] } : s.id === 'award' ? { pics: A.noms(s.a).map(pic), win: s.a.again ? -1 : A.noms(s.a).findIndex(x => x.key === s.a.winner), keep: held } : s.id === 'board' ? { pics: winners().slice(0, MOST).map(a => pic(A.won(a))) } : null;
    const head = s => s.id === 'intro' ? { at: 5.7, all: String(year), text: () => String(year) } : null;
    function enter(s) {
      if (now?.a && now.a !== s.a) now.a.again = false; now = s; told = false; clock = 0; phase = s.id === 'award' && A.won(s.a) && !s.a.again ? 'won' : 'ask'; since = 0;
      if (s.id === 'intro') { told = !eng(); say(told ? opening() : { ...s, at: 1.4 }); } else if (s.id === 'award') say(phase === 'won' ? telling(s, .9) : asking(s)); else if (s.id === 'board') say(board());
      const then = on()[(s.i ?? -1) + 1]; if (eng() && then) early(A.noms(then).map(pic));       // the next award's pictures, before they're needed
    }
    function frame(t) {
      clock = t; if (t > 2) marks.querySelector('.rw-noms:not(.in):not(.now)')?.classList.add('in'); if (now?.id === 'intro' && !told && t > 5.2) { told = true; say(opening()); }
      if (phase === 'picked' && !told && t - since > 2.3) { told = true; say(telling(now, .1)); }
    }

    /* ── the buttons: [the outlined one, Next] ── */
    function buttons(s) {
      if (s.id === 'intro') return ['Choose awards', 'Begin']; if (s.id === 'board') return ['Edit awards', 'Finish']; if (s.id === 'end') return [null, 'Done'];
      return phase === 'ask' ? ['Edit nominees', A.won(s.a) ? 'Next' : 'Skip'] : ['Change winner', 'Next'];
    }
    function more(s) { if (s.id !== 'award') return choose(); if (phase === 'ask') return edit(s.a); s.a.again = true; go(null, true); }

    /* ── the nominees' names, on buttons the size of their cards; the winners' board, each one a way back to its award ── */
    function spots(s) {
      const L = lay(), box = el('div', 'rw-noms' + (eng() ? '' : ' still')); marks.replaceChildren(box); marks.classList.add('live'); if (eng() && clock > 2.4) box.classList.add('now');
      const at = (b, [x, y, h], [k, l, t], w = h / 1.5) => { b.style.cssText = `left:${l + (x - w / 2) * k}px;top:${t + (y - h / 2) * k}px;width:${w * k}px;height:${h * k}px`; };
      if (s.id === 'award') {
        const n = A.noms(s.a); if (!n.length) return; if (phase !== 'ask') { if (!eng()) { const w = A.won(s.a); box.classList.add('one'); if (w.p) box.append(el('img', '', null, { src: src(w, 'w500'), alt: '' })); } return; }
        const sl = eng() ? eng().moves.slots(n.length) : null; n.forEach((x, k) => {
          const b = el('button', 'rw-nom', null, { type: 'button', translate: 'no' }); b.style.setProperty('--i', k); if (sl) { at(b, sl[k], L.scene('award')); b.style.setProperty('--i', k); } else if (x.p) b.append(el('img', '', null, { src: src(x, 'w342'), alt: '' }));
          const name = el('span'); name.append(el('b', '', x.l), el('small', '', x.s, { translate: 'yes' })); b.append(name); b.onclick = () => pick(s, k); box.append(b); });
        
      } else if (s.id === 'board') {
        const w = winners().slice(0, MOST), sl = eng() ? eng().moves.board(w.length) : null; box.classList.add('board'); w.forEach((a, k) => {
          const x = A.won(a), b = el('button', 'rw-prize', null, { type: 'button' }), name = el('span'), c = L.scene('board'); name.append(el('small', '', a.l), el('b', '', x.l, { translate: 'no' })); b.style.setProperty('--i', k);
          if (sl) { const [px, py, h, side] = sl[k]; at(b, sl[k], c); b.style.setProperty('--i', k); b.classList.toggle('side', !!side); name.style.width = (side ? (w.length <= 3 ? 640 : 270) : 300) * c[0] + 'px'; } else if (x.p) b.prepend(el('img', '', null, { src: src(x, 'w342'), alt: '' }));
          b.append(name); b.onclick = () => go(sections().findIndex(z => z.key === a.id)); box.append(b); });
      }
    }
    function pick(s, k) {
      if (now !== s || phase !== 'ask' || eng() && clock < 1.6) return; const n = A.noms(s.a); s.a.nominees = n; s.a.winner = n[k].key; s.a.again = false; keep(s.a); phase = 'picked'; since = clock; told = false; const box = marks.querySelector('.rw-noms');
      if (eng()) { eng().pick(k); cheer?.(); box?.classList.add('off'); box?.querySelectorAll('button').forEach(b => { b.disabled = true; }); say(null); } else { phase = 'won'; spots(s); say(telling(s, .1)); }
      rebuild(false);
      setTimeout(() => { if (document.activeElement === document.body) root.querySelector('.rw-ctl .rw-next')?.focus({ preventScroll: true }); }, 350);      // the button you pressed is gone: on to Next
    }

    /* ══ the sheets: choosing the awards, and who's nominated ══ */
    let box = null; const api = { get on() { return !!box; } }; let shut = null;
    function sheet(name, build, done) {
      const back = document.activeElement; box = el('div', 'rw-sheet', null, { role: 'dialog', 'aria-modal': 'true', 'aria-label': name }); const top = el('div', 'rw-sheet-top'), b = el('button', 'rw-next', 'Done', { type: 'button' }), body = el('div', 'rw-body'), mine = box; b.style.padding = '0 22px';
      shut = () => { if (box !== mine) return; box = null; shut = null; mine.classList.remove('on'); mine.inert = true; setTimeout(() => mine.remove(), 700); changed(false); if (back?.isConnected) back.focus({ preventScroll: true }); done?.(); };
      b.onclick = shut; top.append(el('h2', '', name), b); mine.append(top, body); root.append(mine); build(body); mine.getBoundingClientRect(); mine.classList.add('on'); changed(true); b.focus({ preventScroll: true }); setTimeout(() => { if (box === mine && !mine.contains(document.activeElement)) b.focus({ preventScroll: true }); }, 60);
      mine.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = [...mine.querySelectorAll('button:not(:disabled),input')], a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } });
    }
    const line = (x, act, word, off) => { const li = el('li', 'rw-pick'), im = el('span', 'rw-ph'); if (x.p) { const i = el('img', '', null, { src: src(x, 'w154').replace('/h632', '/w185'), alt: '', loading: 'lazy' }); i.onerror = () => i.remove(); im.append(i); } const t = el('span', 'rw-tx'); t.append(el('b', '', x.l, { translate: 'no' }), el('small', '', x.s)); const b = el('button', act === 'x' ? 'rw-mini' : 'rw-mini add', act === 'x' ? 'Remove' : 'Add', { type: 'button', 'aria-label': `${act === 'x' ? 'Remove' : 'Add'} ${x.l}` }); b.disabled = !!off; b.onclick = word; li.append(im, t, b); return li; };

    function edit(a) {
      let all = null, touched = false; const list0 = JSON.stringify(A.noms(a));
      sheet(a.l, body => {
        const mine = el('ul', 'rw-list'), count = el('h3', ''), find = el('input', 'rw-find', null, { type: 'search', 'aria-label': 'Search your year', placeholder: { titles: `Search your ${year} titles`, actors: 'Search actors and actresses', directors: 'Search directors', characters: 'Search characters and titles' }[a.from], maxlength: '80' }), h = el('h3', '', 'Add a nominee'), res = el('ul', 'rw-list'), note = el('p', 'rw-hint', '');
        const set = n => { touched = true; a.nominees = n; if (a.winner && !n.some(x => x.key === a.winner)) a.winner = null; keep(a);
          const li = document.activeElement?.closest?.('.rw-pick'), ul = li?.parentNode, i = li ? [...ul.children].indexOf(li) : -1; draw();      // the list is drawn again: the focus stays where it was in it
          if (ul) (ul.children[Math.min(i, ul.children.length - 1)]?.querySelector('button:not(:disabled)') || box?.querySelector('.rw-next'))?.focus({ preventScroll: true }); };
        const draw = () => {
          const n = A.noms(a), full = n.length >= 5, q = find.value.trim().toLowerCase(); count.textContent = n.length ? `Nominees, ${n.length} of 5` : 'No nominees yet'; mine.replaceChildren(...n.map(x => line(x, 'x', () => set(A.noms(a).filter(y => y.key !== x.key)))));
          all ??= A.people(d, a.from); const has = new Set(n.map(x => x.key)), from = q ? all.filter(x => (x.l + ' ' + x.s).toLowerCase().includes(q)).sort((x, y) => y.l.toLowerCase().startsWith(q) - x.l.toLowerCase().startsWith(q)) : a.pool.length > 5 ? a.pool : all, free = from.filter(x => !has.has(x.key)).slice(0, 24);
          const own = find.value.trim(); res.replaceChildren(...free.map(x => line(x, '+', () => set([...A.noms(a), x]), full)));
          if (own.length > 1 && !free.some(x => x.l.toLowerCase() === q) && !n.some(x => x.l.toLowerCase() === q)) res.append(line({ l: own, s: 'Your own nominee' }, '+', () => { find.value = ''; set([...A.noms(a), { key: 'x:' + own.toLowerCase(), l: own, s: 'Your own nominee', p: '' }]); }, full));
          note.textContent = full ? 'Five is the most. Remove one to add another.' : '';
        };
        find.oninput = draw; body.append(count, mine, h, find, note, res); draw();
      }, () => { if (touched && JSON.stringify(A.noms(a)) !== list0) go(null); });
    }

    function choose() {
      const was = JSON.stringify(list.map(a => [a.id, a.shown, a.l]));
      sheet('Your awards', body => {
        const draw = () => {
          body.replaceChildren(el('p', 'rw-hint', 'Pick which awards are in your ceremony. You can change them any time.')); const G = new Map(); list.forEach(a => { if (!G.has(a.g)) G.set(a.g, []); G.get(a.g).push(a); });
          for (const [g, as] of G) { const ul = el('ul', 'rw-list'); as.forEach(a => {
            const li = el('li', 'rw-pick'), w = A.won(a), lab = el('label', 'rw-tx'), c = el('input', 'rw-switch', null, { type: 'checkbox', role: 'switch' }); c.checked = a.shown; c.onchange = () => { if (!c.checked && on().length < 2) { c.checked = true; return; } a.shown = c.checked; keep(a); };
            if (a.own) { const i = el('input', 'rw-name', null, { type: 'text', maxlength: '60', 'aria-label': 'Name of the award', translate: 'no' }); i.value = a.l; i.onchange = () => { a.l = i.value.trim() || a.l; i.value = a.l; keep(a); }; c.setAttribute('aria-label', a.l); const x = el('button', 'rw-mini', 'Remove', { type: 'button', 'aria-label': `Remove ${a.l}` }); x.onclick = () => { list.splice(list.indexOf(a), 1); store.remove(a.id); draw(); box?.querySelector('.rw-next')?.focus({ preventScroll: true }); }; li.append(i, x, c); }
            else { lab.append(el('b', '', a.l), el('small', '', w ? `Winner: ${w.l}` : A.noms(a).length ? A.noms(a).slice(0, 3).map(x => x.l).join(', ') : 'You add the nominees')); lab.append(c); li.append(lab); } ul.append(li); }); body.append(el('h3', '', g), ul); }
          const own = list.filter(a => a.own); if (!own.length) body.append(el('h3', '', 'Your own'));
          if (own.length < OWN) { const f = el('form', 'rw-new'), i = el('input', 'rw-find', null, { type: 'text', maxlength: '60', placeholder: 'Name an award of your own', 'aria-label': 'Name an award of your own' }), b = el('button', 'rw-mini add', 'Add', { type: 'submit' }); f.append(i, b); f.onsubmit = e => { e.preventDefault(); const l = i.value.trim(); if (!l) return i.focus(); const a = { id: 'own-' + Date.now().toString(36), l, g: 'Your own', from: 'titles', own: 1, pool: [], nominees: [], winner: null, shown: true, pos: list.length }; list.push(a); keep(a); draw(); body.querySelector('.rw-new input')?.focus(); }; body.append(f); }
        }; draw();
      }, () => { if (JSON.stringify(list.map(a => [a.id, a.shown, a.l])) !== was) rebuild(true); });
    }
    return Object.assign(api, { sections, show, head, enter, frame, buttons, more, spots, close: () => shut?.(), any: () => on().length > 0, get phase() { return phase; }, list, pick: k => pick(now, k) });
  }
  return { make };
})();
