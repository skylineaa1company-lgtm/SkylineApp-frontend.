/* Results.js — Skyline AI Results page */
(() => {
  'use strict';
  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const PAGE_SIZE = 10;
  const AVATAR_PALETTE_SIZE = 41;

  const el = {
    thinkingCard: document.getElementById('thinkingCard'),
    freshPlaceholder: document.getElementById('freshResultsPlaceholder'),
    resultsList: document.getElementById('resultsList'),
    loadMoreContainer: document.getElementById('loadMoreContainer'),
    loadMoreBtn: document.getElementById('loadMoreBtn'),
    paginationCounter: document.getElementById('paginationCounter'),
    failedCard: document.getElementById('failedCard'),
    failedText: document.getElementById('failedText'),
    retryBtn: document.getElementById('retryBtn'),
    recentList: document.getElementById('recentList'),
    queryLine: document.getElementById('queryLine'),
  };

  let allFreshCompanies = []; 
  let visibleCount = 0;       
  let savedCompanyIds = new Set();

  /* ---------- Helpers & Normalization ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const initials = n => String(n).trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';
  
  const avatarGradientClass = (name) => {
    const s = String(name || '').trim() || '?';
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return `avatar-g${(h % AVATAR_PALETTE_SIZE) + 1}`;
  };

  function normalizeCompany(company) {
    if (!company || typeof company !== 'object') return null;
    const name = company.company_name || company.companyName || company.name || 'Unknown company';
    const website = company.official_website || company.officialWebsite || company.website || company.domain || '';
    const email = company.business_email || company.businessEmail || company.email || '';
    const phone = company.phone || company.phoneNumber || company.phone_number || '';
    const employeeCount = company.employee_count || company.employeeCount || company.companySize || company.size || '';
    const whyItMatches = company.why_it_matches || company.whyItMatches || company.whyMatched || '';
    const sourceUrls = company.supporting_urls || company.supportingUrls || company.sourceUrls || [];
    const location = company.location || [company.city, company.country].filter(Boolean).join(', ');

    return {
      companyName: name, name, officialWebsite: website, domain: website,
      companyInformation: company.description || company.companyInformation || 'No description available.',
      description: company.description || company.companyInformation || 'No description available.',
      industry: company.industry || '', location, city: company.city || '', country: company.country || '',
      email, emailStatus: company.emailStatus || (email && email !== 'Not publicly available' ? 'verified' : ''),
      phoneNumber: phone, companySize: employeeCount, size: employeeCount,
      whyMatched: whyItMatches, sourceUrls: Array.isArray(sourceUrls) ? sourceUrls : [],
      lastVerified: company.last_verified || company.lastVerified || ''
    };
  }

  function extractCompanies(payload) {
    if (!payload) return [];
    const candidates = [
      payload.companies, payload.final_companies, payload.finalCompanies,
      payload.deliveryResult?.final_companies, payload.deliveryResult?.companies
    ];
    for (const candidate of candidates) {
      if (Array.isArray(candidate) && candidate.length > 0) {
        return candidate.map(normalizeCompany).filter(Boolean);
      }
    }
    return [];
  }

  function readParamsFromURL() {
    const p = new URLSearchParams(location.search);
    const q = (p.get('q') || '').trim();
    if (!q) return { q: null };
    return { q };
  }

  /* ---------- UI States ---------- */
  function showThinking() {
    if(el.thinkingCard) el.thinkingCard.hidden = false;
    if(el.freshPlaceholder) el.freshPlaceholder.hidden = false;
    if(el.resultsList) el.resultsList.hidden = true;
    if(el.loadMoreContainer) el.loadMoreContainer.hidden = true;
    if(el.failedCard) el.failedCard.hidden = true;
  }

  function showError(msg) {
    if(el.thinkingCard) el.thinkingCard.hidden = true;
    if(el.freshPlaceholder) el.freshPlaceholder.hidden = true;
    if(el.resultsList) el.resultsList.hidden = true;
    if(el.loadMoreContainer) el.loadMoreContainer.hidden = true;
    if(el.failedCard) {
      el.failedCard.hidden = false;
      if(el.failedText) el.failedText.textContent = msg || 'An error occurred';
    }
  }

  function renderResults(companies) {
    if(el.thinkingCard) el.thinkingCard.hidden = true;
    if(el.freshPlaceholder) el.freshPlaceholder.hidden = true;
    if(el.failedCard) el.failedCard.hidden = true;
    
    if (!companies || companies.length === 0) {
      if(el.resultsList) el.resultsList.hidden = true;
      return;
    }

    // ✅ STRICT RESET
    allFreshCompanies = companies;
    visibleCount = 0;
    el.resultsList.innerHTML = ''; 
    el.resultsList.hidden = false;
    
    loadNextBatch();
  }

  /* ---------- Renderers ---------- */
  
  function createCompanyCard(c) {
    const name = c.companyName || c.name || 'Unknown Company';
    const industry = c.industry || '';
    const location = c.location || '';
    const desc = c.companyInformation || c.description || 'No description available.';
    const size = c.companySize || c.size || '';
    const email = c.email || '';
    const predicted = c.emailStatus === 'predicted';
    const grad = avatarGradientClass(name);

    return `<article class="company">
      <div class="company-logo ${grad}">${esc(initials(name))}</div>
      <div class="company-body">
        <h3 class="company-name">${esc(name)}</h3>
        <div class="company-meta">
          ${industry ? `<span class="meta">${esc(industry)}</span>` : ''}
          ${location ? `<span class="meta meta-with-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>${esc(location)}</span>` : ''}
          ${size ? `<span class="meta">${esc(size)}</span>` : ''}
        </div>
        <p class="company-desc">${esc(desc)}</p>
        <div class="company-foot">
          ${email ? `<span class="company-size${predicted ? ' is-predicted' : ''}">${esc(email)}${predicted ? ' (predicted)' : ''}</span>` : ''}
          <button class="view-details-btn" type="button">View details</button>
        </div>
      </div>
    </article>`;
  }

  function renderHistoryRow(lead, idx) {
    if (!lead || !lead.companies || lead.companies.length === 0) return '';
    const c = lead.companies[0]; 
    const name = c.companyName || c.name || 'Unknown Company';
    const location = c.location || '';
    const gradCls = avatarGradientClass(name);
    
    return `
      <article class="saved-company-row" data-idx="${idx}">
        <div class="saved-company-top">
          <div class="saved-company-avatar ${gradCls}">${esc(initials(name))}</div>
          <div class="saved-company-body">
            <div class="saved-company-name">${esc(name)}</div>
            ${lead.query ? `<div class="saved-company-query">${esc(lead.query)}</div>` : ''}
            ${location ? `<div class="saved-company-location"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>${esc(location)}</div>` : ''}
          </div>
        </div>
        <div class="company-action-bar">
          <button class="action-btn action-open" type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            Open results
          </button>
        </div>
      </article>`;
  }

  /* ---------- Pagination Logic ---------- */

  function updatePaginationUI() {
    if (!el.loadMoreContainer || !el.paginationCounter) return;
    const total = allFreshCompanies.length;
    if (visibleCount >= total) {
      el.loadMoreContainer.hidden = true;
    } else {
      el.loadMoreContainer.hidden = false;
      el.paginationCounter.innerHTML = `Showing <strong>${visibleCount}</strong> of <strong>${total}</strong>`;
    }
  }

  function loadNextBatch() {
    if (!allFreshCompanies.length) return;
    
    // ✅ STRICT SLICE
    const nextBatch = allFreshCompanies.slice(visibleCount, visibleCount + PAGE_SIZE);
    visibleCount += nextBatch.length;
    
    el.resultsList.insertAdjacentHTML('beforeend', nextBatch.map(c => createCompanyCard(c)).join(''));
    
    // Attach listeners
    el.resultsList.querySelectorAll('.view-details-btn:not([data-attached])').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const card = e.target.closest('.company');
        const index = Array.from(el.resultsList.children).indexOf(card);
        if (allFreshCompanies[index]) openCompanyModal(allFreshCompanies[index]);
      });
      btn.dataset.attached = 'true';
    });

    updatePaginationUI();
  }

  /* ---------- Modal Logic ---------- */
  function openCompanyModal(c) {
    const name = c.companyName || c.name || 'Unknown Company';
    const desc = c.companyInformation || c.description || 'No description available.';
    const industry = c.industry || 'Not found';
    const location = c.location || 'Not found';
    const size = c.companySize || 'Not found';
    const email = c.email || 'Not found';
    const phone = c.phoneNumber || 'Not found';
    const website = c.officialWebsite || c.domain || 'Not found';
    const whyMatched = c.whyMatched || '';
    const sourceUrls = Array.isArray(c.sourceUrls) ? c.sourceUrls : [];
    
    let sourceHtml = '<span class="modal-muted">No sources available</span>';
    if (sourceUrls.length > 0) {
      sourceHtml = `<ul class="modal-source-list">${sourceUrls.map(u => `<li><a href="${esc(u)}" target="_blank">${esc(u)}</a></li>`).join('')}</ul>`;
    }

    const html = `
      <div class="company-modal-overlay" id="companyModalOverlay">
        <div class="company-modal-card" role="dialog" aria-modal="true">
          <button class="company-modal-close" type="button" aria-label="Close">&times;</button>
          <div class="company-modal-head">
            <div class="company-modal-avatar ${avatarGradientClass(name)}">${esc(initials(name))}</div>
            <div class="company-modal-headtext"><h2>${esc(name)}</h2></div>
          </div>
          <div class="company-modal-section"><div class="company-modal-label">Description</div><p class="company-modal-desc">${esc(desc)}</p></div>
          ${whyMatched ? `<div class="company-modal-section"><div class="company-modal-label">Why it matched</div><p class="company-modal-desc">${esc(whyMatched)}</p></div>` : ''}
          <div class="company-modal-grid">
            <div class="company-modal-section"><div class="company-modal-label">Industry</div><div class="company-modal-value">${esc(industry)}</div></div>
            <div class="company-modal-section"><div class="company-modal-label">Location</div><div class="company-modal-value">${esc(location)}</div></div>
            <div class="company-modal-section"><div class="company-modal-label">Size</div><div class="company-modal-value">${esc(size)}</div></div>
            <div class="company-modal-section"><div class="company-modal-label">Email</div><div class="company-modal-value">${esc(email)}</div></div>
            <div class="company-modal-section"><div class="company-modal-label">Phone</div><div class="company-modal-value">${esc(phone)}</div></div>
            <div class="company-modal-section"><div class="company-modal-label">Website</div><div class="company-modal-value"><a href="${esc(website.startsWith('http') ? website : 'https://' + website)}" target="_blank">${esc(website)}</a></div></div>
          </div>
          <div class="company-modal-section"><div class="company-modal-label">Source URLs</div><div class="company-modal-value">${sourceHtml}</div></div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', html);
    const overlay = document.getElementById('companyModalOverlay');
    const close = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    overlay.querySelector('.company-modal-close').addEventListener('click', close);
  }

  /* ---------- Core Logic ---------- */

  async function fetchAndRenderAll(q) {
    try {
      const res = await fetch(`${API_BASE}/api/leads`, { credentials: 'include' });
      if (!res.ok) throw new Error('Fetch failed');
      const data = await res.json();
      const leads = Array.isArray(data?.leads) ? data.leads : [];
      
      // Render History (Area B)
      if (el.recentList) {
        el.recentList.innerHTML = leads.length ? leads.map((l, i) => renderHistoryRow(l, i)).join('') : `<div class="recent-empty"><span>No saved companies yet.</span></div>`;
      }

      // Check for Fresh Results (Area A)
      if (q) {
        const match = leads.find(l => l.query === q);
        if (match && match.companies && match.companies.length > 0) {
          renderResults(match.companies);
          return true;
        }
      }
      return false;
    } catch (err) {
      console.error(err);
      return false;
    }
  }

  async function streamSearch(q) {
    const res = await fetch(`${API_BASE}/api/search/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
      credentials: 'include',
      body: JSON.stringify({ q })
    });

    if (!res.ok) throw new Error('Stream failed');
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n\n')) !== -1) {
        const frame = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        let event = 'message', data = [];
        frame.split('\n').forEach(l => {
          if (l.startsWith('event:')) event = l.slice(6).trim();
          else if (l.startsWith('data:')) data.push(l.slice(5).trim());
        });

        if (event === 'research_completed') {
          await fetchAndRenderAll(q); // Re-fetch to get the saved data
          return;
        }
        if (event === 'error') {
          try { showError(JSON.parse(data.join('\n')).message); } catch(e) {}
          return;
        }
      }
    }
    showError('Connection closed.');
  }

  /* ---------- Boot ---------- */
  async function boot() {
    const { q } = readParamsFromURL();
    if (el.queryLine && q) el.queryLine.textContent = q;

    // 1. Try to load from DB first
    const hasData = await fetchAndRenderAll(q);

    if (q && !hasData) {
      // 2. If no data in DB, start search
      showThinking();
      try { await streamSearch(q); } catch (err) { showError('Network error.'); }
    } else if (!q) {
      // 3. If no query, hide top area
      if(el.thinkingCard) el.thinkingCard.hidden = true;
      if(el.freshPlaceholder) el.freshPlaceholder.hidden = true;
      if(el.resultsList) el.resultsList.hidden = true;
    }
  }

  if (el.loadMoreBtn) el.loadMoreBtn.addEventListener('click', loadNextBatch);
  if (el.retryBtn) el.retryBtn.addEventListener('click', () => boot());
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
