/* Results.js — Skyline AI Results page */

(() => {
  'use strict';

  const API_BASE =
    'https://skyline-backend-8s0b.onrender.com';

  const BACKEND_ENABLED = true;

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

    researchStatus:
      document.getElementById(
        'researchStatus'
      ),

    progressFill:
      document.getElementById(
        'progressFill'
      ),

    timeline:
      document.getElementById(
        'timeline'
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
  let currentLeads = [];

  let allCompanies = [];
  let filteredCompanies = [];
  let visibleCount = 0;
  let savedCompanyIds =
    new Set();
  let currentSearchTerm = '';

  let pipelineState = null;

  /* ---------- helpers ---------- */

  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (ch) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;'
        }[ch])
    );

  const initials = (n) =>
    String(n)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(
        (word) => word[0] || ''
      )
      .join('')
      .toUpperCase() || '?';

  function avatarGradientClass(
    name
  ) {
    const value =
      String(name || '').trim() ||
      '?';

    let hash =
      2166136261 >>> 0;

    for (
      let i = 0;
      i < value.length;
      i++
    ) {
      hash ^= value.charCodeAt(
        i
      );

      hash =
        Math.imul(
          hash,
          16777619
        ) >>> 0;
    }

    const index =
      (hash %
        AVATAR_PALETTE_SIZE) +
      1;

    return `avatar-g${index}`;
  }

  function generateCompanyId(
    company
  ) {
    const name = (
      company.companyName ||
      company.name ||
      ''
    )
      .toLowerCase()
      .replace(
        /[^a-z0-9]/g,
        ''
      );

    const domain = (
      company.officialWebsite ||
      company.domain ||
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
    sizeValue
  ) {
    if (!sizeValue) {
      return 'Startup (not confirmed)';
    }

    const value = String(
      sizeValue
    ).toLowerCase();

    if (
      value ===
      'Not publicly available'
    ) {
      return 'Startup (not confirmed)';
    }

    const cleaned = value.replace(
      /[,\s]/g,
      ''
    );

    const numberMatch =
      cleaned.match(/\d+/);

    if (numberMatch) {
      const count = parseInt(
        numberMatch[0],
        10
      );

      if (count >= 1 && count <= 10) {
        return 'Micro';
      }

      if (
        count >= 11 &&
        count <= 50
      ) {
        return 'Small';
      }

      if (
        count >= 51 &&
        count <= 250
      ) {
        return 'Medium';
      }

      if (
        count >= 251 &&
        count <= 1000
      ) {
        return 'Large';
      }

      if (count > 1000) {
        return 'Enterprise';
      }
    }

    if (value.includes('micro')) {
      return 'Micro';
    }

    if (value.includes('small')) {
      return 'Small';
    }

    if (
      value.includes('medium')
    ) {
      return 'Medium';
    }

    if (value.includes('large')) {
      return 'Large';
    }

    if (
      value.includes(
        'enterprise'
      )
    ) {
      return 'Enterprise';
    }

    if (
      value.includes('startup')
    ) {
      return 'Startup';
    }

    return 'Startup (not confirmed)';
  }

  function readParamsFromURL() {
    const params =
      new URLSearchParams(
        location.search
      );

    const query = (
      params.get('q') || ''
    ).trim();

    const isNew =
      params.get('new') === '1';

    if (!query) {
      return {
        q: null,
        isNew: false
      };
    }

    return {
      q: query,
      isNew
    };
  }

  function stripNewParam() {
    const params =
      new URLSearchParams(
        location.search
      );

    if (!params.has('new')) {
      return;
    }

    params.delete('new');

    const newUrl = `${
      location.pathname
    }${
      params.toString()
        ? `?${params.toString()}`
        : ''
    }`;

    history.replaceState(
      null,
      '',
      newUrl
    );
  }

  /* ---------- company normalization ---------- */

  function normalizeCompany(
    company
  ) {
    if (
      !company ||
      typeof company !== 'object'
    ) {
      return null;
    }

    const name =
      company.company_name ||
      company.companyName ||
      company.name ||
      'Unknown company';

    const website =
      company.official_website ||
      company.officialWebsite ||
      company.website ||
      company.domain ||
      '';

    const email =
      company.business_email ||
      company.businessEmail ||
      company.email ||
      '';

    const phone =
      company.phone ||
      company.phoneNumber ||
      company.phone_number ||
      '';

    const employeeCount =
      company.employee_count ||
      company.employeeCount ||
      company.companySize ||
      company.size ||
      '';

    const whyItMatches =
      company.why_it_matches ||
      company.whyItMatches ||
      company.whyMatched ||
      '';

    const sourceUrls =
      company.supporting_urls ||
      company.supportingUrls ||
      company.sourceUrls ||
      [];

    const location =
      company.location ||
      [
        company.city,
        company.country
      ]
        .filter(Boolean)
        .join(', ');

    return {
      companyName: name,
      name,

      officialWebsite:
        website,

      domain: website,

      companyInformation:
        company.description ||
        company.companyInformation ||
        'No description available.',

      description:
        company.description ||
        company.companyInformation ||
        'No description available.',

      industry:
        company.industry || '',

      location,

      city:
        company.city || '',

      country:
        company.country || '',

      email,

      emailStatus:
        company.emailStatus ||
        (email &&
        email !==
          'Not publicly available'
          ? 'verified'
          : ''),

      phoneNumber: phone,

      companySize:
        employeeCount,

      size: employeeCount,

      whyMatched:
        whyItMatches,

      sourceUrls: Array.isArray(
        sourceUrls
      )
        ? sourceUrls
        : [],

      lastVerified:
        company.last_verified ||
        company.lastVerified ||
        ''
    };
  }

  function normalizeCompanies(
    companies
  ) {
    if (
      !Array.isArray(companies)
    ) {
      return [];
    }

    return companies
      .map(normalizeCompany)
      .filter(Boolean);
  }

  function extractCompanies(
    payload
  ) {
    if (!payload) {
      return [];
    }

    const candidates = [
      payload.companies,
      payload.final_companies,
      payload.finalCompanies,
      payload.deliveryResult
        ?.final_companies,
      payload.deliveryResult
        ?.finalCompanies,
      payload.deliveryResult
        ?.companies,
      payload.validationResult
        ?.final_companies,
      payload.validationResult
        ?.finalCompanies
    ];

    for (const candidate of candidates) {
      if (
        Array.isArray(
          candidate
        ) &&
        candidate.length > 0
      ) {
        return normalizeCompanies(
          candidate
        );
      }
    }

    return [];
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

      return;
    }

    el.recentTitle.textContent =
      HEADING_ORIGINAL.title;

    if (el.recentSub) {
      el.recentSub.textContent =
        HEADING_ORIGINAL.sub;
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

  /* ---------- Area A ---------- */

  function showResearching() {
    el.researchCard.hidden = false;
    el.failedCard.hidden = true;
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
            <circle cx="11" cy="11" r="7"/>
            <path d="M21 21l-4.3-4.3"/>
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

  function showFailed() {
    el.researchCard.hidden = true;
    el.resultsList.hidden = true;
    el.placeholder.hidden = true;
    el.failedCard.hidden = false;
  }

  function renderQueryLine(
    params
  ) {
    el.queryLine.textContent =
      params && params.q
        ? params.q
        : '';
  }

  /* ---------- timeline ---------- */

  const STAGE_LABEL = {
    complete: 'Complete',
    active: 'In progress',
    waiting: 'Waiting'
  };

  const STAGE_PROGRESS = {
    1: 20,
    2: 40,
    3: 60,
    4: 80,
    5: 100
  };

  function setStage(
    stage,
    state
  ) {
    const node =
      el.timeline.querySelector(
        `[data-stage="${stage}"]`
      );

    if (!node) {
      return;
    }

    node.dataset.state = state;

    node.querySelector(
      '.tstatus'
    ).textContent =
      STAGE_LABEL[state] ||
      'Waiting';

    el.progressFill.style.width = `${
      STAGE_PROGRESS[stage] || 0
    }%`;

    el.progressFill.classList.toggle(
      'is-complete',
      state === 'complete'
    );
  }

  function markAllComplete() {
    [1, 2, 3, 4, 5].forEach(
      (stage) =>
        setStage(
          stage,
          'complete'
        )
    );

    el.progressFill.style.width =
      '100%';

    el.researchStatus.textContent =
      'Research completed';
  }

  function setStatusText(text) {
    el.researchStatus.textContent =
      text;
  }

  /* ---------- company card ---------- */

  function companyCard(company) {
    const name =
      company.companyName ||
      company.name ||
      'Unknown company';

    const industry =
      company.industry || '';

    const location =
      company.location || '';

    const description =
      company.companyInformation ||
      company.description ||
      'No description available.';

    const size =
      company.companySize ||
      company.size ||
      '';

    const website =
      company.officialWebsite ||
      company.domain ||
      '';

    const email =
      company.email || '';

    const predicted =
      company.emailStatus ===
      'predicted';

    const gradientClass =
      avatarGradientClass(name);

    return `
      <article class="company">
        <div class="company-logo ${gradientClass}">
          ${esc(initials(name))}
        </div>

        <div class="company-body">
          <h3 class="company-name">
            ${esc(name)}
          </h3>

          <div class="company-meta">
            ${
              industry
                ? `<span class="meta">${esc(industry)}</span>`
                : ''
            }

            ${
              location
                ? `
                  <span class="meta meta-with-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                      <circle cx="12" cy="10" r="3"/>
                    </svg>
                    ${esc(location)}
                  </span>
                `
                : ''
            }

            ${
              size
                ? `<span class="meta">${esc(size)}</span>`
                : ''
            }

            ${
              website
                ? `<span class="meta">${esc(website)}</span>`
                : ''
            }
          </div>

          <p class="company-desc">
            ${esc(description)}
          </p>

          <div class="company-foot">
            ${
              email
                ? `<span class="company-size${predicted ? ' is-predicted' : ''}">${esc(email)}${predicted ? ' (predicted)' : ''}</span>`
                : ''
            }
          </div>
        </div>
      </article>
    `;
  }

  /* ---------- leads ---------- */

  async function fetchLeads() {
    if (!BACKEND_ENABLED) {
      return {
        leads: [],
        savedCompanyIds: []
      };
    }

    try {
      const response =
        await fetch(
          `${API_BASE}/api/leads`,
          {
            credentials:
              'include'
          }
        );

      if (!response.ok) {
        throw new Error(
          'leads fetch failed'
        );
      }

      const data =
        await response.json();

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
    } catch (error) {
      console.warn(
        '[Results] /api/leads error:',
        error
      );

      return null;
    }
  }

  /* ---------- search bar ---------- */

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
        <circle cx="11" cy="11" r="7"/>
        <path d="M21 21l-4.3-4.3"/>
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

    const input =
      document.getElementById(
        'recentSearchInput'
      );

    input.addEventListener(
      'input',
      (event) => {
        currentSearchTerm =
          event.target.value
            .trim()
            .toLowerCase();

        applySearchFilter();
      }
    );
  }

  function applySearchFilter() {
    if (!currentSearchTerm) {
      filteredCompanies = [
        ...allCompanies
      ];
    } else {
      filteredCompanies =
        allCompanies.filter(
          (result) => {
            const name = (
              result.company
                .companyName ||
              result.company.name ||
              ''
            ).toLowerCase();

            return name.includes(
              currentSearchTerm
            );
          }
        );
    }

    visibleCount = 0;

    renderFilteredList();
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
            <circle cx="11" cy="11" r="7"/>
            <path d="M21 21l-4.3-4.3"/>
          </svg>

          <span>No companies found matching "${esc(
            currentSearchTerm
          )}"</span>
        </div>
      `;

      return;
    }

    el.recentList.innerHTML = `
      <div id="paginated-companies"></div>
      <div class="pagination-footer">
        <div id="pagination-counter" class="pagination-counter"></div>
        <button id="load-more-btn" class="load-more-bar" type="button">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="16"/>
            <line x1="8" y1="12" x2="16" y2="12"/>
          </svg>
          Load more companies
        </button>
      </div>
    `;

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

  function renderNextBatchSync() {
    const container =
      document.getElementById(
        'paginated-companies'
      );

    const button =
      document.getElementById(
        'load-more-btn'
      );

    const counter =
      document.getElementById(
        'pagination-counter'
      );

    if (
      !container ||
      !button ||
      !counter
    ) {
      return;
    }

    const nextBatch =
      filteredCompanies.slice(
        visibleCount,
        visibleCount + PAGE_SIZE
      );

    visibleCount +=
      nextBatch.length;

    const html = nextBatch
      .map(
        (result, index) =>
          savedCompanyRow(
            result,
            visibleCount -
              nextBatch.length +
              index
          )
      )
      .join('');

    container.insertAdjacentHTML(
      'beforeend',
      html
    );

    attachRowListeners(
      container
    );

    updatePagination(
      container,
      button,
      counter
    );
  }

  function attachRowListeners(
    container
  ) {
    container
      .querySelectorAll(
        '.company-action-bar'
      )
      .forEach((bar) => {
        if (
          bar.dataset.listenerAttached
        ) {
          return;
        }

        const index = parseInt(
          bar.dataset.idx,
          10
        );

        if (
          isNaN(index) ||
          !filteredCompanies[
            index
          ]
        ) {
          return;
        }

        const viewButton =
          bar.querySelector(
            '.action-view'
          );

        if (viewButton) {
          viewButton.addEventListener(
            'click',
            (event) => {
              event.stopPropagation();

              openCompanyModal(
                filteredCompanies[
                  index
                ]
              );
            }
          );
        }

        const openButton =
          bar.querySelector(
            '.action-open'
          );

        if (openButton) {
          openButton.addEventListener(
            'click',
            () => {
              window.location.href =
                'Home.html';
            }
          );
        }

        bar.dataset.listenerAttached =
          'true';
      });

    container
      .querySelectorAll(
        '.save-company-btn'
      )
      .forEach((button) => {
        if (
          button.dataset
            .listenerAttached
        ) {
          return;
        }

        const index = parseInt(
          button.dataset.idx,
          10
        );

        if (
          isNaN(index) ||
          !filteredCompanies[
            index
          ]
        ) {
          return;
        }

        button.addEventListener(
          'click',
          (event) => {
            event.stopPropagation();

            toggleSaveCompany(
              button,
              filteredCompanies[
                index
              ].company
            );
          }
        );

        button.dataset.listenerAttached =
          'true';
      });
  }

  function updatePagination(
    container,
    button,
    counter
  ) {
    const total =
      filteredCompanies.length;

    if (
      visibleCount >= total
    ) {
      counter.innerHTML = `Showing all <strong>${total}</strong> companies`;

      button.style.display =
        'none';

      return;
    }

    counter.innerHTML = `Showing <strong>${visibleCount}</strong> of <strong>${total}</strong> companies`;

    button.style.display = '';
  }

  /* ---------- Area B ---------- */

  function renderLeadsIntoAreaB(
    leads
  ) {
    if (leads === null) {
      el.recentList.innerHTML = `
        <div class="recent-empty">
          <span class="re-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5">
              <circle cx="11" cy="11" r="7"/>
              <path d="M21 21l-4.3-4.3"/>
            </svg>
          </span>
          <span>Could not load saved companies.</span>
        </div>
      `;

      return;
    }

    allCompanies = [];

    leads.forEach((lead) => {
      const companies =
        Array.isArray(
          lead.companies
        )
          ? lead.companies
          : [];

      companies.forEach(
        (company) => {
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
      allCompanies.length === 0
    ) {
      el.recentList.innerHTML = `
        <div class="recent-empty">
          <span class="re-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5">
              <circle cx="11" cy="11" r="7"/>
              <path d="M21 21l-4.3-4.3"/>
            </svg>
          </span>
          <span>No saved companies yet. Start a search from the Home page.</span>
        </div>
      `;

      return;
    }

    filteredCompanies = [
      ...allCompanies
    ];

    visibleCount = 0;

    el.recentList.innerHTML = `
      <div id="paginated-companies"></div>
      <div class="pagination-footer">
        <div id="pagination-counter" class="pagination-counter"></div>
        <button id="load-more-btn" class="load-more-bar" type="button">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="16"/>
            <line x1="8" y1="12" x2="16" y2="12"/>
          </svg>
          Load more companies
        </button>
      </div>
    `;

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

  function loadNextBatch() {
    const container =
      document.getElementById(
        'paginated-companies'
      );

    const button =
      document.getElementById(
        'load-more-btn'
      );

    const counter =
      document.getElementById(
        'pagination-counter'
      );

    if (
      !container ||
      !button ||
      !counter
    ) {
      return;
    }

    if (button.disabled) {
      return;
    }

    button.disabled = true;

    button.innerHTML = `<span class="loading-spinner"></span> Loading more companies…`;

    setTimeout(() => {
      const nextBatch =
        filteredCompanies.slice(
          visibleCount,
          visibleCount +
            PAGE_SIZE
        );

      visibleCount +=
        nextBatch.length;

      const html = nextBatch
        .map(
          (result, index) =>
            savedCompanyRow(
              result,
              visibleCount -
                nextBatch.length +
                index
            )
        )
        .join('');

      container.insertAdjacentHTML(
        'beforeend',
        html
      );

      attachRowListeners(
        container
      );

      const total =
        filteredCompanies.length;

      if (
        visibleCount >= total
      ) {
        counter.innerHTML = `Showing all <strong>${total}</strong> companies`;

        button.style.display =
          'none';

        return;
      }

      counter.innerHTML = `Showing <strong>${visibleCount}</strong> of <strong>${total}</strong> companies`;

      button.disabled = false;

      button.innerHTML = `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00DFFF" stroke-width="2">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="16"/>
          <line x1="8" y1="12" x2="16" y2="12"/>
        </svg>
        Load more companies
      `;
    }, 400);
  }

  function handleLoadMore() {
    if (currentSearchTerm) {
      renderNextBatchSync();
      return;
    }

    loadNextBatch();
  }

  /* ---------- saved company row ---------- */

  function savedCompanyRow(
    result,
    index
  ) {
    const company =
      result.company;

    const name =
      company.companyName ||
      company.name ||
      'Unknown company';

    const query =
      result.query || '';

    const location =
      company.location || '';

    const sizeLabel =
      getCompanySizeLabel(
        company.companySize ||
          company.size ||
          ''
      );

    const gradientClass =
      avatarGradientClass(
        name
      );

    const companyId =
      generateCompanyId(
        company
      );

    const isSaved =
      savedCompanyIds.has(
        companyId
      );

    return `
      <article
        class="saved-company-row"
        data-idx="${index}"
      >
        <div class="saved-company-top">
          <div class="saved-company-avatar ${gradientClass}">
            ${esc(initials(name))}
          </div>

          <div class="saved-company-body">
            <div class="saved-company-name">
              ${esc(name)}
            </div>

            ${
              query
                ? `<div class="saved-company-query">${esc(query)}</div>`
                : ''
            }

            ${
              location
                ? `
                  <div class="saved-company-location">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                      <circle cx="12" cy="10" r="3"/>
                    </svg>
                    ${esc(location)}
                  </div>
                `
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
              data-idx="${index}"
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
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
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
          data-idx="${index}"
        >
          <button
            class="action-btn action-view"
            type="button"
          >
            View details
          </button>

          <div class="action-divider"></div>

          <button
            class="action-btn action-open"
            type="button"
          >
            Open results
          </button>
        </div>
      </article>
    `;
  }

  async function toggleSaveCompany(
    button,
    company
  ) {
    const companyId =
      generateCompanyId(
        company
      );

    const isCurrentlySaved =
      savedCompanyIds.has(
        companyId
      );

    const wasSaved =
      isCurrentlySaved;

    if (isCurrentlySaved) {
      savedCompanyIds.delete(
        companyId
      );

      button.classList.remove(
        'is-saved'
      );

      button.querySelector(
        'span'
      ).textContent = 'Save';

      button
        .querySelector('svg')
        .setAttribute(
          'fill',
          'none'
        );
    } else {
      savedCompanyIds.add(
        companyId
      );

      button.classList.add(
        'is-saved'
      );

      button.querySelector(
        'span'
      ).textContent = 'Saved';

      button
        .querySelector('svg')
        .setAttribute(
          'fill',
          'currentColor'
        );
    }

    button.disabled = true;

    try {
      const method = wasSaved
        ? 'DELETE'
        : 'POST';

      const url = wasSaved
        ? `${API_BASE}/api/leads/save-company/${encodeURIComponent(
            companyId
          )}`
        : `${API_BASE}/api/leads/save-company`;

      const response =
        await fetch(url, {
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
        });

      if (
        !response.ok
      ) {
        throw new Error(
          `HTTP ${response.status}`
        );
      }
    } catch (error) {
      console.error(
        'Save error:',
        error
      );

      if (wasSaved) {
        savedCompanyIds.add(
          companyId
        );

        button.classList.add(
          'is-saved'
        );

        button.querySelector(
          'span'
        ).textContent = 'Saved';

        button
          .querySelector('svg')
          .setAttribute(
            'fill',
            'currentColor'
          );
      } else {
        savedCompanyIds.delete(
          companyId
        );

        button.classList.remove(
          'is-saved'
        );

        button.querySelector(
          'span'
        ).textContent = 'Save';

        button
          .querySelector('svg')
          .setAttribute(
            'fill',
            'none'
          );
      }
    } finally {
      button.disabled = false;
    }
  }

  /* ---------- company modal ---------- */

  function openCompanyModal(
    result
  ) {
    const company =
      result.company;

    const name =
      company.companyName ||
      company.name ||
      'Unknown company';

    const description =
      company.companyInformation ||
      company.description ||
      'No description available.';

    const email =
      company.email || '';

    const emailStatus =
      company.emailStatus || '';

    const phone =
      company.phoneNumber || '';

    const query =
      result.query || '';

    const gradientClass =
      avatarGradientClass(
        name
      );

    const industry =
      company.industry || '';

    const location =
      company.location || '';

    const companySize =
      company.companySize ||
      company.size || '';

    const website =
      company.officialWebsite ||
      company.domain || '';

    const sizeLabel =
      getCompanySizeLabel(
        companySize
      );

    const whyMatched =
      company.whyMatched || '';

    const sourceUrls =
      Array.isArray(
        company.sourceUrls
      )
        ? company.sourceUrls
        : [];

    const lastVerified =
      company.lastVerified || '';

    let cleanDate = '';

    if (lastVerified) {
      try {
        const date = new Date(
          lastVerified
        );

        if (
          !isNaN(
            date.getTime()
          )
        ) {
          cleanDate =
            date.toLocaleDateString(
              'en-US',
              {
                year: 'numeric',
                month: 'long',
                day: '2-digit'
              }
            );
        } else {
          cleanDate =
            lastVerified;
        }
      } catch {
        cleanDate =
          lastVerified;
      }
    }

    const emailBadge = !email
      ? 'Not found'
      : emailStatus ===
        'predicted'
      ? 'Predicted'
      : emailStatus ===
        'verified'
      ? 'Verified'
      : '';

    const websiteLink = website
      ? `<a href="${esc(
          website.startsWith(
            'http'
          )
            ? website
            : `https://${website}`
        )}" target="_blank" rel="noopener">${esc(
          website
        )}</a>`
      : '<span class="modal-muted">Not found</span>';

    let sourceUrlsHtml = '';

    if (
      sourceUrls.length > 0
    ) {
      const initialSources =
        sourceUrls.slice(0, 3);

      const remainingCount =
        sourceUrls.length - 3;

      sourceUrlsHtml = `<ul class="modal-source-list">
        ${initialSources
          .map(
            (url) => `
              <li>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
                </svg>
                <a href="${esc(
                  url
                )}" target="_blank" rel="noopener">${esc(
                  url
                )}</a>
              </li>
            `
          )
          .join('')}
      </ul>`;

      if (
        remainingCount > 0
      ) {
        sourceUrlsHtml += `
          <div class="source-toggle-wrapper">
            <button
              class="source-toggle-btn"
              type="button"
              data-urls="${esc(
                JSON.stringify(
                  sourceUrls.slice(
                    3
                  )
                )
              )}"
              data-count="${remainingCount}"
            >
              + Show ${remainingCount} more source${
                remainingCount !== 1
                  ? 's'
                  : ''
              }
            </button>
          </div>

          <ul
            class="modal-source-list hidden-sources"
            style="display: none;"
          ></ul>
        `;
      }
    } else {
      sourceUrlsHtml =
        '<span class="modal-muted">No sources available</span>';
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
            <div class="company-modal-avatar ${gradientClass}">
              ${esc(initials(name))}
            </div>

            <div class="company-modal-headtext">
              <h2>${esc(name)}</h2>

              ${
                query
                  ? `<div class="company-modal-query">${esc(query)}</div>`
                  : ''
              }
            </div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">
              Description
            </div>

            <p class="company-modal-desc">
              ${esc(description)}
            </p>
          </div>

          ${
            whyMatched
              ? `
                <div class="company-modal-section">
                  <div class="company-modal-label">
                    Why it matched
                  </div>

                  <p class="company-modal-desc">
                    ${esc(whyMatched)}
                  </p>
                </div>
              `
              : ''
          }

          ${
            industry
              ? `
                <div class="company-modal-section">
                  <div class="company-modal-label">
                    Industry
                  </div>

                  <div class="company-modal-value">
                    ${esc(industry)}
                  </div>
                </div>
              `
              : ''
          }

          ${
            location
              ? `
                <div class="company-modal-section">
                  <div class="company-modal-label">
                    Location
                  </div>

                  <div class="company-modal-value">
                    ${esc(location)}
                  </div>
                </div>
              `
              : ''
          }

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
                  ? `<span>${esc(email)}</span>${
                      emailBadge
                        ? `<span class="modal-badge ${emailStatus === 'predicted' ? 'is-predicted' : emailStatus === 'verified' ? 'is-verified' : ''}">${esc(emailBadge)}</span>`
                        : ''
                    }`
                  : '<span class="modal-muted">Not publicly available</span>'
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
                  : '<span class="modal-muted">Not publicly available</span>'
              }
            </div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">
              Website
            </div>

            <div class="company-modal-value">
              ${websiteLink}
            </div>
          </div>

          <div class="company-modal-section">
            <div class="company-modal-label">
              Source URLs
            </div>

            <div class="company-modal-value">
              ${sourceUrlsHtml}
            </div>
          </div>

          ${
            cleanDate
              ? `
                <div class="company-modal-section">
                  <div class="company-modal-label">
                    Last Verified
                  </div>

                  <div class="company-modal-value">
                    ${esc(cleanDate)}
                  </div>
                </div>
              `
              : ''
          }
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

    const close = () =>
      overlay.remove();

    overlay.addEventListener(
      'click',
      (event) => {
        if (
          event.target ===
          overlay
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

    const toggleButton =
      overlay.querySelector(
        '.source-toggle-btn'
      );

    if (toggleButton) {
      toggleButton.addEventListener(
        'click',
        () => {
          const hiddenList =
            overlay.querySelector(
              '.hidden-sources'
            );

          const isHidden =
            hiddenList.style
              .display === 'none';

          const urls =
            JSON.parse(
              toggleButton.dataset
                .urls
            );

          const count =
            toggleButton.dataset
              .count;

          if (isHidden) {
            hiddenList.innerHTML =
              urls
                .map(
                  (url) => `
                    <li>
                      <a href="${esc(
                        url
                      )}" target="_blank" rel="noopener">${esc(
                        url
                      )}</a>
                    </li>
                  `
                )
                .join('');

            hiddenList.style.display =
              'flex';

            toggleButton.innerHTML =
              'Show fewer sources';

            return;
          }

          hiddenList.style.display =
            'none';

          hiddenList.innerHTML =
            '';

          toggleButton.innerHTML = `+ Show ${count} more source${
            count !== 1 ? 's' : ''
          }`;
        }
      );
    }

    document.addEventListener(
      'keydown',
      function escapeHandler(
        event
      ) {
        if (
          event.key === 'Escape'
        ) {
          close();

          document.removeEventListener(
            'keydown',
            escapeHandler
          );
        }
      },
      {
        once: true
      }
    );
  }

  /* ---------- SSE pipeline ---------- */

  function startResearch(
    params
  ) {
    currentParams = params;
    lastCompanies = [];

    showResearching();

    setStatusText(
      'Research in progress'
    );

    setStage(1, 'complete');
    setStage(2, 'complete');
    setStage(3, 'active');
    setStage(4, 'waiting');
    setStage(5, 'waiting');

    if (!BACKEND_ENABLED) {
      return;
    }

    streamSearch(
      params
    ).catch((error) => {
      console.error(
        'stream error:',
        error
      );

      showFailed();
    });
  }

  async function streamSearch(
    params
  ) {
    const response =
      await fetch(
        `${API_BASE}/api/search/stream`,
        {
          method: 'POST',

          headers: {
            'Content-Type':
              'application/json',
            Accept:
              'text/event-stream'
          },

          credentials:
            'include',

          body: JSON.stringify({
            q: params.q,
            locations: [],
            industries: [],
            sizes: []
          })
        }
      );

    if (
      !response.ok ||
      !response.body
    ) {
      throw new Error(
        `HTTP ${response.status}`
      );
    }

    const reader =
      response.body.getReader();

    const decoder =
      new TextDecoder(
        'utf-8'
      );

    let buffer = '';

    while (true) {
      const { value, done } =
        await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(
        value,
        {
          stream: true
        }
      );

      let index;

      while (
        (index =
          buffer.indexOf(
            '\n\n'
          )) !== -1
      ) {
        const frame =
          buffer.slice(
            0,
            index
          );

        buffer = buffer.slice(
          index + 2
        );

        handleFrame(frame);

        if (
          loadState() ===
            'COMPLETE' ||
          loadState() ===
            'FAILED'
        ) {
          return;
        }
      }
    }
  }

  const loadState = () =>
    pipelineState;

  const saveState = (state) => {
    pipelineState = state;
  };

  function handleFrame(frame) {
    let event = 'message';
    const data = [];

    frame
      .split('\n')
      .forEach((line) => {
        if (
          line.startsWith(
            'event:'
          )
        ) {
          event = line
            .slice(6)
            .trim();

          return;
        }

        if (
          line.startsWith(
            'data:'
          )
        ) {
          data.push(
            line.slice(5).trim()
          );
        }
      });

    if (data.length === 0) {
      return;
    }

    let payload;

    try {
      payload = JSON.parse(
        data.join('\n')
      );
    } catch {
      payload =
        data.join('\n');
    }

    console.log(
      '[Results] SSE event received',
      {
        event,
        payload
      }
    );

    switch (event) {
      case 'research_started':
        setStage(3, 'active');
        break;

      case 's1':
        setStage(1, 'complete');
        break;

      case 's2':
        setStage(2, 'complete');
        break;

      case 's3':
        setStage(3, 'complete');
        setStage(4, 'active');
        break;

      case 's4':
        setStage(4, 'complete');
        setStage(5, 'active');
        break;

      case 's5':
      case 'delivery_complete':
      case 'research_completed':
      case 'done': {
        const companies =
          extractCompanies(
            payload
          );

        if (
          companies.length > 0
        ) {
          lastCompanies =
            companies;
        }

        setStage(5, 'complete');

        if (
          companies.length > 0
        ) {
          onComplete(
            companies
          );
        }

        break;
      }

      case 'error':
        saveState('FAILED');
        showFailed();
        break;

      default: {
        const companies =
          extractCompanies(
            payload
          );

        if (
          companies.length > 0
        ) {
          lastCompanies =
            companies;

          onComplete(
            companies
          );
        }
      }
    }
  }

  async function onComplete(
    companies
  ) {
    const normalizedCompanies =
      normalizeCompanies(
        companies
      );

    markAllComplete();
    saveState('COMPLETE');

    setTimeout(() => {
      showAreaAComplete(
        normalizedCompanies
      );
    }, 500);

    const result =
      await fetchLeads();

    if (result) {
      currentLeads =
        result.leads;

      savedCompanyIds = new Set(
        result.savedCompanyIds
      );

      renderLeadsIntoAreaB(
        result.leads
      );
    }
  }

  /* ---------- retry ---------- */

  el.retryBtn.addEventListener(
    'click',
    () => {
      if (currentParams) {
        startResearch(
          currentParams
        );

        return;
      }

      location.href =
        'Home.html';
    }
  );

  /* ---------- boot ---------- */

  async function boot() {
    const { q, isNew } =
      readParamsFromURL();

    if (isNew) {
      stripNewParam();
    }

    injectSearchBar();

    showRecentSkeleton();

    const resultPromise =
      fetchLeads();

    renderQueryLine(
      q ? { q } : null
    );

    if (!q) {
      el.researchCard.hidden =
        true;

      el.failedCard.hidden =
        true;

      el.resultsList.hidden =
        true;

      el.placeholder.hidden =
        false;

      el.placeholder.innerHTML = `
        <div class="empty-state-card">
          <div class="empty-state-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <circle cx="11" cy="11" r="8"/>
              <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
          </div>

          <h2 class="empty-state-title">
            No active search
          </h2>

          <p class="empty-state-desc">
            Start a company search from Home to see your results here.
          </p>

          <a href="Home.html" class="empty-state-btn">
            Go to Home
          </a>
        </div>
      `;

      const result =
        await resultPromise;

      if (result) {
        currentLeads =
          result.leads;

        savedCompanyIds = new Set(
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

    const result =
      await resultPromise;

    if (result) {
      currentLeads =
        result.leads;

      savedCompanyIds = new Set(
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

    if (isNew) {
      startResearch(
        currentParams
      );

      return;
    }

    showAreaAIdle();

    flashRecentHeading();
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

  document.addEventListener(
    'DOMContentLoaded',
    boot
  );
})();
