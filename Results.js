/* Results.js — Skyline AI Results page */
(() => {
  'use strict';
  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  
  const el = {
    queryLine: document.getElementById('queryLine'),
    thinkingCard: document.getElementById('thinkingCard'),
    resultsList: document.getElementById('resultsList'),
    failedCard: document.getElementById('failedCard'),
    failedText: document.getElementById('failedText'),
    retryBtn: document.getElementById('retryBtn'),
    recentList: document.getElementById('recentList'),
    recentTitle: document.querySelector('.recent-title'),
  };

  let currentParams = null;
  let savedCompanyIds = new Set();

  /* ---------- Helpers ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const initials = n => String(n).trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';
  
  const avatarGradientClass = (name) => {
    const s = String(name || '').trim() || '?';
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return `avatar-g${(h % 41) + 1}`;
  };

  function readParamsFromURL() {
    const p = new URLSearchParams(location.search);
    const q = (p.get('q') || '').trim();
    if (!q) return { q: null };
    return { q };
  }

  /* ---------- UI States ---------- */
  function showLoading() {
    if(el.thinkingCard) el.thinkingCard.hidden = false;
    if(el.resultsList) el.resultsList.hidden = true;
    if(el.failedCard) el.failedCard.hidden = true;
  }

  function showError(msg) {
    if(el.thinkingCard) el.thinkingCard.hidden = true;
    if(el.resultsList) el.resultsList.hidden = true;
    if(el.failedCard) {
      el.failedCard.hidden = false;
      if(el.failedText) el.failedText.textContent = msg || 'An error occurred';
    }
  }

  /* ---------- Renderers ---------- */
  
  // Renders a single row for the Recent History (Area B)
  function renderHistoryRow(lead, idx) {
    if (!lead || !lead.companies || lead.companies.length === 0) return '';
    const c = lead.companies[0]; // Show the first company of the lead as the "header"
    const name = c.companyName || c.name || 'Unknown Company';
    const location = c.location || '';
    const gradCls = avatarGradientClass(name);
    const companyId = generateCompanyId(c);
    const isSaved = savedCompanyIds.has(companyId);

    return `
      <article class="saved-company-row" data-idx="${idx}">
        <div class="saved-company-top">
          <div class="saved-company-avatar ${gradCls}">${esc(initials(name))}</div>
          <div class="saved-company-body">
            <div class="saved-company-name">${esc(name)}</div>
            ${lead.query ? `<div class="saved-company-query">${esc(lead.query)}</div>` : ''}
            ${location ? `<div class="saved-company-location"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>${esc(location)}</div>` : ''}
          </div>
          <div class="saved-company-actions">
            <button class="save-company-btn ${isSaved ? 'is-saved' : ''}" data-company-id="${esc(companyId)}" type="button">
              <svg viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
              <span>${isSaved ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>
        <div class="company-action-bar" data-idx="${idx}">
          <button class="action-btn action-open" type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            Open results
          </button>
        </div>
      </article>`;
  }

  function generateCompanyId(company) {
    const name = (company.companyName || company.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const domain = (company.domain || company.officialWebsite || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${name}-${domain}`;
  }

  /* ---------- Core Logic ---------- */

  async function loadHistory() {
    try {
      const res = await fetch(`${API_BASE}/api/leads`, { credentials: 'include' });
      if (!res.ok) throw new Error('Fetch failed');
      const data = await res.json();
      
      const leads = Array.isArray(data?.leads) ? data.leads : [];
      savedCompanyIds = new Set(Array.isArray(data?.savedCompanyIds) ? data.savedCompanyIds : []);

      if (el.recentList) {
        if (leads.length === 0) {
          el.recentList.innerHTML = `<div class="recent-empty"><span class="re-empty-icon"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg></span><span>No saved companies yet.</span></div>`;
        } else {
          // Replace skeleton with real data
          el.recentList.innerHTML = leads.map((lead, idx) => renderHistoryRow(lead, idx)).join('');
          
          // Re-attach listeners for the new buttons
          attachHistoryListeners();
        }
      }
    } catch (err) {
      console.error('[History] Load error:', err);
    }
  }

  function attachHistoryListeners() {
    // Add logic here for Save/Open buttons in history if needed
    el.recentList.querySelectorAll('.action-open').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const row = e.target.closest('.saved-company-row');
        const idx = parseInt(row.dataset.idx);
        // Logic to open specific result
      });
    });
  }

  async function updateTopAreaFromDB() {
    try {
      const res = await fetch(`${API_BASE}/api/leads`, { credentials: 'include' });
      if (!res.ok) throw new Error('Fetch failed');
      const data = await res.json();
      const leads = Array.isArray(data?.leads) ? data.leads : [];
      const latestLead = leads[0];

      if (el.resultsList && latestLead && latestLead.companies) {
        el.resultsList.hidden = false;
        el.resultsList.innerHTML = latestLead.companies.map(c => {
          const name = c.companyName || c.name || 'Unknown Company';
          const desc = c.companyInformation || c.description || '';
          const grad = avatarGradientClass(name);
          return `<article class="company"><div class="company-logo ${grad}">${esc(initials(name))}</div><div class="company-body"><h3 class="company-name">${esc(name)}</h3><p class="company-desc">${esc(desc)}</p></div></article>`;
        }).join('');
      }
      if(el.thinkingCard) el.thinkingCard.hidden = true;
    } catch (err) {
      showError('Failed to load results.');
    }
  }

  /* ---------- SSE Stream ---------- */
  async function streamSearch(params) {
    const res = await fetch(`${API_BASE}/api/search/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
      credentials: 'include',
      body: JSON.stringify({ q: params.q })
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
          updateTopAreaFromDB();
          loadHistory(); // Refresh bottom area too
          return;
        }
        
        if (event === 'error') {
          try {
            const payload = JSON.parse(data.join('\n'));
            showError(payload.message);
          } catch(e) {}
          return;
        }
      }
    }
    showError('Connection closed.');
  }

  /* ---------- Boot ---------- */
  async function boot() {
    const { q } = readParamsFromURL();
    
    // 1. ALWAYS load history immediately (shows skeleton then rolls into data)
    loadHistory();

    if (!q) {
      if(el.thinkingCard) el.thinkingCard.hidden = true;
      if(el.resultsList) el.resultsList.hidden = true;
      return;
    }
    
    currentParams = { q };
    if(el.queryLine) el.queryLine.textContent = q;
    showLoading();
    
    try {
      await streamSearch(currentParams);
    } catch (err) {
      showError('Network error.');
    }
  }

  if(el.retryBtn) el.retryBtn.addEventListener('click', () => currentParams && boot());
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
