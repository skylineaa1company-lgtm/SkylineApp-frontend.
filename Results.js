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

  /* ---------- Core Logic: Fetch & Update Areas ---------- */
  async function updateAreasFromDB() {
    try {
      console.log('[Frontend] Fetching latest results from DB...');
      const res = await fetch(`${API_BASE}/api/leads`, { credentials: 'include' });
      if (!res.ok) throw new Error('Fetch failed');
      const data = await res.json();
      
      const leads = Array.isArray(data?.leads) ? data.leads : [];
      const latestLead = leads[0]; 
      
      // --- UPDATE TOP AREA (Area A) ---
      if (el.resultsList && latestLead && latestLead.companies) {
        el.resultsList.hidden = false;
        
        if (latestLead.companies.length === 0) {
          el.resultsList.innerHTML = `<div class="ph-text"><div class="ph-title">No companies matched your search</div><div class="ph-sub">Try a different description on Home.</div></div>`;
        } else {
          el.resultsList.innerHTML = latestLead.companies.map(c => {
            const name = c.companyName || c.name || 'Unknown Company';
            const industry = c.industry || '';
            const location = c.location || '';
            const desc = c.companyInformation || c.description || 'No description available.';
            const size = c.companySize || '';
            const domain = c.domain || c.officialWebsite || '';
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
                </div>
              </div>
            </article>`;
          }).join('');
        }
      }

      // --- UPDATE BOTTOM AREA (Area B) ---
      if(el.recentTitle) {
        el.recentTitle.classList.add('flash-blue');
        setTimeout(() => el.recentTitle.classList.remove('flash-blue'), 1000);
      }
      
      // Hide Thinking Card
      if(el.thinkingCard) el.thinkingCard.hidden = true;
      console.log('[Frontend] Areas updated successfully.');

    } catch (err) {
      console.error(err);
      // Don't show full error card for DB fetch fail, just log it
    }
  }

  // Independent function to load history without affecting Top Area
  async function loadHistoryOnly() {
    try {
      const res = await fetch(`${API_BASE}/api/leads`, { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      const leads = Array.isArray(data?.leads) ? data.leads : [];
      
      // You can add your existing renderLeadsIntoAreaB logic here
      // For now, we just ensure the area isn't empty if leads exist
      if (leads.length > 0 && el.recentList) {
         // Trigger a visual update or re-render of the bottom list
         el.recentList.dataset.updated = Date.now(); 
      }
    } catch (err) {}
  }

  /* ---------- SSE Stream ---------- */
  async function streamSearch(params) {
    const res = await fetch(`${API_BASE}/api/search/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
      credentials: 'include',
      body: JSON.stringify({ q: params.q })
    });

    if (!res.ok) throw new Error('Stream connection failed');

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
          updateAreasFromDB();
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
    
    showError('Connection closed before results were returned.');
  }

  /* ---------- Boot ---------- */
  async function boot() {
    const { q } = readParamsFromURL();
    
    // 1. ALWAYS load history first (Change 1)
    loadHistoryOnly();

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
      showError('Network error occurred.');
    }
  }

  if(el.retryBtn) el.retryBtn.addEventListener('click', () => currentParams && boot());
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
