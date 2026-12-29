(function () {
  'use strict';
  const base = window.AGRIGANI_API_BASE || (['localhost', '127.0.0.1'].includes(location.hostname)
    ? `${location.protocol}//${location.hostname}:8000/api/v1` : '/api/v1');
  const root = new URL(base.replace(/\/$/, '') + '/', location.href);
  const tokenKey = 'agrigani.session';
  function loginUrl() {
    return 'login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search);
  }
  function requireAuth() {
    if (sessionStorage.getItem(tokenKey)) return true;
    location.replace(loginUrl());
    return false;
  }
  function message(data) {
    if (typeof data === 'string') return data;
    if (Array.isArray(data)) return data.map(message).join(' ');
    if (data && typeof data.error === 'string') return data.error;
    if (data && typeof data.detail === 'string') return data.detail;
    return Object.entries(data || {}).map(([key, value]) => `${key}: ${message(value)}`).join(' ');
  }
  async function request(path, options = {}) {
    const url = new URL(path, root);
    if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) throw new Error('Invalid API URL');
    const headers = new Headers(options.headers);
    const token = sessionStorage.getItem(tokenKey);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetch(url, {...options, headers, signal: controller.signal});
      const data = response.status === 204 ? null : await response.json().catch(() => null);
      if (response.status === 401) {
        sessionStorage.removeItem(tokenKey);
        if (!location.pathname.endsWith('/login.html')) location.replace(loginUrl());
      }
      if (!response.ok) throw new Error(message(data) || `Request failed (${response.status})`);
      return data;
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('Request timed out. Check history before retrying a scan.');
      if (error instanceof TypeError) throw new Error('Cannot reach the server. Check your connection and try again.');
      throw error;
    } finally { clearTimeout(timer); }
  }
  async function list(path) {
    const rows = [];
    while (path) {
      const page = await request(path);
      rows.push(...(Array.isArray(page) ? page : page.results));
      path = Array.isArray(page) ? null : page.next;
    }
    return rows;
  }
  function json(path, data, method = 'POST') {
    return request(path, {method, headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data)});
  }
  function media(path) {
    const url = new URL(path || '', root.origin);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  }
  function trackInquiry(payload) {
    try {
      const url = new URL('inquiries/', root);
      const headers = new Headers({'Content-Type': 'application/json'});
      const token = sessionStorage.getItem(tokenKey);
      if (token) headers.set('Authorization', `Bearer ${token}`);
      fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload || {}),
        keepalive: true
      }).catch(() => {});
    } catch (_) {}
  }
  window.AgriAPI = {request, list, json, requireAuth, media, trackInquiry,
    setSession: session => { sessionStorage.setItem(tokenKey, session.token); }};
  const nav = document.getElementById('nav-links');
  if (nav) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.className = 'nav__link';
    link.href = 'login.html';
    link.textContent = sessionStorage.getItem(tokenKey) ? 'Sign out' : 'Sign in';
    if (sessionStorage.getItem(tokenKey)) link.addEventListener('click', () => sessionStorage.removeItem(tokenKey));
    item.append(link); nav.append(item);
  }
})();
