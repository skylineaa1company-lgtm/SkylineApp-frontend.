/* ResultsV2.js — Skyline AI Results page */
/* v5.3: Credit-based usage display (1 Credit = 1 Company) */

(() => {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const PAGE_SIZE = 10;

  const REPORT_FIELDS = [
    { value: 'companyName',            label: 'Company name' },
    { value: 'industry',               label: 'Industry' },
    { value: 'location',               label: 'Location' },
    { value: 'officialWebsite',        label: 'Official website' },
    { value: 'email',                  label: 'Email' },
    { value: 'phoneNumber',            label: 'Phone number' },
    { value: 'companyInformation',     label: 'Description' },
    { value: 'city',                   label: 'City' },
    { value: 'country',                label: 'Country' },
    { value: 'serviceLines',           label: 'Service lines' },
    { value: 'keyClients',             label: 'Key clients' },
    { value: 'growthSignal',           label: 'Growth signal' },
    { value: 'decisionMakerName',      label: 'Decision-maker name' },
    { value: 'decisionMakerTitle',     label: 'Decision-maker title' },
    { value: 'decisionMakerSeniority', label: 'Decision-maker seniority' },
    { value: 'decisionMakerProfileUrl',label: 'Decision-maker profile URL' },
    { value: 'outreachAngle',          label: 'Outreach angle' },
    { value: 'employeeCountRange',     label: 'Team size (metadata)' },
    { value: 'metaDescription',        label: 'Meta description' },
    { value: 'twitterHandle',          label: 'Twitter handle' },
    { value: 'language',               label: 'Language' },
    { value: 'other',                  label: 'Other' }
  ];

  const el = {
    thinkingCard:     document.getElementById('thinkingCard'),
    thinkingStages:   document.getElementById('thinkingStages'),
    thinkingStill:    document.getElementById('thinkingStill'),
    recentList:       document.getElementById('recentList'),
    loadMoreContainer:document.getElementById('loadMoreContainer'),
    loadMoreBtn:      document.getElementById('loadMoreBtn'),
    paginationCounter:document.getElementById('paginationCounter'),
    failureBanner:    document.getElementById('failureBanner'),
    failureBannerMessage: document.getElementById('failureBannerMessage'),
    failureCloseBtn:  document.getElementById('failureCloseBtn'),
    usagePill:        document.getElementById('usagePill'),
    usageCount:       document.getElementById('usageCount'),
    limitBanner:      document.getElementById('limitBanner'),
    limitBannerMessage: document.getElementById('limitBannerMessage'),
    limitUpgradeBtn:  document.getElementById('limitUpgradeBtn'),
    limitCloseBtn:    document.getElementById('limitCloseBtn'),
  };

  let query = null;
  let currentPageB = 0;
  let totalB = 0;
  let hasMoreB = false;
  let loadingB = false;

  const cache = {};
  const freshCompanyIds = new Set();
  const freshCompaniesData = [];
  let renderedIds = [];
  const savedIds = new Set();
  let currentJobId = null;

  const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const initials = n => String(n || '?').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';
  const gradClass = (name) => {
    const s = String(name || '?').trim() || '?';
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return `avatar-g${(h % 41) + 1}`;
  };

  /* ═══════════ v5.2 CONTRACT RENDERER ═══════════ */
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
      title: 'Offering & Clients',
      fields: [
        ['service_lines', 'Service lines'],
        ['key_clients', 'Key clients'],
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
        ['decision_maker_profile_url', 'Profile'],
        ['decision_maker_proof_tier', 'Proof tier']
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
    verified: 'Verified', named_verified: 'Named', role_based: 'Role-based',
    range_only: 'Range', derived: 'Derived', not_found: 'Not found',
    not_available_in_market: 'N/A (market)', not_publicly_available: 'Not public',
    estimated: 'Estimated', generic: 'Generic'
  };

  const GROWTH_SIGNAL_ICONS = { hiring: '👥', funding: '💰', expansion: '🏢', launch: '🚀', client_win: '🤝' };
  const GROWTH_SIGNAL_LABELS = { hiring: 'Hiring', funding: 'Funded', expansion: 'Expanding', launch: 'Launched', client_win: 'New Client' };
  const PROOF_TIER_LABELS = { linkedin: 'LinkedIn profile', company_team_page: 'Company team page', third_party: 'Press / speaker / byline' };
  const CLIENT_KIND_LABELS = { client: 'Client', stockist: 'Stockist', retail_partner: 'Retail partner', press_mention: 'Press' };
  const FIELD_FRIENDLY = {
    service_lines: 'service lines', key_clients: 'key clients', growth_signal: 'growth signal',
    decision_maker_name: 'DM name', decision_maker_title: 'DM title',
    decision_maker_profile_url: 'DM profile', employee_count_range: 'team size',
    decision_maker_linkedin: 'DM LinkedIn'
  };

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
      .card-density-badge { font-size: 9px; font-weight: 700; padding: 1px 6px; border-radius: 999px; text-transform: uppercase; letter-spacing: .03em; white-space: nowrap; margin-left: 6px; vertical-align: middle; }
      .card-growth-pill { display: inline-flex; align-items: center; gap: 3px; font-size: 11px; padding: 2px 7px; border-radius: 999px; background: rgba(0,223,255,.08); border: 1px solid rgba(0,223,255,.12); margin-top: 4px; }
      .card-service-line { font-size: 11px; opacity: .7; margin-top: 3px; display: block; }
      .card-angle-hint { display: inline-flex; align-items: center; gap: 3px; font-size: 10px; padding: 2px 7px; border-radius: 999px; background: rgba(46,204,113,.1); color: #2ecc71; margin-top: 4px; margin-left: 5px; }
      .card-quality-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-left: 6px; vertical-align: middle; }
      .card-quality-high { background: #2ecc71; }
      .card-quality-mid { background: #f39c12; }
      .card-quality-low { background: #e74c3c; }
      .email-type-badge { font-size: 9px; font-weight: 600; padding: 1px 5px; border-radius: 999px; text-transform: uppercase; letter-spacing: .03em; margin-left: 4px; vertical-align: middle; }
      .email-type-named { background: rgba(46,204,113,.15); color: #2ecc71; }
      .email-type-role { background: rgba(230,126,34,.15); color: #e67e22; }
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
      .twitter-link { display: inline-flex; align-items: center; gap: 3px; font-size: 11px; opacity: .8; margin-left: 6px; }
      .twitter-link:hover { opacity: 1; }
      
      /* Partial Delivery Diagnostics Styles */
      .partial-delivery-diag { margin: 16px 0; padding: 16px 18px; border-radius: 12px; background: rgba(0,223,255,.04); border: 1px solid rgba(0,223,255,.12); }
      .diag-header { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 12px; }
      .diag-icon { font-size: 24px; flex-shrink: 0; line-height: 1; }
      .diag-headline strong { display: block; font-size: 15px; margin-bottom: 4px; }
      .diag-sub { font-size: 13px; opacity: .75; line-height: 1.4; }
      .diag-blocking, .diag-suggestions { margin-top: 12px; padding-top: 10px; border-top: 1px solid rgba(128,128,128,.12); }
      .diag-blocking-title, .diag-suggestions-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; opacity: .5; margin-bottom: 6px; }
      .diag-blocking-list, .diag-suggestions-list { padding-left: 18px; margin: 0; font-size: 13px; line-height: 1.6; }
      .diag-blocking-list li, .diag-suggestions-list li { margin-bottom: 2px; }
      .diag-blocking-list strong { color: #e67e22; }
      .diag-footer { margin-top: 12px; font-size: 11px; opacity: .45; }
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
    const typeClass = `growth-signal-type-${value.signal_type || 'unknown'}`;
    let html = `<div class="growth-signal-card"><div class="growth-signal-type ${typeClass}">${icon} ${esc(label)}</div>`;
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
      const name = typeof c === 'object' ? c.name : c;
      const kind = typeof c === 'object' ? (c.kind || 'client') : 'client';
      return `<div class="client-item"><span>${esc(name)}</span><span class="client-kind">${esc(CLIENT_KIND_LABELS[kind] || kind)}</span></div>`;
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
      const safe = url.startsWith('http') ? url : `https://${url}`;
      return `<a href="${esc(safe)}" target="_blank" rel="noopener">${esc(url)}</a>`;
    }

    if (key === 'company_domain') {
      return `<a href="https://${esc(String(value))}" target="_blank" rel="noopener">${esc(String(value))}</a>`;
    }

    if (key === 'source_urls' && Array.isArray(value)) {
      return `<ul class="modal-source-list">${value.map(u => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a></li>`).join('')}</ul>`;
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
    const rows = [];
    const gv = k => meta?.[k]?.value ?? null;

    const range = company.employeeCountRange || gv('employee_count_range');
    const founded = company.foundedYear || gv('founded_year');
    const linkedin = company.decisionMakerLinkedin || gv('decision_maker_linkedin');

    if (range) rows.push(['Team size', esc(String(range))]);
    if (founded) rows.push(['Founded', esc(String(founded))]);
    if (linkedin) rows.push(['LinkedIn', `<a href="${esc(linkedin)}" target="_blank" rel="noopener">${esc(linkedin)}</a>`]);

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

    // Head-tag enrichment
    const metaDesc = company.metaDescription || gv('meta_description');
    const ogTitle = company.ogTitle || gv('og_title');
    const ogDesc = company.ogDescription || gv('og_description');
    const twitter = company.twitterHandle || gv('twitter_handle');
    const favicon = company.faviconUrl || gv('favicon_url');
    const canonical = company.canonicalUrl || gv('canonical_url');
    const lang = company.language || gv('language');
    const themeColor = company.themeColor || gv('theme_color');

    // Findings-based enrichment
    const desc = company.companyDescription || gv('company_description');
    const bizType = company.businessType || gv('business_type');
    const evidence = company.icpMatchEvidence || gv('icp_match_evidence');
    const suppSources = company.supportingSources || gv('supporting_sources');
    const resStatus = company.researchStatus || gv('research_status');
    const matchedQuery = company.searchQueryMatched || gv('search_query_matched');

    // Derived enrichment
    const emailDomType = company.emailDomainType || gv('email_domain_type');
    const hasPhone = company.hasPhone ?? gv('has_phone');
    const hasDm = company.hasDecisionMaker ?? gv('has_decision_maker');
    const slCount = company.serviceLineCount ?? gv('service_line_count');
    const kcCount = company.keyClientCount ?? gv('key_client_count');
    const completeness = company.dataCompletenessPct ?? gv('data_completeness_pct');

    // Check if any enrichment data exists
    const hasAny = metaDesc || ogTitle || ogDesc || twitter || favicon || canonical || lang || themeColor
      || desc || bizType || (Array.isArray(evidence) && evidence.length) || matchedQuery
      || emailDomType || completeness > 0;

    if (!hasAny) return '';

    // Stats row
    const stats = [];
    if (typeof completeness === 'number' && completeness > 0) {
      stats.push(`<span class="enrichment-stat"><strong>${completeness}%</strong> complete</span>`);
    }
    if (typeof slCount === 'number' && slCount > 0) {
      stats.push(`<span class="enrichment-stat"><strong>${slCount}</strong> services</span>`);
    }
    if (typeof kcCount === 'number' && kcCount > 0) {
      stats.push(`<span class="enrichment-stat"><strong>${kcCount}</strong> clients</span>`);
    }
    if (emailDomType) {
      stats.push(`<span class="enrichment-stat">Email: <strong>${esc(emailDomType.replace(/_/g, ' '))}</strong></span>`);
    }
    if (hasPhone === true) stats.push(`<span class="enrichment-stat">✓ Phone</span>`);
    if (hasDm === true) stats.push(`<span class="enrichment-stat">✓ DM</span>`);
    if (lang) stats.push(`<span class="enrichment-stat">Lang: <strong>${esc(lang)}</strong></span>`);
    if (bizType) stats.push(`<span class="enrichment-stat">Type: <strong>${esc(bizType.replace(/_/g, ' '))}</strong></span>`);
    if (resStatus) stats.push(`<span class="enrichment-stat">Status: <strong>${esc(resStatus)}</strong></span>`);

    const statsRow = stats.length ? `<div class="enrichment-stat-row">${stats.join('')}</div>` : '';

    // Grid items
    const items = [];
    if (metaDesc) items.push(['Meta description', esc(metaDesc)]);
    if (ogTitle && ogTitle !== metaDesc) items.push(['OG title', esc(ogTitle)]);
    if (ogDesc && ogDesc !== metaDesc) items.push(['OG description', esc(ogDesc)]);
    if (twitter) items.push(['Twitter', `<a href="https://twitter.com/${esc(twitter.replace(/^@/, ''))}" target="_blank" rel="noopener">@${esc(twitter.replace(/^@/, ''))}</a>`]);
    if (canonical) items.push(['Canonical URL', `<a href="${esc(canonical)}" target="_blank" rel="noopener">${esc(canonical)}</a>`]);
    if (favicon) items.push(['Favicon', `<img src="${esc(favicon)}" width="16" height="16" style="vertical-align:middle;border-radius:2px;" onerror="this.style.display='none'"> <span style="font-size:11px;opacity:.6;">${esc(favicon)}</span>`]);
    if (themeColor) items.push(['Theme color', `<span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${esc(themeColor)};vertical-align:middle;margin-right:4px;border:1px solid rgba(128,128,128,.2);"></span>${esc(themeColor)}`]);
    if (matchedQuery) items.push(['Found via query', `<span style="font-size:11px;font-family:monospace;opacity:.8;">${esc(matchedQuery)}</span>`]);

    // Evidence list
    let evidenceHtml = '';
    if (Array.isArray(evidence) && evidence.length) {
      evidenceHtml = `<div class="enrichment-item" style="grid-column:1/-1;">
        <div class="enrichment-item-label">ICP match evidence</div>
        <ul class="enrichment-evidence-list">${evidence.slice(0, 5).map(e => `<li>${esc(e)}</li>`).join('')}</ul>
      </div>`;
    }

    // Supporting sources count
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

    return `<div class="enrichment-section">
      <div class="enrichment-toggle" data-enrichment-toggle>
        ${chevronSvg}
        <span>Enrichment data (${items.length + (evidence ? 1 : 0) + (suppHtml ? 1 : 0)} fields)</span>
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

  /* ═══════════ PARTIAL DELIVERY DIAGNOSTICS ═══════════ */
  function partialDeliveryHTML(meta) {
    if (!meta) return '';

    const delivered = meta.companiesDelivered ?? meta.companies_delivered ?? 0;
    const requested = meta.companiesRequested ?? meta.companies_requested ?? 10;
    const status = meta.deliveryStatus || meta.delivery_status || '';
    const tier = meta.densityTier || meta.density_tier || '';
    const ledger = meta.rejectionLedger || meta.rejection_ledger || [];
    const credits = meta.creditsUsed || meta.credits_used || 0;

    // Only show for partial or low-count deliveries
    if (status === 'completed' && delivered >= requested) return '';
    if (delivered >= requested) return '';

    // Tally blocking fields across all rejections
    const fieldCounts = {};
    ledger.forEach(r => {
      const fields = r.blocking_fields || [];
      fields.forEach(f => { fieldCounts[f] = (fieldCounts[f] || 0) + 1; });
    });
    const topBlocking = Object.entries(fieldCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    const FIELD_LABELS = {
      service_lines: 'service lines',
      key_clients: 'key clients / client evidence',
      growth_signal: 'growth signals (hiring, funding, expansion)',
      decision_maker_name: 'decision-maker names',
      decision_maker_title: 'decision-maker titles',
      decision_maker_profile_url: 'decision-maker profile URLs',
      business_email: 'verified email addresses',
      phone_number: 'phone numbers',
      industry: 'industry classification',
      city: 'city / location data',
      country: 'country data',
      company_name: 'company name verification'
    };

    const tierLabel = typeof tier === 'object' ? (tier.label || tier.tier || '') : String(tier || '');
    const tierNote = tierLabel ? `This is classified as a <strong>${esc(tierLabel)} market</strong>. ` : '';

    // Build blocking fields section
    let blockingHtml = '';
    if (topBlocking.length > 0) {
      blockingHtml = `<div class="diag-blocking">
        <div class="diag-blocking-title">Why some companies didn't qualify</div>
        <ul class="diag-blocking-list">
          ${topBlocking.map(([field, count]) => {
            const label = FIELD_LABELS[field] || field.replace(/_/g, ' ');
            return `<li><strong>${count}</strong> missing ${esc(label)}</li>`;
          }).join('')}
        </ul>
      </div>`;
    }

    // Build suggestions based on what's missing
    const suggestions = [];
    if (fieldCounts.decision_maker_profile_url || fieldCounts.decision_maker_name) {
      suggestions.push('Many companies in this market don\'t publish team pages or leadership info publicly.');
    }
    if (fieldCounts.key_clients) {
      suggestions.push('Few companies have published case studies or client lists on their websites.');
    }
    if (fieldCounts.growth_signal) {
      suggestions.push('Limited recent hiring, funding, or expansion activity detected in this market.');
    }
    if (fieldCounts.service_lines) {
      suggestions.push('Some company websites don\'t clearly list their services in a machine-readable format.');
    }
    if (delivered <= 3) {
      suggestions.push('Try broadening your search to include nearby regions or adjacent industries.');
    }

    let suggestHtml = '';
    if (suggestions.length > 0) {
      suggestHtml = `<div class="diag-suggestions">
        <div class="diag-suggestions-title">What this means</div>
        <ul class="diag-suggestions-list">
          ${suggestions.map(s => `<li>${esc(s)}</li>`).join('')}
        </ul>
      </div>`;
    }

    return `<div class="partial-delivery-diag">
      <div class="diag-header">
        <div class="diag-icon">📊</div>
        <div class="diag-headline">
          <strong>${delivered} of ${requested} companies delivered</strong>
          <span class="diag-sub">${tierNote}We searched the available candidates and delivered every company that met all quality standards.</span>
        </div>
      </div>
      ${blockingHtml}
      ${suggestHtml}
      <div class="diag-footer">${credits} credits used · ${ledger.length} candidates evaluated</div>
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

    const name = c.companyName || c.name || cv('company_name') || 'Unknown Company';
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
    const teamRange = c.employeeCountRange || mv('employee_count_range') || c.companySize || '';

    let serviceLines = c.serviceLines || cv('service_lines') || [];
    if (typeof serviceLines === 'string') serviceLines = serviceLines.split(/[,;|]/).map(s => s.trim()).filter(Boolean);
    if (!Array.isArray(serviceLines)) serviceLines = [];

    let keyClients = c.keyClients || cv('key_clients') || [];
    if (!Array.isArray(keyClients)) keyClients = [];

    let growthSignal = c.growthSignal || cv('growth_signal') || null;
    if (typeof growthSignal === 'string') { try { growthSignal = JSON.parse(growthSignal); } catch { growthSignal = null; } }

    const outreachAngle = c.outreachAngle || cv('outreach_angle') || '';
    const outreachCites = c.outreachCitedFields || contract?.outreach_angle?.derived_from?.cited_fields || [];

    // Enrichment values
    const twitterHandle = c.twitterHandle || ev('twitter_handle') || '';
    const dataCompletenessPct = c.dataCompletenessPct ?? ev('data_completeness_pct') ?? 0;

    let densityTier = c.densityTier || c.density_tier || null;
    if (typeof densityTier === 'string') {
      densityTier = { tier: densityTier, label: densityTier.charAt(0).toUpperCase() + densityTier.slice(1) };
    }

    return {
      name, industry, location, city, country, website, email, phone, emailStatus,
      teamRange, dmName, dmTitle, dmProfileUrl, proofTier,
      serviceLines, keyClients, growthSignal, outreachAngle, outreachCites,
      densityTier, twitterHandle, dataCompletenessPct
    };
  }

  function companyId(c) {
    if (c && c.companyId != null && String(c.companyId).length) return String(c.companyId);
    const d = getDisplayValues(c);
    const namePart = (d.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const domainPart = (d.website || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${namePart}-${domainPart}`;
  }

  function getInfo(c) {
    return c.companyDescription || c.companyInformation || c.description || 'No description.';
  }
  function getSummary(c) { return c.companySummary || 'No summary.'; }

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
      host.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:99999;display:flex;flex-direction:column;gap:8px;pointer-events:none;';
      document.body.appendChild(host);
    }
    const t = document.createElement('div');
    t.textContent = message;
    t.style.cssText = 'pointer-events:auto;padding:10px 16px;border-radius:8px;font-size:14px;color:#fff;box-shadow:0 6px 24px rgba(0,0,0,.25);opacity:0;transition:opacity .2s;' + (type === 'error' ? 'background:#c0392b;' : 'background:#2ecc71;');
    host.appendChild(t);
    requestAnimationFrame(() => { t.style.opacity = '1'; });
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 250); }, 3200);
  }

  /* ═══════════ CREDIT-BASED USAGE DISPLAY ═══════════ */
  function renderUsage(usage) {
    if (!el.usagePill || !el.usageCount || !usage) return;
    
    // New Backend Shape: creditLimit, creditsUsed, bonusCredits
    const limit = Number(usage.creditLimit || 0);
    const used = Number(usage.creditsUsed || 0);
    const bonus = Number(usage.bonusCredits || 0);
    
    const monthlyLeft = Math.max(0, limit - used);
    const totalLeft = monthlyLeft + bonus;
    
    // Display: "X/Y credits +Z bonus"
    el.usageCount.textContent = bonus > 0 
      ? `${monthlyLeft}/${limit} credits +${bonus} bonus` 
      : `${monthlyLeft}/${limit} credits`;
      
    el.usagePill.classList.remove('is-low', 'is-empty');
    if (totalLeft === 0) el.usagePill.classList.add('is-empty');
    else if (totalLeft <= Math.max(1, Math.ceil(limit * 0.2))) el.usagePill.classList.add('is-low');
    
    el.usagePill.hidden = false;
  }

  async function loadUsage() {
    try {
      const res = await fetch(`${API_BASE}/api/subscription/me`, { credentials: 'include' });
      if (handleAuthFailure(res)) return;
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok && data.usage) renderUsage(data.usage);
    } catch (err) { console.warn('[loadUsage]', err); }
  }

  function showLimitBanner(payload) {
    if (!el.limitBanner) return;
    // Payload from backend now contains credit-specific messages
    if (el.limitBannerMessage) el.limitBannerMessage.textContent = payload?.message || 'You have reached your credit limit.';
    if (el.limitUpgradeBtn) el.limitUpgradeBtn.href = payload?.upgradeUrl || 'Plan.html';
    hideFailureBanner();
    el.limitBanner.hidden = false;
  }
  function hideLimitBanner() { if (el.limitBanner) el.limitBanner.hidden = true; }
  if (el.limitCloseBtn) el.limitCloseBtn.addEventListener('click', hideLimitBanner);

  function showFailureBanner(message) {
    if (!el.failureBanner) return;
    if (el.failureBannerMessage) el.failureBannerMessage.textContent = message || 'Something went wrong. To start a new research, please return to the Home page.';
    el.failureBanner.hidden = false;
  }
  function hideFailureBanner() { if (el.failureBanner) el.failureBanner.hidden = true; }
  if (el.failureCloseBtn) el.failureCloseBtn.addEventListener('click', hideFailureBanner);

  const THINKING_STAGES = [{ duration: 10000 }, { duration: 12000 }, { duration: 20000 }, { duration: 10000 }, { duration: Infinity }];
  let stageTimers = [];

  function setStageState(idx, state) {
    const node = el.thinkingStages?.querySelector(`[data-stage="${idx + 1}"]`);
    if (!node) return;
    node.classList.remove('is-pending', 'is-active', 'is-complete');
    node.classList.add(`is-${state}`);
  }
  function resetStages() {
    stageTimers.forEach(t => clearTimeout(t)); stageTimers = [];
    if (el.thinkingStill) el.thinkingStill.hidden = true;
    for (let i = 0; i < THINKING_STAGES.length; i++) setStageState(i, 'pending');
  }
  function beginStages() {
    resetStages();
    let cumulative = 0;
    THINKING_STAGES.forEach((stage, index) => {
      const timer = setTimeout(() => {
        for (let p = 0; p < index; p++) setStageState(p, 'complete');
        setStageState(index, 'active');
        if (index === THINKING_STAGES.length - 1) {
          const still = setTimeout(() => { if (el.thinkingStill) el.thinkingStill.hidden = false; }, 12000);
          stageTimers.push(still);
        }
      }, cumulative);
      stageTimers.push(timer);
      if (stage.duration !== Infinity) cumulative += stage.duration;
    });
  }
  function endStages() {
    stageTimers.forEach(t => clearTimeout(t)); stageTimers = [];
    for (let i = 0; i < THINKING_STAGES.length; i++) setStageState(i, 'complete');
    setTimeout(() => {
      if (el.thinkingCard) el.thinkingCard.hidden = true;
      if (el.thinkingStill) el.thinkingStill.hidden = true;
    }, 400);
  }
  function stopThinkingImmediately() {
    stageTimers.forEach(t => clearTimeout(t)); stageTimers = [];
    if (el.thinkingCard) el.thinkingCard.hidden = true;
    if (el.thinkingStill) el.thinkingStill.hidden = true;
  }

  function cardHTML(company, isNew) {
    injectContractStyles();
    const d = getDisplayValues(company);
    const cid = companyId(company);
    const isSaved = savedIds.has(cid);

    let emailBadge = '';
    if (d.email) {
      if (d.emailStatus === 'named_verified') emailBadge = '<span class="email-type-badge email-type-named">Named</span>';
      else if (d.emailStatus === 'role_based') emailBadge = '<span class="email-type-badge email-type-role">Role</span>';
    }

    let densityBadge = '';
    if (d.densityTier?.tier) {
      densityBadge = `<span class="card-density-badge density-badge-${esc(d.densityTier.tier)}">${esc(d.densityTier.label || d.densityTier.tier)}</span>`;
    }

    let growthPill = '';
    if (d.growthSignal?.signal_type) {
      const icon = GROWTH_SIGNAL_ICONS[d.growthSignal.signal_type] || '📈';
      const label = GROWTH_SIGNAL_LABELS[d.growthSignal.signal_type] || d.growthSignal.signal_type;
      growthPill = `<span class="card-growth-pill">${icon} ${esc(label)}</span>`;
    }

    const angleHint = d.outreachAngle ? `<span class="card-angle-hint">✦ Angle ready</span>` : '';

    const serviceLine = d.serviceLines.length
      ? `<span class="card-service-line">${esc(d.serviceLines.slice(0, 4).join(' · '))}${d.serviceLines.length > 4 ? ' +' + (d.serviceLines.length - 4) : ''}</span>`
      : '';

    const dmLine = d.dmName ? `<span class="meta">${esc(d.dmName)}${d.dmTitle ? ' · ' + esc(d.dmTitle) : ''}</span>` : '';

    // Quality dot based on data completeness
    let qualityDot = '';
    if (d.dataCompletenessPct > 0) {
      const qClass = d.dataCompletenessPct >= 80 ? 'card-quality-high' : d.dataCompletenessPct >= 50 ? 'card-quality-mid' : 'card-quality-low';
      qualityDot = `<span class="card-quality-dot ${qClass}" title="${d.dataCompletenessPct}% data completeness"></span>`;
    }

    // Twitter handle on card
    const twitterLine = d.twitterHandle
      ? `<a class="twitter-link" href="https://twitter.com/${esc(d.twitterHandle.replace(/^@/, ''))}" target="_blank" rel="noopener">@${esc(d.twitterHandle.replace(/^@/, ''))}</a>`
      : '';

    return `<article class="company" data-cid="${esc(cid)}">
      <div class="company-main">
        <div class="company-logo ${gradClass(d.name)}">${esc(initials(d.name))}</div>
        <div class="company-body">
          <div class="company-head">
            <h3 class="company-name">${esc(d.name)}${isNew ? '<span class="new-badge">NEW</span>' : ''}${densityBadge}${qualityDot}</h3>
            <button class="save-btn${isSaved ? ' is-saved' : ''}" type="button" data-save-btn data-cid="${esc(cid)}">
              <svg viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
              <span>${isSaved ? 'Saved' : 'Save'}</span>
            </button>
          </div>
          <div class="company-meta">
            ${d.industry ? `<span class="meta">${esc(d.industry)}</span>` : ''}
            ${d.location ? `<span class="meta">${esc(d.location)}</span>` : ''}
            ${d.teamRange ? `<span class="meta">${esc(d.teamRange)}</span>` : ''}
            ${dmLine}
          </div>
          ${serviceLine}
          ${d.email ? `<span class="company-size">${esc(d.email)}${emailBadge}${twitterLine}</span>` : ''}
          ${growthPill}${angleHint}
        </div>
      </div>
      <div class="company-action-bar">
        <button class="action-btn view-details-btn" type="button">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/></svg>
          View details
        </button>
        <span class="action-divider" aria-hidden="true"></span>
        <button class="action-btn open-result-btn" type="button">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          Open results
        </button>
      </div>
    </article>`;
  }

  function skeletonHTML() {
    const row = `<div class="skeleton-row"><div class="sk-icon"></div><div class="sk-body"><div class="sk-line sk-line-lg"></div><div class="sk-line sk-line-sm"></div></div><div class="sk-button"></div></div>`;
    return `<div class="recent-skeleton">${row}${row}${row}</div>`;
  }

  function recomputeRenderedIds() {
    const out = []; const seen = new Set();
    freshCompaniesData.forEach(c => { const id = companyId(c); if (!seen.has(id) && cache[id]) { seen.add(id); out.push(id); } });
    for (const id in cache) { if (!seen.has(id)) { seen.add(id); out.push(id); } }
    renderedIds = out;
  }

  function renderAll() {
    if (!el.recentList) return;
    recomputeRenderedIds();
    if (renderedIds.length === 0) {
      el.recentList.innerHTML = `<div class="recent-empty"><span>No companies yet. Start a search to see results.</span></div>`;
      updatePagination(); return;
    }
    el.recentList.innerHTML = renderedIds.map(id => cardHTML(cache[id], freshCompanyIds.has(id))).join('');
    bindCardButtons(el.recentList);
    updatePagination();
  }

  function insertFreshCompanies(companies) {
    if (!Array.isArray(companies) || companies.length === 0) return;
    if (el.recentList) {
      const sk = el.recentList.querySelector('.recent-skeleton');
      if (sk) el.recentList.innerHTML = '';
      const em = el.recentList.querySelector('.recent-empty');
      if (em) em.remove();
    }
    let inserted = 0;
    companies.forEach(c => {
      const id = companyId(c);
      if (!id) return;
      if (!cache[id]) cache[id] = c;
      if (!freshCompanyIds.has(id)) { freshCompanyIds.add(id); freshCompaniesData.push(cache[id]); inserted++; }
    });
    if (inserted === 0) return;
    const newHtml = companies.filter(c => freshCompanyIds.has(companyId(c))).slice(-inserted).map(c => cardHTML(c, true)).join('');
    el.recentList.insertAdjacentHTML('afterbegin', newHtml);
    bindCardButtons(el.recentList);
    updatePagination();
  }

  async function fetchPageB(page) {
    const url = `${API_BASE}/api/leads/history-paginated?page=${page}&pageSize=${PAGE_SIZE}`;
    const response = await fetch(url, { credentials: 'include' });
    if (handleAuthFailure(response)) throw new Error('auth');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  function appendHistory(companies) {
    if (el.recentList) {
      const sk = el.recentList.querySelector('.recent-skeleton');
      if (sk) el.recentList.innerHTML = '';
      const em = el.recentList.querySelector('.recent-empty');
      if (em) em.remove();
    }
    if (!Array.isArray(companies) || companies.length === 0) {
      if (el.recentList && el.recentList.children.length === 0) {
        el.recentList.innerHTML = `<div class="recent-empty"><span>No companies yet. Start a search to see results.</span></div>`;
      }
      return;
    }
    const newOnes = [];
    companies.forEach(c => { const id = companyId(c); if (!id) return; if (!cache[id]) cache[id] = c; if (!renderedIds.includes(id)) newOnes.push(cache[id]); });
    if (newOnes.length === 0) return;
    el.recentList.insertAdjacentHTML('beforeend', newOnes.map(c => cardHTML(c, freshCompanyIds.has(companyId(c)))).join(''));
    newOnes.forEach(c => renderedIds.push(companyId(c)));
    bindCardButtons(el.recentList);
    updatePagination();
  }

  async function loadFirstPageB() {
    const data = await fetchPageB(1);
    currentPageB = 1; totalB = data.total || 0; hasMoreB = Boolean(data.hasMore);
    if (el.recentList) el.recentList.innerHTML = '';
    appendHistory(Array.isArray(data.companies) ? data.companies : []);
    updatePagination();
    return el.recentList.children.length > 0;
  }

  async function loadMoreB() {
    if (loadingB || !hasMoreB) return;
    loadingB = true;
    if (el.loadMoreBtn) el.loadMoreBtn.disabled = true;
    try {
      const next = currentPageB + 1;
      const data = await fetchPageB(next);
      currentPageB = next; totalB = data.total ?? totalB; hasMoreB = Boolean(data.hasMore);
      appendHistory(Array.isArray(data.companies) ? data.companies : []);
    } catch (error) {
      console.error('[loadMoreB]', error);
      if (!(error && error.message === 'auth')) showToast('Could not load more companies. Please try again.');
    } finally {
      loadingB = false;
      if (el.loadMoreBtn) el.loadMoreBtn.disabled = false;
    }
  }

  function updatePagination() {
    if (!el.loadMoreContainer || !el.paginationCounter) return;
    const shown = el.recentList ? el.recentList.querySelectorAll('.company').length : 0;
    if (!hasMoreB || shown === 0) { el.loadMoreContainer.hidden = true; return; }
    el.loadMoreContainer.hidden = false;
    el.paginationCounter.innerHTML = `Showing <strong>${shown}</strong> of <strong>${totalB}</strong>`;
  }

  async function toggleSave(company) {
    const cid = companyId(company);
    const currentlySaved = savedIds.has(cid);
    if (currentlySaved) savedIds.delete(cid); else savedIds.add(cid);
    updateAllSaveButtons(cid);
    try {
      let response;
      if (currentlySaved) {
        response = await fetch(`${API_BASE}/api/leads/save-company/${encodeURIComponent(cid)}`, { method: 'DELETE', credentials: 'include' });
      } else {
        response = await fetch(`${API_BASE}/api/leads/save-company`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ company }) });
      }
      if (handleAuthFailure(response)) return;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      showToast(currentlySaved ? 'Removed from saved.' : 'Company saved.', 'success');
    } catch (error) {
      console.error('[toggleSave]', error);
      if (currentlySaved) savedIds.add(cid); else savedIds.delete(cid);
      updateAllSaveButtons(cid);
      if (!(error && error.message === 'auth')) showToast(currentlySaved ? "Couldn't unsave company." : "Couldn't save company.");
    }
  }

  function updateAllSaveButtons(cid) {
    const isSaved = savedIds.has(cid);
    el.recentList.querySelectorAll('[data-save-btn]').forEach(button => {
      if (button.dataset.cid !== cid) return;
      button.classList.toggle('is-saved', isSaved);
      const icon = button.querySelector('svg');
      if (icon) icon.setAttribute('fill', isSaved ? 'currentColor' : 'none');
      const label = button.querySelector('span');
      if (label) label.textContent = isSaved ? 'Saved' : 'Save';
    });
  }

  function bindCardButtons(container) {
    if (!container || container.dataset.delegated === 'true') return;
    container.dataset.delegated = 'true';
    container.addEventListener('click', event => {
      const card = event.target.closest('.company');
      if (!card || !container.contains(card)) return;
      const company = cache[card.dataset.cid];
      if (event.target.closest('.view-details-btn')) { if (company) openModal(company); else showToast('Company details unavailable.'); return; }
      if (event.target.closest('.open-result-btn')) { window.location.href = 'Home.html'; return; }
      const saveBtn = event.target.closest('[data-save-btn]');
      if (saveBtn) { event.stopPropagation(); if (company) toggleSave(company); return; }
    });
  }

  function attachReportForm(overlay, company, currentValueMap) {
    const trigger = overlay.querySelector('[data-report-trigger]');
    const form = overlay.querySelector('[data-report-form]');
    const select = overlay.querySelector('[data-report-field]');
    const textarea = overlay.querySelector('[data-report-text]');
    const submitBtn = overlay.querySelector('[data-report-submit]');
    const cancelBtn = overlay.querySelector('[data-report-cancel]');
    const errorEl = overlay.querySelector('[data-report-error]');
    const doneEl = overlay.querySelector('[data-report-done]');
    if (!trigger || !form || !select || !textarea || !submitBtn) return;

    const cid = companyId(company);
    const name = company.companyName || company.name || 'Unknown Company';

    function sync() { submitBtn.disabled = !(select.value && textarea.value.trim().length > 0); }
    function open() {
      trigger.hidden = true; doneEl.hidden = true; errorEl.hidden = true; errorEl.textContent = '';
      form.hidden = false; select.value = ''; textarea.value = ''; sync();
      requestAnimationFrame(() => { form.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); textarea.focus(); });
    }
    function close() { form.hidden = true; errorEl.hidden = true; errorEl.textContent = ''; trigger.hidden = false; }
    function err(msg) { errorEl.textContent = msg; errorEl.hidden = false; }

    trigger.addEventListener('click', open);
    if (cancelBtn) cancelBtn.addEventListener('click', close);
    select.addEventListener('change', sync);
    textarea.addEventListener('input', sync);

    submitBtn.addEventListener('click', async () => {
      if (submitBtn.disabled) return;
      const field = select.value;
      const correction = textarea.value.trim();
      if (!field || !correction) return;
      submitBtn.disabled = true;
      const original = submitBtn.textContent;
      submitBtn.textContent = 'Submitting…';
      errorEl.hidden = true;
      try {
        const res = await fetch(`${API_BASE}/api/leads/report-correction`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
          body: JSON.stringify({ companyId: cid, companyName: name, field, currentValue: String(currentValueMap[field] ?? ''), correction })
        });
        if (handleAuthFailure(res)) return;
        let payload = {}; try { payload = await res.json(); } catch {}
        if (!res.ok) { err(payload?.error || 'Could not submit.'); submitBtn.textContent = original; sync(); return; }
        form.hidden = true; doneEl.hidden = false; submitBtn.textContent = original;
        setTimeout(() => { if (!document.body.contains(overlay)) return; doneEl.hidden = true; trigger.hidden = false; }, 4000);
      } catch (e) { console.error('[reportCorrection]', e); err('Could not submit.'); submitBtn.textContent = original; sync(); }
    });
  }

  function openModal(company) {
    injectContractStyles();
    const d = getDisplayValues(company);
    const information = getInfo(company);
    const summary = getSummary(company);
    const whyMatched = company.whyMatched || contractVal(company, 'why_it_matches') || '';
    const sourceReferences = Array.isArray(company.sourceReferences) ? company.sourceReferences.filter(r => r && r.url) : [];
    const cvSources = contractVal(company, 'source_urls');
    const sourceUrls = Array.isArray(company.sourceUrls) ? company.sourceUrls : (Array.isArray(cvSources) ? cvSources : []);

    const currentValueMap = {
      companyName: d.name, industry: d.industry, location: d.location, officialWebsite: d.website,
      email: d.email, phoneNumber: d.phone, companyInformation: information, other: '',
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

    const websiteHtml = d.website ? `<a href="${esc(d.website.startsWith('http') ? d.website : `https://${d.website}`)}" target="_blank" rel="noopener">${esc(d.website)}</a>` : `<span class="modal-muted">Not found</span>`;
    const emailHtml = d.email ? esc(d.email) : `<span class="modal-muted">Not found</span>`;
    const phoneHtml = d.phone ? esc(d.phone) : `<span class="modal-muted">Not found</span>`;
    const subLineHtml = d.website ? `<div class="company-modal-sub">${esc(d.website)}</div>` : '';

    let sourcesHtml;
    if (sourceReferences.length) {
      const initial = sourceReferences.slice(0, 3);
      const remaining = sourceReferences.length - 3;
      sourcesHtml = `<ul class="modal-source-refs">${initial.map(ref => `<li><div class="source-ref-label">${esc(ref.label || 'Source')}</div><a href="${esc(ref.url)}" target="_blank" rel="noopener">${esc(ref.url)}</a></li>`).join('')}</ul>`;
      if (remaining > 0) sourcesHtml += `<div class="source-toggle-wrapper"><button class="source-toggle-btn" type="button" data-urls="${esc(JSON.stringify(sourceReferences.slice(3)))}" data-count="${remaining}">+ Show ${remaining} more source${remaining !== 1 ? 's' : ''}</button></div><ul class="modal-source-refs hidden-sources" style="display:none;"></ul>`;
    } else if (sourceUrls.length) {
      const initial = sourceUrls.slice(0, 3);
      const remaining = sourceUrls.length - 3;
      sourcesHtml = `<ul class="modal-source-list">${initial.map(u => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a></li>`).join('')}</ul>`;
      if (remaining > 0) sourcesHtml += `<div class="source-toggle-wrapper"><button class="source-toggle-btn" type="button" data-urls="${esc(JSON.stringify(sourceUrls.slice(3)))}" data-count="${remaining}">+ Show ${remaining} more source${remaining !== 1 ? 's' : ''}</button></div><ul class="modal-source-list hidden-sources" style="display:none;"></ul>`;
    } else {
      sourcesHtml = `<span class="modal-muted">Not found</span>`;
    }

    let whyHtml;
    if (!whyMatched || !String(whyMatched).trim()) {
      whyHtml = `<span class="modal-muted">Not found</span>`;
    } else {
      const paragraphs = []; const bullets = [];
      String(whyMatched).split(/\r?\n/).forEach(raw => {
        const line = raw.trim();
        if (!line) return;
        if (line.startsWith('- ')) bullets.push(line.slice(2).trim());
        else paragraphs.push(line);
      });
      const parts = paragraphs.map(p => `<p class="modal-why-p">${esc(p)}</p>`);
      if (bullets.length) parts.push(`<ul class="modal-why-list">${bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>`);
      whyHtml = parts.join('');
    }

    let angleHtml = '';
    if (d.outreachAngle) {
      const cites = Array.isArray(d.outreachCites) && d.outreachCites.length
        ? `<div class="angle-cites">Based on: ${esc(d.outreachCites.map(f => FIELD_FRIENDLY[f] || f).join(', '))}</div>`
        : '';
      angleHtml = `<div class="angle-block">
        <div class="angle-head">
          <span class="angle-label">✦ Outreach angle</span>
          <button class="angle-copy-btn" type="button" data-angle-copy>Copy</button>
        </div>
        <div class="angle-text" data-angle-text>${esc(d.outreachAngle)}</div>
        ${cites}
      </div>`;
    }

    const dmRow = d.dmName
      ? `<div class="modal-row"><div class="modal-row-label">Decision-maker</div><div class="modal-row-value">${esc(d.dmName)}${d.dmTitle ? ' — ' + esc(d.dmTitle) : ''}${d.dmProfileUrl ? ` <a href="${esc(d.dmProfileUrl)}" target="_blank" rel="noopener">profile</a>` : ''}${d.proofTier ? `<span class="proof-tier-badge proof-tier-${esc(d.proofTier)}">${esc(PROOF_TIER_LABELS[d.proofTier] || d.proofTier)}</span>` : ''}</div></div>`
      : '';

    const fieldOptions = REPORT_FIELDS.map(f => `<option value="${esc(f.value)}">${esc(f.label)}</option>`).join('');
    const contractSection = contractHTML(company);

    const html = `
      <div class="company-modal-overlay" id="companyModalOverlay">
        <div class="company-modal-card" role="dialog" aria-modal="true">
          <button class="company-modal-close" type="button" aria-label="Close">&times;</button>
          <div class="company-modal-head">
            <div class="company-modal-avatar ${gradClass(d.name)}">${esc(initials(d.name))}</div>
            <div class="company-modal-headtext"><h2>${esc(d.name)}</h2>${subLineHtml}</div>
          </div>
          ${angleHtml}
          <div class="modal-row"><div class="modal-row-label">Industry</div><div class="modal-row-value">${d.industry ? esc(d.industry) : '<span class="modal-muted">Not found</span>'}</div></div>
          <div class="modal-row"><div class="modal-row-label">Location</div><div class="modal-row-value">${d.location ? esc(d.location) : '<span class="modal-muted">Not found</span>'}</div></div>
          <div class="modal-row"><div class="modal-row-label">Official website</div><div class="modal-row-value">${websiteHtml}</div></div>
          ${d.serviceLines.length ? `<div class="modal-row"><div class="modal-row-label">Services</div><div class="modal-row-value">${renderServiceLines(d.serviceLines)}</div></div>` : ''}
          ${d.keyClients.length ? `<div class="modal-row"><div class="modal-row-label">Key clients</div><div class="modal-row-value">${renderKeyClients(d.keyClients)}</div></div>` : ''}
          ${dmRow}
          <div class="modal-block" data-modal-block><div class="modal-block-label">Information</div><p class="modal-info" data-modal-info>${esc(information)}</p><button class="see-more-btn" type="button" data-modal-see-more hidden>See more</button></div>
          <div class="modal-block" data-modal-block-summary><div class="modal-block-label">Summary</div><p class="modal-summary" data-modal-summary>${esc(summary)}</p><button class="see-more-btn" type="button" data-modal-summary-see-more hidden>See more</button></div>
          <div class="modal-row"><div class="modal-row-label">Email</div><div class="modal-row-value">${emailHtml}</div></div>
          <div class="modal-row"><div class="modal-row-label">Phone number</div><div class="modal-row-value">${phoneHtml}</div></div>
          <div class="modal-row"><div class="modal-row-label">Source references</div><div class="modal-row-value">${sourcesHtml}</div></div>
          <div class="modal-block" data-modal-block-why><div class="modal-block-label">Why it matched</div><div class="modal-why" data-modal-why>${whyHtml}</div><button class="see-more-btn" type="button" data-modal-why-see-more hidden>See more</button></div>
          ${contractSection}
          <div class="modal-report">
            <button class="modal-report-trigger" type="button" data-report-trigger>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
              Report incorrect information
            </button>
            <div class="modal-report-form" data-report-form hidden>
              <div class="modal-report-title">Report incorrect information</div>
              <label class="modal-report-label">Which field is incorrect?</label>
              <select class="modal-report-select" data-report-field><option value="">Select a field</option>${fieldOptions}</select>
              <label class="modal-report-label">What should it be?</label>
              <textarea class="modal-report-textarea" data-report-text rows="3" maxlength="500" placeholder="What is the correct information?"></textarea>
              <div class="modal-report-error" data-report-error hidden></div>
              <div class="modal-report-actions"><button class="modal-report-cancel" type="button" data-report-cancel>Cancel</button><button class="modal-report-submit" type="button" data-report-submit disabled>Submit report</button></div>
            </div>
            <div class="modal-report-done" data-report-done hidden>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              Thank you. Your correction has been submitted and will be reviewed.
            </div>
          </div>
        </div>
      </div>`;

    document.body.insertAdjacentHTML('beforeend', html);
    const overlay = document.getElementById('companyModalOverlay');
    const closeModal = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });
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

    function attachSeeMore(blockSel, textSel, btnSel) {
      const block = overlay.querySelector(blockSel);
      const textEl = overlay.querySelector(textSel);
      const btn = overlay.querySelector(btnSel);
      if (!block || !textEl || !btn) return;
      requestAnimationFrame(() => { if (textEl.scrollHeight > textEl.clientHeight + 2) btn.hidden = false; });
      btn.addEventListener('click', () => {
        const expanded = block.classList.toggle('is-expanded');
        btn.textContent = expanded ? 'See less' : 'See more';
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
        let urls = []; try { urls = JSON.parse(toggleBtn.dataset.urls || '[]'); if (!Array.isArray(urls)) urls = []; } catch { urls = []; }
        const count = toggleBtn.dataset.count;
        if (isHidden) {
          const isRefs = hiddenList.classList.contains('modal-source-refs');
          hiddenList.innerHTML = urls.map(item => isRefs
            ? `<li><div class="source-ref-label">${esc(item.label || 'Source')}</div><a href="${esc(item.url)}" target="_blank" rel="noopener">${esc(item.url)}</a></li>`
            : `<li><a href="${esc(item)}" target="_blank" rel="noopener">${esc(item)}</a></li>`).join('');
          hiddenList.style.display = isRefs ? 'flex' : 'block';
          toggleBtn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="18 15 12 9 6 15"/></svg> Show fewer sources`;
        } else {
          hiddenList.style.display = 'none'; hiddenList.innerHTML = '';
          toggleBtn.innerHTML = `+ Show ${count} more source${count !== '1' ? 's' : ''}`;
        }
      });
    }

    attachReportForm(overlay, company, currentValueMap);
  }

  async function loadSavedIds() {
    try {
      const response = await fetch(`${API_BASE}/api/leads/saved-companies`, { credentials: 'include' });
      if (handleAuthFailure(response)) return;
      if (!response.ok) return;
      const data = await response.json();
      const companies = Array.isArray(data?.companies) ? data.companies : [];
      savedIds.clear();
      companies.forEach(c => { const id = c.companyId != null ? String(c.companyId) : companyId(c); if (id) savedIds.add(id); });
    } catch (error) { console.warn('[loadSavedIds]', error); }
  }

  async function runStream(searchQuery) {
    const response = await fetch(`${API_BASE}/api/search/stream`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' }, credentials: 'include',
      body: JSON.stringify({ q: searchQuery })
    });
    if (handleAuthFailure(response)) throw new Error('auth');
    if (response.status === 429) {
      let payload = {}; try { payload = await response.json(); } catch {}
      showLimitBanner(payload);
      if (payload?.usage) renderUsage(payload.usage); else loadUsage();
      throw new Error('limit');
    }
    if (!response.ok) throw new Error('stream failed');

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf('\n\n')) !== -1) {
        const frame = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        let eventName = 'message';
        const dataLines = [];
        frame.split('\n').forEach(line => {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
        });
        if (eventName === 'job_started' || eventName === 'started') {
          try { const p = JSON.parse(dataLines.join('\n')); if (p?.jobId) currentJobId = p.jobId; } catch {}
        }
        if (eventName === 'research_completed') {
          try { const p = JSON.parse(dataLines.join('\n')); if (p?.jobId) currentJobId = p.jobId; if (p?.usage) renderUsage(p.usage); } catch {}
          return true;
        }
        if (eventName === 'error' || eventName === 'failed') {
          let message = 'Research failed. To start a new research, please return to the Home page.';
          try { const p = JSON.parse(dataLines.join('\n')); message = p?.message ? `${p.message} To start a new research, please return to the Home page.` : message; } catch {}
          showFailureBanner(message);
          return false;
        }
      }
    }
    return false;
  }

  async function fetchFreshResults() {
    const url = `${API_BASE}/api/search/leads/paginated?q=${encodeURIComponent(query)}&page=1&pageSize=${PAGE_SIZE}`;
    const response = await fetch(url, { credentials: 'include' });
    if (handleAuthFailure(response)) throw new Error('auth');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  let feedbackRating = 0;
  function showFeedbackModal(jobId) {
    const existing = document.getElementById('feedbackModalOverlay');
    if (existing) existing.remove();
    feedbackRating = 0; currentJobId = jobId;
    const html = `<div class="feedback-modal-overlay" id="feedbackModalOverlay"><div class="feedback-card" role="dialog" aria-modal="true" aria-label="Give feedback"><div class="feedback-header"><h3 class="feedback-title">How was this result?</h3><button class="feedback-cancel-btn" type="button" aria-label="Cancel">&times;</button></div><div class="feedback-stars" id="feedbackStars">${[1,2,3,4,5].map(n => `<svg data-star="${n}" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`).join('')}</div><div class="feedback-input-wrap"><svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><textarea id="feedbackComment" placeholder="What could be improved? (optional)"></textarea></div><div class="feedback-footer"><button class="send-btn" type="button" id="feedbackSendBtn" disabled>Send Feedback</button></div></div></div>`;
    document.body.insertAdjacentHTML('beforeend', html);
    const overlay = document.getElementById('feedbackModalOverlay');
    const cancelBtn = overlay.querySelector('.feedback-cancel-btn');
    const sendBtn = document.getElementById('feedbackSendBtn');
    const stars = document.getElementById('feedbackStars');
    cancelBtn.addEventListener('click', () => overlay.remove());
    stars.addEventListener('click', e => {
      const starEl = e.target.closest('[data-star]');
      if (!starEl) return;
      feedbackRating = parseInt(starEl.dataset.star, 10);
      stars.querySelectorAll('svg').forEach(svg => svg.classList.toggle('is-active', parseInt(svg.dataset.star, 10) <= feedbackRating));
      sendBtn.disabled = false;
    });
    sendBtn.addEventListener('click', async () => {
      const comment = document.getElementById('feedbackComment')?.value?.trim() || '';
      sendBtn.disabled = true; sendBtn.textContent = 'Sending…';
      try {
        const response = await fetch(`${API_BASE}/api/leads/feedback`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
          body: JSON.stringify({ jobId: currentJobId, rating: feedbackRating, comment })
        });
        if (handleAuthFailure(response)) return;
        if (!response.ok) throw new Error('Failed to send');
        showToast('Thanks for your feedback.', 'success');
      } catch (error) { console.error('[Feedback]', error); showToast('Could not send feedback.'); }
      finally { overlay.remove(); }
    });
  }

  async function boot() {
    const params = new URLSearchParams(location.search);
    query = (params.get('q') || '').trim() || null;
    freshCompanyIds.clear(); freshCompaniesData.length = 0; renderedIds = [];
    Object.keys(cache).forEach(k => delete cache[k]);
    currentJobId = null;
    if (el.recentList) el.recentList.innerHTML = skeletonHTML();
    await loadUsage(); await loadSavedIds();

    let hasCachedResults = false;
    if (query) {
      try {
        const data = await fetchFreshResults();
        const companies = Array.isArray(data.companies) ? data.companies : [];
        if (companies.length > 0) {
          hasCachedResults = true; currentJobId = data.jobId || null;
          companies.forEach(c => { const id = companyId(c); if (!cache[id]) cache[id] = c; });
          totalB = data.total || companies.length; hasMoreB = Boolean(data.hasMore); currentPageB = 1;
        }
      } catch (error) { console.warn('[A-cache]', error); }
    }

    if (!hasCachedResults) {
      try { await loadFirstPageB(); }
      catch (error) {
        console.warn('[B]', error);
        if (!(error && error.message === 'auth')) el.recentList.innerHTML = `<div class="recent-empty"><span>Could not load companies. Please try again.</span></div>`;
        return;
      }
    } else { renderAll(); }

    if (!query) return;
    if (hasCachedResults) { stopThinkingImmediately(); sessionStorage.removeItem(`skyline_attempted_${query}`); return; }
    const attemptKey = `skyline_attempted_${query}`;
    if (sessionStorage.getItem(attemptKey)) { stopThinkingImmediately(); return; }
    sessionStorage.setItem(attemptKey, '1');
    if (el.thinkingCard) el.thinkingCard.hidden = false;
    beginStages();

    try {
      const completed = await runStream(query);
      if (completed) {
        sessionStorage.removeItem(attemptKey);
        try {
          const data = await fetchFreshResults();
          const companies = Array.isArray(data.companies) ? data.companies : [];
          if (!currentJobId && data.jobId) currentJobId = data.jobId;
          
          if (companies.length > 0) {
            insertFreshCompanies(companies);
            
            // Show partial delivery diagnostics if applicable
            const diagMeta = {
              companiesDelivered: companies.length,
              companiesRequested: 10,
              deliveryStatus: companies.length >= 10 ? 'completed' : 'partial',
              densityTier: data.densityTier || data.density_tier || null,
              rejectionLedger: data.rejectionLedger || data.rejection_ledger || [],
              creditsUsed: data.creditsUsed || data.credits_used || 0
            };
            const diagHtml = partialDeliveryHTML(diagMeta);
            if (diagHtml && el.recentList) {
              el.recentList.insertAdjacentHTML('afterbegin', diagHtml);
            }
          }
          
          endStages();
          if (companies.length > 0) setTimeout(() => showFeedbackModal(currentJobId || 'unknown-job'), 1200);
          else {
            // Zero results — still show diagnostics if we have ledger data
            const zeroMeta = {
              companiesDelivered: 0,
              companiesRequested: 10,
              deliveryStatus: 'no_results',
              densityTier: null,
              rejectionLedger: [],
              creditsUsed: 0
            };
            const zeroDiag = partialDeliveryHTML(zeroMeta);
            if (zeroDiag && el.recentList) {
              el.recentList.innerHTML = zeroDiag;
            } else {
              showFailureBanner('No companies found for this query. To start a new research, please return to the Home page.');
            }
          }
        } catch (error) {
          console.warn('[fresh]', error); endStages();
          if (!(error && error.message === 'auth')) showFailureBanner('Could not load results. To start a new research, please return to the Home page.');
        }
      }
    } catch (error) {
      console.error(error); stopThinkingImmediately();
      if (error && error.message === 'auth') return;
      if (error && error.message === 'limit') { sessionStorage.removeItem(attemptKey); return; }
      showFailureBanner('Network error. To start a new research, please return to the Home page.');
    }
  }

  if (el.loadMoreBtn) el.loadMoreBtn.addEventListener('click', loadMoreB);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
