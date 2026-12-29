/* ═══════════════════════════════════════════════════════════
   DIAGNOSE.JS — Farmer & Agent Scanner + 3G Compression + i18n + Voice + WhatsApp
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  if (!AgriAPI.requireAuth()) return;
  let busy = false;
  let farmersReady = false;
  let lastSpokenSummary = '';
  let lastResultData = null;
  let allFarmers = [];

  function t(key, vars) {
    return window.AgriI18n ? window.AgriI18n.t(key, vars) : key;
  }

  function translateDisease(name) {
    return window.AgriI18n ? window.AgriI18n.translateDisease(name) : String(name || '—').replace(/_/g, ' ');
  }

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
  var shareWaBtn = document.getElementById('share-wa-btn');

  var step1El = document.getElementById('step-1');
  var step2El = document.getElementById('step-2');
  var step3El = document.getElementById('step-3');

  var farmerSelect = document.getElementById('farmer-select');
  var farmerFields = document.getElementById('new-farmer-fields');
  var farmerSearchWrap = document.getElementById('farmer-search-wrap');
  var farmerSearch = document.getElementById('farmer-search');
  var farmerCount = document.getElementById('farmer-count');
  var newFarmerBtn = document.getElementById('new-farmer-btn');
  var gpsBtn = document.getElementById('gps-btn');
  var gpsStatus = document.getElementById('gps-status');
  var fbYesBtn = document.getElementById('fb-yes-btn');
  var fbNoBtn = document.getElementById('fb-no-btn');
  var fbNoteWrap = document.getElementById('fb-note-wrap');
  var fbNoteInput = document.getElementById('fb-note-input');
  var fbSubmitBtn = document.getElementById('fb-submit-btn');
  var fbStatusEl = document.getElementById('fb-status');

  var selectedFile = null;
  var capturedCoords = null;
  var activeMode = 'CROP';

  var modeCropBtn = document.getElementById('mode-crop-btn');
  var modePoultryBtn = document.getElementById('mode-poultry-btn');
  var cropSection = document.getElementById('crop-input-section');
  var poultrySection = document.getElementById('poultry-input-section');
  var panelStep1Title = document.getElementById('panel-step1-title');
  var step1Label = document.getElementById('step-1-label');
  var poultryBirdGroup = document.getElementById('poultry-bird-type');
  var poultryAgeGroup = document.getElementById('poultry-age-group');
  var poultryVaccGroup = document.getElementById('poultry-vaccinated');
  var poultrySymptomsWrap = document.getElementById('poultry-symptoms');
  var rcPoultryCard = document.getElementById('rc-poultry-card');
  var rcPoultryMeta = document.getElementById('rc-poultry-meta');
  var rcPoultryDiff = document.getElementById('rc-poultry-diff');

  if (!chamber) return;

  function setMode(mode) {
    activeMode = mode === 'POULTRY' ? 'POULTRY' : 'CROP';
    var isPoultry = activeMode === 'POULTRY';
    if (modeCropBtn) {
      modeCropBtn.classList.toggle('is-on', !isPoultry);
      modeCropBtn.setAttribute('aria-selected', !isPoultry ? 'true' : 'false');
    }
    if (modePoultryBtn) {
      modePoultryBtn.classList.toggle('is-on', isPoultry);
      modePoultryBtn.setAttribute('aria-selected', isPoultry ? 'true' : 'false');
    }
    if (cropSection) cropSection.hidden = isPoultry;
    if (poultrySection) poultrySection.hidden = !isPoultry;
    if (panelStep1Title) panelStep1Title.textContent = t(isPoultry ? 'panel_step1_poultry' : 'panel_step1');
    if (step1Label) step1Label.textContent = t(isPoultry ? 'step_1_poultry' : 'step_1');
    var ctaSpan = diagnoseBtn && diagnoseBtn.querySelector('span');
    if (ctaSpan) ctaSpan.textContent = t(isPoultry ? 'btn_check_poultry' : 'btn_check_crop');
    updateSteps(isPoultry && getSelectedSymptoms().length ? 2 : (!isPoultry && selectedFile ? 2 : 1));
  }

  function bindRadioGroup(groupEl) {
    if (!groupEl) return;
    groupEl.querySelectorAll('.poultry-pill').forEach(function (btn) {
      btn.addEventListener('click', function () {
        groupEl.querySelectorAll('.poultry-pill').forEach(function (b) { b.classList.remove('is-on'); });
        btn.classList.add('is-on');
      });
    });
  }

  function getGroupValue(groupEl, fallback) {
    if (!groupEl) return fallback;
    var active = groupEl.querySelector('.poultry-pill.is-on');
    return active ? active.dataset.value : fallback;
  }

  function getSelectedSymptoms() {
    if (!poultrySymptomsWrap) return [];
    return Array.from(poultrySymptomsWrap.querySelectorAll('.symptom-chip.is-on')).map(function (b) {
      return b.dataset.symptom;
    });
  }

  bindRadioGroup(poultryBirdGroup);
  bindRadioGroup(poultryAgeGroup);
  bindRadioGroup(poultryVaccGroup);
  if (poultrySymptomsWrap) {
    poultrySymptomsWrap.querySelectorAll('.symptom-chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        btn.classList.toggle('is-on');
        if (activeMode === 'POULTRY') updateSteps(getSelectedSymptoms().length ? 2 : 1);
      });
    });
  }
  if (modeCropBtn) modeCropBtn.addEventListener('click', function () { if (!busy) setMode('CROP'); });
  if (modePoultryBtn) modePoultryBtn.addEventListener('click', function () { if (!busy) setMode('POULTRY'); });
  if (new URLSearchParams(location.search).get('mode') === 'poultry') setMode('POULTRY');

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
    if (speakLbl) speakLbl.textContent = t('btn_listen');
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
     AGENT FARMER SEARCH & PROFILE SELECTOR
  ══════════════════════════════════════ */
  const regions = {AB:'Abia',AD:'Adamawa',AK:'Akwa Ibom',AN:'Anambra',BA:'Bauchi',BY:'Bayelsa',BE:'Benue',BO:'Borno',CR:'Cross River',DE:'Delta',EB:'Ebonyi',ED:'Edo',EK:'Ekiti',EN:'Enugu',FC:'FCT Abuja',GO:'Gombe',IM:'Imo',JI:'Jigawa',KD:'Kaduna',KN:'Kano',KT:'Katsina',KE:'Kebbi',KO:'Kogi',KW:'Kwara',LA:'Lagos',NA:'Nasarawa',NI:'Niger',OG:'Ogun',ON:'Ondo',OS:'Osun',OY:'Oyo',PL:'Plateau',RI:'Rivers',SO:'Sokoto',TA:'Taraba',YO:'Yobe',ZA:'Zamfara'};
  Object.entries(regions).forEach(([code, name]) => document.getElementById('farmer-region').add(new Option(name, 'NG-' + code)));

  function renderFarmerOptions(query, preferredId) {
    const prevValue = preferredId !== undefined ? String(preferredId) : farmerSelect.value;
    const needle = String(query || '').trim().toLowerCase();
    const matches = allFarmers.filter(f => {
      if (!needle) return true;
      const hay = `${f.full_name || ''} ${f.phone_number || ''} ${f.location || ''}`.toLowerCase();
      return hay.includes(needle);
    });

    farmerSelect.replaceChildren(new Option(t('farmer_add_opt'), ''));
    matches.forEach(f => {
      const label = `${f.full_name} (${f.phone_number})${f.location ? ' · ' + f.location : ''}`;
      farmerSelect.add(new Option(label, String(f.id)));
    });

    if (prevValue && matches.some(f => String(f.id) === prevValue)) {
      farmerSelect.value = prevValue;
    } else if (needle && matches.length) {
      farmerSelect.value = String(matches[0].id);
    } else if (!needle && preferredId === undefined && !prevValue && matches.length) {
      farmerSelect.value = '';
    }

    if (farmerSearchWrap) {
      farmerSearchWrap.hidden = allFarmers.length < 2;
    }
    if (farmerCount) {
      farmerCount.textContent = needle
        ? `${matches.length}/${allFarmers.length}`
        : `${allFarmers.length} saved`;
    }
    farmerSelect.dispatchEvent(new Event('change'));
  }

  farmerSelect.addEventListener('change', () => {
    farmerFields.hidden = Boolean(farmerSelect.value);
    farmerFields.querySelectorAll('input,select').forEach(el => el.disabled = Boolean(farmerSelect.value));
  });

  if (farmerSearch) {
    farmerSearch.addEventListener('input', () => renderFarmerOptions(farmerSearch.value));
  }

  if (newFarmerBtn) {
    newFarmerBtn.addEventListener('click', () => {
      if (busy) return;
      if (farmerSearch) farmerSearch.value = '';
      renderFarmerOptions('', '');
      farmerSelect.value = '';
      farmerSelect.dispatchEvent(new Event('change'));
      var nameInput = document.getElementById('farmer-name');
      if (nameInput) nameInput.focus();
    });
  }

  if (gpsBtn) {
    if (!navigator.geolocation) {
      gpsBtn.hidden = true;
    } else {
      gpsBtn.addEventListener('click', () => {
        if (busy) return;
        gpsBtn.disabled = true;
        if (gpsStatus) gpsStatus.textContent = t('gps_locating');
        navigator.geolocation.getCurrentPosition(
          pos => {
            capturedCoords = {
              latitude: Number(pos.coords.latitude).toFixed(6),
              longitude: Number(pos.coords.longitude).toFixed(6)
            };
            gpsBtn.classList.add('is-active');
            gpsBtn.disabled = false;
            if (gpsStatus) gpsStatus.textContent = `${t('gps_ready')} (${Number(capturedCoords.latitude).toFixed(2)}, ${Number(capturedCoords.longitude).toFixed(2)})`;
          },
          () => {
            capturedCoords = null;
            gpsBtn.classList.remove('is-active');
            gpsBtn.disabled = false;
            if (gpsStatus) gpsStatus.textContent = t('gps_denied');
          },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
        );
      });
    }
  }

  async function loadFarmers() {
    diagnoseBtn.disabled = true;
    try {
      allFarmers = await AgriAPI.list('farmers/');
      renderFarmerOptions('', allFarmers.length ? allFarmers[0].id : '');
      farmersReady = true;
      if (!new URLSearchParams(location.search).get('id')) setState('empty');
    } catch (err) { errorMsg.textContent = err.message; setState('error'); }
    finally { diagnoseBtn.disabled = !farmersReady; }
  }
  document.getElementById('farmer-form').addEventListener('submit', event => { event.preventDefault(); submitDiagnosis(); });
  loadFarmers();

  if (diagnoseBtn) {
    diagnoseBtn.addEventListener('click', function () {
      if (activeMode === 'CROP' && !selectedFile) {
        errorMsg.textContent = 'Please take or choose a crop photo first.';
        setState('error');
        return;
      }
      if (activeMode === 'POULTRY' && !getSelectedSymptoms().length) {
        errorMsg.textContent = 'Please tap at least one symptom you see in your poultry flock.';
        setState('error');
        return;
      }
      submitDiagnosis();
    });
  }

  async function submitDiagnosis() {
    if (busy || !farmersReady) return;
    if (activeMode === 'CROP' && !selectedFile) {
      errorMsg.textContent = 'Please take or choose a crop photo first.';
      setState('error');
      return;
    }
    if (activeMode === 'POULTRY' && !getSelectedSymptoms().length) {
      errorMsg.textContent = 'Please tap at least one symptom you see in your poultry flock.';
      setState('error');
      return;
    }
    if (!document.getElementById('farmer-form').reportValidity()) return;
    busy = true;
    diagnoseBtn.disabled = true;
    farmerSelect.disabled = true;
    fileInput.disabled = true;
    if (cameraInput) cameraInput.disabled = true;
    setState('loading');
    if (activeMode === 'CROP') {
      chamber.classList.add('is-scanning');
      statusEl.textContent = 'CHECKING CROP…';
    }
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
        allFarmers.unshift(farmer);
        renderFarmerOptions('', farmer.id);
      }

      let data;
      if (activeMode === 'POULTRY') {
        const payload = {
          farmer_id: Number(farmerId),
          bird_type: getGroupValue(poultryBirdGroup, 'BROILER'),
          age_group: getGroupValue(poultryAgeGroup, 'GROWER'),
          vaccinated: getGroupValue(poultryVaccGroup, 'UNKNOWN'),
          symptoms: getSelectedSymptoms()
        };
        if (capturedCoords) {
          payload.latitude = capturedCoords.latitude;
          payload.longitude = capturedCoords.longitude;
        }
        data = await AgriAPI.json('diagnoses/poultry-triage/', payload);
      } else {
        const uploadFile = await compressImageForUpload(selectedFile);
        if (uploadFile.size > 5 * 1024 * 1024) {
          throw new Error('Image is still over 5 MB. Please take a closer photo and try again.');
        }
        const fd = new FormData();
        fd.append('image', uploadFile);
        fd.append('farmer_id', farmerId);
        if (capturedCoords) {
          fd.append('latitude', capturedCoords.latitude);
          fd.append('longitude', capturedCoords.longitude);
        }
        data = await AgriAPI.request('diagnoses/', { method: 'POST', body: fd });
      }
      renderResult(data);
      setState('result');
      if (activeMode === 'CROP') statusEl.textContent = 'SAVED TO HISTORY';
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
        utter.lang = window.AgriI18n ? window.AgriI18n.getSpeechLang() : 'en-NG';
        utter.rate = 0.92;
        utter.onend = stopSpeaking;
        utter.onerror = stopSpeaking;
        if (speakLbl) speakLbl.textContent = t('btn_stop');
        speakBtn.classList.add('is-speaking');
        window.speechSynthesis.speak(utter);
      });
    }
  }
  window.addEventListener('beforeunload', stopSpeaking);

  /* ══════════════════════════════════════
     RESULT RENDERING & WHATSAPP SHARE
  ══════════════════════════════════════ */
  function buildShareMessage(data, localizedName, pct, treatmentItems) {
    var lines = ['*' + t('share_header') + '*'];
    if (data.farmer_name) lines.push(t('share_farmer') + ': ' + data.farmer_name);
    lines.push(t('share_condition') + ': ' + localizedName);
    lines.push(t('share_match') + ': ' + pct + '%');
    if (treatmentItems.length) {
      lines.push('');
      lines.push('*' + t('share_steps') + ':*');
      treatmentItems.slice(0, 3).forEach(function (it) { lines.push('• ' + it.text); });
    }
    var firstRec = (data.recommended_vendors || [])[0];
    if (firstRec && firstRec.vendor) {
      var v = firstRec.vendor;
      var mp = (firstRec.matched_products || [])[0];
      var pricePart = mp ? ' (' + ((mp.product && mp.product.name) || '') + ' ' + formatPrice(mp.price, mp.currency) + ')' : '';
      lines.push('');
      lines.push(t('share_shop') + ': ' + v.name + (v.phone_number ? ' · ' + v.phone_number : '') + pricePart);
    }
    return lines.join('\n');
  }

  function syncFeedbackUI(data) {
    if (!fbYesBtn || !fbNoBtn) return;
    var status = (data && data.feedback_status) || '';
    fbYesBtn.classList.toggle('is-selected', status === 'CONFIRMED');
    fbNoBtn.classList.toggle('is-selected-no', status === 'INCORRECT');
    if (fbNoteWrap) fbNoteWrap.hidden = true;
    if (fbNoteInput) fbNoteInput.value = (data && data.feedback_notes) || '';
    if (fbStatusEl) {
      if (status === 'CONFIRMED') fbStatusEl.textContent = t('fb_saved_yes');
      else if (status === 'INCORRECT') fbStatusEl.textContent = t('fb_saved_no');
      else fbStatusEl.textContent = '';
    }
  }

  async function submitFeedback(statusValue, notesText) {
    if (!lastResultData || !lastResultData.id) return;
    if (fbYesBtn) fbYesBtn.disabled = true;
    if (fbNoBtn) fbNoBtn.disabled = true;
    if (fbSubmitBtn) fbSubmitBtn.disabled = true;
    try {
      const saved = await AgriAPI.json('diagnoses/' + lastResultData.id + '/feedback/', {
        feedback_status: statusValue,
        feedback_notes: notesText || ''
      });
      lastResultData.feedback_status = saved.feedback_status;
      lastResultData.feedback_notes = saved.feedback_notes;
      syncFeedbackUI(lastResultData);
    } catch (err) {
      if (fbStatusEl) fbStatusEl.textContent = err.message;
    } finally {
      if (fbYesBtn) fbYesBtn.disabled = false;
      if (fbNoBtn) fbNoBtn.disabled = false;
      if (fbSubmitBtn) fbSubmitBtn.disabled = false;
    }
  }

  if (fbYesBtn) {
    fbYesBtn.addEventListener('click', function () {
      submitFeedback('CONFIRMED', '');
    });
  }
  if (fbNoBtn) {
    fbNoBtn.addEventListener('click', function () {
      if (fbNoteWrap) {
        fbNoteWrap.hidden = false;
        if (fbNoteInput) fbNoteInput.focus();
      } else {
        submitFeedback('INCORRECT', '');
      }
    });
  }
  if (fbSubmitBtn) {
    fbSubmitBtn.addEventListener('click', function () {
      submitFeedback('INCORRECT', fbNoteInput ? fbNoteInput.value.trim() : '');
    });
  }

  function renderResult(data) {
    if ((data.ml_model_version || '').includes('mock')) {
      throw new Error('The server returned a demo prediction. Enable the real ML service before scanning.');
    }
    lastResultData = data;
    syncFeedbackUI(data);
    var rawName = data.disease_name || '—';
    var cleanName = rawName.replace(/_/g, ' ');
    var displayName = translateDisease(rawName);
    var isHealthy = cleanName.toLowerCase().includes('healthy');
    var isPoultry = data.diagnosis_type === 'POULTRY' || cleanName.toLowerCase().startsWith('poultry ');
    var rawResp = data.raw_ml_response || {};
    var urgentVet = Boolean(rawResp.urgent_vet_alert);

    var nameEl = document.getElementById('rc-name');
    if (nameEl) nameEl.textContent = displayName;
    var eyebrowEl = document.getElementById('rc-eyebrow');
    if (eyebrowEl) {
      eyebrowEl.textContent = isPoultry
        ? t('p_triage_badge')
        : (isHealthy ? t('rc_healthy') : t('rc_found'));
    }

    var rcImg = document.getElementById('rc-img');
    if (isPoultry && !data.image_url) {
      if (rcImg) rcImg.hidden = true;
      if (rcPoultryCard) {
        rcPoultryCard.hidden = false;
        var sData = data.symptoms_data || rawResp.triage_input || {};
        if (rcPoultryMeta) {
          var metaParts = [sData.bird_type, sData.age_group, sData.symptoms ? (sData.symptoms.length + ' signs') : ''].filter(Boolean);
          rcPoultryMeta.textContent = metaParts.join(' · ') || 'Flock Symptom Assessment';
        }
        if (rcPoultryDiff) {
          var tops = Array.isArray(rawResp.top_predictions) ? rawResp.top_predictions : [];
          rcPoultryDiff.textContent = tops.length > 1
            ? 'Also consider: ' + tops.slice(1).map(function (p) { return translateDisease(p.disease) + ' (' + Math.round((p.confidence || 0) * 100) + '%)'; }).join(', ')
            : 'Confirm diagnosis with a licensed veterinarian.';
        }
      }
    } else {
      if (rcPoultryCard) rcPoultryCard.hidden = true;
      if (rcImg) {
        rcImg.hidden = false;
        rcImg.src = data.image_url ? AgriAPI.media(data.image_url) : imgEl.src;
      }
    }

    var conf = Math.max(0, Math.min(1, Number(data.confidence_score || 0) / 100));
    var pct  = Math.round(conf * 100);
    var valEl = document.getElementById('conf-val');
    if (valEl) valEl.textContent = pct + '%';

    var arc = document.getElementById('conf-arc');
    if (arc) {
      var circ = 2 * Math.PI * 45;
      setTimeout(function () {
        arc.style.strokeDashoffset = circ * (1 - conf);
        arc.style.stroke = urgentVet ? 'var(--critical)' : (isHealthy || conf >= 0.85 ? 'var(--leaf)' : conf >= 0.65 ? 'var(--harvest)' : 'var(--critical)');
      }, 350);
    }

    var guidanceEl = document.getElementById('rc-guidance');
    var guidanceText = '';
    if (guidanceEl) {
      guidanceEl.className = 'rc__guidance';
      if (isPoultry && urgentVet) {
        guidanceEl.classList.add('rc__guidance--low');
        guidanceText = t('p_urgent_banner');
      } else if (isPoultry) {
        guidanceEl.classList.add('rc__guidance--warn');
        guidanceText = t('p_triage_banner', { pct: pct });
      } else if (isHealthy) {
        guidanceEl.classList.add('rc__guidance--good');
        guidanceText = t('guidance_good');
      } else if (conf >= 0.85) {
        guidanceEl.classList.add('rc__guidance--warn');
        guidanceText = t('guidance_high', { pct: pct });
      } else if (conf >= 0.65) {
        guidanceEl.classList.add('rc__guidance--warn');
        guidanceText = t('guidance_med', { pct: pct });
      } else {
        guidanceEl.classList.add('rc__guidance--low');
        guidanceText = t('guidance_low', { pct: pct });
      }
      guidanceEl.textContent = guidanceText;
    }

    var modelEl = document.getElementById('rc-model');
    if (modelEl) modelEl.textContent = 'MODEL ' + (data.ml_model_version || 'v1.0');

    var descText = (data.disease_details || {}).description || 'No description available for this condition.';
    var descEl = document.getElementById('rc-desc');
    if (descEl) descEl.textContent = descText;

    var bioItems = (Array.isArray(rawResp.biosecurity_steps) ? rawResp.biosecurity_steps : []).map(function (step) {
      return { icon: ICON_SHIELD, text: t('p_biosecurity') + ': ' + step };
    });
    var treatmentItems = bioItems.concat(((data.disease_details || {}).treatments || []).flatMap(parseTreatment));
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
        tList.textContent = t('no_treatment');
      }
    }

    if (shareWaBtn) {
      var shareText = buildShareMessage(data, displayName, pct, treatmentItems);
      shareWaBtn.href = 'https://wa.me/?text=' + encodeURIComponent(shareText);
      shareWaBtn.hidden = false;
    }

    lastSpokenSummary = [
      t('spoken_intro') + ': ' + displayName + '.',
      guidanceText,
      treatmentItems.length ? treatmentItems.slice(0, 4).map(function (i) { return i.text; }).join('. ') : descText
    ].filter(Boolean).join(' ');

    var vList = document.getElementById('vendor-result-list');
    if (vList) {
      vList.innerHTML = '';
      (data.recommended_vendors || []).slice(0, 4).forEach(function (item) {
        var v = item.vendor || {};
        var products = Array.isArray(item.matched_products) ? item.matched_products : [];
        var init = (v.name || 'AG').split(/\s+/).filter(Boolean).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
        var firstProductObj = products[0] && products[0].product ? products[0].product : null;
        var firstProduct = firstProductObj ? firstProductObj.name : '';
        var firstProductId = firstProductObj && firstProductObj.id ? firstProductObj.id : '';
        var distHtml = (item.distance_km !== null && item.distance_km !== undefined && item.distance_km !== '')
          ? '<span class="vri__dist">' + esc(t('km_away', { km: Number(item.distance_km).toFixed(1) })) + '</span>'
          : '';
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
          '<div class="vri__loc">' + esc(v.location || '—') + distHtml + '</div></div>' +
          '<div class="vri__actions">' +
          (waUrl ? '<a href="' + esc(waUrl) + '" target="_blank" rel="noopener noreferrer" class="vri__wa" data-track-vendor="' + esc(v.id || '') + '" data-track-product="' + esc(firstProductId) + '" data-track-channel="WHATSAPP">WhatsApp</a>' : '') +
          '<a href="tel:' + esc(v.phone_number || '') + '" class="vri__call" data-track-vendor="' + esc(v.id || '') + '" data-track-product="' + esc(firstProductId) + '" data-track-channel="CALL">' + esc(v.phone_number || 'Call') + '</a>' +
          '</div></div>' + productsHtml + '</div>');
      });
      vList.querySelectorAll('[data-track-vendor]').forEach(function (link) {
        link.addEventListener('click', function () {
          var vendorId = Number(link.dataset.trackVendor);
          if (!vendorId || !AgriAPI.trackInquiry) return;
          var payload = {
            vendor_id: vendorId,
            diagnosis_id: data.id || null,
            channel: link.dataset.trackChannel || 'WHATSAPP',
            source: 'DIAGNOSIS'
          };
          if (link.dataset.trackProduct) payload.product_id = Number(link.dataset.trackProduct);
          AgriAPI.trackInquiry(payload);
        });
      });
      if (!data.recommended_vendors || !data.recommended_vendors.length) {
        vList.innerHTML = '<p style="font-size:var(--small);color:var(--text-3)">' + esc(t('no_vendors')) + '</p>';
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
    if (rec.medicine_name) items.push({ icon: ICON_PILL, text: t('t_use') + ' ' + rec.medicine_name + (rec.dosage ? ' — ' + rec.dosage : '') });
    if (rec.instructions)  items.push({ icon: ICON_LIST, text: rec.instructions });
    if (rec.application_method) items.push({ icon: ICON_DROP, text: t('t_apply') + ': ' + rec.application_method });
    if (rec.frequency)     items.push({ icon: ICON_LIST, text: t('t_freq') + ': ' + rec.frequency });
    if (rec.duration)      items.push({ icon: ICON_LIST, text: t('t_dur') + ': ' + rec.duration });
    if (rec.precautions)   items.push({ icon: ICON_SHIELD, text: t('t_safe') + ': ' + rec.precautions });
    if (rec.prevention)    items.push({ icon: ICON_SHIELD, text: t('t_prev') + ': ' + rec.prevention });
    if (!items.length) Object.entries(rec).forEach(function (p) {
      if (p[1] && typeof p[1] === 'string') items.push({ icon: ICON_DOT, text: p[0] + ': ' + p[1] });
    });
    return items;
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  window.addEventListener('agrigani:langchange', function () {
    stopSpeaking();
    setMode(activeMode);
    renderFarmerOptions(farmerSearch ? farmerSearch.value : '');
    if (lastResultData && rCard && rCard.style.display === 'block') {
      renderResult(lastResultData);
    }
  });

  if (retryBtn) retryBtn.addEventListener('click', function () { if (!farmersReady) loadFarmers(); else submitDiagnosis(); });

  if (newBtn) newBtn.addEventListener('click', function () {
    if (busy) return;
    selectedFile = null;
    lastResultData = null;
    if (shareWaBtn) shareWaBtn.hidden = true;
    chamber.classList.remove('has-image', 'is-active', 'is-scanning');
    imgEl.src = '';
    if (fileInput) fileInput.value = '';
    if (cameraInput) cameraInput.value = '';
    if (statusEl) statusEl.textContent = '';
    if (poultrySymptomsWrap) {
      poultrySymptomsWrap.querySelectorAll('.symptom-chip.is-on').forEach(function (b) { b.classList.remove('is-on'); });
    }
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
