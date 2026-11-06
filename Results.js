/* Results.js — Skyline AI Results page
 *
 * Two result areas:
 *   Area A — #placeholder region: shows ONLY the fresh companies from the
 *            pipeline run triggered by a Find click on Home.
 *   Area B — #recentList region: always shows saved leads from /api/leads,
 *            with a skeleton while loading.
 *
 * Research pipeline runs ONLY when ?new=1 is present in the URL. That param
 * is stripped immediately via history.replaceState so a refresh never
 * re-triggers the pipeline.
 */

(() => {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const BACKEND_ENABLED = true;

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

  /* ---------- helpers ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[ch]));
  const initials = n => String(n).trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';

  /* ---------- URL parsing ---------- */
  // Read ?q, ?new. Then strip ?new via replaceState so refresh won't
  // re-trigger the pipeline.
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

  /* ---------- skeleton for Area B ---------- */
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

  /* ---------- view transitions ---------- */
  // Area A: #placeholder (or fresh companies after a run)
  // Area B: #recentList (saved leads)
  function showResearching() {
    el.researchCard.hidden = false;
    el.failedCard.hidden   = true;
    // Area A keeps the dashed placeholder while pipeline runs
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
      // No results: keep calm placeholder saying nothing was found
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
    el.placeholder.hidden  = true;   // no active research → Area A stays empty
  }

  function showFailed() {
    el.researchCard.hidden = true;
    el.resultsList.hidden  = true;
    el.placeholder.hidden  = true;
    el.failedCard.hidden   = false;
  }

  /* ---------- query line ---------- */
  function renderQueryLine(params) {
    el.queryLine.textContent = params && params.q ? params.q : 'No search yet';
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

  /* ---------- company card ---------- */
  function companyCard(c) {
    const name     = c.companyName || c.name || 'Unknown company';
    const industry = c.industry || c.sector || '';
    const location = c.location || c.city || '';
    const desc     = c.companyInformation || c.description || 'No description available.';
    const size     = c.size || c.employeeCount || '';
    const domain   = c.domain || '';
    const email    = c.email || '';
    const predicted = c.emailStatus === 'predicted';

    return `
      <article class="company">
        <div class="company-logo">${esc(initials(name))}</div>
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

  function renderLeadsIntoAreaB(leads) {
    if (leads === null) {
      el.recentList.innerHTML = `
        <div class="recent-empty">
          <span class="re-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5">
              <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
            </svg>
          </span>
          <span>Could not load saved leads.</span>
        </div>
      `;
      return;
    }
    if (leads.length === 0) {
      el.recentList.innerHTML = `
        <div class="recent-empty">
          <span class="re-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5">
              <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
            </svg>
          </span>
          <span>No previous research yet. Start a search from the Home page.</span>
        </div>
      `;
      return;
    }
    el.recentList.innerHTML = leads.slice(0, 20).map(r => {
      const q = r.query || 'Untitled search';
      const count = Array.isArray(r.companies) ? r.companies.length : null;
      const date = r.createdAt;
      const dateStr = date ? new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
      const target = `Results.html?${new URLSearchParams({ q })}`;
      return `
        <article class="recent-card">
          <div class="recent-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6">
              <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
            </svg>
          </div>
          <div class="recent-body">
            <div class="recent-q">${esc(q)}</div>
            <div class="recent-meta">
              ${count != null ? `<span class="re-meta">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 6h10M8 12h10M8 18h10M4 6h.01M4 12h.01M4 18h.01"/></svg>
                ${esc(String(count))} companies</span>` : ''}
              ${dateStr ? `<span class="re-meta">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/></svg>
                ${esc(dateStr)}</span>` : ''}
            </div>
          </div>
          <a class="recent-open" href="${target}">
            Open results
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 6l6 6-6 6"/></svg>
          </a>
        </article>
      `;
    }).join('');
  }

  /* ---------- SSE pipeline (only runs when ?new=1 was present) ---------- */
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
    // Area A: show fresh companies from this run
    setTimeout(() => showAreaAComplete(companies), 500);
    // Area B: re-fetch so the just-finished run also lands in saved list
    const leads = await fetchLeads();
    renderLeadsIntoAreaB(leads);
  }

  /* ---------- retry ---------- */
  el.retryBtn.addEventListener('click', () => {
    // Retry re-runs the pipeline regardless of ?new — user explicitly asked
    if (currentParams) startResearch(currentParams);
    else location.href = 'Home.html';
  });

  /* ---------- boot ---------- */
  async function boot() {
    const { q, isNew } = readParamsFromURL();

    // 1. Always strip ?new immediately so refresh won't re-trigger pipeline
    if (isNew) stripNewParam();

    // 2. Area B: show skeleton immediately, then fetch leads in background
    showRecentSkeleton();
    const leadsPromise = fetchLeads();

    // 3. Query line
    renderQueryLine(q ? { q } : null);

    // 4. If no query at all → idle, only Area B
    if (!q) {
      showAreaAIdle();
      const leads = await leadsPromise;
      renderLeadsIntoAreaB(leads);
      return;
    }

    currentParams = { q };

    // 5. If not a fresh Find click → NO pipeline. Just load leads into Area B.
    //    Area A stays empty.
    if (!isNew) {
      showAreaAIdle();
      const leads = await leadsPromise;
      renderLeadsIntoAreaB(leads);
      return;
    }

    // 6. Fresh Find click → pipeline starts
    const leads = await leadsPromise;
    renderLeadsIntoAreaB(leads);
    startResearch(currentParams);
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
