/* ResultsV2.js — Skyline AI Results page (Area A + Area B paginated) */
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
  };

  let query = null;

  // Area A state
  let currentPageA = 0;
  let totalA = 0;
  let hasMoreA = false;
  let loadingA = false;
  const cacheA = {};

  // Area B state
  let currentPageB = 0;
  let totalB = 0;
  let hasMoreB = false;
  let loadingB = false;
  const cacheB = {};

  /* Helpers */
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const initials = n => String(n).trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';
  const gradClass = (name) => {
    const s = String(name || '?').trim() || '?';
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return `avatar-g${(h % 41) + 1}`;
  };

  function setThinking(on) {
    if (el.thinkingCard) el.thinkingCard.hidden = !on;
    if (on && el.freshPlaceholder) el.freshPlaceholder.hidden = false;
    if (on && el.resultsList) el.resultsList.hidden = true;
    if (on && el.loadMoreContainer) el.loadMoreContainer.hidden = true;
  }
  function hideThinking() {
    if (el.thinkingCard) el.thinkingCard.hidden = true;
    if (el.freshPlaceholder) el.freshPlaceholder.hidden = true;
  }
  function showError(msg) {
    hideThinking();
    if (el.resultsList) el.resultsList.hidden = true;
    if (el.loadMoreContainer) el.loadMoreContainer.hidden = true;
    if (el.failedCard) {
      el.failedCard.hidden = false;
      if (el.failedText) el.failedText.textContent = msg || 'Error';
    }
  }

  function cardHTML(c) {
    const name = c.companyName || c.name || 'Unknown Company';
    const industry = c.industry || '';
    const location = c.location || '';
    const desc = c.companyInformation || c.description || 'No description.';
    const size = c.companySize || '';
    const email = c.email || '';
    const predicted = c.emailStatus === 'predicted';
    return `<article class="company">
      <div class="company-logo ${gradClass(name)}">${esc(initials(name))}</div>
      <div class="company-body">
        <h3 class="company-name">${esc(name)}</h3>
        <div class="company-meta">
          ${industry ? `<span class="meta">${esc(industry)}</span>` : ''}
          ${location ? `<span class="meta">${esc(location)}</span>` : ''}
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

  /* ─────── Area A: fresh search results ─────── */
  function updatePaginationA() {
    if (!el.loadMoreContainer || !el.paginationCounter) return;
    const shown = el.resultsList ? el.resultsList.children.length : 0;
    if (!hasMoreA || shown === 0) {
      el.loadMoreContainer.hidden = true;
    } else {
      el.loadMoreContainer.hidden = false;
      el.paginationCounter.innerHTML = `Showing <strong>${shown}</strong> of <strong>${totalA}</strong>`;
    }
  }

  async function fetchPageA(page) {
    const url = `${API_BASE}/api/search/leads/paginated?q=${encodeURIComponent(query)}&page=${page}&pageSize=${PAGE_SIZE}`;
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  function appendA(companies) {
    if (!companies.length) return;
    const startIdx = el.resultsList.children.length;
    companies.forEach((c, i) => { cacheA[startIdx + i] = c; });
    el.resultsList.insertAdjacentHTML('beforeend', companies.map(cardHTML).join(''));
    el.resultsList.hidden = false;
    bindDetailBtns(el.resultsList, cacheA);
  }

  async function loadFirstPageA() {
    const data = await fetchPageA(1);
    currentPageA = 1;
    totalA = data.total || 0;
    hasMoreA = !!data.hasMore;
    el.resultsList.innerHTML = '';
    appendA(Array.isArray(data.companies) ? data.companies : []);
    updatePaginationA();
    return el.resultsList.children.length > 0;
  }

  async function loadMoreA() {
    if (loadingA || !hasMoreA) return;
    loadingA = true;
    if (el.loadMoreBtn) el.loadMoreBtn.disabled = true;
    try {
      const next = currentPageA + 1;
      const data = await fetchPageA(next);
      currentPageA = next;
      totalA = data.total ?? totalA;
      hasMoreA = !!data.hasMore;
      appendA(Array.isArray(data.companies) ? data.companies : []);
      updatePaginationA();
    } catch (err) {
      console.error('[loadMoreA]', err);
      showError('Could not load more companies.');
    } finally {
      loadingA = false;
      if (el.loadMoreBtn) el.loadMoreBtn.disabled = false;
    }
  }

  /* ─────── Area B: recent history (paginated) ─────── */
  function historyRowHTML(c, idx) {
    const name = c.companyName || c.name || 'Unknown Company';
    const location = c.location || '';
    return `<article class="saved-company-row" data-idx="${idx}">
      <div class="saved-company-top">
        <div class="saved-company-avatar ${gradClass(name)}">${esc(initials(name))}</div>
        <div class="saved-company-body">
          <div class="saved-company-name">${esc(name)}</div>
          ${c._sourceQuery ? `<div class="saved-company-query">${esc(c._sourceQuery)}</div>` : ''}
          ${location ? `<div class="saved-company-location">${esc(location)}</div>` : ''}
        </div>
      </div>
    </article>`;
  }

  async function fetchPageB(page) {
    const url = `${API_BASE}/api/leads/history-paginated?page=${page}&pageSize=${PAGE_SIZE}`;
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  function appendB(companies) {
    if (!companies.length) return;
    const startIdx = el.recentList.children.length;
    companies.forEach((c, i) => { cacheB[startIdx + i] = c; });
    el.recentList.insertAdjacentHTML('beforeend', companies.map(historyRowHTML).join(''));
    bindDetailBtns(el.recentList, cacheB);
  }

  async function loadFirstPageB() {
    const data = await fetchPageB(1);
    currentPageB = 1;
    totalB = data.total || 0;
    hasMoreB = !!data.hasMore;
    el.recentList.innerHTML = '';
    appendB(Array.isArray(data.companies) ? data.companies : []);
    updatePaginationB();
    return el.recentList.children.length > 0;
  }

  async function loadMoreB() {
    if (loadingB || !hasMoreB) return;
    loadingB = true;
    if (el.loadMoreHistoryBtn) el.loadMoreHistoryBtn.disabled = true;
    try {
      const next = currentPageB + 1;
      const data = await fetchPageB(next);
      currentPageB = next;
      totalB = data.total ?? totalB;
      hasMoreB = !!data.hasMore;
      appendB(Array.isArray(data.companies) ? data.companies : []);
      updatePaginationB();
    } catch (err) {
      console.error('[loadMoreB]', err);
    } finally {
      loadingB = false;
      if (el.loadMoreHistoryBtn) el.loadMoreHistoryBtn.disabled = false;
    }
  }

  function updatePaginationB() {
    const shown = el.recentList ? el.recentList.children.length : 0;
    let footer = document.getElementById('historyLoadMoreContainer');
    if (!footer) {
      footer = document.createElement('div');
      footer.id = 'historyLoadMoreContainer';
      footer.className = 'pagination-footer';
      footer.innerHTML = `
        <div id="historyPaginationCounter" class="pagination-counter"></div>
        <button id="loadMoreHistoryBtn" class="load-more-bar" type="button">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
          Load more companies
        </button>`;
      el.recentList.parentElement.appendChild(footer);
      document.getElementById('loadMoreHistoryBtn').addEventListener('click', loadMoreB);
    }
    el.loadMoreHistoryBtn = document.getElementById('loadMoreHistoryBtn');
    const counter = document.getElementById('historyPaginationCounter');
    if (!hasMoreB || shown === 0) {
      footer.hidden = true;
    } else {
      footer.hidden = false;
      if (counter) counter.innerHTML = `Showing <strong>${shown}</strong> of <strong>${totalB}</strong>`;
    }
  }

  /* ─────── Shared detail modal ─────── */
  function bindDetailBtns(container, cache) {
    container.querySelectorAll('.view-details-btn:not([data-attached])').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const card = e.target.closest('.company, .saved-company-row');
        const idx = Array.from(container.children).indexOf(card);
        if (cache[idx]) openModal(cache[idx]);
      });
      btn.dataset.attached = 'true';
    });
  }

  function openModal(c) {
    const name = c.companyName || c.name || 'Unknown Company';
    const desc = c.companyInformation || c.description || 'No description.';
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
            <div class="company-modal-avatar ${gradClass(name)}">${esc(initials(name))}</div>
            <div class="company-modal-headtext"><h2>${esc(name)}</h2></div>
          </div>
          <div class="company-modal-section"><div class="company-modal-label">Description</div><p class="company-modal-desc">${esc(desc)}</p></div>
          <div class="company-modal-grid">
            <div class="company-modal-section"><div class="company-modal-label">Industry</div><div class="company-modal-value">${esc(industry)}</div></div>
            <div class="company-modal-section"><div class="company-modal-label">Location</div><div class="company-modal-value">${esc(location)}</div></div>
            <div class="company-modal-section"><div class="company-modal-label">Size</div><div class="company-modal-value">${esc(size)}</div></div>
            <div class="company-modal-section"><div class="company-modal-label">Email</div><div class="company-modal-value">${esc(email)}</div></div>
            <div class="company-modal-section"><div class="company-modal-label">Phone</div><div class="company-modal-value">${esc(phone)}</div></div>
            <div class="company-modal-section"><div class="company-modal-label">Website</div><div class="company-modal-value"><a href="${esc(website.startsWith('http') ? website : 'https://' + website)}" target="_blank">${esc(website)}</a></div></div>
          </div>
        </div>
      </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
    const overlay = document.getElementById('companyModalOverlay');
    const close = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    overlay.querySelector('.company-modal-close').addEventListener('click', close);
  }

  /* ─────── Stream search ─────── */
  async function runStream(q) {
    const res = await fetch(`${API_BASE}/api/search/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
      credentials: 'include',
      body: JSON.stringify({ q }),
    });
    if (!res.ok) throw new Error('stream failed');
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) !== -1) {
        const frame = buf.slice(0, i);
        buf = buf.slice(i + 2);
        let event = 'message'; const data = [];
        frame.split('\n').forEach(l => {
          if (l.startsWith('event:')) event = l.slice(6).trim();
          else if (l.startsWith('data:')) data.push(l.slice(5).trim());
        });
        if (event === 'research_completed') return true;
        if (event === 'error') {
          try { showError(JSON.parse(data.join('\n')).message); } catch {}
          return false;
        }
      }
    }
    return false;
  }

  /* ─────── Boot ─────── */
  async function boot() {
    const params = new URLSearchParams(location.search);
    query = (params.get('q') || '').trim() || null;

    // Area B always loads, paginated
    try { await loadFirstPageB(); } catch (e) { console.warn('[B]', e); }

    if (!query) {
      // No search: show placeholder in Area A, keep B visible
      hideThinking();
      if (el.resultsList) el.resultsList.hidden = true;
      if (el.loadMoreContainer) el.loadMoreContainer.hidden = true;
      if (el.freshPlaceholder) el.freshPlaceholder.hidden = false;
      if (el.thinkingCard) el.thinkingCard.hidden = true;
      return;
    }

    // With search: try Area A page 1
    try {
      const has = await loadFirstPageA();
      if (has) { hideThinking(); return; }
    } catch (err) {
      console.warn('[A]', err);
    }

    // Otherwise run stream then reload A + B
    setThinking(true);
    try {
      const ok = await runStream(query);
      if (ok) {
        await loadFirstPageB();
        const has = await loadFirstPageA();
        hideThinking();
        if (!has) showError('No companies found.');
      } else {
        showError('Research failed.');
      }
    } catch (err) {
      console.error(err);
      showError('Network error.');
    }
  }

  if (el.loadMoreBtn) el.loadMoreBtn.addEventListener('click', loadMoreA);
  if (el.retryBtn) el.retryBtn.addEventListener('click', () => boot());

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
