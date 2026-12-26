/* ══════════════════════════════════════════
   my-data.js — Settings › Data › Download my data (sql/189, my_data(part))
   Everything MSF keeps about you in one .json file, made on your device. The parts are asked for one after another;
   if one can't be fetched, nothing is saved and you're told, so a file is always complete.
══════════════════════════════════════════ */
const MSSMyData = (() => {
  const PARTS = ['account', 'library', 'episodes', 'diary', 'lists', 'social', 'together', 'messages', 'settings', 'people'];
  const ABOUT = {
    what: 'Everything MyScreenFolio keeps about you, apart from what is listed under not_included.',
    people: 'Other people appear as ids. The people part says who each one is.',
    pictures: 'Pictures you uploaded are included as links.',
    not_included: ['Your password, and the keys, passcode and share-link codes that protect your account.',
      'What your messages say: they are end-to-end encrypted, so MyScreenFolio can’t read them. Only who you wrote to and when is here.',
      'Reports and safety checks about you, to protect the people who report. You can ask us about these.',
      'Choices kept only on your device, like recent searches.'],
    questions: MSF_LEGAL.email,
  };
  let busy = false;

  async function download(btn, status) {
    if (busy) return;
    const ok = await showConfirm({ title: 'Download my data?', iconName: 'download', danger: false, confirmText: 'Download', cancelText: 'Cancel',
      message: 'You’ll get one file with everything MSF keeps about you, including your email, date of birth and private reviews. Keep it somewhere safe, and don’t download it on a shared device.' });
    if (ok !== true || busy) return;
    busy = true;
    const label = btn.textContent, say = status.textContent;
    btn.disabled = true; btn.textContent = 'Preparing…';
    try {
      const data = {};
      for (const [i, p] of PARTS.entries()) {
        status.textContent = `Getting your data: part ${i + 1} of ${PARTS.length}`;
        const { data: d, error } = await sb.rpc('my_data', { p_part: p });
        if (error || !d) throw error || new Error('No answer for ' + p);
        data[p] = d;
      }
      if (typeof MSSFormats === 'undefined') await mssLoadScript('js/export-formats.js');
      MSSFormats.save(`myscreenfolio-my-data-${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify({ app: 'MyScreenFolio', kind: 'my-data', version: 1, made_at: new Date().toISOString(), about: ABOUT, ...data }, null, 2), 'application/json');
      showToast('Your data is ready. Look in your downloads.');
    } catch (err) {
      console.error('My data:', err);
      showToast(err?.code === 'PGRST202' ? 'This needs the 189 database update — run sql/189_my_data.sql first.' : 'Couldn’t get all of your data, so nothing was saved. Try again.', 'err');
    }
    busy = false;
    btn.disabled = false; btn.textContent = label; status.textContent = say;
  }
  return { download };
})();
