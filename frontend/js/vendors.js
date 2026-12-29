/* ═══════════════════════════════════════════════════════════
   VENDORS.JS — Live verified vendors from /api/v1/vendors/
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const grid = document.getElementById('vendors-grid');
  const countEl = document.getElementById('vendors-count');
  const statusEl = document.getElementById('vendors-status');
  const retryBtn = document.getElementById('vendors-retry');
  const typeList = document.getElementById('vendor-type-filters');
  const stateList = document.getElementById('vendor-state-filters');
  const deliveryCheck = document.getElementById('filter-delivery');
  const deliveryCount = document.getElementById('delivery-count');
  const clearBtn = document.getElementById('clear-filters');
  const sortSelect = document.getElementById('vendor-sort');

  if (!grid) return;

  const VENDOR_TYPES = {
    AGRO_DEALER: 'Agro-dealer',
    VET_CLINIC: 'Veterinary clinic',
    PHARMACY: 'Agricultural pharmacy'
  };

  const REGION_NAMES = {
    'NG-AB': 'Abia', 'NG-AD': 'Adamawa', 'NG-AK': 'Akwa Ibom', 'NG-AN': 'Anambra',
    'NG-BA': 'Bauchi', 'NG-BY': 'Bayelsa', 'NG-BE': 'Benue', 'NG-BO': 'Borno',
    'NG-CR': 'Cross River', 'NG-DE': 'Delta', 'NG-EB': 'Ebonyi', 'NG-ED': 'Edo',
    'NG-EK': 'Ekiti', 'NG-EN': 'Enugu', 'NG-FC': 'FCT Abuja', 'NG-GO': 'Gombe',
    'NG-IM': 'Imo', 'NG-JI': 'Jigawa', 'NG-KD': 'Kaduna', 'NG-KN': 'Kano',
    'NG-KT': 'Katsina', 'NG-KE': 'Kebbi', 'NG-KO': 'Kogi', 'NG-KW': 'Kwara',
    'NG-LA': 'Lagos', 'NG-NA': 'Nasarawa', 'NG-NI': 'Niger', 'NG-OG': 'Ogun',
    'NG-ON': 'Ondo', 'NG-OS': 'Osun', 'NG-OY': 'Oyo', 'NG-PL': 'Plateau',
    'NG-RI': 'Rivers', 'NG-SO': 'Sokoto', 'NG-TA': 'Taraba', 'NG-YO': 'Yobe',
    'NG-ZA': 'Zamfara'
  };

  const PIN_KEYWORDS = {
    kano: ['NG-KN', 'kano'],
    kaduna: ['NG-KD', 'kaduna'],
    abuja: ['NG-FC', 'abuja', 'wuse'],
    lagos: ['NG-LA', 'lagos'],
    ibadan: ['NG-OY', 'ibadan', 'oyo'],
    onitsha: ['NG-AN', 'onitsha', 'anambra'],
    jos: ['NG-PL', 'jos', 'plateau'],
    maiduguri: ['NG-BO', 'maiduguri', 'borno']
  };

  const ICON_PIN = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--leaf)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>';
  const ICON_PHONE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--leaf)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.7 12.7 19.79 19.79 0 0 1 1.63 4.03 2 2 0 0 1 3.61 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.07 6.07l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';
  const ICON_STOCK = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--leaf)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';

  let vendors = [];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function regionLabel(code) {
    return REGION_NAMES[code] || code || 'Other';
  }

  function vendorTypeLabel(type) {
    return VENDOR_TYPES[type] || (type || 'Supplier').replace(/_/g, ' ');
  }

  function hasDelivery(vendor) {
    return Array.isArray(vendor.inventory) && vendor.inventory.some(item => item.offers_delivery);
  }

  function makeDetailRow(iconHtml, text) {
    const row = el('div', 'vc__detail');
    const iconWrap = el('div', 'vc__detail-icon');
    iconWrap.innerHTML = iconHtml;
    row.append(iconWrap, document.createTextNode(text));
    return row;
  }

  function directionsUrl(vendor) {
    const hasCoords = vendor.latitude !== null && vendor.latitude !== undefined
      && vendor.longitude !== null && vendor.longitude !== undefined
      && vendor.latitude !== '' && vendor.longitude !== '';
    const query = hasCoords
      ? `${vendor.latitude},${vendor.longitude}`
      : [vendor.address, vendor.location].filter(Boolean).join(', ');
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query || vendor.name || 'Nigeria');
  }

  function buildCard(vendor) {
    const card = el('div', 'vendor-card tilt-card');
    card.dataset.region = vendor.region_code || '';
    card.dataset.location = (vendor.location || '').toLowerCase();

    const head = el('div', 'vc__head');
    head.append(el('div', 'vc__type', vendorTypeLabel(vendor.vendor_type)));
    head.append(el('div', 'vc__name', vendor.name || 'Verified Vendor'));

    const initials = (vendor.name || 'AG')
      .split(/\s+/)
      .filter(Boolean)
      .map(w => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    const avatar = el('div', 'vc__avatar', initials || 'AG');
    avatar.setAttribute('aria-hidden', 'true');
    head.append(avatar);

    const body = el('div', 'vc__body');
    const locationParts = [vendor.location, vendor.address].filter(Boolean);
    body.append(makeDetailRow(ICON_PIN, locationParts.join(' · ') || regionLabel(vendor.region_code)));
    body.append(makeDetailRow(ICON_PHONE, vendor.phone_number || 'Contact unavailable'));

    const inventory = Array.isArray(vendor.inventory) ? vendor.inventory : [];
    const productNames = inventory
      .map(item => item.product && item.product.name)
      .filter(Boolean);
    const uniqueProducts = [...new Set(productNames)];
    let stockText = 'Verified regional supplier';
    if (uniqueProducts.length) {
      const preview = uniqueProducts.slice(0, 3).join(', ');
      const suffix = uniqueProducts.length > 3 ? ` (+${uniqueProducts.length - 3} more)` : '';
      stockText = `${preview}${suffix}${hasDelivery(vendor) ? ' · Delivery available' : ''}`;
    }
    body.append(makeDetailRow(ICON_STOCK, stockText));

    if (vendor.rating !== null && vendor.rating !== undefined && vendor.rating !== '') {
      body.append(el('div', 'vc__rating', `Rating ${Number(vendor.rating).toFixed(1)} / 5.0`));
    }

    const foot = el('div', 'vc__foot');
    function bindTrack(link, channel) {
      link.addEventListener('click', () => {
        if (vendor.id && window.AgriAPI && AgriAPI.trackInquiry) {
          AgriAPI.trackInquiry({ vendor_id: vendor.id, channel, source: 'DIRECTORY' });
        }
      });
    }
    if (vendor.phone_number) {
      const callLink = el('a', 'btn btn--primary btn--sm', 'Call now');
      callLink.href = 'tel:' + vendor.phone_number;
      bindTrack(callLink, 'CALL');
      foot.append(callLink);

      let digits = String(vendor.phone_number).replace(/\D+/g, '');
      if (digits.startsWith('0') && digits.length === 11) digits = '234' + digits.slice(1);
      else if (digits.length === 10) digits = '234' + digits;
      if (digits) {
        const waLink = el('a', 'btn btn--wa btn--sm', 'WhatsApp');
        waLink.href = 'https://wa.me/' + digits + '?text=' + encodeURIComponent(
          `Hello ${vendor.name || ''}, I found your shop on AgriGani and need crop treatment supplies.`
        );
        waLink.target = '_blank';
        waLink.rel = 'noopener noreferrer';
        bindTrack(waLink, 'WHATSAPP');
        foot.append(waLink);
      }
    }
    const dirLink = el('a', 'btn btn--ghost btn--sm', 'Directions');
    dirLink.href = directionsUrl(vendor);
    dirLink.target = '_blank';
    dirLink.rel = 'noopener noreferrer';
    bindTrack(dirLink, 'DIRECTIONS');
    foot.append(dirLink);

    card.append(head, body, foot);
    return card;
  }

  function renderFilterGroup(container, options, name) {
    if (!container) return;
    container.replaceChildren();
    options.forEach(opt => {
      const li = el('li');
      const label = el('label', 'filter-opt');
      const checkbox = el('input');
      checkbox.type = 'checkbox';
      checkbox.name = name;
      checkbox.value = opt.value;
      checkbox.addEventListener('change', renderGrid);

      label.append(
        checkbox,
        el('span', 'filter-opt__name', opt.label),
        el('span', 'filter-opt__count', String(opt.count))
      );
      li.append(label);
      container.append(li);
    });
  }

  function populateFilters() {
    const typeCounts = new Map();
    const stateCounts = new Map();
    let deliveries = 0;

    vendors.forEach(vendor => {
      const type = vendor.vendor_type || 'OTHER';
      typeCounts.set(type, (typeCounts.get(type) || 0) + 1);
      const region = vendor.region_code || '';
      if (region) stateCounts.set(region, (stateCounts.get(region) || 0) + 1);
      if (hasDelivery(vendor)) deliveries++;
    });

    renderFilterGroup(
      typeList,
      [...typeCounts.entries()].map(([value, count]) => ({
        value,
        label: vendorTypeLabel(value),
        count
      })),
      'vendor-type'
    );

    renderFilterGroup(
      stateList,
      [...stateCounts.entries()]
        .sort((a, b) => regionLabel(a[0]).localeCompare(regionLabel(b[0])))
        .map(([value, count]) => ({
          value,
          label: regionLabel(value),
          count
        })),
      'vendor-state'
    );

    if (deliveryCount) deliveryCount.textContent = String(deliveries);
  }

  function checkedValues(container) {
    if (!container) return [];
    return [...container.querySelectorAll('input[type="checkbox"]:checked')].map(cb => cb.value);
  }

  function sortVendors(list) {
    const mode = sortSelect ? sortSelect.value : 'rating';
    const copy = [...list];
    if (mode === 'name') {
      copy.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (mode === 'region') {
      copy.sort((a, b) => regionLabel(a.region_code).localeCompare(regionLabel(b.region_code)));
    } else {
      copy.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    }
    return copy;
  }

  function renderGrid() {
    const types = checkedValues(typeList);
    const states = checkedValues(stateList);
    const deliveryOnly = Boolean(deliveryCheck && deliveryCheck.checked);

    const filtered = sortVendors(vendors.filter(vendor => {
      const typeOk = !types.length || types.includes(vendor.vendor_type);
      const stateOk = !states.length || states.includes(vendor.region_code);
      const deliveryOk = !deliveryOnly || hasDelivery(vendor);
      return typeOk && stateOk && deliveryOk;
    }));

    grid.replaceChildren(...filtered.map(buildCard));

    if (countEl) {
      countEl.replaceChildren(
        document.createTextNode('Showing '),
        el('strong', '', String(filtered.length)),
        document.createTextNode(` of ${vendors.length} verified vendors`)
      );
    }
    if (statusEl) {
      statusEl.textContent = vendors.length && !filtered.length
        ? 'No vendors match the selected filters.'
        : '';
    }
  }

  async function load() {
    if (retryBtn) retryBtn.hidden = true;
    if (statusEl) statusEl.textContent = 'Loading verified vendors…';
    if (countEl) countEl.textContent = 'Loading verified vendors…';

    try {
      vendors = await AgriAPI.list('vendors/');
      populateFilters();
      renderGrid();
      if (!vendors.length && statusEl) {
        statusEl.textContent = 'No verified vendors are listed yet.';
      }
    } catch (err) {
      if (statusEl) statusEl.textContent = err.message;
      if (countEl) countEl.textContent = 'Could not load vendors';
      if (retryBtn) retryBtn.hidden = false;
    }
  }

  if (deliveryCheck) deliveryCheck.addEventListener('change', renderGrid);
  if (sortSelect) sortSelect.addEventListener('change', renderGrid);
  if (retryBtn) retryBtn.addEventListener('click', load);

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      document.querySelectorAll('.vendor-sidebar input[type="checkbox"]')
        .forEach(cb => { cb.checked = false; });
      renderGrid();
    });
  }

  function highlightState(pinKey) {
    const keywords = PIN_KEYWORDS[pinKey] || [];
    if (!keywords.length) return;
    const cards = grid.querySelectorAll('.vendor-card');
    cards.forEach(card => {
      const region = card.dataset.region || '';
      const loc = card.dataset.location || '';
      const match = keywords.some(k => region === k || loc.includes(k));
      if (match) {
        card.style.transition = 'border-color 0.25s, box-shadow 0.25s, transform 0.25s var(--ease-spring)';
        card.style.borderColor = 'rgba(200,120,32,0.6)';
        card.style.boxShadow = '0 0 28px rgba(200,120,32,0.18)';
        card.style.transform = 'translateY(-4px)';
      } else {
        card.style.transition = 'opacity 0.25s';
        card.style.opacity = '0.4';
      }
    });
  }

  function clearHighlight() {
    grid.querySelectorAll('.vendor-card').forEach(card => {
      card.style.borderColor = '';
      card.style.boxShadow = '';
      card.style.transform = '';
      card.style.opacity = '';
    });
  }

  const pins = document.querySelectorAll('[data-vendor]');
  pins.forEach(pin => {
    const dot = pin.querySelector('.map-pin-dot');
    const state = pin.dataset.vendor;

    pin.addEventListener('mouseenter', () => {
      if (dot) {
        dot.style.transition = 'r 0.2s, filter 0.2s';
        dot.setAttribute('r', '8');
        dot.style.filter = 'drop-shadow(0 0 12px rgba(200,120,32,1))';
      }
      if (window.setCursorState) window.setCursorState('hover');
      highlightState(state);
    });

    pin.addEventListener('mouseleave', () => {
      if (dot) {
        dot.setAttribute('r', '5');
        dot.style.filter = '';
      }
      if (window.setCursorState) window.setCursorState('');
      clearHighlight();
    });
  });

  if (!window.matchMedia('(prefers-reduced-motion:reduce)').matches) {
    pins.forEach((g, i) => {
      g.style.opacity = '0';
      setTimeout(() => {
        g.style.transition = 'opacity 0.6s ease';
        g.style.opacity = '1';
      }, 400 + i * 120);
    });
  }

  load();
})();
