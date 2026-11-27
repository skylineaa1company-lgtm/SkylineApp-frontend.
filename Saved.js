/* Saved.js — Saved companies page (backend-connected + pagination + search + filter modal) */
/* PATCHED: all 24 fixes applied (see inline `FIX 1.1`, `FIX 4.2`, etc.) */

(() => {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const PAGE_SIZE = 10;
  const AVATAR_PALETTE_SIZE = 41;
  const FETCH_TIMEOUT_MS = 15000;     // FIX 2.3 — cold-start tolerance
  const SEARCH_DEBOUNCE_MS = 150;     // FIX 3.7 — debounce

  const el = {
    savedList:       document.getElementById('savedList'),
    savedCount:      document.getElementById('savedCount'),
    savedCountLabel: document.getElementById('savedCountLabel'),
    searchInput:     document.getElementById('searchInput'),
  };

  let allSavedCompanies = [];
  let filteredCompanies = [];
  let visibleCount = 0;
  let currentSearch = '';
  let booted = false;                 // FIX 2.2

  // Filter state
  let selectedIndustry = '';
  let selectedSize = '';
  let selectedLocation = '';
  let selectedDate = '';

  const esc = s => String(s).replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[ch]));

  /* FIX 1.3 — block javascript:/data: URLs */
  function safeUrl(u) {
    if (!u) return '#';
    try {
      const p = new URL(String(u), 'https://placeholder.invalid');
      if (!/^https?:$/.test(p.protocol)) return '#';
      return String(u);
    } catch { return '#'; }
  }

  /* FIX 3.1 — non-blocking toast */
  function showToast(message, type = 'error') {
    let host = document.getElementById('savedToastHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'savedToastHost';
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

  /* ---------- helpers ---------- */
  const initials = n => String(n || '?').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';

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

  function formatDate(dateStr) {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch (e) {
      return '';
    }
  }

  /* FIX 4.6 — proper range handling */
  function getCompanySizeLabel(sizeStr) {
    if (!sizeStr) return 'Startup (not confirmed)';
    const str = String(sizeStr).toLowerCase();
    const cleaned = str.replace(/[,\s]/g, '');

    const range = cleaned.match(/(\d+)[-–](\d+)/);
    if (range) {
      const hi = parseInt(range[2], 10);
      if (hi <= 10) return 'Micro';
      if (hi <= 50) return 'Small';
      if (hi <= 250) return 'Medium';
      if (hi <= 1000) return 'Large';
      return 'Enterprise';
    }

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

    return 'Startup (not confirmed)';
  }

  function showLoadingDots(show) {
    const dots = document.getElementById('pageLoadingDots');
    if (dots) dots.hidden = !show;
  }

  /* FIX 2.3 — fetch with timeout */
  async function fetchWithTimeout(url, options = {}, ms = FETCH_TIMEOUT_MS) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      return await fetch(url, { ...options, signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  /* FIX 1.5 — auth expiry handling */
  function handleAuthFailure(res) {
    if (res.status === 401 || res.status === 403) {
      const next = encodeURIComponent(location.pathname + location.search);
      window.location.href = `Login.html?next=${next}`;
      return true;
    }
    return false;
  }

  /* ---------- SVG icons ---------- */
  function barChartIcon() {
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>`;
  }
  function pinIcon() {
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`;
  }
  function calendarIcon() {
    return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/></svg>`;
  }
  function peopleIcon() {
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
  }
  function chevronIcon() {
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg>`;
  }
  function trashIcon() {
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>`;
  }
  function bookmarkIcon(filled) {
    return `<svg viewBox="0 0 24 24" width="16" height="16" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M6 3h12v18l-6-4-6 4z"/></svg>`;
  }
  function searchIcon() {
    return `<svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>`;
  }
  function bookmarkLargeIcon() {
    return `<svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 3h12v18l-6-4-6 4z"/></svg>`;
  }
  function filterIcon() {
    return `<svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 3H2l8 9.46V19l4 2v-8.54z"/></svg>`;
  }

  /* ---------- skeleton ---------- */
  function renderSkeleton() {
    if (!el.savedList) return;
    el.savedList.innerHTML = `
      <div class="saved-card skeleton-card">
        <div class="card-left">
          <div class="card-head">
            <div class="skeleton-avatar"></div>
            <div class="skeleton-headtext">
              <div class="skeleton-line skeleton-line-lg"></div>
              <div class="skeleton-line skeleton-line-sm"></div>
            </div>
          </div>
          <div class="skeleton-line skeleton-line-md"></div>
          <div class="skeleton-line skeleton-line-sm"></div>
        </div>
        <div class="card-right">
          <div class="skeleton-btn-sm"></div>
          <div class="skeleton-btn-lg"></div>
          <div class="skeleton-btn-lg"></div>
        </div>
      </div>
    `.repeat(3);
    if (el.savedCount) el.savedCount.textContent = '…';
    if (el.savedCountLabel) el.savedCountLabel.textContent = 'saved companies';
  }

  /* ---------- empty states (FIX 3.2 — unified with CTAs) ---------- */
  function renderEmpty() {
    if (!el.savedList) return;
    el.savedList.innerHTML = `
      <div class="saved-empty">
        ${bookmarkLargeIcon()}
        <h3>No saved companies yet</h3>
        <p>Start a search from the Home page and save the companies you want to keep.</p>
        <a href="Home.html" class="empty-cta">Go to Home</a>
      </div>
    `;
    if (el.savedCount) el.savedCount.textContent = '0';
    if (el.savedCountLabel) el.savedCountLabel.textContent = 'saved companies';
  }

  function renderNoSearchResults() {
    if (!el.savedList) return;
    const anyFilterActive = !!(selectedIndustry || selectedSize || selectedLocation || selectedDate);
    el.savedList.innerHTML = `
      <div class="saved-empty">
        ${searchIcon()}
        <h3>No matches found</h3>
        <p>No saved company matches "${esc(currentSearch || 'your filters')}".</p>
        <div class="empty-actions" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
          ${currentSearch ? `<button class="empty-cta" type="button" id="savedClearSearchBtn">Clear search</button>` : ''}
          ${anyFilterActive ? `<button class="empty-cta" type="button" id="savedClearFiltersBtn">Clear filters</button>` : ''}
        </div>
      </div>
    `;
    const cs = document.getElementById('savedClearSearchBtn');
    if (cs) cs.addEventListener('click', () => {
      if (el.searchInput) el.searchInput.value = '';
      currentSearch = '';
      refresh();
    });
    const cf = document.getElementById('savedClearFiltersBtn');
    if (cf) cf.addEventListener('click', () => {
      selectedIndustry = ''; selectedSize = ''; selectedLocation = ''; selectedDate = '';
      syncFilterUI();
      refresh();
    });
    if (el.savedCount) el.savedCount.textContent = '0';
    if (el.savedCountLabel) el.savedCountLabel.textContent = 'matches';
  }

  /* FIX 4.3 — filter-specific empty state */
  function renderNoFilterResults() {
    if (!el.savedList) return;
    el.savedList.innerHTML = `
      <div class="saved-empty">
        ${filterIcon()}
        <h3>No matches</h3>
        <p>No saved company matches the selected filters.</p>
        <button class="empty-cta" type="button" id="savedClearFiltersBtn">Clear filters</button>
      </div>
    `;
    const cf = document.getElementById('savedClearFiltersBtn');
    if (cf) cf.addEventListener('click', () => {
      selectedIndustry = ''; selectedSize = ''; selectedLocation = ''; selectedDate = '';
      syncFilterUI();
      refresh();
    });
    if (el.savedCount) el.savedCount.textContent = '0';
    if (el.savedCountLabel) el.savedCountLabel.textContent = 'matches';
  }

  /* ---------- card ---------- */
  function savedCardHTML(c) {
    const name      = c.companyName || c.name || 'Unknown company';
    const industry  = c.industry || '';
    const location  = c.location || '';
    const desc      = c.companyInformation || c.description || 'No description available.';
    const savedDate = formatDate(c.savedAt);
    const teamSize  = getCompanySizeLabel(c.companySize || c.size || '');
    const gradCls   = avatarGradientClass(name);
    const companyId = c.companyId;

    return `
      <article class="saved-card" data-company-id="${esc(companyId)}">
        <div class="card-left">
          <div class="card-head">
            <div class="card-avatar ${gradCls}">
              <span>${esc(initials(name))}</span>
            </div>
            <div class="card-headtext">
              <h3 class="card-name">${esc(name)}</h3>
              <div class="card-meta">
                ${industry ? `<span class="meta-item">${barChartIcon()}<span>${esc(industry)}</span></span>` : ''}
                ${location ? `<span class="meta-item">${pinIcon()}<span>${esc(location)}</span></span>` : ''}
              </div>
            </div>
          </div>
          <p class="card-desc">${esc(desc)}</p>
          ${savedDate ? `<div class="card-date">${calendarIcon()}<span>Saved ${esc(savedDate)}</span></div>` : ''}
        </div>

        <div class="card-right">
          <button class="bookmark-badge" type="button" aria-label="Saved">
            ${bookmarkIcon(true)}
          </button>
          <div class="team-status">${peopleIcon()}<span>${esc(teamSize)}</span></div>
          <button class="card-cta" type="button" data-action="view">
            <span>View details</span>
            ${chevronIcon()}
          </button>
          <button class="card-remove" type="button" data-action="remove">
            ${trashIcon()}
            <span>Remove</span>
          </button>
        </div>
      </article>
    `;
  }

  /* ---------- render list (with pagination) ---------- */
  function renderList() {
    if (!el.savedList) return;

    if (filteredCompanies.length === 0) {
      if (currentSearch) renderNoSearchResults();
      else if (selectedIndustry || selectedSize || selectedLocation || selectedDate) renderNoFilterResults();
      else renderEmpty();
      return;
    }

    visibleCount = 0;

    el.savedList.innerHTML = `
      <div id="paginated-saved"></div>
      <div class="pagination-footer">
        <div id="pagination-counter" class="pagination-counter"></div>
        <button id="load-more-btn" class="load-more-bar" type="button">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="16"/>
            <line x1="8" y1="12" x2="16" y2="12"/>
          </svg>
          Show more
        </button>
      </div>
    `;

    const btn = document.getElementById('load-more-btn');
    if (btn) btn.addEventListener('click', handleLoadMore);

    // FIX 4.4 — event delegation (no per-element listener bookkeeping)
    const container = document.getElementById('paginated-saved');
    if (container) {
      container.addEventListener('click', (e) => {
        const actionBtn = e.target.closest('[data-action]');
        if (!actionBtn) return;
        const card = actionBtn.closest('.saved-card');
        const id = card?.dataset.companyId;
        if (!id) return;
        const action = actionBtn.dataset.action;
        if (action === 'remove') {
          removeCompany(actionBtn, id);
        } else if (action === 'view') {
          // FIX 4.5 — string coercion on both sides
          const company = filteredCompanies.find(c => String(c.companyId) === String(id));
          if (company) openCompanyModal(company);
          else showToast('Company details unavailable.');
        }
      });
    }

    loadNextBatch();
  }

  function loadNextBatch() {
    const container = document.getElementById('paginated-saved');
    const btn = document.getElementById('load-more-btn');
    const counter = document.getElementById('pagination-counter');
    if (!container || !btn || !counter) return;

    if (btn.disabled) return;
    btn.disabled = true;

    const isFirstBatch = visibleCount === 0;

    // FIX 2.4 — first batch instant; subsequent batches use rAF (no artificial 300ms)
    const renderBatch = () => {
      const nextBatch = filteredCompanies.slice(visibleCount, visibleCount + PAGE_SIZE);
      visibleCount += nextBatch.length;

      const html = nextBatch.map(savedCardHTML).join('');
      container.insertAdjacentHTML('beforeend', html);

      const total = filteredCompanies.length;
      // FIX 4.14 + FIX 3.3 — use anyFilter, clarify counters
      const anyFilter = !!(currentSearch || selectedIndustry || selectedSize || selectedLocation || selectedDate);

      if (visibleCount >= total) {
        counter.textContent = anyFilter
          ? `Showing all ${total} of ${allSavedCompanies.length} saved companies`
          : `Showing all ${total} saved companies`;
        btn.style.display = 'none';
      } else {
        counter.textContent = anyFilter
          ? `Showing ${visibleCount} of ${total} matches (${allSavedCompanies.length} total)`
          : `Showing ${visibleCount} of ${total} saved companies`;
        btn.disabled = false;
        btn.innerHTML = `
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="16"/>
            <line x1="8" y1="12" x2="16" y2="12"/>
          </svg>
          Show more
        `;
      }
    };

    if (isFirstBatch) {
      renderBatch();
    } else {
      btn.innerHTML = `<span class="loading-spinner"></span> Loading…`;
      requestAnimationFrame(() => requestAnimationFrame(renderBatch));
    }
  }

  function handleLoadMore() {
    loadNextBatch();
  }

  /* ---------- FIX 4.2 — unified filter computation ---------- */
  function computeFiltered() {
    let r = allSavedCompanies.slice();
    const q = currentSearch.trim().toLowerCase();

    if (q) {
      r = r.filter(c => (c.companyName || c.name || '').toLowerCase().includes(q));
    }
    if (selectedIndustry) {
      r = r.filter(c => (c.industry || '').toLowerCase() === selectedIndustry.toLowerCase());
    }
    if (selectedLocation) {
      r = r.filter(c => (c.location || '').toLowerCase() === selectedLocation.toLowerCase());
    }
    if (selectedSize) {
      r = r.filter(c => getCompanySizeLabel(c.companySize || c.size || '').toLowerCase() === selectedSize.toLowerCase());
    }
    if (selectedDate) {
      r = r.filter(c => formatDate(c.savedAt) === selectedDate);
    }
    return r;
  }

  function hasAnyFilter() {
    return !!(currentSearch || selectedIndustry || selectedSize || selectedLocation || selectedDate);
  }

  function refresh() {
    filteredCompanies = computeFiltered();

    if (el.savedCount) el.savedCount.textContent = filteredCompanies.length;
    // FIX 3.5 — label always reflects active state
    if (el.savedCountLabel) {
      el.savedCountLabel.textContent = hasAnyFilter() ? 'matches' : 'saved companies';
    }
    renderList();
  }

  /* ---------- search (FIX 3.7 — debounced) ---------- */
  let searchTimer = null;
  function handleSearchInput(value) {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      currentSearch = String(value || '').trim();
      refresh();
    }, SEARCH_DEBOUNCE_MS);
  }

  /* ---------- FIX 2.1 — optimistic remove, no reload ---------- */
  async function removeCompany(btn, companyId) {
    // FIX 1.2 — resolve against the local source of truth, not DOM-trusted id
    const record = allSavedCompanies.find(c => String(c.companyId) === String(companyId));
    if (!record) {
      showToast('Company not found. Refreshing…');
      return;
    }
    const safeId = record.companyId;

    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="loading-spinner"></span>`;

    try {
      const res = await fetchWithTimeout(
        `${API_BASE}/api/leads/save-company/${encodeURIComponent(safeId)}`,
        {
          method: 'DELETE',
          credentials: 'include',
          // FIX 1.1 — CSRF-safe custom header (backend should require it, or use SameSite=Strict)
          headers: {
            'X-Requested-With': 'XMLHttpRequest',
            'Accept': 'application/json',
          },
        }
      );

      if (handleAuthFailure(res)) return;

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      // Optimistic local update
      allSavedCompanies = allSavedCompanies.filter(c => String(c.companyId) !== String(safeId));
      filteredCompanies = filteredCompanies.filter(c => String(c.companyId) !== String(safeId));

      const card = btn.closest('.saved-card');
      if (card) card.remove();

      if (el.savedCount) el.savedCount.textContent = filteredCompanies.length;
      if (el.savedCountLabel) el.savedCountLabel.textContent = hasAnyFilter() ? 'matches' : 'saved companies';

      if (allSavedCompanies.length === 0) {
        renderEmpty();
      } else if (filteredCompanies.length === 0) {
        if (currentSearch) renderNoSearchResults();
        else if (selectedIndustry || selectedSize || selectedLocation || selectedDate) renderNoFilterResults();
        else renderEmpty();
      } else {
        // Refresh counter if pagination footer exists
        const counter = document.getElementById('pagination-counter');
        const loadBtn = document.getElementById('load-more-btn');
        if (counter && loadBtn) {
          const total = filteredCompanies.length;
          const anyFilter = hasAnyFilter();
          if (visibleCount >= total) {
            counter.textContent = anyFilter
              ? `Showing all ${total} of ${allSavedCompanies.length} saved companies`
              : `Showing all ${total} saved companies`;
            loadBtn.style.display = 'none';
          } else {
            counter.textContent = anyFilter
              ? `Showing ${visibleCount} of ${total} matches (${allSavedCompanies.length} total)`
              : `Showing ${visibleCount} of ${total} saved companies`;
          }
        }
      }

      showToast('Company removed.', 'success');
    } catch (err) {
      if (err && err.name === 'AbortError') {
        showToast('Request timed out. Please try again.');
      } else {
        showToast('Could not remove company. Please try again.');
      }
      btn.disabled = false;
      btn.innerHTML = original;
    }
  }

  /* ---------- full modal ---------- */
  function openCompanyModal(c) {
    const name     = c.companyName || c.name || 'Unknown company';
    const desc     = c.companyInformation || c.description || 'No description available.';
    const email    = c.email || '';
    const emailStatus = c.emailStatus || '';
    const phone    = c.phoneNumber || '';
    const industry = c.industry || '';
    const location = c.location || '';
    const companySize = c.companySize || c.size || '';
    const domain   = c.officialWebsite || c.domain || '';
    const sizeLabel = getCompanySizeLabel(companySize);
    const whyMatched = c.whyMatched || '';
    const sourceUrls = Array.isArray(c.sourceUrls) ? c.sourceUrls : [];
    const lastVerified = c.lastVerified || '';
    const query = c.query || '';
    const gradCls = avatarGradientClass(name);

    let cleanDate = '';
    if (lastVerified) {
      try {
        const d = new Date(lastVerified);
        if (!isNaN(d.getTime())) {
          cleanDate = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: '2-digit' });
        } else cleanDate = lastVerified;
      } catch { cleanDate = lastVerified; }
    }

    const emailBadge = !email ? 'Not found'
      : emailStatus === 'predicted' ? 'Predicted'
      : emailStatus === 'verified' ? 'Verified' : '';

    // FIX 1.3 — safe URL
    const safeDomain = safeUrl(domain.startsWith('http') ? domain : 'https://' + domain);
    const domainLink = domain && safeDomain !== '#'
      ? `<a href="${esc(safeDomain)}" target="_blank" rel="noopener noreferrer">${esc(domain)}</a>`
      : '<span class="modal-muted">Not found</span>';

    let sourceUrlsHtml = '';
    if (sourceUrls.length > 0) {
      const initial = sourceUrls.slice(0, 3);
      const remaining = sourceUrls.length - 3;
      sourceUrlsHtml = `<ul class="modal-source-list">
        ${initial.map(url => {
          const safe = safeUrl(url);
          return `
            <li>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
              </svg>
              ${safe !== '#'
                ? `<a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>`
                : `<span class="modal-muted">${esc(url)}</span>`}
            </li>`;
        }).join('')}
      </ul>`;
      if (remaining > 0) {
        sourceUrlsHtml += `
          <div class="source-toggle-wrapper">
            <button class="source-toggle-btn" type="button" data-urls="${esc(JSON.stringify(sourceUrls.slice(3)))}" data-count="${remaining}">
              + Show ${remaining} more source${remaining !== 1 ? 's' : ''}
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
        <div class="company-modal-card" role="dialog" aria-modal="true" aria-labelledby="companyModalTitle" tabindex="-1">
          <button class="company-modal-close" type="button" aria-label="Close">&times;</button>

          <div class="company-modal-head">
            <div class="company-modal-avatar ${gradCls}">${esc(initials(name))}</div>
            <div class="company-modal-headtext">
              <h2 id="companyModalTitle">${esc(name)}</h2>
              ${query ? `<div class="company-modal-query">${esc(query)}</div>` : ''}
            </div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">Description</div>
            <p class="company-modal-desc">${esc(desc)}</p>
          </div>

          ${whyMatched ? `<div class="company-modal-section"><div class="company-modal-label">Why it matched</div><p class="company-modal-desc">${esc(whyMatched)}</p></div>` : ''}
          ${industry ? `<div class="company-modal-section"><div class="company-modal-label">Industry</div><div class="company-modal-value">${esc(industry)}</div></div>` : ''}
          ${location ? `<div class="company-modal-section"><div class="company-modal-label">Location</div><div class="company-modal-value">${esc(location)}</div></div>` : ''}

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

          ${cleanDate ? `<div class="company-modal-section"><div class="company-modal-label">Last Verified</div><div class="company-modal-value">${esc(cleanDate)}</div></div>` : ''}
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);
    const overlay = document.getElementById('companyModalOverlay');
    if (!overlay) return;

    const triggerEl = document.activeElement;
    const closeBtn = overlay.querySelector('.company-modal-close');
    const dialogEl = overlay.querySelector('.company-modal-card');

    // FIX 4.11 — proper keydown add/remove (no `once` bug)
    function onKeydown(e) {
      if (e.key === 'Escape') { close(); return; }
      // FIX 3.8 — Tab focus trap
      if (e.key === 'Tab' && dialogEl) {
        const focusables = dialogEl.querySelectorAll(
          'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }

    function close() {
      document.removeEventListener('keydown', onKeydown);
      overlay.remove();
      // FIX 3.8 — restore focus
      if (triggerEl && typeof triggerEl.focus === 'function') triggerEl.focus();
    }

    document.addEventListener('keydown', onKeydown);
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    if (closeBtn) closeBtn.addEventListener('click', close);

    // FIX 3.8 — focus on open
    if (closeBtn) closeBtn.focus();

    const toggleBtn = overlay.querySelector('.source-toggle-btn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const hiddenList = overlay.querySelector('.hidden-sources');
        if (!hiddenList) return;
        const isHidden = hiddenList.style.display === 'none';

        // FIX 4.12 — guard JSON.parse
        let urls = [];
        try {
          urls = JSON.parse(toggleBtn.dataset.urls || '[]');
          if (!Array.isArray(urls)) urls = [];
        } catch { urls = []; }

        const count = toggleBtn.dataset.count;

        if (isHidden) {
          hiddenList.innerHTML = urls.map(url => {
            const safe = safeUrl(url);
            return `
              <li>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
                </svg>
                ${safe !== '#'
                  ? `<a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>`
                  : `<span class="modal-muted">${esc(url)}</span>`}
              </li>`;
          }).join('');
          hiddenList.style.display = 'flex';
          toggleBtn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="18 15 12 9 6 15"/></svg> Show fewer sources`;
        } else {
          hiddenList.style.display = 'none';
          hiddenList.innerHTML = '';
          toggleBtn.innerHTML = `+ Show ${count} more source${count !== '1' ? 's' : ''}`;
        }
      });
    }
  }

  /* ---------- Filter Modal ---------- */
  function initFilterModal() {
    const overlay = document.getElementById('filterModal');
    const openBtn = document.getElementById('filterBtn');
    const closeBtn = document.getElementById('filterCloseBtn');
    const clearBtn = document.getElementById('filterClearBtn');
    const applyBtn = document.getElementById('filterApplyBtn');

    const industryModal = document.getElementById('industryModal');
    const industryCloseBtn = document.getElementById('industryCloseBtn');
    const industryListEl = document.getElementById('industryModalList');
    const industrySearchInput = document.getElementById('industrySearchInput');

    const locationModal = document.getElementById('locationModal');
    const locationCloseBtn = document.getElementById('locationCloseBtn');
    const locationListEl = document.getElementById('locationModalList');
    const locationSearchInput = document.getElementById('locationSearchInput');

    const dateModal = document.getElementById('dateModal');
    const dateCloseBtn = document.getElementById('dateCloseBtn');
    const dateListEl = document.getElementById('dateModalList');
    const dateSearchInput = document.getElementById('dateSearchInput');

    if (!overlay || !openBtn) return;

    /* ---- Unique values ---- */
    function getUniqueIndustries() {
      const set = new Set();
      allSavedCompanies.forEach(c => {
        const v = (c.industry || '').trim();
        if (v) set.add(v);
      });
      return Array.from(set).sort();
    }

    function getUniqueLocations() {
      const set = new Set();
      allSavedCompanies.forEach(c => {
        const v = (c.location || '').trim();
        if (v) set.add(v);
      });
      return Array.from(set).sort();
    }

    /* FIX 4.9 + 3.6 — skip invalid dates, sort by ISO */
    function getUniqueDates() {
      const map = new Map();
      allSavedCompanies.forEach(c => {
        if (!c.savedAt) return;
        const d = new Date(c.savedAt);
        if (isNaN(d.getTime())) return;
        const iso = d.toISOString().slice(0, 10);
        map.set(iso, formatDate(c.savedAt));
      });
      return Array.from(map.entries())
        .sort((a, b) => b[0].localeCompare(a[0]))
        .map(e => e[1])
        .filter(Boolean);
    }

    /* ---- Industry pills ---- */
    function renderIndustryPills() {
      const industries = getUniqueIndustries();
      const container = overlay.querySelector('.filter-section:first-child .filter-pills');
      if (!container) return;

      const MAX_VISIBLE = 8;
      const visible = industries.slice(0, MAX_VISIBLE);
      const hasMore = industries.length > MAX_VISIBLE;

      let html = `<button class="filter-pill ${selectedIndustry === '' ? 'active' : ''}" type="button" data-filter="industry" data-value="">All industries</button>`;
      visible.forEach(ind => {
        html += `<button class="filter-pill ${selectedIndustry === ind ? 'active' : ''}" type="button" data-filter="industry" data-value="${esc(ind)}">${esc(ind)}</button>`;
      });
      container.innerHTML = html;

      let seeAllBtn = overlay.querySelector('.filter-see-all-btn[data-for="industry"]');
      if (hasMore) {
        if (!seeAllBtn) {
          seeAllBtn = document.createElement('button');
          seeAllBtn.type = 'button';
          seeAllBtn.className = 'filter-see-all-btn';
          seeAllBtn.dataset.for = 'industry';
          seeAllBtn.addEventListener('click', openIndustryModal);
          container.parentElement.appendChild(seeAllBtn);
        }
        seeAllBtn.innerHTML = `
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
          See all ${industries.length} industries
        `;
      } else if (seeAllBtn) {
        seeAllBtn.remove();
      }

      container.querySelectorAll('.filter-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          container.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          selectedIndustry = pill.dataset.value || '';
        });
      });
    }

    function updateLocationDropdownLabel() {
      const btn = document.getElementById('locationDropdown');
      if (!btn) return;
      const textEl = btn.querySelector('.filter-dropdown-text');
      if (textEl) textEl.textContent = selectedLocation || 'All locations';
    }

    function updateDateDropdownLabel() {
      const btn = document.getElementById('dateDropdown');
      if (!btn) return;
      const textEl = btn.querySelector('.filter-dropdown-text');
      if (textEl) textEl.textContent = selectedDate || 'Any date';
    }

    /* ---- Generic list renderer ---- */
    function renderMiniList(listEl, items, selectedValue, onSelect, emptyText) {
      if (!listEl) return;
      listEl.innerHTML = '';

      const allRow = document.createElement('button');
      allRow.type = 'button';
      allRow.className = 'industry-row' + (selectedValue === '' ? ' active' : '');
      allRow.innerHTML = `<span>${esc(emptyText)}</span>${selectedValue === '' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : ''}`;
      allRow.addEventListener('click', () => onSelect(''));
      listEl.appendChild(allRow);

      if (items.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'industry-empty';
        empty.textContent = 'No results';
        listEl.appendChild(empty);
        return;
      }

      items.forEach(item => {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'industry-row' + (selectedValue === item ? ' active' : '');
        row.innerHTML = `<span>${esc(item)}</span>${selectedValue === item ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : ''}`;
        row.addEventListener('click', () => onSelect(item));
        listEl.appendChild(row);
      });
    }

    function openIndustryModal() {
      if (industrySearchInput) industrySearchInput.value = '';
      renderMiniList(
        industryListEl, getUniqueIndustries(), selectedIndustry,
        (val) => {
          selectedIndustry = val;
          renderIndustryPills();
          industryModal.hidden = true;
        },
        'All industries'
      );
      industryModal.hidden = false;
      setTimeout(() => industrySearchInput?.focus(), 50);
    }

    function openLocationModal() {
      if (locationSearchInput) locationSearchInput.value = '';
      renderMiniList(
        locationListEl, getUniqueLocations(), selectedLocation,
        (val) => {
          selectedLocation = val;
          updateLocationDropdownLabel();
          locationModal.hidden = true;
        },
        'All locations'
      );
      locationModal.hidden = false;
      setTimeout(() => locationSearchInput?.focus(), 50);
    }

    function openDateModal() {
      if (dateSearchInput) dateSearchInput.value = '';
      renderMiniList(
        dateListEl, getUniqueDates(), selectedDate,
        (val) => {
          selectedDate = val;
          updateDateDropdownLabel();
          dateModal.hidden = true;
        },
        'Any date'
      );
      dateModal.hidden = false;
      setTimeout(() => dateSearchInput?.focus(), 50);
    }

    if (industrySearchInput) {
      industrySearchInput.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        const filtered = getUniqueIndustries().filter(i => i.toLowerCase().includes(q));
        renderMiniList(industryListEl, filtered, selectedIndustry,
          (val) => { selectedIndustry = val; renderIndustryPills(); industryModal.hidden = true; },
          'All industries');
      });
    }

    if (locationSearchInput) {
      locationSearchInput.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        const filtered = getUniqueLocations().filter(l => l.toLowerCase().includes(q));
        renderMiniList(locationListEl, filtered, selectedLocation,
          (val) => { selectedLocation = val; updateLocationDropdownLabel(); locationModal.hidden = true; },
          'All locations');
      });
    }

    if (dateSearchInput) {
      dateSearchInput.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        const filtered = getUniqueDates().filter(d => d.toLowerCase().includes(q));
        renderMiniList(dateListEl, filtered, selectedDate,
          (val) => { selectedDate = val; updateDateDropdownLabel(); dateModal.hidden = true; },
          'Any date');
      });
    }

    function openModal() {
      renderIndustryPills();
      updateLocationDropdownLabel();
      updateDateDropdownLabel();
      overlay.hidden = false;
      document.body.style.overflow = 'hidden';
    }
    function closeModal() {
      overlay.hidden = true;
      document.body.style.overflow = '';
    }

    openBtn.addEventListener('click', openModal);
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (industryModal && !industryModal.hidden) industryModal.hidden = true;
        else if (locationModal && !locationModal.hidden) locationModal.hidden = true;
        else if (dateModal && !dateModal.hidden) dateModal.hidden = true;
        else if (!overlay.hidden) closeModal();
      }
    });

    if (industryCloseBtn) industryCloseBtn.addEventListener('click', () => { industryModal.hidden = true; });
    if (industryModal) industryModal.addEventListener('click', (e) => { if (e.target === industryModal) industryModal.hidden = true; });

    if (locationCloseBtn) locationCloseBtn.addEventListener('click', () => { locationModal.hidden = true; });
    if (locationModal) locationModal.addEventListener('click', (e) => { if (e.target === locationModal) locationModal.hidden = true; });

    if (dateCloseBtn) dateCloseBtn.addEventListener('click', () => { dateModal.hidden = true; });
    if (dateModal) dateModal.addEventListener('click', (e) => { if (e.target === dateModal) dateModal.hidden = true; });

    const locationBtn = document.getElementById('locationDropdown');
    if (locationBtn) locationBtn.addEventListener('click', openLocationModal);

    const dateBtn = document.getElementById('dateDropdown');
    if (dateBtn) dateBtn.addEventListener('click', openDateModal);

    overlay.querySelectorAll('.filter-pill[data-filter="size"]').forEach(pill => {
      pill.addEventListener('click', () => {
        overlay.querySelectorAll('.filter-pill[data-filter="size"]').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        selectedSize = pill.dataset.value || '';
      });
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        selectedIndustry = '';
        selectedSize = '';
        selectedLocation = '';
        selectedDate = '';
        renderIndustryPills();
        updateLocationDropdownLabel();
        updateDateDropdownLabel();
        overlay.querySelectorAll('.filter-pill[data-filter="size"]').forEach(p => {
          p.classList.toggle('active', p.dataset.value === '');
        });
      });
    }

    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        // FIX 4.2 — single source of truth
        refresh();
        closeModal();
      });
    }

    // Expose for external sync (used by clear buttons in empty states)
    // FIX 3.5 — keep filter UI in sync after clearing
    window.__savedSyncFilterUI = () => {
      try {
        renderIndustryPills();
        updateLocationDropdownLabel();
        updateDateDropdownLabel();
        overlay.querySelectorAll('.filter-pill[data-filter="size"]').forEach(p => {
          p.classList.toggle('active', (p.dataset.value || '') === selectedSize);
        });
      } catch (e) { /* ignore */ }
    };
  }

  function syncFilterUI() {
    if (typeof window.__savedSyncFilterUI === 'function') window.__savedSyncFilterUI();
  }

  /* ---------- boot (FIX 2.2 + 4.7 + 4.8) ---------- */
  async function loadSavedCompanies() {
    if (!el.savedList) {
      console.error('[Saved] #savedList missing — aborting boot');
      return;
    }

    renderSkeleton();
    showLoadingDots(true);

    let data;
    try {
      const res = await fetchWithTimeout(`${API_BASE}/api/leads/saved-companies`, {
        credentials: 'include',
        headers: { 'Accept': 'application/json' },
      });

      if (handleAuthFailure(res)) return;

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = await res.json();
    } catch (err) {
      console.warn('[Saved] load error:', err);
      const isAbort = err && err.name === 'AbortError';
      el.savedList.innerHTML = `
        <div class="saved-empty">
          <h3>${isAbort ? 'Request timed out' : 'Could not load saved companies'}</h3>
          <p>${isAbort ? 'The server took too long to respond.' : 'Please check your connection and try again.'}</p>
          <button class="empty-cta" type="button" id="savedRetryBtn">Retry</button>
        </div>
      `;
      const retry = document.getElementById('savedRetryBtn');
      if (retry) retry.addEventListener('click', () => window.location.reload());
      if (el.savedCount) el.savedCount.textContent = '0';
      if (el.savedCountLabel) el.savedCountLabel.textContent = 'saved companies';
      // FIX 4.8 — still init the filter modal so the page chrome is consistent
      initFilterModal();
      return;
    } finally {
      showLoadingDots(false);
    }

    allSavedCompanies = Array.isArray(data?.companies) ? data.companies : [];
    filteredCompanies = [...allSavedCompanies];

    if (el.savedCount) el.savedCount.textContent = allSavedCompanies.length;
    if (el.savedCountLabel) el.savedCountLabel.textContent = 'saved companies';

    if (allSavedCompanies.length === 0) {
      renderEmpty();
      initFilterModal();
      if (el.searchInput) {
        el.searchInput.addEventListener('input', (e) => handleSearchInput(e.target.value));
      }
      return;
    }

    renderList();

    if (el.searchInput) {
      el.searchInput.addEventListener('input', (e) => handleSearchInput(e.target.value));
    }

    initFilterModal();
  }

  // FIX 2.2 — prevent double boot (bfcache / re-dispatch)
  document.addEventListener('DOMContentLoaded', () => {
    if (booted) return;
    booted = true;
    loadSavedCompanies();
  });
})();
