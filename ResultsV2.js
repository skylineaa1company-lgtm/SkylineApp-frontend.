/* ResultsV2.js — Skyline AI Results page (Resilient, Auto-Retry, Silent Fails, No User Retry Loop) */
(() => {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const PAGE_SIZE = 10;
  const STREAM_TIMEOUT_MS = 60000; 
  const MAX_AUTO_RETRIES = 2; // ✅ FIX: Auto-retry main search 2 times before giving up

  const el = {
    thinkingCard: document.getElementById('thinkingCard'),
    thinkingStages: document.getElementById('thinkingStages'),
    thinkingStill: document.getElementById('thinkingStill'),
    freshPlaceholder: document.getElementById('freshResultsPlaceholder'),
    resultsList: document.getElementById('resultsList'),
    loadMoreContainer: document.getElementById('loadMoreContainer'),
    loadMoreBtn: document.getElementById('loadMoreBtn'),
    paginationCounter: document.getElementById('paginationCounter'),
    failedCard: document.getElementById('failedCard'),
    failedText: document.getElementById('failedText'),
    retryBtn: document.getElementById('retryBtn'), // We will repurpose or hide this
    recentList: document.getElementById('recentList'),
  };

  let query = null;
  
  // Area A State (Fresh Results)
  let currentPageA = 0;
  let totalA = 0;
  let hasMoreA = false;
  let loadingA = false;
  const cacheA = {};
  let currentJobId = null;

  // Area B State (Recent History)
  let currentPageB = 0;
  let totalB = 0;
  let hasMoreB = false;
  let loadingB = false;
  const cacheB = {};

  const savedIds = new Set();
  
  // Track if areas are ready to prevent skeleton flicker
  let areaAReady = false;
  let areaBReady = false;

  /* Helpers */
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const initials = n => String(n).trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';
  const gradClass = (name) => {
    const s = String(name || '?').trim() || '?';
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return `avatar-g${(h % 41) + 1}`;
  };

  function companyId(c) {
    const name = (c.companyName || c.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const domain = (c.officialWebsite || c.domain || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${name}-${domain}`;
  }

  function getInfo(c) {
    return c.companyDescription || c.companyInformation || c.description || 'No description available.';
  }

  function getSummary(c) {
    return c.companySummary || 'No summary available.';
  }

  // ✅ Toast System (Non-blocking)
  function showToast(message, type = 'info') {
    const existing = document.getElementById('globalToast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'globalToast';
    toast.style.cssText = `
      position: fixed; bottom: 100px; left: 50%; transform: translateX(-50%);
      background: ${type === 'error' ? '#EF4444' : type === 'success' ? '#22C55E' : '#3B82F6'};
      color: white; padding: 12px 24px; border-radius: 8px; font-size: 14px; font-weight: 600;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3); z-index: 9999; opacity: 0; transition: opacity 0.3s;
      max-width: 90%; text-align: center; pointer-events: none;
    `;
    toast.textContent = message;
    document.body.appendChild(toast);
    
    requestAnimationFrame(() => toast.style.opacity = '1');
    
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  /* ─────── Thinking stages ─────── */
  const THINKING_STAGES = [
    { duration: 10000 },
    { duration: 12000 },
    { duration: 20000 },
    { duration: 10000 },
    { duration: Infinity }
  ];

  let stageTimers = [];

  function setStageState(idx, state) {
    const node = el.thinkingStages?.querySelector(`[data-stage="${idx + 1}"]`);
    if (!node) return;
    node.classList.remove('is-pending', 'is-active', 'is-complete');
    node.classList.add(`is-${state}`);
  }

  function resetStages() {
    stageTimers.forEach(timer => clearTimeout(timer));
    stageTimers = [];
    if (el.thinkingStill) el.thinkingStill.hidden = true;
    for (let i = 0; i < THINKING_STAGES.length; i++) {
      setStageState(i, 'pending');
    }
  }

  function beginStages() {
    resetStages();
    let cumulativeTime = 0;

    THINKING_STAGES.forEach((stage, index) => {
      const startAt = cumulativeTime;
      const timer = setTimeout(() => {
        for (let previousIndex = 0; previousIndex < index; previousIndex++) {
          setStageState(previousIndex, 'complete');
        }
        setStageState(index, 'active');
        if (index === THINKING_STAGES.length - 1) {
          const stillTimer = setTimeout(() => {
            if (el.thinkingStill) el.thinkingStill.hidden = false;
          }, 12000);
          stageTimers.push(stillTimer);
        }
      }, startAt);
      stageTimers.push(timer);
      if (stage.duration !== Infinity) {
        cumulativeTime += stage.duration;
      }
    });
  }

  function endStages() {
    stageTimers.forEach(timer => clearTimeout(timer));
    stageTimers = [];
    for (let i = 0; i < THINKING_STAGES.length; i++) {
      setStageState(i, 'complete');
    }
    setTimeout(() => {
      if (el.thinkingCard) el.thinkingCard.hidden = true;
      if (el.thinkingStill) el.thinkingStill.hidden = true;
    }, 400);
  }

  function hideThinking() {
    if (el.thinkingCard) el.thinkingCard.hidden = true;
    if (el.freshPlaceholder) el.freshPlaceholder.hidden = true;
  }

  // ✅ Updated showError: No "Retry" button, only "Return Home"
  function showError(message) {
    endStages();
    if (el.freshPlaceholder) el.freshPlaceholder.hidden = true;
    if (el.resultsList) el.resultsList.hidden = true;
    if (el.loadMoreContainer) el.loadMoreContainer.hidden = true;

    if (el.failedCard) {
      el.failedCard.hidden = false;
      if (el.failedText) {
        el.failedText.textContent = message || 'We couldn’t complete this search. Please try a new search from Home.';
      }
      // Ensure Retry button is hidden or repurposed if needed, but per your request, we guide to Home
      if (el.retryBtn) {
        el.retryBtn.textContent = 'Return Home';
        el.retryBtn.onclick = () => window.location.href = 'Home.html';
      }
    }
  }

  /* ─────── Card HTML ─────── */
  function cardHTML(company) {
    const name = company.companyName || company.name || 'Unknown Company';
    const industry = company.industry || '';
    const location = company.location || '';
    const size = company.companySize || '';
    const email = company.email || '';
    const predicted = company.emailStatus === 'predicted';
    const companyIdValue = companyId(company);
    const isSaved = savedIds.has(companyIdValue);

    return `<article class="company" data-cid="${esc(companyIdValue)}">
      <div class="company-main">
        <div class="company-logo ${gradClass(name)}">${esc(initials(name))}</div>
        <div class="company-body">
          <div class="company-head">
            <h3 class="company-name">${esc(name)}</h3>
            <button class="save-btn${isSaved ? ' is-saved' : ''}" type="button" data-save-btn data-cid="${esc(companyIdValue)}">
              <svg viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
              </svg>
              <span>${isSaved ? 'Saved' : 'Save'}</span>
            </button>
          </div>
          <div class="company-meta">
            ${industry ? `<span class="meta">${esc(industry)}</span>` : ''}
            ${location ? `<span class="meta">${esc(location)}</span>` : ''}
            ${size ? `<span class="meta">${esc(size)}</span>` : ''}
          </div>
          ${email ? `<span class="company-size${predicted ? ' is-predicted' : ''}">${esc(email)}${predicted ? ' (predicted)' : ''}</span>` : ''}
        </div>
      </div>
      <div class="company-action-bar">
        <button class="action-btn view-details-btn" type="button">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/>
          </svg>
          View details
        </button>
        <span class="action-divider" aria-hidden="true"></span>
        <button class="action-btn open-result-btn" type="button">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>
          </svg>
          Open results
        </button>
      </div>
    </article>`;
  }

  /* ─────── Skeleton ────── */
  function skeletonHTML() {
    const row = `<div class="skeleton-row"><div class="sk-icon"></div><div class="sk-body"><div class="sk-line sk-line-lg"></div><div class="sk-line sk-line-sm"></div></div><div class="sk-button"></div></div>`;
    return `<div class="recent-skeleton">${row}${row}${row}</div>`;
  }

  /* ─────── Area A ─────── */
  function updatePaginationA() {
    if (!el.loadMoreContainer || !el.paginationCounter) return;
    const shown = el.resultsList ? el.resultsList.children.length : 0;
    if (!hasMoreA || shown === 0) {
      el.loadMoreContainer.hidden = true;
      return;
    }
    el.loadMoreContainer.hidden = false;
    el.paginationCounter.innerHTML = `Showing <strong>${shown}</strong> of <strong>${totalA}</strong>`;
  }

  async function fetchPageA(page) {
    // ✅ Cache Busting
    const url = `${API_BASE}/api/search/leads/paginated?q=${encodeURIComponent(query)}&page=${page}&pageSize=${PAGE_SIZE}&_t=${Date.now()}`;
    const response = await fetch(url, { 
      credentials: 'include',
      headers: { 'Cache-Control': 'no-cache' } 
    });
    
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  function appendA(companies) {
    if (!companies.length) return;
    const startIndex = el.resultsList.children.length;
    companies.forEach((company, index) => { cacheA[startIndex + index] = company; });
    el.resultsList.insertAdjacentHTML('beforeend', companies.map(company => cardHTML(company)).join(''));
    el.resultsList.hidden = false;
    bindCardButtons(el.resultsList, cacheA);
  }

  async function loadFirstPageA() {
    try {
      const data = await fetchPageA(1);
      currentPageA = 1;
      totalA = data.total || 0;
      hasMoreA = Boolean(data.hasMore);
      currentJobId = data.jobId || null;
      el.resultsList.innerHTML = '';
      appendA(Array.isArray(data.companies) ? data.companies : []);
      updatePaginationA();
      areaAReady = true;
      return el.resultsList.children.length > 0;
    } catch (err) {
      areaAReady = true;
      throw err;
    }
  }

  async function loadMoreA() {
    if (loadingA || !hasMoreA) return;
    loadingA = true;
    if (el.loadMoreBtn) {
      el.loadMoreBtn.disabled = true;
      el.loadMoreBtn.innerHTML = '<span>Loading...</span>';
    }
    try {
      const nextPage = currentPageA + 1;
      const data = await fetchPageA(nextPage);
      currentPageA = nextPage;
      totalA = data.total ?? totalA;
      hasMoreA = Boolean(data.hasMore);
      if (!currentJobId && data.jobId) currentJobId = data.jobId;
      appendA(Array.isArray(data.companies) ? data.companies : []);
      updatePaginationA();
    } catch (error) {
      // ✅ FIX: Show Toast but KEEP list intact
      showToast('Couldn\'t load more. Check connection.', 'error');
      if (el.loadMoreBtn) {
        el.loadMoreBtn.innerHTML = '<span>Retry</span>'; // Allow retry
      }
    } finally {
      loadingA = false;
      if (el.loadMoreBtn && !el.loadMoreBtn.innerHTML.includes('Retry')) {
        el.loadMoreBtn.disabled = false;
        el.loadMoreBtn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg> Load more companies';
      } else if (el.loadMoreBtn) {
         // If it says Retry, re-enable click
         el.loadMoreBtn.disabled = false;
         el.loadMoreBtn.onclick = loadMoreA;
      }
    }
  }

  /* ────── Area B ─────── */
  async function fetchPageB(page) {
    // ✅ Cache Busting
    const url = `${API_BASE}/api/leads/history-paginated?page=${page}&pageSize=${PAGE_SIZE}&_t=${Date.now()}`;
    const response = await fetch(url, { 
      credentials: 'include',
      headers: { 'Cache-Control': 'no-cache' } 
    });
    
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  function appendB(companies) {
    if (!companies.length) return;
    const startIndex = el.recentList.children.length;
    companies.forEach((company, index) => { cacheB[startIndex + index] = company; });
    el.recentList.insertAdjacentHTML('beforeend', companies.map(company => cardHTML(company)).join(''));
    bindCardButtons(el.recentList, cacheB);
  }

  async function loadFirstPageB() {
    try {
      const data = await fetchPageB(1);
      currentPageB = 1;
      totalB = data.total || 0;
      hasMoreB = Boolean(data.hasMore);
      el.recentList.innerHTML = '';
      appendB(Array.isArray(data.companies) ? data.companies : []);
      updatePaginationB();
      areaBReady = true;
      return el.recentList.children.length > 0;
    } catch (err) {
      areaBReady = true;
      // ✅ FIX: Silent fail. Do NOT show "No saved companies". Just leave list empty or as-is.
      console.warn('[Area B] Failed to load history silently:', err);
      throw err;
    }
  }

  async function loadMoreB() {
    if (loadingB || !hasMoreB) return;
    loadingB = true;
    const button = document.getElementById('loadMoreHistoryBtn');
    if (button) {
      button.disabled = true;
      button.innerHTML = '<span>Loading...</span>';
    }
    try {
      const nextPage = currentPageB + 1;
      const data = await fetchPageB(nextPage);
      currentPageB = nextPage;
      totalB = data.total ?? totalB;
      hasMoreB = Boolean(data.hasMore);
      appendB(Array.isArray(data.companies) ? data.companies : []);
      updatePaginationB();
    } catch (error) {
      showToast('Couldn\'t load history.', 'error');
    } finally {
      loadingB = false;
      if (button) {
        button.disabled = false;
        button.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg> Load more companies';
      }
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
        </button>
      `;
      el.recentList.parentElement.appendChild(footer);
      document.getElementById('loadMoreHistoryBtn').addEventListener('click', loadMoreB);
    }
    const counter = document.getElementById('historyPaginationCounter');
    if (!hasMoreB || shown === 0) {
      footer.hidden = true;
      return;
    }
    footer.hidden = false;
    if (counter) counter.innerHTML = `Showing <strong>${shown}</strong> of <strong>${totalB}</strong>`;
  }

  /* ─────── Save toggle ─────── */
  async function toggleSave(company) {
    const companyIdValue = companyId(company);
    const currentlySaved = savedIds.has(companyIdValue);
    if (currentlySaved) savedIds.delete(companyIdValue);
    else savedIds.add(companyIdValue);
    updateAllSaveButtons(companyIdValue);

    try {
      let response;
      if (currentlySaved) {
        response = await fetch(`${API_BASE}/api/leads/save-company/${encodeURIComponent(companyIdValue)}`, { method: 'DELETE', credentials: 'include' });
      } else {
        response = await fetch(`${API_BASE}/api/leads/save-company`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ company })
        });
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      showToast(currentlySaved ? 'Removed from saved.' : 'Saved successfully!', 'success');
    } catch (error) {
      if (currentlySaved) savedIds.add(companyIdValue);
      else savedIds.delete(companyIdValue);
      updateAllSaveButtons(companyIdValue);
      showToast('Could not save. Try again.', 'error');
    }
  }

  function updateAllSaveButtons(companyIdValue) {
    const isSaved = savedIds.has(companyIdValue);
    document.querySelectorAll(`[data-save-btn][data-cid="${cssEscape(companyIdValue)}"]`).forEach(button => {
      button.classList.toggle('is-saved', isSaved);
      const icon = button.querySelector('svg');
      if (icon) icon.setAttribute('fill', isSaved ? 'currentColor' : 'none');
      const label = button.querySelector('span');
      if (label) label.textContent = isSaved ? 'Saved' : 'Save';
    });
  }

  function cssEscape(value) {
    return String(value).replace(/[^a-zA-Z0-9_-]/g, character => `\\${character}`);
  }

  /* ─────── Bind card buttons ─────── */
  function bindCardButtons(container, cache) {
    container.querySelectorAll('.view-details-btn:not([data-attached])').forEach(button => {
      button.addEventListener('click', event => {
        const card = event.target.closest('.company');
        const index = Array.from(container.children).indexOf(card);
        if (cache[index]) openModal(cache[index]);
      });
      button.dataset.attached = 'true';
    });

    container.querySelectorAll('.open-result-btn:not([data-attached])').forEach(button => {
      button.addEventListener('click', () => window.location.href = 'Home.html');
      button.dataset.attached = 'true';
    });

    container.querySelectorAll('[data-save-btn]:not([data-attached])').forEach(button => {
      button.addEventListener('click', event => {
        event.stopPropagation();
        const card = button.closest('.company');
        const index = Array.from(container.children).indexOf(card);
        const company = cache[index];
        if (company) toggleSave(company);
      });
      button.dataset.attached = 'true';
    });
  }

  /* ─────── Modal ─────── */
  function openModal(company) {
    const name = company.companyName || company.name || 'Unknown Company';
    const information = getInfo(company);
    const summary = getSummary(company);
    const industry = company.industry || '';
    const location = company.location || '';
    const websiteRaw = company.officialWebsite || company.domain || '';
    // Simple URL validation
    const websiteSafe = websiteRaw.startsWith('http') ? websiteRaw : `https://${websiteRaw}`;
    const email = company.email || '';
    const phone = company.phoneNumber || '';
    const whyMatched = company.whyMatched || '';
    const confidenceScore = company.confidenceScore ?? company.qualityScore ?? company.icpFitScore ?? null;

    const sourceReferences = Array.isArray(company.sourceReferences) ? company.sourceReferences.filter(ref => ref && ref.url) : [];
    const sourceUrls = Array.isArray(company.sourceUrls) ? company.sourceUrls : [];

    const websiteHtml = websiteRaw
      ? `<a href="${esc(websiteSafe)}" target="_blank" rel="noopener noreferrer">${esc(websiteRaw)}</a>`
      : `<span class="modal-muted">Not found</span>`;

    const emailHtml = email ? esc(email) : `<span class="modal-muted">Not found</span>`;
    const phoneHtml = phone ? esc(phone) : `<span class="modal-muted">Not found</span>`;

    let sourcesHtml;
    if (sourceReferences.length) {
      sourcesHtml = `<ul class="modal-source-refs">${sourceReferences.map(reference => {
        const safeRefUrl = reference.url.startsWith('http') ? reference.url : `https://${reference.url}`;
        const label = reference.label ? esc(reference.label) : 'Source';
        return `<li><div class="source-ref-label">${label}</div><a href="${esc(safeRefUrl)}" target="_blank" rel="noopener noreferrer">${esc(reference.url)}</a></li>`;
      }).join('')}</ul>`;
    } else if (sourceUrls.length) {
      sourcesHtml = `<ul class="modal-source-list">${sourceUrls.map(url => {
        const safeSrcUrl = url.startsWith('http') ? url : `https://${url}`;
        return `<li><a href="${esc(safeSrcUrl)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a></li>`;
      }).join('')}</ul>`;
    } else {
      sourcesHtml = `<span class="modal-muted">Not found</span>`;
    }

    const confidenceHtml = confidenceScore !== null && confidenceScore !== undefined && confidenceScore !== '' ? esc(String(confidenceScore)) : `<span class="modal-muted">Not found</span>`;

    let whyHtml;
    if (!whyMatched || !whyMatched.trim()) {
      whyHtml = `<span class="modal-muted">Not found</span>`;
    } else {
      const lines = whyMatched.split(/\r?\n/);
      const paragraphs = [];
      const bullets = [];
      lines.forEach(rawLine => {
        const line = rawLine.trim();
        if (!line) return;
        if (line.startsWith('- ')) bullets.push(line.slice(2).trim());
        else if (line === '-') return;
        else paragraphs.push(line);
      });
      const parts = [];
      paragraphs.forEach(paragraph => parts.push(`<p class="modal-why-p">${esc(paragraph)}</p>`));
      if (bullets.length) parts.push(`<ul class="modal-why-list">${bullets.map(bullet => `<li>${esc(bullet)}</li>`).join('')}</ul>`);
      whyHtml = parts.join('');
    }

    const html = `
      <div class="company-modal-overlay" id="companyModalOverlay">
        <div class="company-modal-card" role="dialog" aria-modal="true">
          <button class="company-modal-close" type="button" aria-label="Close">&times;</button>
          <div class="company-modal-head">
            <div class="company-modal-avatar ${gradClass(name)}">${esc(initials(name))}</div>
            <div class="company-modal-headtext"><h2>${esc(name)}</h2></div>
          </div>
          <div class="modal-row"><div class="modal-row-label">Industry</div><div class="modal-row-value">${industry ? esc(industry) : '<span class="modal-muted">Not found</span>'}</div></div>
          <div class="modal-row"><div class="modal-row-label">Location</div><div class="modal-row-value">${location ? esc(location) : '<span class="modal-muted">Not found</span>'}</div></div>
          <div class="modal-row"><div class="modal-row-label">Official website</div><div class="modal-row-value">${websiteHtml}</div></div>
          <div class="modal-block" data-modal-block>
            <div class="modal-block-label">Information</div>
            <p class="modal-info" data-modal-info>${esc(information)}</p>
            <button class="see-more-btn" type="button" data-modal-see-more hidden>See more</button>
          </div>
          <div class="modal-block"><div class="modal-block-label">Summary</div><p class="modal-summary">${esc(summary)}</p></div>
          <div class="modal-row"><div class="modal-row-label">Email</div><div class="modal-row-value">${emailHtml}</div></div>
          <div class="modal-row"><div class="modal-row-label">Phone number</div><div class="modal-row-value">${phoneHtml}</div></div>
          <div class="modal-row"><div class="modal-row-label">Source references</div><div class="modal-row-value">${sourcesHtml}</div></div>
          <div class="modal-row"><div class="modal-row-label">Confidence score</div><div class="modal-row-value">${confidenceHtml}</div></div>
          <div class="modal-block"><div class="modal-block-label">Why it matched</div><div class="modal-why">${whyHtml}</div></div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);
    const overlay = document.getElementById('companyModalOverlay');
    const closeModal = () => overlay.remove();
    overlay.addEventListener('click', event => { if (event.target === overlay) closeModal(); });
    overlay.querySelector('.company-modal-close').addEventListener('click', closeModal);

    const block = overlay.querySelector('[data-modal-block]');
    const informationElement = overlay.querySelector('[data-modal-info]');
    const seeMoreButton = overlay.querySelector('[data-modal-see-more]');
    if (block && informationElement && seeMoreButton) {
      requestAnimationFrame(() => {
        const lineHeight = parseFloat(getComputedStyle(informationElement).lineHeight) || 20;
        if (informationElement.scrollHeight > lineHeight * 3 + 2) seeMoreButton.hidden = false;
      });
      seeMoreButton.addEventListener('click', () => {
        const isExpanded = block.classList.toggle('is-expanded');
        seeMoreButton.textContent = isExpanded ? 'See less' : 'See more';
      });
    }
  }

  /* ─────── Load saved IDs ────── */
  async function loadSavedIds() {
    try {
      const response = await fetch(`${API_BASE}/api/leads/saved-companies?limit=500&_t=${Date.now()}`, { 
        credentials: 'include',
        headers: { 'Cache-Control': 'no-cache' }
      });
      if (!response.ok) return;
      const data = await response.json();
      const companies = Array.isArray(data?.companies) ? data.companies : [];
      companies.forEach(company => {
        if (company.companyId) savedIds.add(company.companyId);
      });
    } catch (error) {
      // Silent fail
    }
  }

  /* ─────── Stream with Auto-Retry ─────── */
  async function runStream(searchQuery, retryCount = 0) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), STREAM_TIMEOUT_MS);
    
    try {
      const response = await fetch(`${API_BASE}/api/search/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        credentials: 'include',
        body: JSON.stringify({ q: searchQuery }),
        signal: controller.signal
      });

      if (!response.ok) throw new Error('stream failed');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        let boundaryIndex;

        while ((boundaryIndex = buffer.indexOf('\n\n')) !== -1) {
          const frame = buffer.slice(0, boundaryIndex);
          buffer = buffer.slice(boundaryIndex + 2);

          let eventName = 'message';
          const dataLines = [];
          frame.split('\n').forEach(line => {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
          });

          if (eventName === 'research_completed') return true;
          
          if (eventName === 'error' || eventName === 'failed') {
            let message = 'Research could not be completed.';
            try {
              const payload = JSON.parse(dataLines.join('\n'));
              message = payload?.message || payload?.error?.message || message;
            } catch {}
            
            // ✅ Auto-Retry Logic
            if (retryCount < MAX_AUTO_RETRIES) {
              console.log(`[Stream] Retrying... (${retryCount + 1}/${MAX_AUTO_RETRIES})`);
              await new Promise(r => setTimeout(r, 2000)); // Wait 2s before retry
              return runStream(searchQuery, retryCount + 1);
            } else {
              showError(message);
              return false;
            }
          }
        }
      }
      return false;
    } catch (err) {
      if (err.name === 'AbortError') {
        if (retryCount < MAX_AUTO_RETRIES) {
          await new Promise(r => setTimeout(r, 2000));
          return runStream(searchQuery, retryCount + 1);
        } else {
          showError('The search took too long. Please try a new search.');
          return false;
        }
      } else {
        if (retryCount < MAX_AUTO_RETRIES) {
          await new Promise(r => setTimeout(r, 2000));
          return runStream(searchQuery, retryCount + 1);
        } else {
          showError('Connection interrupted. Please try a new search.');
          return false;
        }
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /* ────── Feedback Modal ─────── */
  const feedbackModal = document.getElementById('feedbackModal');
  const closeFeedbackButton = document.getElementById('closeFeedbackBtn');
  const sendFeedbackButton = document.getElementById('sendFeedbackBtn');
  const starsContainer = document.getElementById('starsContainer');
  const feedbackComment = document.getElementById('feedbackComment');
  let selectedRating = 0;

  function showFeedbackModal(jobId) {
    if (!feedbackModal || !jobId) return;
    currentJobId = jobId;
    selectedRating = 0;
    if (feedbackComment) feedbackComment.value = '';
    updateStarsVisual(0);
    feedbackModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function hideFeedbackModal() {
    if (!feedbackModal) return;
    feedbackModal.hidden = true;
    document.body.style.overflow = '';
  }

  function updateStarsVisual(rating) {
    if (!starsContainer) return;
    const stars = starsContainer.querySelectorAll('svg');
    stars.forEach((star, index) => {
      if (index < rating) { star.setAttribute('fill', '#FBBF24'); star.setAttribute('stroke', '#FBBF24'); } 
      else { star.setAttribute('fill', 'none'); star.setAttribute('stroke', '#8B949E'); }
    });
  }

  if (starsContainer) {
    const stars = starsContainer.querySelectorAll('svg');
    stars.forEach((star, index) => {
      const ratingValue = index + 1;
      star.addEventListener('mouseenter', () => updateStarsVisual(ratingValue));
      star.addEventListener('click', () => { selectedRating = ratingValue; updateStarsVisual(selectedRating); });
    });
    starsContainer.addEventListener('mouseleave', () => updateStarsVisual(selectedRating));
  }

  if (closeFeedbackButton) closeFeedbackButton.addEventListener('click', e => { e.preventDefault(); hideFeedbackModal(); });
  if (feedbackModal) feedbackModal.addEventListener('click', e => { if (e.target === feedbackModal) hideFeedbackModal(); });

  if (sendFeedbackButton) {
    sendFeedbackButton.addEventListener('click', async () => {
      if (selectedRating === 0) {
        showToast('Please select a rating first.', 'error');
        return;
      }
      if (!currentJobId) {
        showToast('Feedback unavailable.', 'error');
        return;
      }

      sendFeedbackButton.disabled = true;
      sendFeedbackButton.textContent = 'Sending...';

      try {
        const response = await fetch(`${API_BASE}/api/leads/feedback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ jobId: currentJobId, rating: selectedRating, comment: feedbackComment ? feedbackComment.value : '' })
        });
        if (!response.ok) throw new Error('Failed');
        
        hideFeedbackModal();
        showToast('Thanks for your feedback!', 'success');
      } catch (error) {
        showToast('Could not send feedback.', 'error');
      } finally {
        sendFeedbackButton.disabled = false;
        sendFeedbackButton.textContent = 'Send';
      }
    });
  }

  /* ────── Boot ─────── */
  async function boot() {
    // ✅ Auth Guard
    try {
      const authRes = await fetch(`${API_BASE}/api/auth/me`, { credentials: 'include' });
      if (!authRes.ok) {
        window.location.href = 'Login.html';
        return;
      }
    } catch {
      window.location.href = 'Login.html';
      return;
    }

    const params = new URLSearchParams(location.search);
    query = (params.get('q') || '').trim() || null;

    if (el.recentList) el.recentList.innerHTML = skeletonHTML();

    await loadSavedIds();

    // ✅ Area B: Silent fetch. If it fails, we don't show error, just leave list empty/skeleton.
    loadFirstPageB().catch(() => {
      // Silent fail. Do not replace HTML with "No saved companies".
      // Just ensure skeletons are removed if we want clean UI, or leave them if preferred.
      // Let's remove skeletons to avoid confusion if it fails completely.
      if (el.recentList && el.recentList.innerHTML.includes('skeleton')) {
         el.recentList.innerHTML = ''; 
      }
    });

    if (!query) {
      hideThinking();
      if (el.resultsList) el.resultsList.hidden = true;
      if (el.loadMoreContainer) el.loadMoreContainer.hidden = true;
      if (el.freshPlaceholder) el.freshPlaceholder.hidden = false;
      if (el.thinkingCard) el.thinkingCard.hidden = true;
      return;
    }

    // ✅ Area A: Start Thinking IMMEDIATELY (Optimistic UI)
    if (el.resultsList) el.resultsList.hidden = true;
    if (el.loadMoreContainer) el.loadMoreContainer.hidden = true;
    if (el.freshPlaceholder) el.freshPlaceholder.hidden = false;
    if (el.thinkingCard) el.thinkingCard.hidden = false;
    beginStages();

    // Try Cache silently in background
    let hasCachedResults = false;
    try {
      hasCachedResults = await loadFirstPageA();
      if (hasCachedResults) {
        endStages();
        // Don't return yet, let the stream run to ensure freshness if needed, 
        // OR return if you prefer cache-only. 
        // Per your "great instead" comment, let's assume stream confirms/updates.
        // But if cache worked, we can stop thinking if you prefer. 
        // Let's stop thinking if cache has results to be fast.
        return; 
      }
    } catch (error) {
      // Cache failed, proceed to stream
    }

    // Run Stream (with auto-retry built-in)
    try {
      const searchCompleted = await runStream(query);
      if (searchCompleted) {
        endStages();
        // Refresh Area B silently again just in case
        loadFirstPageB().catch(()=>{}); 
        
        const hasResults = await loadFirstPageA();
        if (!hasResults) {
          showError('No companies matched your criteria.');
        } else if (currentJobId) {
          setTimeout(() => showFeedbackModal(currentJobId), 1200);
        }
      }
    } catch (error) {
      // Error already handled inside runStream via showError
    }
  }

  if (el.loadMoreBtn) el.loadMoreBtn.addEventListener('click', loadMoreA);
  // Removed retryBtn listener for main search as per requirement (User makes new search)
  // But kept logic in showError to change button to "Return Home"

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
