/* Results.js — Skyline AI Results page */
(() => {
  'use strict';

  const API_BASE =
    'https://skyline-backend-8s0b.onrender.com';

  const AVATAR_PALETTE_SIZE = 41;
  const PAGE_SIZE = 10;

  const el = {
    queryLine:
      document.getElementById(
        'queryLine'
      ),

    researchCard:
      document.getElementById(
        'researchCard'
      ),

    currentStageText:
      document.getElementById(
        'currentStageText'
      ),

    placeholder:
      document.getElementById(
        'placeholder'
      ),

    resultsList:
      document.getElementById(
        'resultsList'
      ),

    failedCard:
      document.getElementById(
        'failedCard'
      ),

    retryBtn:
      document.getElementById(
        'retryBtn'
      ),

    recentList:
      document.getElementById(
        'recentList'
      ),

    recentTitle:
      document.querySelector(
        '.recent-title'
      ),

    recentSub:
      document.querySelector(
        '.recent-sub'
      )
  };

  let currentParams = null;

  let lastCompanies = [];

  let allCompanies = [];

  let filteredCompanies = [];

  let visibleCount = 0;

  let savedCompanyIds = new Set();

  let currentSearchTerm = '';

  let pipelineState = null;

  /* ---------- helpers ---------- */

  const esc = s =>
    String(s).replace(
      /[&<>"']/g,
      ch =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;'
        }[ch])
    );

  const initials = n =>
    String(n)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(w => w[0] || '')
      .join('')
      .toUpperCase() || '?';

  function avatarGradientClass(
    name
  ) {
    const s =
      String(name || '').trim() ||
      '?';

    let h = 2166136261 >>> 0;

    for (
      let i = 0;
      i < s.length;
      i++
    ) {
      h ^= s.charCodeAt(i);

      h =
        Math.imul(
          h,
          16777619
        ) >>> 0;
    }

    return `avatar-g${
      (h % AVATAR_PALETTE_SIZE) + 1
    }`;
  }

  function generateCompanyId(
    company
  ) {
    const name =
      (
        company.companyName ||
        company.name ||
        ''
      )
        .toLowerCase()
        .replace(
          /[^a-z0-9]/g,
          ''
        );

    const domain =
      (
        company.domain ||
        company.officialWebsite ||
        ''
      )
        .toLowerCase()
        .replace(
          /[^a-z0-9]/g,
          ''
        );

    return `${name}-${domain}`;
  }

  function getCompanySizeLabel(
    sizeStr
  ) {
    if (!sizeStr) {
      return 'Startup (not confirmed)';
    }

    const str = String(
      sizeStr
    ).toLowerCase();

    const numMatch = str
      .replace(/[,\s]/g, '')
      .match(/\d+/);

    if (numMatch) {
      const num = parseInt(
        numMatch[0],
        10
      );

      if (num <= 10) {
        return 'Micro';
      }

      if (num <= 50) {
        return 'Small';
      }

      if (num <= 250) {
        return 'Medium';
      }

      if (num <= 1000) {
        return 'Large';
      }

      return 'Enterprise';
    }

    if (
      str.includes('micro')
    ) {
      return 'Micro';
    }

    if (
      str.includes('small')
    ) {
      return 'Small';
    }

    if (
      str.includes('medium')
    ) {
      return 'Medium';
    }

    if (
      str.includes('large')
    ) {
      return 'Large';
    }

    if (
      str.includes(
        'enterprise'
      )
    ) {
      return 'Enterprise';
    }

    return 'Startup (not confirmed)';
  }

  function readParamsFromURL() {
    const p =
      new URLSearchParams(
        location.search
      );

    const q =
      (p.get('q') || '').trim();

    const isNew =
      p.get('new') === '1';

    if (!q) {
      return {
        q: null,
        isNew: false
      };
    }

    return { q, isNew };
  }

  function stripNewParam() {
    const p =
      new URLSearchParams(
        location.search
      );

    if (!p.has('new')) {
      return;
    }

    p.delete('new');

    history.replaceState(
      null,
      '',
      `${
        location.pathname
      }${
        p.toString()
          ? '?' + p.toString()
          : ''
      }`
    );
  }

  /* ---------- headings ---------- */

  const HEADING_ORIGINAL = {
    title: 'Recent result sets',
    sub: 'Previous research'
  };

  function setHeading(mode) {
    if (!el.recentTitle) {
      return;
    }

    if (mode === 'results') {
      el.recentTitle.textContent =
        'Company results';

      if (el.recentSub) {
        el.recentSub.textContent =
          'Companies that match your search';
      }
    } else {
      el.recentTitle.textContent =
        HEADING_ORIGINAL.title;

      if (el.recentSub) {
        el.recentSub.textContent =
          HEADING_ORIGINAL.sub;
      }
    }
  }

  function flashRecentHeading() {
    if (!el.recentTitle) {
      return;
    }

    el.recentTitle.classList.add(
      'flash-blue'
    );

    setTimeout(() => {
      el.recentTitle.classList.remove(
        'flash-blue'
      );
    }, 1000);
  }

  /* ---------- skeleton ---------- */

  function showRecentSkeleton() {
    if (!el.recentList) {
      return;
    }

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

  /* ---------- Area A states ---------- */

  function showResearching() {
    el.researchCard.hidden = false;

    el.failedCard.hidden = true;

    el.placeholder.hidden = false;

    el.placeholder.innerHTML = `
      <span class="ph-icon" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M8 4h12l6 6v18a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
          <path d="M20 4v6h6" />
          <circle cx="16" cy="17" r="3.5" />
          <path d="M18.5 19.5L21 22" />
        </svg>
      </span>

      <div class="ph-text">
        <div class="ph-title">
          New company results will appear here
        </div>

        <div class="ph-sub">
          when research is complete.
        </div>
      </div>
    `;

    el.resultsList.hidden = true;
  }

  function setCurrentStage(
    message
  ) {
    if (!el.currentStageText) {
      return;
    }

    el.currentStageText.textContent =
      message;
  }

  function showAreaAComplete(
    companies
  ) {
    el.researchCard.hidden = true;

    el.failedCard.hidden = true;

    if (
      !companies ||
      companies.length === 0
    ) {
      el.placeholder.hidden = false;

      el.placeholder.innerHTML = `
        <span class="ph-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" />
          </svg>
        </span>

        <div class="ph-text">
          <div class="ph-title">
            No companies matched your search
          </div>

          <div class="ph-sub">
            Try a different description on Home.
          </div>
        </div>
      `;

      el.resultsList.hidden = true;

      return;
    }

    el.placeholder.hidden = true;

    el.resultsList.hidden = false;

    el.resultsList.innerHTML =
      companies
        .map(companyCard)
        .join('');
  }

  function showAreaAIdle() {
    el.researchCard.hidden = true;

    el.failedCard.hidden = true;

    el.resultsList.hidden = true;

    el.placeholder.hidden = true;
  }

  function showFailed(message) {
    pipelineState = 'FAILED';

    el.researchCard.hidden = true;

    el.resultsList.hidden = true;

    el.placeholder.hidden = true;

    el.failedCard.hidden = false;

    if (message) {
      const textNode =
        el.failedCard.querySelector(
          '.failed-text'
        );

      if (textNode) {
        textNode.textContent =
          message;
      }
    }
  }

  function renderQueryLine(
    params
  ) {
    if (!el.queryLine) {
      return;
    }

    el.queryLine.textContent =
      params && params.q
        ? params.q
        : '';
  }

  /* ---------- Company Card ---------- */

  function companyCard(c) {
    const name =
      c.companyName ||
      c.name ||
      'Unknown company';

    const industry =
      c.industry || '';

    const location =
      c.location || '';

    const desc =
      c.companyInformation ||
      c.description ||
      'No description available.';

    const size =
      c.companySize ||
      c.size ||
      '';

    const domain =
      c.domain ||
      c.officialWebsite ||
      '';

    const email =
      c.email || '';

    const predicted =
      c.emailStatus ===
      'predicted';

    const gradCls =
      avatarGradientClass(name);

    return `
      <article class="company">
        <div class="company-logo ${gradCls}">
          ${esc(initials(name))}
        </div>

        <div class="company-body">
          <h3 class="company-name">
            ${esc(name)}
          </h3>

          <div class="company-meta">
            ${
              industry
                ? `<span class="meta">${esc(
                    industry
                  )}</span>`
                : ''
            }

            ${
              location
                ? `<span class="meta meta-with-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>

                    ${esc(location)}
                  </span>`
                : ''
            }

            ${
              size
                ? `<span class="meta">${esc(
                    getCompanySizeLabel(
                      size
                    )
                  )}</span>`
                : ''
            }

            ${
              domain
                ? `<span class="meta">${esc(
                    domain
                  )}</span>`
                : ''
            }
          </div>

          <p class="company-desc">
            ${esc(desc)}
          </p>

          <div class="company-foot">
            ${
              email
                ? `<span class="company-size${
                    predicted
                      ? ' is-predicted'
                      : ''
                  }">
                    ${esc(email)}${
                    predicted
                      ? ' (predicted)'
                      : ''
                  }</span>`
                : ''
            }
          </div>
        </div>
      </article>
    `;
  }

  /* ============================================================
     SSE PIPELINE

     Backend sends:
       event: stage
       event: companies
       event: error
     ============================================================ */

  function startResearch(
    params
  ) {
    currentParams = params;

    lastCompanies = [];

    pipelineState = 'RUNNING';

    showResearching();

    setCurrentStage(
      'Understanding your request'
    );

    streamSearch(params)
      .then(() => {
        if (
          pipelineState ===
          'RUNNING'
        ) {
          if (lastCompanies.length) {
            onComplete(
              lastCompanies
            );
          } else {
            showFailed(
              'The research connection closed before results were returned. Please try again.'
            );
          }
        }
      })
      .catch(err => {
        console.error(
          '[Results] stream error:',
          err
        );

        if (
          pipelineState !==
          'COMPLETE'
        ) {
          showFailed(
            err && err.message
              ? `Research could not be completed: ${err.message}`
              : 'Research could not be completed. Please try again.'
          );
        }
      });
  }

  async function streamSearch(
    params
  ) {
    const res = await fetch(
      `${API_BASE}/api/search/stream`,
      {
        method: 'POST',

        headers: {
          'Content-Type':
            'application/json',

          Accept:
            'text/event-stream'
        },

        credentials: 'include',

        body: JSON.stringify({
          q: params.q,
          locations: [],
          industries: [],
          sizes: []
        })
      }
    );

    console.log(
      '[Results] Stream response:',
      res.status,
      res.headers.get(
        'content-type'
      )
    );

    if (!res.ok || !res.body) {
      throw new Error(
        `HTTP ${res.status}`
      );
    }

    const reader =
      res.body.getReader();

    const decoder = new TextDecoder(
      'utf-8'
    );

    let buffer = '';

    while (true) {
      const {
        value,
        done
      } = await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(
        value,
        { stream: true }
      );

      buffer = buffer.replace(
        /\r\n/g,
        '\n'
      );

      let boundary;

      while (
        (boundary =
          buffer.indexOf(
            '\n\n'
          )) !== -1
      ) {
        const frame =
          buffer.slice(
            0,
            boundary
          );

        buffer = buffer.slice(
          boundary + 2
        );

        handleFrame(frame);

        if (
          pipelineState ===
            'COMPLETE' ||
          pipelineState ===
            'FAILED'
        ) {
          try {
            await reader.cancel();
          } catch (_) {}

          return;
        }
      }
    }
  }

  function extractCompanies(
    payload
  ) {
    if (
      !payload ||
      typeof payload !==
        'object'
    ) {
      return [];
    }

    if (
      Array.isArray(
        payload.companies
      )
    ) {
      return payload.companies;
    }

    if (
      Array.isArray(
        payload.data?.companies
      )
    ) {
      return payload.data
        .companies;
    }

    if (
      Array.isArray(
        payload.meta?.companies
      )
    ) {
      return payload.meta
        .companies;
    }

    if (
      Array.isArray(
        payload.details
          ?.companies
      )
    ) {
      return payload.details
        .companies;
    }

    if (
      Array.isArray(
        payload.results
      )
    ) {
      return payload.results;
    }

    return [];
  }

  function handleFrame(
    frame
  ) {
    let eventName =
      'message';

    const dataLines = [];

    frame
      .split('\n')
      .forEach(rawLine => {
        const line =
          rawLine.replace(
            /\r$/,
            ''
          );

        if (
          line.startsWith(
            'event:'
          )
        ) {
          eventName = line
            .slice(6)
            .trim();
        } else if (
          line.startsWith(
            'data:'
          )
        ) {
          dataLines.push(
            line
              .slice(5)
              .trim()
          );
        }
      });

    if (!dataLines.length) {
      return;
    }

    let payload = null;

    try {
      payload = JSON.parse(
        dataLines.join('\n')
      );

      console.log(
        '[Results] SSE event:',
        eventName,
        payload
      );
    } catch (error) {
      console.warn(
        '[Results] Invalid SSE payload:',
        dataLines.join('\n')
      );

      payload = null;
    }

    if (!payload) {
      return;
    }

    switch (eventName) {
      case 'stage': {
        if (
          payload?.message
        ) {
          setCurrentStage(
            payload.message
          );
        }

        if (
          payload?.stage ===
          'complete'
        ) {
          onComplete(
            lastCompanies
          );
        }

        break;
      }

      case 'companies': {
        const found =
          extractCompanies(
            payload
          );

        if (found.length) {
          lastCompanies = found;
        }

        break;
      }

      case 'error':
      case 'failed': {
        showFailed(
          payload?.message ||
            undefined
        );

        break;
      }

      default: {
        const found =
          extractCompanies(
            payload
          );

        if (found.length) {
          lastCompanies = found;
        }

        break;
      }
    }
  }

  function onComplete(
    companies
  ) {
    if (
      pipelineState ===
      'COMPLETE'
    ) {
      return;
    }

    pipelineState = 'COMPLETE';

    lastCompanies =
      Array.isArray(companies)
        ? companies
        : [];

    setCurrentStage(
      'Research completed'
    );

    setTimeout(() => {
      showAreaAComplete(
        lastCompanies
      );
    }, 500);

    fetchLeads().then(
      result => {
        if (!result) {
          return;
        }

        savedCompanyIds =
          new Set(
            result.savedCompanyIds
          );

        renderLeadsIntoAreaB(
          result.leads
        );

        flashRecentHeading();
      }
    );
  }

  /* ---------- Leads & History ---------- */

  async function fetchLeads() {
    try {
      const res = await fetch(
        `${API_BASE}/api/leads`,
        {
          credentials: 'include'
        }
      );

      if (!res.ok) {
        throw new Error(
          'leads fetch failed'
        );
      }

      const data =
        await res.json();

      return {
        leads: Array.isArray(
          data?.leads
        )
          ? data.leads
          : [],

        savedCompanyIds:
          Array.isArray(
            data?.savedCompanyIds
          )
            ? data.savedCompanyIds
            : []
      };
    } catch (err) {
      console.warn(
        '[Results] /api/leads error:',
        err
      );

      return null;
    }
  }

  function injectSearchBar() {
    if (
      document.getElementById(
        'recentSearchInput'
      )
    ) {
      return;
    }

    const head =
      document.querySelector(
        '.recent-head'
      );

    if (!head) {
      return;
    }

    const searchWrap =
      document.createElement(
        'div'
      );

    searchWrap.className =
      'recent-head-search';

    searchWrap.innerHTML = `
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="11" cy="11" r="7" />
        <path d="M21 21l-4.3-4.3" />
      </svg>

      <input
        id="recentSearchInput"
        type="text"
        placeholder="Search companies…"
        autocomplete="off"
      />
    `;

    head.appendChild(
      searchWrap
    );

    document
      .getElementById(
        'recentSearchInput'
      )
      .addEventListener(
        'input',
        e => {
          currentSearchTerm =
            e.target.value
              .trim()
              .toLowerCase();

          applySearchFilter();
        }
      );
  }

  function applySearchFilter() {
    filteredCompanies =
      currentSearchTerm
        ? allCompanies.filter(
            r =>
              (
                r.company
                  .companyName ||
                r.company.name ||
                ''
              )
                .toLowerCase()
                .includes(
                  currentSearchTerm
                )
          )
        : [...allCompanies];

    visibleCount = 0;

    renderFilteredList();
  }

  function paginationShell() {
    return `
      <div id="paginated-companies"></div>

      <div class="pagination-footer">
        <div
          id="pagination-counter"
          class="pagination-counter"
        ></div>

        <button
          id="load-more-btn"
          class="load-more-bar"
          type="button"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="16" />
            <line x1="8" y1="12" x2="16" y2="12" />
          </svg>

          Load more companies
        </button>
      </div>
    `;
  }

  function renderFilteredList() {
    el.recentList.innerHTML = '';

    if (
      filteredCompanies.length ===
      0
    ) {
      el.recentList.innerHTML = `
        <div class="recent-search-empty">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" />
          </svg>

          <span>
            No companies found matching "${esc(
              currentSearchTerm
            )}"
          </span>
        </div>
      `;

      return;
    }

    el.recentList.innerHTML =
      paginationShell();

    document
      .getElementById(
        'load-more-btn'
      )
      .addEventListener(
        'click',
        handleLoadMore
      );

    renderNextBatchSync();
  }

  function updatePaginationUI() {
    const btn =
      document.getElementById(
        'load-more-btn'
      );

    const counter =
      document.getElementById(
        'pagination-counter'
      );

    if (!btn || !counter) {
      return;
    }

    const total =
      filteredCompanies.length;

    counter.innerHTML =
      visibleCount >= total
        ? `Showing all <strong>${total}</strong> companies`
        : `Showing <strong>${visibleCount}</strong> of <strong>${total}</strong> companies`;

    btn.style.display =
      visibleCount >= total
        ? 'none'
        : '';
  }

  function renderNextBatchSync() {
    const container =
      document.getElementById(
        'paginated-companies'
      );

    if (!container) {
      return;
    }

    const nextBatch =
      filteredCompanies.slice(
        visibleCount,
        visibleCount + PAGE_SIZE
      );

    visibleCount +=
      nextBatch.length;

    container.insertAdjacentHTML(
      'beforeend',
      nextBatch
        .map(
          (r, i) =>
            savedCompanyRow(
              r,
              visibleCount -
                nextBatch.length +
                i
            )
        )
        .join('')
    );

    attachListeners(container);

    updatePaginationUI();
  }

  function handleLoadMore() {
    if (currentSearchTerm) {
      renderNextBatchSync();
    } else {
      loadNextBatch();
    }
  }

  function loadNextBatch() {
    const container =
      document.getElementById(
        'paginated-companies'
      );

    const btn =
      document.getElementById(
        'load-more-btn'
      );

    if (
      !container ||
      !btn ||
      btn.disabled
    ) {
      return;
    }

    btn.disabled = true;

    btn.innerHTML = `
      <span class="loading-spinner"></span>
      Loading…
    `;

    setTimeout(() => {
      const nextBatch =
        filteredCompanies.slice(
          visibleCount,
          visibleCount +
            PAGE_SIZE
        );

      visibleCount +=
        nextBatch.length;

      container.insertAdjacentHTML(
        'beforeend',
        nextBatch
          .map(
            (r, i) =>
              savedCompanyRow(
                r,
                visibleCount -
                  nextBatch.length +
                  i
              )
          )
          .join('')
      );

      attachListeners(
        container
      );

      btn.disabled = false;

      btn.innerHTML = `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="16" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>

        Load more companies
      `;

      updatePaginationUI();
    }, 400);
  }

  function attachListeners(
    container
  ) {
    container
      .querySelectorAll(
        '.company-action-bar'
      )
      .forEach(bar => {
        if (
          bar.dataset.listenerAttached
        ) {
          return;
        }

        const idx = parseInt(
          bar.dataset.idx,
          10
        );

        if (
          isNaN(idx) ||
          !filteredCompanies[
            idx
          ]
        ) {
          return;
        }

        bar
          .querySelector(
            '.action-view'
          )
          ?.addEventListener(
            'click',
            e => {
              e.stopPropagation();

              openCompanyModal(
                filteredCompanies[
                  idx
                ]
              );
            }
          );

        bar
          .querySelector(
            '.action-open'
          )
          ?.addEventListener(
            'click',
            e => {
              e.stopPropagation();

              const q =
                filteredCompanies[
                  idx
                ].query || '';

              window.location.href =
                q
                  ? `Results.html?q=${encodeURIComponent(
                      q
                    )}`
                  : 'Home.html';
            }
          );

        bar.dataset.listenerAttached =
          'true';
      });

    container
      .querySelectorAll(
        '.save-company-btn'
      )
      .forEach(btn => {
        if (
          btn.dataset.listenerAttached
        ) {
          return;
        }

        const idx = parseInt(
          btn.dataset.idx,
          10
        );

        if (
          isNaN(idx) ||
          !filteredCompanies[
            idx
          ]
        ) {
          return;
        }

        btn.addEventListener(
          'click',
          e => {
            e.stopPropagation();

            toggleSaveCompany(
              btn,
              filteredCompanies[
                idx
              ].company
            );
          }
        );

        btn.dataset.listenerAttached =
          'true';
      });
  }

  function renderLeadsIntoAreaB(
    leads
  ) {
    if (!el.recentList) {
      return;
    }

    if (leads === null) {
      el.recentList.innerHTML = `
        <div class="recent-empty">
          <span class="re-empty-icon">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" />
            </svg>
          </span>

          <span>
            Could not load saved companies.
          </span>
        </div>
      `;

      return;
    }

    allCompanies = [];

    leads.forEach(lead => {
      const companies =
        Array.isArray(
          lead.companies
        )
          ? lead.companies
          : [];

      companies.forEach(
        company => {
          allCompanies.push({
            company,

            query:
              lead.query || '',

            leadId:
              lead.id || ''
          });
        }
      );
    });

    if (
      allCompanies.length ===
      0
    ) {
      el.recentList.innerHTML = `
        <div class="recent-empty">
          <span class="re-empty-icon">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" />
            </svg>
          </span>

          <span>
            No saved companies yet. Start a search from the Home page.
          </span>
        </div>
      `;

      return;
    }

    filteredCompanies =
      currentSearchTerm
        ? allCompanies.filter(
            r =>
              (
                r.company
                  .companyName ||
                r.company.name ||
                ''
              )
                .toLowerCase()
                .includes(
                  currentSearchTerm
                )
          )
        : [...allCompanies];

    visibleCount = 0;

    if (
      filteredCompanies.length ===
      0
    ) {
      renderFilteredList();

      return;
    }

    el.recentList.innerHTML =
      paginationShell();

    document
      .getElementById(
        'load-more-btn'
      )
      .addEventListener(
        'click',
        handleLoadMore
      );

    loadNextBatch();
  }

  function savedCompanyRow(
    r,
    idx
  ) {
    const c = r.company;

    const name =
      c.companyName ||
      c.name ||
      'Unknown company';

    const location =
      c.location || '';

    const sizeLabel =
      getCompanySizeLabel(
        c.companySize ||
          c.size ||
          ''
      );

    const gradCls =
      avatarGradientClass(name);

    const companyId =
      generateCompanyId(c);

    const isSaved =
      savedCompanyIds.has(
        companyId
      );

    return `
      <article
        class="saved-company-row"
        data-idx="${idx}"
      >
        <div class="saved-company-top">
          <div class="saved-company-avatar ${gradCls}">
            ${esc(initials(name))}
          </div>

          <div class="saved-company-body">
            <div class="saved-company-name">
              ${esc(name)}
            </div>

            ${
              r.query
                ? `<div class="saved-company-query">${esc(
                    r.query
                  )}</div>`
                : ''
            }

            ${
              location
                ? `<div class="saved-company-location">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>

                    ${esc(location)}
                  </div>`
                : ''
            }
          </div>

          <div class="saved-company-actions">
            <span class="saved-size-badge">
              ${esc(sizeLabel)}
            </span>

            <button
              class="save-company-btn ${
                isSaved
                  ? 'is-saved'
                  : ''
              }"
              data-idx="${idx}"
              data-company-id="${esc(
                companyId
              )}"
              type="button"
            >
              <svg viewBox="0 0 24 24" fill="${
                isSaved
                  ? 'currentColor'
                  : 'none'
              }" stroke="currentColor" stroke-width="2">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>

              <span>${
                isSaved
                  ? 'Saved'
                  : 'Save'
              }</span>
            </button>
          </div>
        </div>

        <div
          class="company-action-bar"
          data-idx="${idx}"
        >
          <button
            class="action-btn action-view"
            type="button"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>

            View details
          </button>

          <div class="action-divider"></div>

          <button
            class="action-btn action-open"
            type="button"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              <polyline points="15 3 21 3 21 9" />
              <line x1="10" y1="14" x2="21" y2="3" />
            </svg>

            Open results
          </button>
        </div>
      </article>
    `;
  }

  async function toggleSaveCompany(
    btn,
    company
  ) {
    const companyId =
      generateCompanyId(
        company
      );

    const wasSaved =
      savedCompanyIds.has(
        companyId
      );

    const paint = saved => {
      btn.classList.toggle(
        'is-saved',
        saved
      );

      btn.querySelector(
        'span'
      ).textContent = saved
        ? 'Saved'
        : 'Save';

      btn
        .querySelector('svg')
        .setAttribute(
          'fill',
          saved
            ? 'currentColor'
            : 'none'
        );
    };

    if (wasSaved) {
      savedCompanyIds.delete(
        companyId
      );
    } else {
      savedCompanyIds.add(
        companyId
      );
    }

    paint(!wasSaved);

    btn.disabled = true;

    try {
      const method = wasSaved
        ? 'DELETE'
        : 'POST';

      const url = wasSaved
        ? `${API_BASE}/api/leads/save-company/${encodeURIComponent(
            companyId
          )}`
        : `${API_BASE}/api/leads/save-company`;

      const res = await fetch(
        url,
        {
          method,

          credentials:
            'include',

          headers: {
            'Content-Type':
              'application/json'
          },

          body: wasSaved
            ? undefined
            : JSON.stringify({
                company
              })
        }
      );

      if (!res.ok) {
        throw new Error(
          `HTTP ${res.status}`
        );
      }
    } catch (err) {
      console.error(
        '[Results] Save error:',
        err
      );

      if (wasSaved) {
        savedCompanyIds.add(
          companyId
        );
      } else {
        savedCompanyIds.delete(
          companyId
        );
      }

      paint(wasSaved);
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- Company modal ---------- */

  function openCompanyModal(
    r
  ) {
    const c = r.company;

    const name =
      c.companyName ||
      c.name ||
      'Unknown company';

    const desc =
      c.companyInformation ||
      c.description ||
      'No description available.';

    const email =
      c.email || '';

    const emailStatus =
      c.emailStatus || '';

    const phone =
      c.phoneNumber || '';

    const domain =
      c.domain ||
      c.officialWebsite ||
      '';

    const sizeLabel =
      getCompanySizeLabel(
        c.companySize ||
          c.size ||
          ''
      );

    const sourceUrls =
      Array.isArray(
        c.sourceUrls
      )
        ? c.sourceUrls
        : [];

    const gradCls =
      avatarGradientClass(name);

    const whyMatched =
      c.whyMatched || '';

    const emailBadge = !email
      ? ''
      : emailStatus ===
        'predicted'
        ? 'Predicted'
        : emailStatus ===
          'verified'
          ? 'Verified'
          : '';

    const domainLink = domain
      ? `<a href="${esc(
          domain.startsWith(
            'http'
          )
            ? domain
            : 'https://' +
                domain
        )}" target="_blank" rel="noopener">${esc(
          domain
        )}</a>`
      : '<span class="modal-muted">Not found</span>';

    const linkIcon =
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';

    let sourceHtml =
      '<span class="modal-muted">No sources available</span>';

    if (
      sourceUrls.length > 0
    ) {
      const initial =
        sourceUrls.slice(0, 3);

      const remaining =
        sourceUrls.length - 3;

      sourceHtml = `<ul class="modal-source-list">${initial
        .map(
          u =>
            `<li>${linkIcon}<a href="${esc(
              u
            )}" target="_blank" rel="noopener">${esc(
              u
            )}</a></li>`
        )
        .join('')}</ul>`;

      if (remaining > 0) {
        sourceHtml += `<div class="source-toggle-wrapper"><button class="source-toggle-btn" type="button" data-urls="${esc(
          JSON.stringify(
            sourceUrls.slice(3)
          )
        )}" data-count="${remaining}">+ Show ${remaining} more source${
          remaining !== 1 ? 's' : ''
        }</button></div><ul class="modal-source-list hidden-sources" style="display:none;"></ul>`;
      }
    }

    const html = `
      <div
        class="company-modal-overlay"
        id="companyModalOverlay"
      >
        <div
          class="company-modal-card"
          role="dialog"
          aria-modal="true"
        >
          <button
            class="company-modal-close"
            type="button"
            aria-label="Close"
          >
            &times;
          </button>

          <div class="company-modal-head">
            <div class="company-modal-avatar ${gradCls}">
              ${esc(initials(name))}
            </div>

            <div class="company-modal-headtext">
              <h2>${esc(name)}</h2>

              ${
                r.query
                  ? `<div class="company-modal-query">${esc(
                      r.query
                    )}</div>`
                  : ''
              }
            </div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">
              Description
            </div>

            <p class="company-modal-desc">
              ${esc(desc)}
            </p>
          </div>

          ${
            whyMatched
              ? `<div class="company-modal-section">
                  <div class="company-modal-label">
                    Why it matched
                  </div>

                  <p class="company-modal-desc">
                    ${esc(whyMatched)}
                  </p>
                </div>`
              : ''
          }

          <div class="company-modal-section">
            <div class="company-modal-label">
              Industry
            </div>

            <div class="company-modal-value">
              ${esc(
                c.industry ||
                  'Not found'
              )}
            </div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">
              Location
            </div>

            <div class="company-modal-value">
              ${esc(
                c.location ||
                  'Not found'
              )}
            </div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">
              Company Size
            </div>

            <div class="company-modal-value">
              ${esc(sizeLabel)}
            </div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">
              Email
            </div>

            <div class="company-modal-value">
              ${
                email
                  ? `<span>${esc(
                      email
                    )}</span>${
                      emailBadge
                        ? `<span class="modal-badge ${
                            emailStatus ===
                            'predicted'
                              ? 'is-predicted'
                              : 'is-verified'
                          }">${esc(
                            emailBadge
                          )}</span>`
                        : ''
                    }`
                  : '<span class="modal-muted">Not found</span>'
              }
            </div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">
              Phone
            </div>

            <div class="company-modal-value">
              ${
                phone
                  ? esc(phone)
                  : '<span class="modal-muted">Not found</span>'
              }
            </div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">
              Website
            </div>

            <div class="company-modal-value">
              ${domainLink}
            </div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">
              Source URLs
            </div>

            <div class="company-modal-value">
              ${sourceHtml}
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML(
      'beforeend',
      html
    );

    const overlay =
      document.getElementById(
        'companyModalOverlay'
      );

    const onKey = e => {
      if (e.key === 'Escape') {
        close();
      }
    };

    function close() {
      overlay.remove();

      document.removeEventListener(
        'keydown',
        onKey
      );
    }

    overlay.addEventListener(
      'click',
      e => {
        if (
          e.target === overlay
        ) {
          close();
        }
      }
    );

    overlay
      .querySelector(
        '.company-modal-close'
      )
      .addEventListener(
        'click',
        close
      );

    document.addEventListener(
      'keydown',
      onKey
    );

    const toggleBtn =
      overlay.querySelector(
        '.source-toggle-btn'
      );

    if (toggleBtn) {
      toggleBtn.addEventListener(
        'click',
        () => {
          const hiddenList =
            overlay.querySelector(
              '.hidden-sources'
            );

          const isHidden =
            hiddenList.style.display ===
            'none';

          const count =
            toggleBtn.dataset.count;

          if (isHidden) {
            const urls =
              JSON.parse(
                toggleBtn.dataset
                  .urls
              );

            hiddenList.innerHTML =
              urls
                .map(
                  u =>
                    `<li>${linkIcon}<a href="${esc(
                      u
                    )}" target="_blank" rel="noopener">${esc(
                      u
                    )}</a></li>`
                )
                .join('');

            hiddenList.style.display =
              'flex';

            toggleBtn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="18 15 12 9 6 15"/></svg> Show fewer sources`;
          } else {
            hiddenList.style.display =
              'none';

            hiddenList.innerHTML =
              '';

            toggleBtn.innerHTML = `+ Show ${count} more source${
              count !== '1'
                ? 's'
                : ''
            }`;
          }
        }
      );
    }
  }

  /* ---------- Boot ---------- */

  async function boot() {
    const {
      q,
      isNew
    } = readParamsFromURL();

    if (isNew) {
      stripNewParam();
    }

    injectSearchBar();

    showRecentSkeleton();

    renderQueryLine(
      q ? { q } : null
    );

    const resultPromise =
      fetchLeads();

    if (!q) {
      showAreaAIdle();

      el.placeholder.hidden = false;

      el.placeholder.innerHTML = `
        <div class="empty-state-card">
          <div class="empty-state-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>

          <h2 class="empty-state-title">
            No active search
          </h2>

          <p class="empty-state-desc">
            Start a company search from Home to see your results here.
          </p>

          <a
            href="Home.html"
            class="empty-state-btn"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z" />
            </svg>

            Go to Home
          </a>
        </div>
      `;

      const result =
        await resultPromise;

      if (result) {
        savedCompanyIds =
          new Set(
            result.savedCompanyIds
          );

        renderLeadsIntoAreaB(
          result.leads
        );
      } else {
        renderLeadsIntoAreaB(
          null
        );
      }

      flashRecentHeading();

      return;
    }

    currentParams = { q };

    if (!isNew) {
      showAreaAIdle();

      const result =
        await resultPromise;

      if (result) {
        savedCompanyIds =
          new Set(
            result.savedCompanyIds
          );

        renderLeadsIntoAreaB(
          result.leads
        );
      } else {
        renderLeadsIntoAreaB(
          null
        );
      }

      flashRecentHeading();

      return;
    }

    const result =
      await resultPromise;

    if (result) {
      savedCompanyIds = new Set(
        result.savedCompanyIds
      );

      renderLeadsIntoAreaB(
        result.leads
      );
    } else {
      renderLeadsIntoAreaB(null);
    }

    startResearch(
      currentParams
    );
  }

  el.retryBtn?.addEventListener(
    'click',
    () => {
      if (currentParams) {
        startResearch(
          currentParams
        );
      } else {
        location.href =
          'Home.html';
      }
    }
  );

  if (
    document.readyState ===
    'loading'
  ) {
    document.addEventListener(
      'DOMContentLoaded',
      boot
    );
  } else {
    boot();
  }
})();
