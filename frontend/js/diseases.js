/* ═══════════════════════════════════════════════════════════
   DISEASES.JS — Live crop disease catalogue from /api/v1/diseases/
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const grid = document.getElementById('hex-grid');
  const searchInput = document.getElementById('disease-search');
  const cropTabs = document.querySelectorAll('.type-tab');
  const emptyEl = document.getElementById('disease-empty');
  const statusEl = document.getElementById('disease-status');
  const retryBtn = document.getElementById('disease-retry');

  if (!grid) return;

  const CROP_ICONS = {
    maize: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse cx="12" cy="13" rx="5" ry="9" stroke="#3BC46A" stroke-width="1.4"/><path d="M8 7h8M7.4 10h9.2M7.2 13h9.6M7.4 16h9.2M8 19h8" stroke="#3BC46A" stroke-width="1" stroke-linecap="round" opacity="0.7"/><path d="M9.5 4.5C7.5 2.5 5 3.5 4 5.5M14.5 4.5c2-2 4.5-1 5.5 1" stroke="#3BC46A" stroke-width="1.4" stroke-linecap="round"/></svg>',
    cassava: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12 21V10" stroke="#C87820" stroke-width="1.4" stroke-linecap="round"/><path d="M12 10V2M12 10C9.5 8 7 8 4 9M12 10C9 6 7.5 4 6 2.5M12 10C14.5 8 17 8 20 9M12 10C15 6 16.5 4 18 2.5" stroke="#C87820" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    tomato: '<svg width="38" height="38" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="12" cy="14" r="7" stroke="#E86464" stroke-width="1.4"/><path d="M12 7V4M9 5.5c0-1.5 1-2.5 3-2.5s3 1 3 2.5M8 6 6.5 4.5M16 6 17.5 4.5" stroke="#E86464" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cashew: '<svg width="38" height="38" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M14 5c-4.5 0-8 3.5-8 8 0 3.3 2.7 6 6 6 2.5 0 4.5-1.5 5-3.5.3-1.4-.5-2.7-1.8-3.1-1.1-.3-1.7-1.4-1.4-2.5.4-1.3 1.4-2.2 2.2-3.1C16.7 6 15.6 5 14 5Z" stroke="#E8A030" stroke-width="1.4" stroke-linejoin="round"/><path d="M14 5c0-1.5 1-2.5 2.5-3" stroke="#3BC46A" stroke-width="1.4" stroke-linecap="round"/></svg>',
    default: '<svg width="38" height="38" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12 2C7 4 4 8 4 13c0 4 3.5 7 8 7s8-3 8-7c0-5-3-9-8-11Z" stroke="#3BC46A" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 20V9M12 9c-2 1.5-3.5 1.5-5 1M12 9c2 1.5 3.5 1.5 5 1" stroke="#3BC46A" stroke-width="1.3" stroke-linecap="round"/></svg>'
  };

  let records = [];
  let activeCrop = 'all';
  let query = '';

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function cropKeyFor(name) {
    const first = (name || '').trim().split(/[\s_]+/)[0].toLowerCase();
    return ['cashew', 'cassava', 'maize', 'tomato'].includes(first) ? first : 'default';
  }

  function displayName(name) {
    return (name || 'Unknown condition').replace(/_/g, ' ');
  }

  function buildSeverityDots(level) {
    const wrap = el('div', 'sev-dots');
    const numeric = Math.max(1, Math.min(5, Number(level) || 1));
    const filled = Math.max(1, Math.min(4, Math.round((numeric / 5) * 4)));
    for (let i = 0; i < 4; i++) {
      const dot = el('div', 'sev-dot');
      if (i < filled) dot.classList.add(numeric >= 4 && i >= 2 ? 'crit' : 'on');
      wrap.append(dot);
    }
    return wrap;
  }

  function buildCard(disease, index) {
    const cropKey = cropKeyFor(disease.name);
    const cropLabel = cropKey === 'default'
      ? (disease.category || 'Crop')
      : cropKey.charAt(0).toUpperCase() + cropKey.slice(1);
    const treatments = Array.isArray(disease.treatments) ? disease.treatments : [];
    const subtitle = treatments.length
      ? `${cropLabel} · ${treatments.length} ${treatments.length === 1 ? 'guidance' : 'options'}`
      : `${cropLabel} · ${disease.category || 'CROP'}`;

    const card = el('article', 'hex-cell');
    card.dataset.crop = cropKey;

    const shape = el('div', 'hex-shape');
    shape.append(el('div', `hex-top-bar hex-top-bar--${cropKey}`));

    const banner = el('div', 'hex-banner');
    banner.append(el('span', 'hex-id', `DX-${String(index + 1).padStart(3, '0')}`));
    const iconHolder = document.createElement('span');
    iconHolder.innerHTML = CROP_ICONS[cropKey] || CROP_ICONS.default;
    banner.append(iconHolder.firstChild);

    const body = el('div', 'hex-body');
    body.append(el('div', 'hex-name', displayName(disease.name)));
    body.append(el('div', 'hex-crop', subtitle));
    body.append(el('p', 'hex-desc', disease.description || disease.symptoms || 'No description available.'));

    const footer = el('div', 'hex-footer');
    const sev = el('div', 'hex-severity', 'Severity ');
    sev.append(buildSeverityDots(disease.severity_level));

    const scanLink = el('a', 'btn btn--outline-leaf btn--xs', 'Scan');
    scanLink.href = 'diagnose.html';
    footer.append(sev, scanLink);

    body.append(footer);
    shape.append(banner, body);
    card.append(shape);

    card.addEventListener('mouseenter', () => {
      if (window.setCursorState) window.setCursorState('hover');
    });
    card.addEventListener('mouseleave', () => {
      if (window.setCursorState) window.setCursorState('');
    });

    const searchable = [
      displayName(disease.name),
      disease.name,
      disease.description,
      disease.symptoms,
      disease.prevention_tips,
      ...treatments.map(t => `${t.medicine_name || ''} ${t.active_ingredient || ''}`)
    ].join(' ').toLowerCase();

    return { card, cropKey, searchable };
  }

  let rendered = [];

  function applyFilters() {
    let visible = 0;
    const needle = query.toLowerCase();

    rendered.forEach(item => {
      const cropOk = activeCrop === 'all' || item.cropKey === activeCrop;
      const textOk = !needle || item.searchable.includes(needle);
      const match = cropOk && textOk;
      item.card.hidden = !match;
      if (match) visible++;
    });

    if (emptyEl) emptyEl.classList.toggle('is-on', records.length > 0 && visible === 0);
    if (statusEl && records.length > 0) {
      statusEl.textContent = visible === records.length
        ? `${records.length} conditions loaded`
        : `Showing ${visible} of ${records.length} conditions`;
    }
  }

  async function load() {
    if (retryBtn) retryBtn.hidden = true;
    if (statusEl) statusEl.textContent = 'Loading disease library…';
    if (emptyEl) emptyEl.classList.remove('is-on');
    grid.replaceChildren();
    rendered = [];

    try {
      records = await AgriAPI.list('diseases/');
      rendered = records.map((disease, index) => {
        const entry = buildCard(disease, index);
        grid.append(entry.card);
        return entry;
      });
      if (!records.length && statusEl) {
        statusEl.textContent = 'No conditions found in the catalogue yet.';
      }
      applyFilters();
    } catch (err) {
      if (statusEl) statusEl.textContent = err.message;
      if (retryBtn) retryBtn.hidden = false;
    }
  }

  cropTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      cropTabs.forEach(t => t.classList.remove('is-on'));
      tab.classList.add('is-on');
      activeCrop = tab.dataset.crop || 'all';
      applyFilters();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      query = this.value.trim();
      applyFilters();
    });
  }

  if (retryBtn) retryBtn.addEventListener('click', load);
  load();
})();
