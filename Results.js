/* Results.js — Simplified */
(() => {
  'use strict';
  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';
  
  const el = {
    queryLine: document.getElementById('queryLine'),
    loadingIndicator: document.getElementById('loadingIndicator'),
    resultsList: document.getElementById('resultsList'),
    failedCard: document.getElementById('failedCard'),
    failedText: document.getElementById('failedText'),
    retryBtn: document.getElementById('retryBtn'),
  };

  let currentParams = null;

  const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  function readParamsFromURL() {
    const p = new URLSearchParams(location.search);
    const q = (p.get('q') || '').trim();
    if (!q) return { q: null };
    return { q };
  }

  function showLoading() {
    if(el.loadingIndicator) el.loadingIndicator.hidden = false;
    if(el.resultsList) el.resultsList.hidden = true;
    if(el.failedCard) el.failedCard.hidden = true;
  }

  function showResults(companies) {
    if(el.loadingIndicator) el.loadingIndicator.hidden = true;
    if(el.failedCard) el.failedCard.hidden = true;
    if(el.resultsList) {
      el.resultsList.hidden = false;
      
      if (!companies || companies.length === 0) {
        el.resultsList.innerHTML = `<p style="text-align:center; color:var(--lavender)">No companies found. Try a broader search.</p>`;
        return;
      }

      el.resultsList.innerHTML = companies.map(c => {
        const name = c.companyName || c.name || 'Unknown Company';
        const desc = c.companyInformation || c.description || 'No description available.';
        const location = c.location || '';
        return `<article class="company">
          <div class="company-body">
            <h3 class="company-name">${esc(name)}</h3>
            ${location ? `<div class="company-meta"><span class="meta">${esc(location)}</span></div>` : ''}
            <p class="company-desc">${esc(desc)}</p>
          </div>
        </article>`;
      }).join('');
    }
  }

  function showError(msg) {
    if(el.loadingIndicator) el.loadingIndicator.hidden = true;
    if(el.resultsList) el.resultsList.hidden = true;
    if(el.failedCard) {
      el.failedCard.hidden = false;
      if(el.failedText) el.failedText.textContent = msg || 'An unexpected error occurred.';
    }
  }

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
          try {
            const payload = JSON.parse(data.join('\n'));
            showResults(payload.companies);
            return; // Success! Stop listening.
          } catch(e) { console.error('Parse error', e); }
        }
        
        if (event === 'error') {
          try {
            const payload = JSON.parse(data.join('\n'));
            showError(payload.message);
            return;
          } catch(e) {}
        }
      }
    }
    
    // If we get here, the stream ended without a success or error event
    showError('The research connection closed before results were returned.');
  }

  async function boot() {
    const { q } = readParamsFromURL();
    if (!q) {
      showLoading(); // Or show empty state
      if(el.loadingIndicator) el.loadingIndicator.hidden = true;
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
