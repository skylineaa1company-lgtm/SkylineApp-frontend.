/* ResultsV2.js — Skyline AI Results page (staged thinking + skeleton + save + modal info/summary + FEEDBACK) */
(() => {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const PAGE_SIZE = 10;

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
    retryBtn: document.getElementById('retryBtn'),
    recentList: document.getElementById('recentList'),
  };

  let query = null;
  let currentPageA = 0;
  let totalA = 0;
  let hasMoreA = false;
  let loadingA = false;
  const cacheA = {};
  let currentJobId = null;   // ⭐ jobId of currently loaded fresh results

  let currentPageB = 0;
  let totalB = 0;
  let hasMoreB = false;
  let loadingB = false;
  const cacheB = {};

  const savedIds = new Set();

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
    return c.companyDescription || c.companyInformation || c.description || 'No description.';
  }
  function getSummary(c) {
    return c.companySummary || 'No summary.';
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
    stageTimers.forEach(t => clearTimeout(t));
    stageTimers = [];
    if (el.thinkingStill) el.thinkingStill.hidden = true;
    for (let i = 0; i < THINKING_STAGES.length; i++) setStageState(i, 'pending');
  }

  function beginStages() {
    resetStages();
    let cumulative = 0;
    THINKING_STAGES.forEach((stage, i) => {
      const startAt = cumulative;
      const t1 = setTimeout(() => {
        for (let j = 0; j < i; j++) setStageState(j, 'complete');
        setStageState(i, 'active');
        if (i === THINKING_STAGES.length - 1) {
          const t2 = setTimeout(() => {
            if (el.thinkingStill) el.thinkingStill.hidden = false;
          }, 12000);
          stageTimers.push(t2);
        }
      }, startAt);
      stageTimers.push(t1);
      if (stage.duration !== Infinity) cumulative += stage.duration;
    });
  }

  function endStages() {
    stageTimers.forEach(t => clearTimeout(t));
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
  function showError(msg) {
    endStages();
    if (el.freshPlaceholder) el.freshPlaceholder.hidden = true;
    if (el.resultsList) el.resultsList.hidden = true;
    if (el.loadMoreContainer) el.loadMoreContainer.hidden = true;
    if (el.failedCard) {
      el.failedCard.hidden = false;
      if (el.failedText) el.failedText.textContent = msg || 'Error';
    }
  }

  /* ─────── Card HTML (no info / no summary) ─────── */
  function cardHTML(c) {
    const name = c.companyName || c.name || 'Unknown Company';
    const industry = c.industry || '';
    const location = c.location || '';
    const size = c.companySize || '';
    const email = c.email || '';
    const predicted = c.emailStatus === 'predicted';
    const cid = companyId(c);
    const isSaved = savedIds.has(cid);

    return `<article class="company" data-cid="${esc(cid)}">
      <div class="company-main">
        <div class="company-logo ${gradClass(name)}">${esc(initials(name))}</div>
        <div class="company-body">
          <div class="company-head">
            <h3 class="company-name">${esc(name)}</h3>
            <button class="save-btn${isSaved ? ' is-saved' : ''}" type="button" data-save-btn data-cid="${esc(cid)}">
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

  /* ─────── Skeleton ─────── */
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
    bindCardButtons(el.resultsList, cacheA);
  }

  async function loadFirstPageA() {
    const data = await fetchPageA(1);
    currentPageA = 1;
    totalA = data.total || 0;
    hasMoreA = !!data.hasMore;
    currentJobId = data.jobId || null;   // ⭐ capture jobId from paginated response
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
      // keep currentJobId if not set yet
      if (!currentJobId && data.jobId) currentJobId = data.jobId;
      appendA(Array.isArray(data.companies) ? data.companies : []);
      updatePaginationA();
    } catch (err) {
      console.error('[loadMoreA]', err);
    } finally {
      loadingA = false;
      if (el.loadMoreBtn) el.loadMoreBtn.disabled = false;
    }
  }

  /* ─────── Area B ─────── */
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
    el.recentList.insertAdjacentHTML('beforeend', companies.map(cardHTML).join(''));
    bindCardButtons(el.recentList, cacheB);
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
    const btn = document.getElementById('loadMoreHistoryBtn');
    if (btn) btn.disabled = true;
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
      if (btn) btn.disabled = false;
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
    const counter = document.getElementById('historyPaginationCounter');
    if (!hasMoreB || shown === 0) {
      footer.hidden = true;
    } else {
      footer.hidden = false;
      if (counter) counter.innerHTML = `Showing <strong>${shown}</strong> of <strong>${totalB}</strong>`;
    }
  }

  /* ─────── Save toggle ─────── */
  async function toggleSave(company) {
    const cid = companyId(company);
    const currentlySaved = savedIds.has(cid);
    if (currentlySaved) savedIds.delete(cid); else savedIds.add(cid);
    updateAllSaveButtons(cid);

    try {
      let res;
      if (currentlySaved) {
        res = await fetch(`${API_BASE}/api/leads/save-company/${encodeURIComponent(cid)}`, {
          method: 'DELETE', credentials: 'include'
        });
      } else {
        res = await fetch(`${API_BASE}/api/leads/save-company`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ company })
        });
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      console.error('[toggleSave]', err);
      if (currentlySaved) savedIds.add(cid); else savedIds.delete(cid);
      updateAllSaveButtons(cid);
    }
  }

  function updateAllSaveButtons(cid) {
    const isSaved = savedIds.has(cid);
    document.querySelectorAll(`[data-save-btn][data-cid="${cssEscape(cid)}"]`).forEach(btn => {
      btn.classList.toggle('is-saved', isSaved);
      const icon = btn.querySelector('svg');
      if (icon) icon.setAttribute('fill', isSaved ? 'currentColor' : 'none');
      const label = btn.querySelector('span');
      if (label) label.textContent = isSaved ? 'Saved' : 'Save';
    });
  }

  function cssEscape(s) {
    return String(s).replace(/[^a-zA-Z0-9_-]/g, ch => '\\' + ch);
  }

  /* ─────── Bind card buttons ─────── */
  function bindCardButtons(container, cache) {
    container.querySelectorAll('.view-details-btn:not([data-attached])').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const card = e.target.closest('.company');
        const idx = Array.from(container.children).indexOf(card);
        if (cache[idx]) openModal(cache[idx]);
      });
      btn.dataset.attached = 'true';
    });
    container.querySelectorAll('.open-result-btn:not([data-attached])').forEach(btn => {
      btn.addEventListener('click', () => { window.location.href = 'Home.html'; });
      btn.dataset.attached = 'true';
    });
    container.querySelectorAll('[data-save-btn]:not([data-attached])').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const card = btn.closest('.company');
        const idx = Array.from(container.children).indexOf(card);
        const company = cache[idx];
        if (company) toggleSave(company);
      });
      btn.dataset.attached = 'true';
    });
  }

  /* ─────── Modal (all fields, always shown, stacked layout) ─────── */
  function openModal(c) {
    const name = c.companyName || c.name || 'Unknown Company';
    const info = getInfo(c);
    const summary = getSummary(c);
    const industry = c.industry || '';
    const location = c.location || '';
    const website = c.officialWebsite || c.domain || '';
    const email = c.email || '';
    const phone = c.phoneNumber || '';
    const whyMatched = c.whyMatched || '';
    const confidenceScore = c.confidenceScore ?? c.qualityScore ?? c.icpFitScore ?? null;

    const sourceRefs = Array.isArray(c.sourceReferences) ? c.sourceReferences.filter(r => r && r.url) : [];
    const sourceUrls = Array.isArray(c.sourceUrls) ? c.sourceUrls : [];

    const websiteHtml = website
      ? `<a href="${esc(website.startsWith('http') ? website : 'https://' + website)}" target="_blank" rel="noopener">${esc(website)}</a>`
      : `<span class="modal-muted">Not found</span>`;

    const emailHtml = email ? esc(email) : `<span class="modal-muted">Not found</span>`;
    const phoneHtml = phone ? esc(phone) : `<span class="modal-muted">Not found</span>`;

    let sourcesHtml;
    if (sourceRefs.length) {
      sourcesHtml = `<ul class="modal-source-refs">${sourceRefs.map(r => {
        const label = r.label ? esc(r.label) : 'Source';
        const url = esc(r.url);
        return `<li><div class="source-ref-label">${label}</div><a href="${url}" target="_blank" rel="noopener">${url}</a></li>`;
      }).join('')}</ul>`;
    } else if (sourceUrls.length) {
      sourcesHtml = `<ul class="modal-source-list">${sourceUrls.map(u => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a></li>`).join('')}</ul>`;
    } else {
      sourcesHtml = `<span class="modal-muted">Not found</span>`;
    }

    const confidenceHtml = (confidenceScore !== null && confidenceScore !== undefined && confidenceScore !== '')
      ? esc(String(confidenceScore))
      : `<span class="modal-muted">Not found</span>`;

    // ─── Why it matched: split into paragraphs + bullet list ───
    let whyHtml;
    if (!whyMatched || !whyMatched.trim()) {
      whyHtml = `<span class="modal-muted">Not found</span>`;
    } else {
      const lines = whyMatched.split(/\r?\n/);
      const paragraphs = [];
      const bullets = [];
      for (const raw of lines) {
        const line = raw.trim();
        if (!line) continue;
        if (line.startsWith('- ')) {
          bullets.push(line.slice(2).trim());
        } else if (line === '-') {
          continue;
        } else {
          paragraphs.push(line);
        }
      }
      const parts = [];
      paragraphs.forEach(p => parts.push(`<p class="modal-why-p">${esc(p)}</p>`));
      if (bullets.length) {
        parts.push(`<ul class="modal-why-list">${bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>`);
      }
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

          <div class="modal-row">
            <div class="modal-row-label">Industry</div>
            <div class="modal-row-value">${industry ? esc(industry) : '<span class="modal-muted">Not found</span>'}</div>
          </div>

          <div class="modal-row">
            <div class="modal-row-label">Location</div>
            <div class="modal-row-value">${location ? esc(location) : '<span class="modal-muted">Not found</span>'}</div>
          </div>

          <div class="modal-row">
            <div class="modal-row-label">Official website</div>
            <div class="modal-row-value">${websiteHtml}</div>
          </div>

          <div class="modal-block" data-modal-block>
            <div class="modal-block-label">Information</div>
            <p class="modal-info" data-modal-info>${esc(info)}</p>
            <button class="see-more-btn" type="button" data-modal-see-more hidden>See more</button>
          </div>

          <div class="modal-block">
            <div class="modal-block-label">Summary</div>
            <p class="modal-summary">${esc(summary)}</p>
          </div>

          <div class="modal-row">
            <div class="modal-row-label">Email</div>
            <div class="modal-row-value">${emailHtml}</div>
          </div>

          <div class="modal-row">
            <div class="modal-row-label">Phone number</div>
            <div class="modal-row-value">${phoneHtml}</div>
          </div>

          <div class="modal-row">
            <div class="modal-row-label">Source references</div>
            <div class="modal-row-value">${sourcesHtml}</div>
          </div>

          <div class="modal-row">
            <div class="modal-row-label">Confidence score</div>
            <div class="modal-row-value">${confidenceHtml}</div>
          </div>

          <div class="modal-block">
            <div class="modal-block-label">Why it matched</div>
            <div class="modal-why">${whyHtml}</div>
          </div>

        </div>
      </div>`;

    document.body.insertAdjacentHTML('beforeend', html);
    const overlay = document.getElementById('companyModalOverlay');
    const close = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    overlay.querySelector('.company-modal-close').addEventListener('click', close);

    const block = overlay.querySelector('[data-modal-block]');
    const infoEl = overlay.querySelector('[data-modal-info]');
    const btn = overlay.querySelector('[data-modal-see-more]');
    if (block && infoEl && btn) {
      requestAnimationFrame(() => {
        const lineHeight = parseFloat(getComputedStyle(infoEl).lineHeight) || 20;
        const fullHeight = infoEl.scrollHeight;
        if (fullHeight > lineHeight * 3 + 2) btn.hidden = false;
      });
      btn.addEventListener('click', () => {
        const expanded = block.classList.toggle('is-expanded');
        btn.textContent = expanded ? 'See less' : 'See more';
      });
    }
  }

  /* ─────── Load saved IDs ─────── */
  async function loadSavedIds() {
    try {
      const res = await fetch(`${API_BASE}/api/leads/saved-companies`, { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      const companies = Array.isArray(data?.companies) ? data.companies : [];
      companies.forEach(c => { if (c.companyId) savedIds.add(c.companyId); });
    } catch (err) {
      console.warn('[loadSavedIds]', err);
    }
  }

  /* ─────── Stream ─────── */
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

  /* ─────── Feedback Modal ─────── */
  const feedbackModal = document.getElementById('feedbackModal');
  const closeFeedbackBtn = document.getElementById('closeFeedbackBtn');
  const sendFeedbackBtn = document.getElementById('sendFeedbackBtn');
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

  // ✅ FIXED: Ensure listeners are attached safely
  if (starsContainer) {
    const stars = starsContainer.querySelectorAll('svg');
    stars.forEach((star, index) => {
      const ratingValue = index + 1;
      star.addEventListener('mouseenter', () => updateStarsVisual(ratingValue));
      star.addEventListener('click', () => {
        selectedRating = ratingValue;
        updateStarsVisual(selectedRating);
      });
    });
    starsContainer.addEventListener('mouseleave', () => {
      updateStarsVisual(selectedRating);
    });
  }

  // ✅ FIXED: Cancel button logic
  if (closeFeedbackBtn) {
    closeFeedbackBtn.addEventListener('click', (e) => {
      e.preventDefault();
      hideFeedbackModal();
    });
  }
  
  // ✅ ADDED: Click outside to close
  if (feedbackModal) {
    feedbackModal.addEventListener('click', (e) => {
      if (e.target === feedbackModal) {
        hideFeedbackModal();
      }
    });
  }

  if (sendFeedbackBtn) {
    sendFeedbackBtn.addEventListener('click', async () => {
      if (selectedRating === 0) {
        alert('Please select a star rating before sending.');
        return;
      }
      if (!currentJobId) {
        alert('No job to send feedback for.');
        return;
      }
      sendFeedbackBtn.disabled = true;
      sendFeedbackBtn.textContent = 'Sending...';
      try {
        const res = await fetch(`${API_BASE}/api/leads/feedback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            jobId: currentJobId,
            rating: selectedRating,
            comment: feedbackComment ? feedbackComment.value : ''
          })
        });
        if (!res.ok) throw new Error('Failed to send');
        hideFeedbackModal();
      } catch (err) {
        console.error(err);
        alert('Could not send feedback. Please try again.');
      } finally {
        sendFeedbackBtn.disabled = false;
        sendFeedbackBtn.textContent = 'Send';
      }
    });
  }

  /* ─────── Boot ─────── */
  async function boot() {
    const params = new URLSearchParams(location.search);
    query = (params.get('q') || '').trim() || null;

    if (el.recentList) el.recentList.innerHTML = skeletonHTML();

    await loadSavedIds();

    try { await loadFirstPageB(); } catch (e) {
      console.warn('[B]', e);
      if (el.recentList) el.recentList.innerHTML = `<div class="recent-empty"><span>No saved companies yet.</span></div>`;
    }

    if (!query) {
      hideThinking();
      if (el.resultsList) el.resultsList.hidden = true;
      if (el.loadMoreContainer) el.loadMoreContainer.hidden = true;
      if (el.freshPlaceholder) el.freshPlaceholder.hidden = false;
      if (el.thinkingCard) el.thinkingCard.hidden = true;
      return;
    }

    // Try loading existing (cached) results first — NO feedback modal on cached
    try {
      const has = await loadFirstPageA();
      if (has) { 
        hideThinking(); 
        return; // ⭐ STOP HERE. Do not show modal for cached results.
      }
    } catch (err) {
      console.warn('[A]', err);
    }

    // No cached results — run fresh search
    if (el.resultsList) el.resultsList.hidden = true;
    if (el.loadMoreContainer) el.loadMoreContainer.hidden = true;
    if (el.freshPlaceholder) el.freshPlaceholder.hidden = false;
    if (el.thinkingCard) el.thinkingCard.hidden = false;
    beginStages();

    try {
      const ok = await runStream(query);
      if (ok) {
        endStages();
        await loadFirstPageB();
        const has = await loadFirstPageA();
        if (!has) {
          showError('No companies found.');
        } else if (currentJobId) {
          // ⭐ Only prompt feedback after a FRESH search with a valid jobId
          setTimeout(() => showFeedbackModal(currentJobId), 1200);
        }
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
