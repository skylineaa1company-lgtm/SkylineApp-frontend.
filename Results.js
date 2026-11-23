/* Results.js — Skyline AI Results page */
(() => {
  'use strict';
  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const PAGE_SIZE = 10;
  
  const el = {
    thinkingCard: document.getElementById('thinkingCard'),
    freshPlaceholder: document.getElementById('freshResultsPlaceholder'),
    resultsList: document.getElementById('resultsList'),
    loadMoreContainer: document.getElementById('loadMoreContainer'),
    loadMoreBtn: document.getElementById('loadMoreBtn'),
    paginationCounter: document.getElementById('paginationCounter'),
    failedCard: document.getElementById('failedCard'),
    failedText: document.getElementById('failedText'),
    retryBtn: document.getElementById('retryBtn'),
    recentList: document.getElementById('recentList'),
    queryLine: document.getElementById('queryLine'),
  };

  let currentParams = null;
  let allFreshCompanies = []; 
  let visibleCount = 0;       
  let savedCompanyIds = new Set();
  let isSearching = false;

  /* ---------- Helpers ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const initials = n => String(n).trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';
  
  const avatarGradientClass = (name) => {
    const s = String(name || '').trim() || '?';
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return `avatar-g${(h % 41) + 1}`;
  };

  function readParamsFromURL() {
    const p = new URLSearchParams(location.search);
    const q = (p.get('q') || '').trim();
    if (!q) return { q: null };
    return { q };
  }

  /* ---------- UI States ---------- */
  function showThinking() {
    isSearching = true;
    if(el.thinkingCard) el.thinkingCard.hidden = false;
    if(el.freshPlaceholder) el.freshPlaceholder.hidden = false;
    if(el.resultsList) el.resultsList.hidden = true;
    if(el.loadMoreContainer) el.loadMoreContainer.hidden = true;
    if(el.failedCard) el.failedCard.hidden = true;
  }

  function showError(msg) {
    isSearching = false;
    if(el.thinkingCard) el.thinkingCard.hidden = true;
    if(el.freshPlaceholder) el.freshPlaceholder.hidden = true;
    if(el.resultsList) el.resultsList.hidden = true;
    if(el.loadMoreContainer) el.loadMoreContainer.hidden = true;
    if(el.failedCard) {
      el.failedCard.hidden = false;
      if(el.failedText) el.failedText.textContent = msg || 'An error occurred';
    }
  }

  function showExistingResults(companies) {
    isSearching = false;
    if(el.thinkingCard) el.thinkingCard.hidden = true;
    if(el.freshPlaceholder) el.freshPlaceholder.hidden = true;
    if(el.failedCard) el.failedCard.hidden = true;
    
    if (!companies || companies.length === 0) {
      if(el.resultsList) el.resultsList.hidden = true;
      return;
    }

    // ✅ FIX 2: STRICT RESET
    allFreshCompanies = companies;
    visibleCount = 0;
    el.resultsList.innerHTML = ''; 
    el.resultsList.hidden = false;
    
    renderNextBatch();
  }

  /* ---------- Renderers ---------- */
  
  function createCompanyCard(c) {
    const name = c.companyName || c.name || 'Unknown Company';
    const industry = c.industry || '';
    const location = c.location || '';
    const desc = c.companyInformation || c.description || 'No description available.';
    const size = c.companySize || '';
    const domain = c.domain || c.officialWebsite || '';
    const email = c.email || '';
    const predicted = c.emailStatus === 'predicted';
    const grad = avatarGradientClass(name);

    return `<article class="company">
      <div class="company-logo ${grad}">${esc(initials(name))}</div>
      <div class="company-body">
        <h3 class="company-name">${esc(name)}</h3>
        <div class="company-meta">
          ${industry ? `<span class="meta">${esc(industry)}</span>` : ''}
          ${location ? `<span class="meta meta-with-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>${esc(location)}</span>` : ''}
          ${size ? `<span class="meta">${esc(size)}</span>` : ''}
        </div>
        <p class="company-desc">${esc(desc)}</p>
        <div class="company-foot">
          ${email ? `<span class="company-size${predicted ? ' is-predicted' : ''}">${esc(email)}${predicted ? ' (predicted)' : ''}</span>` : ''}
          <button class="view-details-btn" type="button">View details</button>
        </div>
      </div>
    </article>`;
  }

  function renderHistoryRow(lead, idx) {
    if (!lead || !lead.companies || lead.companies.length === 0) return '';
    const c = lead.companies[0]; 
    const name = c.companyName || c.name || 'Unknown Company';
    const location = c.location || '';
    const gradCls = avatarGradientClass(name);
    
    return `
      <article class="saved-company-row" data-idx="${idx}">
        <div class="saved-company-top">
          <div class="saved-company-avatar ${gradCls}">${esc(initials(name))}</div>
          <div class="saved-company-body">
            <div class="saved-company-name">${esc(name)}</div>
            ${lead.query ? `<div class="saved-company-query">${esc(lead.query)}</div>` : ''}
            ${location ? `<div class="saved-company-location"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>${esc(location)}</div>` : ''}
          </div>
        </div>
        <div class="company-action-bar">
          <button class="action-btn action-open" type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            Open results
          </button>
        </div>
      </article>`;
  }

  /* ---------- Pagination Logic ---------- */

  function updatePaginationUI() {
    if (!el.loadMoreContainer || !el.paginationCounter) return;
    
    const total = allFreshCompanies.length;
    
    if (visibleCount >= total) {
      el.loadMoreContainer.hidden = true;
    } else {
      el.loadMoreContainer.hidden = false;
      el.paginationCounter.innerHTML = `Showing <strong>${visibleCount}</strong> of <strong>${total}</strong>`;
    }
  }

  function renderNextBatch() {
    if (!allFreshCompanies.length) return;
    
    // ✅ FIX 2: STRICT SLICE
    const nextBatch = allFreshCompanies.slice(visibleCount, visibleCount + PAGE_SIZE);
    visibleCount += nextBatch.length;
    
    el.resultsList.insertAdjacentHTML('beforeend', nextBatch.map(c => createCompanyCard(c)).join(''));
    
    // Attach listeners to new buttons
    const newButtons = el.resultsList.querySelectorAll('.view-details-btn:not([data-attached])');
    newButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const card = e.target.closest('.company');
        const index = Array.from(el.resultsList.children).indexOf(card);
        if (allFreshCompanies[index]) openCompanyModal(allFreshCompanies[index]);
      });
      btn.dataset.attached = 'true';
    });

    updatePaginationUI();
  }

  /* ---------- Modal Logic ---------- */
  function openCompanyModal(c) {
    const name = c.companyName || c.name || 'Unknown Company';
    const desc = c.companyInformation || c.description || 'No description available.';
    const industry = c.industry || 'Not found';
    const location = c.location || 'Not found';
    const size = c.companySize || 'Not found';
    const email = c.email || 'Not found';
    const phone = c.phoneNumber || 'Not found';
    const website = c.officialWebsite || c.domain || 'Not found';
    
    const html = `
      <div class="company-modal-overlay" id="companyModalOverlay">
        <div class="company-modal-card" role="dialog" aria-modal="true">
          <button class="company-modal-close" type="button" aria-label="Close">&times;</button>
          <div class="company-modal-head">
            <div class="company-modal-avatar ${avatarGradientClass(name)}">${esc(initials(name))}</div>
            <div class="company-modal-headtext">
              <h2>${esc(name)}</h2>
            </div>
          </div
