/* Results.js — Skyline AI Results page */

(() => {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const BACKEND_ENABLED = true;
  const AVATAR_PALETTE_SIZE = 41;
  const PAGE_SIZE = 10;

  const el = {
    queryLine:      document.getElementById('queryLine'),
    researchCard:   document.getElementById('researchCard'),
    researchStatus: document.getElementById('researchStatus'),
    progressFill:   document.getElementById('progressFill'),
    timeline:       document.getElementById('timeline'),
    placeholder:    document.getElementById('placeholder'),
    resultsList:    document.getElementById('resultsList'),
    failedCard:     document.getElementById('failedCard'),
    retryBtn:       document.getElementById('retryBtn'),
    recentList:     document.getElementById('recentList'),
    recentTitle:    document.querySelector('.recent-title'),
    recentSub:      document.querySelector('.recent-sub'),
  };

  let currentParams = null;
  let lastCompanies = [];
  let currentLeads = [];

  let allCompanies = [];
  let filteredCompanies = [];
  let visibleCount = 0;
  let savedCompanyIds = new Set();
  let currentSearchTerm = '';

  /* ---------- helpers ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[ch]));
  const initials = n => String(n).trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';

  function avatarGradientClass(name) {
    const s = String(name || '').trim() || '?';
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    const idx = (h % AVATAR_PALETTE_SIZE) + 1;
    return `avatar-g${idx}`;
  }

  function generateCompanyId(company) {
    const name = (company.companyName || company.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const domain = (company.officialWebsite || company.domain || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${name}-${domain}`;
  }

  function getCompanySizeLabel(sizeStr) {
    if (!sizeStr) return 'Startup';
    const str = String(sizeStr).toLowerCase();

    const cleaned = str.replace(/[,\s]/g, '');
    const numMatch = cleaned.match(/\d+/);
    
    if (numMatch) {
      const num = parseInt(numMatch[0], 10);
      if (num >= 1 && num <= 10) return 'Micro';
      if (num >= 11 && num <= 50) return 'Small';
      if (num >= 51 && num <= 250) return 'Medium';
      if (num >= 251 && num <= 1000) return 'Large';
      if (num > 1000) return 'Enterprise';
    }

    if (str.includes('micro')) return 'Micro';
    if (str.includes('small')) return 'Small';
    if (str.includes('medium')) return 'Medium';
    if (str.includes('large')) return 'Large';
    if (str.includes('enterprise')) return 'Enterprise';
    if (str.includes('startup')) return 'Startup';

    return 'Startup';
  }

  function readParamsFromURL() {
    const p = new URLSearchParams(location.search);
    const q = (p.get('q') || '').trim();
    const isNew = p.get('new') === '1';
    if (!q) return { q: null, isNew: false };
    return { q, isNew };
  }

  function stripNewParam() {
    const p = new URLSearchParams(location.search);
    if (!p.has('new')) return;
    p.delete('new');
    const newUrl = `${location.pathname}${p.toString() ? '?' + p.toString() : ''}`;
    history.replaceState(null, '', newUrl);
  }

  /* ---------- headings ---------- */
  const HEADING_ORIGINAL = { title: 'Recent result sets', sub: 'Previous research' };
  function setHeading(mode) {
    if (!el.recentTitle) return;
    if (mode === 'results') {
      el.recentTitle.textContent = 'Company results';
      if (el.recentSub) el.recentSub.textContent = 'Companies that match your search';
    } else {
      el.recentTitle.textContent = HEADING_ORIGINAL.title;
      if (el.recentSub) el.recentSub.textContent = HEADING_ORIGINAL.sub;
    }
  }

  /* ---------- skeleton ---------- */
  function showRecentSkeleton() {
    el.recentList.innerHTML = `
      <div class="recent-skeleton">
        <div class="skeleton-row">
          <div class="sk-icon"></div>
          <div class="sk-body">
            <div class="sk-line sk-line-lg"></div>
            <div class="sk-line sk-line-sm"></div>
          </div>
          <div class="sk-button"></div>
        </div>
        <div class="skeleton-row">
          <div class="sk-icon"></div>
          <div class="sk-body">
            <div class="sk-line sk-line-lg"></div>
            <div class="sk-line sk-line-sm"></div>
          </div>
          <div class="sk-button"></div>
        </div>
      </div>
    `;
  }

  /* ---------- Area A (fresh results) ---------- */
  function showResearching() {
    el.researchCard.hidden = false;
    el.failedCard.hidden   = true;
    el.placeholder.hidden = false;
    el.placeholder.innerHTML = `
      <span class="ph-icon" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M8 4h12l6 6v18a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>
          <path d="M20 4v6h6"/>
          <circle cx="16" cy="17" r="3.5"/>
          <path d="M18.5 19.5L21 22"/>
        </svg>
      </span>
      <div class="ph-text">
        <div class="ph-title">New company results will appear here</div>
        <div class="ph-sub">when research is complete.</div>
      </div>
    `;
    el.resultsList.hidden = true;
  }

  function showAreaAComplete(companies) {
    el.researchCard.hidden = true;
    el.failedCard.hidden   = true;
    if (!companies || companies.length === 0) {
      el.placeholder.hidden = false;
      el.placeholder.innerHTML = `
        <span class="ph-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
          </svg>
        </span>
        <div class="ph-text">
          <div class="ph-title">No companies matched your search</div>
          <div class="ph-sub">Try a different description on Home.</div>
        </div>
      `;
      el.resultsList.hidden = true;
      return;
    }
    el.placeholder.hidden = true;
    el.resultsList.hidden = false;
    el.resultsList.innerHTML = companies.map(companyCard).join('');
  }

  function showAreaAIdle() {
    el.researchCard.hidden = true;
    el.failedCard.hidden   = true;
    el.resultsList.hidden  = true;
    el.placeholder.hidden  = true;
  }

  function showFailed() {
    el.researchCard.hidden = true;
    el.resultsList.hidden  = true;
    el.placeholder.hidden  = true;
    el.failedCard.hidden   = false;
  }

  function renderQueryLine(params) {
    el.queryLine.textContent = params && params.q ? params.q : '';
  }

  /* ---------- timeline ---------- */
  const STAGE_LABEL = { complete: 'Complete', active: 'In progress', waiting: 'Waiting' };
  const STAGE_PROGRESS = { 1: 20, 2: 40, 3: 60, 4: 80, 5: 100 };

  function setStage(n, state) {
    const node = el.timeline.querySelector(`[data-stage="${n}"]`);
    if (!node) return;
    node.dataset.state = state;
    node.querySelector('.tstatus').textContent = STAGE_LABEL[state] || 'Waiting';
    el.progressFill.style.width = `${STAGE_PROGRESS[n] || 0}%`;
    el.progressFill.classList.toggle('is-complete', state === 'complete');
  }
  function markAllComplete() {
    [1,2,3,4,5].forEach(n => setStage(n, 'complete'));
    el.progressFill.style.width = '100%';
    el.researchStatus.textContent = 'Research completed';
  }
  function setStatusText(text) { el.researchStatus.textContent = text; }

  /* ---------- company card (Area A — fresh results) ---------- */
  function companyCard(c) {
    const name     = c.companyName || c.name || 'Unknown company';
    const industry = c.industry || '';
    const location = c.location || '';
    const desc     = c.companyInformation || c.description || 'No description available.';
    const size     = c.companySize || c.size || '';
    const domain   = c.officialWebsite || c.domain || '';
    const email    = c.email || '';
    const predicted = c.emailStatus === 'predicted';
    const gradCls  = avatarGradientClass(name);

    return `
      <article class="company">
        <div class="company-logo ${gradCls}">${esc(initials(name))}</div>
        <div class="company-body">
          <h3 class="company-name">${esc(name)}</h3>
          <div class="company-meta">
            ${industry ? `<span class="meta">${esc(industry)}</span>` : ''}
            ${location ? `
              <span class="meta meta-with-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                  <circle cx="12" cy="10" r="3"/>
                </svg>
                ${esc(location)}
              </span>` : ''}
            ${size ? `<span class="meta">${esc(size)}</span>` : ''}
            ${domain ? `<span class="meta">${esc(domain)}</span>` : ''}
          </div>
          <p class="company-desc">${esc(desc)}</p>
          <div class="company-foot">
            ${email ? `<span class="company-size${predicted ? ' is-predicted' : ''}">${esc(email)}${predicted ? ' (predicted)' : ''}</span>` : ''}
          </div>
        </div>
      </article>
    `;
  }

  /* ---------- /api/leads ---------- */
  async function fetchLeads() {
    if (!BACKEND_ENABLED) return { leads: [], savedCompanyIds: [] };
    try {
      const res = await fetch(`${API_BASE}/api/leads`, { credentials: 'include' });
      if (!res.ok) throw new Error('leads fetch failed');
      const data = await res.json();
      return {
        leads: Array.isArray(data?.leads) ? data.leads : [],
        savedCompanyIds: Array.isArray(data?.savedCompanyIds) ? data.savedCompanyIds : [],
      };
    } catch (err) {
      console.warn('[Results] /api/leads error:', err);
      return null;
    }
  }

  /* ---------- compact search bar in .recent-head ---------- */
  function injectSearchBar() {
    if (document.getElementById('recentSearchInput')) return;

    const head = document.querySelector('.recent-head');
    if (!head) return;

    const searchWrap = document.createElement('div');
    searchWrap.className = 'recent-head-search';
    searchWrap.innerHTML = `
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
      </svg>
      <input
        id="recentSearchInput"
        type="text"
        placeholder="Search companies…"
        autocomplete="off"
      />
    `;

    head.appendChild(searchWrap);

    const input = document.getElementById('recentSearchInput');
    input.addEventListener('input', (e) => {
      currentSearchTerm = e.target.value.trim().toLowerCase();
      applySearchFilter();
    });
  }

  /* ---------- apply search filter (instant) ---------- */
  function applySearchFilter() {
    if (!currentSearchTerm) {
      filteredCompanies = [...allCompanies];
    } else {
      filteredCompanies = allCompanies.filter(r => {
        const name = (r.company.companyName || r.company.name || '').toLowerCase();
        return name.includes(currentSearchTerm);
      });
    }

    visibleCount = 0;
    renderFilteredList();
  }

  /* ---------- render filtered results (synchronous, no loading) ---------- */
  function renderFilteredList() {
    // Completely rebuild the recent area every time
    el.recentList.innerHTML = '';

    // No matches → show empty state
    if (filteredCompanies.length === 0) {
      el.recentList.innerHTML = `
        <div class="recent-search-empty">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8">
            <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
          </svg>
          <span>No companies found matching "${esc(currentSearchTerm)}"</span>
        </div>
      `;
      return;
    }

    // Build fresh container + pagination footer
    el.recentList.innerHTML = `
      <div id="paginated-companies"></div>
      <div class="pagination-footer">
        <div id="pagination-counter" class="pagination-counter"></div>
        <button id="load-more-btn" class="load-more-bar" type="button">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="16"/>
            <line x1="8" y1="12" x2="16" y2="12"/>
          </svg>
          Load more companies
        </button>
      </div>
    `;

    document.getElementById('load-more-btn').addEventListener('click', handleLoadMore);

    // Render first batch synchronously
    renderNextBatchSync();
  }

  /* ---------- synchronous batch render (for search filtering) ---------- */
  function renderNextBatchSync() {
    const container = document.getElementById('paginated-companies');
    const btn = document.getElementById('load-more-btn');
    const counter = document.getElementById('pagination-counter');
    if (!container || !btn || !counter) return;

    const nextBatch = filteredCompanies.slice(visibleCount, visibleCount + PAGE_SIZE);
    visibleCount += nextBatch.length;

    const html = nextBatch.map((r, i) => savedCompanyRow(r, visibleCount - nextBatch.length + i)).join('');
    container.insertAdjacentHTML('beforeend', html);

    container.querySelectorAll('.company-action-bar').forEach(bar => {
      if (bar.dataset.listenerAttached) return;
      const idx = parseInt(bar.dataset.idx, 10);
      if (isNaN(idx) || !filteredCompanies[idx]) return;

      const viewBtn = bar.querySelector('.action-view');
      if (viewBtn) {
        viewBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openCompanyModal(filteredCompanies[idx]);
        });
      }

      const openBtn = bar.querySelector('.action-open');
      if (openBtn) {
        openBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          window.location.href = 'Home.html';
        });
      }
      bar.dataset.listenerAttached = 'true';
    });

    container.querySelectorAll('.save-company-btn').forEach(b => {
      if (b.dataset.listenerAttached) return;
      const idx = parseInt(b.dataset.idx, 10);
      if (isNaN(idx) || !filteredCompanies[idx]) return;

      b.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSaveCompany(b, filteredCompanies[idx].company);
      });
      b.dataset.listenerAttached = 'true';
    });

    const total = filteredCompanies.length;
    if (visibleCount >= total) {
      counter.innerHTML = `Showing all <strong>${total}</strong> companies`;
      btn.style.display = 'none';
    } else {
      counter.innerHTML = `Showing <strong>${visibleCount}</strong> of <strong>${total}</strong> companies`;
      btn.style.display = '';
    }
  }

  /* ---------- Area B: Paginated list ---------- */
  function renderLeadsIntoAreaB(leads) {
    if (leads === null) {
      el.recentList.innerHTML = `
        <div class="recent-empty">
          <span class="re-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5">
              <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
            </svg>
          </span>
          <span>Could not load saved companies.</span>
        </div>
      `;
      return;
    }

    allCompanies = [];
    leads.forEach(lead => {
      const companies = Array.isArray(lead.companies) ? lead.companies : [];
      companies.forEach(company => {
        allCompanies.push({
          company,
          query: lead.query || '',
          leadId: lead.id || '',
        });
      });
    });

    if (allCompanies.length === 0) {
      el.recentList.innerHTML = `
        <div class="recent-empty">
          <span class="re-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5">
              <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
            </svg>
          </span>
          <span>No saved companies yet. Start a search from the Home page.</span>
        </div>
      `;
      return;
    }

    filteredCompanies = [...allCompanies];
    visibleCount = 0;

    el.recentList.innerHTML = `
      <div id="paginated-companies"></div>
      <div class="pagination-footer">
        <div id="pagination-counter" class="pagination-counter"></div>
        <button id="load-more-btn" class="load-more-bar" type="button">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="16"/>
            <line x1="8" y1="12" x2="16" y2="12"/>
          </svg>
          Load more companies
        </button>
      </div>
    `;

    document.getElementById('load-more-btn').addEventListener('click', handleLoadMore);
    loadNextBatch();
  }

  function loadNextBatch() {
    const container = document.getElementById('paginated-companies');
    const btn = document.getElementById('load-more-btn');
    const counter = document.getElementById('pagination-counter');
    if (!container || !btn || !counter) return;

    if (btn.disabled) return;
    btn.disabled = true;
    btn.innerHTML = `<span class="loading-spinner"></span> Loading more companies…`;

    setTimeout(() => {
      const nextBatch = filteredCompanies.slice(visibleCount, visibleCount + PAGE_SIZE);
      visibleCount += nextBatch.length;

      const html = nextBatch.map((r, i) => savedCompanyRow(r, visibleCount - nextBatch.length + i)).join('');
      container.insertAdjacentHTML('beforeend', html);

      container.querySelectorAll('.company-action-bar').forEach(bar => {
        if (bar.dataset.listenerAttached) return;
        const idx = parseInt(bar.dataset.idx, 10);
        if (isNaN(idx) || !filteredCompanies[idx]) return;

        const viewBtn = bar.querySelector('.action-view');
        if (viewBtn) {
          viewBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openCompanyModal(filteredCompanies[idx]);
          });
        }

        const openBtn = bar.querySelector('.action-open');
        if (openBtn) {
          openBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            window.location.href = 'Home.html';
          });
        }
        bar.dataset.listenerAttached = 'true';
      });

      container.querySelectorAll('.save-company-btn').forEach(btn => {
        if (btn.dataset.listenerAttached) return;
        const idx = parseInt(btn.dataset.idx, 10);
        if (isNaN(idx) || !filteredCompanies[idx]) return;

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleSaveCompany(btn, filteredCompanies[idx].company);
        });
        btn.dataset.listenerAttached = 'true';
      });

      const total = filteredCompanies.length;
      if (visibleCount >= total) {
        counter.innerHTML = `Showing all <strong>${total}</strong> companies`;
        btn.style.display = 'none';
      } else {
        counter.innerHTML = `Showing <strong>${visibleCount}</strong> of <strong>${total}</strong> companies`;
        btn.disabled = false;
        btn.innerHTML = `
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="16"/>
            <line x1="8" y1="12" x2="16" y2="12"/>
          </svg>
          Load more companies
        `;
      }
    }, 400);
  }

  function handleLoadMore() {
    if (currentSearchTerm) {
      renderNextBatchSync();
    } else {
      loadNextBatch();
    }
  }

  /* ---------- saved company row with location under query ---------- */
  function savedCompanyRow(r, idx) {
    const c = r.company;
    const name = c.companyName || c.name || 'Unknown company';
    const query = r.query || '';
    const location = c.location || '';
    const sizeLabel = getCompanySizeLabel(c.companySize || c.size || '');
    const gradCls = avatarGradientClass(name);
    const companyId = generateCompanyId(c);
    const isSaved = savedCompanyIds.has(companyId);

    return `
      <article class="saved-company-row" data-idx="${idx}">
        <div class="saved-company-top">
          <div class="saved-company-avatar ${gradCls}">${esc(initials(name))}</div>
          <div class="saved-company-body">
            <div class="saved-company-name">${esc(name)}</div>
            ${query ? `<div class="saved-company-query">${esc(query)}</div>` : ''}
            ${location ? `
              <div class="saved-company-location">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                  <circle cx="12" cy="10" r="3"/>
                </svg>
                ${esc(location)}
              </div>` : ''}
          </div>
          
          <div class="saved-company-actions">
            <span class="saved-size-badge">${esc(sizeLabel)}</span>
            <button class="save-company-btn ${isSaved ? 'is-saved' : ''}" data-idx="${idx}" data-company-id="${esc(companyId)}" type="button">
              <svg viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
              </svg>
              <span>${isSaved ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>
        
        <div class="company-action-bar" data-idx="${idx}">
          <button class="action-btn action-view" type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
              <polyline points="10 9 9 9 8 9"/>
            </svg>
            View details
          </button>
          <div class="action-divider"></div>
          <button class="action-btn action-open" type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
              <polyline points="15 3 21 3 21 9"/>
              <line x1="10" y1="14" x2="21" y2="3"/>
            </svg>
            Open results
          </button>
        </div>
      </article>
    `;
  }

  async function toggleSaveCompany(btn, company) {
    const companyId = generateCompanyId(company);
    const isCurrentlySaved = savedCompanyIds.has(companyId);
    const wasSaved = isCurrentlySaved;

    if (isCurrentlySaved) {
      savedCompanyIds.delete(companyId);
      btn.classList.remove('is-saved');
      btn.querySelector('span').textContent = 'Save';
      btn.querySelector('svg').setAttribute('fill', 'none');
    } else {
      savedCompanyIds.add(companyId);
      btn.classList.add('is-saved');
      btn.querySelector('span').textContent = 'Saved';
      btn.querySelector('svg').setAttribute('fill', 'currentColor');
    }

    btn.disabled = true;

    try {
      const method = wasSaved ? 'DELETE' : 'POST';
      const url = wasSaved
        ? `${API_BASE}/api/leads/save-company/${encodeURIComponent(companyId)}`
        : `${API_BASE}/api/leads/save-company`;

      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: wasSaved ? undefined : JSON.stringify({ company }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      console.error('Save error:', err);
      if (wasSaved) {
        savedCompanyIds.add(companyId);
        btn.classList.add('is-saved');
        btn.querySelector('span').textContent = 'Saved';
        btn.querySelector('svg').setAttribute('fill', 'currentColor');
      } else {
        savedCompanyIds.delete(companyId);
        btn.classList.remove('is-saved');
        btn.querySelector('span').textContent = 'Save';
        btn.querySelector('svg').setAttribute('fill', 'none');
      }
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- full-screen modal ---------- */
  function openCompanyModal(r) {
    const c = r.company;
    const name = c.companyName || c.name || 'Unknown company';
    const desc = c.companyInformation || c.description || 'No description available.';
    const email = c.email || '';
    const emailStatus = c.emailStatus || '';
    const phone = c.phoneNumber || '';
    const query = r.query || '';
    const gradCls = avatarGradientClass(name);

    const industry = c.industry || '';
    const location = c.location || '';
    const companySize = c.companySize || c.size || '';
    const domain = c.officialWebsite || c.domain || '';
    const sizeLabel = getCompanySizeLabel(companySize);
    const whyMatched = c.whyMatched || '';
    const sourceUrls = Array.isArray(c.sourceUrls) ? c.sourceUrls : [];
    const lastVerified = c.lastVerified || '';

    let cleanDate = '';
    if (lastVerified) {
      try {
        const d = new Date(lastVerified);
        if (!isNaN(d.getTime())) {
          cleanDate = d.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: '2-digit'
          });
        } else {
          cleanDate = lastVerified;
        }
      } catch (e) {
        cleanDate = lastVerified;
      }
    }

    const emailBadge = !email ? 'Not found'
      : emailStatus === 'predicted' ? 'Predicted'
      : emailStatus === 'verified' ? 'Verified'
      : '';

    const domainLink = domain
      ? `<a href="${esc(domain.startsWith('http') ? domain : 'https://' + domain)}" target="_blank" rel="noopener">${esc(domain)}</a>`
      : '<span class="modal-muted">Not found</span>';

    let sourceUrlsHtml = '';
    if (sourceUrls.length > 0) {
      const initialSources = sourceUrls.slice(0, 3);
      const remainingCount = sourceUrls.length - 3;

      sourceUrlsHtml = `<ul class="modal-source-list">
        ${initialSources.map(url => `
          <li>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
            </svg>
            <a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a>
          </li>
        `).join('')}
      </ul>`;

      if (remainingCount > 0) {
        sourceUrlsHtml += `
          <div class="source-toggle-wrapper">
            <button class="source-toggle-btn" type="button" data-urls="${esc(JSON.stringify(sourceUrls.slice(3)))}" data-count="${remainingCount}">
              + Show ${remainingCount} more source${remainingCount !== 1 ? 's' : ''}
            </button>
          </div>
          <ul class="modal-source-list hidden-sources" style="display: none;"></ul>
        `;
      }
    } else {
      sourceUrlsHtml = '<span class="modal-muted">No sources available</span>';
    }

    const html = `
      <div class="company-modal-overlay" id="companyModalOverlay">
        <div class="company-modal-card" role="dialog" aria-modal="true">
          <button class="company-modal-close" type="button" aria-label="Close">&times;</button>

          <div class="company-modal-head">
            <div class="company-modal-avatar ${gradCls}">${esc(initials(name))}</div>
            <div class="company-modal-headtext">
              <h2>${esc(name)}</h2>
              ${query ? `<div class="company-modal-query">${esc(query)}</div>` : ''}
            </div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">Description</div>
            <p class="company-modal-desc">${esc(desc)}</p>
          </div>

          ${whyMatched ? `
          <div class="company-modal-section">
            <div class="company-modal-label">Why it matched</div>
            <p class="company-modal-desc">${esc(whyMatched)}</p>
          </div>
          ` : ''}

          ${industry ? `
          <div class="company-modal-section">
            <div class="company-modal-label">Industry</div>
            <div class="company-modal-value">${esc(industry)}</div>
          </div>
          ` : ''}

          ${location ? `
          <div class="company-modal-section">
            <div class="company-modal-label">Location</div>
            <div class="company-modal-value">
              <span class="meta-with-icon" style="font-size: 14px; color: var(--white);">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                  <circle cx="12" cy="10" r="3"/>
                </svg>
                ${esc(location)}
              </span>
            </div>
          </div>
          ` : ''}

          <div class="company-modal-section">
            <div class="company-modal-label">Company Size</div>
            <div class="company-modal-value">${esc(sizeLabel)} ${companySize && companySize !== sizeLabel ? `(${esc(companySize)})` : ''}</div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">Email</div>
            <div class="company-modal-value">
              ${email ? `<span>${esc(email)}</span>${emailBadge ? `<span class="modal-badge ${emailStatus === 'predicted' ? 'is-predicted' : emailStatus === 'verified' ? 'is-verified' : ''}">${esc(emailBadge)}</span>` : ''}` : '<span class="modal-muted">Not found</span>'}
            </div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">Phone</div>
            <div class="company-modal-value">${phone ? esc(phone) : '<span class="modal-muted">Not found</span>'}</div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">Website</div>
            <div class="company-modal-value">${domainLink}</div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">Source URLs</div>
            <div class="company-modal-value">${sourceUrlsHtml}</div>
          </div>

          ${cleanDate ? `
          <div class="company-modal-section">
            <div class="company-modal-label">Last Verified</div>
            <div class="company-modal-value">${esc(cleanDate)}</div>
          </div>
          ` : ''}
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);
    const overlay = document.getElementById('companyModalOverlay');
    const close = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    overlay.querySelector('.company-modal-close').addEventListener('click', close);

    const toggleBtn = overlay.querySelector('.source-toggle-btn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const hiddenList = overlay.querySelector('.hidden-sources');
        const isHidden = hiddenList.style.display === 'none';
        const urls = JSON.parse(toggleBtn.dataset.urls);
        const count = toggleBtn.dataset.count;

        if (isHidden) {
          hiddenList.innerHTML = urls.map(url => `
            <li>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
              </svg>
              <a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a>
            </li>
          `).join('');
          hiddenList.style.display = 'flex';
          toggleBtn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="18 15 12 9 6 15"/></svg> Show fewer sources`;
        } else {
          hiddenList.style.display = 'none';
          hiddenList.innerHTML = '';
          toggleBtn.innerHTML = `+ Show ${count} more source${count !== 1 ? 's' : ''}`;
        }
      });
    }

    document.addEventListener('keydown', function esc(e) {
      if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); }
    }, { once: true });
  }

  /* ---------- SSE pipeline ---------- */
  function startResearch(params) {
    currentParams = params;
    lastCompanies = [];
    showResearching();
    setStatusText('Research in progress');
    setStage(1, 'complete');
    setStage(2, 'complete');
    setStage(3, 'active');
    setStage(4, 'waiting');
    setStage(5, 'waiting');

    if (!BACKEND_ENABLED) return;

    streamSearch(params).catch(err => {
      console.error('stream error:', err);
      showFailed();
    });
  }

  async function streamSearch(params) {
    const res = await fetch(`${API_BASE}/api/search/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
      credentials: 'include',
      body: JSON.stringify({ q: params.q, locations: [], industries: [], sizes: [] }),
    });
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buf = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n\n')) !== -1) {
        const frame = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        handleFrame(frame);
        if (loadState() === 'COMPLETE' || loadState() === 'FAILED') return;
      }
    }
  }

  let pipelineState = null;
  const loadState = () => pipelineState;
  const saveState = (s) => { pipelineState = s; };

  function handleFrame(frame) {
    let event = 'message';
    const data = [];
    frame.split('\n').forEach(l => {
      if (l.startsWith('event:')) event = l.slice(6).trim();
      else if (l.startsWith('data:')) data.push(l.slice(5).trim());
    });
    if (!data.length) return;
    let payload;
    try { payload = JSON.parse(data.join('\n')); } catch { payload = data.join('\n'); }

    switch (event) {
      case 'research_started': setStage(3, 'active'); break;
      case 's1': setStage(1, 'complete'); break;
      case 's2': setStage(2, 'complete'); break;
      case 's3': setStage(3, 'complete'); setStage(4, 'active'); break;
      case 's4': setStage(4, 'complete'); setStage(5, 'active'); break;
      case 's5': {
        lastCompanies = Array.isArray(payload?.companies) ? payload.companies : [];
        setStage(5, 'complete');
        break;
      }
      case 'research_completed':
      case 'done': {
        const companies = Array.isArray(payload?.companies) && payload.companies.length
          ? payload.companies
          : lastCompanies;
        onComplete(companies);
        break;
      }
      case 'error':
        saveState('FAILED');
        showFailed();
        break;
      default:
        if (payload && Array.isArray(payload.companies) && payload.companies.length) {
          lastCompanies = payload.companies;
          onComplete(payload.companies);
        }
    }
  }

  async function onComplete(companies) {
    markAllComplete();
    saveState('COMPLETE');
    setTimeout(() => showAreaAComplete(companies), 500);
    const result = await fetchLeads();
    if (result) {
      currentLeads = result.leads;
      savedCompanyIds = new Set(result.savedCompanyIds);
      renderLeadsIntoAreaB(result.leads);
    }
  }

  /* ---------- retry ---------- */
  el.retryBtn.addEventListener('click', () => {
    if (currentParams) startResearch(currentParams);
    else location.href = 'Home.html';
  });

  /* ---------- boot ---------- */
  async function boot() {
    const { q, isNew } = readParamsFromURL();
    if (isNew) stripNewParam();

    injectSearchBar();

    showRecentSkeleton();
    const resultPromise = fetchLeads();

    renderQueryLine(q ? { q } : null);

    if (!q) {
      el.researchCard.hidden = true;
      el.failedCard.hidden = true;
      el.resultsList.hidden = true;
      
      el.placeholder.hidden = false;
      el.placeholder.innerHTML = `
        <div class="empty-state-card">
          <div class="empty-state-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <circle cx="11" cy="11" r="8"/>
              <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
          </div>
          <h2 class="empty-state-title">No active search</h2>
          <p class="empty-state-desc">Start a company search from Home to see your results here.</p>
          <a href="Home.html" class="empty-state-btn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z"/>
            </svg>
            Go to Home
          </a>
        </div>
      `;

      const result = await resultPromise;
      if (result) {
        currentLeads = result.leads;
        savedCompanyIds = new Set(result.savedCompanyIds);
        renderLeadsIntoAreaB(result.leads);
      } else {
        renderLeadsIntoAreaB(null);
      }
      
      flashRecentHeading();
      return;
    }

    currentParams = { q };

    if (!isNew) {
      showAreaAIdle();
      const result = await resultPromise;
      if (result) {
        currentLeads = result.leads;
        savedCompanyIds = new Set(result.savedCompanyIds);
        renderLeadsIntoAreaB(result.leads);
      } else {
        renderLeadsIntoAreaB(null);
      }
      flashRecentHeading();
      return;
    }

    const result = await resultPromise;
    if (result) {
      currentLeads = result.leads;
      savedCompanyIds = new Set(result.savedCompanyIds);
      renderLeadsIntoAreaB(result.leads);
    } else {
      renderLeadsIntoAreaB(null);
    }
    startResearch(currentParams);
  }

  function flashRecentHeading() {
    if (!el.recentTitle) return;
    el.recentTitle.classList.add('flash-blue');
    setTimeout(() => {
      el.recentTitle.classList.remove('flash-blue');
    }, 1000);
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
