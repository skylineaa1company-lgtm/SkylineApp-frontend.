/* ResultsV2.js — Skyline AI Results page */
/* v5.9: growth signal from metadata · inferred vs verified visually distinct · SVG only */

(() => {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const PAGE_SIZE = 10;

  /* ═══════════ SVG ICON LIBRARY ═══════════ */
  const svg = (paths, size = 16, extra = '') =>
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${paths}</svg>`;

  const ICONS = {
    handshake:  s => svg('<path d="M11 17l2 2a1 1 0 0 0 1.4 0l3.6-3.6"/><path d="M18 13l2-2-6-6-2 2"/><path d="M6 11l-2 2 6 6 2-2"/><path d="M12 7L9.5 4.5a1 1 0 0 0-1.4 0L4 8.6"/>', s),
    chevronUp:  s => svg('<polyline points="18 15 12 9 6 15"/>', s),
    users:      s => svg('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>', s),
    dollar:     s => svg('<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>', s),
    expand:     s => svg('<path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/>', s),
    rocket:     s => svg('<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/>', s),
    trend:      s => svg('<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>', s),
    sparkle:    s => svg('<path d="M12 3l1.9 5.8L20 10.7l-5.1 3.2L12 20l-2.9-6.1L4 10.7l6.1-1.9z"/>', s),
    bookmark:   (s, filled) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
    doc:        s => svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/>', s),
    external:   s => svg('<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>', s),
    flag:       s => svg('<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>', s),
    check:      s => svg('<polyline points="20 6 9 17 4 12"/>', s),
    copy:       s => svg('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', s),
    close:      s => svg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', s),
    chart:      s => svg('<path d="M18 20V10M12 20V4M6 20v-6"/>', s),
    layers:     s => svg('<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>', s),
    target:     s => svg('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>', s),
    activity:   s => svg('<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>', s),
    mail:       s => svg('<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><polyline points="22,6 12,13 2,6"/>', s),
    message:    s => svg('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>', s),
    cart:       s => svg('<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>', s),
    info:       s => svg('<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>', s)
  };

  // Verified announcement types (from a published source)
  const GROWTH_ICON_VERIFIED = {
    hiring: ICONS.users, funding: ICONS.dollar, expansion: ICONS.expand,
    launch: ICONS.rocket, client_win: ICONS.handshake
  };
  const GROWTH_LABEL_VERIFIED = {
    hiring: 'Hiring', funding: 'Funded', expansion: 'Expanding',
    launch: 'Launched', client_win: 'New Client'
  };

  // Inferred types (from observed tech stack)
  const GROWTH_ICON_INFERRED = {
    active_acquisition: ICONS.target,
    marketing_investment: ICONS.mail,
    optimisation_active: ICONS.activity,
    measurement_mature: ICONS.chart,
    sales_capacity: ICONS.message,
    recent_web_investment: ICONS.layers,
    commerce_active: ICONS.cart
  };

  const PROOF_TIER_LABELS = {
    linkedin: 'LinkedIn profile', company_team_page: 'Company team page', third_party: 'Press / speaker / byline'
  };
  const CLIENT_KIND_LABELS = {
    client: 'Client', stockist: 'Stockist', retail_partner: 'Retail partner', press_mention: 'Press'
  };

  const TECH_GROUPS = [
    ['cms',       'Site platform'],
    ['commerce',  'Commerce'],
    ['analytics', 'Analytics & tracking'],
    ['marketing', 'Marketing tools'],
    ['support',   'Chat & support'],
    ['framework', 'Framework'],
    ['infra',     'Hosting / CDN']
  ];

  const REPORT_FIELDS = [
    { value: 'companyName',            label: 'Company name' },
    { value: 'industry',               label: 'Industry' },
    { value: 'location',               label: 'Location' },
    { value: 'officialWebsite',        label: 'Official website' },
    { value: 'email',                  label: 'Email' },
    { value: 'phoneNumber',            label: 'Phone number' },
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
    { value: 'techStack',              label: 'Tech stack' },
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

  function safeUrl(u) {
    if (!u) return '#';
    try {
      const p = new URL(String(u), 'https://placeholder.invalid');
      if (!/^https?:$/.test(p.protocol)) return '#';
      return String(u).startsWith('http') ? String(u) : p.href;
    } catch { return '#'; }
  }

  /* ═══════════ STYLES ═══════════ */
  function injectContractStyles() {
    if (document.getElementById('contractStyles')) return;
    const style = document.createElement('style');
    style.id = 'contractStyles';
    style.textContent = `
      .modal-muted { opacity: .4; font-style: italic; font-size: 12px; }

      .modal-row { display: grid; grid-template-columns: 160px 1fr; gap: 14px; padding: 9px 0; font-size: 13px; border-bottom: 1px solid rgba(128,128,128,.07); }
      .modal-row:last-child { border-bottom: none; }
      .modal-row-label { font-weight: 600; opacity: .6; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; padding-top: 2px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .modal-row-value { word-break: break-word; line-height: 1.55; }
      .modal-row-value a { color: #00B8D9; text-decoration: none; }
      .modal-row-value a:hover { text-decoration: underline; }
      @media (max-width: 560px) { .modal-row { grid-template-columns: 1fr; gap: 3px; } }

      .modal-block { padding: 12px 0; border-bottom: 1px solid rgba(128,128,128,.07); }
      .modal-block-label { font-weight: 600; opacity: .6; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; margin-bottom: 6px; }
      .modal-info, .modal-summary, .modal-why { font-size: 13px; line-height: 1.6; margin: 0; max-height: 4.8em; overflow: hidden; }
      .modal-block.is-expanded .modal-info,
      .modal-block.is-expanded .modal-summary,
      .modal-block.is-expanded .modal-why { max-height: none; }
      .modal-why-p { margin: 0 0 6px; }
      .modal-why-list { margin: 4px 0 0; padding-left: 18px; }
      .modal-why-list li { margin-bottom: 3px; }
      .see-more-btn { background: transparent; border: none; color: #00B8D9; cursor: pointer; font-size: 12px; padding: 4px 0 0; }

      .modal-section { margin-top: 18px; padding-top: 14px; border-top: 1px solid rgba(128,128,128,.16); }
      .modal-section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; opacity: .5; margin-bottom: 8px; }

      .badge { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; padding: 2px 7px; border-radius: 999px; font-weight: 600; vertical-align: middle; white-space: nowrap; }
      .badge-green  { background: rgba(46,204,113,.15); color: #2ecc71; }
      .badge-blue   { background: rgba(0,223,255,.15); color: #00B8D9; }
      .badge-orange { background: rgba(230,126,34,.15); color: #e67e22; }
      .badge-purple { background: rgba(124,58,237,.15); color: #7c3aed; }
      .badge-gray   { background: rgba(128,128,128,.12); color: #999; }

      .chip-list { display: flex; flex-wrap: wrap; gap: 5px; }
      .service-chip { font-size: 11px; padding: 3px 9px; border-radius: 999px; background: rgba(0,223,255,.08); border: 1px solid rgba(0,223,255,.18); white-space: nowrap; }
      .client-list { display: flex; flex-direction: column; gap: 4px; }
      .client-item { display: flex; align-items: center; gap: 6px; font-size: 13px; }
      .client-kind { font-size: 9px; font-weight: 600; padding: 1px 6px; border-radius: 999px; background: rgba(128,128,128,.12); opacity: .7; text-transform: uppercase; letter-spacing: .03em; }

      .tech-group { margin-bottom: 8px; }
      .tech-group:last-child { margin-bottom: 0; }
      .tech-group-label { font-size: 10px; text-transform: uppercase; letter-spacing: .05em; opacity: .45; margin-bottom: 4px; }
      .tech-chip { font-size: 11px; padding: 3px 9px; border-radius: 6px; background: rgba(124,58,237,.08); border: 1px solid rgba(124,58,237,.18); color: #7c3aed; white-space: nowrap; }
      .tech-chip-cms       { background: rgba(0,223,255,.08); border-color: rgba(0,223,255,.2); color: #00B8D9; }
      .tech-chip-analytics { background: rgba(46,204,113,.08); border-color: rgba(46,204,113,.2); color: #2ecc71; }
      .tech-chip-marketing { background: rgba(230,126,34,.08); border-color: rgba(230,126,34,.2); color: #e67e22; }
      .tech-chip-commerce  { background: rgba(124,58,237,.08); border-color: rgba(124,58,237,.2); color: #7c3aed; }
      .card-tech-line { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; opacity: .7; margin-top: 3px; }

      /* Growth signal — verified (published) */
      .growth-signal-card { background: rgba(0,223,255,.06); border: 1px solid rgba(0,223,255,.15); border-radius: 8px; padding: 10px 12px; }
      .growth-signal-type { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; margin-bottom: 4px; color: #00B8D9; }
      .growth-signal-summary { font-size: 13px; line-height: 1.45; }
      .growth-signal-quote { font-size: 12px; opacity: .65; font-style: italic; margin-top: 4px; }
      .growth-signal-date { font-size: 11px; opacity: .5; margin-top: 4px; }

      /* Growth signal — inferred (from observed tools). Visually distinct. */
      .growth-signal-card.is-inferred { background: rgba(124,58,237,.05); border-color: rgba(124,58,237,.18); border-style: dashed; }
      .growth-signal-card.is-inferred .growth-signal-type { color: #7c3aed; }
      .growth-inferred-note { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; opacity: .6; margin-top: 6px; font-style: italic; }
      .growth-observed-tools { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
      .growth-tool-chip { font-size: 10px; padding: 2px 7px; border-radius: 5px; background: rgba(124,58,237,.1); border: 1px solid rgba(124,58,237,.2); color: #7c3aed; }
      .card-growth-pill.is-inferred { background: rgba(124,58,237,.08); border-color: rgba(124,58,237,.18); color: #7c3aed; }

      .proof-tier-badge { font-size: 9px; font-weight: 600; padding: 1px 6px; border-radius: 999px; text-transform: uppercase; letter-spacing: .03em; margin-left: 6px; }
      .proof-tier-linkedin { background: rgba(46,204,113,.15); color: #2ecc71; }
      .proof-tier-company_team_page { background: rgba(0,223,255,.15); color: #00B8D9; }
      .proof-tier-third_party { background: rgba(230,126,34,.15); color: #e67e22; }

      .angle-block { background: rgba(46,204,113,.06); border: 1px solid rgba(46,204,113,.2); border-radius: 10px; padding: 12px 14px; margin: 14px 0; }
      .angle-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
      .angle-label { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: #2ecc71; }
      .angle-copy-btn { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; padding: 3px 10px; border-radius: 6px; border: 1px solid rgba(46,204,113,.3); background: transparent; color: #2ecc71; cursor: pointer; }
      .angle-copy-btn:hover { background: rgba(46,204,113,.1); }
      .angle-text { font-size: 14px; line-height: 1.5; }
      .angle-cites { font-size: 10px; opacity: .55; margin-top: 6px; }

      .modal-source-list, .modal-source-refs { list-style: none; padding: 0; margin: 0; font-size: 12px; }
      .modal-source-list li, .modal-source-refs li { margin-bottom: 4px; word-break: break-all; }
      .source-ref-label { font-size: 10px; opacity: .5; text-transform: uppercase; letter-spacing: .04em; }
      .source-toggle-wrapper { margin-top: 6px; }
      .source-toggle-btn { display: inline-flex; align-items: center; gap: 4px; background: transparent; border: none; color: #00B8D9; cursor: pointer; font-size: 12px; padding: 0; }

      .meta-section { margin-top: 16px; padding-top: 12px; border-top: 1px dashed rgba(128,128,128,.2); }
      .meta-section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; opacity: .5; margin-bottom: 6px; }

      .company-modal-close { display: flex; align-items: center; justify-content: center; background: transparent; border: none; cursor: pointer; opacity: .55; color: inherit; padding: 4px; }
      .company-modal-close:hover { opacity: 1; }

      .card-density-badge { font-size: 9px; font-weight: 700; padding: 1px 6px; border-radius: 999px; text-transform: uppercase; letter-spacing: .03em; margin-left: 6px; vertical-align: middle; }
      .density-badge-dense  { background: rgba(46,204,113,.15); color: #2ecc71; }
      .density-badge-medium { background: rgba(0,223,255,.15); color: #00B8D9; }
      .density-badge-thin   { background: rgba(230,126,34,.15); color: #e67e22; }
      .card-growth-pill { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; padding: 2px 8px; border-radius: 999px; background: rgba(0,223,255,.08); border: 1px solid rgba(0,223,255,.12); margin-top: 4px; }
      .card-service-line { font-size: 11px; opacity: .7; margin-top: 3px; display: block; }
      .card-angle-hint { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; padding: 2px 8px; border-radius: 999px; background: rgba(46,204,113,.1); color: #2ecc71; margin-top: 4px; margin-left: 5px; }
      .email-type-badge { font-size: 9px; font-weight: 600; padding: 1px 5px; border-radius: 999px; text-transform: uppercase; letter-spacing: .03em; margin-left: 4px; vertical-align: middle; }
      .email-type-named { background: rgba(46,204,113,.15); color: #2ecc71; }
      .email-type-role  { background: rgba(230,126,34,.15); color: #e67e22; }

      .partial-delivery-diag { margin: 16px 0; padding: 16px 18px; border-radius: 12px; background: rgba(0,223,255,.04); border: 1px solid rgba(0,223,255,.12); }
      .diag-header { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 12px; }
      .diag-icon { flex-shrink: 0; opacity: .7; display: flex; }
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

  /* ═══════════ DATA READER ═══════════ */
  function getDisplayValues(c) {
    const contract = c?.contract;
    const cv = k => contract?.[k]?.value ?? null;
    const cs = k => contract?.[k]?.status ?? null;
    const gsrc = k => contract?.[k]?.source_url ?? null;
    const meta = c?.optionalMetadata || contract?.optional_metadata || {};
    const mv = k => meta?.[k]?.value ?? null;
    const mstat = k => meta?.[k]?.status ?? null;

    const name = c.companyName || c.name || cv('company_name') || 'Unknown Company';
    const industry = c.industry || cv('industry') || '';
    const city = c.city || cv('city') || '';
    const country = c.country || cv('country') || '';
    const location = c.location || (city && country ? `${city}, ${country}` : city || country || '');
    const website = c.officialWebsite || c.domain || cv('official_website') || cv('company_domain') || '';
    const domain = c.companyDomain || cv('company_domain') ||
      (website ? String(website).replace(/^https?:\/\/(www\.)?/, '').split('/')[0] : '');
    const email = c.email || cv('business_email') || '';
    const phone = c.phoneNumber || c.phone || cv('phone_number') || '';
    const emailStatus = c.emailStatus || cs('business_email') || '';
    const dmName = c.decisionMakerName || cv('decision_maker_name') || '';
    const dmTitle = c.decisionMakerTitle || cv('decision_maker_title') || '';
    const dmSeniority = c.decisionMakerSeniority || cv('decision_maker_seniority') || '';
    const dmProfileUrl = c.decisionMakerProfileUrl || cv('decision_maker_profile_url') || '';
    const proofTier = c.decisionMakerProofTier || cv('decision_maker_proof_tier') || '';

    let serviceLines = c.serviceLines || cv('service_lines') || [];
    if (typeof serviceLines === 'string') serviceLines = serviceLines.split(/[,;|]/).map(s => s.trim()).filter(Boolean);
    if (!Array.isArray(serviceLines)) serviceLines = [];

    let keyClients = c.keyClients || cv('key_clients') || [];
    if (!Array.isArray(keyClients)) keyClients = [];

    // ── growth_signal: metadata first, contract root as legacy fallback ──
    let growthSignal = c.growthSignal ?? mv('growth_signal') ?? cv('growth_signal') ?? null;
    if (typeof growthSignal === 'string') { try { growthSignal = JSON.parse(growthSignal); } catch { growthSignal = null; } }

    const growthStatus = c.growthSignalStatus || mstat('growth_signal') || cs('growth_signal') || '';
    const growthInferred = c.growthSignalInferred === true
      || growthStatus === 'derived'
      || meta?.growth_signal?.derived_from?.method === 'inferred_from_tech_stack';
    const growthTools = Array.isArray(c.growthObservedTools) && c.growthObservedTools.length
      ? c.growthObservedTools
      : (growthSignal?.observed_tools || meta?.growth_signal?.derived_from?.observed_tools || []);

    const outreachAngle = c.outreachAngle || cv('outreach_angle') || '';
    const outreachCites = c.outreachCitedFields || contract?.outreach_angle?.derived_from?.cited_fields || [];

    let densityTier = c.densityTier || c.density_tier || null;
    if (typeof densityTier === 'string') {
      densityTier = { tier: densityTier, label: densityTier.charAt(0).toUpperCase() + densityTier.slice(1) };
    }

    const sourceUrlsRaw = c.sourceUrls || cv('source_urls');
    const sourceUrls = Array.isArray(sourceUrlsRaw) ? sourceUrlsRaw : [];

    const techStack = c.techStack || mv('tech_stack') || null;
    let techLabels = Array.isArray(c.techStackLabels) ? c.techStackLabels : [];
    if (!techLabels.length && techStack) {
      if (Array.isArray(techStack)) techLabels = techStack;
      else if (Array.isArray(techStack.all)) techLabels = techStack.all;
    }

    return {
      name, industry, location, city, country, website, domain, email, phone, emailStatus,
      dmName, dmTitle, dmSeniority, dmProfileUrl, proofTier,
      serviceLines, keyClients, outreachAngle, outreachCites, densityTier,
      growthSignal, growthStatus, growthInferred, growthTools,
      techStack, techLabels,
      whyMatched: c.whyMatched || cv('why_it_matches') || '',
      lastVerified: c.lastVerified || cv('last_verified') || '',
      sourceUrls,
      emailConfidence: c.emailConfidenceScore ?? cv('email_confidence_score') ?? null,
      phoneConfidence: c.phoneConfidenceScore ?? cv('phone_confidence_score') ?? null,
      emailSourceUrl: c.emailSourceUrl || gsrc('business_email') || cv('email_source_url') || '',
      phoneSourceUrl: c.phoneSourceUrl || gsrc('phone_number') || cv('phone_source_url') || '',
      phoneStatus: c.phoneStatus || cs('phone_number') || '',
      foundedYear: c.foundedYear || mv('founded_year') || '',
      dmLinkedin: c.decisionMakerLinkedin || mv('decision_maker_linkedin') || ''
    };
  }

  /* ═══════════ RENDER HELPERS ═══════════ */
  const missing = () => '<span class="modal-muted">Not found</span>';
  const isMissing = v => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);

  function linkOrMissing(u) {
    if (isMissing(u)) return missing();
    return `<a href="${esc(safeUrl(u))}" target="_blank" rel="noopener">${esc(String(u))}</a>`;
  }

  function badgeHTML(value) {
    if (isMissing(value)) return missing();
    const colors = { verified:'green', named_verified:'green', role_based:'orange', derived:'purple',
                     linkedin:'green', company_team_page:'blue', third_party:'orange',
                     range_only:'blue', not_found:'gray', not_available_in_market:'gray' };
    const labels = { named_verified:'Named & verified', role_based:'Role-based', derived:'Derived',
                     linkedin:'LinkedIn profile', company_team_page:'Company team page',
                     third_party:'Press / byline', not_available_in_market:'N/A (market)' };
    return `<span class="badge badge-${colors[value] || 'gray'}">${esc(labels[value] || String(value))}</span>`;
  }

  function percentHTML(v) {
    if (v === null || v === undefined || v === '') return missing();
    return `${Math.round(Number(v) * 100)}%`;
  }

  function dateHTML(v) {
    if (isMissing(v)) return missing();
    const dt = new Date(v);
    return isNaN(dt.getTime()) ? esc(String(v))
      : dt.toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
  }

  function renderServiceLines(arr) {
    if (!Array.isArray(arr) || !arr.length) return missing();
    return `<div class="chip-list">${arr.map(s => `<span class="service-chip">${esc(s)}</span>`).join('')}</div>`;
  }

  function renderKeyClients(arr) {
    if (!Array.isArray(arr) || !arr.length) return missing();
    return `<div class="client-list">${arr.map(cl => {
      const nm = typeof cl === 'object' ? cl.name : cl;
      const kind = typeof cl === 'object' ? (cl.kind || 'client') : 'client';
      return `<div class="client-item"><span>${esc(nm)}</span><span class="client-kind">${esc(CLIENT_KIND_LABELS[kind] || kind)}</span></div>`;
    }).join('')}</div>`;
  }

  /** Resolve icon + label for either a verified or inferred signal. */
  function growthVisuals(g, inferred) {
    if (inferred) {
      return {
        icon: GROWTH_ICON_INFERRED[g.signal_type] || ICONS.activity,
        label: g.label || String(g.signal_type || 'Signal').replace(/_/g, ' ')
      };
    }
    return {
      icon: GROWTH_ICON_VERIFIED[g.signal_type] || ICONS.trend,
      label: GROWTH_LABEL_VERIFIED[g.signal_type] || g.label || g.signal_type || 'Signal'
    };
  }

  function renderGrowthSignal(g, inferred, tools) {
    if (!g || typeof g !== 'object') return missing();

    const { icon, label } = growthVisuals(g, inferred);
    const cls = inferred ? 'growth-signal-card is-inferred' : 'growth-signal-card';

    let html = `<div class="${cls}"><div class="growth-signal-type">${icon(12)} ${esc(label)}</div>`;
    if (g.summary) html += `<div class="growth-signal-summary">${esc(g.summary)}</div>`;
    if (g.evidence_quote) html += `<div class="growth-signal-quote">"${esc(g.evidence_quote)}"</div>`;
    if (g.signal_date) html += `<div class="growth-signal-date">${esc(g.signal_date)}</div>`;

    if (inferred) {
      const toolList = Array.isArray(tools) && tools.length ? tools : (g.observed_tools || []);
      if (toolList.length) {
        html += `<div class="growth-observed-tools">${toolList.map(t =>
          `<span class="growth-tool-chip">${esc(t)}</span>`).join('')}</div>`;
      }
      html += `<div class="growth-inferred-note">${ICONS.info(10)} Inferred from tools detected on their site — not a published announcement.</div>`;
    }

    return html + '</div>';
  }

  function renderTechStack(techStack, techLabels) {
    if (isMissing(techLabels)) return missing();

    const grouped = techStack && typeof techStack === 'object' && !Array.isArray(techStack);
    if (!grouped) {
      return `<div class="chip-list">${techLabels.map(t => `<span class="tech-chip">${esc(t)}</span>`).join('')}</div>`;
    }

    const parts = [];
    const seen = new Set();
    for (const [key, label] of TECH_GROUPS) {
      const items = Array.isArray(techStack[key]) ? techStack[key] : [];
      if (!items.length) continue;
      items.forEach(i => seen.add(i));
      parts.push(`<div class="tech-group">
        <div class="tech-group-label">${esc(label)}</div>
        <div class="chip-list">${items.map(t => `<span class="tech-chip tech-chip-${key}">${esc(t)}</span>`).join('')}</div>
      </div>`);
    }

    const leftovers = techLabels.filter(t => !seen.has(t));
    if (leftovers.length) {
      parts.push(`<div class="tech-group">
        <div class="tech-group-label">Other</div>
        <div class="chip-list">${leftovers.map(t => `<span class="tech-chip">${esc(t)}</span>`).join('')}</div>
      </div>`);
    }

    return parts.join('') || `<div class="chip-list">${techLabels.map(t => `<span class="tech-chip">${esc(t)}</span>`).join('')}</div>`;
  }

  function row(label, valueHtml) {
    return `<div class="modal-row"><div class="modal-row-label">${esc(label)}</div><div class="modal-row-value">${valueHtml}</div></div>`;
  }

  function section(title, rowsHtml) {
    return `<div class="modal-section"><div class="modal-section-title">${esc(title)}</div>${rowsHtml}</div>`;
  }

  /* ═══════════ MODAL ═══════════ */
  function openModal(company) {
    injectContractStyles();
    const d = getDisplayValues(company);

    const currentValueMap = {
      companyName: d.name, industry: d.industry, location: d.location, officialWebsite: d.website,
      email: d.email, phoneNumber: d.phone, other: '',
      city: d.city, country: d.country,
      serviceLines: d.serviceLines.join(', '),
      keyClients: d.keyClients.map(x => typeof x === 'object' ? x.name : x).join(', '),
      growthSignal: d.growthSignal ? (d.growthSignal.summary || JSON.stringify(d.growthSignal)) : '',
      decisionMakerName: d.dmName, decisionMakerTitle: d.dmTitle,
      decisionMakerSeniority: d.dmSeniority, decisionMakerProfileUrl: d.dmProfileUrl,
      outreachAngle: d.outreachAngle,
      techStack: d.techLabels.join(', ')
    };

    const angleHtml = d.outreachAngle ? `
      <div class="angle-block">
        <div class="angle-head">
          <span class="angle-label">${ICONS.sparkle(12)} Outreach angle</span>
          <button class="angle-copy-btn" type="button" data-angle-copy>${ICONS.copy(11)} Copy</button>
        </div>
        <div class="angle-text" data-angle-text>${esc(d.outreachAngle)}</div>
        ${Array.isArray(d.outreachCites) && d.outreachCites.length
          ? `<div class="angle-cites">Based on: ${esc(d.outreachCites.map(f => String(f).replace(/_/g,' ')).join(', '))}</div>` : ''}
      </div>` : '';

    const refs = Array.isArray(company.sourceReferences) ? company.sourceReferences.filter(r => r && r.url) : [];
    let sourcesHtml;
    if (refs.length) {
      const initial = refs.slice(0, 3), rest = refs.slice(3);
      sourcesHtml = `<ul class="modal-source-refs">${initial.map(r =>
        `<li><div class="source-ref-label">${esc(r.label || 'Source')}</div><a href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener">${esc(r.url)}</a></li>`).join('')}</ul>`;
      if (rest.length) sourcesHtml += `<div class="source-toggle-wrapper"><button class="source-toggle-btn" type="button" data-urls="${esc(JSON.stringify(rest))}" data-count="${rest.length}">+ Show ${rest.length} more source${rest.length !== 1 ? 's' : ''}</button></div><ul class="modal-source-refs hidden-sources" style="display:none;"></ul>`;
    } else if (d.sourceUrls.length) {
      const initial = d.sourceUrls.slice(0, 3), rest = d.sourceUrls.slice(3);
      sourcesHtml = `<ul class="modal-source-list">${initial.map(u =>
        `<li><a href="${esc(safeUrl(u))}" target="_blank" rel="noopener">${esc(u)}</a></li>`).join('')}</ul>`;
      if (rest.length) sourcesHtml += `<div class="source-toggle-wrapper"><button class="source-toggle-btn" type="button" data-urls="${esc(JSON.stringify(rest))}" data-count="${rest.length}">+ Show ${rest.length} more source${rest.length !== 1 ? 's' : ''}</button></div><ul class="modal-source-list hidden-sources" style="display:none;"></ul>`;
    } else {
      sourcesHtml = missing();
    }

    let whyHtml;
    if (isMissing(d.whyMatched)) {
      whyHtml = missing();
    } else {
      const paras = [], bullets = [];
      String(d.whyMatched).split(/\r?\n/).forEach(raw => {
        const line = raw.trim();
        if (!line) return;
        if (line.startsWith('- ')) bullets.push(line.slice(2).trim());
        else paras.push(line);
      });
      const parts = paras.map(p => `<p class="modal-why-p">${esc(p)}</p>`);
      if (bullets.length) parts.push(`<ul class="modal-why-list">${bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>`);
      whyHtml = parts.join('');
    }

    const dmComposite = d.dmName
      ? `${esc(d.dmName)}${d.dmTitle ? ' — ' + esc(d.dmTitle) : ''}${d.dmProfileUrl ? ` <a href="${esc(safeUrl(d.dmProfileUrl))}" target="_blank" rel="noopener">profile</a>` : ''}${d.proofTier ? `<span class="proof-tier-badge proof-tier-${esc(d.proofTier)}">${esc(PROOF_TIER_LABELS[d.proofTier] || d.proofTier)}</span>` : ''}`
      : missing();

    const metaRows = [];
    if (d.foundedYear) metaRows.push(row('Founded', esc(String(d.foundedYear))));
    if (d.dmLinkedin) metaRows.push(row('LinkedIn', linkOrMissing(d.dmLinkedin)));
    const metaHtml = metaRows.length
      ? `<div class="meta-section"><div class="meta-section-title">Additional info (not required)</div>${metaRows.join('')}</div>` : '';

    const fieldOptions = REPORT_FIELDS.map(f => `<option value="${esc(f.value)}">${esc(f.label)}</option>`).join('');

    const growthLabel = d.growthInferred ? 'Growth signal (inferred)' : 'Growth signal';

    const html = `
      <div class="company-modal-overlay" id="companyModalOverlay">
        <div class="company-modal-card" role="dialog" aria-modal="true">
          <button class="company-modal-close" type="button" aria-label="Close">${ICONS.close(20)}</button>
          <div class="company-modal-head">
            <div class="company-modal-avatar ${gradClass(d.name)}">${esc(initials(d.name))}</div>
            <div class="company-modal-headtext">
              <h2>${esc(d.name)}</h2>
              ${d.website ? `<div class="company-modal-sub">${esc(d.website)}</div>` : ''}
            </div>
          </div>

          ${angleHtml}

          ${row('Industry', d.industry ? esc(d.industry) : missing())}
          ${row('Location', d.location ? esc(d.location) : missing())}
          ${row('Official website', linkOrMissing(d.website))}
          ${row('Domain', d.domain ? esc(d.domain) : missing())}
          ${row('Services', renderServiceLines(d.serviceLines))}
          ${row('Key clients', renderKeyClients(d.keyClients))}
          ${row(growthLabel, renderGrowthSignal(d.growthSignal, d.growthInferred, d.growthTools))}
          ${row('Decision-maker', dmComposite)}

          <div class="modal-block" data-modal-block-why>
            <div class="modal-block-label">Why it matched</div>
            <div class="modal-why" data-modal-why>${whyHtml}</div>
            <button class="see-more-btn" type="button" data-modal-why-see-more hidden>See more</button>
          </div>

          ${section('Technology', row('Tech stack', renderTechStack(d.techStack, d.techLabels)))}

          ${section('Contact', [
            row('Email', d.email ? esc(d.email) : missing()),
            row('Email type', badgeHTML(d.emailStatus)),
            row('Email confidence', percentHTML(d.emailConfidence)),
            row('Email source', linkOrMissing(d.emailSourceUrl)),
            row('Phone', d.phone ? esc(d.phone) : missing()),
            row('Phone status', badgeHTML(d.phoneStatus)),
            row('Phone confidence', percentHTML(d.phoneConfidence)),
            row('Phone source', linkOrMissing(d.phoneSourceUrl))
          ].join(''))}

          ${section('Decision-maker detail', [
            row('Name', d.dmName ? esc(d.dmName) : missing()),
            row('Title', d.dmTitle ? esc(d.dmTitle) : missing()),
            row('Seniority', d.dmSeniority ? esc(String(d.dmSeniority).replace(/_/g,' ')) : missing()),
            row('Profile URL', linkOrMissing(d.dmProfileUrl)),
            row('Proof tier', badgeHTML(d.proofTier))
          ].join(''))}

          ${section('Evidence', [
            row('Source references', sourcesHtml),
            row('Last verified', dateHTML(d.lastVerified))
          ].join(''))}

          ${metaHtml}

          <div class="modal-report">
            <button class="modal-report-trigger" type="button" data-report-trigger>
              ${ICONS.flag(13)} Report incorrect information
            </button>
            <div class="modal-report-form" data-report-form hidden>
              <div class="modal-report-title">Report incorrect information</div>
              <label class="modal-report-label">Which field is incorrect?</label>
              <select class="modal-report-select" data-report-field><option value="">Select a field</option>${fieldOptions}</select>
              <label class="modal-report-label">What should it be?</label>
              <textarea class="modal-report-textarea" data-report-text rows="3" maxlength="500" placeholder="What is the correct information?"></textarea>
              <div class="modal-report-error" data-report-error hidden></div>
              <div class="modal-report-actions">
                <button class="modal-report-cancel" type="button" data-report-cancel>Cancel</button>
                <button class="modal-report-submit" type="button" data-report-submit disabled>Submit report</button>
              </div>
            </div>
            <div class="modal-report-done" data-report-done hidden>
              ${ICONS.check(14)} Thank you. Your correction has been submitted and will be reviewed.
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
          copyBtn.innerHTML = `${ICONS.check(11)} Copied`;
          setTimeout(() => { copyBtn.innerHTML = `${ICONS.copy(11)} Copy`; }, 1800);
        } catch { showToast('Could not copy. Select the text manually.'); }
      });
    }

    (function () {
      const block = overlay.querySelector('[data-modal-block-why]');
      const textEl = overlay.querySelector('[data-modal-why]');
      const btn = overlay.querySelector('[data-modal-why-see-more]');
      if (!block || !textEl || !btn) return;
      requestAnimationFrame(() => { if (textEl.scrollHeight > textEl.clientHeight + 2) btn.hidden = false; });
      btn.addEventListener('click', () => {
        const expanded = block.classList.toggle('is-expanded');
        btn.textContent = expanded ? 'See less' : 'See more';
      });
    })();

    const toggleBtn = overlay.querySelector('.source-toggle-btn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const hiddenList = overlay.querySelector('.hidden-sources');
        if (!hiddenList) return;
        const isHidden = hiddenList.style.display === 'none';
        let urls = [];
        try { urls = JSON.parse(toggleBtn.dataset.urls || '[]'); if (!Array.isArray(urls)) urls = []; } catch { urls = []; }
        const count = toggleBtn.dataset.count;
        if (isHidden) {
          const isRefs = hiddenList.classList.contains('modal-source-refs');
          hiddenList.innerHTML = urls.map(item => isRefs
            ? `<li><div class="source-ref-label">${esc(item.label || 'Source')}</div><a href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener">${esc(item.url)}</a></li>`
            : `<li><a href="${esc(safeUrl(item))}" target="_blank" rel="noopener">${esc(item)}</a></li>`).join('');
          hiddenList.style.display = 'block';
          toggleBtn.innerHTML = `${ICONS.chevronUp(13)} Show fewer sources`;
        } else {
          hiddenList.style.display = 'none'; hiddenList.innerHTML = '';
          toggleBtn.innerHTML = `+ Show ${count} more source${count !== '1' ? 's' : ''}`;
        }
      });
    }

    attachReportForm(overlay, company, currentValueMap);
  }

  /* ═══════════ PARTIAL DELIVERY DIAGNOSTICS ═══════════ */
  function partialDeliveryHTML(meta) {
    if (!meta) return '';

    const delivered = meta.companiesDelivered ?? meta.companies_delivered ?? 0;
    const requested = meta.companiesRequested ?? meta.companies_requested ?? 10;
    const tier = meta.densityTier || meta.density_tier || '';
    const ledger = meta.rejectionLedger || meta.rejection_ledger || [];
    const credits = meta.creditsUsed || meta.credits_used || 0;

    if (delivered >= requested) return '';

    const fieldCounts = {};
    ledger.forEach(r => (r.blocking_fields || []).forEach(f => {
      fieldCounts[f] = (fieldCounts[f] || 0) + 1;
    }));
    const topBlocking = Object.entries(fieldCounts).sort((a,b) => b[1]-a[1]).slice(0,4);

    const FIELD_LABELS = {
      service_lines: 'service lines', key_clients: 'key clients / client evidence',
      decision_maker_name: 'decision-maker names', decision_maker_title: 'decision-maker titles',
      decision_maker_profile_url: 'decision-maker profile URLs',
      business_email: 'verified email addresses', phone_number: 'phone numbers',
      industry: 'industry classification', city: 'city / location data',
      country: 'country data', company_name: 'company name verification'
    };

    const tierLabel = typeof tier === 'object' ? (tier?.label || tier?.tier || '') : String(tier || '');
    const tierNote = tierLabel ? `This is classified as a <strong>${esc(tierLabel)} market</strong>. ` : '';

    const blockingHtml = topBlocking.length ? `<div class="diag-blocking">
      <div class="diag-blocking-title">Why some companies didn't qualify</div>
      <ul class="diag-blocking-list">
        ${topBlocking.map(([f,c]) => `<li><strong>${c}</strong> missing ${esc(FIELD_LABELS[f] || f.replace(/_/g,' '))}</li>`).join('')}
      </ul></div>` : '';

    const suggestions = [];
    if (fieldCounts.decision_maker_profile_url || fieldCounts.decision_maker_name)
      suggestions.push("Many companies in this market don't publish team pages or leadership info publicly.");
    if (fieldCounts.key_clients)
      suggestions.push('Few companies have published case studies or client lists on their websites.');
    if (fieldCounts.service_lines)
      suggestions.push("Some company websites don't clearly list their services in a machine-readable format.");
    if (delivered <= 3)
      suggestions.push('Try broadening your search to include nearby regions or adjacent industries.');

    const suggestHtml = suggestions.length ? `<div class="diag-suggestions">
      <div class="diag-suggestions-title">What this means</div>
      <ul class="diag-suggestions-list">${suggestions.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      </div>` : '';

    return `<div class="partial-delivery-diag">
      <div class="diag-header">
        <span class="diag-icon">${ICONS.chart(22)}</span>
        <div class="diag-headline">
          <strong>${delivered} of ${requested} companies delivered</strong>
          <span class="diag-sub">${tierNote}We searched the available candidates and delivered every company that met all quality standards.</span>
        </div>
      </div>
      ${blockingHtml}${suggestHtml}
      <div class="diag-footer">${credits} credits used · ${ledger.length} candidates evaluated</div>
    </div>`;
  }

  /* ═══════════ CARD ═══════════ */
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

    const densityBadge = d.densityTier?.tier
      ? `<span class="card-density-badge density-badge-${esc(d.densityTier.tier)}">${esc(d.densityTier.label || d.densityTier.tier)}</span>` : '';

    let growthPill = '';
    if (d.growthSignal?.signal_type) {
      const { icon, label } = growthVisuals(d.growthSignal, d.growthInferred);
      const cls = d.growthInferred ? 'card-growth-pill is-inferred' : 'card-growth-pill';
      const title = d.growthInferred ? 'Inferred from detected tech stack' : 'Published signal';
      growthPill = `<span class="${cls}" title="${esc(title)}">${icon(11)} ${esc(label)}</span>`;
    }

    const angleHint = d.outreachAngle ? `<span class="card-angle-hint">${ICONS.sparkle(10)} Angle ready</span>` : '';

    const serviceLine = d.serviceLines.length
      ? `<span class="card-service-line">${esc(d.serviceLines.slice(0,4).join(' · '))}${d.serviceLines.length > 4 ? ' +' + (d.serviceLines.length - 4) : ''}</span>` : '';

    const dmLine = d.dmName ? `<span class="meta">${esc(d.dmName)}${d.dmTitle ? ' · ' + esc(d.dmTitle) : ''}</span>` : '';

    const techLine = d.techLabels.length
      ? `<span class="card-tech-line">${ICONS.layers(11)} ${esc(d.techLabels.slice(0,3).join(' · '))}${d.techLabels.length > 3 ? ' +' + (d.techLabels.length - 3) : ''}</span>`
      : '';

    return `<article class="company" data-cid="${esc(cid)}">
      <div class="company-main">
        <div class="company-logo ${gradClass(d.name)}">${esc(initials(d.name))}</div>
        <div class="company-body">
          <div class="company-head">
            <h3 class="company-name">${esc(d.name)}${isNew ? '<span class="new-badge">NEW</span>' : ''}${densityBadge}</h3>
            <button class="save-btn${isSaved ? ' is-saved' : ''}" type="button" data-save-btn data-cid="${esc(cid)}">
              ${ICONS.bookmark(16, isSaved)}
              <span>${isSaved ? 'Saved' : 'Save'}</span>
            </button>
          </div>
          <div class="company-meta">
            ${d.industry ? `<span class="meta">${esc(d.industry)}</span>` : ''}
            ${d.location ? `<span class="meta">${esc(d.location)}</span>` : ''}
            ${dmLine}
          </div>
          ${serviceLine}
          ${techLine}
          ${d.email ? `<span class="company-size">${esc(d.email)}${emailBadge}</span>` : ''}
          ${growthPill}${angleHint}
        </div>
      </div>
      <div class="company-action-bar">
        <button class="action-btn view-details-btn" type="button">${ICONS.doc(16)} View details</button>
        <span class="action-divider" aria-hidden="true"></span>
        <button class="action-btn open-result-btn" type="button">${ICONS.external(16)} Open results</button>
      </div>
    </article>`;
  }

  function companyId(c) {
    if (c && c.companyId != null && String(c.companyId).length) return String(c.companyId);
    const d = getDisplayValues(c);
    const namePart = (d.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const domainPart = (d.website || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${namePart}-${domainPart}`;
  }

  /* ═══════════ UTILITIES ═══════════ */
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

  function renderUsage(usage) {
    if (!el.usagePill || !el.usageCount || !usage) return;
    const limit = Number(usage.creditLimit ?? usage.searchLimit ?? 0);
    const used  = Number(usage.creditsUsed ?? usage.searchesUsed ?? 0);
    const bonus = Number(usage.bonusCredits ?? usage.bonusSearches ?? 0);
    const monthlyLeft = Math.max(0, limit - used);
    const totalLeft = monthlyLeft + bonus;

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

  /* ═══════════ THINKING STAGES ═══════════ */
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

  /* ═══════════ LIST RENDERING ═══════════ */
  function skeletonHTML() {
    const rowSk = `<div class="skeleton-row"><div class="sk-icon"></div><div class="sk-body"><div class="sk-line sk-line-lg"></div><div class="sk-line sk-line-sm"></div></div><div class="sk-button"></div></div>`;
    return `<div class="recent-skeleton">${rowSk}${rowSk}${rowSk}</div>`;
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
    const starSvg = n => `<svg data-star="${n}" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
    const html = `<div class="feedback-modal-overlay" id="feedbackModalOverlay"><div class="feedback-card" role="dialog" aria-modal="true" aria-label="Give feedback"><div class="feedback-header"><h3 class="feedback-title">How was this result?</h3><button class="feedback-cancel-btn" type="button" aria-label="Cancel">&times;</button></div><div class="feedback-stars" id="feedbackStars">${[1,2,3,4,5].map(starSvg).join('')}</div><div class="feedback-input-wrap"><svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><textarea id="feedbackComment" placeholder="What could be improved? (optional)"></textarea></div><div class="feedback-footer"><button class="send-btn" type="button" id="feedbackSendBtn" disabled>Send Feedback</button></div></div></div>`;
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
      stars.querySelectorAll('svg').forEach(s => s.classList.toggle('is-active', parseInt(s.dataset.star, 10) <= feedbackRating));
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
            const diagHtml = partialDeliveryHTML({
              companiesDelivered: companies.length,
              companiesRequested: 10,
              deliveryStatus: companies.length >= 10 ? 'completed' : 'partial',
              densityTier: data.densityTier || data.density_tier || null,
              rejectionLedger: data.rejectionLedger || data.rejection_ledger || [],
              creditsUsed: data.creditsUsed || data.credits_used || 0
            });
            if (diagHtml && el.recentList) el.recentList.insertAdjacentHTML('afterbegin', diagHtml);
          }

          endStages();
          if (companies.length > 0) setTimeout(() => showFeedbackModal(currentJobId || 'unknown-job'), 1200);
          else {
            const zeroDiag = partialDeliveryHTML({
              companiesDelivered: 0, companiesRequested: 10, deliveryStatus: 'no_results',
              densityTier: null, rejectionLedger: [], creditsUsed: 0
            });
            if (zeroDiag && el.recentList) el.recentList.innerHTML = zeroDiag;
            else showFailureBanner('No companies found for this query. To start a new research, please return to the Home page.');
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
