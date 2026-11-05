document.addEventListener('DOMContentLoaded', () => {
  const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';
  const STAGES = ['s1', 's2', 's3', 's4', 's5'];
  const stageCopy = {
    s1: { title: 'Understanding your search', description: 'Interpreting your company criteria' },
    s2: { title: 'Applying your filters', description: 'Matching location, industry, and size' },
    s3: { title: 'Discovering relevant companies', description: 'Finding companies that match your request' },
    s4: { title: 'Checking company information', description: 'Validating available company details' },
    s5: { title: 'Preparing your results', description: 'Organising your research results' }
  };

  const $ = (selector) => document.querySelector(selector);
  const els = {
    searchDescription: $('#searchDescription'),
    searchQueryDesc: $('#searchQueryDesc'),
    researchCard: $('#researchCard'),
    resultsPlaceholder: $('#resultsPlaceholder'),
    resultsList: $('#resultsList'),
    recentSection: $('#recentSection'),
    recentList: $('#recentList'),
    statusBadge: $('#statusBadge'),
    progressFill: $('#progressFill'),
    progressTrack: $('.progress-track')
  };

  const params = new URLSearchParams(window.location.search);
  const query = params.get('q')?.trim() || '';
  const locations = readArrayParam('locations');
  const industries = readArrayParam('industries');
  const sizes = readArrayParam('sizes');
  const hasCurrentSearch = Boolean(query || locations.length || industries.length || sizes.length);

  init();

  function readArrayParam(name) {
    const value = params.get(name);
    if (!value) return [];
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function init() {
    const description = buildSearchDescription();
    setText(els.searchDescription, description || 'Your company research');
    setText(els.searchQueryDesc, description || 'Your company research');
    loadRecentResults();

    if (!hasCurrentSearch) {
      showResearchState(false);
      setText(els.searchDescription, 'Choose a previous search or start a new company search.');
      return;
    }

    showResearchState(true);
    resetTimeline();
    startResearchStream();
  }

  function buildSearchDescription() {
    const parts = [query];
    const locationNames = locations.map(item => item?.name || item).filter(Boolean);
    const industryNames = industries.map(item => item?.name || item).filter(Boolean);
    const sizeNames = sizes.map(item => item?.name || item).filter(Boolean);
    if (locationNames.length) parts.push(`in ${locationNames.join(', ')}`);
    if (industryNames.length) parts.push(`for ${industryNames.join(', ')}`);
    if (sizeNames.length) parts.push(`(${sizeNames.join(', ')})`);
    return parts.filter(Boolean).join(' ');
  }

  function showResearchState(show) {
    if (els.researchCard) els.researchCard.hidden = !show;
    if (els.resultsPlaceholder) els.resultsPlaceholder.hidden = !show;
    if (els.resultsList) els.resultsList.hidden = true;
    // Keep history visible below the active search, so previous research is never lost.
    if (els.recentSection) els.recentSection.hidden = false;
  }

  function resetTimeline() {
    STAGES.forEach((stageId) => {
      const row = $(`#stage-${stageId}`);
      if (!row) return;
      row.classList.remove('completed', 'active-highlight');
      const circle = row.querySelector('.stage-circle');
      const pill = row.querySelector('.status-pill');
      if (circle) {
        circle.className = 'stage-circle upcoming';
        circle.innerHTML = '';
      }
      if (pill) {
        pill.className = 'status-pill next';
        pill.textContent = 'Next';
      }
    });
    setProgress(0);
    setStatus('IN PROGRESS', 'progress');
  }

  async function startResearchStream() {
    try {
      const response = await fetch(`${BACKEND_URL}/api/search/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        credentials: 'include',
        body: JSON.stringify({ q: query, locations, industries, sizes })
      });

      if (!response.ok) throw new Error(`Research request failed (${response.status})`);
      if (!response.body) throw new Error('The research stream is unavailable.');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split(/\n\n/);
        buffer = events.pop() || '';
        events.forEach(parseStreamEvent);
      }
      if (buffer.trim()) parseStreamEvent(buffer);
    } catch (error) {
      console.error('Research stream failed:', error);
      showFailure(error.message || 'We could not complete this research.');
    }
  }

  function parseStreamEvent(rawEvent) {
    const dataLine = rawEvent.split('\n').find(line => line.startsWith('data:'));
    if (!dataLine) return;
    try {
      const payload = JSON.parse(dataLine.replace(/^data:\s*/, ''));
      handleStageUpdate(payload);
    } catch (error) {
      console.warn('Ignored invalid research event:', error);
    }
  }

  function handleStageUpdate(event) {
    const stage = event?.stage;
    const currentIndex = STAGES.indexOf(stage);

    if (stage === 'done' || stage === 'completed') {
      finishResearch(event?.data || {});
      return;
    }
    if (stage === 'error' || stage === 'failed') {
      showFailure(event?.data?.message || 'We could not complete this research.');
      return;
    }
    if (currentIndex === -1) return;

    setProgress(Math.round(((currentIndex + 1) / STAGES.length) * 100));
    STAGES.forEach((stageId, index) => updateStage(stageId, index < currentIndex ? 'complete' : index === currentIndex ? 'active' : 'next'));
  }

  function updateStage(stageId, state) {
    const row = $(`#stage-${stageId}`);
    if (!row) return;
    const circle = row.querySelector('.stage-circle');
    const pill = row.querySelector('.status-pill');
    row.classList.toggle('completed', state === 'complete');
    row.classList.toggle('active-highlight', state === 'active');

    if (circle) {
      circle.className = `stage-circle ${state === 'complete' ? 'completed' : state === 'active' ? 'active' : 'upcoming'}`;
      circle.innerHTML = state === 'complete' ? '<svg class="check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12 4 4L19 6"/></svg>' : '';
    }
    if (pill) {
      pill.className = `status-pill ${state === 'complete' ? 'completed' : state === 'active' ? 'in-progress' : 'next'}`;
      pill.innerHTML = state === 'complete' ? 'Complete' : state === 'active' ? '<span class="pulse-dot"></span> In progress' : 'Next';
    }
  }

  function finishResearch(data) {
    STAGES.forEach(stageId => updateStage(stageId, 'complete'));
    setProgress(100);
    setStatus('COMPLETED', 'complete');
    if (els.resultsPlaceholder) els.resultsPlaceholder.hidden = true;

    const companies = Array.isArray(data.companies) ? data.companies : Array.isArray(data?.meta?.companies) ? data.meta.companies : [];
    renderCompanies(companies);
  }

  function showFailure(message) {
    setStatus('FAILED', 'failed');
    if (els.resultsPlaceholder) {
      els.resultsPlaceholder.hidden = false;
      els.resultsPlaceholder.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16h.01"/></svg><div class="placeholder-text"><strong>Research could not be completed</strong><span>${escapeHtml(message)} <button class="action-button" id="retryResearch" type="button">Try again</button></span></div>`;
      $('#retryResearch')?.addEventListener('click', () => window.location.reload());
    }
  }

  function renderCompanies(companies) {
    if (!els.resultsList) return;
    els.resultsList.hidden = false;
    if (!companies.length) {
      els.resultsList.innerHTML = '<div class="empty-history">No companies matched this search. Try broadening your criteria.</div>';
      return;
    }

    els.resultsList.innerHTML = companies.map((company, index) => {
      const name = company.companyName || company.name || 'Unknown company';
      const description = company.companyInformation || company.description || 'No company description available.';
      const industry = company.industry || 'Industry not listed';
      const location = company.location || 'Location not listed';
      const size = company.companySize || company.size || 'Size not listed';
      const domain = normaliseDomain(company.domain || company.website || '');
      const initials = name.slice(0, 2).toUpperCase();
      const safeName = escapeHtml(name);
      const safeDescription = escapeHtml(description);
      const safeIndustry = escapeHtml(industry);
      const safeLocation = escapeHtml(location);
      const safeSize = escapeHtml(size);
      const logo = company.logo ? `<img src="${escapeAttribute(company.logo)}" alt="" loading="lazy">` : initials;
      const website = domain ? `<a class="action-button" href="${escapeAttribute(domain)}" target="_blank" rel="noopener noreferrer">View website</a>` : '';
      return `<article class="company-card" data-company-index="${index}"><div class="company-logo">${logo}</div><div class="company-info"><h2 class="company-name">${safeName}</h2><div class="company-meta"><span>${safeIndustry}</span><span>•</span><span>${safeLocation}</span><span>•</span><span>${safeSize}</span></div><p class="company-description">${safeDescription}</p><div class="company-actions">${website}<button class="action-button primary save-company" type="button" data-index="${index}">Save company</button></div></div></article>`;
    }).join('');

    els.resultsList.querySelectorAll('.save-company').forEach(button => {
      button.addEventListener('click', () => {
        button.classList.toggle('saved');
        button.textContent = button.classList.contains('saved') ? 'Saved' : 'Save company';
      });
    });
  }

  async function loadRecentResults() {
    if (!els.recentList) return;
    try {
      const response = await fetch(`${BACKEND_URL}/api/history/recent`, { credentials: 'include' });
      if (!response.ok) throw new Error('History request failed');
      const data = await response.json();
      const searches = Array.isArray(data.searches) ? data.searches.slice(0, 5) : [];
      if (!searches.length) {
        els.recentList.innerHTML = '<div class="empty-history">No previous research yet.</div>';
        return;
      }
      els.recentList.innerHTML = searches.map(renderRecentSearch).join('');
    } catch (error) {
      console.warn('Failed to load research history:', error);
      els.recentList.innerHTML = '<div class="empty-history">Previous research could not be loaded.</div>';
    }
  }

  function renderRecentSearch(search) {
    const title = escapeHtml(search.query || 'Company research');
    const count = Number.isFinite(Number(search.count)) ? Number(search.count) : 0;
    const date = search.date ? new Date(search.date).toLocaleDateString() : 'Date unavailable';
    const href = `Results.html?q=${encodeURIComponent(search.query || '')}`;
    return `<article class="recent-item"><div class="recent-icon-box" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7.5"/><path d="m20 20-3.7-3.7"/></svg></div><div class="recent-info"><div class="recent-title">${title}</div><div class="recent-meta"><span>${count} companies</span><span>${escapeHtml(date)}</span></div></div><a class="open-btn" href="${href}">Open results <span aria-hidden="true">→</span></a></article>`;
  }

  function setProgress(value) {
    const safeValue = Math.max(0, Math.min(100, value));
    if (els.progressFill) els.progressFill.style.width = `${safeValue}%`;
    if (els.progressTrack) els.progressTrack.setAttribute('aria-valuenow', String(safeValue));
  }

  function setStatus(label, state) {
    if (!els.statusBadge) return;
    els.statusBadge.className = `status-badge ${state}`;
    els.statusBadge.innerHTML = `<span class="badge-dot"></span> ${label}`;
  }

  function setText(element, value) { if (element) element.textContent = value; }
  function normaliseDomain(value) { if (!value) return ''; return /^https?:\/\//i.test(value) ? value : `https://${value}`; }
  function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char])); }
  function escapeAttribute(value) { return escapeHtml(value); }
});
