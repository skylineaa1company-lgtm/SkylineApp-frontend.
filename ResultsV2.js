/* ResultsV2.js — Skyline AI Results page */
/* v5.4: Category-Based Accordion Modal (7 Categories, 49 Fields) + Credits */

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

  /* ═══════════ STYLES FOR ACCORDION MODAL ═══════════ */
  function injectContractStyles() {
    if (document.getElementById('contractStyles')) return;
    const style = document.createElement('style');
    style.id = 'contractStyles';
    style.textContent = `
      /* Base Modal Styles */
      .company-modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.6); z-index: 9999; display: flex; align-items: center; justify-content: center; padding: 20px; backdrop-filter: blur(4px); animation: fadeIn .2s ease-out; }
      .company-modal-card { background: #fff; border-radius: 16px; width: 100%; max-width: 800px; max-height: 90vh; overflow-y: auto; box-shadow: 0 20px 60px rgba(0,0,0,.3); position: relative; animation: slideUp .3s cubic-bezier(.16,1,.3,1); }
      @media (prefers-color-scheme: dark) { .company-modal-card { background: #1e1e1e; color: #eee; } }
      
      .company-modal-close { position: absolute; top: 16px; right: 16px; background: transparent; border: none; font-size: 24px; cursor: pointer; opacity: .6; transition: opacity .2s; z-index: 10; }
      .company-modal-close:hover { opacity: 1; }
      
      .company-modal-head { padding: 24px 32px 16px; border-bottom: 1px solid rgba(128,128,128,.1); display: flex; gap: 16px; align-items: center; }
      .company-modal-avatar { width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 18px; color: white; flex-shrink: 0; }
      .company-modal-headtext h2 { margin: 0; font-size: 20px; line-height: 1.2; }
      .company-modal-sub { font-size: 13px; opacity: .6; margin-top: 2px; }

      /* Accordion Container */
      .accordion-container { padding: 0 24px 24px; }
      
      /* Individual Section */
      .acc-section { border-bottom: 1px solid rgba(128,128,128,.1); }
      .acc-section:last-child { border-bottom: none; }
      
      .acc-header { 
        display: flex; 
        align-items: center; 
        justify-content: space-between; 
        padding: 16px 0; 
        cursor: pointer; 
        user-select: none;
        transition: background .2s;
      }
      .acc-header:hover { background: rgba(0,223,255,.03); margin: 0 -12px; padding-left: 12px; padding-right: 12px; border-radius: 8px; }
      
      .acc-title-group { display: flex; align-items: center; gap: 10px; }
      .acc-icon { font-size: 18px; width: 24px; text-align: center; }
      .acc-title { font-size: 15px; font-weight: 700; letter-spacing: -.01em; }
      .acc-badge { font-size: 10px; padding: 2px 6px; border-radius: 4px; background: rgba(128,128,128,.1); color: #666; font-weight: 600; }
      
      .acc-chevron { transition: transform .3s cubic-bezier(.16,1,.3,1); opacity: .5; }
      .acc-section.is-open .acc-chevron { transform: rotate(180deg); opacity: 1; }
      
      .acc-body { 
        max-height: 0; 
        overflow: hidden; 
        transition: max-height .4s cubic-bezier(.16,1,.3,1), opacity .3s; 
        opacity: 0;
      }
      .acc-section.is-open .acc-body { 
        max-height: 2000px; /* Large enough to fit content */
        opacity: 1; 
        padding-bottom: 16px;
      }

      /* Field Rows inside Body */
      .field-row { display: grid; grid-template-columns: 140px 1fr; gap: 12px; padding: 8px 0; font-size: 13px; border-bottom: 1px dashed rgba(128,128,128,.05); }
      .field-row:last-child { border-bottom: none; }
      .field-label { font-weight: 600; opacity: .7; text-transform: uppercase; font-size: 11px; letter-spacing: .04em; padding-top: 2px; }
      .field-value { word-break: break-word; line-height: 1.5; }
      .field-value a { color: #00B8D9; text-decoration: none; }
      .field-value a:hover { text-decoration: underline; }
      
      /* Badges & Chips */
      .badge { display: inline-block; font-size: 10px; padding: 2px 6px; border-radius: 4px; font-weight: 600; margin-right: 4px; vertical-align: middle; }
      .badge-green { background: rgba(46,204,113,.15); color: #2ecc71; }
      .badge-blue { background: rgba(0,223,255,.15); color: #00B8D9; }
      .badge-orange { background: rgba(230,126,34,.15); color: #e67e22; }
      .badge-gray { background: rgba(128,128,128,.1); color: #888; }
      
      .chip-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
      .chip { font-size: 11px; padding: 4px 8px; border-radius: 6px; background: rgba(0,223,255,.08); border: 1px solid rgba(0,223,255,.15); color: #00B8D9; }
      
      /* Special Blocks */
      .angle-block { background: rgba(46,204,113,.06); border: 1px solid rgba(46,204,113,.2); border-radius: 8px; padding: 12px; margin-top: 8px; }
      .angle-text { font-size: 14px; line-height: 1.5; font-style: italic; color: #2ecc71; }
      
      .source-url-list { list-style: none; padding: 0; margin: 4px 0 0; font-size: 11px; opacity: .6; }
      .source-url-list li { margin-bottom: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      
      /* Responsive Grid for Enrichment */
      .enrich-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; margin-top: 8px; }
      .enrich-item { background: rgba(128,128,128,.03); padding: 8px; border-radius: 6px; }
      .enrich-label { font-size: 10px; text-transform: uppercase; opacity: .5; margin-bottom: 2px; display: block; }
      .enrich-val { font-size: 12px; word-break: break-all; }

      /* Animations */
      @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }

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

  /* ═══════════ DATA HELPERS ═══════════ */
  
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

    // Enrichment pass-through
    const twitterHandle = c.twitterHandle || ev('twitter_handle') || '';
    const dataCompletenessPct = c.dataCompletenessPct ?? ev('data_completeness_pct') ?? 0;
    const businessType = c.businessType || ev('business_type') || null;
    const metaDesc = c.metaDescription || ev('meta_description') || '';
    const ogTitle = c.ogTitle || ev('og_title') || '';
    const lang = c.language || ev('language') || '';
    const themeColor = c.themeColor || ev('theme_color') || '';
    const favicon = c.faviconUrl || ev('favicon_url') || '';
    const canonical = c.canonicalUrl || ev('canonical_url') || '';
    const desc = c.companyDescription || ev('company_description') || '';
    const evidence = c.icpMatchEvidence || ev('icp_match_evidence') || [];
    const suppSources = c.supportingSources || ev('supporting_sources') || [];
    const resStatus = c.researchStatus || ev('research_status') || '';
    const matchedQuery = c.searchQueryMatched || ev('search_query_matched') || '';
    const emailDomType = c.emailDomainType || ev('email_domain_type') || '';
    const hasPhone = c.hasPhone ?? ev('has_phone') ?? false;
    const hasDm = c.hasDecisionMaker ?? ev('has_decision_maker') ?? false;
    const slCount = c.serviceLineCount ?? ev('service_line_count') ?? 0;
    const kcCount = c.keyClientCount ?? ev('key_client_count') ?? 0;
    const foundedYear = c.foundedYear || mv('founded_year') || '';
    const dmLinkedin = c.decisionMakerLinkedin || mv('decision_maker_linkedin') || '';
    const lastVerified = c.lastVerified || cv('last_verified') || '';
    const sourceUrls = c.sourceUrls || cv('source_urls') || [];
    const whyMatched = c.whyMatched || cv('why_it_matches') || '';
    const emailConfidence = c.emailConfidenceScore || cv('email_confidence_score') || 0;
    const phoneConfidence = c.phoneConfidenceScore || cv('phone_confidence_score') || 0;
    const emailSourceUrl = c.emailSourceUrl || gsrc(contract?.business_email) || cv('email_source_url') || '';
    const phoneSourceUrl = c.phoneSourceUrl || gsrc(contract?.phone_number) || cv('phone_source_url') || '';
    const phoneStatus = c.phoneStatus || cs('phone_number') || '';
    const densityTier = c.densityTier || c.density_tier || null;

    return {
      name, industry, location, city, country, website, email, phone, emailStatus,
      teamRange, dmName, dmTitle, dmProfileUrl, proofTier,
      serviceLines, keyClients, growthSignal, outreachAngle, outreachCites,
      twitterHandle, dataCompletenessPct, businessType, metaDesc, ogTitle, lang, themeColor, favicon, canonical, desc, evidence, suppSources, resStatus, matchedQuery, emailDomType, hasPhone, hasDm, slCount, kcCount, foundedYear, dmLinkedin, lastVerified, sourceUrls, whyMatched, emailConfidence, phoneConfidence, emailSourceUrl, phoneSourceUrl, phoneStatus, densityTier
    };
  }

  function gsrc(field) { return field?.source_url ?? null; }

  /* ═══════════ RENDER HELPERS ═══════════ */

  function renderFieldRow(label, value, type = 'text') {
    if (value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length)) return '';
    
    let displayVal = '';
    if (type === 'url' && value.startsWith('http')) {
      displayVal = `<a href="${esc(value)}" target="_blank" rel="noopener">${esc(value.replace(/^https?:\/\//, '').substring(0, 40))}...</a>`;
    } else if (type === 'chips' && Array.isArray(value)) {
      displayVal = `<div class="chip-list">${value.map(v => `<span class="chip">${esc(String(v))}</span>`).join('')}</div>`;
    } else if (type === 'list' && Array.isArray(value)) {
      displayVal = `<ul class="source-url-list">${value.map(u => `<li>${esc(String(u))}</li>`).join('')}</ul>`;
    } else if (type === 'badge') {
      const colors = { verified: 'green', named_verified: 'green', role_based: 'orange', derived: 'blue', not_found: 'gray' };
      const color = colors[value] || 'gray';
      displayVal = `<span class="badge badge-${color}">${esc(value)}</span>`;
    } else if (type === 'percent') {
      displayVal = `${Math.round(Number(value) * 100)}%`;
    } else if (type === 'bool') {
      displayVal = value ? '<span class="badge badge-green">Yes</span>' : '<span class="badge badge-gray">No</span>';
    } else {
      displayVal = esc(String(value));
    }

    return `<div class="field-row"><div class="field-label">${esc(label)}</div><div class="field-value">${displayVal}</div></div>`;
  }

  function renderAccordionSection(id, title, icon, isOpenDefault, contentHtml, fieldCount) {
    const openClass = isOpenDefault ? 'is-open' : '';
    return `
      <div class="acc-section ${openClass}" id="acc-${id}">
        <div class="acc-header" onclick="window.toggleAcc('${id}')">
          <div class="acc-title-group">
            <span class="acc-icon">${icon}</span>
            <span class="acc-title">${esc(title)}</span>
            <span class="acc-badge">${fieldCount} fields</span>
          </div>
          <svg class="acc-chevron" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </div>
        <div class="acc-body">
          ${contentHtml}
        </div>
      </div>
    `;
  }

  window.toggleAcc = function(id) {
    const section = document.getElementById(`acc-${id}`);
    if (section) section.classList.toggle('is-open');
  };

  /* ═══════════ MAIN MODAL BUILDER ═══════════ */
  function openModal(company) {
    injectContractStyles();
    const d = getDisplayValues(company);
    
    // Build Content for Each Category
    
    // 1. Identity & Firmographics (7 Fields)
    const cat1Content = [
      renderFieldRow('Company Name', d.name),
      renderFieldRow('Industry', d.industry),
      renderFieldRow('Location', d.location),
      renderFieldRow('Website', d.website, 'url'),
      renderFieldRow('Domain', d.website?.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]),
      renderFieldRow('Business Type', d.businessType),
      renderFieldRow('Founded Year', d.foundedYear)
    ].join('');

    // 2. Offering & Social Proof (8 Fields)
    const cat2Content = [
      renderFieldRow('Services', d.serviceLines, 'chips'),
      renderFieldRow('Key Clients', d.keyClients.map(c => typeof c === 'object' ? c.name : c), 'chips'),
      renderFieldRow('Growth Signal', d.growthSignal ? `${d.growthSignal.signal_type}: ${d.growthSignal.summary}` : ''),
      renderFieldRow('Service Count', d.slCount),
      renderFieldRow('Client Count', d.kcCount),
      renderFieldRow('Team Size', d.teamRange),
      renderFieldRow('ICP Evidence', Array.isArray(d.evidence) ? d.evidence.join('; ') : d.evidence)
    ].join('');

    // 3. Decision-Maker Intel (6 Fields)
    const cat3Content = [
      renderFieldRow('DM Name', d.dmName),
      renderFieldRow('DM Title', d.dmTitle),
      renderFieldRow('Seniority', d.proofTier ? 'High Confidence' : 'Standard'), 
      renderFieldRow('Profile URL', d.dmProfileUrl, 'url'),
      renderFieldRow('Proof Tier', d.proofTier, 'badge'),
      renderFieldRow('LinkedIn Direct', d.dmLinkedin, 'url')
    ].join('');

    // 4. Contact Channels (8 Fields)
    const cat4Content = [
      renderFieldRow('Email', d.email),
      renderFieldRow('Email Status', d.emailStatus, 'badge'),
      renderFieldRow('Email Confidence', d.emailConfidence, 'percent'),
      renderFieldRow('Email Source', d.emailSourceUrl, 'url'),
      renderFieldRow('Phone', d.phone),
      renderFieldRow('Phone Status', d.phoneStatus, 'badge'),
      renderFieldRow('Phone Confidence', d.phoneConfidence, 'percent'),
      renderFieldRow('Phone Source', d.phoneSourceUrl, 'url')
    ].join('');

    // 5. Outreach Assets (4 Fields)
    const cat5Content = `
      <div class="angle-block">
        <div class="field-label" style="margin-bottom:4px;">Outreach Angle</div>
        <div class="angle-text">${esc(d.outreachAngle || 'Not generated')}</div>
      </div>
      ${renderFieldRow('Why It Matches', d.whyMatched)}
      ${renderFieldRow('Meta Description', d.metaDesc)}
      ${renderFieldRow('OG Title', d.ogTitle)}
    `;

    // 6. Technical & Brand Signals (10 Fields)
    const cat6Items = [
      { l: 'Twitter Handle', v: d.twitterHandle },
      { l: 'Language', v: d.lang },
      { l: 'Brand Color', v: d.themeColor ? `<span style="display:inline-block;width:10px;height:10px;background:${esc(d.themeColor)};border-radius:2px;margin-right:4px;"></span>${esc(d.themeColor)}` : '' },
      { l: 'Favicon', v: d.favicon ? `<img src="${esc(d.favicon)}" width="16" height="16" style="vertical-align:middle;">` : '' },
      { l: 'Canonical URL', v: d.canonical },
      { l: 'Company Desc', v: d.desc },
      { l: 'Supporting Srcs', v: d.suppSources.length },
      { l: 'Research Status', v: d.resStatus },
      { l: 'Query Matched', v: d.matchedQuery },
      { l: 'Email Domain Type', v: d.emailDomType }
    ];
    const cat6Content = `<div class="enrich-grid">${cat6Items.map(item => item.v ? `<div class="enrich-item"><span class="enrich-label">${item.l}</span><span class="enrich-val">${item.v}</span></div>` : '').join('')}</div>`;

    // 7. System Health & Status (6 Fields)
    const cat7Content = [
      renderFieldRow('Last Verified', d.lastVerified),
      renderFieldRow('Source URLs', d.sourceUrls, 'list'),
      renderFieldRow('Completeness', d.dataCompletenessPct, 'percent'),
      renderFieldRow('Has Phone?', d.hasPhone, 'bool'),
      renderFieldRow('Has DM?', d.hasDm, 'bool'),
      renderFieldRow('Density Tier', d.densityTier || 'N/A')
    ].join('');

    // Assemble Full HTML
    const html = `
      <div class="company-modal-overlay" id="companyModalOverlay">
        <div class="company-modal-card">
          <button class="company-modal-close" onclick="document.getElementById('companyModalOverlay').remove()">×</button>
          
          <!-- Header -->
          <div class="company-modal-head">
            <div class="company-modal-avatar ${gradClass(d.name)}">${esc(initials(d.name))}</div>
            <div class="company-modal-headtext">
              <h2>${esc(d.name)}</h2>
              <div class="company-modal-sub">${esc(d.website || '')}</div>
            </div>
          </div>

          <!-- Accordion Body -->
          <div class="accordion-container">
            ${renderAccordionSection('identity', 'Identity & Firmographics', '🏢', true, cat1Content, 7)}
            ${renderAccordionSection('offering', 'Offering & Social Proof', '🤝', true, cat2Content, 8)}
            ${renderAccordionSection('dm', 'Decision-Maker Intel', '👤', true, cat3Content, 6)}
            ${renderAccordionSection('contact', 'Contact Channels', '📞', true, cat4Content, 8)}
            ${renderAccordionSection('outreach', 'Outreach Assets', '✍️', true, cat5Content, 4)}
            ${renderAccordionSection('tech', 'Technical & Brand Signals', '⚙️', false, cat6Content, 10)}
            ${renderAccordionSection('health', 'System Health & Status', '📊', false, cat7Content, 6)}
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);
    
    // Close on outside click
    const overlay = document.getElementById('companyModalOverlay');
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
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

    if (status === 'completed' && delivered >= requested) return '';
    if (delivered >= requested) return '';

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

  /* ═══════════ CREDIT-BASED USAGE DISPLAY ═══════════ */
  function renderUsage(usage) {
    if (!el.usagePill || !el.usageCount || !usage) return;
    
    const limit = Number(usage.creditLimit || 0);
    const used = Number(usage.creditsUsed || 0);
    const bonus = Number(usage.bonusCredits || 0);
    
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

  /* ═══════════ CARD RENDERER (LIST VIEW) ═══════════ */
  function cardHTML(company, isNew) {
    injectContractStyles();
    const d = getDisplayValues(company);
    const cid = companyId(company);
    const isSaved = savedIds.has(cid);

    let emailBadge = '';
    if (d.email) {
      if (d.emailStatus === 'named_verified') emailBadge = '<span class="badge badge-green">Named</span>';
      else if (d.emailStatus === 'role_based') emailBadge = '<span class="badge badge-orange">Role</span>';
    }

    let densityBadge = '';
    if (d.densityTier?.tier) {
      const cls = d.densityTier.tier === 'dense' ? 'badge-green' : d.densityTier.tier === 'medium' ? 'badge-blue' : 'badge-orange';
      densityBadge = `<span class="badge ${cls}">${esc(d.densityTier.label || d.densityTier.tier)}</span>`;
    }

    let growthPill = '';
    if (d.growthSignal?.signal_type) {
      const icons = { hiring: '👥', funding: '💰', expansion: '🏢', launch: '🚀', client_win: '🤝' };
      const labels = { hiring: 'Hiring', funding: 'Funded', expansion: 'Expanding', launch: 'Launched', client_win: 'New Client' };
      growthPill = `<span class="chip">${icons[d.growthSignal.signal_type]} ${labels[d.growthSignal.signal_type]}</span>`;
    }

    const angleHint = d.outreachAngle ? `<span class="badge badge-green">✦ Angle ready</span>` : '';

    const serviceLine = d.serviceLines.length
      ? `<span style="font-size:11px;opacity:.7;display:block;margin-top:4px;">${esc(d.serviceLines.slice(0, 3).join(' · '))}${d.serviceLines.length > 3 ? ' +' + (d.serviceLines.length - 3) : ''}</span>`
      : '';

    const dmLine = d.dmName ? `<span style="font-size:12px;opacity:.8;display:block;margin-top:2px;">${esc(d.dmName)}${d.dmTitle ? ' · ' + esc(d.dmTitle) : ''}</span>` : '';

    let qualityDot = '';
    if (d.dataCompletenessPct > 0) {
      const qClass = d.dataCompletenessPct >= 80 ? 'badge-green' : d.dataCompletenessPct >= 50 ? 'badge-orange' : 'badge-gray';
      qualityDot = `<span class="badge ${qClass}" title="${d.dataCompletenessPct}% complete">${d.dataCompletenessPct}%</span>`;
    }

    return `<article class="company" data-cid="${esc(cid)}" style="padding:16px; border:1px solid rgba(128,128,128,.1); border-radius:12px; margin-bottom:12px; background:#fff; transition:box-shadow .2s;">
      <div style="display:flex; gap:12px; align-items:flex-start;">
        <div class="company-logo ${gradClass(d.name)}" style="width:40px; height:40px; border-radius:8px; display:flex; align-items:center; justify-content:center; color:white; font-weight:bold; flex-shrink:0;">${esc(initials(d.name))}</div>
        <div style="flex:1;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h3 style="margin:0; font-size:16px; font-weight:700;">${esc(d.name)} ${isNew ? '<span class="badge badge-blue">NEW</span>' : ''} ${densityBadge} ${qualityDot}</h3>
            <button class="save-btn${isSaved ? ' is-saved' : ''}" type="button" data-save-btn data-cid="${esc(cid)}" style="background:none; border:none; cursor:pointer; color:#666;">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
            </button>
          </div>
          <div style="font-size:13px; opacity:.7; margin-top:4px;">${esc(d.industry)} · ${esc(d.location)}</div>
          ${dmLine}
          ${serviceLine}
          <div style="margin-top:8px; display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            ${d.email ? `<span style="font-size:12px; background:rgba(0,223,255,.1); padding:2px 6px; border-radius:4px;">${esc(d.email)} ${emailBadge}</span>` : ''}
            ${growthPill}
            ${angleHint}
          </div>
        </div>
      </div>
      <div style="margin-top:12px; display:flex; gap:8px;">
        <button class="action-btn view-details-btn" type="button" style="flex:1; padding:8px; background:transparent; border:1px solid rgba(128,128,128,.2); border-radius:6px; cursor:pointer; font-size:13px;">View Details</button>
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

  /* ═══════════ LIST MANAGEMENT LOGIC ═══════════ */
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
      const saveBtn = event.target.closest('[data-save-btn]');
      if (saveBtn) { event.stopPropagation(); if (company) toggleSave(company); return; }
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

  if (el.loadMoreBtn) el.loadMoreBtn.addEventListener('click', loadMoreB);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
