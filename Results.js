/* Results.js — Skyline AI Results page (backend pagination) */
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

  let currentQuery = null;
  let currentPage = 0;
  let totalCompanies = 0;
  let hasMore = false;
  let loading = false;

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
    return { q: q || null };
  }

  /* ---------- UI States ---------- */
  function showThinking() {
    if(el.thinkingCard) el.thinkingCard.hidden = false;
    if(el.freshPlaceholder) el.freshPlaceholder.hidden = false;
    if(el.resultsList) el.resultsList.hidden = true;
    if(el.loadMoreContainer) el.loadMoreContainer.hidden = true;
    if(el.failedCard) el.failedCard.hidden = true;
  }

  function showError(msg) {
    if(el.thinkingCard) el.thinkingCard.hidden = true;
    if(el.freshPlaceholder) el.freshPlaceholder.hidden = true;
    if(el.resultsList) el.resultsList.hidden = true;
    if(el.loadMoreContainer) el.loadMoreContainer.hidden = true;
    if(el.failedCard) {
      el.failedCard.hidden = false;
      if(el.failedText) el.failedText.textContent = msg || 'An error occurred';
    }
  }

  /* ---------- Renderers ---------- */
  function createCompanyCard(c) {
    const name = c.companyName || c.name || 'Unknown Company';
    const industry = c.industry || '';
    const location = c.location || '';
    const desc = c.companyInformation || c.description || 'No description available.';
    const size = c.companySize || '';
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

  /* ---------- Pagination ---------- */
  function updatePaginationUI() {
    if (!el.loadMoreContainer || !el.paginationCounter) return;
    const shown = el.resultsList.children.length;
    if (!hasMore || shown === 0) {
      el.loadMoreContainer.hidden = true;
    } else {
      el.loadMoreContainer.hidden = false;
      el.paginationCounter.innerHTML = `Showing <strong>${shown}</strong> of <strong>${totalCompanies}</strong>`;
    }
  }

  async function fetchPage(page) {
    const url = `${API_BASE}/api/search/leads/paginated?q=${encodeURIComponent(currentQuery)}&page=${page}&pageSize=${PAGE_SIZE}`;
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new Error('Fetch failed');
    return res.json();
  }

  async function loadMore() {
    if (loading || !hasMore) return;
    loading = true;
    try {
      const next = currentPage + 1;
      const data = await fetchPage(next);
      currentPage = next;
      totalCompanies = data.total ?? totalCompanies;
      hasMore = !!data.hasMore;

      const companies = Array.isArray(data.companies) ? data.companies : [];
      if (companies.length) {
        el.resultsList.insertAdjacentHTML('beforeend', companies.map(createCompanyCard).join(''));
        attachDetailHandlers();
      }
      updatePaginationUI();
    } catch (err) {
      console.error('[LoadMore]', err);
    } finally {
      loading = false;
    }
  }

  function attachDetailHandlers() {
    el.resultsList.querySelectorAll('.view-details-btn:not([data-attached])').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const card = e.target.closest('.company');
        const idx = Array.from(el.resultsList.children).indexOf(card);
        const name = card.querySelector('.company-name')?.textContent || '';
        if (pageCache[idx]) openCompanyModal(pageCache[idx]);
        else openCompanyModal({ companyName: name });
      });
      btn.dataset.attached = 'true';
    });
  }

  const pageCache = {};

  /* ---------- Company Modal ---------- */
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
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);
    const overlay = document.getElementById('companyModalOverlay');
    const close = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    overlay.querySelector('.company-modal-close').addEventListener('click', close);
  }

  /* ---------- Feedback Modal (Slim, Persistent, Clear Background) ---------- */
  let feedbackRating = 0;

  function openFeedbackModal(companyName) {
    // Remove any existing instance first
    const existing = document.getElementById('feedbackModalOverlay');
    if (existing) existing.remove();

    feedbackRating = 0;

    const html = `
      <div class="feedback-modal-overlay" id="feedbackModalOverlay">
        <div class="feedback-card" role="dialog" aria-modal="true" aria-label="Give feedback">
          <div class="feedback-header">
            <h3 class="feedback-title">How was this result?</h3>
            <button class="feedback-cancel-btn" type="button" aria-label="Cancel">&times;</button>
          </div>

          <div class="feedback-stars" id="feedbackStars">
            ${[1,2,3,4,5].map(n => `
              <svg data-star="${n}" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
              </svg>
            `).join('')}
          </div>

          <div class="feedback-input-wrap">
            <svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            <textarea id="feedbackComment" placeholder="What could be improved? (optional)"></textarea>
          </div>

          <div class="feedback-footer">
            <button class="send-btn" type="button" id="feedbackSendBtn" disabled>Send Feedback</button>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);

    const overlay = document.getElementById('feedbackModalOverlay');
    const cancelBtn = overlay.querySelector('.feedback-cancel-btn');
    const sendBtn = document.getElementById('feedbackSendBtn');
    const starsContainer = document.getElementById('feedbackStars');

    // ✅ NO outside-click dismiss — overlay has pointer-events:none in CSS
    // Only Cancel button or Send button closes the modal

    cancelBtn.addEventListener('click', () => overlay.remove());

    // Star selection
    starsContainer.addEventListener('click', (e) => {
      const starEl = e.target.closest('[data-star]');
      if (!starEl) return;
      feedbackRating = parseInt(starEl.dataset.star, 10);
      starsContainer.querySelectorAll('svg').forEach(svg => {
        svg.classList.toggle('is-active', parseInt(svg.dataset.star, 10) <= feedbackRating);
      });
      sendBtn.disabled = false;
    });

    // Send feedback
    sendBtn.addEventListener('click', async () => {
      const comment = document.getElementById('feedbackComment')?.value?.trim() || '';
      sendBtn.disabled = true;
      sendBtn.textContent = 'Sending…';

      try {
        await fetch(`${API_BASE}/api/feedback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            companyName,
            rating: feedbackRating,
            comment,
            query: currentQuery,
            timestamp: new Date().toISOString()
          })
        });
      } catch (err) {
        console.error('[Feedback] Submit failed:', err);
      } finally {
        overlay.remove();
      }
    });
  }

  /* ---------- History (Area B) ---------- */
  async function fetchHistory() {
    try {
      const res = await fetch(`${API_BASE}/api/leads`, { credentials: 'include' });
      if (!res.ok) throw new Error('Fetch failed');
      const data = await res.json();
      const leads = Array.isArray(data?.leads) ? data.leads : [];
      if (el.recentList) {
        el.recentList.innerHTML = leads.length
          ? leads.map((l, i) => renderHistoryRow(l, i)).join('')
          : `<div class="recent-empty"><span>No saved companies yet.</span></div>`;
      }
    } catch (err) {
      console.error('[History]', err);
    }
  }

  /* ---------- Stream search (new query) ---------- */
  async function streamSearch(q) {
    const res = await fetch(`${API_BASE}/api/search/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
      credentials: 'include',
      body: JSON.stringify({ q })
    });
    if (!res.ok) throw new Error('Stream failed');
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n\n')) !== -1) {
        const frame = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        let event = 'message', data = [];
        frame.split('\n').forEach(l => {
          if (l.startsWith('event:')) event = l.slice(6).trim();
          else if (l.startsWith('data:')) data.push(l.slice(5).trim());
        });
        if (event === 'research_completed') return true;
        if (event === 'error') {
          try { showError(JSON.parse(data.join('\n')).message); } catch(e) {}
          return false;
        }
      }
    }
    return false;
  }

  /* ---------- First page loader ---------- */
  async function loadFirstPage() {
    const data = await fetchPage(1);
    currentPage = 1;
    totalCompanies = data.total || 0;
    hasMore = !!data.hasMore;

    const companies = Array.isArray(data.companies) ? data.companies : [];

    if (el.thinkingCard) el.thinkingCard.hidden = true;
    if (el.freshPlaceholder) el.freshPlaceholder.hidden = true;
    if (el.failedCard) el.failedCard.hidden = true;

    if (!companies.length) {
      if (el.resultsList) el.resultsList.hidden = true;
      if (el.loadMoreContainer) el.loadMoreContainer.hidden = true;
      return false;
    }

    el.resultsList.innerHTML = '';
    el.resultsList.hidden = false;
    companies.forEach((c, i) => { pageCache[i] = c; });
    el.resultsList.insertAdjacentHTML('beforeend', companies.map(createCompanyCard).join(''));
    attachDetailHandlers();
    updatePaginationUI();
    return true;
  }

  /* ---------- Boot ---------- */
  async function boot() {
    const { q } = readParamsFromURL();
    currentQuery = q;
    if (el.queryLine && q) el.queryLine.textContent = q;

    await fetchHistory();

    if (!q) {
      if (el.thinkingCard) el.thinkingCard.hidden = true;
      if (el.freshPlaceholder) el.freshPlaceholder.hidden = true;
      if (el.resultsList) el.resultsList.hidden = true;
      if (el.loadMoreContainer) el.loadMoreContainer.hidden = true;
      return;
    }

    try {
      const had = await loadFirstPage();
      if (had) return;
    } catch (err) {
      console.warn('[Boot] Initial page load failed, will stream.', err);
    }

    showThinking();
    try {
      const ok = await streamSearch(q);
      if (ok) {
        await fetchHistory();
        await loadFirstPage();
      } else {
        showError('Research failed.');
      }
    } catch (err) {
      showError('Network error.');
    }
  }

  if (el.loadMoreBtn) el.loadMoreBtn.addEventListener('click', loadMore);
  if (el.retryBtn) el.retryBtn.addEventListener('click', () => boot());
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
