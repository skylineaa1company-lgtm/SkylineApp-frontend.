(() => {
  'use strict';

  const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';
  const REQUEST_TIMEOUT_MS = 20000;
  const PAGE_SIZE = 12;
  const PLAN_LABELS = { free: 'Free plan', starter: 'Starter', pro: 'Pro', business: 'Business', enterprise: 'Enterprise' };

  // ---------- tiny helpers ----------
  const $ = (id) => document.getElementById(id);

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'text') node.textContent = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k === 'class') node.className = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : String(v));
    }
    for (const child of children) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child);
    }
    return node;
  }

  async function api(path, { method = 'GET', body, timeout = REQUEST_TIMEOUT_MS } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(`${BACKEND_URL}${path}`, {
        method,
        credentials: 'include',
        headers: body ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal
      });
      let payload = {};
      try { payload = await res.json(); } catch { /* non-JSON */ }
      return { ok: res.ok, status: res.status, payload };
    } finally {
      clearTimeout(timer);
    }
  }

  let toastTimer = null;
  function toast(message) {
    const node = $('toast');
    node.textContent = message;
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('show'), 3200);
  }

  function notice(title, message, kind = 'info') {
    const host = $('noticeHost');
    const node = el('div', { class: `notice ${kind}` }, el('b', { text: title }), el('span', { text: message || '' }));
    host.append(node);
    setTimeout(() => node.remove(), 9000);
  }

  function formatDate(value) {
    try {
      return new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  }

  function priceLabel(t) {
    return Number(t.priceCredits || 0) === 0 ? 'Free' : `${Number(t.priceCredits)} credit${Number(t.priceCredits) === 1 ? '' : 's'}`;
  }

  function starsLabel(metrics) {
    if (metrics && metrics.ratingAverage) return `★ ${metrics.ratingAverage} (${metrics.ratingCount} rating${metrics.ratingCount === 1 ? '' : 's'})`;
    return null;
  }

  // ---------- auth + plan ----------
  function redirectToLogin() {
    window.location.href = 'Login.html';
  }

  async function checkSessionAndPlan() {
    const session = await api('/api/auth/me');
    if (session.status === 401 || session.status === 403) {
      redirectToLogin();
      return false;
    }
    if (!session.ok) {
      $('bootMessage').textContent = 'Could not verify your session. Retrying…';
    }
    // Best-effort plan pill.
    const sub = await api('/api/subscription/me');
    if (sub.ok && sub.payload) {
      const tier = String(sub.payload.tier || sub.payload.subscriptionTier || 'free');
      $('planName').textContent = PLAN_LABELS[tier] || `${tier.charAt(0).toUpperCase()}${tier.slice(1)} plan`;
      $('planLoading').hidden = true;
      $('planPill').hidden = false;
    } else {
      $('planLoading').hidden = true;
      $('planError').hidden = false;
    }
    return true;
  }

  // ---------- state ----------
  const state = {
    tab: 'discover',
    q: '',
    industry: '',
    country: '',
    price: '',
    sort: 'popular',
    page: 1,
    hasMore: false,
    loading: false,
    unlocked: null,   // cached /mine response
    detail: null,     // template currently open in drawer
    rating: 0,
    editing: null,    // template being edited
    hidden: new Set(loadHidden())
  };

  function loadHidden() {
    try { return JSON.parse(localStorage.getItem('skyline_library_hidden') || '[]'); } catch { return []; }
  }
  function persistHidden() {
    try { localStorage.setItem('skyline_library_hidden', JSON.stringify([...state.hidden])); } catch { /* ignore */ }
  }

  const catalog = $('catalog');
  const emptyState = $('emptyState');
  const loadingState = $('loadingState');
  const loadMoreRow = $('loadMoreRow');

  // ---------- filters ----------
  const INDUSTRY_OPTIONS = ['B2B software', 'Financial technology', 'Healthcare', 'Professional services', 'Manufacturing', 'Retail & e-commerce', 'Logistics', 'Education', 'Real estate', 'Energy'];
  const COUNTRY_OPTIONS = ['United States', 'Nigeria', 'United Kingdom', 'Canada', 'Ghana', 'Kenya', 'South Africa', 'India', 'Germany', 'United Arab Emirates'];

  function fillSelect(node, options, placeholder) {
    node.append(el('option', { value: '', text: placeholder }));
    for (const opt of options) node.append(el('option', { value: opt, text: opt }));
  }

  // ---------- discover rendering ----------
  function cardNode(t) {
    const metrics = t.metrics || {};
    const stars = starsLabel(metrics);
    const criteria = t.criteriaPreview || {};
    const sizeText = criteria.minEmployees || criteria.maxEmployees
      ? `${criteria.minEmployees ?? 'Any'}–${criteria.maxEmployees ?? 'Any'} employees`
      : 'Any size';
    const criteriaLine = [
      criteria.industry ? `Industry: ${criteria.industry}` : null,
      criteria.locations && criteria.locations.length ? `Location: ${criteria.locations.join(' · ')}` : null,
      `Size: ${sizeText}`,
      criteria.signals && criteria.signals.length ? `Signals: ${criteria.signals.join(' · ')}` : null
    ].filter(Boolean).join(' — ');

    const isOwner = t.isOwner === true || Boolean(state.unlocked && (state.unlocked.owned || []).some((o) => o.id === t.id));
    const unlocked = Boolean(t.isUnlocked) || isOwner;

    const actions = el('div', { class: 'card-actions' },
      el('button', {
        class: 'small-btn', type: 'button', text: 'Preview',
        onclick: () => openDrawer(t.id)
      }),
      unlocked
        ? el('button', {
            class: 'small-btn primary', type: 'button', text: 'Use template',
            onclick: () => useTemplate(t)
          })
        : el('button', {
            class: 'small-btn primary', type: 'button',
            text: Number(t.priceCredits || 0) === 0 ? 'Use free' : 'Unlock',
            onclick: () => openDrawer(t.id)
          })
    );

    const badgeRow = el('div', { class: 'badge-row' });
    if (t.isOfficial) badgeRow.append(el('span', { class: 'state-badge official', text: '✓ By Skyline' }));
    if (t.reviewedByAi && t.status !== 'rejected') badgeRow.append(el('span', { class: 'state-badge reviewed', text: '✓ Reviewed' }));
    if (unlocked && !isOwner) badgeRow.append(el('span', { class: 'state-badge published', text: 'Unlocked' }));
    if (isOwner && t.status) {
      const map = { published: ['published', 'Published'], pending_review: ['pending', 'In review queue'], rejected: ['rejected', 'Not approved'], archived: ['archived', 'Archived'] };
      const [cls, label] = map[t.status] || ['', t.status];
      badgeRow.append(el('span', { class: `state-badge ${cls}`, text: label }));
    }

    return el('article', { class: 'card', 'data-id': t.id },
      el('div', { class: 'card-head' },
        el('span', { class: 'creator' },
          el('span', { class: 'creator-dot', text: (t.creatorDisplayName || 'Skyline').slice(0, 2).toUpperCase() }),
          `By ${t.creatorDisplayName || 'Skyline community member'}`
        ),
        el('span', { class: `price${Number(t.priceCredits || 0) === 0 ? ' free' : ''}`, text: priceLabel(t) })
      ),
      el('h2', { text: t.title }),
      el('p', { class: 'desc', text: t.summary }),
      el('div', { class: 'tags' },
        ...(t.tags || []).slice(0, 5).map((tag) => el('span', { class: 'tag', text: tag }))
      ),
      el('div', { class: 'criteria' },
        el('strong', { text: 'Preview criteria' }),
        el('span', { text: criteriaLine || 'Criteria shared by the creator.' })
      ),
      el('div', { class: 'stats' },
        el('span', { class: 'stat', text: `◷ ${metrics.completedRuns || 0} research run${Number(metrics.completedRuns) === 1 ? '' : 's'}` }),
        stars ? el('span', { class: 'stat stars', text: stars }) : null,
        t.isOfficial && t.validatedCount ? el('span', { class: 'stat tested', text: `◉ Tested live: ${t.validatedCount} companies` }) : null
      ),
      badgeRow.childElementCount ? badgeRow : null,
      el('div', { class: 'card-footer' },
        el('small', { text: t.isOfficial ? 'Free forever · Curated by Skyline AI · validated by a real research run.' : (Number(t.priceCredits || 0) === 0 ? 'Free to add to your template library.' : 'Unlock once; research runs cost normal credits.') }),
        actions
      )
    );
  }

  function setLoading(on) {
    state.loading = on;
    catalog.setAttribute('aria-busy', on ? 'true' : 'false');
    loadingState.hidden = !on;
  }

  async function loadDiscover({ append = false } = {}) {
    if (state.loading) return;
    setLoading(true);
    emptyState.hidden = true;
    if (!append) catalog.replaceChildren();

    const params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.industry) params.set('industry', state.industry);
    if (state.country) params.set('country', state.country);
    if (state.price) params.set('price', state.price);
    params.set('sort', state.sort);
    params.set('page', String(state.page));
    params.set('limit', String(PAGE_SIZE));

    const res = await api(`/api/templates/discover?${params.toString()}`);
    setLoading(false);

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) return redirectToLogin();
      notice('Could not load templates', 'The library is temporarily unavailable. Please try again.', 'error');
      if (!append && !catalog.childElementCount) {
        emptyState.hidden = false;
        $('emptyTitle').textContent = 'Something went wrong';
        $('emptyMessage').textContent = 'We could not load the template library. Please try again.';
      }
      return;
    }

    const rows = (res.payload.templates || []).filter((t) => !state.hidden.has(t.id));
    for (const t of rows) catalog.append(cardNode(t));

    state.hasMore = Boolean(res.payload.hasMore) && rows.length > 0;
    loadMoreRow.hidden = !state.hasMore;

    if (!catalog.childElementCount) {
      emptyState.hidden = false;
      $('emptyTitle').textContent = 'No matching templates';
      $('emptyMessage').textContent = state.q || state.industry || state.country || state.price
        ? 'Try a broader keyword or clear a filter.'
        : 'The community library is empty right now. Publish the first template from one of your completed searches.';
    }
  }

  // ---------- library tabs ----------
  function libraryCard(t, { lockedTab }) {
    const node = cardNode({ ...t, isUnlocked: true });
    const footer = node.querySelector('.card-footer');
    if (lockedTab) {
      const meta = el('div', { class: 'badge-row' },
        el('span', { class: 'state-badge', text: `v${t.version || 1}` }),
        t.unlockedAt ? el('span', { class: 'state-badge', text: `Unlocked ${formatDate(t.unlockedAt)}` }) : null,
        t.creditsCharged ? el('span', { class: 'state-badge', text: `${t.creditsCharged} credits paid` }) : null
      );
      node.insertBefore(meta, footer);
      const actions = footer.querySelector('.card-actions');
      actions.replaceChildren(
        el('button', { class: 'small-btn', type: 'button', text: 'Preview', onclick: () => openDrawer(t.id) }),
        el('button', { class: 'small-btn primary', type: 'button', text: 'Use', onclick: () => useTemplate(t) }),
        el('button', {
          class: 'small-btn', type: 'button', text: 'Remove',
          onclick: () => confirmModal({
            title: 'Remove from my library?',
            message: 'This hides the template from your library list on this device. Your unlock and purchase record are kept.',
            okLabel: 'Remove',
            onOk: () => {
              state.hidden.add(t.id);
              persistHidden();
              toast('Removed from your library.');
              renderTab();
            }
          })
        })
      );
    }
    return node;
  }

  function mineCard(t) {
    const node = cardNode({ ...t, isOwner: true, isUnlocked: true });
    const footer = node.querySelector('.card-footer');
    const actions = footer.querySelector('.card-actions');
    const buttons = [el('button', { class: 'small-btn', type: 'button', text: 'Preview', onclick: () => openDrawer(t.id) })];

    if (t.status === 'published') {
      buttons.push(el('button', { class: 'small-btn', type: 'button', text: 'New version', onclick: () => openEditModal(t, true) }));
      buttons.push(el('button', {
        class: 'small-btn', type: 'button', text: 'Unpublish',
        onclick: () => confirmModal({
          title: 'Unpublish this template?',
          message: 'It will disappear from Discover. Users who already unlocked it keep their access.',
          okLabel: 'Unpublish',
          onOk: async () => {
            const res = await api(`/api/templates/${t.id}/unpublish`, { method: 'POST' });
            if (res.ok) { toast('Template unpublished.'); refreshMine(); }
            else if (res.status === 401) return redirectToLogin();
            else notice('Could not unpublish', 'Please try again.', 'error');
          }
        })
      }));
    } else {
      buttons.push(el('button', { class: 'small-btn primary', type: 'button', text: t.status === 'rejected' ? 'Edit & resubmit' : 'Edit', onclick: () => openEditModal(t, false) }));
    }
    actions.replaceChildren(...buttons);

    if (t.status === 'published') {
      node.append(el('p', { class: 'review-note ok', text: `✓ ${t.reviewedByAi ? 'AI approved' : 'Approved'}${t.reviewedAt ? ' · ' + formatDate(t.reviewedAt) : ''}${t.reviewNote ? ` — ${t.reviewNote}` : ''}` }));
    } else if (t.status === 'rejected') {
      node.append(el('p', { class: 'review-note bad', text: `Why it was not approved: ${t.reviewNote || 'Please review the template policy and resubmit.'}` }));
    } else if (t.status === 'pending_review') {
      node.append(el('p', { class: 'review-note', text: 'In review queue — AI review is usually instant. If it stays here, a human will check it shortly.' }));
    }
    const earned = state.earnings && Array.isArray(state.earnings.byTemplate)
      ? state.earnings.byTemplate.find((x) => x.templateId === t.id)
      : null;
    if (earned && Number(earned.earnedCredits) > 0) {
      node.append(el('p', {
        class: 'review-note ok earned-line',
        text: `💰 Earned ${fmtCredits(earned.earnedCredits)} credits from ${earned.paidUnlocks} paid unlock${Number(earned.paidUnlocks) === 1 ? '' : 's'}`
      }));
    }
    return node;
  }

  async function refreshMine() {
    state.unlocked = null;
    state.earnings = null;
    await renderTab();
  }

  function fmtCredits(value) {
    const n = Number(value || 0);
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  }

  async function loadEarnings(force = false) {
    if (state.earnings && !force) return state.earnings;
    const res = await api('/api/templates/earnings');
    state.earnings = res.ok ? (res.payload && res.payload.earnings) || null : null;
    return state.earnings;
  }

  function earningsCard() {
    const e = state.earnings || {};
    const recent = (e.recent || []).slice(0, 4);
    return el('div', { class: 'earnings-card' },
      el('div', { class: 'earnings-head' },
        el('h2', { text: 'My earnings' }),
        el('span', { class: 'earnings-note', text: 'Paid as research credits automatically' })
      ),
      el('div', { class: 'earnings-big', text: `${fmtCredits(e.totalCredits)} credits earned` }),
      el('div', { class: 'earnings-stats' },
        el('span', { text: `This month: ${fmtCredits(e.monthCredits)}` }),
        el('span', { text: `Paid unlocks: ${Number(e.paidUnlocks || 0)}` }),
        el('span', { text: `Converting: ${fmtCredits(e.pendingCredits)}` })
      ),
      recent.length
        ? el('div', { class: 'earnings-recent' },
            el('strong', { text: 'Recent' }),
            ...recent.map((r) => el('div', {
              class: 'earnings-row',
              text: `${Number(r.credits) >= 0 ? '+' : ''}${fmtCredits(r.credits)} credits · ${r.title}${r.at ? ' · ' + formatDate(r.at) : ''}`
            })))
        : null,
      el('p', { class: 'micro', style: 'text-align:left', text: 'You earn 70% of every paid unlock. Earnings convert to research credits with 90-day validity. If a template is taken down, buyers are refunded automatically.' })
    );
  }

  async function ensureMine() {
    if (state.unlocked) return state.unlocked;
    const res = await api('/api/templates/mine');
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) { redirectToLogin(); return null; }
      notice('Could not load your templates', 'Please try again.', 'error');
      return null;
    }
    state.unlocked = res.payload;
    return state.unlocked;
  }

  async function renderTab() {
    catalog.replaceChildren();
    emptyState.hidden = true;
    loadMoreRow.hidden = true;

    if (state.tab === 'discover') {
      $('searchRow').hidden = false;
      state.page = 1;
      await loadDiscover();
      return;
    }

    $('searchRow').hidden = true;
    setLoading(true);
    const data = await ensureMine();
    setLoading(false);
    if (!data) return;

    const rows = state.tab === 'unlocked'
      ? (data.unlocked || []).filter((t) => t && !state.hidden.has(t.id))
      : (data.owned || []);

    if (state.tab === 'mine' && rows.length) await loadEarnings();
    for (const t of rows) {
      catalog.append(state.tab === 'unlocked' ? libraryCard(t, { lockedTab: true }) : mineCard(t));
    }
    if (state.tab === 'mine' && state.earnings) catalog.prepend(earningsCard());

    if (!rows.length) {
      emptyState.hidden = false;
      if (state.tab === 'unlocked') {
        $('emptyTitle').textContent = 'No unlocked templates yet';
        $('emptyMessage').textContent = 'Browse the Discover tab to find a useful starting point.';
      } else {
        $('emptyTitle').textContent = 'You have not published a template yet';
        $('emptyMessage').textContent = 'Open a completed search on Results and use “Save as template” to share its criteria with the community.';
      }
    }
  }

  // ---------- use / unlock ----------
  function useTemplate(t) {
    window.location.href = `Home.html?templateId=${encodeURIComponent(t.id)}`;
  }

  function confirmModal({ title, message, okLabel = 'Confirm', onOk }) {
    const overlay = $('confirmOverlay');
    $('confirmTitle').textContent = title;
    $('confirmMessage').textContent = message;
    const okBtn = $('confirmOk');
    okBtn.textContent = okLabel;
    overlay.hidden = false;

    const cleanup = () => {
      overlay.hidden = true;
      okBtn.onclick = null;
      $('confirmCancel').onclick = null;
    };
    okBtn.onclick = async () => {
      cleanup();
      try { await onOk(); } catch { notice('Something went wrong', 'Please try again.', 'error'); }
    };
    $('confirmCancel').onclick = cleanup;
  }

  // ---------- drawer ----------
  function closeDrawer() {
    $('drawerOverlay').hidden = true;
    state.detail = null;
  }

  async function openDrawer(templateId) {
    const overlay = $('drawerOverlay');
    overlay.hidden = false;
    $('drawerBody').replaceChildren(el('div', { class: 'loading' }, el('span', { class: 'large-spinner' }), el('p', { text: 'Loading preview…' })));
    $('drawerBottom').replaceChildren();

    const res = await api(`/api/templates/${encodeURIComponent(templateId)}`);
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) return redirectToLogin();
      $('drawerBody').replaceChildren(el('p', { class: 'lead', text: 'This template could not be loaded. Please try again.' }));
      return;
    }
    const t = res.payload.template;
    state.detail = t;
    renderDrawer(t);
  }

  function criteriaBox(criteria) {
    const box = el('div', { class: 'criteria-box' });
    const rows = [];
    if (criteria.industry) rows.push(`Industry: ${criteria.industry}`);
    if (criteria.subIndustries && criteria.subIndustries.length) rows.push(`Focus: ${criteria.subIndustries.join(', ')}`);
    if (criteria.locations && criteria.locations.length) rows.push(`Locations: ${criteria.locations.join(' · ')}`);
    if (criteria.minEmployees || criteria.maxEmployees) rows.push(`Company size: ${criteria.minEmployees ?? 'Any'}–${criteria.maxEmployees ?? 'Any'} employees`);
    if (criteria.signals && criteria.signals.length) rows.push(`Signals: ${criteria.signals.join(' · ')}`);
    box.append(...rows.map((line) => el('div', { text: line })));
    return box;
  }

  function renderDrawer(t) {
    const body = $('drawerBody');
    const bottom = $('drawerBottom');
    const locked = !t.isUnlocked && !t.isOwner;

    body.replaceChildren(
      el('div', { class: 'badge-row' },
        el('span', { class: `price${Number(t.priceCredits || 0) === 0 ? ' free' : ''}`, text: priceLabel(t) }),
        el('span', { class: 'state-badge', text: `v${t.version || 1}` }),
        t.isOfficial ? el('span', { class: 'state-badge official', text: '✓ By Skyline' }) : null,
        t.reviewedByAi && t.status !== 'rejected' ? el('span', { class: 'state-badge reviewed', text: '✓ Reviewed' }) : null,
        el('span', { class: 'state-badge', text: `By ${t.creatorDisplayName || 'Skyline community member'}` })
      ),
      el('h2', { id: 'drawerTitle', text: t.title }),
      el('p', { class: 'lead', text: t.summary }),
      t.isOfficial ? el('p', { class: 'official-line', text: `Curated by Skyline AI · validated by a real research run${t.validatedCount ? ` — tested live: delivered ${t.validatedCount} companies` : ''}${t.validatedAt ? ' · ' + formatDate(t.validatedAt) : ''}` }) : null
    );

    const cs = t.creatorStats;
    if (cs) {
      const repLine = [
        `${cs.templateCount} template${cs.templateCount === 1 ? '' : 's'}`,
        cs.ratingCount > 0 ? `★ ${cs.ratingAverage} (${cs.ratingCount} rating${cs.ratingCount === 1 ? '' : 's'})` : 'No ratings yet',
        `${cs.totalRuns} run${cs.totalRuns === 1 ? '' : 's'}`,
        cs.memberSince ? `Since ${formatDate(cs.memberSince)}` : null
      ].filter(Boolean).join(' · ');
      body.append(el('div', { class: 'rep-strip' },
        el('span', { class: 'creator-dot', text: (t.creatorDisplayName || 'Skyline').slice(0, 2).toUpperCase() }),
        el('div', { class: 'rep-text' },
          el('strong', { text: t.creatorDisplayName || 'Skyline community member' }),
          el('span', { class: 'rep-stats', text: repLine })
        )
      ));
    }

    const metrics = t.metrics || {};
    const stats = el('div', { class: 'detail-grid' },
      el('div', { class: 'detail-cell' }, el('strong', { text: 'Research runs' }), el('span', { text: String(metrics.completedRuns || 0) })),
      el('div', { class: 'detail-cell' }, el('strong', { text: 'Rating' }), el('span', { text: starsLabel(metrics) || 'Not enough ratings yet' })),
      el('div', { class: 'detail-cell' }, el('strong', { text: 'Published' }), el('span', { text: formatDate(t.publishedAt) || '—' })),
      el('div', { class: 'detail-cell' }, el('strong', { text: 'Delivered companies' }), el('span', { text: String(metrics.deliveredCompanies || 0) }))
    );
    body.append(el('div', { class: 'section' }, el('h3', { text: 'Community stats' }), stats));

    const trustLines = [
      'Privacy checked — no private data in this template',
      'Safety checked — no harmful or misleading content',
      t.provenance === 'research_run' ? 'Based on a real completed research run' : 'Derived from hand-picked example companies',
      `${t.reviewedByAi ? 'Reviewed by Skyline AI' : 'Reviewed by Skyline'}${t.reviewedAt ? ' · ' + formatDate(t.reviewedAt) : ''}`
    ];
    if (t.isOfficial) trustLines.push('Curated by Skyline AI — validated by a real research run before publishing');
    body.append(el('div', { class: 'section trust-panel' },
      el('h3', { text: '🛡️ Trust & safety' }),
      el('ul', { class: 'trust-list' }, ...trustLines.map((line) => el('li', { text: line }))),
      el('p', { class: 'micro', style: 'text-align:left;margin-top:8px', text: 'Templates share targeting criteria only — never companies, contacts, or search results.' })
    ));

    const criteriaSection = el('div', { class: 'section' }, el('h3', { text: locked ? 'What you get' : 'Targeting criteria' }));
    if (locked) {
      criteriaSection.append(
        el('div', { class: 'locked-box', text: 'The full targeting criteria stay hidden until you unlock this template. You get the complete structured ICP, a one-time purchase — then you can edit it before every research run.' }),
        el('div', { class: 'criteria-box', style: 'margin-top:12px' }, criteriaBox(t.criteriaPreview || {}))
      );
      criteriaSection.querySelector('.criteria-box').insertBefore(el('strong', { text: 'Public preview' }), criteriaSection.querySelector('.criteria-box').firstChild);
    } else {
      criteriaSection.append(criteriaBox(t.criteriaPreview || {}));
      if (t.structuredIcp) {
        criteriaSection.append(el('p', { class: 'micro', style: 'text-align:left;margin-top:10px', text: 'Full structured criteria are loaded automatically when you use this template. You can edit your brief before running.' }));
      }
    }
    body.append(criteriaSection);

    if (t.isOwner) {
      body.append(el('div', { class: 'section' },
        el('h3', { text: 'Creator tools' }),
        el('p', { class: 'micro', style: 'text-align:left', text: 'Published templates are immutable. Use “New version” in My published templates to submit changes, or unpublish.' })
      ));
    }

    const buttons = [];
    if (locked) {
      buttons.push(el('button', {
        class: 'btn btn-primary btn-block', type: 'button',
        text: Number(t.priceCredits || 0) === 0 ? 'Add to my library — free' : `Unlock for ${t.priceCredits} credits`,
        onclick: (event) => handleUnlock(event.currentTarget, t)
      }));
      const balance = currentCreditBalance();
      if (balance !== null && Number(t.priceCredits || 0) > 0) {
        buttons.push(el('p', { class: 'micro balance-line', text: `You have ${balance} research credits.` }));
      }
      buttons.push(el('p', { class: 'micro', text: 'One-time unlock · Buyer protection: taken-down templates are auto-refunded. Running research afterwards costs normal research credits.' }));
    } else {
      buttons.push(el('button', { class: 'btn btn-primary btn-block', type: 'button', text: 'Use template', onclick: () => useTemplate(t) }));
      buttons.push(el('button', { class: 'btn btn-secondary btn-block', type: 'button', text: 'Rate this template', onclick: () => openRatingModal(t) }));
    }
    if (!t.isOwner) {
      buttons.push(el('button', { class: 'btn btn-secondary btn-block', type: 'button', text: 'Report template', onclick: () => openReportModal(t) }));
    }
    bottom.replaceChildren(...buttons);
    $('drawer').scrollTop = 0;
  }

  function currentCreditBalance() {
    const credits = state.unlocked && state.unlocked.credits;
    if (!credits) return null;
    const value = Number(credits.totalRemaining ?? credits.remaining);
    return Number.isFinite(value) ? value : null;
  }

  function handleUnlock(button, t) {
    const cost = Number(t.priceCredits || 0) || 0;
    if (cost > 0) {
      const balance = currentCreditBalance();
      const balanceLine = balance === null
        ? ''
        : balance >= cost
          ? ` Your balance after purchase: ${balance - cost} credits.`
          : ` You currently have ${balance} credits, which may not be enough.`;
      confirmModal({
        title: `Unlock for ${cost} credits?`,
        message: `“${t.title}” costs ${cost} research credits, charged once.${balanceLine} Research runs after unlocking cost normal research credits. Buyer protection: if this template is ever taken down, the ${cost} credits are refunded automatically.`,
        okLabel: `Unlock — ${cost} credits`,
        onOk: () => performUnlock(button, t)
      });
      return;
    }
    performUnlock(button, t);
  }

  async function performUnlock(button, t) {
    button.disabled = true;
    const label = button.textContent;
    button.textContent = 'Working…';
    const res = await api(`/api/templates/${t.id}/unlock`, { method: 'POST' });
    if (res.ok) {
      const charged = Number(res.payload?.unlock?.creditsCharged ?? t.priceCredits) || 0;
      if (res.payload && res.payload.credits && state.unlocked) state.unlocked.credits = res.payload.credits;
      const remaining = currentCreditBalance();
      toast(charged === 0
        ? 'Added to your library.'
        : `Unlocked for ${charged} credits.${remaining !== null ? ` ${remaining} credits remaining.` : ''}`);
      t.isUnlocked = true;
      renderDrawer(t);
      refreshMine();
      return;
    }
    button.disabled = false;
    button.textContent = label;
    if (res.status === 401 || res.status === 403) return redirectToLogin();
    const code = res.payload?.error || '';
    if (res.status === 503 && code === 'paid_unlocks_not_configured') {
      notice('Paid unlocks not configured', 'Paid template purchases are not enabled yet. Free templates still work.', 'error');
    } else if (res.status === 402 || code === 'insufficient_credits' || code === 'INSUFFICIENT_CREDITS') {
      const balance = currentCreditBalance();
      notice('Not enough credits', `You do not have enough research credits for this unlock.${balance !== null ? ` Balance: ${balance} credits.` : ''} Top up and try again.`, 'error');
    } else {
      notice('Unlock failed', res.payload?.message || 'Please try again.', 'error');
    }
  }

  // ---------- rating ----------
  function openRatingModal(t) {
    state.detail = t;
    state.rating = 0;
    $('starRow').querySelectorAll('.star-btn').forEach((b) => b.classList.remove('on'));
    $('ratingComment').value = '';
    $('ratingOverlay').hidden = false;
  }

  function setRating(value) {
    state.rating = value;
    $('starRow').querySelectorAll('.star-btn').forEach((b) => {
      b.classList.toggle('on', Number(b.dataset.rating) <= value);
    });
  }

  async function submitRating() {
    if (!state.rating) { toast('Choose a star rating first.'); return; }
    const res = await api(`/api/templates/${state.detail.id}/rating`, {
      method: 'POST',
      body: { rating: state.rating, comment: $('ratingComment').value.trim() }
    });
    $('ratingOverlay').hidden = true;
    if (res.ok) {
      toast('Thanks for your rating!');
    } else if (res.status === 403) {
      notice('Rate after using', 'Run research with this template before rating it.', 'error');
    } else if (res.status === 409) {
      toast('You already rated this template.');
    } else if (res.status === 401) {
      return redirectToLogin();
    } else {
      notice('Could not save rating', 'Please try again.', 'error');
    }
  }

  // ---------- report ----------
  function openReportModal(t) {
    state.detail = t;
    $('reportReason').value = 'private_information';
    $('reportDetails').value = '';
    $('reportOverlay').hidden = false;
  }

  async function submitReport() {
    const res = await api(`/api/templates/${state.detail.id}/report`, {
      method: 'POST',
      body: { reason: $('reportReason').value, details: $('reportDetails').value.trim() }
    });
    $('reportOverlay').hidden = true;
    if (res.ok) {
      toast('Report submitted for review.');
    } else if (res.status === 409) {
      toast('You already reported this template.');
    } else if (res.status === 401) {
      return redirectToLogin();
    } else {
      notice('Could not submit report', 'Please try again.', 'error');
    }
  }

  // ---------- edit / new version ----------
  function openEditModal(t, newVersion) {
    state.editing = { t, newVersion };
    $('editTitle').textContent = newVersion ? 'Submit a new version' : 'Edit template';
    $('editMessage').textContent = newVersion
      ? 'Editing a published template creates a new version that goes back through review. The current version stays live until the new one is approved.'
      : 'Your changes will be resubmitted for review.';
    const reasonEl = $('editReason');
    const showReason = !newVersion && t.status === 'rejected' && t.reviewNote;
    reasonEl.hidden = !showReason;
    if (showReason) reasonEl.textContent = `Why it was not approved: ${t.reviewNote}`;
    $('editName').value = t.title || '';
    $('editSummary').value = t.summary || '';
    $('editTags').value = (t.tags || []).join(', ');
    $('editPrice').value = Number(t.priceCredits || 0);
    $('editOverlay').hidden = false;
  }

  async function submitEdit() {
    const { t, newVersion } = state.editing;
    const body = {
      title: $('editName').value.trim(),
      summary: $('editSummary').value.trim(),
      tags: $('editTags').value.split(',').map((s) => s.trim()).filter(Boolean),
      priceCredits: Number($('editPrice').value)
    };
    if (!Number.isInteger(body.priceCredits) || body.priceCredits < 0 || body.priceCredits > 50) {
      toast('Price must be a whole number from 0 to 50 credits.');
      return;
    }
    $('editSubmit').disabled = true;
    $('editSubmit').textContent = 'AI reviewing…';
    const res = await api(newVersion ? `/api/templates/${t.id}/new-version` : `/api/templates/${t.id}`, {
      method: newVersion ? 'POST' : 'PATCH',
      body
    });
    $('editSubmit').disabled = false;
    $('editSubmit').textContent = 'Save';
    $('editOverlay').hidden = true;
    if (res.ok) {
      const st = res.payload && res.payload.template && res.payload.template.status;
      if (st === 'published') toast('✓ Approved — your template is live on Discover.');
      else if (st === 'rejected') toast('Not approved. See the reason on your template card.');
      else toast(newVersion ? 'New version submitted for review.' : 'Changes submitted for review.');
      refreshMine();
    } else if (res.status === 401) {
      return redirectToLogin();
    } else {
      notice('Could not save changes', res.payload?.message || 'Please try again.', 'error');
    }
  }

  // ---------- wiring ----------
  function switchTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.tab').forEach((b) => {
      const active = b.dataset.tab === tab;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    renderTab();
  }

  let searchTimer = null;
  function scheduleSearch() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      if (state.tab !== 'discover') switchTab('discover');
      else { state.page = 1; loadDiscover(); }
    }, 350);
  }

  function init() {
    fillSelect($('industryFilter'), INDUSTRY_OPTIONS, 'All industries');
    fillSelect($('countryFilter'), COUNTRY_OPTIONS, 'Any region');

    document.querySelectorAll('.tab').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
    $('myTemplatesBtn').addEventListener('click', () => switchTab('mine'));

    $('q').addEventListener('input', (e) => { state.q = e.target.value.trim(); scheduleSearch(); });
    $('industryFilter').addEventListener('change', (e) => { state.industry = e.target.value; state.page = 1; loadDiscover(); });
    $('countryFilter').addEventListener('change', (e) => { state.country = e.target.value; state.page = 1; loadDiscover(); });
    $('priceFilter').addEventListener('change', (e) => { state.price = e.target.value; state.page = 1; loadDiscover(); });
    $('sortSelect').addEventListener('change', (e) => { state.sort = e.target.value; state.page = 1; loadDiscover(); });

    $('loadMoreBtn').addEventListener('click', () => { state.page += 1; loadDiscover({ append: true }); });

    $('drawerClose').addEventListener('click', closeDrawer);
    $('drawerOverlay').addEventListener('click', (e) => { if (e.target === $('drawerOverlay')) closeDrawer(); });

    $('reportCancel').addEventListener('click', () => { $('reportOverlay').hidden = true; });
    $('reportSubmit').addEventListener('click', submitReport);

    $('ratingCancel').addEventListener('click', () => { $('ratingOverlay').hidden = true; });
    $('ratingSubmit').addEventListener('click', submitRating);
    $('starRow').querySelectorAll('.star-btn').forEach((b) => b.addEventListener('click', () => setRating(Number(b.dataset.rating))));

    $('editCancel').addEventListener('click', () => { $('editOverlay').hidden = true; });
    $('editSubmit').addEventListener('click', submitEdit);

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!$('drawerOverlay').hidden) closeDrawer();
      for (const id of ['confirmOverlay', 'reportOverlay', 'ratingOverlay', 'editOverlay']) $(id).hidden = true;
    });
  }

  async function boot() {
    init();
    const ok = await checkSessionAndPlan();
    if (!ok) return;
    $('bootContainer').hidden = true;
    document.querySelector('.discover-container').hidden = false;
    ensureMine().catch(() => {}); // warm the library cache for owner/unlock badges
    const requestedTab = new URLSearchParams(window.location.search).get('tab');
    if (requestedTab === 'mine' || requestedTab === 'unlocked') await switchTab(requestedTab);
    else await renderTab();
  }

  boot();
})();
