/* Results.js — Skyline AI Results page
 * BACKEND_ENABLED = true → SSE from /api/search/stream drives the timeline.
 * Only RESEARCHING state shows the 5-stage research card.
 * COMPLETE state renders companies into the #recentList area.
 */

(() => {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  const STATE_KEY = 'skyline_results_state_v5';
  const BACKEND_ENABLED = true;

  const el = {
    queryLine:    document.getElementById('queryLine'),
    researchCard: document.getElementById('researchCard'),
    researchStatus: document.getElementById('researchStatus'),
    progressFill: document.getElementById('progressFill'),
    timeline:     document.getElementById('timeline'),
    placeholder:  document.getElementById('placeholder'),
    resultsList:  document.getElementById('resultsList'),
    failedCard:   document.getElementById('failedCard'),
    retryBtn:     document.getElementById('retryBtn'),
    recentList:   document.getElementById('recentList'),
    // Heading elements above #recentList (may or may not exist in HTML)
    recentHead:   document.querySelector('.recent-head'),
    recentTitle:  document.querySelector('.recent-title'),
    recentSub:    document.querySelector('.recent-sub'),
  };

  let currentParams = null;
  let lastCompanies = [];
  let cachedRecentHTML = null;   // preserve recent history so we can restore it

  /* ---------- helpers ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[ch]));
  const initials = n => String(n).trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';

  /* ---------- URL params ---------- */
  function readParamsFromURL() {
    const p = new URLSearchParams(location.search);
    const q = (p.get('q') || '').trim();
    if (!q) return null;
    return { q };
  }

  /* ---------- session state ---------- */
  const saveState = (state, extra = {}) => {
    try { sessionStorage.setItem(STATE_KEY, JSON.stringify({ state, params: currentParams, ...extra, ts: Date.now() })); } catch {}
  };
  const loadState = () => {
    try { const r = sessionStorage.getItem(STATE_KEY); return r ? JSON.parse(r) : null; } catch { return null; }
  };

  /* ---------- headings ---------- */
  // When showing companies in the #recentList area, repurpose the heading.
  // When showing recent history, restore original heading.
  const HEADING_ORIGINAL = {
    title: 'Recent result sets',
    sub:   'Previous research',
  };
  function setHeading(mode) {
    if (!el.recentTitle) return;
    if (mode === 'results') {
      if (el.recentTitle) el.recentTitle.textContent = 'Company results';
      if (el.recentSub)   el.recentSub.textContent   = 'Companies that match your search';
    } else {
      if (el.recentTitle) el.recentTitle.textContent = HEADING_ORIGINAL.title;
      if (el.recentSub)   el.recentSub.textContent   = HEADING_ORIGINAL.sub;
    }
  }

  /* ---------- state transitions ----------
   * Exactly one visual mode is active at a time.
   * Only RESEARCHING shows the research card (5 stages).
   * COMPLETE renders companies INTO #recentList.
   */
  function applyState(mode, companies = []) {
    // hide top-area elements first
    el.researchCard.hidden = true;
    el.placeholder.hidden   = true;
    el.resultsList.hidden   = true;
    el.failedCard.hidden    = true;

    if (mode === 'RESEARCHING') {
      el.researchCard.hidden = false;
      el.placeholder.hidden  = false;
      // show recent history in the bottom area during research
      restoreRecentArea();
      setHeading('recent');
    } else if (mode === 'COMPLETE') {
      setHeading('results');
      if (companies.length > 0) {
        // render company cards INTO the recentList area
        el.recentList.innerHTML = companies.map(companyCard).join('');
      } else {
        // completed with no matches → keep the top placeholder + empty message below
        el.placeholder.hidden = false;
        el.recentList.innerHTML = `
          <div class="recent-empty">
            <span class="re-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5">
                <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
              </svg>
            </span>
            <span>No companies matched your search. Try a different description.</span>
          </div>
        `;
      }
    } else if (mode === 'FAILED') {
      el.failedCard.hidden = false;
      restoreRecentArea();
      setHeading('recent');
    } else {
      // IDLE — no query. Show placeholder + recent history below.
      el.placeholder.hidden = false;
      restoreRecentArea();
      setHeading('recent');
    }
  }

  // Restore whatever was in #recentList before we replaced it with results
  function restoreRecentArea() {
    if (cachedRecentHTML !== null) {
      el.recentList.innerHTML = cachedRecentHTML;
    }
  }

  /* ---------- query line ---------- */
  function renderQueryLine(params) {
    el.queryLine.textContent = params ? params.q : 'No search yet';
  }

  /* ---------- timeline ---------- */
  const STAGE_LABEL = { complete: 'Complete', active: 'In progress', waiting: 'Waiting' };
  const STAGE_PROGRESS = { 1: 20, 2: 40, 3: 60, 4: 80, 5: 100 };

  function setStage(n, state) {
    const node = el.timeline.querySelector(`[data-stage="${n}"]`);
    if (!node) return;
    node.dataset.state = state;
    node.querySelector('.tstatus').textContent = STAGE_LABEL[state] || 'Waiting';
    const fill = STAGE_PROGRESS[n] || 0;
    el.progressFill.style.width = `${fill}%`;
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
    const name = c.companyName || 'Unknown company';
    const industry = c.industry || c.sector || '';
    const location = c.location || c.city || '';
    const desc = c.companyInformation || 'No description available.';
    const size = c.size || c.employeeCount || '';
    const domain = c.domain || '';
    const email = c.email || '';
    const emailPredicted = c.emailStatus === 'predicted';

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
            ${email ? `<span class="company-size${emailPredicted ? ' is-predicted' : ''}">${esc(email)}${emailPredicted ? ' (predicted)' : ''}</span>` : ''}
          </div>
        </div>
      </article>
    `;
  }

  /* ---------- recent result sets ---------- */
  async function loadRecent() {
    if (!BACKEND_ENABLED) { renderRecentEmpty(); return; }
    try {
      const res = await fetch(`${API_BASE}/api/history/recent`, { credentials: 'include' });
      if (!res.ok) throw new Error('recent fetch failed');
      const data = await res.json();
      const items = Array.isArray(data) ? data : (data.items || data.history || data.searches || []);
      renderRecent(items);
    } catch {
      renderRecentEmpty();
    }
  }

  function renderRecentEmpty() {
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
    cachedRecentHTML = el.recentList.innerHTML;
  }

  function renderRecent(items) {
    if (!items || !items.length) { renderRecentEmpty(); return; }
    el.recentList.innerHTML = items.slice(0, 20).map(r => {
      const q = r.q || r.query || 'Untitled search';
      const count = r.count ?? r.companies ?? (Array.isArray(r.companies) ? r.companies.length : null);
      const date = r.createdAt || r.date || r.ts;
      const id = r._id || r.id || r.searchId || '';
      const dateStr = date ? new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
      const target = `Results.html?${new URLSearchParams({ q, id })}`;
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
    cachedRecentHTML = el.recentList.innerHTML;
  }

  /* ---------- SSE ---------- */
  function startResearch(params) {
    currentParams = params;
    lastCompanies = [];
    applyState('RESEARCHING');
    setStatusText('Research in progress');
    setStage(1, 'complete');
    setStage(2, 'complete');
    setStage(3, 'active');
    setStage(4, 'waiting');
    setStage(5, 'waiting');
    saveState('RESEARCHING');

    if (!BACKEND_ENABLED) return;

    streamSearch(params).catch(err => {
      console.error('stream error:', err);
      applyState('FAILED');
      saveState('FAILED');
    });
  }

  async function streamSearch(params) {
    const res = await fetch(`${API_BASE}/api/search/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
      credentials: 'include',
      body: JSON.stringify({
        q: params.q,
        locations: [],
        industries: [],
        sizes: [],
      }),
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
        if (['COMPLETE','FAILED'].includes(loadState()?.state)) return;
      }
    }
  }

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
        applyState('FAILED');
        saveState('FAILED');
        break;
      default:
        if (payload && Array.isArray(payload.companies) && payload.companies.length) {
          lastCompanies = payload.companies;
          onComplete(payload.companies);
        }
    }
  }

  function onComplete(companies) {
    markAllComplete();
    setTimeout(() => {
      if (!companies || companies.length === 0) {
        setStatusText('Research completed · no matching companies');
        applyState('COMPLETE', []);
        saveState('COMPLETE', { companies: [] });
        return;
      }
      applyState('COMPLETE', companies);
      saveState('COMPLETE', { companies });
    }, 500);
  }

  /* ---------- retry ---------- */
  el.retryBtn.addEventListener('click', () => {
    if (currentParams) startResearch(currentParams);
    else location.href = 'Home.html';
  });

  /* ---------- boot ---------- */
  function boot() {
    loadRecent();

    const params = readParamsFromURL();
    if (!params) {
      renderQueryLine(null);
      applyState('IDLE');
      return;
    }
    currentParams = params;
    renderQueryLine(params);

    const saved = loadState();
    const matches = saved && JSON.stringify(saved.params) === JSON.stringify(params);

    if (matches && saved.state === 'COMPLETE') {
      const companies = Array.isArray(saved.companies) ? saved.companies : [];
      if (companies.length > 0) {
        markAllComplete();
        applyState('COMPLETE', companies);
      } else {
        applyState('COMPLETE', []);
      }
      return;
    }
    if (matches && saved.state === 'FAILED') {
      applyState('FAILED');
      return;
    }
    startResearch(params);
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
