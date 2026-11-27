/* ResultsV2.js — Skyline AI Results page */
/* FIXED: saved state reflects backend; stages appear instantly on search. */

(() => {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const PAGE_SIZE = 10;
  const STREAM_TIMEOUT_MS = 90000;
  const MAX_SSE_BUFFER = 1_000_000;

  const el = {
    thinkingCard: document.getElementById('thinkingCard'),
    thinkingStages: document.getElementById('thinkingStages'),
    thinkingStill: document.getElementById('thinkingStill'),
    freshPlaceholder: document.getElementById('freshResultsPlaceholder'),
    resultsList: document.getElementById('resultsList'),
    loadMoreContainer: document.getElementById('loadMoreContainer'),
    loadMoreBtn: document.getElementById('loadMoreBtn'),
    paginationCounter: document.getElementById('paginationCounter'),
    recentList: document.getElementById('recentList'),
    failureBanner: document.getElementById('failureBanner'),
    failureBannerMessage: document.getElementById('failureBannerMessage'),
    failureCloseBtn: document.getElementById('failureCloseBtn'),
  };

  let query = null;
  let currentPageA = 0;
  let totalA = 0;
  let hasMoreA = false;
  let loadingA = false;
  const cacheA = {};
  let currentJobId = null;

  let currentPageB = 0;
  let totalB = 0;
  let hasMoreB = false;
  let loadingB = false;
  const cacheB = {};

  const savedIds = new Set();
  let feedbackTimer = null;
  let streamController = null;
  let booted = false;

  /* ─────── Helpers ─────── */
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const initials = n => String(n || '?').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';
  const gradClass = (name) => {
    const s = String(name || '?').trim() || '?';
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return `avatar-g${(h % 41) + 1}`;
  };

  function safeUrl(u) {
    if (!u) return '#';
    try {
      const p = new URL(String(u), 'https://placeholder.invalid');
      if (!/^https?:$/.test(p.protocol)) return '#';
      return String(u);
    } catch { return '#'; }
  }

  function companyId(c) {
    if (c && c.companyId != null && String(c.companyId).length) return String(c.companyId);
    const name = (c.companyName || c.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const domain = (c.officialWebsite || c.domain || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${name}-${domain}`;
  }

  function getInfo(c) {
    return c.companyDescription || c.companyInformation || c.description || 'No description.';
  }
  function getSummary(c) {
    return c.companySummary || 'No summary.';
  }

  function handleAuthFailure(response) {
    if (response.status === 401 || response.status === 403) {
      const next = encodeURIComponent(location.pathname + location.search);
      window.location.href = `Login.html?next=${next}`;
      return true;
    }
    return false;
  }

  function showToast(message, type = 'error') {
    let host = document.getElementById('resultsToastHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'resultsToastHost';
      host.style.cssText =
        'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:99999;' +
        'display:flex;flex-direction:column;gap:8px;pointer-events:none;';
      document.body.appendChild(host);
    }
    const t = document.createElement('div');
    t.textContent = message;
    t.style.cssText =
      'pointer-events:auto;padding:10px 16px;border-radius:8px;font-size:14px;' +
      'color:#fff;box-shadow:0 6px 24px rgba(0,0,0,.25);opacity:0;transition:opacity .2s;' +
      (type === 'error' ? 'background:#c0392b;' : 'background:#2ecc71;');
    host.appendChild(t);
    requestAnimationFrame(() => { t.style.opacity = '1'; });
    setTimeout(() => {
      t.style.opacity = '0';
      setTimeout(() => t.remove(), 250);
    }, 3200);
  }

  /* ─────── Failure banner ─────── */
  function showFailureBanner(message, onRetry) {
    if (!el.failureBanner) return;
    if (el.failureBannerMessage) {
      el.failureBannerMessage.textContent = message || 'Something went wrong. Please try again.';
    }
    let retryBtn = document.getElementById('failureRetryBtn');
    if (!retryBtn) {
      retryBtn = document.createElement('button');
      retryBtn.id = 'failureRetryBtn';
      retryBtn.type = 'button';
      retryBtn.textContent = 'Try again';
      retryBtn.style.cssText =
        'margin-left:12px;padding:6px 12px;border-radius:6px;border:1px solid currentColor;' +
        'background:transparent;color:inherit;cursor:pointer;font:inherit;';
      if (el.failureCloseBtn && el.failureCloseBtn.parentElement) {
        el.failureCloseBtn.parentElement.insertBefore(retryBtn, el.failureCloseBtn);
      } else if (el.failureBanner) {
        el.failureBanner.appendChild(retryBtn);
      }
    }
    retryBtn.onclick = () => {
      hideFailureBanner();
      if (typeof onRetry === 'function') onRetry();
    };
    retryBtn.style.display = onRetry ? '' : 'none';
    el.failureBanner.hidden = false;
  }
  function hideFailureBanner() {
    if (!el.failureBanner) return;
    el.failureBanner.hidden = true;
  }
  if (el.failureCloseBtn) el.failureCloseBtn.addEventListener('click', hideFailureBanner);

  /* ─────── Thinking stages ─────── */
  const THINKING_STAGES = [
    { duration: 10000 }, { duration: 12000 }, { duration: 20000 }, { duration: 10000 }, { duration: Infinity }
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
    for (let i = 0; i < THINKING_STAGES.length; i++) setStageState(i, 'pending');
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
      if (stage.duration !== Infinity) cumulativeTime += stage.duration;
    });
  }
  function endStages() {
    stageTimers.forEach(timer => clearTimeout(timer));
    stageTimers = [];
    for (let i = 0; i < THINKING_STAGES.length; i++) setStageState(i, 'complete');
    setTimeout(() => {
      if (el.thinkingCard) el.thinkingCard.hidden = true;
      if (el.thinkingStill) el.thinkingStill.hidden = true;
    }, 400);
  }
  function hideThinking() {
    if (el.thinkingCard) el.thinkingCard.hidden = true;
    if (el.freshPlaceholder) el.freshPlaceholder.hidden = true;
  }
  function stopThinkingImmediately() {
    stageTimers.forEach(timer => clearTimeout(timer));
    stageTimers = [];
    if (el.thinkingCard) el.thinkingCard.hidden = true;
    if (el.thinkingStill) el.thinkingStill.hidden = true;
  }

  /* ─────── Card HTML (uses savedIds — no more forceSaved) ─────── */
  function cardHTML(company) {
    const name = company.companyName || company.name || 'Unknown Company';
    const industry = company.industry || '';
    const location = company.location || '';
    const size = company.companySize || '';
    const email = company.email || '';
    const predicted = company.emailStatus === 'predicted';
    const cid = companyId(company);
    const isSaved = savedIds.has(cid);

    return `<article class="company" data-cid="${esc(cid)}">
      <div class="company-main">
        <div class="company-logo ${gradClass(name)}">${esc(initials(name))}</div>
        <div class="company-body">
          <div class="company-head">
            <h3 class="company-name">${esc(name)}</h3>
            <button
              class="save-btn${isSaved ? ' is-saved' : ''}"
              type="button"
              data-save-btn
              data-cid="${esc(cid)}"
            >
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
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="9" y1="13" x2="15" y2="13"/>
            <line x1="9" y1="17" x2="15" y2="17"/>
          </svg>
          View details
        </button>
        <span class="action-divider" aria-hidden="true"></span>
        <button class="action-btn open-result-btn" type="button">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
            <polyline points="15 3 21 3 21 9"/>
            <line x1="10" y1="14" x2="21" y2="3"/>
          </svg>
          Open results
        </button>
      </div>
    </article>`;
  }

  function skeletonHTML() {
    const row = `<div class="skeleton-row">
      <div class="sk-icon"></div>
      <div class="sk-body">
        <div class="sk-line sk-line-lg"></div>
        <div class="sk-line sk-line-sm"></div>
      </div>
      <div class="sk-button"></div>
    </div>`;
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
    const url = `${API_BASE}/api/search/leads/paginated?q=${encodeURIComponent(query)}&page=${page}&pageSize=${PAGE_SIZE}`;
    const response = await fetch(url, { credentials: 'include' });
    if (handleAuthFailure(response)) throw new Error('auth');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  function appendA(companies) {
    if (!companies.length) return;
    companies.forEach(company => { cacheA[companyId(company)] = company; });
    el.resultsList.insertAdjacentHTML('beforeend', companies.map(company => cardHTML(company)).join(''));
    el.resultsList.hidden = false;
    bindCardButtons(el.resultsList);
  }

  async function loadFirstPageA() {
    const data = await fetchPageA(1);
    currentPageA = 1;
    totalA = data.total || 0;
    hasMoreA = Boolean(data.hasMore);
    if (!currentJobId && data.jobId) currentJobId = data.jobId;
    el.resultsList.innerHTML = '';
    for (const key in cacheA) delete cacheA[key];
    appendA(Array.isArray(data.companies) ? data.companies : []);
    updatePaginationA();
    return el.resultsList.children.length > 0;
  }

  async function loadMoreA() {
    if (loadingA || !hasMoreA) return;
    if (el.loadMoreBtn) el.loadMoreBtn.disabled = true;
    loadingA = true;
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
      console.error('[loadMoreA]', error);
      if (error && error.message === 'auth') return;
      showToast('Could not load more results. Please try again.');
    } finally {
      loadingA = false;
      if (el.loadMoreBtn) el.loadMoreBtn.disabled = false;
    }
  }

  /* ─────── Area B ─────── */
  async function fetchPageB(page) {
    const url = `${API_BASE}/api/leads/history-paginated?page=${page}&pageSize=${PAGE_SIZE}`;
    const response = await fetch(url, { credentials: 'include' });
    if (handleAuthFailure(response)) throw new Error('auth');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  function appendB(companies) {
    if (!companies.length) return;
    companies.forEach(company => { cacheB[companyId(company)] = company; });
    el.recentList.insertAdjacentHTML('beforeend', companies.map(company => cardHTML(company)).join(''));
    bindCardButtons(el.recentList);
  }

  function renderRecentEmpty() {
    if (!el.recentList) return;
    el.recentList.innerHTML = `<div class="recent-empty"><span>No saved companies yet.</span></div>`;
  }
  function renderRecentError() {
    if (!el.recentList) return;
    el.recentList.innerHTML = `
      <div class="recent-empty">
        <span>Could not load saved companies.</span>
        <button type="button" class="empty-cta" id="recentRetryBtn" style="margin-left:8px;">Retry</button>
      </div>`;
    const retry = document.getElementById('recentRetryBtn');
    if (retry) retry.addEventListener('click', () => {
      el.recentList.innerHTML = skeletonHTML();
      loadFirstPageB().catch(() => renderRecentError());
    });
  }

  async function loadFirstPageB() {
    const data = await fetchPageB(1);
    currentPageB = 1;
    totalB = data.total || 0;
    hasMoreB = Boolean(data.hasMore);
    el.recentList.innerHTML = '';
    for (const key in cacheB) delete cacheB[key];
    appendB(Array.isArray(data.companies) ? data.companies : []);
    updatePaginationB();
    return el.recentList.children.length > 0;
  }

  async function loadMoreB() {
    if (loadingB || !hasMoreB) return;
    const button = document.getElementById('loadMoreHistoryBtn');
    if (button) button.disabled = true;
    loadingB = true;
    try {
      const nextPage = currentPageB + 1;
      const data = await fetchPageB(nextPage);
      currentPageB = nextPage;
      totalB = data.total ?? totalB;
      hasMoreB = Boolean(data.hasMore);
      appendB(Array.isArray(data.companies) ? data.companies : []);
      updatePaginationB();
    } catch (error) {
      console.error('[loadMoreB]', error);
      if (error && error.message === 'auth') return;
      showToast('Could not load more saved companies. Please try again.');
    } finally {
      loadingB = false;
      if (button) button.disabled = false;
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
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="16"/>
            <line x1="8" y1="12" x2="16" y2="12"/>
          </svg>
          Show more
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

  /* ─────── Save toggle — original fetch shape; saved state reflected correctly ─────── */
  async function toggleSave(company) {
    const cid = companyId(company);
    const currentlySaved = savedIds.has(cid);

    // Optimistic UI
    if (currentlySaved) savedIds.delete(cid);
    else savedIds.add(cid);
    updateAllSaveButtons(cid);

    try {
      let response;
      if (currentlySaved) {
        response = await fetch(
          `${API_BASE}/api/leads/save-company/${encodeURIComponent(cid)}`,
          { method: 'DELETE', credentials: 'include' }
        );
      } else {
        response = await fetch(`${API_BASE}/api/leads/save-company`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ company })
        });
      }

      if (handleAuthFailure(response)) return;

      if (!response.ok) {
        let detail = '';
        try { detail = await response.text(); } catch {}
        console.error('[toggleSave] failed:', response.status, detail);
        throw new Error(`HTTP ${response.status}`);
      }

      if (currentlySaved) {
        removeFromAreaB(cid);
        showToast('Removed from saved.', 'success');
      } else {
        addToAreaB(company);
        showToast('Company saved.', 'success');
      }
    } catch (error) {
      console.error('[toggleSave]', error);
      // Revert optimistic UI
      if (currentlySaved) savedIds.add(cid);
      else savedIds.delete(cid);
      updateAllSaveButtons(cid);
      if (!(error && error.message === 'auth')) {
        showToast(currentlySaved
          ? "Couldn't unsave company. Please try again."
          : "Couldn't save company. Please try again.");
      }
    }
  }

  /* FIXED: correct dedup — cacheB[cid] is the real check */
  function addToAreaB(company) {
    if (!el.recentList) return;
    const cid = companyId(company);
    if (cacheB[cid]) return;   // already present
    const empty = el.recentList.querySelector('.recent-empty');
    if (empty) empty.remove();
    cacheB[cid] = company;
    el.recentList.insertAdjacentHTML('afterbegin', cardHTML(company));
    bindCardButtons(el.recentList);
    totalB = Math.max(totalB, el.recentList.children.length);
    updatePaginationB();
  }

  function removeFromAreaB(cid) {
    if (!el.recentList) return;
    let target = null;
    el.recentList.querySelectorAll('.company').forEach(card => {
      if (card.dataset.cid === cid) target = card;
    });
    if (target) target.remove();
    delete cacheB[cid];
    totalB = Math.max(0, totalB - 1);
    if (el.recentList.querySelectorAll('.company').length === 0) renderRecentEmpty();
    else updatePaginationB();
  }

  function updateAllSaveButtons(cid) {
    const isSaved = savedIds.has(cid);
    document.querySelectorAll('[data-save-btn]').forEach(button => {
      if (button.dataset.cid !== cid) return;
      button.classList.toggle('is-saved', isSaved);
      const icon = button.querySelector('svg');
      if (icon) icon.setAttribute('fill', isSaved ? 'currentColor' : 'none');
      const label = button.querySelector('span');
      if (label) label.textContent = isSaved ? 'Saved' : 'Save';
    });
  }

  /* ─────── Bind card buttons (delegation) ─────── */
  function bindCardButtons(container) {
    if (!container || container.dataset.delegated === 'true') return;
    container.dataset.delegated = 'true';

    container.addEventListener('click', event => {
      const card = event.target.closest('.company');
      if (!card || !container.contains(card)) return;
      const cid = card.dataset.cid;
      const cache = container === el.resultsList ? cacheA : cacheB;

      if (event.target.closest('.view-details-btn')) {
        const company = cache[cid];
        if (company) openModal(company);
        else showToast('Company details unavailable.');
        return;
      }

      if (event.target.closest('.open-result-btn')) {
        window.location.href = 'Home.html';
        return;
      }

      const saveBtn = event.target.closest('[data-save-btn]');
      if (saveBtn) {
        event.stopPropagation();
        const company = cache[cid];
        if (company) toggleSave(company);
        return;
      }
    });
  }

  /* ─────── Modal (unchanged) ─────── */
  function openModal(company) {
    const name = company.companyName || company.name || 'Unknown Company';
    const information = getInfo(company);
    const summary = getSummary(company);
    const industry = company.industry || '';
    const location = company.location || '';
    const website = company.officialWebsite || company.domain || '';
    const email = company.email || '';
    const phone = company.phoneNumber || '';
    const whyMatched = company.whyMatched || '';
    const confidenceRaw = company.confidenceScore ?? company.qualityScore ?? company.icpFitScore ?? null;
    const sourceReferences = Array.isArray(company.sourceReferences)
      ? company.sourceReferences.filter(r => r && r.url) : [];
    const sourceUrls = Array.isArray(company.sourceUrls) ? company.sourceUrls : [];

    const websiteCandidate = website.startsWith('http') ? website : `https://${website}`;
    const safeWebsite = safeUrl(websiteCandidate);
    const websiteHtml = website && safeWebsite !== '#'
      ? `<a href="${esc(safeWebsite)}" target="_blank" rel="noopener noreferrer">${esc(website)}</a>`
      : `<span class="modal-muted">Not found</span>`;

    const emailHtml = email ? esc(email) : `<span class="modal-muted">Not found</span>`;
    const phoneHtml = phone ? esc(phone) : `<span class="modal-muted">Not found</span>`;

    let sourcesHtml;
    if (sourceReferences.length) {
      sourcesHtml = `<ul class="modal-source-refs">${sourceReferences.map(r => {
        const label = r.label ? esc(r.label) : 'Source';
        const safe = safeUrl(r.url);
        if (safe === '#') return `<li><div class="source-ref-label">${label}</div><span class="modal-muted">${esc(r.url)}</span></li>`;
        return `<li><div class="source-ref-label">${label}</div><a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${esc(safe)}</a></li>`;
      }).join('')}</ul>`;
    } else if (sourceUrls.length) {
      sourcesHtml = `<ul class="modal-source-list">${sourceUrls.map(url => {
        const safe = safeUrl(url);
        if (safe === '#') return `<li><span class="modal-muted">${esc(url)}</span></li>`;
        return `<li><a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a></li>`;
      }).join('')}</ul>`;
    } else {
      sourcesHtml = `<span class="modal-muted">Not found</span>`;
    }

    const confidenceHtml =
      (typeof confidenceRaw === 'number' && Number.isFinite(confidenceRaw)) ||
      (typeof confidenceRaw === 'string' && confidenceRaw.trim().length)
        ? esc(String(confidenceRaw))
        : `<span class="modal-muted">Not found</span>`;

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
      paragraphs.forEach(p => parts.push(`<p class="modal-why-p">${esc(p)}</p>`));
      if (bullets.length) parts.push(`<ul class="modal-why-list">${bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>`);
      whyHtml = parts.join('');
    }

    const html = `
      <div class="company-modal-overlay" id="companyModalOverlay">
        <div class="company-modal-card" role="dialog" aria-modal="true" aria-labelledby="resultsModalTitle" tabindex="-1">
          <button class="company-modal-close" type="button" aria-label="Close">&times;</button>
          <div class="company-modal-head">
            <div class="company-modal-avatar ${gradClass(name)}">${esc(initials(name))}</div>
            <div class="company-modal-headtext"><h2 id="resultsModalTitle">${esc(name)}</h2></div>
          </div>
          <div class="modal-row"><div class="modal-row-label">Industry</div><div class="modal-row-value">${industry ? esc(industry) : '<span class="modal-muted">Not found</span>'}</div></div>
          <div class="modal-row"><div class="modal-row-label">Location</div><div class="modal-row-value">${location ? esc(location) : '<span class="modal-muted">Not found</span>'}</div></div>
          <div class="modal-row"><div class="modal-row-label">Official website</div><div class="modal-row-value">${websiteHtml}</div></div>
          <div class="modal-block" data-modal-block>
            <div class="modal-block-label">Information</div>
            <p class="modal-info" data-modal-info>${esc(information)}</p>
            <button class="see-more-btn" type="button" data-modal-see-more aria-expanded="false" hidden>See more</button>
          </div>
          <div class="modal-block">
            <div class="modal-block-label">Summary</div>
            <p class="modal-summary">${esc(summary)}</p>
          </div>
          <div class="modal-row"><div class="modal-row-label">Email</div><div class="modal-row-value">${emailHtml}</div></div>
          <div class="modal-row"><div class="modal-row-label">Phone number</div><div class="modal-row-value">${phoneHtml}</div></div>
          <div class="modal-row"><div class="modal-row-label">Source references</div><div class="modal-row-value">${sourcesHtml}</div></div>
          <div class="modal-row"><div class="modal-row-label">Confidence score</div><div class="modal-row-value">${confidenceHtml}</div></div>
          <div class="modal-block">
            <div class="modal-block-label">Why it matched</div>
            <div class="modal-why">${whyHtml}</div>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);
    const overlay = document.getElementById('companyModalOverlay');
    if (!overlay) return;
    const triggerEl = document.activeElement;
    const closeBtn = overlay.querySelector('.company-modal-close');
    const dialogEl = overlay.querySelector('.company-modal-card');

    function onKeydown(e) {
      if (e.key === 'Escape') { closeModal(); return; }
      if (e.key === 'Tab' && dialogEl) {
        const focusables = dialogEl.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    function closeModal() {
      document.removeEventListener('keydown', onKeydown);
      overlay.remove();
      if (triggerEl && typeof triggerEl.focus === 'function') triggerEl.focus();
    }
    document.addEventListener('keydown', onKeydown);
    overlay.addEventListener('click', event => { if (event.target === overlay) closeModal(); });
    if (closeBtn) { closeBtn.addEventListener('click', closeModal); closeBtn.focus(); }

    const block = overlay.querySelector('[data-modal-block]');
    const informationElement = overlay.querySelector('[data-modal-info]');
    const seeMoreButton = overlay.querySelector('[data-modal-see-more]');
    if (block && informationElement && seeMoreButton) {
      requestAnimationFrame(() => {
        const lineHeight = parseFloat(getComputedStyle(informationElement).lineHeight) || 20;
        const fullHeight = informationElement.scrollHeight;
        if (fullHeight > lineHeight * 3 + 2) seeMoreButton.hidden = false;
      });
      seeMoreButton.addEventListener('click', () => {
        const isExpanded = block.classList.toggle('is-expanded');
        seeMoreButton.textContent = isExpanded ? 'See less' : 'See more';
        seeMoreButton.setAttribute('aria-expanded', String(isExpanded));
      });
    }
  }

  /* ─────── Load saved IDs — FIXED: clear before repopulate ─────── */
  async function loadSavedIds() {
    try {
      const response = await fetch(`${API_BASE}/api/leads/saved-companies`, { credentials: 'include' });
      if (handleAuthFailure(response)) return;
      if (!response.ok) return;
      const data = await response.json();
      const companies = Array.isArray(data?.companies) ? data.companies : [];

      savedIds.clear();   // ✅ FIX: prevents stale IDs accumulating
      companies.forEach(company => {
        const id = company.companyId != null ? String(company.companyId) : companyId(company);
        if (id && id.length > 0) savedIds.add(id);
      });
    } catch (error) {
      console.warn('[loadSavedIds]', error);
    }
  }

  /* ─────── Stream ─────── */
  async function runStream(searchQuery) {
    streamController = new AbortController();
    const streamTimer = setTimeout(() => streamController.abort(), STREAM_TIMEOUT_MS);

    let response;
    try {
      response = await fetch(`${API_BASE}/api/search/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        credentials: 'include',
        body: JSON.stringify({ q: searchQuery }),
        signal: streamController.signal,
      });
    } catch (error) {
      clearTimeout(streamTimer);
      throw error;
    }

    if (handleAuthFailure(response)) { clearTimeout(streamTimer); throw new Error('auth'); }
    if (!response.ok) { clearTimeout(streamTimer); throw new Error('stream failed'); }
    if (!response.body) { clearTimeout(streamTimer); throw new Error('no stream body'); }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let completed = false;
    let serverError = null;

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        if (buffer.length > MAX_SSE_BUFFER) {
          serverError = 'Response too large. Please try again.';
          try { await reader.cancel(); } catch {}
          break;
        }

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

          if (eventName === 'job_started' || eventName === 'started') {
            try {
              const payload = JSON.parse(dataLines.join('\n'));
              if (payload?.jobId) currentJobId = payload.jobId;
            } catch { /* ignore */ }
          }

          if (eventName === 'research_completed') {
            completed = true;
            try { await reader.cancel(); } catch {}
            clearTimeout(streamTimer);
            return true;
          }

          if (eventName === 'error' || eventName === 'failed') {
            let message = 'Research failed. Please try again.';
            try {
              const payload = JSON.parse(dataLines.join('\n'));
              message = payload?.message || payload?.error?.message || message;
            } catch (parseError) {
              console.warn('[ResultsV2] Could not parse SSE error payload:', parseError);
            }
            serverError = message;
            try { await reader.cancel(); } catch {}
            break;
          }
        }
        if (serverError) break;
      }
    } finally {
      clearTimeout(streamTimer);
      try { reader.releaseLock?.(); } catch {}
    }

    if (serverError) {
      showFailureBanner(serverError, () => boot(true));
      stopThinkingImmediately();
      return false;
    }
    if (!completed) {
      showFailureBanner('Connection lost. Please try again.', () => boot(true));
      stopThinkingImmediately();
      return false;
    }
    return true;
  }

  /* ─────── Feedback Modal ─────── */
  const feedbackModal = document.getElementById('feedbackModal');
  const closeFeedbackButton = document.getElementById('closeFeedbackBtn');
  const sendFeedbackButton = document.getElementById('sendFeedbackBtn');
  const starsContainer = document.getElementById('starsContainer');
  const feedbackComment = document.getElementById('feedbackComment');
  let selectedRating = 0;

  function showFeedbackModal(jobId) {
    if (!feedbackModal) return;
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
    if (feedbackTimer) { clearTimeout(feedbackTimer); feedbackTimer = null; }
  }
  function updateStarsVisual(rating) {
    if (!starsContainer) return;
    const stars = starsContainer.querySelectorAll('svg');
    stars.forEach((star, index) => {
      if (index < rating) {
        star.setAttribute('fill', '#FBBF24');
        star.setAttribute('stroke', '#FBBF24');
      } else {
        star.setAttribute('fill', 'none');
        star.setAttribute('stroke', '#8B949E');
      }
    });
  }
  if (starsContainer) {
    const stars = starsContainer.querySelectorAll('svg');
    stars.forEach((star, index) => {
      const ratingValue = index + 1;
      star.addEventListener('mouseenter', () => updateStarsVisual(ratingValue));
      star.addEventListener('click', () => {
        selectedRating = ratingValue;
        updateStarsVisual(selectedRating);
        const err = document.getElementById('feedbackError');
        if (err) err.remove();
      });
    });
    starsContainer.addEventListener('mouseleave', () => updateStarsVisual(selectedRating));
  }
  if (closeFeedbackButton) {
    closeFeedbackButton.addEventListener('click', event => {
      event.preventDefault();
      hideFeedbackModal();
    });
  }
  if (feedbackModal) {
    feedbackModal.addEventListener('click', event => {
      if (event.target === feedbackModal) hideFeedbackModal();
    });
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && feedbackModal && !feedbackModal.hidden) hideFeedbackModal();
  });
  window.addEventListener('pagehide', () => {
    if (feedbackModal && !feedbackModal.hidden) document.body.style.overflow = '';
    if (feedbackTimer) { clearTimeout(feedbackTimer); feedbackTimer = null; }
  });

  if (sendFeedbackButton) {
    sendFeedbackButton.addEventListener('click', async () => {
      const existing = document.getElementById('feedbackError');
      if (existing) existing.remove();

      if (selectedRating === 0) {
        const err = document.createElement('div');
        err.id = 'feedbackError';
        err.textContent = 'Please select a star rating before sending.';
        err.style.cssText = 'color:#c0392b;font-size:13px;margin-top:8px;';
        if (starsContainer && starsContainer.parentElement) starsContainer.parentElement.appendChild(err);
        return;
      }
      if (!currentJobId) { showToast('No job to send feedback for.'); return; }

      sendFeedbackButton.disabled = true;
      sendFeedbackButton.textContent = 'Sending...';
      try {
        const response = await fetch(`${API_BASE}/api/leads/feedback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            jobId: currentJobId,
            rating: selectedRating,
            comment: feedbackComment ? feedbackComment.value : ''
          })
        });
        if (handleAuthFailure(response)) return;
        if (!response.ok) throw new Error('Failed to send');
        hideFeedbackModal();
        showToast('Feedback sent. Thank you!', 'success');
      } catch (error) {
        console.error(error);
        if (!(error && error.message === 'auth')) {
          showToast('Could not send feedback. Please try again.');
        }
      } finally {
        sendFeedbackButton.disabled = false;
        sendFeedbackButton.textContent = 'Send';
      }
    });
  }

  function renderResultsEmpty() {
    if (!el.resultsList) return;
    el.resultsList.hidden = false;
    el.resultsList.innerHTML = `
      <div class="results-empty">
        <h3>No companies found</h3>
        <p>We couldn't find any companies matching "${esc(query || '')}".</p>
        <a href="Home.html" class="empty-cta">Try another search</a>
      </div>
    `;
  }

  /* ─────── Boot — FIXED: stages appear INSTANTLY on query ─────── */
  async function boot(isRetry = false) {
    if (booted && !isRetry) return;
    booted = true;
    hideFailureBanner();

    const params = new URLSearchParams(location.search);
    query = (params.get('q') || '').trim() || null;

    /* ─────── INSTANT: show thinking card before any await ─────── */
    if (query && el.thinkingCard && el.freshPlaceholder) {
      if (el.resultsList) el.resultsList.hidden = true;
      if (el.loadMoreContainer) el.loadMoreContainer.hidden = true;
      if (el.freshPlaceholder) el.freshPlaceholder.hidden = false;
      if (el.thinkingCard) el.thinkingCard.hidden = false;
      beginStages();
    }

    if (isRetry) {
      currentPageA = 0; totalA = 0; hasMoreA = false; loadingA = false;
      currentPageB = 0; totalB = 0; hasMoreB = false; loadingB = false;
      currentJobId = null;
      for (const k in cacheA) delete cacheA[k];
      for (const k in cacheB) delete cacheB[k];
      if (el.resultsList) el.resultsList.innerHTML = '';
    }

    if (el.recentList) el.recentList.innerHTML = skeletonHTML();
    await loadSavedIds();

    let bLoaded = false;
    try {
      await loadFirstPageB();
      bLoaded = true;
    } catch (error) {
      console.warn('[B]', error);
      if (!(error && error.message === 'auth')) renderRecentError();
    }

    if (!query) {
      hideThinking();
      if (el.resultsList) el.resultsList.hidden = true;
      if (el.loadMoreContainer) el.loadMoreContainer.hidden = true;
      if (el.freshPlaceholder) el.freshPlaceholder.hidden = false;
      if (el.thinkingCard) el.thinkingCard.hidden = true;
      return;
    }

    let hasCachedResults = false;
    try { hasCachedResults = await loadFirstPageA(); }
    catch (error) { console.warn('[A]', error); }

    if (hasCachedResults) {
      stopThinkingImmediately();
      hideThinking();
      return;
    }

    try {
      const searchCompleted = await runStream(query);
      if (searchCompleted) {
        const hasResults = await loadFirstPageA();
        if (!hasResults) renderResultsEmpty();
        endStages();
        if (currentJobId) {
          if (feedbackTimer) clearTimeout(feedbackTimer);
          feedbackTimer = setTimeout(() => {
            if (currentJobId) showFeedbackModal(currentJobId);
          }, 1200);
        }
        if (!bLoaded) {
          try { await loadFirstPageB(); } catch { /* ignore */ }
        }
      }
    } catch (error) {
      console.error(error);
      stopThinkingImmediately();
      if (error && error.message === 'auth') return;
      showFailureBanner('Network error. Please check your connection and try again.', () => boot(true));
    }
  }

  if (el.loadMoreBtn) el.loadMoreBtn.addEventListener('click', loadMoreA);

  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      loadSavedIds().then(() => {
        document.querySelectorAll('[data-save-btn]').forEach(btn => {
          const cid = btn.dataset.cid;
          if (cid) updateAllSaveButtons(cid);
        });
      });
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => boot(false));
  } else {
    boot(false);
  }
})();
