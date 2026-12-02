/* Saved.js — Saved companies page */
/* ✅ v2: 24-field contract section in modal, extended report fields */

(() => {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const PAGE_SIZE = 10;
  const AVATAR_PALETTE_SIZE = 41;

  /* Must match CorrectionReport.REPORTABLE_FIELDS on the backend exactly */
  const REPORT_FIELDS = [
    { value: 'companyName',         label: 'Company name' },
    { value: 'industry',            label: 'Industry' },
    { value: 'location',            label: 'Location' },
    { value: 'officialWebsite',     label: 'Official website' },
    { value: 'email',               label: 'Email' },
    { value: 'phoneNumber',         label: 'Phone number' },
    { value: 'companySize',         label: 'Company size' },
    { value: 'companyInformation',  label: 'Description' },
    // ✅ v4.1 contract fields
    { value: 'city',                  label: 'City' },
    { value: 'country',               label: 'Country' },
    { value: 'employeeCountEstimate', label: 'Est. employees' },
    { value: 'employeeCountRange',    label: 'Team size range' },
    { value: 'growthSignal',          label: 'Growth signal' },
    { value: 'decisionMakerName',     label: 'Decision-maker name' },
    { value: 'decisionMakerTitle',    label: 'Decision-maker title' },
    { value: 'decisionMakerSeniority',label: 'Decision-maker seniority' },
    { value: 'decisionMakerLinkedin', label: 'Decision-maker LinkedIn' },
    { value: 'other',               label: 'Other' }
  ];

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
  let booted = false;

  let selectedIndustry = '';
  let selectedSize = '';
  let selectedLocation = '';
  let selectedDate = '';

  const esc = s => String(s).replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[ch]));

  /* ---------- URL safety ---------- */
  function safeUrl(u) {
    if (!u) return '#';
    try {
      const p = new URL(String(u), 'https://placeholder.invalid');
      if (!/^https?:$/.test(p.protocol)) return '#';
      return String(u);
    } catch { return '#'; }
  }

  /* ═══════════════════════════════════════════
     ✅ v4.1: CONTRACT RENDERER
     ═══════════════════════════════════════════ */
  const CONTRACT_GROUPS = [
    {
      title: 'Company',
      fields: [
        ['company_name', 'Company name'],
        ['company_domain', 'Domain'],
        ['official_website', 'Website'],
        ['industry', 'Industry'],
        ['city', 'City'],
        ['country', 'Country']
      ]
    },
    {
      title: 'Firmographics',
      fields: [
        ['employee_count_range', 'Team size range'],
        ['employee_count_estimate', 'Est. employees'],
        ['growth_signal', 'Growth signal']
      ]
    },
    {
      title: 'Contact',
      fields: [
        ['business_email', 'Email'],
        ['email_status', 'Email type'],
        ['email_confidence_score', 'Email confidence'],
        ['email_source_url', 'Email source'],
        ['phone_number', 'Phone'],
        ['phone_status', 'Phone status'],
        ['phone_confidence_score', 'Phone confidence'],
        ['phone_source_url', 'Phone source']
      ]
    },
    {
      title: 'Decision-maker',
      fields: [
        ['decision_maker_name', 'Name'],
        ['decision_maker_title', 'Title'],
        ['decision_maker_seniority', 'Seniority'],
        ['decision_maker_linkedin', 'LinkedIn']
      ]
    },
    {
      title: 'Evidence',
      fields: [
        ['why_it_matches', 'Why it matches'],
        ['source_urls', 'Sources'],
        ['last_verified', 'Last verified']
      ]
    }
  ];

  const STATUS_LABELS = {
    verified: 'Verified',
    named_verified: 'Named',
    role_based: 'Role-based',
    range_only: 'Range',
    derived: 'Derived',
    not_found: 'Not found',
    not_available_in_market: 'N/A (market)',
    not_publicly_available: 'Not public',
    estimated: 'Estimated',
    generic: 'Generic'
  };

  function injectContractStyles() {
    if (document.getElementById('contractStyles')) return;
    const style = document.createElement('style');
    style.id = 'contractStyles';
    style.textContent = `
      .contract-section { margin-top: 16px; border-top: 1px solid rgba(128,128,128,.2); padding-top: 12px; }
      .contract-summary { font-size: 13px; opacity: .75; margin-bottom: 10px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .density-badge {
        font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 999px;
        text-transform: uppercase; letter-spacing: .04em; white-space: nowrap;
      }
      .density-badge-dense   { background: rgba(46,204,113,.15); color: #2ecc71; }
      .density-badge-medium  { background: rgba(0,223,255,.15); color: #00B8D9; }
      .density-badge-thin    { background: rgba(230,126,34,.15); color: #e67e22; }
      .contract-group { margin-bottom: 14px; }
      .contract-group-title {
        font-size: 12px; font-weight: 700; text-transform: uppercase;
        letter-spacing: .06em; opacity: .6; margin-bottom: 6px;
      }
      .contract-row .modal-row-label { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .contract-badge {
        font-size: 10px; font-weight: 600; padding: 2px 7px; border-radius: 999px;
        text-transform: uppercase; letter-spacing: .04em; white-space: nowrap;
      }
      .contract-badge-verified,
      .contract-badge-named_verified { background: rgba(46,204,113,.15); color: #2ecc71; }
      .contract-badge-range_only,
      .contract-badge-derived        { background: rgba(0,223,255,.15);  color: #00B8D9; }
      .contract-badge-role_based     { background: rgba(230,126,34,.15); color: #e67e22; }
      .contract-badge-estimated      { background: rgba(241,196,15,.15); color: #d4a017; }
      .contract-badge-generic        { background: rgba(230,126,34,.15); color: #e67e22; }
      .contract-badge-not_found,
      .contract-badge-not_publicly_available,
      .contract-badge-not_available_in_market { background: rgba(128,128,128,.12); color: #999; }
      .growth-signal-card {
        background: rgba(0,223,255,.06); border: 1px solid rgba(0,223,255,.15);
        border-radius: 8px; padding: 10px 12px; margin-top: 4px;
      }
      .growth-signal-type {
        font-size: 11px; font-weight: 700; text-transform: uppercase;
        letter-spacing: .04em; margin-bottom: 4px;
      }
      .growth-signal-type-hiring     { color: #2ecc71; }
      .growth-signal-type-funding    { color: #7c3aed; }
      .growth-signal-type-expansion  { color: #2563eb; }
      .growth-signal-type-launch     { color: #ea580c; }
      .growth-signal-type-client_win { color: #0891b2; }
      .growth-signal-summary { font-size: 13px; line-height: 1.4; }
      .growth-signal-date { font-size: 11px; opacity: .6; margin-top: 4px; }
      .growth-signal-quote { font-size: 12px; opacity: .7; font-style: italic; margin-top: 4px; }
      .relaxed-fields-note {
        font-size: 11px; opacity: .6; margin-top: 8px; padding: 6px 10px;
        background: rgba(128,128,128,.08); border-radius: 6px;
      }
    `;
    document.head.appendChild(style);
  }

  function statusBadge(status) {
    const s = STATUS_LABELS[status] ? status : 'not_found';
    return `<span class="contract-badge contract-badge-${s}">${STATUS_LABELS[s]}</span>`;
  }

  function renderContractValue(key, field) {
    const value = field?.value;
    const status = field?.status;
    const isUnavailable =
      value === null || value === undefined || value === '' ||
      value === 'Not publicly available';

    if (status === 'not_available_in_market') {
      return `<span class="modal-muted">Not available in this market</span>`;
    }

    if (isUnavailable) {
      return `<span class="modal-muted">Not found</span>`;
    }

    // Growth signal: render as structured card
    if (key === 'growth_signal' && typeof value === 'object' && value !== null) {
      const typeLabels = { hiring: '👥 Hiring', funding: '💰 Funded', expansion: '🏢 Expanding', launch: '🚀 Launched', client_win: '🤝 New Client' };
      const typeLabel = typeLabels[value.signal_type] || value.signal_type || 'Signal';
      const typeClass = `growth-signal-type-${value.signal_type || 'unknown'}`;
      let html = `<div class="growth-signal-card">`;
      html += `<div class="growth-signal-type ${typeClass}">${esc(typeLabel)}</div>`;
      if (value.summary) html += `<div class="growth-signal-summary">${esc(value.summary)}</div>`;
      if (value.evidence_quote) html += `<div class="growth-signal-quote">"${esc(value.evidence_quote)}"</div>`;
      if (value.signal_date) html += `<div class="growth-signal-date">${esc(value.signal_date)}</div>`;
      html += `</div>`;
      return html;
    }

    if (key === 'official_website' || key === 'email_source_url' ||
        key === 'phone_source_url' || key === 'decision_maker_linkedin') {
      const url = String(value);
      const safe = url.startsWith('http') ? url : `https://${url}`;
      return `<a href="${esc(safe)}" target="_blank" rel="noopener">${esc(url)}</a>`;
    }

    if (key === 'company_domain') {
      return `<a href="https://${esc(String(value))}" target="_blank" rel="noopener">${esc(String(value))}</a>`;
    }

    if (key === 'source_urls' && Array.isArray(value)) {
      return `<ul class="modal-source-list">${value.map(u =>
        `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a></li>`
      ).join('')}</ul>`;
    }

    if (key === 'why_it_matches') {
      const lines = String(value).split(/\r?\n/);
      const parts = [];
      const bullets = [];
      lines.forEach(raw => {
        const line = raw.trim();
        if (!line) return;
        if (line.startsWith('- ')) bullets.push(line.slice(2));
        else parts.push(`<p class="modal-why-p">${esc(line)}</p>`);
      });
      if (bullets.length) {
        parts.push(`<ul class="modal-why-list">${bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>`);
      }
      return parts.join('');
    }

    if (key === 'email_confidence_score' || key === 'phone_confidence_score') {
      return `${Math.round(Number(value) * 100)}%`;
    }

    if (key === 'last_verified') {
      try {
        const d = new Date(value);
        if (isNaN(d.getTime())) return esc(String(value));
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      } catch { return esc(String(value)); }
    }

    if (key === 'email_status') {
      const labels = { named_verified: 'Named & Verified', role_based: 'Role-based', verified: 'Verified', not_found: 'Not found' };
      return esc(labels[value] || String(value));
    }

    return esc(String(value));
  }

  function contractHTML(company) {
    const contract = company.contract;
    if (!contract || typeof contract !== 'object') return '';

    injectContractStyles();

    const summary = company.contractSummary || company.contract_summary;
    const densityTier = company.densityTier || company.density_tier;
    const relaxedFields = company.relaxedFields || company.relaxed_fields || [];

    let summaryHtml = '';
    if (summary) {
      const tierBadge = densityTier
        ? `<span class="density-badge density-badge-${densityTier.tier || densityTier}">${esc(densityTier.label || densityTier)}</span>`
        : '';
      summaryHtml = `<div class="contract-summary">${tierBadge}<span>${esc(String(summary.sourced_filled || summary.verifiedFields || 0))}/${esc(String(summary.sourced_total || 11))} sourced · ${esc(String(summary.derived_filled || 0))}/${esc(String(summary.derived_total || 13))} derived</span></div>`;
    }

    const groups = CONTRACT_GROUPS.map(group => {
      const rows = group.fields.map(([key, label]) => {
        const field = contract[key];
        return `
          <div class="modal-row contract-row">
            <div class="modal-row-label">${esc(label)} ${statusBadge(field?.status)}</div>
            <div class="modal-row-value">${renderContractValue(key, field)}</div>
          </div>`;
      }).join('');

      return `
        <div class="contract-group">
          <div class="contract-group-title">${esc(group.title)}</div>
          ${rows}
        </div>`;
    }).join('');

    let relaxedNote = '';
    if (relaxedFields.length > 0) {
      const labels = { employee_count_range: 'team size range', decision_maker_linkedin: 'DM LinkedIn', growth_signal: 'growth signal', decision_maker_title: 'DM title' };
      const names = relaxedFields.map(f => labels[f] || f).join(', ');
      relaxedNote = `<div class="relaxed-fields-note">Fields not required for this market: ${esc(names)}</div>`;
    }

    return `<div class="contract-section">${summaryHtml}${groups}${relaxedNote}</div>`;
  }

  /* ✅ v4.1: contract-aware value reader for report snapshots */
  function contractVal(company, key) {
    const v = company?.contract?.[key]?.value;
    if (v === null || v === undefined || v === 'Not publicly available') return '';
    return v;
  }

  /* ---------- toast ---------- */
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

  function getInfo(c) {
    return c.companyDescription || c.companyInformation || c.description || 'No description.';
  }
  function getSummary(c) {
    return c.companySummary || 'No summary.';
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

  /* ---------- empty states ---------- */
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

  /* ---------- render list ---------- */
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
          const company = filteredCompanies.find(c => String(c.companyId) === String(id));
          if (company) openModal(company);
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

    const renderBatch = () => {
      const nextBatch = filteredCompanies.slice(visibleCount, visibleCount + PAGE_SIZE);
      visibleCount += nextBatch.length;

      const html = nextBatch.map(savedCardHTML).join('');
      container.insertAdjacentHTML('beforeend', html);

      const total = filteredCompanies.length;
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

  /* ---------- filter composition ---------- */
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
    if (el.savedCountLabel) {
      el.savedCountLabel.textContent = hasAnyFilter() ? 'matches' : 'saved companies';
    }
    renderList();
  }

  /* ---------- search (debounced) ---------- */
  let searchTimer = null;
  function handleSearchInput(value) {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      currentSearch = String(value || '').trim();
      refresh();
    }, 150);
  }

  /* ---------- remove ---------- */
  async function removeCompany(btn, companyId) {
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="loading-spinner"></span>`;

    try {
      const res = await fetch(
        `${API_BASE}/api/leads/save-company/${encodeURIComponent(companyId)}`,
        { method: 'DELETE', credentials: 'include' }
      );

      if (res.status === 401 || res.status === 403) {
        const next = encodeURIComponent(location.pathname + location.search);
        window.location.href = `Login.html?next=${next}`;
        return;
      }

      if (!res.ok) {
        let detail = '';
        try { detail = await res.text(); } catch {}
        console.error('[Saved] remove failed:', {
          status: res.status,
          url: res.url,
          companyId,
          body: detail,
        });

        if (res.status === 404) {
          showToast('Company not found on server. Refreshing…');
          setTimeout(() => window.location.reload(), 900);
        } else if (res.status === 500) {
          showToast('Server error removing company. Please try again.');
        } else {
          showToast('Could not remove company. Please try again.');
        }

        btn.disabled = false;
        btn.innerHTML = original;
        return;
      }

      allSavedCompanies = allSavedCompanies.filter(c => String(c.companyId) !== String(companyId));
      filteredCompanies = filteredCompanies.filter(c => String(c.companyId) !== String(companyId));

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
      console.error('[Saved] remove error:', err);
      showToast('Could not remove company. Please try again.');
      btn.disabled = false;
      btn.innerHTML = original;
    }
  }

  /* ---------- Report incorrect information ---------- */
  function attachReportForm(overlay, company, currentValueMap) {
    const trigger   = overlay.querySelector('[data-report-trigger]');
    const form      = overlay.querySelector('[data-report-form]');
    const select    = overlay.querySelector('[data-report-field]');
    const textarea  = overlay.querySelector('[data-report-text]');
    const submitBtn = overlay.querySelector('[data-report-submit]');
    const cancelBtn = overlay.querySelector('[data-report-cancel]');
    const errorEl   = overlay.querySelector('[data-report-error]');
    const doneEl    = overlay.querySelector('[data-report-done]');

    if (!trigger || !form || !select || !textarea || !submitBtn) return;

    const cid  = String(company.companyId || '');
    const name = company.companyName || company.name || 'Unknown Company';

    function syncSubmitState() {
      const ok = !!select.value && textarea.value.trim().length > 0;
      submitBtn.disabled = !ok;
    }

    function openForm() {
      trigger.hidden = true;
      doneEl.hidden = true;
      errorEl.hidden = true;
      errorEl.textContent = '';
      form.hidden = false;
      select.value = '';
      textarea.value = '';
      syncSubmitState();
      requestAnimationFrame(() => {
        form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        textarea.focus();
      });
    }

    function closeForm() {
      form.hidden = true;
      errorEl.hidden = true;
      errorEl.textContent = '';
      trigger.hidden = false;
    }

    function showError(msg) {
      errorEl.textContent = msg;
      errorEl.hidden = false;
    }

    trigger.addEventListener('click', openForm);
    if (cancelBtn) cancelBtn.addEventListener('click', closeForm);
    select.addEventListener('change', syncSubmitState);
    textarea.addEventListener('input', syncSubmitState);

    submitBtn.addEventListener('click', async () => {
      if (submitBtn.disabled) return;

      const field = select.value;
      const correction = textarea.value.trim();
      if (!field || !correction) return;

      submitBtn.disabled = true;
      const originalLabel = submitBtn.textContent;
      submitBtn.textContent = 'Submitting…';
      errorEl.hidden = true;

      try {
        const res = await fetch(`${API_BASE}/api/leads/report-correction`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            companyId: cid,
            companyName: name,
            field,
            currentValue: String(currentValueMap[field] ?? ''),
            correction
          })
        });

        if (res.status === 401 || res.status === 403) {
          const next = encodeURIComponent(location.pathname + location.search);
          window.location.href = `Login.html?next=${next}`;
          return;
        }

        let payload = {};
        try { payload = await res.json(); } catch {}

        if (!res.ok) {
          showError(payload?.error || 'Could not submit. Please try again.');
          submitBtn.textContent = originalLabel;
          syncSubmitState();
          return;
        }

        form.hidden = true;
        doneEl.hidden = false;
        submitBtn.textContent = originalLabel;

        setTimeout(() => {
          if (!document.body.contains(overlay)) return;
          doneEl.hidden = true;
          trigger.hidden = false;
        }, 4000);

      } catch (err) {
        console.error('[reportCorrection]', err);
        showError('Could not submit. Please check your connection and try again.');
        submitBtn.textContent = originalLabel;
        syncSubmitState();
      }
    });
  }

  /* ---------- Modal — matches ResultsV2 exactly ---------- */
  function openModal(company) {
    const name = company.companyName || company.name || 'Unknown Company';
    const information = getInfo(company);
    const summary = getSummary(company);
    const industry = company.industry || '';
    const location = company.location || '';
    const website = company.officialWebsite || company.domain || '';
    const email = company.email || '';
    const phone = company.phoneNumber || '';
    const companySize = company.companySize || company.size || '';
    const whyMatched = company.whyMatched || '';
    const confidenceScore = company.confidenceScore ?? company.qualityScore ?? company.icpFitScore ?? null;
    const sourceReferences = Array.isArray(company.sourceReferences)
      ? company.sourceReferences.filter(reference => reference && reference.url)
      : [];
    const sourceUrls = Array.isArray(company.sourceUrls) ? company.sourceUrls : [];

    /* ✅ v4.1: snapshot includes the new contract fields */
    const currentValueMap = {
      companyName: name, industry, location, officialWebsite: website,
      email, phoneNumber: phone, companySize,
      companyInformation: information, other: '',
      city: company.city || contractVal(company, 'city'),
      country: company.country || contractVal(company, 'country'),
      employeeCountEstimate: company.employeeCountEstimate ?? contractVal(company, 'employee_count_estimate'),
      employeeCountRange: company.employeeCountRange || contractVal(company, 'employee_count_range'),
      growthSignal: company.growthSignal || contractVal(company, 'growth_signal'),
      decisionMakerName: company.decisionMakerName || contractVal(company, 'decision_maker_name'),
      decisionMakerTitle: company.decisionMakerTitle || contractVal(company, 'decision_maker_title'),
      decisionMakerSeniority: company.decisionMakerSeniority || contractVal(company, 'decision_maker_seniority'),
      decisionMakerLinkedin: company.decisionMakerLinkedin || contractVal(company, 'decision_maker_linkedin')
    };

    const websiteHtml = website
      ? `<a href="${esc(website.startsWith('http') ? website : `https://${website}`)}" target="_blank" rel="noopener">${esc(website)}</a>`
      : `<span class="modal-muted">Not found</span>`;
    const emailHtml = email ? esc(email) : `<span class="modal-muted">Not found</span>`;
    const phoneHtml = phone ? esc(phone) : `<span class="modal-muted">Not found</span>`;

    const subLineHtml = website
      ? `<div class="company-modal-sub">${esc(website)}</div>`
      : '';

    let sourcesHtml;
    if (sourceReferences.length) {
      const initial = sourceReferences.slice(0, 3);
      const remaining = sourceReferences.length - 3;
      sourcesHtml = `<ul class="modal-source-refs">${initial.map(ref => {
        const label = ref.label ? esc(ref.label) : 'Source';
        const url = esc(ref.url);
        return `<li><div class="source-ref-label">${label}</div><a href="${url}" target="_blank" rel="noopener">${url}</a></li>`;
      }).join('')}</ul>`;

      if (remaining > 0) {
        sourcesHtml += `
          <div class="source-toggle-wrapper">
            <button class="source-toggle-btn" type="button" data-urls="${esc(JSON.stringify(sourceReferences.slice(3)))}" data-count="${remaining}">
              + Show ${remaining} more source${remaining !== 1 ? 's' : ''}
            </button>
          </div>
          <ul class="modal-source-refs hidden-sources" style="display: none;"></ul>
        `;
      }
    } else if (sourceUrls.length) {
      const initial = sourceUrls.slice(0, 3);
      const remaining = sourceUrls.length - 3;
      sourcesHtml = `<ul class="modal-source-list">${initial.map(url => `<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a></li>`).join('')}</ul>`;

      if (remaining > 0) {
        sourcesHtml += `
          <div class="source-toggle-wrapper">
            <button class="source-toggle-btn" type="button" data-urls="${esc(JSON.stringify(sourceUrls.slice(3)))}" data-count="${remaining}">
              + Show ${remaining} more source${remaining !== 1 ? 's' : ''}
            </button>
          </div>
          <ul class="modal-source-list hidden-sources" style="display: none;"></ul>
        `;
      }
    } else {
      sourcesHtml = `<span class="modal-muted">Not found</span>`;
    }

    const confidenceHtml = confidenceScore !== null && confidenceScore !== undefined && confidenceScore !== ''
      ? esc(String(confidenceScore))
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
      paragraphs.forEach(paragraph => parts.push(`<p class="modal-why-p">${esc(paragraph)}</p>`));
      if (bullets.length) parts.push(`<ul class="modal-why-list">${bullets.map(bullet => `<li>${esc(bullet)}</li>`).join('')}</ul>`);
      whyHtml = parts.join('');
    }

    const fieldOptions = REPORT_FIELDS
      .map(f => `<option value="${esc(f.value)}">${esc(f.label)}</option>`)
      .join('');

    /* ✅ v4.1: full contract section (empty string for legacy companies) */
    const contractSection = contractHTML(company);

    const html = `
      <div class="company-modal-overlay" id="companyModalOverlay">
        <div class="company-modal-card" role="dialog" aria-modal="true">
          <button class="company-modal-close" type="button" aria-label="Close">&times;</button>
          <div class="company-modal-head">
            <div class="company-modal-avatar ${avatarGradientClass(name)}">${esc(initials(name))}</div>
            <div class="company-modal-headtext">
              <h2>${esc(name)}</h2>
              ${subLineHtml}
            </div>
          </div>
          <div class="modal-row"><div class="modal-row-label">Industry</div><div class="modal-row-value">${industry ? esc(industry) : '<span class="modal-muted">Not found</span>'}</div></div>
          <div class="modal-row"><div class="modal-row-label">Location</div><div class="modal-row-value">${location ? esc(location) : '<span class="modal-muted">Not found</span>'}</div></div>
          <div class="modal-row"><div class="modal-row-label">Official website</div><div class="modal-row-value">${websiteHtml}</div></div>

          <div class="modal-block" data-modal-block>
            <div class="modal-block-label">Information</div>
            <p class="modal-info" data-modal-info>${esc(information)}</p>
            <button class="see-more-btn" type="button" data-modal-see-more hidden>See more</button>
          </div>

          <div class="modal-block" data-modal-block-summary>
            <div class="modal-block-label">Summary</div>
            <p class="modal-summary" data-modal-summary>${esc(summary)}</p>
            <button class="see-more-btn" type="button" data-modal-summary-see-more hidden>See more</button>
          </div>

          <div class="modal-row"><div class="modal-row-label">Email</div><div class="modal-row-value">${emailHtml}</div></div>
          <div class="modal-row"><div class="modal-row-label">Phone number</div><div class="modal-row-value">${phoneHtml}</div></div>
          <div class="modal-row"><div class="modal-row-label">Source references</div><div class="modal-row-value">${sourcesHtml}</div></div>
          <div class="modal-row"><div class="modal-row-label">Confidence score</div><div class="modal-row-value">${confidenceHtml}</div></div>

          <div class="modal-block" data-modal-block-why>
            <div class="modal-block-label">Why it matched</div>
            <div class="modal-why" data-modal-why>${whyHtml}</div>
            <button class="see-more-btn" type="button" data-modal-why-see-more hidden>See more</button>
          </div>

          ${contractSection}

          <!-- REPORT INCORRECT INFORMATION -->
          <div class="modal-report">
            <button class="modal-report-trigger" type="button" data-report-trigger>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/>
                <line x1="4" y1="22" x2="4" y2="15"/>
              </svg>
              Report incorrect information
            </button>

            <div class="modal-report-form" data-report-form hidden>
              <div class="modal-report-title">Report incorrect information</div>

              <label class="modal-report-label">Which field is incorrect?</label>
              <select class="modal-report-select" data-report-field>
                <option value="">Select a field</option>
                ${fieldOptions}
              </select>

              <label class="modal-report-label">What should it be?</label>
              <textarea class="modal-report-textarea" data-report-text rows="3" maxlength="500" placeholder="What is the correct information?"></textarea>

              <div class="modal-report-error" data-report-error hidden></div>

              <div class="modal-report-actions">
                <button class="modal-report-cancel" type="button" data-report-cancel>Cancel</button>
                <button class="modal-report-submit" type="button" data-report-submit disabled>Submit report</button>
              </div>
            </div>

            <div class="modal-report-done" data-report-done hidden>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              Thank you. Your correction has been submitted and will be reviewed.
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);
    const overlay = document.getElementById('companyModalOverlay');
    const closeModal = () => overlay.remove();

    overlay.addEventListener('click', event => { if (event.target === overlay) closeModal(); });
    overlay.querySelector('.company-modal-close').addEventListener('click', closeModal);

    function attachSeeMore(blockSelector, textSelector, btnSelector) {
      const block = overlay.querySelector(blockSelector);
      const textEl = overlay.querySelector(textSelector);
      const btn = overlay.querySelector(btnSelector);

      if (!block || !textEl || !btn) return;

      requestAnimationFrame(() => {
        if (textEl.scrollHeight > textEl.clientHeight + 2) {
          btn.hidden = false;
        }
      });

      btn.addEventListener('click', () => {
        const isExpanded = block.classList.toggle('is-expanded');
        btn.textContent = isExpanded ? 'See less' : 'See more';
      });
    }

    attachSeeMore('[data-modal-block]', '[data-modal-info]', '[data-modal-see-more]');
    attachSeeMore('[data-modal-block-summary]', '[data-modal-summary]', '[data-modal-summary-see-more]');
    attachSeeMore('[data-modal-block-why]', '[data-modal-why]', '[data-modal-why-see-more]');

    const toggleBtn = overlay.querySelector('.source-toggle-btn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const hiddenList = overlay.querySelector('.hidden-sources');
        if (!hiddenList) return;
        const isHidden = hiddenList.style.display === 'none';
        let urls = [];
        try {
          urls = JSON.parse(toggleBtn.dataset.urls || '[]');
          if (!Array.isArray(urls)) urls = [];
        } catch { urls = []; }
        const count = toggleBtn.dataset.count;

        if (isHidden) {
          const isRefs = hiddenList.classList.contains('modal-source-refs');
          hiddenList.innerHTML = urls.map(item => {
            if (isRefs) {
              const label = item.label ? esc(item.label) : 'Source';
              const url = esc(item.url);
              return `<li><div class="source-ref-label">${label}</div><a href="${url}" target="_blank" rel="noopener">${url}</a></li>`;
            } else {
              return `<li><a href="${esc(item)}" target="_blank" rel="noopener">${esc(item)}</a></li>`;
            }
          }).join('');
          hiddenList.style.display = isRefs ? 'flex' : 'block';
          toggleBtn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="18 15 12 9 6 15"/></svg> Show fewer sources`;
        } else {
          hiddenList.style.display = 'none';
          hiddenList.innerHTML = '';
          toggleBtn.innerHTML = `+ Show ${count} more source${count !== '1' ? 's' : ''}`;
        }
      });
    }

    attachReportForm(overlay, company, currentValueMap);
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
