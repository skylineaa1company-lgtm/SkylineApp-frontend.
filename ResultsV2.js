/* ResultsV2.js — Skyline AI Results page (clean rewrite, backend pagination) */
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
  let currentPage = 0;
  let totalCompanies = 0;
  let hasMore = false;
  let loading = false;
  const companyCache = {}; // domIndex -> company object

  /* Helpers */
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const initials = n => String(n).trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';
  const gradClass = (name) => {
    const s = String(name || '?').trim() || '?';
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return `avatar-g${(h % 41) + 1}`;
  };

  /* UI state */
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

  /* Card */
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

  function historyRowHTML(lead, idx) {
    if (!lead?.companies?.length) return '';
    const c = lead.companies[0];
    const name = c.companyName || c.name || 'Unknown Company';
    const location = c.location || '';
    return `<article class="saved-company-row" data-idx="${idx}">
      <div class="saved-company-top">
        <div class="saved-company-avatar ${gradClass(name)}">${esc(initials(name))}</div>
        <div class="saved-company-body">
          <div class="saved-company-name">${esc(name)}</div>
          ${lead.query ? `<div class="saved-company-query">${esc(lead.query)}</div>` : ''}
          ${location ? `<div class="saved-company-location">${esc(location)}</div>` : ''}
        </div>
      </div>
    </article>`;
  }

  /* Pagination UI */
  function updatePaginationUI() {
    if (!el.loadMoreContainer || !el.paginationCounter) return;
    const shown = el.resultsList ? el.resultsList.children.length : 0;
    if (!hasMore || shown === 0) {
      el.loadMoreContainer.hidden = true;
    } else {
      el.loadMoreContainer.hidden = false;
      el.paginationCounter.innerHTML = `Showing <strong>${shown}</strong> of <strong>${totalCompanies}</strong>`;
    }
  }

  /* Fetch one page */
  async function fetchPage(page) {
    const url = `${API_BASE}/api/search/leads/paginated?q=${encodeURIComponent(query)}&page=${page}&pageSize=${PAGE_SIZE}`;
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  /* Append companies */
  function appendCompanies(companies) {
    if (!companies.length) return;
    const startIdx = el.resultsList.children.length;
    companies.forEach((c, i) => { companyCache[startIdx + i] = c; });
    el.resultsList.insertAdjacentHTML('beforeend', companies.map(cardHTML).join(''));
    el.resultsList.hidden = false;

    // attach detail handlers to new cards only
    const btns = el.resultsList.querySelectorAll('.view-details-btn:not([data-attached])');
    btns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const card = e.target.closest('.company');
        const idx = Array.from(el.resultsList.children).indexOf(card);
        if (companyCache[idx]) openModal(companyCache[idx]);
      });
      btn.dataset.attached = 'true';
    });
  }

  /* Load first page */
  async function loadFirstPage() {
    const data = await fetchPage(1);
    currentPage = 1;
    totalCompanies = data.total || 0;
    hasMore = !!data.hasMore;
    el.resultsList.innerHTML = '';
    appendCompanies(Array.isArray(data.companies) ? data.companies : []);
    updatePaginationUI();
    return el.resultsList.children.length > 0;
  }

  /* Load more */
  async function loadMore() {
    if (loading || !hasMore) return;
    loading = true;
    if (el.loadMoreBtn) el.loadMoreBtn.disabled = true;
    try {
      const next = currentPage + 1;
      const data = await fetchPage(next);
      currentPage = next;
      totalCompanies = data.total ?? totalCompanies;
      hasMore = !!data.hasMore;
      appendCompanies(Array.isArray(data.companies) ? data.companies : []);
      updatePaginationUI();
    } catch (err) {
      console.error('[loadMore]', err);
      showError('Could not load more companies.');
    } finally {
      loading = false;
      if (el.loadMoreBtn) el.loadMoreBtn.disabled = false;
    }
  }

  /* Modal */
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

  /* History */
  async function loadHistory() {
    try {
      const res = await fetch(`${API_BASE}/api/leads`, { credentials: 'include' });
      if (!res.ok) throw new Error('history failed');
      const data = await res.json();
      const leads = Array.isArray(data?.leads) ? data.leads : [];
      if (el.recentList) {
        el.recentList.innerHTML = leads.length
          ? leads.map(historyRowHTML).join('')
          : `<div class="recent-empty"><span>No saved companies yet.</span></div>`;
      }
    } catch (err) {
      console.error('[history]', err);
    }
  }

  /* Stream a brand-new search */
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

  /* Boot */
  async function boot() {
    const params = new URLSearchParams(location.search);
    query = (params.get('q') || '').trim() || null;

    await loadHistory();

    if (!query) {
      hideThinking();
      if (el.resultsList) el.resultsList.hidden = true;
      if (el.loadMoreContainer) el.loadMoreContainer.hidden = true;
      return;
    }

    // Try existing results
    try {
      const has = await loadFirstPage();
      if (has) { hideThinking(); return; }
    } catch (err) {
      console.warn('[boot] initial load failed', err);
    }

    // Otherwise run a stream
    setThinking(true);
    try {
      const ok = await runStream(query);
      if (ok) {
        await loadHistory();
        const has = await loadFirstPage();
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

  if (el.loadMoreBtn) el.loadMoreBtn.addEventListener('click', loadMore);
  if (el.retryBtn) el.retryBtn.addEventListener('click', () => boot());

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
