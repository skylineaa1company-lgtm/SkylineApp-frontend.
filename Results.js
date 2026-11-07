/* Results.js — Skyline AI Results page
 *
 * Area A (#placeholder): fresh pipeline results, only when ?new=1 was present.
 * Area B (#recentList): flat list of ALL saved companies across all leads.
 *   - Each row shows square avatar (gradient by company name hash) + name + preview.
 *   - Click row → full-screen modal with all 5 fields.
 *   - Skeleton shown while /api/leads is fetching.
 *
 * Pipeline runs ONLY on ?new=1. Refresh / direct load / recent-card click
 * never re-runs the pipeline.
 */

(() => {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const BACKEND_ENABLED = true;
  const AVATAR_PALETTE_SIZE = 41;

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

  /* ---------- helpers ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[ch]));
  const initials = n => String(n).trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';

  /* ---------- avatar gradient hash ---------- */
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
    const industry = c.industry || c.sector || '';
    const location = c.location || c.city || '';
    const desc     = c.companyInformation || c.description || 'No description available.';
    const size     = c.size || c.employeeCount || '';
    const domain   = c.domain || '';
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
            ${location ? `<span class="meta">${esc(location)}</span>` : ''}
            ${domain ? `<span class="meta">${esc(domain)}</span>` : ''}
          </div>
          <p class="company-desc">${esc(desc)}</p>
          <div class="company-foot">
            ${size ? `<span class="company-size">${esc(String(size))}</span>` : ''}
            ${email ? `<span class="company-size${predicted ? ' is-predicted' : ''}">${esc(email)}${predicted ? ' (predicted)' : ''}</span>` : ''}
          </div>
        </div>
      </article>
    `;
  }

  /* ---------- /api/leads ---------- */
  async function fetchLeads() {
    if (!BACKEND_ENABLED) return [];
    try {
      const res = await fetch(`${API_BASE}/api/leads`, { credentials: 'include' });
      if (!res.ok) throw new Error('leads fetch failed');
      const data = await res.json();
      return Array.isArray(data?.leads) ? data.leads : [];
    } catch (err) {
      console.warn('[Results] /api/leads error:', err);
      return null;
    }
  }

  /* ---------- Area B: flat company list (one row per company) ---------- */
  function previewText(text, max = 110) {
    const s = String(text || '').trim();
    if (!s) return '';
    if (s.length <= max) return s;
    return s.slice(0, max).trimEnd() + '…';
  }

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

    const rows = [];
    leads.forEach(lead => {
      const companies = Array.isArray(lead.companies) ? lead.companies : [];
      companies.forEach(company => {
        rows.push({
          company,
          query: lead.query || '',
          leadId: lead.id || '',
        });
      });
    });

    if (rows.length === 0) {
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

    el.recentList.innerHTML = rows.map((r, i) => savedCompanyRow(r, i)).join('');

    el.recentList.querySelectorAll('.saved-company-row').forEach(node => {
      node.addEventListener('click', () => {
        const idx = parseInt(node.dataset.idx, 10);
        if (!isNaN(idx) && rows[idx]) openCompanyModal(rows[idx]);
      });
    });
  }

  function savedCompanyRow(r, idx) {
    const c = r.company;
    const name = c.companyName || c.name || 'Unknown company';
    const shortDesc = previewText(c.companyInformation || c.description || '', 110);
    const gradCls = avatarGradientClass(name);

    return `
      <article class="saved-company-row" data-idx="${idx}" role="button" tabindex="0">
        <div class="saved-company-avatar ${gradCls}">${esc(initials(name))}</div>
        <div class="saved-company-body">
          <div class="saved-company-name">${esc(name)}</div>
          ${shortDesc ? `<div class="saved-company-preview">${esc(shortDesc)}</div>` : ''}
          ${r.query ? `<div class="saved-company-query">${esc(r.query)}</div>` : ''}
        </div>
        <span class="saved-company-open" aria-hidden="true">›</span>
      </article>
    `;
  }

  /* ---------- full-screen modal ---------- */
  function openCompanyModal(r) {
    const c = r.company;
    const name = c.companyName || c.name || 'Unknown company';
    const desc = c.companyInformation || c.description || 'No description available.';
    const email = c.email || '';
    const emailStatus = c.emailStatus || '';
    const phone = c.phoneNumber || '';
    const domain = c.domain || '';
    const query = r.query || '';
    const gradCls = avatarGradientClass(name);

    const emailBadge = !email ? 'Not found'
      : emailStatus === 'predicted' ? 'Predicted'
      : emailStatus === 'verified' ? 'Verified'
      : '';

    const domainLink = domain
      ? `<a href="${esc(domain.startsWith('http') ? domain : 'https://' + domain)}" target="_blank" rel="noopener">${esc(domain)}</a>`
      : '<span class="modal-muted">Not found</span>';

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
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);
    const overlay = document.getElementById('companyModalOverlay');
    const close = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    overlay.querySelector('.company-modal-close').addEventListener('click', close);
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
    const leads = await fetchLeads();
    currentLeads = leads || [];
    renderLeadsIntoAreaB(leads);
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

    showRecentSkeleton();
    const leadsPromise = fetchLeads();

    renderQueryLine(q ? { q } : null);

    if (!q) {
      // ✅ NEW EMPTY STATE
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

      const leads = await leadsPromise;
      currentLeads = leads || [];
      renderLeadsIntoAreaB(leads);
      return;
    }

    currentParams = { q };

    if (!isNew) {
      showAreaAIdle();
      const leads = await leadsPromise;
      currentLeads = leads || [];
      renderLeadsIntoAreaB(leads);
      return;
    }

    const leads = await leadsPromise;
    currentLeads = leads || [];
    renderLeadsIntoAreaB(leads);
    startResearch(currentParams);
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
