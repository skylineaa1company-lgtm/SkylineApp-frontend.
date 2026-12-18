/* welcome.js — onboarding wizard (Pass 1 · Feature 1) */
(() => {
  'use strict';
  const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';
  const $ = (id) => document.getElementById(id);

  let industry = '';

  async function api(path, body) {
    const res = await fetch(BACKEND_URL + path, {
      method: body ? 'POST' : 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
    if (res.status === 401 || res.status === 403) { location.href = 'Login.html'; throw new Error('auth'); }
    return res.json().catch(() => ({}));
  }

  function save(body) {
    return api('/api/subscription/onboarding', body).catch(() => ({}));
  }

  function renderDots(step, done) {
    $('wkDot1').classList.toggle('on', Boolean(step));
    $('wkDot2').classList.toggle('on', Boolean(step));
    $('wkDot3').classList.toggle('on', Boolean(done));
  }

  async function boot() {
    let me;
    try { me = await api('/api/subscription/me'); } catch (_) { return; }
    if (!me || me.ok !== true) return;
    const ob = me.onboarding || {};
    const chip = $('wkCredits');
    const remaining = me.usage && (me.usage.remaining != null ? me.usage.remaining : (me.usage.creditLimit || 0) - (me.usage.creditsUsed || 0));
    if (chip) {
      chip.hidden = false;
      chip.textContent = `${Number(remaining || 0).toLocaleString()} research credits · ${me.tier || 'free'} plan`;
    }
    if (ob.doneAt) { location.href = 'Home.html'; return; }
    renderDots(ob.step, ob.doneAt);
  }

  document.querySelectorAll('.wk-goal').forEach((btn) => {
    btn.addEventListener('click', () => {
      const goal = btn.dataset.goal;
      document.querySelectorAll('.wk-goal').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      if (goal === 'find_leads') {
        $('wkFindPanel').hidden = false;
        renderDots('choosing', false);
        save({ goal: 'find_leads', step: 'choosing' });
      } else if (goal === 'templates') {
        save({ goal: 'templates', step: 'went', done: true });
        location.href = 'Discover.html?tab=discover';
      } else {
        save({ goal: 'report', step: 'went', done: true });
        location.href = 'Saved.html?guide=1';
      }
    });
  });

  document.querySelectorAll('.wk-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      industry = chip.dataset.industry || '';
      document.querySelectorAll('.wk-chip').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      $('wkFindGo').disabled = !industry;
    });
  });

  $('wkFindGo').addEventListener('click', () => {
    if (!industry) return;
    const country = $('wkCountry').value.trim().slice(0, 60);
    const brief = `${industry} companies${country ? ` in ${country}` : ''} with 50–200 employees that show buying signals`;
    save({ goal: 'find_leads', step: 'search_launched', done: true });
    location.href = `Home.html?q=${encodeURIComponent(brief)}`;
  });

  $('wkSkip').addEventListener('click', () => {
    save({ skipped: true }).finally(() => { location.href = 'Home.html'; });
  });

  boot();
})();
