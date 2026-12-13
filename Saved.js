/* Saved.js — Saved companies page */
/* v5.4: Strategy 3 White-Label Reports WITH Tap-to-Select & Per-Report Branding */

(() => {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const PAGE_SIZE = 10;
  const AVATAR_PALETTE_SIZE = 41;
  const MAX_REPORT_SELECTION = 50; 

  const REPORT_FIELDS = [
    { value: 'companyName', label: 'Company name' },
    { value: 'industry', label: 'Industry' },
    { value: 'location', label: 'Location' },
    { value: 'officialWebsite', label: 'Official website' },
    { value: 'email', label: 'Email' },
    { value: 'phoneNumber', label: 'Phone number' },
    { value: 'companyInformation', label: 'Description' },
    { value: 'city', label: 'City' },
    { value: 'country', label: 'Country' },
    { value: 'serviceLines', label: 'Service lines' },
    { value: 'keyClients', label: 'Key clients' },
    { value: 'growthSignal', label: 'Growth signal' },
    { value: 'decisionMakerName', label: 'Decision-maker name' },
    { value: 'decisionMakerTitle', label: 'Decision-maker title' },
    { value: 'decisionMakerSeniority', label: 'Decision-maker seniority' },
    { value: 'decisionMakerProfileUrl', label: 'Decision-maker profile URL' },
    { value: 'outreachAngle', label: 'Outreach angle' },
    { value: 'employeeCountRange', label: 'Team size (metadata)' },
    { value: 'metaDescription', label: 'Meta description' },
    { value: 'twitterHandle', label: 'Twitter handle' },
    { value: 'language', label: 'Language' },
    { value: 'other', label: 'Other' }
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

  // ✅ User State
  let currentUserTier = 'free';
  let currentCredits = 0;
  
  // ✅ Selection State
  const selectedIds = new Set(); 

  let selectedIndustry = '';
  let selectedSize = '';
  let selectedLocation = '';
  let selectedDate = '';

  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function safeUrl(u) {
    if (!u) return '#';
    try {
      const p = new URL(String(u), 'https://placeholder.invalid');
      if (!/^https?:$/.test(p.protocol)) return '#';
      return String(u);
    } catch { return '#'; }
  }

  /* ═══════════ v5.2 CONTRACT RENDERER ═══════════ */
  const CONTRACT_GROUPS = [
    { title: 'Company', fields: [['company_name', 'Company name'], ['company_domain', 'Domain'], ['official_website', 'Website'], ['industry', 'Industry'], ['city', 'City'], ['country', 'Country']] },
    { title: 'Offering & Clients', fields: [['service_lines', 'Service lines'], ['key_clients', 'Key clients'], ['growth_signal', 'Growth signal']] },
    { title: 'Contact', fields: [['business_email', 'Email'], ['email_status', 'Email type'], ['email_confidence_score', 'Email confidence'], ['email_source_url', 'Email source'], ['phone_number', 'Phone'], ['phone_status', 'Phone status'], ['phone_confidence_score', 'Phone confidence'], ['phone_source_url', 'Phone source']] },
    { title: 'Decision-maker', fields: [['decision_maker_name', 'Name'], ['decision_maker_title', 'Title'], ['decision_maker_seniority', 'Seniority'], ['decision_maker_profile_url', 'Profile'], ['decision_maker_proof_tier', 'Proof tier']] },
    { title: 'Evidence', fields: [['why_it_matches', 'Why it matches'], ['source_urls', 'Sources'], ['last_verified', 'Last verified']] }
  ];

  const STATUS_LABELS = { verified: 'Verified', named_verified: 'Named', role_based: 'Role-based', range_only: 'Range', derived: 'Derived', not_found: 'Not found', not_available_in_market: 'N/A (market)', not_publicly_available: 'Not public', estimated: 'Estimated', generic: 'Generic' };
  const GROWTH_SIGNAL_ICONS = { hiring: '👥', funding: '💰', expansion: '🏢', launch: '🚀', client_win: '🤝' };
  const GROWTH_SIGNAL_LABELS = { hiring: 'Hiring', funding: 'Funded', expansion: 'Expanding', launch: 'Launched', client_win: 'New Client' };
  const PROOF_TIER_LABELS = { linkedin: 'LinkedIn profile', company_team_page: 'Company team page', third_party: 'Press / speaker / byline' };
  const CLIENT_KIND_LABELS = { client: 'Client', stockist: 'Stockist', retail_partner: 'Retail partner', press_mention: 'Press' };
  const FIELD_FRIENDLY = { service_lines: 'service lines', key_clients: 'key clients', growth_signal: 'growth signal', decision_maker_name: 'DM name', decision_maker_title: 'DM title', decision_maker_profile_url: 'DM profile', employee_count_range: 'team size', decision_maker_linkedin: 'DM LinkedIn' };

  function injectContractStyles() {
    if (document.getElementById('contractStyles')) return;
    const style = document.createElement('style');
    style.id = 'contractStyles';
    style.textContent = `
      .contract-section { margin-top: 16px; border-top: 1px solid rgba(128,128,128,.2); padding-top: 12px; }
      .contract-summary { font-size: 13px; opacity: .75; margin-bottom: 10px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .density-badge { font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 999px; text-transform: uppercase; letter-spacing: .04em; white-space: nowrap; display: inline-block; }
      .density-badge-dense  { background: rgba(46,204,113,.15); color: #2ecc71; }
      .density-badge-medium { background: rgba(0,223,255,.15); color: #00B8D9; }
      .density-badge-thin   { background: rgba(230,126,34,.15); color: #e67e22; }
      .contract-group { margin-bottom: 14px; }
      .contract-group-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; opacity: .6; margin-bottom: 6px; }
      .contract-row .modal-row-label { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .contract-badge { font-size: 10px; font-weight: 600; padding: 2px 7px; border-radius: 999px; text-transform: uppercase; letter-spacing: .04em; white-space: nowrap; }
      .contract-badge-verified, .contract-badge-named_verified { background: rgba(46,204,113,.15); color: #2ecc71; }
      .contract-badge-range_only, .contract-badge-derived { background: rgba(0,223,255,.15); color: #00B8D9; }
      .contract-badge-role_based { background: rgba(230,126,34,.15); color: #e67e22; }
      .contract-badge-estimated { background: rgba(241,196,15,.15); color: #d4a017; }
      .contract-badge-generic { background: rgba(230,126,34,.15); color: #e67e22; }
      .contract-badge-not_found, .contract-badge-not_publicly_available, .contract-badge-not_available_in_market { background: rgba(128,128,128,.12); color: #999; }
      .chip-list { display: flex; flex-wrap: wrap; gap: 5px; }
      .service-chip { font-size: 11px; padding: 3px 9px; border-radius: 999px; background: rgba(0,223,255,.08); border: 1px solid rgba(0,223,255,.18); white-space: nowrap; }
      .client-list { display: flex; flex-direction: column; gap: 4px; }
      .client-item { display: flex; align-items: center; gap: 6px; font-size: 13px; }
      .client-kind { font-size: 9px; font-weight: 600; padding: 1px 6px; border-radius: 999px; background: rgba(128,128,128,.12); color: #999; text-transform: uppercase; letter-spacing: .03em; }
      .growth-signal-card { background: rgba(0,223,255,.06); border: 1px solid rgba(0,223,255,.15); border-radius: 8px; padding: 10px 12px; margin-top: 4px; }
      .growth-signal-type { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; margin-bottom: 4px; }
      .growth-signal-type-hiring { color: #2ecc71; }
      .growth-signal-type-funding { color: #7c3aed; }
      .growth-signal-type-expansion { color: #2563eb; }
      .growth-signal-type-launch { color: #ea580c; }
      .growth-signal-type-client_win { color: #0891b2; }
      .growth-signal-summary { font-size: 13px; line-height: 1.4; }
      .growth-signal-date { font-size: 11px; opacity: .6; margin-top: 4px; }
      .growth-signal-quote { font-size: 12px; opacity: .7; font-style: italic; margin-top: 4px; }
      .proof-tier-badge { font-size: 9px; font-weight: 600; padding: 1px 6px; border-radius: 999px; text-transform: uppercase; letter-spacing: .03em; margin-left: 6px; }
      .proof-tier-linkedin { background: rgba(46,204,113,.15); color: #2ecc71; }
      .proof-tier-company_team_page { background: rgba(0,223,255,.15); color: #00B8D9; }
      .proof-tier-third_party { background: rgba(230,126,34,.15); color: #e67e22; }
      .angle-block { background: rgba(46,204,113,.06); border: 1px solid rgba(46,204,113,.2); border-radius: 10px; padding: 12px 14px; margin: 14px 0; }
      .angle-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
      .angle-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: #2ecc71; }
      .angle-copy-btn { font-size: 11px; padding: 3px 10px; border-radius: 6px; border: 1px solid rgba(46,204,113,.3); background: transparent; color: #2ecc71; cursor: pointer; }
      .angle-copy-btn:hover { background: rgba(46,204,113,.1); }
      .angle-text { font-size: 14px; line-height: 1.5; }
      .angle-cites { font-size: 10px; opacity: .55; margin-top: 6px; }
      .meta-section { margin-top: 14px; padding-top: 10px; border-top: 1px dashed rgba(128,128,128,.2); }
      .meta-section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; opacity: .5; margin-bottom: 6px; }
      .relaxed-fields-note { font-size: 11px; opacity: .6; margin-top: 8px; padding: 6px 10px; background: rgba(128,128,128,.08); border-radius: 6px; }
      .saved-service-line { font-size: 11px; opacity: .7; margin-top: 4px; display: block; }
      .saved-angle-hint { display: inline-flex; align-items: center; gap: 3px; font-size: 10px; padding: 2px 7px; border-radius: 999px; background: rgba(46,204,113,.1); color: #2ecc71; margin-left: 6px; }
      .saved-quality-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-left: 6px; vertical-align: middle; }
      .saved-quality-high { background: #2ecc71; }
      .saved-quality-mid { background: #f39c12; }
      .saved-quality-low { background: #e74c3c; }
      .filter-option { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 8px; cursor: pointer; }
      .filter-option:hover { background: rgba(128,128,128,.08); }
      .filter-option.is-selected { background: rgba(0,223,255,.1); }
      .filter-option-count { margin-left: auto; font-size: 11px; opacity: .5; }
      .filter-modal-empty { padding: 20px; text-align: center; opacity: .6; font-size: 13px; }
      .enrichment-section { margin-top: 14px; border-top: 1px solid rgba(128,128,128,.15); padding-top: 10px; }
      .enrichment-toggle { font-size: 12px; font-weight: 600; cursor: pointer; opacity: .7; display: flex; align-items: center; gap: 6px; user-select: none; padding: 4px 0; }
      .enrichment-toggle:hover { opacity: 1; }
      .enrichment-toggle svg { transition: transform .2s; }
      .enrichment-toggle.is-open svg { transform: rotate(180deg); }
      .enrichment-body { display: none; margin-top: 8px; }
      .enrichment-body.is-open { display: block; }
      .enrichment-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px; }
      .enrichment-item { font-size: 12px; line-height: 1.4; }
      .enrichment-item-label { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; opacity: .5; margin-bottom: 1px; }
      .enrichment-item-value { word-break: break-word; }
      .enrichment-item-value a { color: inherit; text-decoration: underline; text-decoration-color: rgba(128,128,128,.3); }
      .enrichment-item-value a:hover { text-decoration-color: currentColor; }
      .enrichment-stat-row { display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 8px; }
      .enrichment-stat { font-size: 11px; padding: 3px 8px; border-radius: 6px; background: rgba(128,128,128,.08); }
      .enrichment-stat strong { font-weight: 700; }
      .enrichment-evidence-list { font-size: 12px; line-height: 1.5; padding-left: 16px; margin: 4px 0; }
      .enrichment-evidence-list li { margin-bottom: 2px; }
      
      /* ✅ NEW: Report Styles */
      .report-actions-bar { 
        display:flex; justify-content:space-between; align-items:center; 
        margin-bottom:15px; padding:12px 16px; 
        background:rgba(0,223,255,.05); border-radius:10px; 
        border:1px solid rgba(0,223,255,.15); 
        position:sticky; top:0; z-index:100; backdrop-filter:blur(10px); 
      }
      .generate-report-btn { 
        background:#00DFFF; color:#000; font-weight:700; 
        padding:8px 16px; border:none; border-radius:6px; 
        cursor:pointer; font-size:13px; display:flex; align-items:center; gap:6px; 
        transition:opacity .2s; box-shadow: 0 2px 8px rgba(0,223,255,0.3);
      }
      .generate-report-btn:hover { opacity:0.9; transform: translateY(-1px); }
      .generate-report-btn:disabled { background:#ccc; cursor:not-allowed; box-shadow:none; transform:none; }
      .radio-card { border:1px solid #ddd; padding:15px; border-radius:8px; cursor:pointer; display:flex; align-items:center; gap:10px; transition:border-color .2s; }
      .radio-card:hover { border-color:#00DFFF; }
      .radio-card.selected { border-color:#00DFFF; background:rgba(0,223,255,.05); }
      .radio-card.disabled { opacity:0.5; cursor:not-allowed; border-color:#eee; }
      
      /* ✅ NEW: Selection Visuals */
      .saved-card { position: relative; transition: all 0.2s ease; }
      .saved-card.is-selected { border-color: #00DFFF !important; box-shadow: 0 0 0 2px rgba(0,223,255,0.2); background: rgba(0,223,255,0.02); }
      .selection-check { 
        position: absolute; top: 10px; right: 10px; width: 24px; height: 24px; 
        border-radius: 50%; background: #fff; border: 2px solid #ddd; 
        display: flex; align-items: center; justify-content: center; 
        opacity: 0; transform: scale(0.8); transition: all 0.2s; z-index: 5;
      }
      .saved-card:hover .selection-check { opacity: 1; transform: scale(1); }
      .saved-card.is-selected .selection-check { 
        background: #00DFFF; border-color: #00DFFF; opacity: 1; transform: scale(1); 
      }
      .selection-check svg { width: 14px; height: 14px; stroke: #000; stroke-width: 3; fill: none; }
      .saved-card.is-selected .selection-check svg { stroke: #fff; }
      
      /* Floating Counter */
      .floating-counter {
        position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%);
        background: #222; color: #fff; padding: 10px 20px; border-radius: 50px;
        font-size: 14px; font-weight: 600; box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        z-index: 100; display: none; align-items: center; gap: 10px;
      }
      .floating-counter.visible { display: flex; animation: slideUp 0.3s ease-out; }
      @keyframes slideUp { from { transform: translate(-50%, 20px); opacity: 0; } to { transform: translate(-50%, 0); opacity: 1; } }
      
      /* Loading Spinner */
      .spinner {
        width: 16px; height: 16px; border: 2px solid rgba(0,0,0,0.1);
        border-top-color: #00DFFF; border-radius: 50%;
        animation: spin 0.8s linear infinite;
      }
      @keyframes spin { to { transform: rotate(360deg); } }
    `;
    document.head.appendChild(style);
  }

  function statusBadge(status) {
    const s = STATUS_LABELS[status] ? status : 'not_found';
    return `<span class="contract-badge contract-badge-${s}">${STATUS_LABELS[s]}</span>`;
  }

  function renderGrowthSignalHTML(value) {
    if (!value || typeof value !== 'object') return '';
    const icon = GROWTH_SIGNAL_ICONS[value.signal_type] || '📈';
    const label = GROWTH_SIGNAL_LABELS[value.signal_type] || value.signal_type || 'Signal';
    let html = `<div class="growth-signal-card"><div class="growth-signal-type growth-signal-type-${value.signal_type || 'unknown'}">${icon} ${esc(label)}</div>`;
    if (value.summary) html += `<div class="growth-signal-summary">${esc(value.summary)}</div>`;
    if (value.evidence_quote) html += `<div class="growth-signal-quote">"${esc(value.evidence_quote)}"</div>`;
    if (value.signal_date) html += `<div class="growth-signal-date">${esc(value.signal_date)}</div>`;
    return html + `</div>`;
  }

  function renderServiceLines(arr) {
    if (!Array.isArray(arr) || !arr.length) return '<span class="modal-muted">Not found</span>';
    return `<div class="chip-list">${arr.map(s => `<span class="service-chip">${esc(s)}</span>`).join('')}</div>`;
  }

  function renderKeyClients(arr) {
    if (!Array.isArray(arr) || !arr.length) return '<span class="modal-muted">Not found</span>';
    return `<div class="client-list">${arr.map(c => {
      const nm = typeof c === 'object' ? c.name : c;
      const kind = typeof c === 'object' ? (c.kind || 'client') : 'client';
      return `<div class="client-item"><span>${esc(nm)}</span><span class="client-kind">${esc(CLIENT_KIND_LABELS[kind] || kind)}</span></div>`;
    }).join('')}</div>`;
  }

  function renderContractValue(key, field) {
    const value = field?.value;
    const status = field?.status;

    if (status === 'not_available_in_market') return `<span class="modal-muted">Not available in this market</span>`;
    if (value === null || value === undefined || value === '') return `<span class="modal-muted">Not found</span>`;

    if (key === 'service_lines') return renderServiceLines(value);
    if (key === 'key_clients') return renderKeyClients(value);
    if (key === 'growth_signal' && typeof value === 'object') return renderGrowthSignalHTML(value);

    if (key === 'decision_maker_proof_tier') {
      return `<span class="proof-tier-badge proof-tier-${esc(value)}">${esc(PROOF_TIER_LABELS[value] || value)}</span>`;
    }

    if (key === 'official_website' || key === 'email_source_url' ||
        key === 'phone_source_url' || key === 'decision_maker_profile_url') {
      const url = String(value);
      return `<a href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${esc(url)}</a>`;
    }

    if (key === 'company_domain') {
      return `<a href="https://${esc(String(value))}" target="_blank" rel="noopener">${esc(String(value))}</a>`;
    }

    if (key === 'source_urls' && Array.isArray(value)) {
      return `<ul class="modal-source-list">${value.map(u => `<li><a href="${esc(safeUrl(u))}" target="_blank" rel="noopener">${esc(u)}</a></li>`).join('')}</ul>`;
    }

    if (key === 'why_it_matches') {
      const parts = []; const bullets = [];
      String(value).split(/\r?\n/).forEach(raw => {
        const line = raw.trim();
        if (!line) return;
        if (line.startsWith('- ')) bullets.push(line.slice(2));
        else parts.push(`<p class="modal-why-p">${esc(line)}</p>`);
      });
      if (bullets.length) parts.push(`<ul class="modal-why-list">${bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>`);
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

  function optionalMetadataHTML(company) {
    const meta = company.optionalMetadata || company.contract?.optional_metadata || {};
    const gv = k => meta?.[k]?.value ?? null;
    const rows = [];

    const range = company.employeeCountRange || gv('employee_count_range');
    const founded = company.foundedYear || gv('founded_year');
    const linkedin = company.decisionMakerLinkedin || gv('decision_maker_linkedin');

    if (range) rows.push(['Team size', esc(String(range))]);
    if (founded) rows.push(['Founded', esc(String(founded))]);
    if (linkedin) rows.push(['LinkedIn', `<a href="${esc(safeUrl(linkedin))}" target="_blank" rel="noopener">${esc(linkedin)}</a>`]);

    if (!rows.length) return '';
    return `<div class="meta-section">
      <div class="meta-section-title">Additional info (not required)</div>
      ${rows.map(([l, v]) => `<div class="modal-row"><div class="modal-row-label">${esc(l)}</div><div class="modal-row-value">${v}</div></div>`).join('')}
    </div>`;
  }

  /* ═══════════ ENRICHMENT SECTION (20 fields) ═══════════ */
  function enrichmentHTML(company) {
    const enr = company.enrichment || company.contract?.enrichment || {};
    const gv = k => enr?.[k]?.value ?? null;

    const metaDesc = company.metaDescription || gv('meta_description');
    const ogTitle = company.ogTitle || gv('og_title');
    const ogDesc = company.ogDescription || gv('og_description');
    const twitter = company.twitterHandle || gv('twitter_handle');
    const favicon = company.faviconUrl || gv('favicon_url');
    const canonical = company.canonicalUrl || gv('canonical_url');
    const lang = company.language || gv('language');
    const themeColor = company.themeColor || gv('theme_color');

    const desc = company.companyDescription || gv('company_description');
    const bizType = company.businessType || gv('business_type');
    const evidence = company.icpMatchEvidence || gv('icp_match_evidence');
    const suppSources = company.supportingSources || gv('supporting_sources');
    const resStatus = company.researchStatus || gv('research_status');
    const matchedQuery = company.searchQueryMatched || gv('search_query_matched');

    const emailDomType = company.emailDomainType || gv('email_domain_type');
    const hasPhone = company.hasPhone ?? gv('has_phone');
    const hasDm = company.hasDecisionMaker ?? gv('has_decision_maker');
    const slCount = company.serviceLineCount ?? gv('service_line_count');
    const kcCount = company.keyClientCount ?? gv('key_client_count');
    const completeness = company.dataCompletenessPct ?? gv('data_completeness_pct');

    const hasAny = metaDesc || ogTitle || ogDesc || twitter || favicon || canonical || lang || themeColor
      || desc || bizType || (Array.isArray(evidence) && evidence.length) || matchedQuery
      || emailDomType || completeness > 0;

    if (!hasAny) return '';

    const stats = [];
    if (typeof completeness === 'number' && completeness > 0) stats.push(`<span class="enrichment-stat"><strong>${completeness}%</strong> complete</span>`);
    if (typeof slCount === 'number' && slCount > 0) stats.push(`<span class="enrichment-stat"><strong>${slCount}</strong> services</span>`);
    if (typeof kcCount === 'number' && kcCount > 0) stats.push(`<span class="enrichment-stat"><strong>${kcCount}</strong> clients</span>`);
    if (emailDomType) stats.push(`<span class="enrichment-stat">Email: <strong>${esc(emailDomType.replace(/_/g, ' '))}</strong></span>`);
    if (hasPhone === true) stats.push(`<span class="enrichment-stat">✓ Phone</span>`);
    if (hasDm === true) stats.push(`<span class="enrichment-stat">✓ DM</span>`);
    if (lang) stats.push(`<span class="enrichment-stat">Lang: <strong>${esc(lang)}</strong></span>`);
    if (bizType) stats.push(`<span class="enrichment-stat">Type: <strong>${esc(bizType.replace(/_/g, ' '))}</strong></span>`);
    if (resStatus) stats.push(`<span class="enrichment-stat">Status: <strong>${esc(resStatus)}</strong></span>`);

    const statsRow = stats.length ? `<div class="enrichment-stat-row">${stats.join('')}</div>` : '';

    const items = [];
    if (metaDesc) items.push(['Meta description', esc(metaDesc)]);
    if (ogTitle && ogTitle !== metaDesc) items.push(['OG title', esc(ogTitle)]);
    if (ogDesc && ogDesc !== metaDesc) items.push(['OG description', esc(ogDesc)]);
    if (twitter) items.push(['Twitter', `<a href="https://twitter.com/${esc(twitter.replace(/^@/, ''))}" target="_blank" rel="noopener">@${esc(twitter.replace(/^@/, ''))}</a>`]);
    if (canonical) items.push(['Canonical URL', `<a href="${esc(canonical)}" target="_blank" rel="noopener">${esc(canonical)}</a>`]);
    if (favicon) items.push(['Favicon', `<img src="${esc(favicon)}" width="16" height="16" style="vertical-align:middle;border-radius:2px;" onerror="this.style.display='none'"> <span style="font-size:11px;opacity:.6;">${esc(favicon)}</span>`]);
    if (themeColor) items.push(['Theme color', `<span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${esc(themeColor)};vertical-align:middle;margin-right:4px;border:1px solid rgba(128,128,128,.2);"></span>${esc(themeColor)}`]);
    if (matchedQuery) items.push(['Found via query', `<span style="font-size:11px;font-family:monospace;opacity:.8;">${esc(matchedQuery)}</span>`]);

    let evidenceHtml = '';
    if (Array.isArray(evidence) && evidence.length) {
      evidenceHtml = `<div class="enrichment-item" style="grid-column:1/-1;">
        <div class="enrichment-item-label">ICP match evidence</div>
        <ul class="enrichment-evidence-list">${evidence.slice(0, 5).map(e => `<li>${esc(e)}</li>`).join('')}</ul>
      </div>`;
    }

    let suppHtml = '';
    if (Array.isArray(suppSources) && suppSources.length) {
      suppHtml = `<div class="enrichment-item">
        <div class="enrichment-item-label">Supporting sources</div>
        <div class="enrichment-item-value">${suppSources.length} URLs captured</div>
      </div>`;
    }

    const gridItems = items.map(([label, val]) =>
      `<div class="enrichment-item"><div class="enrichment-item-label">${label}</div><div class="enrichment-item-value">${val}</div></div>`
    ).join('');

    const chevronSvg = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>`;
    const itemCount = items.length + (evidence ? 1 : 0) + (suppHtml ? 1 : 0);

    return `<div class="enrichment-section">
      <div class="enrichment-toggle" data-enrichment-toggle>
        ${chevronSvg}
        <span>Enrichment data (${itemCount} fields)</span>
      </div>
      <div class="enrichment-body" data-enrichment-body>
        ${statsRow}
        <div class="enrichment-grid">
          ${gridItems}
          ${evidenceHtml}
          ${suppHtml}
        </div>
      </div>
    </div>`;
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
      let tierLabel = '', tierClass = '';
      if (typeof densityTier === 'object' && densityTier !== null) {
        tierLabel = densityTier.label || densityTier.tier || '';
        tierClass = densityTier.tier || '';
      } else if (typeof densityTier === 'string') {
        tierLabel = densityTier.charAt(0).toUpperCase() + densityTier.slice(1);
        tierClass = densityTier;
      }
      const tierBadge = tierClass ? `<span class="density-badge density-badge-${esc(tierClass)}">${esc(tierLabel)}</span>` : '';
      const sf = summary.sourced_filled ?? summary.verifiedFields ?? 0;
      const st = summary.sourced_total ?? 12;
      const df = summary.derived_filled ?? 0;
      const dt = summary.derived_total ?? 13;
      summaryHtml = `<div class="contract-summary">${tierBadge}<span>${sf}/${st} sourced · ${df}/${dt} derived</span></div>`;
    }

    const groups = CONTRACT_GROUPS.map(group => {
      const rows = group.fields.map(([key, label]) => {
        const field = contract[key];
        return `<div class="modal-row contract-row">
          <div class="modal-row-label">${esc(label)} ${statusBadge(field?.status)}</div>
          <div class="modal-row-value">${renderContractValue(key, field)}</div>
        </div>`;
      }).join('');
      return `<div class="contract-group"><div class="contract-group-title">${esc(group.title)}</div>${rows}</div>`;
    }).join('');

    let relaxedNote = '';
    if (relaxedFields.length > 0) {
      const names = relaxedFields.map(f => FIELD_FRIENDLY[f] || f).join(', ');
      relaxedNote = `<div class="relaxed-fields-note">Not required for this market: ${esc(names)}</div>`;
    }

    return `<div class="contract-section">${summaryHtml}${groups}${optionalMetadataHTML(company)}${enrichmentHTML(company)}${relaxedNote}</div>`;
  }

  function contractVal(company, key) {
    const v = company?.contract?.[key]?.value;
    if (v === null || v === undefined) return '';
    return v;
  }

  function getDisplayValues(c) {
    const contract = c?.contract;
    const cv = k => contract?.[k]?.value ?? null;
    const cs = k => contract?.[k]?.status ?? null;
    const meta = c?.optionalMetadata || contract?.optional_metadata || {};
    const mv = k => meta?.[k]?.value ?? null;
    const enr = c?.enrichment || contract?.enrichment || {};
    const ev = k => enr?.[k]?.value ?? null;

    const name = c.companyName || c.name || cv('company_name') || 'Unknown company';
    const industry = c.industry || cv('industry') || '';
    const city = c.city || cv('city') || '';
    const country = c.country || cv('country') || '';
    const location = c.location || (city && country ? `${city}, ${country}` : city || country || '');
    const website = c.officialWebsite || c.domain || cv('official_website') || cv('company_domain') || '';
    const email = c.email || cv('business_email') || '';
    const phone = c.phoneNumber || c.phone || cv('phone_number') || '';
    const emailStatus = c.emailStatus || cs('business_email') || '';
    const dmName = c.decisionMakerName || cv('decision_maker_name') || '';
    const dmTitle = c.decisionMakerTitle || cv('decision_maker_title') || '';
    const dmProfileUrl = c.decisionMakerProfileUrl || cv('decision_maker_profile_url') || '';
    const proofTier = c.decisionMakerProofTier || cv('decision_maker_proof_tier') || '';
    const teamRange = c.employeeCountRange || mv('employee_count_range') || c.companySize || c.size || '';

    let serviceLines = c.serviceLines || cv('service_lines') || [];
    if (typeof serviceLines === 'string') serviceLines = serviceLines.split(/[,;|]/).map(s => s.trim()).filter(Boolean);
    if (!Array.isArray(serviceLines)) serviceLines = [];

    let keyClients = c.keyClients || cv('key_clients') || [];
    if (!Array.isArray(keyClients)) keyClients = [];

    let growthSignal = c.growthSignal || cv('growth_signal') || null;
    if (typeof growthSignal === 'string') { try { growthSignal = JSON.parse(growthSignal); } catch { growthSignal = null; } }

    const outreachAngle = c.outreachAngle || cv('outreach_angle') || '';
    const outreachCites = c.outreachCitedFields || contract?.outreach_angle?.derived_from?.cited_fields || [];

    const twitterHandle = c.twitterHandle || ev('twitter_handle') || '';
    const dataCompletenessPct = c.dataCompletenessPct ?? ev('data_completeness_pct') ?? 0;

    return {
      name, industry, location, city, country, website, email, phone, emailStatus,
      teamRange, dmName, dmTitle, dmProfileUrl, proofTier,
      serviceLines, keyClients, growthSignal, outreachAngle, outreachCites,
      twitterHandle, dataCompletenessPct
    };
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
    return `avatar-g${(h % AVATAR_PALETTE_SIZE) + 1}`;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch { return dateStr; }
  }

  function getCompanySizeLabel(sizeStr) {
    if (!sizeStr) return 'Not specified';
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

    return 'Not specified';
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
  function filePdfIcon() {
    return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`;
  }
  function checkIcon() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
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
    injectContractStyles();
    const d = getDisplayValues(c);
    const desc = c.companyInformation || c.description || 'No description available.';
    const savedDate = formatDate(c.savedAt);
    const teamSize = getCompanySizeLabel(d.teamRange);
    const gradCls = avatarGradientClass(d.name);
    const cid = c.companyId;
    
    // ✅ Check if selected
    const isSelected = selectedIds.has(cid);

    const serviceLine = d.serviceLines.length
      ? `<span class="saved-service-line">${esc(d.serviceLines.slice(0, 4).join(' · '))}${d.serviceLines.length > 4 ? ' +' + (d.serviceLines.length - 4) : ''}</span>`
      : '';
    const angleHint = d.outreachAngle ? `<span class="saved-angle-hint">✦ Angle</span>` : '';

    let qualityDot = '';
    if (d.dataCompletenessPct > 0) {
      const qClass = d.dataCompletenessPct >= 80 ? 'saved-quality-high' : d.dataCompletenessPct >= 50 ? 'saved-quality-mid' : 'saved-quality-low';
      qualityDot = `<span class="saved-quality-dot ${qClass}" title="${d.dataCompletenessPct}% data completeness"></span>`;
    }

    return `
      <article class="saved-card ${isSelected ? 'is-selected' : ''}" data-company-id="${esc(cid)}">
        <!-- ✅ Selection Checkbox Overlay -->
        <div class="selection-check">
          ${checkIcon()}
        </div>
        
        <div class="card-left">
          <div class="card-head">
            <div class="card-avatar ${gradCls}"><span>${esc(initials(d.name))}</span></div>
            <div class="card-headtext">
              <h3 class="card-name">${esc(d.name)}${angleHint}${qualityDot}</h3>
              <div class="card-meta">
                ${d.industry ? `<span class="meta-item">${barChartIcon()}<span>${esc(d.industry)}</span></span>` : ''}
                ${d.location ? `<span class="meta-item">${pinIcon()}<span>${esc(d.location)}</span></span>` : ''}
              </div>
            </div>
          </div>
          <p class="card-desc">${esc(desc)}</p>
          ${serviceLine}
          ${savedDate ? `<div class="card-date">${calendarIcon()}<span>Saved ${esc(savedDate)}</span></div>` : ''}
        </div>
        <div class="card-right">
          <button class="bookmark-badge" type="button" aria-label="Saved">${bookmarkIcon(true)}</button>
          <div class="team-status">${peopleIcon()}<span>${esc(teamSize)}</span></div>
          <button class="card-cta" type="button" data-action="view"><span>View details</span>${chevronIcon()}</button>
          <button class="card-remove" type="button" data-action="remove">${trashIcon()}<span>Remove</span></button>
        </div>
      </article>
    `;
  }

  /* ---------- render list ---------- */
  function renderList() {
    if (!el.savedList) return;

    // ✅ FIX: Find the dedicated Host for the Report Button
    const reportHost = document.getElementById('reportActionsHost');

    if (filteredCompanies.length === 0) {
      // Hide report host if empty
      if (reportHost) reportHost.innerHTML = ''; 
      
      if (currentSearch) renderNoSearchResults();
      else if (selectedIndustry || selectedSize || selectedLocation || selectedDate) renderNoFilterResults();
      else renderEmpty();
      updateFloatingCounter();
      return;
    }

    visibleCount = 0;

    // ✅ FIX: Inject the Sticky Bar into the HOST, not inside savedList
    if (reportHost) {
      reportHost.innerHTML = `
        <div class="report-actions-bar">
          <div>
            <strong>${filteredCompanies.length}</strong> companies ready
          </div>
          ${currentUserTier === 'agency' ? `
            <button id="generateReportBtn" class="generate-report-btn" type="button" disabled>
              ${filePdfIcon()} Generate Report (0 selected)
            </button>
          ` : ''}
        </div>
      `;
      
      // Re-bind event listener since we just created the button
      const reportBtn = document.getElementById('generateReportBtn');
      if (reportBtn) {
        reportBtn.addEventListener('click', openReportModal);
      }
    }

    // Clear and rebuild the actual list container
    el.savedList.innerHTML = `
      <div id="paginated-saved"></div>
      <div class="pagination-footer">
        <div id="pagination-counter" class="pagination-counter"></div>
        <button id="load-more-btn" class="load-more-bar" type="button">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>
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
      
      // Handle Card Click for Selection
      container.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const card = e.target.closest('.saved-card');
        if (!card) return;
        const id = card.dataset.companyId;
        toggleSelection(id, card);
      });
    }

    loadNextBatch();
    updateFloatingCounter();
  }

  // ✅ Toggle Selection Logic
  function toggleSelection(id, cardElement) {
    if (selectedIds.has(id)) {
      selectedIds.delete(id);
      cardElement.classList.remove('is-selected');
    } else {
      if (selectedIds.size >= MAX_REPORT_SELECTION) {
        showToast(`Max ${MAX_REPORT_SELECTION} companies per report.`, 'error');
        return;
      }
      selectedIds.add(id);
      cardElement.classList.add('is-selected');
    }
    updateFloatingCounter();
  }

  // ✅ Update Floating Counter & Button State
  function updateFloatingCounter() {
    const count = selectedIds.size;
    const counterEl = document.getElementById('floatingCounter');
    const reportBtn = document.getElementById('generateReportBtn');
    
    // Create floating counter if not exists
    if (!counterEl && count > 0) {
      const div = document.createElement('div');
      div.id = 'floatingCounter';
      div.className = 'floating-counter visible';
      div.innerHTML = `<span>${count} selected</span> <button onclick="window.clearSelection()" style="background:none;border:none;color:#fff;text-decoration:underline;cursor:pointer;font-size:12px;">Clear</button>`;
      document.body.appendChild(div);
    } else if (counterEl) {
      if (count > 0) {
        counterEl.classList.add('visible');
        counterEl.querySelector('span').textContent = `${count} selected`;
      } else {
        counterEl.classList.remove('visible');
      }
    }

    // Update Main Button
    if (reportBtn) {
      if (count > 0) {
        reportBtn.disabled = false;
        reportBtn.innerHTML = `${filePdfIcon()} Generate Report (${count})`;
      } else {
        reportBtn.disabled = true;
        reportBtn.innerHTML = `${filePdfIcon()} Generate Report (0 selected)`;
      }
    }
  }

  // Global helper for Clear button
  window.clearSelection = function() {
    selectedIds.clear();
    document.querySelectorAll('.saved-card.is-selected').forEach(el => el.classList.remove('is-selected'));
    updateFloatingCounter();
  };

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
      container.insertAdjacentHTML('beforeend', nextBatch.map(savedCardHTML).join(''));

      const total = filteredCompanies.length;
      const anyFilter = hasAnyFilter();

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
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>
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

  function handleLoadMore() { loadNextBatch(); }

  /* ---------- filter composition ---------- */
  function computeFiltered() {
    let r = allSavedCompanies.slice();
    const q = currentSearch.trim().toLowerCase();

    if (q) r = r.filter(c => getDisplayValues(c).name.toLowerCase().includes(q));
    if (selectedIndustry) r = r.filter(c => getDisplayValues(c).industry.toLowerCase() === selectedIndustry.toLowerCase());
    if (selectedLocation) r = r.filter(c => getDisplayValues(c).location.toLowerCase() === selectedLocation.toLowerCase());
    if (selectedSize) r = r.filter(c => getCompanySizeLabel(getDisplayValues(c).teamRange).toLowerCase() === selectedSize.toLowerCase());
    if (selectedDate) r = r.filter(c => formatDate(c.savedAt) === selectedDate);
    return r;
  }

  function hasAnyFilter() {
    return !!(currentSearch || selectedIndustry || selectedSize || selectedLocation || selectedDate);
  }

  function refresh() {
    filteredCompanies = computeFiltered();
    if (el.savedCount) el.savedCount.textContent = filteredCompanies.length;
    if (el.savedCountLabel) el.savedCountLabel.textContent = hasAnyFilter() ? 'matches' : 'saved companies';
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
        console.error('[Saved] remove failed:', { status: res.status, url: res.url, companyId, body: detail });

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
      selectedIds.delete(companyId); // Remove from selection if deleted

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
      
      updateFloatingCounter();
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
      submitBtn.disabled = !(select.value && textarea.value.trim().length > 0);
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

  /* ---------- Modal ---------- */
  function openModal(company) {
    injectContractStyles();
    const d = getDisplayValues(company);
    const name = d.name;
    const information = getInfo(company);
    const summary = getSummary(company);
    const industry = d.industry;
    const location = d.location;
    const website = d.website;
    const email = d.email;
    const phone = d.phone;
    const whyMatched = company.whyMatched || contractVal(company, 'why_it_matches') || '';
    const sourceReferences = Array.isArray(company.sourceReferences)
      ? company.sourceReferences.filter(r => r && r.url) : [];
    const cvSources = contractVal(company, 'source_urls');
    const sourceUrls = Array.isArray(company.sourceUrls) ? company.sourceUrls
      : (Array.isArray(cvSources) ? cvSources : []);

    const currentValueMap = {
      companyName: name, industry, location, officialWebsite: website,
      email, phoneNumber: phone, companyInformation: information, other: '',
      city: d.city, country: d.country,
      serviceLines: d.serviceLines.join(', '),
      keyClients: d.keyClients.map(c => typeof c === 'object' ? c.name : c).join(', '),
      growthSignal: d.growthSignal ? JSON.stringify(d.growthSignal) : '',
      decisionMakerName: d.dmName, decisionMakerTitle: d.dmTitle,
      decisionMakerSeniority: company.decisionMakerSeniority || contractVal(company, 'decision_maker_seniority'),
      decisionMakerProfileUrl: d.dmProfileUrl,
      outreachAngle: d.outreachAngle,
      employeeCountRange: d.teamRange,
      metaDescription: company.metaDescription || contractVal(company, 'meta_description') || '',
      twitterHandle: d.twitterHandle,
      language: company.language || contractVal(company, 'language') || ''
    };

    const websiteHtml = website
      ? `<a href="${esc(safeUrl(website))}" target="_blank" rel="noopener">${esc(website)}</a>`
      : `<span class="modal-muted">Not found</span>`;
    const emailHtml = email ? esc(email) : `<span class="modal-muted">Not found</span>`;
    const phoneHtml = phone ? esc(phone) : `<span class="modal-muted">Not found</span>`;
    const subLineHtml = website ? `<div class="company-modal-sub">${esc(website)}</div>` : '';

    let sourcesHtml;
    if (sourceReferences.length) {
      const initial = sourceReferences.slice(0, 3);
      const remaining = sourceReferences.length - 3;
      sourcesHtml = `<ul class="modal-source-refs">${initial.map(ref => {
        const label = ref.label ? esc(ref.label) : 'Source';
        const url = esc(ref.url);
        return `<li><div class="source-ref-label">${label}</div><a href="${esc(safeUrl(ref.url))}" target="_blank" rel="noopener">${url}</a></li>`;
      }).join('')}</ul>`;
      if (remaining > 0) {
        sourcesHtml += `
          <div class="source-toggle-wrapper">
            <button class="source-toggle-btn" type="button" data-urls="${esc(JSON.stringify(sourceReferences.slice(3)))}" data-count="${remaining}">
              + Show ${remaining} more source${remaining !== 1 ? 's' : ''}
            </button>
          </div>
          <ul class="modal-source-refs hidden-sources" style="display: none;"></ul>`;
      }
    } else if (sourceUrls.length) {
      const initial = sourceUrls.slice(0, 3);
      const remaining = sourceUrls.length - 3;
      sourcesHtml = `<ul class="modal-source-list">${initial.map(url => `<li><a href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${esc(url)}</a></li>`).join('')}</ul>`;
      if (remaining > 0) {
        sourcesHtml += `
          <div class="source-toggle-wrapper">
            <button class="source-toggle-btn" type="button" data-urls="${esc(JSON.stringify(sourceUrls.slice(3)))}" data-count="${remaining}">
              + Show ${remaining} more source${remaining !== 1 ? 's' : ''}
            </button>
          </div>
          <ul class="modal-source-list hidden-sources" style="display: none;"></ul>`;
      }
    } else {
      sourcesHtml = `<span class="modal-muted">Not found</span>`;
    }

    let whyHtml;
    if (!whyMatched || !String(whyMatched).trim()) {
      whyHtml = `<span class="modal-muted">Not found</span>`;
    } else {
      const paragraphs = [];
      const bullets = [];
      String(whyMatched).split(/\r?\n/).forEach(rawLine => {
        const line = rawLine.trim();
        if (!line) return;
        if (line.startsWith('- ')) bullets.push(line.slice(2).trim());
        else if (line === '-') return;
        else paragraphs.push(line);
      });
      const parts = paragraphs.map(p => `<p class="modal-why-p">${esc(p)}</p>`);
      if (bullets.length) parts.push(`<ul class="modal-why-list">${bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>`);
      whyHtml = parts.join('');
    }

    const angleHtml = d.outreachAngle ? `
      <div class="angle-block">
        <div class="angle-head">
          <span class="angle-label">✦ Outreach angle</span>
          <button class="angle-copy-btn" type="button" data-angle-copy>Copy</button>
        </div>
        <div class="angle-text" data-angle-text>${esc(d.outreachAngle)}</div>
        ${Array.isArray(d.outreachCites) && d.outreachCites.length
          ? `<div class="angle-cites">Based on: ${esc(d.outreachCites.map(f => FIELD_FRIENDLY[f] || f).join(', '))}</div>`
          : ''}
      </div>` : '';

    const servicesRow = d.serviceLines.length
      ? `<div class="modal-row"><div class="modal-row-label">Services</div><div class="modal-row-value">${renderServiceLines(d.serviceLines)}</div></div>` : '';

    const clientsRow = d.keyClients.length
      ? `<div class="modal-row"><div class="modal-row-label">Key clients</div><div class="modal-row-value">${renderKeyClients(d.keyClients)}</div></div>` : '';

    const dmRow = d.dmName
      ? `<div class="modal-row"><div class="modal-row-label">Decision-maker</div><div class="modal-row-value">${esc(d.dmName)}${d.dmTitle ? ' — ' + esc(d.dmTitle) : ''}${d.dmProfileUrl ? ` <a href="${esc(safeUrl(d.dmProfileUrl))}" target="_blank" rel="noopener">profile</a>` : ''}${d.proofTier ? `<span class="proof-tier-badge proof-tier-${esc(d.proofTier)}">${esc(PROOF_TIER_LABELS[d.proofTier] || d.proofTier)}</span>` : ''}</div></div>`
      : '';

    const fieldOptions = REPORT_FIELDS.map(f => `<option value="${esc(f.value)}">${esc(f.label)}</option>`).join('');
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

          ${angleHtml}

          <div class="modal-row"><div class="modal-row-label">Industry</div><div class="modal-row-value">${industry ? esc(industry) : '<span class="modal-muted">Not found</span>'}</div></div>
          <div class="modal-row"><div class="modal-row-label">Location</div><div class="modal-row-value">${location ? esc(location) : '<span class="modal-muted">Not found</span>'}</div></div>
          <div class="modal-row"><div class="modal-row-label">Official website</div><div class="modal-row-value">${websiteHtml}</div></div>

          ${servicesRow}
          ${clientsRow}
          ${dmRow}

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

          <div class="modal-block" data-modal-block-why>
            <div class="modal-block-label">Why it matched</div>
            <div class="modal-why" data-modal-why>${whyHtml}</div>
            <button class="see-more-btn" type="button" data-modal-why-see-more hidden>See more</button>
          </div>

          ${contractSection}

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

    const copyBtn = overlay.querySelector('[data-angle-copy]');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        const text = overlay.querySelector('[data-angle-text]')?.textContent || '';
        try {
          await navigator.clipboard.writeText(text);
          copyBtn.textContent = 'Copied';
          setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1800);
        } catch { showToast('Could not copy. Select the text manually.'); }
      });
    }

    // Enrichment toggle
    const enrToggle = overlay.querySelector('[data-enrichment-toggle]');
    const enrBody = overlay.querySelector('[data-enrichment-body]');
    if (enrToggle && enrBody) {
      enrToggle.addEventListener('click', () => {
        enrToggle.classList.toggle('is-open');
        enrBody.classList.toggle('is-open');
      });
    }

    function attachSeeMore(blockSelector, textSelector, btnSelector) {
      const block = overlay.querySelector(blockSelector);
      const textEl = overlay.querySelector(textSelector);
      const btn = overlay.querySelector(btnSelector);
      if (!block || !textEl || !btn) return;
      requestAnimationFrame(() => {
        if (textEl.scrollHeight > textEl.clientHeight + 2) btn.hidden = false;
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
              return `<li><div class="source-ref-label">${label}</div><a href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener">${url}</a></li>`;
            }
            return `<li><a href="${esc(safeUrl(item))}" target="_blank" rel="noopener">${esc(item)}</a></li>`;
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

  /* ═══════════ Filter modal ═══════════ */
  function getUniqueIndustries() {
    const map = new Map();
    allSavedCompanies.forEach(c => {
      const v = getDisplayValues(c).industry;
      if (!v) return;
      const key = v.trim();
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  function getUniqueLocations() {
    const map = new Map();
    allSavedCompanies.forEach(c => {
      const v = getDisplayValues(c).location;
      if (!v) return;
      const key = v.trim();
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  function getUniqueSizes() {
    const map = new Map();
    allSavedCompanies.forEach(c => {
      const label = getCompanySizeLabel(getDisplayValues(c).teamRange);
      map.set(label, (map.get(label) || 0) + 1);
    });
    const order = ['Micro', 'Small', 'Medium', 'Large', 'Enterprise', 'Startup', 'Not specified'];
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
  }

  function getUniqueDates() {
    const map = new Map();
    allSavedCompanies.forEach(c => {
      const label = formatDate(c.savedAt);
      if (!label) return;
      map.set(label, (map.get(label) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => new Date(b.label) - new Date(a.label));
  }

  function renderFilterOptions(listEl, items, selectedValue, onPick, searchTerm = '') {
    if (!listEl) return;
    const q = String(searchTerm || '').trim().toLowerCase();
    const shown = q ? items.filter(i => i.label.toLowerCase().includes(q)) : items;

    if (!shown.length) {
      listEl.innerHTML = `<div class="filter-modal-empty">No options available.</div>`;
      return;
    }

    listEl.innerHTML = shown.map(i => `
      <div class="filter-option${i.label === selectedValue ? ' is-selected' : ''}" data-value="${esc(i.label)}">
        <span>${esc(i.label)}</span>
        <span class="filter-option-count">${i.count}</span>
      </div>
    `).join('');

    listEl.querySelectorAll('.filter-option').forEach(node => {
      node.addEventListener('click', () => {
        const val = node.dataset.value;
        onPick(val === selectedValue ? '' : val);
      });
    });
  }

  function syncFilterUI() {
    const btn = document.getElementById('filterBtn');
    if (btn) btn.classList.toggle('has-filters', !!(selectedIndustry || selectedSize || selectedLocation || selectedDate));

    const setLabel = (id, value, fallback) => {
      const node = document.getElementById(id);
      if (node) node.textContent = value || fallback;
    };
    setLabel('industryFilterValue', selectedIndustry, 'All industries');
    setLabel('sizeFilterValue', selectedSize, 'All sizes');
    setLabel('locationFilterValue', selectedLocation, 'All locations');
    setLabel('dateFilterValue', selectedDate, 'Any date');
  }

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

    let draft = { industry: '', size: '', location: '', date: '' };

    function openMain() {
      draft = {
        industry: selectedIndustry,
        size: selectedSize,
        location: selectedLocation,
        date: selectedDate
      };
      syncDraftLabels();
      overlay.hidden = false;
    }
    function closeMain() { overlay.hidden = true; }

    function syncDraftLabels() {
      const set = (id, value, fallback) => {
        const node = document.getElementById(id);
        if (node) node.textContent = value || fallback;
      };
      set('industryFilterValue', draft.industry, 'All industries');
      set('sizeFilterValue', draft.size, 'All sizes');
      set('locationFilterValue', draft.location, 'All locations');
      set('dateFilterValue', draft.date, 'Any date');
    }

    function openSub(modal, listEl, items, key, searchInput) {
      if (!modal) return;
      const paint = (term) => renderFilterOptions(listEl, items, draft[key], (val) => {
        draft[key] = val;
        syncDraftLabels();
        modal.hidden = true;
      }, term);
      paint('');
      if (searchInput) {
        searchInput.value = '';
        searchInput.oninput = () => paint(searchInput.value);
      }
      modal.hidden = false;
    }

    openBtn.addEventListener('click', openMain);
    if (closeBtn) closeBtn.addEventListener('click', closeMain);
    overlay.addEventListener('click', e => { if (e.target === overlay) closeMain(); });

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        draft = { industry: '', size: '', location: '', date: '' };
        syncDraftLabels();
      });
    }

    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        selectedIndustry = draft.industry;
        selectedSize = draft.size;
        selectedLocation = draft.location;
        selectedDate = draft.date;
        closeMain();
        syncFilterUI();
        refresh();
      });
    }

    const industryRow = document.getElementById('industryFilterRow');
    if (industryRow) industryRow.addEventListener('click', () => openSub(industryModal, industryListEl, getUniqueIndustries(), 'industry', industrySearchInput));
    if (industryCloseBtn) industryCloseBtn.addEventListener('click', () => { industryModal.hidden = true; });
    if (industryModal) industryModal.addEventListener('click', e => { if (e.target === industryModal) industryModal.hidden = true; });

    const locationRow = document.getElementById('locationFilterRow');
    if (locationRow) locationRow.addEventListener('click', () => openSub(locationModal, locationListEl, getUniqueLocations(), 'location', locationSearchInput));
    if (locationCloseBtn) locationCloseBtn.addEventListener('click', () => { locationModal.hidden = true; });
    if (locationModal) locationModal.addEventListener('click', e => { if (e.target === locationModal) locationModal.hidden = true; });

    const dateRow = document.getElementById('dateFilterRow');
    if (dateRow) dateRow.addEventListener('click', () => openSub(dateModal, dateListEl, getUniqueDates(), 'date', dateSearchInput));
    if (dateCloseBtn) dateCloseBtn.addEventListener('click', () => { dateModal.hidden = true; });
    if (dateModal) dateModal.addEventListener('click', e => { if (e.target === dateModal) dateModal.hidden = true; });

    const sizeRow = document.getElementById('sizeFilterRow');
    if (sizeRow) {
      sizeRow.addEventListener('click', () => {
        const sizes = getUniqueSizes();
        const idx = sizes.findIndex(s => s.label === draft.size);
        draft.size = sizes.length ? sizes[(idx + 1) % sizes.length].label : '';
        if (idx === sizes.length - 1) draft.size = '';
        syncDraftLabels();
      });
    }

    syncFilterUI();
  }

  /* ✅ NEW: Report Generation Logic with Per-Report Branding */
  async function fetchUserInfo() {
    try {
      const res = await fetch(`${API_BASE}/api/subscription/me`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        currentUserTier = data.tier;
        currentCredits = data.usage?.totalRemaining || 0;
      }
    } catch (e) { 
      console.warn('Failed to fetch user info for reports'); 
    }
  }

  function openReportModal() {
    const idsToExport = Array.from(selectedIds);
    
    if (!idsToExport.length) {
      showToast('Select at least one company.', 'error');
      return;
    }

    const canAffordWhiteLabel = currentCredits >= 5;

    // Helper to handle file input change -> Base64
    const handleLogoUpload = (event) => {
      const file = event.target.files[0];
      if (!file) return;
      
      if (file.size > 2 * 1024 * 1024) { // 2MB limit
        showToast('Logo too large. Max 2MB.', 'error');
        event.target.value = '';
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        document.getElementById('logoPreview').src = reader.result;
        document.getElementById('logoPreviewContainer').style.display = 'block';
        document.getElementById('removeLogoBtn').style.display = 'inline-block';
        window.currentLogoBase64 = reader.result; // Store globally for submission
      };
      reader.readAsDataURL(file);
    };

    const removeLogo = () => {
      document.getElementById('logoInput').value = '';
      document.getElementById('logoPreview').src = '';
      document.getElementById('logoPreviewContainer').style.display = 'none';
      document.getElementById('removeLogoBtn').style.display = 'none';
      window.currentLogoBase64 = null;
    };

    const html = `
      <div class="company-modal-overlay" id="reportModalOverlay">
        <div class="company-modal-card" style="max-width:550px;">
          <button class="company-modal-close" type="button">&times;</button>
          <h2>Generate Lead Report</h2>
          <p>You have selected <strong>${idsToExport.length}</strong> companies.</p>
          
          <!-- REPORT TYPE SELECTION -->
          <div class="report-options" style="display:flex; flex-direction:column; gap:15px; margin:20px 0;">
            
            <!-- Option 1: Standard -->
            <label class="radio-card selected" id="optStandard">
              <input type="radio" name="reportType" value="standard" checked>
              <div>
                <strong>Standard Report</strong>
                <div style="font-size:12px; color:#666;">Includes Skyline branding. Free for Agency tier.</div>
              </div>
            </label>

            <!-- Option 2: White Label -->
            <label class="radio-card ${!canAffordWhiteLabel ? 'disabled' : ''}" id="optWhiteLabel">
              <input type="radio" name="reportType" value="white_label" ${!canAffordWhiteLabel ? 'disabled' : ''}>
              <div>
                <strong>White-Label Client Report</strong>
                <div style="font-size:12px; color:#666;">Removes Skyline branding. Adds YOUR logo/colors.</div>
                <div style="font-size:11px; color:${canAffordWhiteLabel ? '#e67e22' : '#c0392b'}; font-weight:bold; margin-top:4px;">
                  Cost: 5 Credits ${!canAffordWhiteLabel ? '(Insufficient Balance)' : ''}
                </div>
              </div>
            </label>
          </div>

          <!-- ✅ NEW: BRANDING CUSTOMIZATION SECTION (Visible only when White Label is selected) -->
          <div id="brandingSection" style="display:none; border-top:1px solid #eee; padding-top:15px; margin-top:15px;">
            <h4 style="margin:0 0 10px 0; font-size:14px;">Customize This Report</h4>
            
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:15px; margin-bottom:15px;">
              <div>
                <label style="font-size:12px; opacity:.7; display:block; margin-bottom:4px;">Agency Name</label>
                <input type="text" id="customAgencyName" placeholder="e.g., Acme Marketing" style="width:100%; padding:8px; border-radius:6px; border:1px solid #ddd;">
              </div>
              <div>
                <label style="font-size:12px; opacity:.7; display:block; margin-bottom:4px;">Primary Color</label>
                <input type="color" id="customColor" value="#00DFFF" style="width:100%; height:38px; border:none; background:transparent; cursor:pointer;">
              </div>
            </div>

            <div style="margin-bottom:15px;">
              <label style="font-size:12px; opacity:.7; display:block; margin-bottom:4px;">Logo Upload (PNG/JPG)</label>
              <input type="file" id="logoInput" accept="image/png,image/jpeg" style="display:none;" onchange="handleLogoUpload(event)">
              <button type="button" onclick="document.getElementById('logoInput').click()" style="padding:8px 12px; border:1px dashed #ccc; border-radius:6px; background:rgba(0,0,0,.02); cursor:pointer; width:100%; text-align:left;">
                📁 Choose Image File
              </button>
              
              <!-- Preview Area -->
              <div id="logoPreviewContainer" style="display:none; margin-top:10px; position:relative;">
                <img id="logoPreview" src="" alt="Logo Preview" style="max-height:60px; max-width:150px; object-fit:contain; border:1px solid #eee; border-radius:4px; padding:4px;">
                <button id="removeLogoBtn" type="button" onclick="removeLogo()" style="position:absolute; top:-8px; right:-8px; background:#e74c3c; color:white; border:none; border-radius:50%; width:20px; height:20px; font-size:12px; cursor:pointer;">×</button>
              </div>
            </div>
            
            <p style="font-size:11px; opacity:.6; margin:0;">Note: These settings apply only to this generated PDF. Your account defaults remain unchanged.</p>
          </div>

          ${!canAffordWhiteLabel ? `
            <div style="text-align:center; margin-bottom:15px;">
              <a href="/Plan.html" class="empty-cta" style="font-size:13px;">+ Buy More Credits</a>
            </div>
          ` : ''}

          <button id="confirmReportBtn" class="cta-btn primary" style="width:100%;">Download PDF</button>
          <div id="reportStatus" style="margin-top:10px; text-align:center; font-size:13px; color:#666;"></div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);
    const overlay = document.getElementById('reportModalOverlay');
    
    // Expose helpers to global scope for inline handlers
    window.handleLogoUpload = handleLogoUpload;
    window.removeLogo = removeLogo;
    window.currentLogoBase64 = null;

    overlay.querySelector('.company-modal-close').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });

    // Radio selection logic & Show/Hide Branding Section
    const optStd = document.getElementById('optStandard');
    const optWl = document.getElementById('optWhiteLabel');
    const radioStd = optStd.querySelector('input');
    const radioWl = optWl.querySelector('input');
    const brandingSection = document.getElementById('brandingSection');

    function updateSelection() {
      if (radioStd.checked) {
        optStd.classList.add('selected');
        optWl.classList.remove('selected');
        brandingSection.style.display = 'none';
      } else {
        optWl.classList.add('selected');
        optStd.classList.remove('selected');
        brandingSection.style.display = 'block';
      }
    }

    radioStd.addEventListener('change', updateSelection);
    radioWl.addEventListener('change', updateSelection);

    const confirmBtn = document.getElementById('confirmReportBtn');
    const statusEl = document.getElementById('reportStatus');

    confirmBtn.addEventListener('click', async () => {
      const type = overlay.querySelector('input[name="reportType"]:checked').value;
      const isWhiteLabel = type === 'white_label';

      let brandingOverride = null;

      if (isWhiteLabel) {
        // Gather custom branding data
        const nameVal = document.getElementById('customAgencyName').value.trim();
        const colorVal = document.getElementById('customColor').value;
        const logoVal = window.currentLogoBase64;

        // Validation: Require at least Name OR Logo for White Label
        if (!nameVal && !logoVal) {
           showToast('Please provide an Agency Name or Logo for White Label reports.', 'error');
           return;
        }

        brandingOverride = {
          companyName: nameVal || 'Your Agency',
          primaryColor: colorVal,
          logoUrl: logoVal // This is the Base64 string
        };
      }

      confirmBtn.disabled = true;
      confirmBtn.innerHTML = `<span class="spinner"></span> Generating...`;
      statusEl.textContent = 'Rendering PDF...';

      try {
        const res = await fetch(`${API_BASE}/api/reports/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ 
            companyIds: idsToExport, 
            whiteLabel: isWhiteLabel,
            brandingOverride: brandingOverride // Send custom data
          })
        });

        if (res.status === 402) {
          const data = await res.json();
          statusEl.innerHTML = `<span style="color:red">${data.message}</span>`;
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Retry';
          return;
        }

        if (!res.ok) throw new Error('Generation failed');

        // Trigger Download
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Skyline_Report_${Date.now()}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);

        statusEl.innerHTML = '<span style="color:green">✅ Report downloaded!</span>';
        
        // Update local credit cache optimistically
        if (isWhiteLabel) {
          currentCredits -= 5;
        }
        
        setTimeout(() => overlay.remove(), 2000);

      } catch (err) {
        console.error(err);
        statusEl.innerHTML = `<span style="color:red">Error: ${err.message}</span>`;
        confirmBtn.disabled = false;
        confirmBtn.textContent = 'Try Again';
      }
    });
  }

  /* ---------- boot ---------- */
  async function loadSavedCompanies() {
    const res = await fetch(`${API_BASE}/api/leads/saved-companies`, { credentials: 'include' });

    if (res.status === 401 || res.status === 403) {
      const next = encodeURIComponent(location.pathname + location.search);
      window.location.href = `Login.html?next=${next}`;
      throw new Error('auth');
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    return Array.isArray(data?.companies) ? data.companies : [];
  }

  async function boot() {
    if (booted) return;
    booted = true;

    injectContractStyles();
    renderSkeleton();
    showLoadingDots(true);

    if (el.searchInput) {
      el.searchInput.addEventListener('input', e => handleSearchInput(e.target.value));
    }

    try {
      allSavedCompanies = await loadSavedCompanies();
      // ✅ Fetch user info for report gating
      await fetchUserInfo(); 
    } catch (err) {
      if (err && err.message === 'auth') return;
      console.error('[Saved] load failed:', err);
      showLoadingDots(false);
      if (el.savedList) {
        el.savedList.innerHTML = `
          <div class="saved-empty">
            ${searchIcon()}
            <h3>Could not load saved companies</h3>
            <p>Please check your connection and try again.</p>
            <button class="empty-cta" type="button" id="savedRetryBtn">Retry</button>
          </div>`;
        const retry = document.getElementById('savedRetryBtn');
        if (retry) retry.addEventListener('click', () => { booted = false; boot(); });
      }
      if (el.savedCount) el.savedCount.textContent = '0';
      if (el.savedCountLabel) el.savedCountLabel.textContent = 'saved companies';
      return;
    }

    showLoadingDots(false);
    initFilterModal();
    refresh();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
