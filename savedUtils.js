// savedUtils.js
// Utility functions, constants, and UI helpers for Saved page

export const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
export const PAGE_SIZE = 10;
export const AVATAR_PALETTE_SIZE = 41;
export const MAX_REPORT_SELECTION = 50;

export const REPORT_FIELDS = [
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

export const CONTRACT_GROUPS = [
  { title: 'Company', fields: [['company_name', 'Company name'], ['company_domain', 'Domain'], ['official_website', 'Website'], ['industry', 'Industry'], ['city', 'City'], ['country', 'Country']] },
  { title: 'Offering & Clients', fields: [['service_lines', 'Service lines'], ['key_clients', 'Key clients'], ['growth_signal', 'Growth signal']] },
  { title: 'Contact', fields: [['business_email', 'Email'], ['email_status', 'Email type'], ['email_confidence_score', 'Email confidence'], ['email_source_url', 'Email source'], ['phone_number', 'Phone'], ['phone_status', 'Phone status'], ['phone_confidence_score', 'Phone confidence'], ['phone_source_url', 'Phone source']] },
  { title: 'Decision-maker', fields: [['decision_maker_name', 'Name'], ['decision_maker_title', 'Title'], ['decision_maker_seniority', 'Seniority'], ['decision_maker_profile_url', 'Profile'], ['decision_maker_proof_tier', 'Proof tier']] },
  { title: 'Evidence', fields: [['why_it_matches', 'Why it matches'], ['source_urls', 'Sources'], ['last_verified', 'Last verified']] }
];

export const STATUS_LABELS = { verified: 'Verified', named_verified: 'Named', role_based: 'Role-based', range_only: 'Range', derived: 'Derived', not_found: 'Not found', not_available_in_market: 'N/A (market)', not_publicly_available: 'Not public', estimated: 'Estimated', generic: 'Generic' };
export const GROWTH_SIGNAL_ICONS = { hiring: '👥', funding: '💰', expansion: '🏢', launch: '🚀', client_win: '🤝' };
export const GROWTH_SIGNAL_LABELS = { hiring: 'Hiring', funding: 'Funded', expansion: 'Expanding', launch: 'Launched', client_win: 'New Client' };
export const PROOF_TIER_LABELS = { linkedin: 'LinkedIn profile', company_team_page: 'Company team page', third_party: 'Press / speaker / byline' };
export const CLIENT_KIND_LABELS = { client: 'Client', stockist: 'Stockist', retail_partner: 'Retail partner', press_mention: 'Press' };
export const FIELD_FRIENDLY = { service_lines: 'service lines', key_clients: 'key clients', growth_signal: 'growth signal', decision_maker_name: 'DM name', decision_maker_title: 'DM title', decision_maker_profile_url: 'DM profile', employee_count_range: 'team size', decision_maker_linkedin: 'DM LinkedIn' };

/* ---------- Helpers ---------- */
export const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export function safeUrl(u) {
  if (!u) return '#';
  try {
    const p = new URL(String(u), 'https://placeholder.invalid');
    if (!/^https?:$/.test(p.protocol)) return '#';
    return String(u);
  } catch { return '#'; }
}

export const initials = n => String(n || '?').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';

export function avatarGradientClass(name) {
  const s = String(name || '').trim() || '?';
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return `avatar-g${(h % AVATAR_PALETTE_SIZE) + 1}`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch { return dateStr; }
}

export function getCompanySizeLabel(sizeStr) {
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

export function getInfo(c) {
  return c.companyDescription || c.companyInformation || c.description || 'No description.';
}

export function getSummary(c) {
  return c.companySummary || 'No summary.';
}

/* ---------- Toast ---------- */
export function showToast(message, type = 'error') {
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

/* ---------- SVG Icons ---------- */
export function barChartIcon() {
  return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>`;
}
export function pinIcon() {
  return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`;
}
export function calendarIcon() {
  return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/></svg>`;
}
export function peopleIcon() {
  return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
}
export function chevronIcon() {
  return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg>`;
}
export function trashIcon() {
  return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>`;
}
export function bookmarkIcon(filled) {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M6 3h12v18l-6-4-6 4z"/></svg>`;
}
export function searchIcon() {
  return `<svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>`;
}
export function bookmarkLargeIcon() {
  return `<svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 3h12v18l-6-4-6 4z"/></svg>`;
}
export function filterIcon() {
  return `<svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 3H2l8 9.46V19l4 2v-8.54z"/></svg>`;
}
export function filePdfIcon() {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`;
}
export function checkIcon() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
}

/* ---------- CSS Injection ---------- */
export function injectContractStyles() {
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
    
    /* ✅ UPDATED: Report Actions Bar - Single Button Layout */
    .report-actions-bar { 
      display:flex; 
      justify-content:center; 
      align-items:center; 
      margin-bottom:15px; 
      padding:12px 16px; 
      background:rgba(0,223,255,.05); 
      border-radius:10px; 
      border:1px solid rgba(0,223,255,.15); 
      position:sticky; 
      top:0; 
      z-index:100; 
      backdrop-filter:blur(10px); 
      -webkit-backdrop-filter:blur(10px);
    }
    .generate-report-btn { 
      background:#00DFFF; 
      color:#000; 
      font-weight:700; 
      padding:10px 24px; 
      border:none; 
      border-radius:8px; 
      cursor:pointer; 
      font-size:14px; 
      display:flex; 
      align-items:center; 
      gap:8px; 
      transition:all .2s ease; 
      box-shadow: 0 2px 8px rgba(0,223,255,0.3);
      min-width: 220px;
      justify-content: center;
    }
    .generate-report-btn:hover:not(:disabled) { 
      opacity:0.9; 
      transform: translateY(-1px); 
      box-shadow: 0 4px 16px rgba(0,223,255,0.4);
    }
    .generate-report-btn:disabled { 
      background:rgba(255,255,255,0.1); 
      color:rgba(255,255,255,0.4);
      cursor:not-allowed; 
      box-shadow:none; 
      transform:none; 
    }
    .radio-card { border:1px solid #ddd; padding:15px; border-radius:8px; cursor:pointer; display:flex; align-items:center; gap:10px; transition:border-color .2s; }
    .radio-card:hover { border-color:#00DFFF; }
    .radio-card.selected { border-color:#00DFFF; background:rgba(0,223,255,.05); }
    .radio-card.disabled { opacity:0.5; cursor:not-allowed; border-color:#eee; }
    
    /* Selection Visuals */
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
