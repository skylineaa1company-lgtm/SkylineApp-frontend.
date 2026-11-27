/* Saved.js — Saved companies page (Hardened: Auth, Optimistic UI, Toasts, Cache Bust) */
(() => {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const PAGE_SIZE = 10;
  const AVATAR_PALETTE_SIZE = 41;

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

  // Filter state
  let selectedIndustry = '';
  let selectedSize = '';
  let selectedLocation = '';
  let selectedDate = '';

  const esc = s => String(s).replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[ch]));

  // ✅ FIX: URL Safety Helper to prevent javascript: XSS
  function safeUrl(url) {
    if (!url) return '';
    try {
      const parsed = new URL(url.startsWith('http') ? url : `https://${url}`);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.href;
      }
    } catch {}
    return ''; 
  }

  // ✅ FIX: Toast System (Non-blocking)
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
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch (e) {
      return dateStr;
    }
  }

  function getCompanySizeLabel(sizeStr) {
    if (!sizeStr) return 'Startup (not confirmed)';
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

    return 'Startup (not confirmed)';
  }

  function showLoadingDots(show) {
    const dots = document.getElementById('pageLoadingDots');
    if (dots) dots.hidden = !show;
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

  /* ---------- skeleton ---------- */
  function renderSkeleton() {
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
    el.savedCount.textContent = '…';
    if (el.savedCountLabel) el.savedCountLabel.textContent = 'saved companies';
  }

  /* ---------- empty state ---------- */
  function renderEmpty() {
    el.savedList.innerHTML = `
      <div class="saved-empty">
        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M6 3h12v18l-6-4-6 4z"/>
        </svg>
        <h3>No saved companies yet</h3>
        <p>Start a search from the Home page and save the companies you want to keep.</p>
        <a href="Home.html" class="empty-cta">Go to Home</a>
      </div>
    `;
    el.savedCount.textContent = '0';
    if (el.savedCountLabel) el.savedCountLabel.textContent = 'saved companies';
  }

  function renderNoSearchResults() {
    el.savedList.innerHTML = `
      <div class="saved-empty">
        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5">
          <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
        </svg>
        <h3>No matches found</h3>
        <p>No saved company matches "${esc(currentSearch)}". Try a different search.</p>
      </div>
    `;
    el.savedCount.textContent = '0';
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
    if (filteredCompanies.length === 0) {
      if (currentSearch) renderNoSearchResults();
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
          Load more companies
        </button>
      </div>
    `;

    document.getElementById('load-more-btn').addEventListener('click', handleLoadMore);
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

    if (!isFirstBatch) {
      btn.innerHTML = `<span class="loading-spinner"></span> Loading more companies…`;
    }

    const renderBatch = () => {
      const nextBatch = filteredCompanies.slice(visibleCount, visibleCount + PAGE_SIZE);
      visibleCount += nextBatch.length;

      const html = nextBatch.map(savedCardHTML).join('');
      container.insertAdjacentHTML('beforeend', html);

      container.querySelectorAll('[data-action="remove"]').forEach(b => {
        if (b.dataset.listenerAttached) return;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const card = b.closest('.saved-card');
          const companyId = card?.dataset.companyId;
          if (companyId) removeCompany(b, companyId, card);
        });
        b.dataset.listenerAttached = 'true';
      });

      container.querySelectorAll('[data-action="view"]').forEach(b => {
        if (b.dataset.listenerAttached) return;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const card = b.closest('.saved-card');
          const companyId = card?.dataset.companyId;
          const company = filteredCompanies.find(c => c.companyId === companyId);
          if (company) openCompanyModal(company);
        });
        b.dataset.listenerAttached = 'true';
      });

      const total = filteredCompanies.length;
      if (visibleCount >= total) {
        counter.textContent = currentSearch
          ? `Showing all ${total} of ${allSavedCompanies.length} saved companies`
          : `Showing all ${total} saved companies`;
        btn.style.display = 'none';
      } else {
        counter.textContent = currentSearch
          ? `Showing ${visibleCount} of ${total} matches (${allSavedCompanies.length} total)`
          : `Showing ${visibleCount} of ${total} saved companies`;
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
    };

    if (isFirstBatch) {
      renderBatch();
    } else {
      setTimeout(renderBatch, 300);
    }
  }

  function handleLoadMore() {
    loadNextBatch();
  }

  /* ---------- search ---------- */
  function applySearch(query) {
    currentSearch = query.trim().toLowerCase();
    if (!currentSearch) {
      filteredCompanies = [...allSavedCompanies];
      if (el.savedCountLabel) el.savedCountLabel.textContent = 'saved companies';
    } else {
      filteredCompanies = allSavedCompanies.filter(c => {
        const name = (c.companyName || c.name || '').toLowerCase();
        return name.includes(currentSearch);
      });
      if (el.savedCountLabel) el.savedCountLabel.textContent = 'matches';
    }
    el.savedCount.textContent = currentSearch ? filteredCompanies.length : allSavedCompanies.length;
    renderList();
  }

  /* ---------- remove (Optimistic UI) ---------- */
  async function removeCompany(btn, companyId, cardElement) {
    // Optimistic UI: Remove immediately
    const originalHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="loading-spinner"></span>`;
    
    // Hide card visually first
    if (cardElement) cardElement.style.opacity = '0.5';

    try {
      const res = await fetch(
        `${API_BASE}/api/leads/save-company/${encodeURIComponent(companyId)}?_t=${Date.now()}`, // ✅ Cache bust
        { method: 'DELETE', credentials: 'include' }
      );
      
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      
      // Success: Actually remove from DOM and arrays
      if (cardElement) {
        cardElement.remove();
      }
      
      // Update internal arrays
      allSavedCompanies = allSavedCompanies.filter(c => c.companyId !== companyId);
      filteredCompanies = filteredCompanies.filter(c => c.companyId !== companyId);
      
      // Update count
      el.savedCount.textContent = filteredCompanies.length;
      if (filteredCompanies.length === 0) renderEmpty();
      else {
        // Recalculate visible count if needed, or just hide button if end reached
        const total = filteredCompanies.length;
        if (visibleCount >= total) {
           document.getElementById('load-more-btn').style.display = 'none';
        } else {
           document.getElementById('pagination-counter').textContent = 
             currentSearch 
               ? `Showing ${visibleCount} of ${total} matches` 
               : `Showing ${visibleCount} of ${total} saved companies`;
        }
      }
      
      showToast('Company removed.', 'success');

    } catch (err) {
      console.error('[Saved] remove error:', err);
      // Rollback UI
      if (cardElement) cardElement.style.opacity = '1';
      btn.disabled = false;
      btn.innerHTML = originalHtml;
      showToast('Could not remove company. Please try again.', 'error');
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
    const domainRaw   = c.officialWebsite || c.domain || '';
    const domainSafe = safeUrl(domainRaw); // ✅ FIX: Safe URL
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

    const domainLink = domainSafe
      ? `<a href="${esc(domainSafe)}" target="_blank" rel="noopener">${esc(domainRaw)}</a>`
      : '<span class="modal-muted">Not found</span>';

    let sourceUrlsHtml = '';
    if (sourceUrls.length > 0) {
      const initial = sourceUrls.slice(0, 3);
      const remaining = sourceUrls.length - 3;
      sourceUrlsHtml = `<ul class="modal-source-list">
        ${initial.map(url => {
          const safeSrc = safeUrl(url);
          return `
          <li>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
            </svg>
            <a href="${esc(safeSrc || '#')}" target="_blank" rel="noopener">${esc(url)}</a>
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
          hiddenList.innerHTML = urls.map(url => {
             const safeSrc = safeUrl(url);
             return `
            <li>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
              </svg>
              <a href="${esc(safeSrc || '#')}" target="_blank" rel="noopener">${esc(url)}</a>
            </li>`;
          }).join('');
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

    function getUniqueDates() {
      const set = new Set();
      allSavedCompanies.forEach(c => {
        if (c.savedAt) {
          const d = formatDate(c.savedAt);
          if (d) set.add(d);
        }
      });
      return Array.from(set).sort((a, b) => new Date(b) - new Date(a));
    }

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

    function renderList(listEl, items, selectedValue, onSelect, emptyText) {
      listEl.innerHTML = '';

      const allRow = document.createElement('button');
      allRow.type = 'button';
      allRow.className = 'industry-row' + (selectedValue === '' ? ' active' : '');
      allRow.innerHTML = `<span>${emptyText}</span>${selectedValue === '' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : ''}`;
      allRow.addEventListener('click', () => { onSelect(''); });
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
        row.addEventListener('click', () => { onSelect(item); });
        listEl.appendChild(row);
      });
    }

    function openIndustryModal() {
      if (industrySearchInput) industrySearchInput.value = '';
      renderList(industryListEl, getUniqueIndustries(), selectedIndustry, (val) => {
        selectedIndustry = val;
        renderIndustryPills();
        industryModal.hidden = true;
      }, 'All industries');
      industryModal.hidden = false;
      setTimeout(() => industrySearchInput?.focus(), 50);
    }

    function openLocationModal() {
      if (locationSearchInput) locationSearchInput.value = '';
      renderList(locationListEl, getUniqueLocations(), selectedLocation, (val) => {
        selectedLocation = val;
        updateLocationDropdownLabel();
        locationModal.hidden = true;
      }, 'All locations');
      locationModal.hidden = false;
      setTimeout(() => locationSearchInput?.focus(), 50);
    }

    function openDateModal() {
      if (dateSearchInput) dateSearchInput.value = '';
      renderList(dateListEl, getUniqueDates(), selectedDate, (val) => {
        selectedDate = val;
        updateDateDropdownLabel();
        dateModal.hidden = true;
      }, 'Any date');
      dateModal.hidden = false;
      setTimeout(() => dateSearchInput?.focus(), 50);
    }

    if (industrySearchInput) {
      industrySearchInput.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        const filtered = getUniqueIndustries().filter(i => i.toLowerCase().includes(q));
        renderList(industryListEl, filtered, selectedIndustry, (val) => {
          selectedIndustry = val;
          renderIndustryPills();
          industryModal.hidden = true;
        }, 'All industries');
      });
    }

    if (locationSearchInput) {
      locationSearchInput.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        const filtered = getUniqueLocations().filter(l => l.toLowerCase().includes(q));
        renderList(locationListEl, filtered, selectedLocation, (val) => {
          selectedLocation = val;
          updateLocationDropdownLabel();
          locationModal.hidden = true;
        }, 'All locations');
      });
    }

    if (dateSearchInput) {
      dateSearchInput.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        const filtered = getUniqueDates().filter(d => d.toLowerCase().includes(q));
        renderList(dateListEl, filtered, selectedDate, (val) => {
          selectedDate = val;
          updateDateDropdownLabel();
          dateModal.hidden = true;
        }, 'Any date');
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
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!industryModal.hidden) industryModal.hidden = true;
        else if (!locationModal.hidden) locationModal.hidden = true;
        else if (!dateModal.hidden) dateModal.hidden = true;
        else if (!overlay.hidden) closeModal();
      }
    });

    if (industryCloseBtn) industryCloseBtn.addEventListener('click', () => { industryModal.hidden = true; });
    industryModal.addEventListener('click', (e) => { if (e.target === industryModal) industryModal.hidden = true; });

    if (locationCloseBtn) locationCloseBtn.addEventListener('click', () => { locationModal.hidden = true; });
    locationModal.addEventListener('click', (e) => { if (e.target === locationModal) locationModal.hidden = true; });

    if (dateCloseBtn) dateCloseBtn.addEventListener('click', () => { dateModal.hidden = true; });
    dateModal.addEventListener('click', (e) => { if (e.target === dateModal) dateModal.hidden = true; });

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
        applyFilters();
        closeModal();
      });
    }
  }

  function applyFilters() {
    let result = [...allSavedCompanies];

    if (selectedIndustry) {
      result = result.filter(c => (c.industry || '').toLowerCase() === selectedIndustry.toLowerCase());
    }
    if (selectedLocation) {
      result = result.filter(c => (c.location || '').toLowerCase() === selectedLocation.toLowerCase());
    }
    if (selectedSize) {
      result = result.filter(c => {
        const sz = getCompanySizeLabel(c.companySize || c.size || '');
        return sz.toLowerCase() === selectedSize.toLowerCase();
      });
    }
    if (selectedDate) {
      result = result.filter(c => formatDate(c.savedAt) === selectedDate);
    }

    filteredCompanies = result;
    el.savedCount.textContent = result.length;

    if (result.length === 0) {
      el.savedList.innerHTML = `
        <div class="saved-empty">
          <h3>No matches</h3>
          <p>No saved company matches the selected filters.</p>
        </div>
      `;
      return;
    }

    renderList();
  }

  /* ---------- boot ---------- */
  async function loadSavedCompanies() {
    // ✅ FIX: Auth Guard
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

    renderSkeleton();
    showLoadingDots(true);

    let data;
    try {
      // ✅ FIX: Cache Busting
      const res = await fetch(`${API_BASE}/api/leads/saved-companies?_t=${Date.now()}`, { 
        credentials: 'include',
        headers: { 'Cache-Control': 'no-cache' }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = await res.json();
    } catch (err) {
      console.warn('[Saved] load error:', err);
      showLoadingDots(false);
      el.savedList.innerHTML = `
        <div class="saved-empty">
          <h3>Could not load saved companies</h3>
          <p>Please check your connection and try again.</p>
          <button class="empty-cta" onclick="window.location.reload()">Retry</button>
        </div>
      `;
      el.savedCount.textContent = '0';
      if (el.savedCountLabel) el.savedCountLabel.textContent = 'saved companies';
      return;
    }

    showLoadingDots(false);

    allSavedCompanies = Array.isArray(data?.companies) ? data.companies : [];
    filteredCompanies = [...allSavedCompanies];

    if (allSavedCompanies.length === 0) {
      renderEmpty();
      initFilterModal();
      return;
    }

    el.savedCount.textContent = allSavedCompanies.length;
    if (el.savedCountLabel) el.savedCountLabel.textContent = 'saved companies';
    renderList();

    if (el.searchInput) {
      el.searchInput.addEventListener('input', (e) => {
        applySearch(e.target.value);
      });
    }

    initFilterModal();
  }

  document.addEventListener('DOMContentLoaded', loadSavedCompanies);
})();
