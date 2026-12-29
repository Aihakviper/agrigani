(function () {
  'use strict';
  const form = document.getElementById('account-form');
  const error = document.getElementById('account-error');
  const button = form.querySelector('button[type="submit"]');
  const toggle = document.getElementById('account-toggle');
  const pwToggle = document.getElementById('password-toggle');
  let register = false;
  if (pwToggle) {
    pwToggle.addEventListener('click', () => {
      const showing = form.elements.password.type === 'text';
      form.elements.password.type = showing ? 'password' : 'text';
      pwToggle.textContent = showing ? 'Show' : 'Hide';
    });
  }
  toggle.addEventListener('click', () => {
    register = !register;
    button.textContent = register ? 'Create account' : 'Sign in';
    toggle.textContent = register ? 'Already registered? Sign in' : 'New here? Create an account';
    document.getElementById('account-title').textContent = button.textContent;
    form.elements.password.autocomplete = register ? 'new-password' : 'current-password';
    error.textContent = '';
  });
  form.addEventListener('submit', async event => {
    event.preventDefault(); button.disabled = true; error.textContent = '';
    try {
      const session = await AgriAPI.json(`auth/${register ? 'register' : 'login'}/`, {
        username: form.elements.username.value.trim(), password: form.elements.password.value
      });
      AgriAPI.setSession(session);
      const next = new URLSearchParams(location.search).get('next') || 'diagnose.html';
      location.href = /^(diagnose|history)\.html(\?[^#]*)?$/.test(next) ? next : 'diagnose.html';
    } catch (err) { error.textContent = err.message; }
    finally { button.disabled = false; }
  });
})();
