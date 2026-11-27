/* ═══════════════════════════════════════════════
   HOME.JS — Landing page interactions & live public API data
   ═══════════════════════════════════════════════ */
(function () {
  'use strict';

  function revealTitle() {
    const words = document.querySelectorAll('.hero__title .word');
    words.forEach((w, i) => {
      setTimeout(() => { w.classList.add('is-visible'); }, 120 + i * 140);
    });
  }
  revealTitle();

  function countUp(el, target, dur) {
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion:reduce)').matches || target <= 0) {
      el.textContent = target.toLocaleString();
      return;
    }
    let start = null;
    function step(ts) {
      if (!start) start = ts;
      const p = Math.min((ts - start) / dur, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.floor(ease * target).toLocaleString();
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = target.toLocaleString();
    }
    requestAnimationFrame(step);
  }

  function observeReveal(targets) {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    targets.forEach(el => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(32px)';
    });
    const revObs = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const idx = Array.from(targets).indexOf(e.target);
        setTimeout(() => {
          e.target.style.transition = 'opacity 0.55s var(--ease-smooth), transform 0.55s var(--ease-smooth)';
          e.target.style.opacity = '1';
          e.target.style.transform = 'translateY(0)';
        }, (idx % 4) * 90);
        revObs.unobserve(e.target);
      });
    }, { threshold: 0.1 });
    targets.forEach(el => revObs.observe(el));
  }

  observeReveal(document.querySelectorAll('.process-card'));

  const CROP_ICONS = {
    cashew: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M14 5c-4.5 0-8 3.5-8 8 0 3.3 2.7 6 6 6 2.5 0 4.5-1.5 5-3.5.3-1.4-.5-2.7-1.8-3.1-1.1-.3-1.7-1.4-1.4-2.5.4-1.3 1.4-2.2 2.2-3.1C16.7 6 15.6 5 14 5Z" stroke="#E8A030" stroke-width="1.5" stroke-linejoin="round"/><path d="M14 5c0-1.5 1-2.5 2.5-3" stroke="#3BC46A" stroke-width="1.5" stroke-linecap="round"/></svg>',
    cassava: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12 21V10" stroke="#C87820" stroke-width="1.5" stroke-linecap="round"/><path d="M12 10V2M12 10C9.5 8 7 8 4 9M12 10C9 6 7.5 4 6 2.5M12 10C14.5 8 17 8 20 9M12 10C15 6 16.5 4 18 2.5" stroke="#C87820" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    maize: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse cx="12" cy="13" rx="5" ry="9" stroke="#3BC46A" stroke-width="1.5"/><path d="M8 7h8M7.4 10h9.2M7.2 13h9.6M7.4 16h9.2M8 19h8" stroke="#3BC46A" stroke-width="1" stroke-linecap="round" opacity="0.7"/><path d="M9.5 4.5C7.5 2.5 5 3.5 4 5.5M14.5 4.5c2-2 4.5-1 5.5 1" stroke="#3BC46A" stroke-width="1.5" stroke-linecap="round"/></svg>',
    tomato: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="12" cy="14" r="7" stroke="#E86464" stroke-width="1.5"/><path d="M12 7V4M9 5.5c0-1.5 1-2.5 3-2.5s3 1 3 2.5M8 6 6.5 4.5M16 6 17.5 4.5" stroke="#E86464" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function pickPreviewDiseases(diseases) {
    const crops = ['cashew', 'cassava', 'maize', 'tomato'];
    const chosen = [];
    const seenIds = new Set();

    crops.forEach(crop => {
      const match = diseases.find(d => {
        const name = (d.name || '').toLowerCase();
        return name.startsWith(crop) && !name.includes('healthy');
      }) || diseases.find(d => (d.name || '').toLowerCase().startsWith(crop));
      if (match && !seenIds.has(match.id)) {
        seenIds.add(match.id);
        chosen.push(match);
      }
    });

    for (const d of diseases) {
      if (chosen.length >= 4) break;
      if (!seenIds.has(d.id)) {
        seenIds.add(d.id);
        chosen.push(d);
      }
    }
    return chosen.slice(0, 4);
  }

  function renderDiseasePreview(diseases) {
    const grid = document.getElementById('disease-preview-grid');
    const status = document.getElementById('home-disease-status');
    if (!grid) return;

    const preview = pickPreviewDiseases(diseases);
    if (!preview.length) {
      if (status) status.textContent = 'No conditions have been seeded in the catalogue yet.';
      return;
    }
    if (status) status.textContent = '';

    const tiles = preview.map(disease => {
      const crop = (disease.name || '').split(/[\s_]+/)[0].toLowerCase();
      const cropLabel = crop ? crop.charAt(0).toUpperCase() + crop.slice(1) : 'Crop';
      const tile = el('div', 'dp-tile tilt-card');
      const iconBox = el('div', 'dp-tile__emoji');
      iconBox.innerHTML = CROP_ICONS[crop] || CROP_ICONS.maize;

      tile.append(
        iconBox,
        el('div', 'dp-tile__name', (disease.name || '').replace(/_/g, ' ')),
        el('div', 'dp-tile__crop', `${cropLabel} · Severity ${disease.severity_level || '—'}/5`),
        el('p', 'dp-tile__desc', disease.description || disease.symptoms || '')
      );
      return tile;
    });

    grid.replaceChildren(...tiles);
    observeReveal(tiles);
  }

  async function loadPublicData() {
    const statusText = document.getElementById('hero-status-text');
    const statDiseases = document.getElementById('stat-diseases');
    const statVendors = document.getElementById('stat-vendors');
    const previewStatus = document.getElementById('home-disease-status');

    const [healthRes, diseasesRes, vendorsRes] = await Promise.allSettled([
      AgriAPI.request('health/'),
      AgriAPI.list('diseases/'),
      AgriAPI.list('vendors/')
    ]);

    if (healthRes.status === 'fulfilled' && statusText) {
      statusText.textContent = healthRes.value.ml_service_available
        ? 'AI Diagnosis · Nigeria · Live'
        : 'AI Diagnosis · API Online';
    }

    if (diseasesRes.status === 'fulfilled') {
      const diseases = diseasesRes.value;
      countUp(statDiseases, diseases.length, 1000);
      renderDiseasePreview(diseases);
    } else if (previewStatus) {
      previewStatus.textContent = 'Start the Django API to load the live disease catalogue.';
    }

    if (vendorsRes.status === 'fulfilled') {
      countUp(statVendors, vendorsRes.value.length, 1000);
    }
  }

  loadPublicData();

  /* ── Hero portal → diagnose ── */
  const portal = document.getElementById('hero-drop-zone');
  if (!portal) return;

  portal.addEventListener('click', () => { window.location.href = 'diagnose.html'; });
  portal.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); window.location.href = 'diagnose.html'; }
  });
  portal.addEventListener('dragover', e => { e.preventDefault(); portal.classList.add('is-dragover'); if (window.setCursorState) window.setCursorState('grab'); });
  portal.addEventListener('dragleave', () => { portal.classList.remove('is-dragover'); if (window.setCursorState) window.setCursorState(''); });
  portal.addEventListener('drop', e => {
    e.preventDefault();
    portal.classList.remove('is-dragover');
    if (e.dataTransfer.files.length) window.location.href = 'diagnose.html';
  });
})();
