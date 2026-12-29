/* ═══════════════════════════════════════════════════════════
   DIAGNOSE.JS — Scanner + API + Result
   Special feature: holographic scan beam on image upload
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  if (!AgriAPI.requireAuth()) return;
  let busy = false;
  let farmersReady = false;

  /* ── Elements ── */
  var chamber    = document.getElementById('scanner-chamber');
  var fileInput  = document.getElementById('file-input');
  var imgEl      = document.getElementById('chamber-img');
  var statusEl   = document.getElementById('scan-status-txt');
  var diagnoseBtn= document.getElementById('diagnose-btn');

  var rEmpty   = document.getElementById('r-empty');
  var rLoading = document.getElementById('r-loading');
  var rError   = document.getElementById('r-error');
  var rCard    = document.getElementById('result-card');
  var errorMsg = document.getElementById('error-msg');
  var retryBtn = document.getElementById('retry-btn');
  var newBtn   = document.getElementById('new-diag-btn');
  var saveBtn  = document.getElementById('save-btn');

  var selectedFile = null;

  if (!chamber) return;

  /* ══════════════════════════════════════
     STATE
  ══════════════════════════════════════ */
  function setState(s) {
    [rEmpty,rLoading,rError,rCard].forEach(function(e){ if(e){ e.classList.remove('is-on'); e.style.display='none'; }});
    if (s === 'empty')  { rEmpty.style.display = 'flex'; }
    if (s === 'loading'){ rLoading.style.display = 'flex'; }
    if (s === 'error')  { rError.style.display = 'block'; }
    if (s === 'result') { rCard.style.display = 'block'; }
  }

  setState('empty');

  /* ══════════════════════════════════════
     FILE HANDLING
  ══════════════════════════════════════ */
  function loadFile(file) {
    if (!file || busy) return;
    if (!['image/jpeg','image/png'].includes(file.type)) { alert('Please upload a JPG or PNG image.'); return; }
    if (file.size > 5 * 1024 * 1024) { alert('Image must be under 5 MB.'); return; }
    selectedFile = file;

    var reader = new FileReader();
    reader.onload = function (e) {
      imgEl.src = e.target.result;
      imgEl.alt = 'Uploaded crop for diagnosis';
      chamber.classList.add('has-image');
      if (statusEl) statusEl.textContent = 'READY TO SCAN';
      if (window.setCursorState) window.setCursorState('scan');
    };
    reader.readAsDataURL(file);
  }

  /* Click to open picker */
  chamber.addEventListener('click', function (e) {
    if (e.target.id === 'change-img-btn' || (e.target.closest && e.target.closest('#change-img-btn'))) return;
    if (!chamber.classList.contains('has-image')) fileInput.click();
  });

  chamber.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && !chamber.classList.contains('has-image')) {
      e.preventDefault(); fileInput.click();
    }
  });

  if (fileInput) fileInput.addEventListener('change', function () { loadFile(this.files[0]); });

  /* Drag-and-drop */
  chamber.addEventListener('dragover',  function (e) { e.preventDefault(); chamber.classList.add('is-drag'); });
  chamber.addEventListener('dragleave', function ()  { chamber.classList.remove('is-drag'); });
  chamber.addEventListener('drop', function (e) {
    e.preventDefault(); chamber.classList.remove('is-drag');
    loadFile(e.dataTransfer.files[0]);
  });

  /* Change image */
  var changeBtn = document.getElementById('change-img-btn');
  if (changeBtn) {
    changeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (busy) return;
      chamber.classList.remove('has-image','is-scanning');
      imgEl.src = '';
      selectedFile = null;
      if (fileInput) fileInput.value = '';
      if (window.setCursorState) window.setCursorState('');
    });
  }

  /* ══════════════════════════════════════
     SCAN ANIMATION
  ══════════════════════════════════════ */
  /* ══════════════════════════════════════
     SUBMIT
  ══════════════════════════════════════ */
  if (diagnoseBtn) {
    diagnoseBtn.addEventListener('click', function () {
      if (!selectedFile) { alert('Upload a crop photo first.'); return; }
      submitDiagnosis();
    });
  }

  const farmerSelect = document.getElementById('farmer-select');
  const farmerFields = document.getElementById('new-farmer-fields');
  const regions = {AB:'Abia',AD:'Adamawa',AK:'Akwa Ibom',AN:'Anambra',BA:'Bauchi',BY:'Bayelsa',BE:'Benue',BO:'Borno',CR:'Cross River',DE:'Delta',EB:'Ebonyi',ED:'Edo',EK:'Ekiti',EN:'Enugu',FC:'FCT Abuja',GO:'Gombe',IM:'Imo',JI:'Jigawa',KD:'Kaduna',KN:'Kano',KT:'Katsina',KE:'Kebbi',KO:'Kogi',KW:'Kwara',LA:'Lagos',NA:'Nasarawa',NI:'Niger',OG:'Ogun',ON:'Ondo',OS:'Osun',OY:'Oyo',PL:'Plateau',RI:'Rivers',SO:'Sokoto',TA:'Taraba',YO:'Yobe',ZA:'Zamfara'};
  Object.entries(regions).forEach(([code, name]) => document.getElementById('farmer-region').add(new Option(name, 'NG-' + code)));
  farmerSelect.addEventListener('change', () => {
    farmerFields.hidden = Boolean(farmerSelect.value);
    farmerFields.querySelectorAll('input,select').forEach(el => el.disabled = Boolean(farmerSelect.value));
  });
  async function loadFarmers() {
    diagnoseBtn.disabled = true;
    try {
      const farmers = await AgriAPI.list('farmers/');
      farmers.forEach(f => farmerSelect.add(new Option(f.full_name + ' (' + f.phone_number + ')', f.id)));
      if (farmers.length) farmerSelect.value = farmers[0].id;
      farmerSelect.dispatchEvent(new Event('change'));
      farmersReady = true;
      if (!new URLSearchParams(location.search).get('id')) setState('empty');
    } catch (err) { errorMsg.textContent = err.message; setState('error'); }
    finally { diagnoseBtn.disabled = !farmersReady; }
  }
  document.getElementById('farmer-form').addEventListener('submit', event => { event.preventDefault(); submitDiagnosis(); });
  loadFarmers();
  async function submitDiagnosis() {
    if (busy || !farmersReady) return;
    if (!selectedFile) { errorMsg.textContent = 'Upload a crop photo first.'; setState('error'); return; }
    if (!document.getElementById('farmer-form').reportValidity()) return;
    busy = true;
    diagnoseBtn.disabled = true;
    farmerSelect.disabled = true;
    fileInput.disabled = true;
    setState('loading');
    chamber.classList.add('is-scanning');
    statusEl.textContent = 'SCANNING…';
    try {
      let farmerId = farmerSelect.value;
      if (!farmerId) {
        const farmer = await AgriAPI.json('farmers/', {
          full_name: document.getElementById('farmer-name').value.trim(),
          phone_number: document.getElementById('farmer-phone').value.trim(),
          location: document.getElementById('farmer-location').value.trim(),
          region_code: document.getElementById('farmer-region').value
        });
        farmerId = farmer.id;
        farmerSelect.add(new Option(farmer.full_name, farmer.id));
        farmerSelect.value = farmer.id;
        farmerSelect.dispatchEvent(new Event('change'));
      }
      const fd = new FormData();
      fd.append('image', selectedFile);
      fd.append('farmer_id', farmerId);
      const data = await AgriAPI.request('diagnoses/', {method: 'POST', body: fd});
      renderResult(data); setState('result');
      statusEl.textContent = 'SAVED TO HISTORY';
    } catch (err) {
      errorMsg.textContent = err.message;
      setState('error'); statusEl.textContent = 'SCAN FAILED';
    } finally {
      busy = false; diagnoseBtn.disabled = false; farmerSelect.disabled = false; fileInput.disabled = false;
      chamber.classList.remove('is-scanning');
    }
  }

  /* ══════════════════════════════════════
     RESULT RENDERING
  ══════════════════════════════════════ */
  function renderResult(data) {
    if ((data.ml_model_version || '').includes('mock')) { throw new Error('The server returned a demo prediction. Enable the real ML service before scanning.'); }
    /* Disease name */
    var nameEl = document.getElementById('rc-name');
    if (nameEl) nameEl.textContent = data.disease_name || '—';

    /* Image */
    var rcImg = document.getElementById('rc-img');
    if (rcImg) { rcImg.src = data.image_url ? AgriAPI.media(data.image_url) : imgEl.src; }

    /* Confidence ring */
    var conf = Math.max(0, Math.min(1, Number(data.confidence_score || 0) / 100));
    var pct  = Math.round(conf * 100);
    var valEl = document.getElementById('conf-val');
    if (valEl) valEl.textContent = pct + '%';

    var arc = document.getElementById('conf-arc');
    if (arc) {
      var circ = 2 * Math.PI * 45;
      setTimeout(function () {
        arc.style.strokeDashoffset = circ * (1 - conf);
        arc.style.stroke = conf >= 0.85 ? 'var(--leaf)' : conf >= 0.65 ? 'var(--harvest)' : 'var(--critical)';
      }, 350);
    }

    var modelEl = document.getElementById('rc-model');
    if (modelEl) modelEl.textContent = 'MODEL ' + (data.ml_model_version || 'v1.0');

    /* Description */
    var descEl = document.getElementById('rc-desc');
    if (descEl) descEl.textContent = (data.disease_details || {}).description || 'No description available for this condition.';

    /* Treatment */
    var tList = document.getElementById('treatment-list');
    if (tList) {
      tList.innerHTML = '';
      ((data.disease_details || {}).treatments || []).flatMap(parseTreatment).forEach(function (it) {
        tList.insertAdjacentHTML('beforeend',
          '<div class="treatment-item">' +
          '<span class="treatment-item__ico" aria-hidden="true">' + it.icon + '</span>' +
          '<span class="treatment-item__text">' + esc(it.text) + '</span></div>');
      });
      if (!tList.children.length) tList.textContent = 'No treatment guidance is available for this result. Consult an agricultural extension professional.';
    }

    /* Vendors */
    var vList = document.getElementById('vendor-result-list');
    if (vList) {
      vList.innerHTML = '';
      (data.recommended_vendors || []).map(item => item.vendor).slice(0, 3).forEach(function (v) {
        var init = (v.name || 'AG').split(' ').map(function (w) { return w[0]; }).join('').slice(0,2).toUpperCase();
        vList.insertAdjacentHTML('beforeend',
          '<div class="vri">' +
          '<div class="vri__av">' + esc(init) + '</div>' +
          '<div><div class="vri__name">' + esc(v.name||'Unknown') + '</div>' +
          '<div class="vri__loc">' + esc(v.location||'—') + '</div></div>' +
          '<a href="tel:' + esc(v.phone_number||'') + '" class="vri__call">' + esc(v.phone_number||'Contact') + '</a></div>');
      });
      if (!data.recommended_vendors || !data.recommended_vendors.length) {
        vList.innerHTML = '<p style="font-size:var(--small);color:var(--text-3)">No vendors found for your region.</p>';
      }
    }
  }

  var ICON_PILL   = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3.5" y="9" width="17" height="6" rx="3" transform="rotate(-30 12 12)" stroke="currentColor" stroke-width="1.6"/><line x1="10.5" y1="8" x2="13.5" y2="16" transform="rotate(-30 12 12)" stroke="currentColor" stroke-width="1.4"/></svg>';
  var ICON_LIST   = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="5" cy="7" r="1.2" fill="currentColor"/><circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="5" cy="17" r="1.2" fill="currentColor"/><path d="M9 7h11M9 12h11M9 17h11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  var ICON_DROP   = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 3c3 4 5 7 5 10a5 5 0 0 1-10 0c0-3 2-6 5-10Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  var ICON_SHIELD = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M9 12l2 2 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_DOT    = '<svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9"/></svg>';

  function parseTreatment(rec) {
    if (!rec) return [];
    if (typeof rec === 'string') return [{ icon:ICON_PILL, text:rec }];
    var items = [];
    if (rec.medicine_name) items.push({ icon:ICON_PILL, text:'Apply ' + rec.medicine_name + (rec.dosage ? ' — ' + rec.dosage : '') });
    if (rec.instructions)  items.push({ icon:ICON_LIST, text:rec.instructions });
    if (rec.application_method) items.push({ icon:ICON_DROP, text:'Method: ' + rec.application_method });
    ['frequency', 'duration', 'precautions'].forEach(key => { if (rec[key]) items.push({icon:ICON_LIST, text:key + ': ' + rec[key]}); });
    if (rec.prevention)    items.push({ icon:ICON_SHIELD, text:'Prevention: ' + rec.prevention });
    if (!items.length) Object.entries(rec).forEach(function (p) {
      if (p[1] && typeof p[1]==='string') items.push({ icon:ICON_DOT, text:p[0]+': '+p[1] });
    });
    return items;
  }

  function esc(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  /* ══════════════════════════════════════
     DEMO DATA
  ══════════════════════════════════════ */
  if (retryBtn) retryBtn.addEventListener('click', function () { if (!farmersReady) loadFarmers(); else submitDiagnosis(); });

  if (newBtn) newBtn.addEventListener('click', function () {
    if (busy) return;
    selectedFile = null;
    chamber.classList.remove('has-image','is-active','is-scanning');
    imgEl.src = '';
    if (fileInput) fileInput.value = '';
    if (statusEl) statusEl.textContent = '';
    if (window.setCursorState) window.setCursorState('');
    setState('empty');
  });

  if (saveBtn) saveBtn.addEventListener('click', () => { location.href = 'history.html'; });
  const resultId = new URLSearchParams(location.search).get('id');
  if (resultId && /^\d+$/.test(resultId)) {
    setState('loading');
    AgriAPI.request('diagnoses/' + resultId + '/').then(data => { renderResult(data); setState('result'); })
      .catch(err => { errorMsg.textContent = err.message; setState('error'); });
  }
})();
