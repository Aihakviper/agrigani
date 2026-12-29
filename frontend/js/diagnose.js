/* ═══════════════════════════════════════════════════════════
   DIAGNOSE.JS — Farmer-friendly Scanner + 3G Compression + Voice + WhatsApp
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  if (!AgriAPI.requireAuth()) return;
  let busy = false;
  let farmersReady = false;
  let lastSpokenSummary = '';

  /* ── Elements ── */
  var chamber    = document.getElementById('scanner-chamber');
  var fileInput  = document.getElementById('file-input');
  var cameraInput= document.getElementById('camera-input');
  var takeBtn    = document.getElementById('take-photo-btn');
  var chooseBtn  = document.getElementById('choose-photo-btn');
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
  var speakBtn = document.getElementById('speak-btn');
  var speakLbl = document.getElementById('speak-label');

  var step1El = document.getElementById('step-1');
  var step2El = document.getElementById('step-2');
  var step3El = document.getElementById('step-3');

  var selectedFile = null;

  if (!chamber) return;

  /* ══════════════════════════════════════
     STEP INDICATOR & STATE
  ══════════════════════════════════════ */
  function updateSteps(activeStep) {
    [step1El, step2El, step3El].forEach(function (el, idx) {
      if (!el) return;
      var num = idx + 1;
      el.classList.toggle('is-done', num < activeStep);
      el.classList.toggle('is-active', num === activeStep);
    });
  }

  function stopSpeaking() {
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    if (speakLbl) speakLbl.textContent = 'Listen';
    if (speakBtn) speakBtn.classList.remove('is-speaking');
  }

  function setState(s) {
    stopSpeaking();
    [rEmpty, rLoading, rError, rCard].forEach(function (e) {
      if (e) { e.classList.remove('is-on'); e.style.display = 'none'; }
    });
    if (s === 'empty')   { rEmpty.style.display = 'flex'; }
    if (s === 'loading') { rLoading.style.display = 'flex'; }
    if (s === 'error')   { rError.style.display = 'block'; }
    if (s === 'result')  { rCard.style.display = 'block'; rCard.classList.add('is-on'); updateSteps(3); }
  }

  setState('empty');
  updateSteps(1);

  /* ══════════════════════════════════════
     CLIENT-SIDE 3G IMAGE COMPRESSION
  ══════════════════════════════════════ */
  function compressImageForUpload(file) {
    if (!file || file.size <= 300 * 1024) return Promise.resolve(file);
    return new Promise(function (resolve) {
      var img = new Image();
      var objectUrl = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(objectUrl);
        try {
          var maxDim = 1024;
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          if (!w || !h) { resolve(file); return; }
          var scale = Math.min(1, maxDim / Math.max(w, h));
          var cw = Math.max(64, Math.round(w * scale));
          var ch = Math.max(64, Math.round(h * scale));
          var canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          var ctx = canvas.getContext('2d');
          if (!ctx) { resolve(file); return; }
          ctx.drawImage(img, 0, 0, cw, ch);
          canvas.toBlob(function (blob) {
            if (!blob || blob.size >= file.size) { resolve(file); return; }
            var name = (file.name || 'crop.jpg').replace(/\.[^.]+$/, '') + '.jpg';
            resolve(new File([blob], name, { type: 'image/jpeg' }));
          }, 'image/jpeg', 0.82);
        } catch (_) {
          resolve(file);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };
      img.src = objectUrl;
    });
  }

  /* ══════════════════════════════════════
     FILE HANDLING
  ══════════════════════════════════════ */
  function loadFile(file) {
    if (!file || busy) return;
    var okType = !file.type || ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'].includes(file.type);
    if (!okType) {
      errorMsg.textContent = 'Please choose a JPG or PNG crop photo.';
      setState('error');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      errorMsg.textContent = 'Photo is too large. Please take a closer photo under 12 MB.';
      setState('error');
      return;
    }
    selectedFile = file;

    var reader = new FileReader();
    reader.onload = function (e) {
      imgEl.src = e.target.result;
      imgEl.alt = 'Uploaded crop for diagnosis';
      chamber.classList.add('has-image');
      if (statusEl) statusEl.textContent = 'PHOTO READY';
      if (window.setCursorState) window.setCursorState('scan');
      updateSteps(2);
    };
    reader.readAsDataURL(file);
  }

  chamber.addEventListener('click', function (e) {
    if (e.target.id === 'change-img-btn' || (e.target.closest && e.target.closest('#change-img-btn'))) return;
    if (!chamber.classList.contains('has-image')) fileInput.click();
  });

  chamber.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && !chamber.classList.contains('has-image')) {
      e.preventDefault(); fileInput.click();
    }
  });

  if (takeBtn && cameraInput) takeBtn.addEventListener('click', function () { if (!busy) cameraInput.click(); });
  if (chooseBtn && fileInput) chooseBtn.addEventListener('click', function () { if (!busy) fileInput.click(); });
  if (fileInput) fileInput.addEventListener('change', function () { loadFile(this.files[0]); });
  if (cameraInput) cameraInput.addEventListener('change', function () { loadFile(this.files[0]); });

  chamber.addEventListener('dragover',  function (e) { e.preventDefault(); chamber.classList.add('is-drag'); });
  chamber.addEventListener('dragleave', function ()  { chamber.classList.remove('is-drag'); });
  chamber.addEventListener('drop', function (e) {
    e.preventDefault(); chamber.classList.remove('is-drag');
    loadFile(e.dataTransfer.files[0]);
  });

  var changeBtn = document.getElementById('change-img-btn');
  if (changeBtn) {
    changeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (busy) return;
      chamber.classList.remove('has-image', 'is-scanning');
      imgEl.src = '';
      selectedFile = null;
      if (fileInput) fileInput.value = '';
      if (cameraInput) cameraInput.value = '';
      if (window.setCursorState) window.setCursorState('');
      updateSteps(1);
    });
  }

  /* ══════════════════════════════════════
     FARMER FORM & SUBMIT
  ══════════════════════════════════════ */
  if (diagnoseBtn) {
    diagnoseBtn.addEventListener('click', function () {
      if (!selectedFile) {
        errorMsg.textContent = 'Please take or choose a crop photo first.';
        setState('error');
        return;
      }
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
    if (!selectedFile) { errorMsg.textContent = 'Please take or choose a crop photo first.'; setState('error'); return; }
    if (!document.getElementById('farmer-form').reportValidity()) return;
    busy = true;
    diagnoseBtn.disabled = true;
    farmerSelect.disabled = true;
    fileInput.disabled = true;
    if (cameraInput) cameraInput.disabled = true;
    setState('loading');
    chamber.classList.add('is-scanning');
    statusEl.textContent = 'CHECKING CROP…';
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
        farmerSelect.add(new Option(farmer.full_name + ' (' + farmer.phone_number + ')', farmer.id));
        farmerSelect.value = farmer.id;
        farmerSelect.dispatchEvent(new Event('change'));
      }
      const uploadFile = await compressImageForUpload(selectedFile);
      if (uploadFile.size > 5 * 1024 * 1024) {
        throw new Error('Image is still over 5 MB. Please take a closer photo and try again.');
      }
      const fd = new FormData();
      fd.append('image', uploadFile);
      fd.append('farmer_id', farmerId);
      const data = await AgriAPI.request('diagnoses/', { method: 'POST', body: fd });
      renderResult(data);
      setState('result');
      statusEl.textContent = 'SAVED TO HISTORY';
      if (window.innerWidth <= 960 && rCard && rCard.scrollIntoView) {
        rCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch (err) {
      errorMsg.textContent = err.message;
      setState('error');
      statusEl.textContent = 'TRY AGAIN';
    } finally {
      busy = false;
      diagnoseBtn.disabled = false;
      farmerSelect.disabled = false;
      fileInput.disabled = false;
      if (cameraInput) cameraInput.disabled = false;
      chamber.classList.remove('is-scanning');
    }
  }

  /* ══════════════════════════════════════
     HELPERS: WHATSAPP + NGN PRICE + VOICE
  ══════════════════════════════════════ */
  function toWhatsAppUrl(phone, message) {
    var digits = String(phone || '').replace(/\D+/g, '');
    if (!digits) return '';
    if (digits.startsWith('0') && digits.length === 11) digits = '234' + digits.slice(1);
    else if (digits.length === 10) digits = '234' + digits;
    return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(message);
  }

  function formatPrice(price, currency) {
    var num = Number(price);
    if (!Number.isFinite(num)) return '';
    var symbol = (!currency || currency === 'NGN') ? '₦' : currency + ' ';
    return symbol + Math.round(num).toLocaleString();
  }

  if (speakBtn) {
    if (!('speechSynthesis' in window)) {
      speakBtn.hidden = true;
    } else {
      speakBtn.addEventListener('click', function () {
        if (!lastSpokenSummary) return;
        if (window.speechSynthesis.speaking) {
          stopSpeaking();
          return;
        }
        var utter = new SpeechSynthesisUtterance(lastSpokenSummary);
        utter.rate = 0.92;
        utter.onend = stopSpeaking;
        utter.onerror = stopSpeaking;
        if (speakLbl) speakLbl.textContent = 'Stop';
        speakBtn.classList.add('is-speaking');
        window.speechSynthesis.speak(utter);
      });
    }
  }
  window.addEventListener('beforeunload', stopSpeaking);

  /* ══════════════════════════════════════
     RESULT RENDERING
  ══════════════════════════════════════ */
  function renderResult(data) {
    if ((data.ml_model_version || '').includes('mock')) {
      throw new Error('The server returned a demo prediction. Enable the real ML service before scanning.');
    }
    var rawName = data.disease_name || '—';
    var cleanName = rawName.replace(/_/g, ' ');
    var isHealthy = cleanName.toLowerCase().includes('healthy');

    var nameEl = document.getElementById('rc-name');
    if (nameEl) nameEl.textContent = cleanName;
    var eyebrowEl = document.getElementById('rc-eyebrow');
    if (eyebrowEl) eyebrowEl.textContent = isHealthy ? 'Healthy Crop' : 'Condition Found';

    var rcImg = document.getElementById('rc-img');
    if (rcImg) { rcImg.src = data.image_url ? AgriAPI.media(data.image_url) : imgEl.src; }

    var conf = Math.max(0, Math.min(1, Number(data.confidence_score || 0) / 100));
    var pct  = Math.round(conf * 100);
    var valEl = document.getElementById('conf-val');
    if (valEl) valEl.textContent = pct + '%';

    var arc = document.getElementById('conf-arc');
    if (arc) {
      var circ = 2 * Math.PI * 45;
      setTimeout(function () {
        arc.style.strokeDashoffset = circ * (1 - conf);
        arc.style.stroke = isHealthy || conf >= 0.85 ? 'var(--leaf)' : conf >= 0.65 ? 'var(--harvest)' : 'var(--critical)';
      }, 350);
    }

    var guidanceEl = document.getElementById('rc-guidance');
    var guidanceText = '';
    if (guidanceEl) {
      guidanceEl.className = 'rc__guidance';
      if (isHealthy) {
        guidanceEl.classList.add('rc__guidance--good');
        guidanceText = 'Good news: your crop looks healthy. Keep checking your farm regularly.';
      } else if (conf >= 0.85) {
        guidanceEl.classList.add('rc__guidance--warn');
        guidanceText = 'Strong match (' + pct + '%). Follow the treatment steps below or contact a verified shop.';
      } else if (conf >= 0.65) {
        guidanceEl.classList.add('rc__guidance--warn');
        guidanceText = 'Likely match (' + pct + '%). Check a few more leaves and confirm with an extension officer.';
      } else {
        guidanceEl.classList.add('rc__guidance--low');
        guidanceText = 'Not fully sure (' + pct + '%). Take a clearer close-up in daylight or ask an extension officer.';
      }
      guidanceEl.textContent = guidanceText;
    }

    var modelEl = document.getElementById('rc-model');
    if (modelEl) modelEl.textContent = 'MODEL ' + (data.ml_model_version || 'v1.0');

    var descText = (data.disease_details || {}).description || 'No description available for this condition.';
    var descEl = document.getElementById('rc-desc');
    if (descEl) descEl.textContent = descText;

    var treatmentItems = ((data.disease_details || {}).treatments || []).flatMap(parseTreatment);
    var tList = document.getElementById('treatment-list');
    if (tList) {
      tList.innerHTML = '';
      treatmentItems.forEach(function (it) {
        tList.insertAdjacentHTML('beforeend',
          '<div class="treatment-item">' +
          '<span class="treatment-item__ico" aria-hidden="true">' + it.icon + '</span>' +
          '<span class="treatment-item__text">' + esc(it.text) + '</span></div>');
      });
      if (!tList.children.length) {
        tList.textContent = 'No treatment guidance is available for this result. Consult an agricultural extension professional.';
      }
    }

    lastSpokenSummary = [
      'AgriGani result: ' + cleanName + '.',
      guidanceText,
      descText,
      treatmentItems.length ? 'Recommended steps: ' + treatmentItems.slice(0, 4).map(function (i) { return i.text; }).join('. ') : ''
    ].filter(Boolean).join(' ');

    var vList = document.getElementById('vendor-result-list');
    if (vList) {
      vList.innerHTML = '';
      (data.recommended_vendors || []).slice(0, 4).forEach(function (item) {
        var v = item.vendor || {};
        var products = Array.isArray(item.matched_products) ? item.matched_products : [];
        var init = (v.name || 'AG').split(/\s+/).filter(Boolean).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
        var firstProduct = products[0] && products[0].product ? products[0].product.name : '';
        var waMsg = 'Hello ' + (v.name || '') + ', I checked my crop on AgriGani (' + cleanName + ').' +
          (firstProduct ? ' Do you have ' + firstProduct + ' in stock?' : ' What medicine do you have available?');
        var waUrl = toWhatsAppUrl(v.phone_number, waMsg);

        var productsHtml = '';
        if (products.length) {
          productsHtml = '<div class="vri__products">' + products.slice(0, 3).map(function (p) {
            var pName = (p.product && p.product.name) ? p.product.name : 'Treatment product';
            var priceStr = formatPrice(p.price, p.currency);
            var pack = p.package_size ? ' · ' + p.package_size : '';
            var deliv = p.offers_delivery ? ' · Delivery' : '';
            return '<span class="vri__product-tag">' + esc(pName) +
              (priceStr ? ' <strong>' + esc(priceStr) + '</strong>' : '') +
              esc(pack + deliv) + '</span>';
          }).join('') + '</div>';
        }

        vList.insertAdjacentHTML('beforeend',
          '<div class="vri">' +
          '<div class="vri__top">' +
          '<div class="vri__av">' + esc(init || 'AG') + '</div>' +
          '<div class="vri__info"><div class="vri__name">' + esc(v.name || 'Unknown') + '</div>' +
          '<div class="vri__loc">' + esc(v.location || '—') + '</div></div>' +
          '<div class="vri__actions">' +
          (waUrl ? '<a href="' + esc(waUrl) + '" target="_blank" rel="noopener noreferrer" class="vri__wa">WhatsApp</a>' : '') +
          '<a href="tel:' + esc(v.phone_number || '') + '" class="vri__call">' + esc(v.phone_number || 'Call') + '</a>' +
          '</div></div>' + productsHtml + '</div>');
      });
      if (!data.recommended_vendors || !data.recommended_vendors.length) {
        vList.innerHTML = '<p style="font-size:var(--small);color:var(--text-3)">No verified shops found in your state yet. Tap below to browse all shops.</p>';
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
    if (typeof rec === 'string') return [{ icon: ICON_PILL, text: rec }];
    var items = [];
    if (rec.medicine_name) items.push({ icon: ICON_PILL, text: 'Use ' + rec.medicine_name + (rec.dosage ? ' — ' + rec.dosage : '') });
    if (rec.instructions)  items.push({ icon: ICON_LIST, text: rec.instructions });
    if (rec.application_method) items.push({ icon: ICON_DROP, text: 'How to apply: ' + rec.application_method });
    if (rec.frequency)     items.push({ icon: ICON_LIST, text: 'How often: ' + rec.frequency });
    if (rec.duration)      items.push({ icon: ICON_LIST, text: 'For how long: ' + rec.duration });
    if (rec.precautions)   items.push({ icon: ICON_SHIELD, text: 'Safety: ' + rec.precautions });
    if (rec.prevention)    items.push({ icon: ICON_SHIELD, text: 'Prevention: ' + rec.prevention });
    if (!items.length) Object.entries(rec).forEach(function (p) {
      if (p[1] && typeof p[1] === 'string') items.push({ icon: ICON_DOT, text: p[0] + ': ' + p[1] });
    });
    return items;
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  if (retryBtn) retryBtn.addEventListener('click', function () { if (!farmersReady) loadFarmers(); else submitDiagnosis(); });

  if (newBtn) newBtn.addEventListener('click', function () {
    if (busy) return;
    selectedFile = null;
    chamber.classList.remove('has-image', 'is-active', 'is-scanning');
    imgEl.src = '';
    if (fileInput) fileInput.value = '';
    if (cameraInput) cameraInput.value = '';
    if (statusEl) statusEl.textContent = '';
    if (window.setCursorState) window.setCursorState('');
    setState('empty');
    updateSteps(1);
    if (window.innerWidth <= 960 && chamber.scrollIntoView) {
      chamber.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

  if (saveBtn) saveBtn.addEventListener('click', () => { location.href = 'history.html'; });
  const resultId = new URLSearchParams(location.search).get('id');
  if (resultId && /^\d+$/.test(resultId)) {
    setState('loading');
    AgriAPI.request('diagnoses/' + resultId + '/').then(data => { renderResult(data); setState('result'); })
      .catch(err => { errorMsg.textContent = err.message; setState('error'); });
  }
})();
