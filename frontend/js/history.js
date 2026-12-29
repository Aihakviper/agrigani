(function () {
  'use strict';
  if (!AgriAPI.requireAuth()) return;
  const grid = document.getElementById('archive-grid');
  const status = document.getElementById('history-status');
  const retry = document.getElementById('history-retry');
  const search = document.getElementById('history-search');
  const empty = document.getElementById('history-empty');
  let records = [], filter = 'all';
  function element(tag, className, text) {
    const node = document.createElement(tag); node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function isPoultryRecord(row) {
    return row.diagnosis_type === 'POULTRY' || (row.disease_name || '').toLowerCase().startsWith('poultry ');
  }
  function render() {
    grid.replaceChildren();
    const visible = records.filter(row => {
      const textOk = (row.disease_name || '').toLowerCase().includes(search.value.trim().toLowerCase());
      const poultry = isPoultryRecord(row);
      const filterOk = filter === 'all'
        || (filter === 'high' && Number(row.confidence_score) >= 90)
        || (filter === 'crop' && !poultry)
        || (filter === 'livestock' && poultry);
      return textOk && filterOk;
    });
    for (const row of visible) {
      const card = element('div', 'archive-card'); card.setAttribute('role', 'listitem');
      const poultry = isPoultryRecord(row);
      let thumb;
      if (row.image_url) {
        thumb = element('img', ''); thumb.alt = 'Uploaded crop'; thumb.loading = 'lazy'; thumb.src = AgriAPI.media(row.image_url);
      } else {
        thumb = element('div', 'archive-card__badge', poultry ? 'POULTRY' : 'SCAN');
      }
      const info = element('div', '');
      const displayTitle = window.AgriI18n ? window.AgriI18n.translateDisease(row.disease_name) : (row.disease_name || 'Unknown condition');
      info.append(element('div', 'archive-card__disease', displayTitle));
      info.append(element('div', 'archive-card__meta', `${row.farmer_name} · ${row.location} · ${new Date(row.created_at).toLocaleDateString()} · ${Number(row.confidence_score).toFixed(1)}%`));
      const actions = element('div', 'archive-card__actions');
      const view = element('a', 'btn btn--outline-leaf btn--sm', 'View result'); view.href = 'diagnose.html?id=' + encodeURIComponent(row.id);
      const remove = element('button', 'btn--danger', 'Delete'); remove.type = 'button';
      remove.addEventListener('click', async () => {
        if (!confirm('Delete this diagnosis record permanently?')) return;
        remove.disabled = true;
        try {
          await AgriAPI.request('diagnoses/' + encodeURIComponent(row.id) + '/', {method: 'DELETE'});
          records = records.filter(item => item.id !== row.id); render(); status.textContent = 'Diagnosis deleted.';
        } catch (err) { status.textContent = err.message; remove.disabled = false; }
      });
      actions.append(view, remove); card.append(thumb, info, actions); grid.append(card);
    }
    empty.classList.toggle('is-on', visible.length === 0);
  }
  async function load() {
    retry.hidden = true; status.textContent = 'Loading saved diagnoses…';
    try { records = await AgriAPI.list('diagnoses/'); render(); status.textContent = `${records.length} saved diagnoses`; }
    catch (err) { status.textContent = err.message; retry.hidden = false; }
  }
  document.querySelectorAll('.chip').forEach(chip => chip.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach(item => item.classList.remove('is-on'));
    chip.classList.add('is-on'); filter = chip.dataset.filter || 'all'; render();
  }));
  window.addEventListener('agrigani:langchange', render);
  search.addEventListener('input', render); retry.addEventListener('click', load); load();
})();
