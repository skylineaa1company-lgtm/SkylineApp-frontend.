(() => {
  'use strict';

  const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';
  const PAGE_SIZE = 10;
  const MAX_QUERY_LENGTH = 4000;
  const MAX_RESULTS_ENCODED_LENGTH = 11500;
  const MAX_RESULTS_URL_LENGTH = 12000;
  const API_TIMEOUT_MS = 10000;
  const MUTATION_TIMEOUT_MS = 15000;
  const STREAM_SLOW_MS = 75000;
  const STREAM_MAX_MS = 15 * 60 * 1000;
  const RECOVERY_MAX_MS = 5 * 60 * 1000;
  const RUN_RECORD_PREFIX = 'skyline_results_run_v2_';
  const FEEDBACK_DISMISS_PREFIX = 'skyline_feedback_dismissed_';

  const $ = id => document.getElementById(id);
  const dom = {
    main: $('main-content'), bootContainer: $('bootContainer'), bootPanel: $('bootPanel'),
    bootSpinner: $('bootSpinner'), bootTitle: $('bootTitle'), bootMessage: $('bootMessage'),
    bootActions: $('bootActions'), bootRetry: $('bootRetry'), appContent: $('appContent'),
    pageTitle: $('pageTitle'), pageSubtitle: $('pageSubtitle'), usageBadge: $('usageBadge'),
    planLoading: $('planLoading'), planPill: $('planPill'), planName: $('planName'), planError: $('planError'),
    briefCard: $('briefCard'), briefText: $('briefText'), briefToggle: $('briefToggle'),
    copyBriefBtn: $('copyBriefBtn'), briefMeta: $('briefMeta'), runBadge: $('runBadge'),
    saveTemplateBtn: $('saveTemplateBtn'), publishOverlay: $('publishOverlay'),
    publishName: $('publishName'), publishSummary: $('publishSummary'), publishTags: $('publishTags'),
    publishPrice: $('publishPrice'), publishConfirm: $('publishConfirm'),
    publishCancel: $('publishCancel'), publishSubmit: $('publishSubmit'),
    publishMode: $('publishMode'), selectionBar: $('selectionBar'), selectionCount: $('selectionCount'),
    selectionHint: $('selectionHint'), clearSelectionBtn: $('clearSelectionBtn'), createTemplateBtn: $('createTemplateBtn'),
    publishForm: $('publishForm'), publishResult: $('publishResult'), publishResultBadge: $('publishResultBadge'),
    publishResultTitle: $('publishResultTitle'), publishResultText: $('publishResultText'),
    publishResultClose: $('publishResultClose'), publishResultAction: $('publishResultAction'),
    noticeHost: $('noticeHost'), progressCard: $('progressCard'), progressTitle: $('progressTitle'),
    progressMessage: $('progressMessage'), progressNote: $('progressNote'), progressElapsed: $('progressElapsed'),
    stopWaitingBtn: $('stopWaitingBtn'), checkResultsBtn: $('checkResultsBtn'),
    viewBar: $('viewBar'), currentTab: $('currentTab'), historyTab: $('historyTab'),
    currentTabCount: $('currentTabCount'), historyTabCount: $('historyTabCount'),
    historyHeading: $('historyHeading'), refreshBtn: $('refreshBtn'), historyRefreshBtn: $('historyRefreshBtn'),
    currentPanel: $('currentPanel'), historyPanel: $('historyPanel'), currentContext: $('currentContext'),
    currentList: $('currentList'), historyList: $('historyList'),
    currentPagination: $('currentPagination'), historyPagination: $('historyPagination'),
    currentCounter: $('currentCounter'), historyCounter: $('historyCounter'),
    currentPageError: $('currentPageError'), historyPageError: $('historyPageError'),
    currentLoadMore: $('currentLoadMore'), historyLoadMore: $('historyLoadMore'),
    feedbackPanel: $('feedbackPanel'), feedbackForm: $('feedbackForm'), feedbackComment: $('feedbackComment'),
    feedbackCounter: $('feedbackCounter'), feedbackSubmit: $('feedbackSubmit'),
    feedbackDismiss: $('feedbackDismiss'), feedbackMessage: $('feedbackMessage'),
    feedbackThanks: $('feedbackThanks'), ratingOptions: $('ratingOptions'),
    companyDialog: $('companyDialog'), companyDialogTitle: $('companyDialogTitle'),
    companyDialogAvatar: $('companyDialogAvatar'), companyDialogDomain: $('companyDialogDomain'),
    companyDialogBody: $('companyDialogBody'), companyDialogClose: $('companyDialogClose'),
    companyDialogSave: $('companyDialogSave'), companyDialogVisit: $('companyDialogVisit'),
    confirmDialog: $('confirmDialog'), confirmForm: $('confirmForm'), confirmBrief: $('confirmBrief'),
    confirmCancel: $('confirmCancel'), confirmStart: $('confirmStart'),
    toastHost: $('toastHost'), liveStatus: $('liveStatus')
  };

  class ApiError extends Error {
    constructor(status, message, payload = null) {
      super(message || 'Request failed');
      this.name = 'ApiError';
      this.status = status || 0;
      this.payload = payload;
    }
  }
  class AuthRedirect extends Error {
    constructor() { super('Authentication required'); this.name = 'AuthRedirect'; }
  }
  class StreamStopped extends Error {
    constructor() { super('Stopped waiting'); this.name = 'StreamStopped'; }
  }

  function createFeed(kind) {
    return {
      kind,
      listEl: kind === 'current' ? dom.currentList : dom.historyList,
      panelEl: kind === 'current' ? dom.currentPanel : dom.historyPanel,
      paginationEl: kind === 'current' ? dom.currentPagination : dom.historyPagination,
      counterEl: kind === 'current' ? dom.currentCounter : dom.historyCounter,
      errorEl: kind === 'current' ? dom.currentPageError : dom.historyPageError,
      loadMoreEl: kind === 'current' ? dom.currentLoadMore : dom.historyLoadMore,
      tabCountEl: kind === 'current' ? dom.currentTabCount : dom.historyTabCount,
      records: new Map(), order: [], page: 0, total: null, hasMore: false,
      loaded: false, loadingInitial: false, loadingMore: false, refreshing: false,
      initialError: '', requestVersion: 0, controller: null, meta: {}
    };
  }

  const state = {
    query: null, queryError: '', requestedNew: false, templateId: null, authReady: false, booting: false,
    redirecting: false, activeView: 'current', usageVersion: 0,
    plan: { status: 'loading', tier: null, usage: null, loading: false },
    saved: { status: 'loading', loading: false, keys: new Set(), apiIds: new Map(), records: [], legacyAliases: new Map() },
    current: createFeed('current'), history: createFeed('history'),
    savePending: new Map(), notices: new Map(),
    selected: new Set(), selectionMax: 50,
    run: {
      version: 0, status: 'idle', jobId: null, previousJobId: null, requestId: null, startedAt: 0,
      completedAt: null, timer: null, slowTimer: null, abort: null,
      showingPrevious: false, metadata: {}, message: ''
    },
    activeDialog: null, dialogReturnFocus: null, correctionAbort: null,
    confirmReturnFocus: null, feedbackJobId: null, feedbackPending: false, manualChecking: false
  };

  const ICON_PATHS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    external: '<path d="M14 4h6v6M10 14L20 4"/><path d="M20 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h6"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h4"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    alert: '<path d="M10.3 3.6L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    close: '<path d="M18 6L6 18M6 6l12 12"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2z"/>',
    pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>',
    building: '<path d="M4 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M16 9h3a1 1 0 0 1 1 1v11M8 7h4M8 11h4M8 15h4M2 21h20"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    trend: '<path d="M3 17l6-6 4 4 8-9"/><path d="M15 6h6v6"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    chevron: '<path d="M6 9l6 6 6-6"/>',
    inbox: '<path d="M4 4h16l2 12h-6l-2 3h-4l-2-3H2z"/><path d="M2 16h6M16 16h6"/>'
  };

  function icon(name, size = 18) {
    const safeSize = Math.max(10, Math.min(32, Number(size) || 18));
    const template = document.createElement('template');
    template.innerHTML = `<svg viewBox="0 0 24 24" width="${safeSize}" height="${safeSize}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON_PATHS[name] || ICON_PATHS.info}</svg>`;
    return template.content.firstElementChild;
  }

  function el(tag, options = {}, ...children) {
    const node = document.createElement(tag);
    if (options.className) node.className = options.className;
    if (options.text !== undefined && options.text !== null) node.textContent = String(options.text);
    if (options.attrs) {
      for (const [key, value] of Object.entries(options.attrs)) {
        if (value !== null && value !== undefined && value !== false) node.setAttribute(key, value === true ? '' : String(value));
      }
    }
    for (const child of children.flat()) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  }

  function clampText(value, max = 10000) {
    if (typeof value !== 'string' && typeof value !== 'number') return '';
    return String(value).trim().slice(0, max);
  }

  function fnv1a(value) {
    const string = String(value);
    let hash = 2166136261 >>> 0;
    for (let i = 0; i < string.length; i++) {
      hash ^= string.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash.toString(16).padStart(8, '0');
  }

  function queryStorageKey() { return RUN_RECORD_PREFIX + fnv1a((state.query || '').normalize('NFKC')); }
  function storageGet(key, session = true) {
    try { const raw = (session ? sessionStorage : localStorage).getItem(key); return raw ? JSON.parse(raw) : null; }
    catch { return null; }
  }
  function storageSet(key, value, session = true) {
    try { (session ? sessionStorage : localStorage).setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  }
  function storageRemove(key, session = true) { try { (session ? sessionStorage : localStorage).removeItem(key); } catch {} }
  function newRequestId() {
    try { return crypto.randomUUID(); }
    catch { return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`; }
  }

  function consumeInitialUrl() {
    let params;
    try { params = new URLSearchParams(location.search); } catch { return; }
    state.requestedNew = params.get('new') === '1';
    const rawQuery = params.get('q') || '';
    state.query = rawQuery.trim() || null;
    const rawTemplateId = (params.get('templateId') || '').trim();
    if (/^[A-Za-z0-9_-]{20,40}$/.test(rawTemplateId)) state.templateId = rawTemplateId;
    let search = location.search;
    if (params.has('new') || params.has('templateId')) {
      params.delete('new');
      params.delete('templateId');
      search = params.toString() ? `?${params.toString()}` : '';
      try { history.replaceState(null, '', `${location.pathname}${search}${location.hash || ''}`); } catch {}
    }
    if (state.query) {
      const encodedLength = encodeURIComponent(state.query).length;
      const urlLength = `${location.pathname}${search}`.length;
      if (state.query.length > MAX_QUERY_LENGTH || encodedLength > MAX_RESULTS_ENCODED_LENGTH || urlLength > MAX_RESULTS_URL_LENGTH) {
        state.queryError = 'This brief is too long for a single research link. Return Home, shorten it slightly, and keep the most important criteria.';
      }
    }
  }

  function announce(message) {
    dom.liveStatus.textContent = '';
    requestAnimationFrame(() => { dom.liveStatus.textContent = String(message || ''); });
  }

  function restoreToastHost() {
    if (dom.toastHost.parentElement !== document.body) {
      document.body.append(dom.toastHost);
      if (dom.toastHost.children.length) positionToastHost();
    }
  }

  function toastOverlapArea(a, b) {
    const width = Math.max(0, Math.min(a.right, b.right + 8) - Math.max(a.left, b.left - 8));
    const height = Math.max(0, Math.min(a.bottom, b.bottom + 8) - Math.max(a.top, b.top - 8));
    return width * height;
  }

  function positionToastHost(origin = null) {
    const host = dom.toastHost;
    if (!host?.children.length) return;
    const parent = host.parentElement;
    const scrollport = parent === dom.companyDialog ? dom.companyDialogBody
      : parent === dom.confirmDialog ? dom.confirmDialog : dom.main;
    if (!scrollport) return;
    const bounds = scrollport.getBoundingClientRect();
    const top = Math.max(12, bounds.top + 12);
    const bottom = Math.max(12, window.innerHeight - bounds.bottom + 12);
    const protectedRects = [...new Set([origin, document.activeElement])]
      .filter(node => node && node.isConnected && typeof node.getBoundingClientRect === 'function')
      .map(node => node.getBoundingClientRect())
      .filter(rect => rect.width > 0 && rect.height > 0 && rect.bottom > bounds.top && rect.top < bounds.bottom);
    const score = placement => {
      host.style.top = placement === 'top' ? `${top}px` : 'auto';
      host.style.bottom = placement === 'bottom' ? `${bottom}px` : 'auto';
      const rect = host.getBoundingClientRect();
      return protectedRects.reduce((sum, item) => sum + toastOverlapArea(rect, item), 0);
    };
    const bottomScore = score('bottom');
    if (!bottomScore) return;
    const topScore = score('top');
    if (topScore >= bottomScore) score('bottom');
  }

  function showToast(message, type = 'success', origin = null) {
    const text = clampText(message, 300);
    if (!text) return;
    // Native dialogs occupy the browser's top layer; keep status toasts inside
    // the active dialog so copy/save feedback is never hidden by its backdrop.
    const topLayerHost = dom.confirmDialog.open ? dom.confirmDialog : dom.companyDialog.open ? dom.companyDialog : document.body;
    if (dom.toastHost.parentElement !== topLayerHost) topLayerHost.append(dom.toastHost);
    dom.toastHost.replaceChildren();
    const toast = el('div', { className: `toast is-${type === 'error' ? 'error' : 'success'}`, attrs: { role: type === 'error' ? 'alert' : 'status' } },
      icon(type === 'error' ? 'alert' : 'check', 18), el('span', { text }));
    dom.toastHost.append(toast);
    positionToastHost(origin);
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    setTimeout(() => { toast.classList.remove('is-visible'); setTimeout(() => toast.remove(), 220); }, 3600);
  }

  async function copyText(text) {
    const value = String(text || '');
    if (!value) return false;
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(value); return true; }
    } catch {}
    try {
      const priorFocus = document.activeElement;
      const host = dom.companyDialog.open ? dom.companyDialog : document.body;
      const area = el('textarea', { attrs: { readonly: true, 'aria-hidden': 'true' } });
      area.value = value; area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      host.append(area); area.focus(); area.select();
      const copied = document.execCommand('copy'); area.remove();
      if (priorFocus?.isConnected) priorFocus.focus();
      return copied;
    } catch { return false; }
  }

  function createRequestControl(timeoutMs, externalSignal) {
    const controller = new AbortController();
    let timedOut = false;
    const onAbort = () => controller.abort(externalSignal?.reason);
    if (externalSignal) {
      if (externalSignal.aborted) onAbort();
      else externalSignal.addEventListener('abort', onAbort, { once: true });
    }
    const timer = setTimeout(() => { timedOut = true; controller.abort('timeout'); }, timeoutMs);
    return {
      controller, isTimedOut: () => timedOut,
      cleanup() { clearTimeout(timer); if (externalSignal) externalSignal.removeEventListener('abort', onAbort); }
    };
  }

  function serverMessage(payload, fallback) {
    if (!payload || typeof payload !== 'object') return fallback;
    const candidate = typeof payload.error === 'string' ? payload.error : typeof payload.message === 'string' ? payload.message : '';
    return candidate.trim() ? candidate.trim().slice(0, 500) : fallback;
  }

  function redirectToLogin() {
    if (state.redirecting) return;
    state.redirecting = true;
    abortAllRequests();
    const returnPath = `${location.pathname}${location.search}`;
    // Avoid creating an oversized Login URL for a rejected long brief. The
    // consumed new=1 flag is deliberately never restored into this return URL.
    const next = !state.queryError && returnPath.length <= 1800 ? `?next=${encodeURIComponent(returnPath)}` : '';
    window.location.href = `Login.html${next}`;
  }

  async function probeSessionAfterForbidden() {
    const control = createRequestControl(API_TIMEOUT_MS);
    try {
      const response = await fetch(`${BACKEND_URL}/api/auth/me`, { credentials: 'include', signal: control.controller.signal });
      if (response.status === 401 || response.status === 403) { redirectToLogin(); return false; }
      return response.ok;
    } catch { return true; }
    finally { control.cleanup(); }
  }

  async function apiJson(path, options = {}) {
    const { method = 'GET', body, signal, timeout = API_TIMEOUT_MS, allowStatuses = [], authEndpoint = false } = options;
    const control = createRequestControl(timeout, signal);
    try {
      const headers = { Accept: 'application/json' };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const response = await fetch(`${BACKEND_URL}${path}`, {
        method, headers, credentials: 'include', signal: control.controller.signal,
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      const raw = await response.text();
      let payload = null;
      if (raw) {
        try { payload = JSON.parse(raw); }
        catch { if (response.ok) throw new ApiError(502, 'The server returned an unreadable response. Please try again.'); }
      }
      if (response.status === 401 || (response.status === 403 && authEndpoint)) {
        redirectToLogin(); throw new AuthRedirect();
      }
      if (response.status === 403) {
        const stillAuthenticated = await probeSessionAfterForbidden();
        if (!stillAuthenticated) throw new AuthRedirect();
      }
      if (!response.ok && !allowStatuses.includes(response.status)) {
        const fallback = response.status >= 500 ? 'The server could not complete that request. Please try again.' : 'That action could not be completed.';
        throw new ApiError(response.status, serverMessage(payload, fallback), payload);
      }
      return { data: payload, response, raw };
    } catch (error) {
      if (error instanceof AuthRedirect || error instanceof ApiError) throw error;
      if (error?.name === 'AbortError') {
        if (control.isTimedOut()) throw new ApiError(408, 'The request took too long. Check your connection and try again.');
        throw error;
      }
      throw new ApiError(0, 'Could not reach Skyline. Check your connection and try again.');
    } finally { control.cleanup(); }
  }

  function isAbort(error) { return error?.name === 'AbortError'; }
  function isAuthRedirect(error) { return error instanceof AuthRedirect || state.redirecting; }

  function setButtonBusy(button, busy, busyLabel, idleLabel) {
    if (!button) return;
    // Native disabled blurs a focused button in Chromium. Keep the activated
    // control focusable while busy; every caller also guards duplicate actions.
    const preserveFocus = Boolean(busy) && document.activeElement === button;
    button.disabled = Boolean(busy) && !preserveFocus;
    if (busy) { button.setAttribute('aria-busy', 'true'); button.setAttribute('aria-disabled', 'true'); }
    else { button.removeAttribute('aria-busy'); button.removeAttribute('aria-disabled'); }
    const label = busy ? busyLabel : idleLabel;
    if (label) {
      button.replaceChildren();
      if (busy) button.append(el('span', { className: 'plan-spinner', attrs: { 'aria-hidden': 'true' } }), document.createTextNode(label));
      else button.textContent = label;
    }
  }

  function abortAllRequests() {
    try { state.run.abort?.abort('navigation'); } catch {}
    try { state.current.controller?.abort('navigation'); } catch {}
    try { state.history.controller?.abort('navigation'); } catch {}
    try { state.correctionAbort?.abort('navigation'); } catch {}
  }


  const PROOF_TIER_LABELS = {
    linkedin: 'LinkedIn profile', company_team_page: 'Company team page', third_party: 'Press / speaker / byline'
  };
  const CLIENT_KIND_LABELS = { client: 'Client', stockist: 'Stockist', retail_partner: 'Retail partner', press_mention: 'Press' };
  const GROWTH_LABELS = {
    hiring: 'Hiring', funding: 'Funding announced', expansion: 'Expansion', launch: 'New launch', client_win: 'New client win',
    active_acquisition: 'Acquisition activity clue', marketing_investment: 'Marketing investment clue',
    optimisation_active: 'Optimisation activity clue', measurement_mature: 'Measurement maturity clue',
    sales_capacity: 'Sales capacity clue', recent_web_investment: 'Recent web investment clue', commerce_active: 'Commerce activity clue'
  };
  const REPORT_FIELDS = [
    { value: 'companyName', label: 'Company name' }, { value: 'industry', label: 'Industry' },
    { value: 'location', label: 'Location' }, { value: 'officialWebsite', label: 'Official website' },
    { value: 'email', label: 'Email' }, { value: 'phoneNumber', label: 'Phone number' },
    { value: 'city', label: 'City' }, { value: 'country', label: 'Country' },
    { value: 'serviceLines', label: 'Service lines' }, { value: 'keyClients', label: 'Key clients' },
    { value: 'growthSignal', label: 'Growth signal' }, { value: 'decisionMakerName', label: 'Decision-maker name' },
    { value: 'decisionMakerTitle', label: 'Decision-maker title' }, { value: 'decisionMakerSeniority', label: 'Decision-maker seniority' },
    { value: 'decisionMakerProfileUrl', label: 'Decision-maker profile URL' }, { value: 'outreachAngle', label: 'Outreach angle' },
    { value: 'other', label: 'Other' }
  ];
  const BLOCKING_FIELD_LABELS = {
    service_lines: 'service lines', key_clients: 'key clients or client evidence',
    decision_maker_name: 'decision-maker names', decision_maker_title: 'decision-maker titles',
    decision_maker_profile_url: 'decision-maker profile URLs', business_email: 'verified email addresses',
    phone_number: 'phone numbers', industry: 'industry classification', city: 'city or location data',
    country: 'country data', company_name: 'company name verification'
  };

  function firstText(...values) {
    for (const value of values) { const text = clampText(value); if (text) return text; }
    return '';
  }
  function primitiveArray(value) {
    if (!Array.isArray(value)) return [];
    return value.map(item => clampText(item, 250)).filter(Boolean).slice(0, 60);
  }

  function safeHttpUrl(value, { allowBare = false, company = false } = {}) {
    let raw = clampText(value, 2048);
    if (!raw || /[\u0000-\u001f\u007f\s]/.test(raw)) return null;
    if (raw.startsWith('//')) raw = `https:${raw}`;
    else if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) {
      if (!allowBare || raw.startsWith('/') || raw.startsWith('#') || raw.includes('@')) return null;
      raw = `https://${raw.replace(/^\/+/, '')}`;
    }
    try {
      const url = new URL(raw);
      if (!/^https?:$/.test(url.protocol) || !url.hostname || url.username || url.password) return null;
      if (company && !url.hostname.includes('.')) return null;
      const domain = url.hostname.toLowerCase().replace(/^www\./, '');
      return { href: url.href, domain, label: clampText(value, 2048) };
    } catch { return null; }
  }

  function safeEmail(value) {
    const email = clampText(value, 320);
    if (!email || email.length > 320 || /[<>\s\u0000-\u001f?#]/.test(email)) return null;
    const parts = email.split('@');
    if (parts.length !== 2) return null;
    const [local, domain] = parts;
    if (!local || local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return null;
    if (!/^[A-Za-z0-9._%+'-]+$/.test(local)) return null;
    const labels = domain.split('.');
    if (labels.length < 2 || labels.some(label => !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label))) return null;
    if (labels[labels.length - 1].length < 2) return null;
    return email;
  }

  function safePhone(value) {
    const display = clampText(value, 80);
    if (!display || /[<>\u0000-\u001f]/.test(display)) return null;
    const digits = display.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 16) return null;
    const hrefValue = `${display.startsWith('+') ? '+' : ''}${digits}`;
    return { display, href: `tel:${hrefValue}` };
  }

  function safeInternalUpgrade(value) {
    const candidate = clampText(value, 500);
    if (!candidate) return 'Plan.html';
    if (candidate === 'Plan.html' || candidate === '/Plan.html' || candidate === './Plan.html') return 'Plan.html';
    try {
      const url = new URL(candidate, 'https://www.skylinehq.app');
      if (url.protocol === 'https:' && url.hostname === 'www.skylinehq.app' && url.pathname === '/Plan.html' && !url.username && !url.password) return 'Plan.html';
    } catch {}
    return 'Plan.html';
  }

  function asCount(value, fallback = null) {
    if (value === null || value === undefined || value === '' || typeof value === 'boolean') return fallback;
    const number = typeof value === 'number' ? value : (/^\d+$/.test(String(value).trim()) ? Number(value) : NaN);
    return Number.isSafeInteger(number) && number >= 0 ? number : fallback;
  }

  function hasNumericField(object, camel, snake = camel) {
    if (!object || typeof object !== 'object') return null;
    const hasCamel = Object.prototype.hasOwnProperty.call(object, camel);
    const hasSnake = Object.prototype.hasOwnProperty.call(object, snake);
    if (!hasCamel && !hasSnake) return null;
    return asCount(object[camel] ?? object[snake], null);
  }

  function parseUsage(usage) {
    if (!usage || typeof usage !== 'object' || Array.isArray(usage)) return null;
    const readNumber = (value, fallback = null) => {
      if (value === undefined || value === null) return fallback;
      if (typeof value === 'number') return Number.isSafeInteger(value) && value >= 0 ? value : null;
      if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
        const parsed = Number(value.trim());
        return Number.isSafeInteger(parsed) ? parsed : null;
      }
      return null;
    };
    const rawLimit = usage.creditLimit ?? usage.searchLimit;
    const rawUsed = usage.creditsUsed ?? usage.searchesUsed;
    const rawBonus = usage.bonusCredits ?? usage.bonusSearches;
    const limit = readNumber(rawLimit, 0);
    const used = readNumber(rawUsed, 0);
    const bonus = readNumber(rawBonus, 0);
    if (limit === null || used === null || bonus === null || (rawLimit == null && bonus === 0)) return null;
    const monthlyLeft = Math.max(0, limit - used);
    const totalLeft = monthlyLeft + bonus;
    if (!Number.isSafeInteger(totalLeft)) return null;
    return { limit, used, bonus, monthlyLeft, totalLeft };
  }

  function formatConfidence(value) {
    if (value === null || value === undefined || value === '' || typeof value === 'boolean') return '';
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0 || number > 100) return '';
    return `${Math.round(number <= 1 ? number * 100 : number)}%`;
  }

  function formatDate(value) {
    const raw = clampText(value, 80);
    if (!raw) return '';
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    try {
      let date;
      if (dateOnly) {
        const year = Number(dateOnly[1]), month = Number(dateOnly[2]), day = Number(dateOnly[3]);
        date = new Date(Date.UTC(year, month - 1, day));
        if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return raw;
        return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date);
      }
      date = new Date(raw);
      if (Number.isNaN(date.getTime())) return raw;
      return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
    } catch { return raw; }
  }

  function formatDateTime(value) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    try { return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date); }
    catch { return date.toLocaleString(); }
  }

  function formatCompactDateTime(value) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const sameDay = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
    const options = sameDay
      ? { hour: 'numeric', minute: '2-digit' }
      : date.getFullYear() === now.getFullYear()
        ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }
        : { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' };
    try { return new Intl.DateTimeFormat(undefined, options).format(date); }
    catch { return date.toLocaleString(); }
  }

  function initials(name) {
    const clean = clampText(name, 200) || '?';
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length > 1) return words.slice(0, 2).map(word => Array.from(word)[0] || '').join('').toLocaleUpperCase() || '?';
    const chars = Array.from(words[0] || '?');
    const isCjk = chars.length > 1 && /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(chars[0]);
    return (isCjk ? chars.slice(0, 2).join('') : (chars[0] || '?')).toLocaleUpperCase();
  }
  function avatarClass(name) { return `avatar-${parseInt(fnv1a(name || '?'), 16) % 8}`; }

  function readCompany(company) {
    const c = company && typeof company === 'object' && !Array.isArray(company) ? company : {};
    const contract = c.contract && typeof c.contract === 'object' ? c.contract : {};
    const cv = key => contract?.[key]?.value ?? null;
    const cs = key => contract?.[key]?.status ?? null;
    const gsrc = key => contract?.[key]?.source_url ?? null;
    const meta = c.optionalMetadata || contract.optional_metadata || {};
    const mv = key => meta?.[key]?.value ?? null;
    const mstat = key => meta?.[key]?.status ?? null;
    const enrichment = c.enrichment || contract.enrichment || {};
    const ev = key => enrichment?.[key]?.value ?? null;

    const name = firstText(c.companyName, c.name, cv('company_name')) || 'Unknown company';
    const industry = firstText(c.industry, cv('industry'));
    const city = firstText(c.city, cv('city'));
    const country = firstText(c.country, cv('country'));
    const location = firstText(c.location) || (city && country ? `${city}, ${country}` : city || country);
    const websiteRaw = firstText(c.officialWebsite, c.domain, cv('official_website'), cv('company_domain'));
    const websiteInfo = safeHttpUrl(websiteRaw, { allowBare: true, company: true });
    const explicitDomain = firstText(c.companyDomain, cv('company_domain'));
    const domain = websiteInfo?.domain || explicitDomain.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0];
    const emailRaw = firstText(c.email, cv('business_email'));
    const email = safeEmail(emailRaw);
    const phone = safePhone(firstText(c.phoneNumber, c.phone, cv('phone_number')));
    const emailStatus = firstText(c.emailStatus, cs('business_email'));
    const phoneStatus = firstText(c.phoneStatus, cs('phone_number'));
    const dmName = firstText(c.decisionMakerName, cv('decision_maker_name'));
    const dmTitle = firstText(c.decisionMakerTitle, cv('decision_maker_title'));
    const dmSeniority = firstText(c.decisionMakerSeniority, cv('decision_maker_seniority'));
    const dmProfileRaw = firstText(c.decisionMakerProfileUrl, cv('decision_maker_profile_url'));
    const dmProfile = safeHttpUrl(dmProfileRaw, { allowBare: true, company: true });
    const proofTier = firstText(c.decisionMakerProofTier, cv('decision_maker_proof_tier'));

    let serviceLines = c.serviceLines ?? cv('service_lines') ?? [];
    if (typeof serviceLines === 'string') serviceLines = serviceLines.split(/[,;|]/);
    serviceLines = primitiveArray(serviceLines);

    const keyClientsRaw = Array.isArray(c.keyClients ?? cv('key_clients')) ? (c.keyClients ?? cv('key_clients')) : [];
    const keyClients = keyClientsRaw.slice(0, 50).map(item => {
      if (item && typeof item === 'object') {
        const clientName = clampText(item.name, 250);
        return clientName ? { name: clientName, kind: clampText(item.kind, 60) || 'client' } : null;
      }
      const clientName = clampText(item, 250);
      return clientName ? { name: clientName, kind: 'client' } : null;
    }).filter(Boolean);

    let growthSignal = c.growthSignal ?? mv('growth_signal') ?? cv('growth_signal') ?? null;
    if (typeof growthSignal === 'string' && growthSignal.length < 100000) {
      try { growthSignal = JSON.parse(growthSignal); } catch { growthSignal = null; }
    }
    if (!growthSignal || typeof growthSignal !== 'object' || Array.isArray(growthSignal)) growthSignal = null;
    const growthStatus = firstText(c.growthSignalStatus, mstat('growth_signal'), cs('growth_signal'));
    const growthInferred = c.growthSignalInferred === true || growthStatus === 'derived' || meta?.growth_signal?.derived_from?.method === 'inferred_from_tech_stack';
    const growthTools = Array.isArray(c.growthObservedTools) && c.growthObservedTools.length
      ? primitiveArray(c.growthObservedTools)
      : primitiveArray(growthSignal?.observed_tools || meta?.growth_signal?.derived_from?.observed_tools || []);

    let densityTier = c.densityTier || c.density_tier || null;
    if (typeof densityTier === 'string') densityTier = { tier: densityTier, label: densityTier };
    if (!densityTier || typeof densityTier !== 'object') densityTier = null;
    const densityName = firstText(densityTier?.label, densityTier?.tier).toLowerCase();

    const refs = [], seenUrls = new Set();
    const addSource = (urlValue, label = '') => {
      const info = safeHttpUrl(urlValue, { allowBare: false });
      if (!info || seenUrls.has(info.href)) return;
      seenUrls.add(info.href);
      refs.push({ ...info, label: clampText(label, 200) });
    };
    if (Array.isArray(c.sourceReferences)) c.sourceReferences.forEach(ref => { if (ref && typeof ref === 'object') addSource(ref.url, ref.label); });
    const sourceUrls = c.sourceUrls ?? cv('source_urls') ?? [];
    if (Array.isArray(sourceUrls)) sourceUrls.forEach(url => addSource(url));

    const outreachCites = primitiveArray(c.outreachCitedFields || contract?.outreach_angle?.derived_from?.cited_fields || []);
    const companyInformation = firstText(
      c.companyInformation, c.companyDescription, c.company_description, c.description, c.summary,
      cv('company_information'), cv('company_description'), ev('company_description')
    );

    const d = {
      name, industry, city, country, location, websiteRaw, websiteInfo, domain,
      emailRaw, email, phone, emailStatus, phoneStatus,
      dmName, dmTitle, dmSeniority, dmProfile, dmProfileRaw, proofTier,
      serviceLines, keyClients, growthSignal, growthStatus, growthInferred, growthTools,
      densityTier, densityName, outreachAngle: firstText(c.outreachAngle, cv('outreach_angle')), outreachCites,
      whyMatched: firstText(c.whyMatched, cv('why_it_matches')), lastVerified: firstText(c.lastVerified, cv('last_verified')),
      sources: refs,
      emailConfidence: formatConfidence(c.emailConfidenceScore ?? cv('email_confidence_score')),
      phoneConfidence: formatConfidence(c.phoneConfidenceScore ?? cv('phone_confidence_score')),
      emailSource: safeHttpUrl(firstText(c.emailSourceUrl, gsrc('business_email'), cv('email_source_url'))),
      phoneSource: safeHttpUrl(firstText(c.phoneSourceUrl, gsrc('phone_number'), cv('phone_source_url'))),
      companyInformation,
      employeeRange: firstText(c.employeeCountRange, c.companySize, mv('employee_count_range')),
      foundedYear: firstText(c.foundedYear, mv('founded_year')),
      dmLinkedin: safeHttpUrl(firstText(c.decisionMakerLinkedin, mv('decision_maker_linkedin')), { allowBare: true, company: true }),
      businessType: firstText(c.businessType, ev('business_type')),
      currentValues: null
    };
    d.currentValues = {
      companyName: d.name, industry: d.industry, location: d.location, officialWebsite: d.websiteRaw,
      email: d.emailRaw, phoneNumber: d.phone?.display || '', other: '', city: d.city, country: d.country,
      serviceLines: d.serviceLines.join(', '), keyClients: d.keyClients.map(item => item.name).join(', '),
      growthSignal: d.growthSignal ? firstText(d.growthSignal.summary, JSON.stringify(d.growthSignal).slice(0, 4000)) : '',
      decisionMakerName: d.dmName, decisionMakerTitle: d.dmTitle, decisionMakerSeniority: d.dmSeniority,
      decisionMakerProfileUrl: d.dmProfileRaw, outreachAngle: d.outreachAngle
    };
    return d;
  }

  function recordFingerprint(d) {
    return [d.name, d.domain, d.emailRaw, d.phone?.display || '', d.city, d.country, d.dmName].join('|').normalize('NFKC').toLocaleLowerCase();
  }
  function legacyId(d) {
    const namePart = (d.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const domainPart = (d.websiteRaw || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${namePart}-${domainPart}`;
  }
  function identityFor(company, d) {
    const rawId = company && company.companyId;
    if ((typeof rawId === 'string' || typeof rawId === 'number') && String(rawId).trim()) {
      const id = String(rawId).trim().slice(0, 300);
      return { key: `id:${id}`, apiId: id, stable: true };
    }
    const identityText = recordFingerprint(d);
    return { key: `auto:${fnv1a(identityText)}`, apiId: null, stable: false };
  }

  function makeRecord(company) {
    const safeCompany = company && typeof company === 'object' && !Array.isArray(company) ? company : {};
    const d = readCompany(safeCompany);
    return { ...identityFor(safeCompany, d), company: safeCompany, d, fingerprint: recordFingerprint(d) };
  }

  function sameCompanyIdentity(a, b) {
    if (!a || !b) return false;
    if (a.stable && b.stable && a.apiId === b.apiId) return true;
    if (a.fingerprint === b.fingerprint) return true;
    const aName = a.d.name.normalize('NFKC').toLocaleLowerCase();
    const bName = b.d.name.normalize('NFKC').toLocaleLowerCase();
    if (a.d.domain && b.d.domain && a.d.domain === b.d.domain && aName === bName) {
      const aPlace = `${a.d.city}|${a.d.country}`.normalize('NFKC').toLocaleLowerCase();
      const bPlace = `${b.d.city}|${b.d.country}`.normalize('NFKC').toLocaleLowerCase();
      return !aPlace.replace('|', '') || !bPlace.replace('|', '') || aPlace === bPlace;
    }
    return Boolean(a.d.email && b.d.email && a.d.email.toLowerCase() === b.d.email.toLowerCase() && aName === bName);
  }

  function ingestCompanies(feed, payload, { replace = false } = {}) {
    if (!Array.isArray(payload)) throw new ApiError(502, 'The server returned an invalid company list.');
    if (replace) { feed.records.clear(); feed.order = []; }
    let added = 0;
    for (const company of payload) {
      if (!company || typeof company !== 'object' || Array.isArray(company)) continue;
      const record = makeRecord(company);
      let existingKey = feed.records.has(record.key) && sameCompanyIdentity(feed.records.get(record.key), record) ? record.key : null;
      if (!existingKey) {
        for (const [candidateKey, candidate] of feed.records) {
          if (sameCompanyIdentity(candidate, record)) { existingKey = candidateKey; break; }
        }
      }
      if (!existingKey && feed.records.has(record.key)) {
        let suffix = 2;
        while (feed.records.has(`${record.key}:${suffix}`)) suffix++;
        record.key = `${record.key}:${suffix}`;
      } else if (existingKey) {
        const previous = feed.records.get(existingKey);
        record.key = existingKey;
        if (!record.apiId && previous?.apiId) record.apiId = previous.apiId;
        record.stable = Boolean(record.stable || previous?.stable);
      }
      const exists = feed.records.has(record.key);
      feed.records.set(record.key, record);
      if (!exists) { feed.order.push(record.key); added++; }
    }
    return added;
  }

  function extractPageMeta(data, fallbackCount) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new ApiError(502, 'The server returned an invalid results response.');
    if (!Array.isArray(data.companies)) throw new ApiError(502, 'The server returned an invalid company list.');
    const total = Math.max(fallbackCount, asCount(data.total, fallbackCount));
    return { total, hasMore: data.hasMore === true, jobId: clampText(data.jobId, 200) || null };
  }

  function growthLabel(growth, inferred) {
    if (!growth) return '';
    const type = clampText(growth.signal_type, 80);
    if (inferred) return clampText(growth.label, 160) || GROWTH_LABELS[type] || type.replace(/_/g, ' ') || 'Technology clue';
    return GROWTH_LABELS[type] || clampText(growth.label, 160) || type.replace(/_/g, ' ') || 'Published signal';
  }

  function rejectionSummary(ledger) {
    const counts = new Map();
    let validEntries = 0;
    if (!Array.isArray(ledger)) return { counts: [], rejected: null };
    for (const entry of ledger) {
      if (!entry || typeof entry !== 'object' || !Array.isArray(entry.blocking_fields)) continue;
      validEntries++;
      const unique = new Set(entry.blocking_fields.map(field => clampText(field, 80)).filter(Boolean));
      for (const field of unique) counts.set(field, (counts.get(field) || 0) + 1);
    }
    return { rejected: validEntries, counts: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4) };
  }

  function mergeDeliveryMetadata(primary, secondary) {
    const sources = [primary, secondary].filter(item => item && typeof item === 'object' && !Array.isArray(item));
    const first = (camel, snake = camel) => {
      for (const source of sources) if (source[camel] !== undefined || source[snake] !== undefined) return source[camel] ?? source[snake];
      return undefined;
    };
    const explicitCount = (camel, snake = camel) => {
      for (const source of sources) { const value = hasNumericField(source, camel, snake); if (value !== null) return value; }
      return null;
    };
    const ledger = first('rejectionLedger', 'rejection_ledger');
    const tier = first('densityTier', 'density_tier');
    return {
      requested: explicitCount('companiesRequested', 'companies_requested'),
      delivered: explicitCount('companiesDelivered', 'companies_delivered'),
      creditsUsed: explicitCount('creditsUsed', 'credits_used'),
      evaluated: explicitCount('candidatesEvaluated', 'candidates_evaluated'),
      ledger: Array.isArray(ledger) ? ledger : [],
      tier: typeof tier === 'object' ? firstText(tier?.label, tier?.tier) : clampText(tier, 100),
      status: clampText(first('deliveryStatus', 'delivery_status'), 60)
    };
  }


  function showUsagePlaceholder(kind) {
    const loading = kind === 'loading';
    dom.usageBadge.hidden = false;
    dom.usageBadge.className = `usage-badge ${loading ? 'is-loading' : 'is-unavailable'}`;
    dom.usageBadge.textContent = loading ? 'Checking credits…' : 'Usage unavailable';
    dom.usageBadge.setAttribute('aria-label', loading ? 'Checking credit allowance' : 'Credit usage unavailable. Retry plan status from the header.');
    dom.usageBadge.title = loading ? 'Checking your plan allowance' : 'Select Plan unavailable in the header to retry';
  }

  function showPlanLoading() {
    dom.planLoading.hidden = false; dom.planPill.hidden = true; dom.planError.hidden = true;
    showUsagePlaceholder('loading');
  }

  function showPlanError() {
    dom.planLoading.hidden = true; dom.planPill.hidden = true; dom.planError.hidden = false;
    showUsagePlaceholder('unavailable');
    state.plan.status = 'error'; state.plan.usage = null;
  }

  function renderPlan(tier, usage, { preserveUsage = false } = {}) {
    const labels = { free: 'Free plan', starter: 'Starter plan', growth: 'Growth plan', agency: 'Agency plan' };
    const normalized = labels[tier] ? tier : 'free';
    const label = labels[normalized];
    dom.planName.textContent = label;
    dom.planPill.classList.toggle('is-paid', normalized !== 'free');
    dom.planPill.classList.toggle('is-free', normalized === 'free');
    dom.planPill.setAttribute('aria-label', `${label} — view plan details`);
    dom.planLoading.hidden = true; dom.planError.hidden = true; dom.planPill.hidden = false;
    state.plan.status = 'ready'; state.plan.tier = normalized;
    if (preserveUsage && state.plan.usage) {
      const current = state.plan.usage;
      renderUsage({ creditLimit: current.limit, creditsUsed: current.used, bonusCredits: current.bonus });
    } else renderUsage(usage);
  }

  function renderUsage(rawUsage) {
    const usage = parseUsage(rawUsage);
    state.usageVersion++;
    state.plan.usage = usage;
    dom.usageBadge.className = 'usage-badge';
    if (!usage) { showUsagePlaceholder('unavailable'); return; }
    const visible = `${usage.totalLeft.toLocaleString()} ${usage.totalLeft === 1 ? 'credit' : 'credits'} left`;
    const breakdown = usage.limit === 0 && usage.bonus > 0
      ? `${usage.bonus} bonus ${usage.bonus === 1 ? 'credit' : 'credits'} remaining`
      : usage.bonus > 0
        ? `${usage.monthlyLeft} of ${usage.limit} monthly credits plus ${usage.bonus} bonus credits remaining`
        : `${usage.monthlyLeft} of ${usage.limit} credits remaining`;
    dom.usageBadge.textContent = visible;
    dom.usageBadge.title = breakdown;
    dom.usageBadge.setAttribute('aria-label', breakdown);
    dom.usageBadge.classList.toggle('is-empty', usage.totalLeft === 0);
    dom.usageBadge.classList.toggle('is-low', usage.totalLeft > 0 && usage.limit > 0 && usage.totalLeft <= Math.max(1, Math.ceil(usage.limit * .2)));
    dom.usageBadge.hidden = false;
  }

  function setRunBadge(kind, text) {
    dom.runBadge.className = `status-badge is-${kind || 'neutral'}`;
    dom.runBadge.textContent = text;
  }

  function updateBriefToggle() {
    if (!state.query || dom.briefCard.hidden) return;
    const expanded = dom.briefToggle.getAttribute('aria-expanded') === 'true';
    dom.briefText.classList.add('is-clamped');
    const needsToggle = dom.briefText.scrollHeight > dom.briefText.clientHeight + 3;
    dom.briefToggle.hidden = !needsToggle;
    if (expanded && needsToggle) dom.briefText.classList.remove('is-clamped');
    if (!needsToggle) {
      dom.briefToggle.setAttribute('aria-expanded', 'false');
      dom.briefToggle.textContent = 'Show full brief';
    }
  }

  function renderBrief() {
    const hasQuery = Boolean(state.query);
    dom.briefCard.hidden = !hasQuery;
    dom.viewBar.hidden = !hasQuery;
    dom.historyHeading.hidden = hasQuery;
    dom.pageTitle.textContent = hasQuery ? 'Research results' : 'Research history';
    dom.pageSubtitle.textContent = hasQuery
      ? 'Review matches, verify evidence, and choose your next prospects.'
      : 'Review companies from your previous research and revisit their evidence.';
    document.title = hasQuery ? 'Research results · Skyline AI' : 'Research history · Skyline AI';
    if (!hasQuery) return;
    dom.briefText.textContent = state.query;
    dom.briefText.classList.add('is-clamped');
    dom.briefToggle.textContent = 'Show full brief';
    dom.briefToggle.setAttribute('aria-expanded', 'false');
    requestAnimationFrame(updateBriefToggle);
    if (document.fonts?.ready) document.fonts.ready.then(updateBriefToggle).catch(() => {});
  }

  function actionControl(action, compact = false) {
    const classes = `btn btn-${action.kind || 'secondary'}${compact ? ' btn-compact' : ''}`;
    let control;
    if (action.href) {
      control = el('a', { className: classes, text: action.label, attrs: { href: action.href } });
      if (action.external) {
        control.target = '_blank'; control.rel = 'noopener noreferrer';
      }
    } else {
      control = el('button', { className: classes, text: action.label, attrs: { type: 'button' } });
      if (action.onClick) control.addEventListener('click', action.onClick);
    }
    if (action.icon) control.prepend(icon(action.icon, 17));
    if (action.disabled) { control.disabled = true; control.setAttribute('aria-disabled', 'true'); }
    if (action.id) control.id = action.id;
    return control;
  }

  function clearNotice(id) {
    const existing = state.notices.get(id);
    if (existing) { existing.remove(); state.notices.delete(id); }
  }

  function clearAllNotices() {
    for (const id of [...state.notices.keys()]) clearNotice(id);
  }

  function showNotice(id, config) {
    clearNotice(id);
    const type = config.type || 'info';
    const iconName = type === 'error' || type === 'warning' || type === 'limit' ? 'alert' : type === 'success' ? 'check' : 'info';
    const body = el('div', { className: 'notice-body' });
    if (config.body) body.append(el('p', { text: config.body }));
    if (config.list?.length) {
      body.append(el('ul', { className: 'notice-list' }, config.list.map(item => el('li', { text: item }))));
    }
    if (config.meta?.length) body.append(el('p', { className: 'notice-meta', text: config.meta.join(' · ') }));
    const collapsible = Boolean(config.collapsible && body.children.length);
    const content = el('div', { className: `notice-content${collapsible ? ' has-details' : ''}` },
      el('h2', { className: 'notice-title', text: config.title }));
    if (collapsible) {
      const details = el('details', { className: 'notice-details' },
        el('summary', {}, el('span', { text: config.detailsLabel || 'Qualification details' }), icon('chevron', 15)),
        body);
      details.addEventListener('toggle', () => content.classList.toggle('is-open', details.open));
      content.append(details);
    } else content.append(body);
    const actions = el('div', { className: 'notice-actions' });
    for (const action of config.actions || []) actions.append(actionControl(action, true));
    if (config.dismissible) {
      const dismiss = el('button', { className: 'icon-btn', attrs: { type: 'button', 'aria-label': `Dismiss ${config.title}` } }, icon('close', 17));
      dismiss.addEventListener('click', () => clearNotice(id));
      actions.append(dismiss);
    }
    const notice = el('section', {
      className: `inline-notice is-${type}${collapsible ? ' is-collapsible' : ''}`,
      attrs: { role: type === 'error' || type === 'limit' ? 'alert' : 'status', 'data-notice-id': id }
    }, el('span', { className: 'notice-icon' }, icon(iconName, 21)), content);
    if (actions.children.length) {
      if (collapsible) content.append(actions); else notice.append(actions);
    }
    state.notices.set(id, notice);
    dom.noticeHost.append(notice);
    return notice;
  }

  function showDeliveryNotice(metadata, delivered, { defaultRequested = null } = {}) {
    clearNotice('delivery');
    if (!metadata) return;
    const requested = metadata.requested ?? defaultRequested;
    const explicitPartial = metadata.status === 'partial' || metadata.status === 'no_results';
    if (delivered > 0 && !explicitPartial && (requested === null || delivered >= requested)) return;

    const headline = delivered === 0
      ? 'No companies met every quality requirement'
      : requested !== null
        ? `${delivered} of ${requested} companies delivered`
        : `${delivered} ${delivered === 1 ? 'company' : 'companies'} delivered — fewer than requested`;
    const summary = rejectionSummary(metadata.ledger);
    const blocking = summary.counts.map(([field, count]) => `${count} missing ${BLOCKING_FIELD_LABELS[field] || field.replace(/_/g, ' ')}`);
    const suggestions = [];
    const fields = new Set(summary.counts.map(([field]) => field));
    if (fields.has('decision_maker_profile_url') || fields.has('decision_maker_name')) suggestions.push('Many companies do not publish team pages or leadership details publicly.');
    if (fields.has('key_clients')) suggestions.push('Fewer companies publish case studies or client lists on their websites.');
    if (fields.has('service_lines')) suggestions.push('Some company websites do not clearly list services in a machine-readable format.');
    if (delivered <= 3) suggestions.push('Try broadening the location, nearby regions, company size, or adjacent industries.');
    const list = [
      ...(blocking.length ? ['Most common qualification gaps:', ...blocking] : []),
      ...suggestions
    ];
    const metaParts = [];
    if (metadata.creditsUsed !== null) metaParts.push(`${metadata.creditsUsed} ${metadata.creditsUsed === 1 ? 'credit' : 'credits'} used`);
    if (metadata.evaluated !== null) metaParts.push(`${metadata.evaluated} candidates evaluated`);
    else if (summary.rejected > 0) metaParts.push(`${summary.rejected} ${summary.rejected === 1 ? 'candidate' : 'candidates'} rejected during qualification`);
    const tierText = metadata.tier ? ` Public data availability in this market: ${metadata.tier}.` : '';
    showNotice('delivery', {
      type: delivered === 0 ? 'warning' : 'info', title: headline,
      body: `${tierText} Only companies that met every required research and verification criterion are included.`.trim(),
      list, meta: metaParts, collapsible: true, detailsLabel: 'Why fewer?', dismissible: true,
      actions: [
        { label: 'Refine', kind: 'quiet', href: 'Home.html' }
      ]
    });
  }

  // ── Template-from-selection: pick companies → criteria derived server-side ──
  function selectionControl(record) {
    const d = record.d;
    const input = el('input', { attrs: { type: 'checkbox', 'data-select-key': record.key, 'aria-label': `Select ${d.name} for template creation` } });
    input.checked = state.selected.has(record.key);
    input.addEventListener('change', () => toggleRecordSelection(record, input.checked, input));
    return el('label', { className: 'select-control', attrs: { title: `Select ${d.name} — selected companies shape the template criteria` } }, input, el('span', { className: 'select-box', attrs: { 'aria-hidden': 'true' } }, icon('check', 14)));
  }

  function toggleRecordSelection(record, checked, input) {
    if (!checked) state.selected.delete(record.key);
    else if (state.selected.size >= state.selectionMax && !state.selected.has(record.key)) {
      if (input) input.checked = false;
      showToast(`You can select up to ${state.selectionMax} companies.`, 'error');
      return;
    } else state.selected.add(record.key);
    syncSelectionUI();
  }

  function clearSelection() {
    state.selected.clear();
    syncSelectionUI();
  }

  function syncSelectionUI() {
    for (const key of [...state.selected]) if (!state.current.records.has(key)) state.selected.delete(key);
    for (const card of dom.currentList.querySelectorAll('.company-card')) {
      const key = card.dataset.companyKey;
      const on = state.selected.has(key);
      card.classList.toggle('is-selected', on);
      const input = card.querySelector('[data-select-key]');
      if (input) input.checked = on;
    }
    renderSelectionBar();
  }

  function renderSelectionBar() {
    const hasRecords = state.current.order.length > 0;
    dom.selectionBar.hidden = !hasRecords;
    if (!hasRecords) return;
    const count = state.selected.size;
    dom.selectionCount.textContent = `${count} selected`;
    dom.selectionHint.textContent = count
      ? 'Only the shared criteria are published — never the selected companies themselves.'
      : 'Select companies that match your ideal customer profile to create a template.';
    dom.selectionBar.classList.toggle('has-selection', Boolean(count));
    dom.clearSelectionBtn.hidden = !count;
    dom.clearSelectionBtn.disabled = !count;
    dom.createTemplateBtn.disabled = !count;
  }

  function selectedRecords() {
    return [...state.selected].map(key => state.current.records.get(key)).filter(Boolean);
  }

  function buildSelectionRows() {
    return selectedRecords().map(record => {
      const raw = record.company && typeof record.company === 'object' ? record.company : {};
      const count = Number(raw.employeeCount);
      return {
        industry: record.d.industry || '',
        city: record.d.city || '',
        country: record.d.country || '',
        employeeCount: Number.isFinite(count) ? count : null,
        employeeRange: record.d.employeeRange || ''
      };
    });
  }

  function selectionSummaryText(records) {
    const industries = new Map();
    const places = [];
    for (const r of records) {
      const ind = r.d.industry || '';
      if (ind) industries.set(ind, (industries.get(ind) || 0) + 1);
      const place = [r.d.city, r.d.country].filter(Boolean).join(', ');
      if (place && !places.includes(place)) places.push(place);
    }
    const primary = [...industries.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
    return {
      title: `${primary || 'Selected'} companies${places.length ? ` in ${places[0]}` : ''}`.slice(0, 100),
      text: `Companies similar to ${records.length} hand-picked example${records.length === 1 ? '' : 's'}${primary ? `: ${primary}` : ''}${places.length ? ` in ${places.slice(0, 3).join('; ')}` : ''}. Targeting criteria are derived from the selected companies.`
    };
  }

  function makeSaveButton(record, inDialog = false) {
    const button = el('button', {
      className: inDialog ? 'btn btn-secondary' : 'save-btn',
      attrs: { type: 'button', 'data-save-key': record.key }
    });
    updateSaveButton(button, record);
    button.addEventListener('click', () => toggleSave(record, button));
    return button;
  }

  function updateSaveButton(button, record) {
    const saved = isRecordSaved(record);
    const pending = state.savePending.has(record.key);
    const anotherPending = state.savePending.size > 0 && !pending;
    const pendingTarget = state.savePending.get(record.key);
    const unavailable = state.saved.status !== 'ready';
    button.dataset.saveKey = record.key;
    button.setAttribute('aria-pressed', saved ? 'true' : 'false');
    button.setAttribute('aria-label', saved ? `Remove ${record.d.name} from saved companies` : `Save ${record.d.name}`);
    const locked = unavailable || pending || anotherPending;
    button.disabled = locked && document.activeElement !== button;
    if (locked) button.setAttribute('aria-disabled', 'true'); else button.removeAttribute('aria-disabled');
    button.title = unavailable
      ? state.saved.status === 'error' ? 'Saved status is unavailable. Retry saved status first.' : 'Checking saved companies…'
      : anotherPending ? 'Finishing the previous save…' : saved ? 'Remove from saved companies' : 'Save company';
    if (pending) button.setAttribute('aria-busy', 'true'); else button.removeAttribute('aria-busy');
    const text = pending ? (pendingTarget ? 'Saving…' : 'Removing…') : saved ? 'Saved' : button.classList.contains('save-btn') ? 'Save' : 'Save company';
    const bookmark = icon('bookmark', 16);
    bookmark.setAttribute('fill', saved ? 'currentColor' : 'none');
    const label = el('span', { className: button.classList.contains('save-btn') ? 'save-label' : '', text });
    button.replaceChildren(bookmark, label);
  }

  function refreshSaveButtons() {
    document.querySelectorAll('[data-save-key]').forEach(button => {
      const key = button.dataset.saveKey;
      const record = state.activeDialog?.record?.key === key
        ? state.activeDialog.record
        : state.current.records.get(key) || state.history.records.get(key);
      if (record) updateSaveButton(button, record);
    });
  }

  function copyButton(text, label) {
    const button = el('button', { className: 'icon-btn copy-mini', attrs: { type: 'button', 'aria-label': label, title: label } }, icon('copy', 16));
    button.addEventListener('click', async () => {
      const copied = await copyText(text);
      showToast(copied ? 'Copied to clipboard.' : 'Could not copy automatically. Select the text to copy it.', copied ? 'success' : 'error');
    });
    return button;
  }

  function externalLink(info, label, className = '') {
    if (!info) return null;
    return el('a', {
      className, text: label,
      attrs: { href: info.href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${label} (opens in a new tab)`, title: info.href }
    });
  }

  function matchPreview(d) {
    if (d.whyMatched) {
      const lines = d.whyMatched.split(/\r?\n/).map(line => line.trim().replace(/^[-•]\s*/, '')).filter(Boolean);
      return lines.slice(0, 2).join(' · ').slice(0, 360);
    }
    if (d.serviceLines.length) return d.serviceLines.slice(0, 4).join(' · ');
    return d.companyInformation.slice(0, 300);
  }

  function companyCard(record, feed) {
    const d = record.d;
    const titleId = `company_${feed.kind}_${fnv1a(record.key)}`;
    const article = el('article', { className: `company-card${state.selected.has(record.key) ? ' is-selected' : ''}`, attrs: { 'data-company-key': record.key, 'aria-labelledby': titleId } });
    const headingTag = feed.kind === 'history' && !state.query ? 'h3' : 'h2';
    const title = el(headingTag, { className: 'company-name', text: d.name, attrs: { id: titleId } });
    const titleWrap = el('div', { className: 'company-title-wrap' }, title);
    if (d.websiteInfo) titleWrap.append(externalLink(d.websiteInfo, d.domain || d.websiteInfo.domain, 'company-domain'));
    else if (d.domain) titleWrap.append(el('span', { className: 'company-domain', text: d.domain }));
    const selectCtl = feed.kind === 'current' ? selectionControl(record) : null;
    const head = el('div', { className: 'company-head' }, selectCtl, titleWrap, makeSaveButton(record));

    const meta = el('div', { className: 'company-meta' });
    const metaItems = [
      d.industry ? { icon: 'building', text: d.industry } : null,
      d.location ? { icon: 'pin', text: d.location } : null,
      d.employeeRange ? { icon: 'users', text: `${d.employeeRange} employees` } : null,
      d.dmName ? { icon: 'users', text: `${d.dmName}${d.dmTitle ? ` · ${d.dmTitle}` : ''}` } : null
    ].filter(Boolean);
    metaItems.forEach(item => meta.append(el('span', { className: 'meta-item' }, icon(item.icon, 14), el('span', { text: item.text }))));

    const body = el('div', { className: 'company-body' }, head);
    if (meta.children.length) body.append(meta);
    const preview = matchPreview(d);
    if (preview) body.append(el('p', { className: 'match-preview', text: preview, attrs: { title: d.whyMatched || preview } }));

    const facts = el('div', { className: 'card-facts' });
    if (d.email) {
      const emailLink = el('a', { className: 'contact-link', text: d.email, attrs: { href: `mailto:${d.email}` } });
      facts.append(el('span', { className: 'contact-chip' }, emailLink, copyButton(d.email, `Copy email for ${d.name}`)));
      if (d.emailStatus === 'role_based') facts.append(el('span', { className: 'fact-badge is-role', text: 'Role inbox' }));
      else if (d.emailStatus === 'named_verified' || d.emailStatus === 'verified') facts.append(el('span', { className: 'fact-badge is-email' }, icon('check', 12), el('span', { text: 'Verified work email' })));
    } else if (d.phone) {
      facts.append(el('span', { className: 'contact-chip' }, el('a', { className: 'contact-link', text: d.phone.display, attrs: { href: d.phone.href } }), copyButton(d.phone.display, `Copy phone number for ${d.name}`)));
    }
    if (d.growthSignal) {
      const inferred = d.growthInferred;
      facts.append(el('span', {
        className: `fact-badge ${inferred ? 'is-inferred' : 'is-published'}`,
        attrs: { title: inferred ? 'Inferred from observed website technology—not a published growth announcement' : 'Published company signal; inspect details for evidence' }
      }, icon(inferred ? 'sparkle' : 'trend', 13), el('span', { text: growthLabel(d.growthSignal, inferred) })));
    }
    if (d.densityName === 'thin' || d.densityName === 'limited') {
      facts.append(el('span', { className: 'fact-badge is-data', attrs: { title: 'Public data availability, not a rating of company quality' } }, icon('info', 12), el('span', { text: 'Limited public data' })));
    }
    if (facts.children.length) body.append(facts);

    const detailsButton = el('button', { className: 'card-action is-primary', attrs: { type: 'button', 'data-action': 'details', 'aria-label': `View details for ${d.name}` } }, icon('doc', 16), el('span', { text: 'View details' }));
    detailsButton.addEventListener('click', event => openCompanyDialog(record, event.currentTarget));
    const actions = el('div', { className: 'card-actions' }, detailsButton);
    if (d.websiteInfo) {
      const visit = externalLink(d.websiteInfo, 'Visit website', 'card-action');
      visit.prepend(icon('external', 16));
      actions.append(visit);
    }
    article.append(
      el('div', { className: 'company-main' },
        el('div', { className: 'card-layout' }, el('div', { className: `company-avatar ${avatarClass(d.name)}`, text: initials(d.name), attrs: { 'aria-hidden': 'true' } }), body)),
      actions
    );
    return article;
  }

  function buildEmpty({ iconName = 'search', title, body, note = '', actions = [] }) {
    return el('section', { className: 'empty-state' },
      el('div', { className: 'empty-icon', attrs: { 'aria-hidden': 'true' } }, icon(iconName, 24)),
      el('h2', { text: title }), el('p', { text: body }),
      note ? el('p', { className: 'empty-note', text: note }) : null,
      actions.length ? el('div', { className: 'empty-actions' }, actions.map(action => actionControl(action))) : null
    );
  }

  function renderSkeletons(feed, count = 3) {
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      fragment.append(el('div', { className: 'skeleton-card', attrs: { 'aria-hidden': 'true' } },
        el('div', { className: 'skeleton-line w40' }), el('div', { className: 'skeleton-line w70' }),
        el('div', { className: 'skeleton-line w90' }), el('div', { className: 'skeleton-line w55' }),
        el('div', { className: 'skeleton-actions' })));
    }
    feed.listEl.replaceChildren(fragment);
  }

  function renderCurrentEmpty() {
    const feed = state.current;
    if (isRunActive()) { renderSkeletons(feed, state.run.showingPrevious ? 0 : 3); return; }
    if (state.queryError) {
      feed.listEl.replaceChildren(buildEmpty({
        iconName: 'alert', title: 'This research link is too long', body: state.queryError,
        actions: [{ label: 'Return Home', kind: 'primary', href: 'Home.html' }]
      }));
      return;
    }
    if (feed.initialError) {
      feed.listEl.replaceChildren(buildEmpty({
        iconName: 'alert', title: 'Could not load this search', body: feed.initialError,
        actions: [
          { label: 'Try again', kind: 'primary', icon: 'refresh', onClick: () => loadCurrentPage(1, { replace: true }) },
          { label: 'Return Home', kind: 'secondary', href: 'Home.html' }
        ]
      }));
      return;
    }
    const runRecoverable = ['error', 'interrupted', 'awaiting-results'].includes(state.run.status);
    if (runRecoverable) {
      const awaiting = state.run.status === 'awaiting-results';
      feed.listEl.replaceChildren(buildEmpty({
        iconName: awaiting ? 'clock' : 'alert',
        title: awaiting ? 'Your results may still be indexing' : 'Research needs attention',
        body: state.run.message || 'Check for completed results before starting another research request.',
        note: 'Checking for results is safe and does not start a new search.',
        actions: [
          { label: 'Check for results', kind: 'primary', icon: 'refresh', onClick: () => reconcileManual() },
          { label: 'Start research again', kind: 'secondary', onClick: askStartResearch },
          { label: 'Return Home', kind: 'quiet', href: 'Home.html' }
        ]
      }));
      return;
    }
    if (state.run.status === 'no-results') {
      feed.listEl.replaceChildren(buildEmpty({
        iconName: 'search', title: 'No qualifying companies found',
        body: 'The research completed, but no companies met every required criterion for this brief.',
        note: 'Broaden the region, company size, or adjacent industries, or copy this brief to refine it on Home.',
        actions: [
          { label: 'Refine on Home', kind: 'primary', href: 'Home.html' },
          { label: 'Copy brief', kind: 'secondary', icon: 'copy', onClick: copyCurrentBrief },
          { label: 'Research again', kind: 'quiet', onClick: askStartResearch }
        ]
      }));
      return;
    }
    const record = storageGet(queryStorageKey());
    const previousAttempt = record && ['starting', 'streaming', 'needs-recovery', 'awaiting-results'].includes(record.state);
    feed.listEl.replaceChildren(buildEmpty({
      iconName: previousAttempt ? 'clock' : 'search',
      title: previousAttempt ? 'A previous attempt may still be completing' : 'No saved results for this brief',
      body: previousAttempt
        ? 'This page will not automatically submit another research request. Check the server for results first.'
        : 'There are no cached companies for this exact brief yet. You can check again or explicitly start research.',
      note: 'Viewing and checking results never starts a new research run.',
      actions: [
        { label: 'Check for results', kind: 'primary', icon: 'refresh', onClick: () => reconcileManual() },
        { label: 'Research this brief', kind: 'secondary', onClick: askStartResearch }
      ]
    }));
  }

  function renderHistoryEmpty() {
    const feed = state.history;
    if (feed.initialError) {
      feed.listEl.replaceChildren(buildEmpty({
        iconName: 'alert', title: 'Could not load research history', body: feed.initialError,
        actions: [{ label: 'Try again', kind: 'primary', icon: 'refresh', onClick: () => loadHistoryPage(1, { replace: true }) }]
      }));
      return;
    }
    feed.listEl.replaceChildren(buildEmpty({
      iconName: 'inbox', title: 'No research yet',
      body: 'Start your first company search and your qualified matches will appear here with contact details and evidence.',
      actions: [
        { label: 'Start research', kind: 'primary', icon: 'search', href: 'Home.html' },
        { label: 'View saved companies', kind: 'secondary', href: 'Saved.html' }
      ]
    }));
  }

  function updatePagination(feed) {
    const count = feed.order.length;
    const total = Math.max(count, feed.total ?? count);
    feed.tabCountEl.textContent = String(total);
    feed.tabCountEl.hidden = !feed.loaded || !state.query;
    const tab = feed.kind === 'current' ? dom.currentTab : dom.historyTab;
    const countDescription = feed.hasMore && total <= count ? `${count} loaded, more available` : `${total} companies`;
    tab.setAttribute('aria-label', feed.kind === 'current'
      ? `This search${feed.loaded ? `, ${countDescription}` : ''}`
      : `Research history${feed.loaded ? `, ${countDescription}` : ''}`);
    const show = feed.loaded && count > 0 && (feed.hasMore || feed.loadingMore || feed.errorEl.hidden === false);
    feed.paginationEl.hidden = !show;
    if (!show) return;
    feed.counterEl.textContent = feed.hasMore && total <= count
      ? `Showing ${count.toLocaleString()} ${count === 1 ? 'company' : 'companies'} · more available`
      : `Showing ${count.toLocaleString()} of ${total.toLocaleString()} ${total === 1 ? 'company' : 'companies'}`;
    feed.loadMoreEl.hidden = !feed.hasMore && !feed.loadingMore;
  }

  function renderFeed(feed) {
    feed.listEl.setAttribute('aria-busy', feed.loadingInitial ? 'true' : 'false');
    if (feed.loadingInitial && !feed.order.length) {
      renderSkeletons(feed, 3); updatePagination(feed); return;
    }
    if (feed.kind === 'current' && isRunActive() && !feed.order.length) {
      renderSkeletons(feed, 3); updatePagination(feed); return;
    }
    if (!feed.order.length) {
      if (feed.kind === 'current') renderCurrentEmpty(); else renderHistoryEmpty();
    } else {
      const fragment = document.createDocumentFragment();
      for (const key of feed.order) {
        const record = feed.records.get(key);
        if (record) fragment.append(companyCard(record, feed));
      }
      feed.listEl.replaceChildren(fragment);
    }
    updatePagination(feed);
    if (feed.kind === 'current') syncSelectionUI();
  }

  function isRunActive() { return ['starting', 'streaming', 'reconciling', 'recovering'].includes(state.run.status); }

  function updateElapsed() {
    if (!state.run.startedAt) { dom.progressElapsed.textContent = '0:00'; return; }
    const seconds = Math.max(0, Math.floor((Date.now() - state.run.startedAt) / 1000));
    dom.progressElapsed.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  function clearRunTimers() {
    clearInterval(state.run.timer); clearTimeout(state.run.slowTimer);
    state.run.timer = null; state.run.slowTimer = null;
  }

  // ── Live run tracker: stages checklist + per-company progress ──
  const RUN_STAGES = [
    ['queued', 'Queued'], ['understanding', 'Understanding request'], ['strategy', 'Building strategy'],
    ['searching', 'Searching the web'], ['researching', 'Researching companies'],
    ['preparing', 'Validating quality'], ['complete', 'Delivering results']
  ];
  const COMPANY_STATES = {
    searching: { label: 'SEARCHING', icon: '\u{1F50D}' }, eval: { label: 'EVAL', icon: '\u2696\uFE0F' },
    validating: { label: 'VALIDATING', icon: '\u{1F50E}' }, done: { label: 'VERIFIED', icon: '\u2705' },
    partial: { label: 'MOSTLY VERIFIED', icon: '\u{1F4CE}' }, rejected: { label: 'FILTERED', icon: '\u274C' }
  };

  let trackerEls = null;
  function ensureRunTracker() {
    if (trackerEls && trackerEls.root.isConnected) return trackerEls;
    const style = document.createElement('style');
    style.textContent = `
      .run-tracker{margin:12px 0 0;padding:14px 16px;border:1px solid rgba(96,165,250,.25);border-radius:14px;background:linear-gradient(160deg,rgba(30,41,59,.85),rgba(15,23,42,.92));font-size:13px}
      .run-tracker h4{margin:0 0 10px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#93c5fd}
      .rt-stages{display:flex;flex-wrap:wrap;gap:6px 10px;margin-bottom:12px}
      .rt-stage{display:flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;background:rgba(148,163,184,.12);color:#94a3b8;font-size:11.5px;transition:all .3s}
      .rt-stage.is-active{background:rgba(59,130,246,.22);color:#bfdbfe;box-shadow:0 0 12px rgba(59,130,246,.35)}
      .rt-stage.is-done{background:rgba(34,197,94,.16);color:#86efac}
      .rt-stage.is-failed{background:rgba(239,68,68,.18);color:#fca5a5}
      .rt-companies{display:flex;flex-direction:column;gap:6px;max-height:260px;overflow-y:auto}
      .rt-co{display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:10px;background:rgba(148,163,184,.08);border:1px solid rgba(148,163,184,.12);animation:rtIn .35s ease}
      .rt-co.is-done{border-color:rgba(34,197,94,.35);background:rgba(34,197,94,.10)}
      .rt-co.is-rejected{opacity:.45}
      .rt-num{width:22px;height:22px;flex:0 0 22px;border-radius:50%;background:rgba(59,130,246,.25);color:#bfdbfe;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700}
      .rt-name{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#e2e8f0;font-weight:600}
      .rt-chips{display:flex;gap:4px}
      .rt-chip{font-size:11px;opacity:.35;transition:all .3s}
      .rt-chip.is-on{opacity:1;filter:drop-shadow(0 0 6px rgba(74,222,128,.7))}
      .rt-state{font-size:10px;font-weight:800;letter-spacing:.08em;padding:2px 8px;border-radius:999px;background:rgba(59,130,246,.18);color:#93c5fd;white-space:nowrap}
      .rt-state.s-done{background:rgba(34,197,94,.2);color:#86efac}
      .rt-state.s-partial{background:rgba(250,204,21,.18);color:#fde68a}
      .rt-state.s-rejected{background:rgba(148,163,184,.15);color:#94a3b8}
      .rt-dots::after{content:'';animation:rtDots 1.2s steps(4,end) infinite}
      @keyframes rtDots{0%{content:''}25%{content:'.'}50%{content:'..'}75%{content:'...'}}
      @keyframes rtIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
    `;
    document.head.appendChild(style);
    const root = el('div', { className: 'run-tracker', attrs: { id: 'runTracker' } });
    const title = el('h4', { text: 'Live research tracker' });
    const stages = el('div', { className: 'rt-stages' });
    const list = el('div', { className: 'rt-companies' });
    root.append(title, stages, list);
    if (dom.progressCard && dom.progressCard.parentNode) dom.progressCard.after(root);
    trackerEls = { root, stages, list, rows: new Map(), stageEls: new Map() };
    return trackerEls;
  }

  function resetRunTracker() {
    if (trackerEls && trackerEls.root.isConnected) trackerEls.root.remove();
    trackerEls = null;
    ensureRunTracker();
  }

  function handleStageEvent(payload) {
    const t = ensureRunTracker();
    const stage = clampText(payload && payload.stage, 40);
    if (!stage) return;
    const orderIdx = RUN_STAGES.findIndex(([k]) => k === stage);
    t.stageEls.forEach((elm, key) => {
      const idx = RUN_STAGES.findIndex(([k]) => k === key);
      if (stage === 'failed') return;
      elm.classList.toggle('is-done', idx < orderIdx);
      elm.classList.toggle('is-active', idx === orderIdx);
    });
    if (!t.stageEls.has(stage)) {
      const label = (RUN_STAGES.find(([k]) => k === stage) || [])[1] || stage.replace(/_/g, ' ');
      const elm = el('div', { className: 'rt-stage', text: label });
      t.stages.appendChild(elm);
      t.stageEls.set(stage, elm);
      elm.classList.add(stage === 'failed' ? 'is-failed' : 'is-active');
    } else if (stage === 'failed') {
      t.stageEls.get(stage).classList.add('is-failed');
    }
    const msg = clampText(payload && payload.message, 160);
    if (msg && dom.progressMessage) dom.progressMessage.textContent = msg;
  }

  function handleCompanyEvent(payload) {
    if (!payload) return;
    const t = ensureRunTracker();
    const key = clampText(payload.name || payload.index, 120) || `co-${payload.index}`;
    let row = t.rows.get(key);
    if (!row) {
      const num = el('div', { className: 'rt-num', text: String(payload.index || t.rows.size + 1) });
      const name = el('div', { className: 'rt-name', text: clampText(payload.name, 60) || 'Company' });
      const chips = el('div', { className: 'rt-chips' },
        el('span', { className: 'rt-chip', text: '\u{1F310}', attrs: { title: 'Website found' } }),
        el('span', { className: 'rt-chip', text: '\u{1F4DE}', attrs: { title: 'Phone number' } }),
        el('span', { className: 'rt-chip', text: '\u2709\uFE0F', attrs: { title: 'Email address' } }));
      const state = el('div', { className: 'rt-state' });
      row = el('div', { className: 'rt-co' }, num, name, chips, state);
      t.list.appendChild(row);
      t.rows.set(key, row);
      row._chips = chips.children;
      row._state = state;
    }
    const st = COMPANY_STATES[payload.state] || COMPANY_STATES.searching;
    const terminal = payload.state === 'done' || payload.state === 'partial' || payload.state === 'rejected';
    row._state.className = `rt-state s-${payload.state || 'searching'}${terminal ? '' : ' rt-dots'}`;
    row._state.textContent = st.icon + ' ' + st.label;
    row.classList.toggle('is-done', payload.state === 'done');
    row.classList.toggle('is-rejected', payload.state === 'rejected');
    const chips = payload.chips || {};
    row._chips[0].classList.toggle('is-on', Boolean(chips.site));
    row._chips[1].classList.toggle('is-on', Boolean(chips.phone));
    row._chips[2].classList.toggle('is-on', Boolean(chips.email));
    if (payload.message) row.title = clampText(payload.message, 120);
  }

  function showProgress(title, message) {
    dom.progressCard.hidden = false;
    dom.progressTitle.textContent = title || 'Researching companies…';
    dom.progressMessage.textContent = message || 'Connecting to the research service…';
    dom.progressNote.textContent = 'Reloading this page will check for results without starting another search.';
    dom.stopWaitingBtn.hidden = false; dom.checkResultsBtn.hidden = true;
    updateElapsed();
    clearInterval(state.run.timer);
    state.run.timer = setInterval(updateElapsed, 1000);
    setRunBadge('running', 'Research in progress');
    const started = new Date(state.run.startedAt || Date.now());
    dom.briefMeta.textContent = 'Started ' + formatCompactDateTime(started);
    dom.briefMeta.title = formatDateTime(started);
    dom.refreshBtn.disabled = true;
  }

  function hideProgress() {
    const containedFocus = dom.progressCard.contains(document.activeElement);
    clearRunTimers();
    dom.progressCard.hidden = true;
    dom.refreshBtn.disabled = false;
    dom.refreshBtn.removeAttribute('aria-disabled');
    if (containedFocus) {
      requestAnimationFrame(() => {
        const target = state.query ? (state.activeView === 'history' ? dom.historyTab : dom.currentTab) : dom.main;
        target?.focus();
      });
    }
  }

  async function copyCurrentBrief() {
    if (!state.query) return;
    const copied = await copyText(state.query);
    showToast(copied ? 'Brief copied to clipboard.' : 'Could not copy the brief automatically.', copied ? 'success' : 'error');
  }

  function updateRatingUI(value) {
    const rating = Number(value) || 0;
    dom.ratingOptions.querySelectorAll('.star-option').forEach((label, index) => label.classList.toggle('is-selected', index < rating));
    dom.feedbackSubmit.disabled = rating < 1 || rating > 5 || state.feedbackPending;
  }

  function resetFeedbackForm() {
    dom.feedbackForm.reset();
    dom.feedbackComment.value = '';
    dom.feedbackCounter.textContent = '0 / 1,000';
    dom.feedbackMessage.hidden = true; dom.feedbackMessage.textContent = '';
    dom.feedbackThanks.hidden = true; dom.feedbackForm.hidden = false;
    state.feedbackPending = false;
    setButtonBusy(dom.feedbackSubmit, false, '', 'Send feedback');
    updateRatingUI(0);
  }

  function showFeedbackForJob(jobId) {
    dom.feedbackPanel.hidden = true;
    const validJobId = clampText(jobId, 200);
    if (!validJobId || !state.current.order.length) return;
    if (storageGet(FEEDBACK_DISMISS_PREFIX + validJobId)) return;
    state.feedbackJobId = validJobId;
    resetFeedbackForm();
    dom.feedbackPanel.hidden = false;
  }

  function hideFeedback(remember = true) {
    if (remember && state.feedbackJobId) storageSet(FEEDBACK_DISMISS_PREFIX + state.feedbackJobId, { at: Date.now() });
    dom.feedbackPanel.hidden = true;
  }


  function detailRow(label, value) {
    if (value === null || value === undefined || value === '') return null;
    const valueNode = value instanceof Node ? value : el('span', { text: String(value) });
    return el('div', { className: 'detail-row' }, el('div', { className: 'detail-label', text: label }), el('div', { className: 'detail-value' }, valueNode));
  }

  function detailSection(title, ...children) {
    const valid = children.flat().filter(Boolean);
    if (!valid.length) return null;
    return el('section', { className: 'detail-section' }, el('h3', { className: 'detail-section-title', text: title }), valid);
  }

  function statusBadge(status, type = 'email') {
    const value = clampText(status, 80);
    if (!value) return null;
    const labels = {
      named_verified: 'Named & verified', verified: 'Verified', role_based: 'Role inbox', derived: 'Inferred',
      linkedin: 'LinkedIn profile', company_team_page: 'Company team page', third_party: 'Press / byline',
      range_only: 'Range only', not_available_in_market: 'Not available in this market', not_found: 'Not found'
    };
    const className = value === 'role_based' || value === 'range_only' ? 'is-role' : value === 'derived' ? 'is-inferred' : value.includes('verified') || value === 'linkedin' ? 'is-email' : 'is-data';
    return el('span', { className: `fact-badge ${className}`, text: labels[value] || value.replace(/_/g, ' ') });
  }

  function chips(values) {
    if (!values.length) return null;
    return el('div', { className: 'chip-list' }, values.map(value => el('span', { className: 'detail-chip', text: value })));
  }

  function clientsList(clients) {
    if (!clients.length) return null;
    return el('div', { className: 'client-list' }, clients.map(client => el('div', { className: 'client-item' },
      el('span', { text: client.name }), el('span', { className: 'client-kind', text: CLIENT_KIND_LABELS[client.kind] || client.kind }))));
  }

  function whyMatchedContent(value) {
    if (!value) return null;
    const wrapper = el('div', {});
    const bullets = [];
    for (const raw of value.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('- ') || line.startsWith('• ')) bullets.push(line.slice(2).trim());
      else wrapper.append(el('p', { className: 'detail-summary', text: line }));
    }
    if (bullets.length) wrapper.append(el('ul', { className: 'why-list' }, bullets.map(item => el('li', { text: item }))));
    return wrapper.children.length ? wrapper : null;
  }

  function growthContent(d) {
    const growth = d.growthSignal;
    if (!growth) return null;
    const inferred = d.growthInferred;
    const card = el('div', { className: `growth-card${inferred ? ' is-inferred' : ''}` });
    card.append(el('div', { className: 'growth-type' }, icon(inferred ? 'sparkle' : 'trend', 14),
      el('span', { text: growthLabel(growth, inferred) }),
      el('span', { className: `fact-badge ${inferred ? 'is-inferred' : 'is-published'}`, text: inferred ? 'Inferred clue' : 'Published signal' })));
    const summary = clampText(growth.summary, 5000);
    const quote = clampText(growth.evidence_quote, 3000);
    if (summary) card.append(el('div', { className: 'growth-summary', text: summary }));
    if (quote) card.append(el('div', { className: 'growth-quote', text: `“${quote}”` }));
    const date = formatDate(growth.signal_date);
    if (date) card.append(el('div', { className: 'growth-date', text: date }));
    if (inferred) {
      const tools = d.growthTools.length ? d.growthTools : primitiveArray(growth.observed_tools || []);
      if (tools.length) card.append(chips(tools));
      card.append(el('div', { className: 'growth-note', text: 'Inferred from technology detected on the company’s website. This is not a published growth announcement.' }));
    }
    const source = safeHttpUrl(growth.source_url || growth.url || growth.sourceUrl);
    if (source) card.append(el('div', { className: 'growth-date' }, externalLink(source, `View signal source · ${source.domain}`)));
    return card;
  }

  function sourceContent(d, record) {
    if (!d.sources.length) return null;
    const visible = d.sources.slice(0, 4);
    const extra = d.sources.slice(4);
    const makeItem = (source, index) => {
      const label = source.label || `Source ${index + 1}`;
      const link = externalLink(source, label);
      link.append(icon('external', 13));
      let locationLabel = source.domain;
      try {
        const url = new URL(source.href);
        const path = url.pathname === '/' ? '' : url.pathname;
        locationLabel = `${source.domain}${path.length > 72 ? `${path.slice(0, 69)}…` : path}`;
      } catch {}
      return el('li', { className: 'source-item' }, link, el('span', { className: 'source-domain', text: locationLabel, attrs: { title: source.href } }));
    };
    const wrapper = el('div', {});
    wrapper.append(el('ul', { className: 'source-list' }, visible.map((source, index) => makeItem(source, index))));
    if (extra.length) {
      const listId = `extra_sources_${fnv1a(record.key)}`;
      const extraList = el('ul', { className: 'source-list', attrs: { id: listId, hidden: true } }, extra.map((source, index) => makeItem(source, index + 4)));
      extraList.style.marginTop = '9px';
      const toggle = el('button', {
        className: 'disclosure-btn', text: `Show ${extra.length} more ${extra.length === 1 ? 'source' : 'sources'}`,
        attrs: { type: 'button', 'aria-expanded': 'false', 'aria-controls': listId }
      });
      toggle.addEventListener('click', () => {
        const expanded = toggle.getAttribute('aria-expanded') === 'true';
        extraList.hidden = expanded;
        toggle.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        toggle.textContent = expanded ? `Show ${extra.length} more ${extra.length === 1 ? 'source' : 'sources'}` : 'Show fewer sources';
      });
      wrapper.append(toggle, extraList);
    }
    return wrapper;
  }

  function contactDetail(linkNode, copyValue, copyLabel) {
    return el('div', { className: 'contact-detail' }, linkNode, copyButton(copyValue, copyLabel));
  }

  function correctionPanel(record) {
    const d = record.d;
    const panelId = `correction_${fnv1a(record.key)}`;
    const trigger = el('button', {
      className: 'report-trigger', attrs: { type: 'button', 'aria-expanded': 'false', 'aria-controls': panelId }
    }, icon('flag', 16), el('span', { text: 'Report incorrect information' }));
    const form = el('form', { className: 'correction-form', attrs: { id: panelId, hidden: true, novalidate: true } });
    const title = el('h3', { text: 'Report incorrect information' });
    const fieldLabel = el('label', { className: 'field-label', text: 'Which field is incorrect?', attrs: { for: `${panelId}_field` } });
    const select = el('select', { attrs: { id: `${panelId}_field`, name: 'field', required: true, 'aria-describedby': `${panelId}_current` } },
      el('option', { text: 'Select a field', attrs: { value: '' } }),
      REPORT_FIELDS.map(field => el('option', { text: field.label, attrs: { value: field.value } })));
    const current = el('div', { className: 'current-value', text: 'Choose a field to see its current value.', attrs: { id: `${panelId}_current` } });
    const textLabel = el('label', { className: 'field-label', text: 'What should it be?', attrs: { for: `${panelId}_text` } });
    const textarea = el('textarea', {
      attrs: {
        id: `${panelId}_text`, name: 'correction', rows: '4', maxlength: '500', required: true,
        placeholder: 'Enter the correct information', 'aria-describedby': `${panelId}_count ${panelId}_error`
      }
    });
    const counter = el('span', { className: 'field-counter', text: '0 / 500', attrs: { id: `${panelId}_count` } });
    const error = el('p', { className: 'form-message', attrs: { id: `${panelId}_error`, role: 'alert', hidden: true, tabindex: '-1' } });
    const cancel = el('button', { className: 'btn btn-secondary', text: 'Cancel', attrs: { type: 'button' } });
    const submit = el('button', { className: 'btn btn-primary', text: 'Submit report', attrs: { type: 'submit', disabled: true } });
    form.append(
      title,
      el('div', { className: 'form-field' }, fieldLabel, select, current),
      el('div', { className: 'form-field' }, textLabel, textarea, counter),
      error, el('div', { className: 'correction-actions' }, cancel, submit)
    );
    const again = el('button', { className: 'text-btn', text: 'Report another issue', attrs: { type: 'button' } });
    const done = el('div', { className: 'correction-done', attrs: { role: 'status', tabindex: '-1', hidden: true } },
      el('div', { text: 'Thank you. Your correction has been submitted and will be reviewed.' }), again);
    const box = el('div', { className: 'report-box' }, trigger, form, done);

    function sync(clearError = true) {
      const valid = Boolean(select.value && textarea.value.trim() && textarea.value.length <= 500);
      submit.disabled = !valid || submit.getAttribute('aria-busy') === 'true';
      counter.textContent = `${textarea.value.length} / 500`;
      const currentValue = select.value ? d.currentValues[select.value] : '';
      current.textContent = select.value
        ? `Current value: ${currentValue ? String(currentValue).slice(0, 800) : 'Not available'}`
        : 'Choose a field to see its current value.';
      if (clearError) {
        select.removeAttribute('aria-invalid'); textarea.removeAttribute('aria-invalid');
        error.hidden = true;
      }
    }
    function open() {
      trigger.hidden = true; done.hidden = true; form.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      sync(); select.focus();
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      form.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
    }
    function close(reset = false) {
      if (state.correctionAbort) { state.correctionAbort.abort('cancel'); state.correctionAbort = null; }
      form.hidden = true; done.hidden = true; trigger.hidden = false;
      trigger.setAttribute('aria-expanded', 'false');
      setButtonBusy(submit, false, '', 'Submit report');
      if (reset) { form.reset(); textarea.value = ''; }
      error.hidden = true; sync(); trigger.focus();
    }
    trigger.addEventListener('click', open);
    cancel.addEventListener('click', () => close(false));
    again.addEventListener('click', () => { close(true); open(); });
    select.addEventListener('change', sync);
    textarea.addEventListener('input', sync);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (state.correctionAbort) return;
      const field = select.value;
      const correction = textarea.value.trim();
      if (!field || !correction || correction.length > 500) {
        error.textContent = !field ? 'Choose the field that needs correction.' : 'Enter a correction of up to 500 characters.';
        error.hidden = false;
        if (!field) select.setAttribute('aria-invalid', 'true'); else textarea.setAttribute('aria-invalid', 'true');
        (!field ? select : textarea).focus();
        return;
      }
      const controller = new AbortController();
      state.correctionAbort = controller;
      setButtonBusy(submit, true, 'Submitting…', 'Submit report');
      select.disabled = true; textarea.disabled = true; error.hidden = true;
      try {
        const companyId = record.apiId || apiIdForRecord(record) || legacyId(record.d);
        await apiJson('/api/leads/report-correction', {
          method: 'POST', signal: controller.signal, timeout: MUTATION_TIMEOUT_MS,
          body: {
            companyId, companyName: record.company.companyName || record.company.name || d.name,
            field, currentValue: String(d.currentValues[field] ?? ''), correction
          }
        });
        if (controller.signal.aborted || !dom.companyDialog.open) return;
        form.hidden = true; done.hidden = false; done.focus();
        announce('Correction submitted for review.');
      } catch (requestError) {
        if (isAbort(requestError) || isAuthRedirect(requestError)) return;
        error.textContent = requestError.message || 'Could not submit the correction. Your text is still here—please try again.';
        error.hidden = false; error.focus();
      } finally {
        if (state.correctionAbort === controller) state.correctionAbort = null;
        select.disabled = false; textarea.disabled = false;
        setButtonBusy(submit, false, '', 'Submit report'); sync(false);
      }
    });
    return box;
  }

  function renderCompanyDetails(record) {
    const d = record.d;
    const fragment = document.createDocumentFragment();
    if (d.outreachAngle) {
      const copy = el('button', { className: 'btn btn-quiet btn-compact', text: 'Copy angle', attrs: { type: 'button' } }, icon('copy', 15));
      copy.addEventListener('click', async () => {
        const copied = await copyText(d.outreachAngle);
        if (copied) {
          copy.textContent = 'Copied'; copy.prepend(icon('check', 15));
          showToast('Outreach angle copied.');
          setTimeout(() => { if (copy.isConnected) { copy.textContent = 'Copy angle'; copy.prepend(icon('copy', 15)); } }, 1800);
        } else showToast('Could not copy automatically. Select the angle text to copy it.', 'error');
      });
      fragment.append(el('section', { className: 'angle-card', attrs: { 'aria-label': 'Outreach angle' } },
        el('div', { className: 'angle-top' }, el('span', { className: 'angle-label' }, icon('sparkle', 15), el('span', { text: 'Outreach angle' })), copy),
        el('p', { className: 'angle-text', text: d.outreachAngle }),
        d.outreachCites.length ? el('div', { className: 'angle-cites', text: `Based on: ${d.outreachCites.map(field => field.replace(/_/g, ' ')).join(', ')}` }) : null));
    }

    const overviewRows = [
      detailRow('Industry', d.industry), detailRow('Location', d.location),
      detailRow('Team size', d.employeeRange), detailRow('Business type', d.businessType.replace(/_/g, ' ')),
      detailRow('Official website', d.websiteInfo ? externalLink(d.websiteInfo, d.websiteInfo.label || d.websiteInfo.domain) : null),
      detailRow('Domain', d.domain), detailRow('Services', chips(d.serviceLines)), detailRow('Key clients', clientsList(d.keyClients))
    ];
    if (d.companyInformation || overviewRows.some(Boolean)) {
      fragment.append(detailSection('Company overview', d.companyInformation ? el('p', { className: 'detail-summary', text: d.companyInformation }) : null, overviewRows));
    }

    const densityText = d.densityName
      ? `${firstText(d.densityTier?.label, d.densityTier?.tier)} — describes public data availability, not company quality`
      : '';
    const context = detailSection('Match & growth', detailRow('Why it matched', whyMatchedContent(d.whyMatched)),
      detailRow(d.growthInferred ? 'Technology clue' : 'Growth signal', growthContent(d)),
      detailRow('Public data profile', densityText));
    if (context) fragment.append(context);

    const emailValue = d.email
      ? contactDetail(el('a', { text: d.email, attrs: { href: `mailto:${d.email}` } }), d.email, `Copy email for ${d.name}`)
      : d.emailRaw ? el('span', { text: d.emailRaw }) : null;
    const phoneValue = d.phone
      ? contactDetail(el('a', { text: d.phone.display, attrs: { href: d.phone.href } }), d.phone.display, `Copy phone number for ${d.name}`)
      : null;
    const contactRows = [
      detailRow('Email', emailValue), detailRow('Email type', statusBadge(d.emailStatus)),
      detailRow('Email confidence', d.emailConfidence),
      detailRow('Email source', d.emailSource ? externalLink(d.emailSource, `View source · ${d.emailSource.domain}`) : null),
      detailRow('Phone', phoneValue), detailRow('Phone status', statusBadge(d.phoneStatus, 'phone')),
      detailRow('Phone confidence', d.phoneConfidence),
      detailRow('Phone source', d.phoneSource ? externalLink(d.phoneSource, `View source · ${d.phoneSource.domain}`) : null)
    ];
    fragment.append(detailSection('Contact', contactRows.some(Boolean) ? contactRows : el('p', { className: 'detail-summary muted-value', text: 'No verified public email or phone number was found.' })));

    const decisionRows = [
      detailRow('Name', d.dmName), detailRow('Title', d.dmTitle),
      detailRow('Seniority', d.dmSeniority.replace(/_/g, ' ')),
      detailRow('Profile', d.dmProfile ? externalLink(d.dmProfile, `Open profile · ${d.dmProfile.domain}`) : null),
      detailRow('Proof tier', statusBadge(d.proofTier))
    ];
    const decision = detailSection('Decision-maker', decisionRows);
    if (decision) fragment.append(decision);

    const evidence = detailSection('Evidence & verification', detailRow('Source references', sourceContent(d, record)), detailRow('Last verified', formatDate(d.lastVerified)));
    if (evidence) fragment.append(evidence);

    const showExtraLinkedin = d.dmLinkedin && d.dmLinkedin.href !== d.dmProfile?.href;
    const additional = detailSection('Additional information', detailRow('Founded', d.foundedYear),
      showExtraLinkedin ? detailRow('LinkedIn', externalLink(d.dmLinkedin, `Open LinkedIn · ${d.dmLinkedin.domain}`)) : null);
    if (additional) fragment.append(additional);
    fragment.append(correctionPanel(record));
    return fragment;
  }

  function trapDialogTab(dialog, event) {
    if (event.key !== 'Tab' || !dialog.open) return;
    const focusable = [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter(node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden' && node.getAttribute('aria-hidden') !== 'true');
    if (!focusable.length) { event.preventDefault(); dialog.focus(); return; }
    const first = focusable[0], last = focusable[focusable.length - 1], active = document.activeElement;
    if (active === dialog || active === dom.companyDialogTitle || !dialog.contains(active)) {
      event.preventDefault(); (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && active === first) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault(); first.focus();
    }
  }

  function openCompanyDialog(record, origin) {
    if (dom.companyDialog.open) return;
    state.dialogReturnFocus = origin || document.activeElement;
    state.activeDialog = { record, key: record.key };
    const d = record.d;
    dom.companyDialogTitle.textContent = d.name;
    dom.companyDialogAvatar.className = `dialog-avatar ${avatarClass(d.name)}`;
    dom.companyDialogAvatar.textContent = initials(d.name);
    dom.companyDialogDomain.hidden = !d.websiteInfo;
    if (d.websiteInfo) {
      dom.companyDialogDomain.href = d.websiteInfo.href;
      dom.companyDialogDomain.textContent = d.websiteInfo.label || d.websiteInfo.domain;
      dom.companyDialogDomain.setAttribute('aria-label', `${d.websiteInfo.domain} (opens in a new tab)`);
    } else dom.companyDialogDomain.removeAttribute('href');
    dom.companyDialogVisit.hidden = !d.websiteInfo;
    if (d.websiteInfo) dom.companyDialogVisit.href = d.websiteInfo.href;
    else dom.companyDialogVisit.removeAttribute('href');
    const save = makeSaveButton(record, true);
    save.id = 'companyDialogSave';
    dom.companyDialogSave.replaceWith(save);
    dom.companyDialogSave = save;
    dom.companyDialogBody.replaceChildren(renderCompanyDetails(record));
    dom.companyDialogBody.scrollTop = 0;
    document.body.classList.add('dialog-open');
    dom.companyDialog.showModal();
    dom.companyDialogTitle.focus();
  }

  function closeCompanyDialog() {
    if (!dom.companyDialog.open) return;
    if (state.correctionAbort) { state.correctionAbort.abort('close'); state.correctionAbort = null; }
    dom.companyDialog.close();
  }

  function cleanupCompanyDialog() {
    restoreToastHost();
    document.body.classList.remove('dialog-open');
    if (!dom.confirmDialog.open) document.body.classList.remove('dialog-open');
    const returnTarget = state.dialogReturnFocus;
    state.activeDialog = null; state.dialogReturnFocus = null;
    if (returnTarget?.isConnected && !returnTarget.closest('[inert]')) returnTarget.focus();
    else dom.main.focus();
  }


  async function loadPlan() {
    if (!state.authReady || state.plan.loading || state.redirecting) return;
    state.plan.loading = true;
    const usageVersionAtStart = state.usageVersion;
    showPlanLoading();
    try {
      const { data } = await apiJson('/api/subscription/me', { authEndpoint: true });
      if (!data || data.ok !== true) throw new ApiError(502, 'Invalid plan response');
      const tier = typeof data.tier === 'string' ? data.tier.trim().toLowerCase() : 'free';
      if (!['free', 'starter', 'growth', 'agency'].includes(tier)) throw new ApiError(502, 'Unknown plan tier');
      renderPlan(tier, data.usage, { preserveUsage: state.usageVersion !== usageVersionAtStart });
    } catch (error) {
      if (!isAuthRedirect(error)) showPlanError();
    } finally { state.plan.loading = false; }
  }

  function normalizedName(name) { return String(name || '').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ').trim(); }

  function matchingSavedRecord(record) {
    if (!record) return null;
    if (record.stable) {
      const exact = state.saved.records.find(item => item.stable && item.apiId === record.apiId);
      if (exact) return exact;
    }
    const internal = state.saved.records.find(item => item.key === record.key);
    if (internal) return internal;
    if (record.d.domain) {
      const domainMatches = state.saved.records.filter(item => item.d.domain && item.d.domain === record.d.domain);
      if (domainMatches.length === 1) return domainMatches[0];
      const named = domainMatches.find(item => normalizedName(item.d.name) === normalizedName(record.d.name));
      if (named) return named;
    }
    if (record.d.email) {
      const emailMatch = state.saved.records.find(item => item.d.email && item.d.email.toLowerCase() === record.d.email.toLowerCase());
      if (emailMatch) return emailMatch;
    }
    const legacy = legacyId(record.d);
    if (legacy !== '-') {
      return state.saved.records.find(item => legacyId(item.d) === legacy && normalizedName(item.d.name) === normalizedName(record.d.name)) || null;
    }
    return null;
  }

  function isRecordSaved(record) {
    if (state.saved.status !== 'ready') return false;
    return Boolean(matchingSavedRecord(record));
  }

  function apiIdForRecord(record) {
    if (record.stable && record.apiId) return record.apiId;
    const saved = matchingSavedRecord(record);
    if (saved?.apiId) return saved.apiId;
    const legacy = legacyId(record.d);
    return legacy !== '-' ? legacy : null;
  }

  function rebuildSavedIndex(records) {
    state.saved.records = records;
    state.saved.keys.clear(); state.saved.apiIds.clear(); state.saved.legacyAliases.clear();
    for (const record of records) {
      state.saved.keys.add(record.key);
      if (record.apiId) {
        state.saved.keys.add(`id:${record.apiId}`);
        state.saved.apiIds.set(record.key, record.apiId);
      }
      const legacy = legacyId(record.d);
      if (legacy !== '-') state.saved.legacyAliases.set(legacy, record.key);
    }
  }

  async function loadSavedCompanies({ silent = false } = {}) {
    if (!state.authReady || state.saved.loading || state.redirecting) return;
    state.saved.loading = true;
    if (!silent) { state.saved.status = 'loading'; refreshSaveButtons(); }
    try {
      const { data } = await apiJson('/api/leads/saved-companies');
      const companies = Array.isArray(data?.companies) ? data.companies : [];
      const records = companies.filter(item => item && typeof item === 'object' && !Array.isArray(item)).map(makeRecord);
      rebuildSavedIndex(records);
      state.saved.status = 'ready';
      clearNotice('saved-status');
    } catch (error) {
      if (isAuthRedirect(error)) return;
      state.saved.status = 'error';
      if (!silent) {
        showNotice('saved-status', {
          type: 'warning', title: 'Saved status is unavailable',
          body: 'Company details still work, but Save is paused until saved companies can be checked.',
          actions: [{ label: 'Retry saved status', kind: 'quiet', icon: 'refresh', onClick: () => loadSavedCompanies() }]
        });
      }
    } finally {
      state.saved.loading = false;
      refreshSaveButtons();
    }
  }

  async function toggleSave(record, origin = null) {
    if (!state.authReady || state.saved.status !== 'ready' || state.savePending.size > 0 || state.redirecting) return;
    const targetSaved = !isRecordSaved(record);
    const existingApiId = targetSaved ? null : apiIdForRecord(record);
    const previousRecords = state.saved.records.slice();
    state.savePending.set(record.key, targetSaved);
    let optimisticRecords = previousRecords.slice();
    if (targetSaved) {
      if (!matchingSavedRecord(record)) optimisticRecords.push(record);
    } else {
      const matched = matchingSavedRecord(record);
      optimisticRecords = optimisticRecords.filter(item => item !== matched && item.key !== record.key && !(record.stable && item.apiId === record.apiId));
    }
    rebuildSavedIndex(optimisticRecords);
    refreshSaveButtons();
    try {
      let apiId = existingApiId;
      if (!targetSaved && !apiId) {
        await loadSavedCompanies({ silent: true });
        apiId = apiIdForRecord(record);
      }
      if (!targetSaved && !apiId) throw new ApiError(409, 'This company has no stable saved ID yet. Refresh Saved companies before removing it.');
      if (targetSaved) {
        const { data } = await apiJson('/api/leads/save-company', {
          method: 'POST', body: { company: record.company }, timeout: MUTATION_TIMEOUT_MS
        });
        const returned = data?.company || data?.savedCompany;
        const returnedId = returned?.companyId ?? data?.companyId ?? data?.id;
        if ((typeof returnedId === 'string' || typeof returnedId === 'number') && String(returnedId).trim()) {
          const savedRecord = makeRecord(returned && typeof returned === 'object'
            ? { ...returned, companyId: returnedId }
            : { ...record.company, companyId: String(returnedId) });
          const current = state.saved.records.filter(item => item.key !== record.key && item.key !== savedRecord.key);
          current.push(savedRecord); rebuildSavedIndex(current);
        }
      } else {
        await apiJson(`/api/leads/save-company/${encodeURIComponent(apiId)}`, { method: 'DELETE', timeout: MUTATION_TIMEOUT_MS });
      }
      showToast(targetSaved ? `${record.d.name} saved.` : `${record.d.name} removed from saved.`, 'success', origin);
      announce(targetSaved ? `${record.d.name} saved.` : `${record.d.name} removed from saved companies.`);
    } catch (error) {
      rebuildSavedIndex(previousRecords);
      if (!isAuthRedirect(error)) {
        showToast(targetSaved ? `Could not save ${record.d.name}. Please try again.` : `Could not remove ${record.d.name}. Please try again.`, 'error', origin);
      }
    } finally {
      state.savePending.delete(record.key);
      refreshSaveButtons();
    }
  }

  function feedPath(feed, page, jobId = null) {
    if (feed.kind === 'current') {
      const base = `/api/search/leads/paginated?q=${encodeURIComponent(state.query || '')}&page=${page}&pageSize=${PAGE_SIZE}`;
      const cleanJob = clampText(jobId, 200);
      return /^[A-Za-z0-9_-]{1,160}$/.test(cleanJob) ? `${base}&jobId=${encodeURIComponent(cleanJob)}` : base;
    }
    return `/api/leads/history-paginated?page=${page}&pageSize=${PAGE_SIZE}`;
  }

  async function fetchCurrentData(page = 1, signal, jobId = null) {
    const { data } = await apiJson(feedPath(state.current, page, jobId), { signal });
    extractPageMeta(data, Array.isArray(data?.companies) ? data.companies.length : 0);
    return data;
  }

  function syncFeedControls(feed) {
    const active = state.activeView === feed.kind;
    const refresh = feed.kind === 'history' && !state.query ? dom.historyRefreshBtn : dom.refreshBtn;
    if (active) {
      const loading = feed.loadingInitial || feed.loadingMore || feed.refreshing;
      const runLocked = feed.kind === 'current' && isRunActive();
      refresh.disabled = runLocked || (loading && document.activeElement !== refresh);
      if (loading || runLocked) refresh.setAttribute('aria-disabled', 'true'); else refresh.removeAttribute('aria-disabled');
      if (feed.refreshing || feed.loadingInitial) refresh.setAttribute('aria-busy', 'true'); else refresh.removeAttribute('aria-busy');
    }
    if (feed.loadingMore) setButtonBusy(feed.loadMoreEl, true, 'Loading more…', 'Load more companies');
    else setButtonBusy(feed.loadMoreEl, false, '', 'Load more companies');
  }

  function applyReadOnlyCompletionRecord(data) {
    if (state.run.status !== 'idle' || !state.query) return;
    const record = storageGet(queryStorageKey());
    const companies = data.companies;
    if (companies.length) {
      if (record) {
        const confirmedJob = Boolean(record.jobId && data.jobId && record.jobId === data.jobId);
        if (['starting', 'streaming', 'needs-recovery', 'awaiting-results'].includes(record.state)) {
          state.run.previousJobId = clampText(data.jobId, 200) || null;
          state.run.jobId = clampText(record.jobId, 200) || null;
        }
        if (confirmedJob || record.state === 'no-results') storageRemove(queryStorageKey());
      }
      setRunBadge('neutral', 'Saved results');
      dom.briefMeta.textContent = data.jobId ? 'Saved research results' : 'Cached research results';
      return;
    }
    if (record?.state === 'no-results' && Date.now() - Number(record.at || 0) < 7 * 24 * 60 * 60 * 1000) {
      state.run.status = 'no-results'; state.run.completedAt = Number(record.at) || null;
      setRunBadge('warning', 'No qualifying matches');
      dom.briefMeta.textContent = state.run.completedAt ? `Completed ${formatDateTime(new Date(state.run.completedAt))}` : 'Research completed';
      showDeliveryNotice(mergeDeliveryMetadata(data, null), 0);
    } else if (record && ['starting', 'streaming', 'needs-recovery', 'awaiting-results'].includes(record.state)) {
      state.run.jobId = clampText(record.jobId, 200) || null;
      setRunBadge('warning', 'Check research status');
      dom.briefMeta.textContent = 'Previous attempt needs a status check';
    } else {
      setRunBadge('neutral', 'No saved results');
      dom.briefMeta.textContent = `${state.query.length.toLocaleString()} / 4,000 characters`;
    }
  }

  async function loadFeedPage(feed, page = 1, options = {}) {
    const { replace = page === 1, forPrevious = false } = options;
    if (feed.kind === 'current' && (!state.query || state.queryError)) return null;
    if (feed.loadingInitial || feed.loadingMore || feed.refreshing) return null;
    const version = ++feed.requestVersion;
    try { feed.controller?.abort('superseded'); } catch {}
    const controller = new AbortController();
    feed.controller = controller;
    const hadItems = feed.order.length > 0;
    const previousCount = feed.order.length;
    const loadMoreHadFocus = document.activeElement === feed.loadMoreEl;
    if (page === 1) {
      feed.refreshing = hadItems;
      feed.loadingInitial = !hadItems;
      feed.initialError = '';
      feed.errorEl.hidden = true;
      if (!hadItems) renderFeed(feed);
    } else {
      feed.loadingMore = true; feed.errorEl.hidden = true;
    }
    syncFeedControls(feed); updatePagination(feed);
    try {
      const pageJobId = feed.kind === 'current' && page > 1 ? feed.meta?.jobId : null;
      const { data } = await apiJson(feedPath(feed, page, pageJobId), { signal: controller.signal });
      if (version !== feed.requestVersion || controller.signal.aborted) return null;
      // A cache request started alongside a Home handoff must never overwrite
      // a newer stream result that finished while this GET was in flight.
      if (forPrevious && ['complete', 'no-results'].includes(state.run.status)) return data;
      const companies = data.companies;
      const added = ingestCompanies(feed, companies, { replace });
      const meta = extractPageMeta(data, feed.order.length);
      if (feed.kind === 'current' && forPrevious && isRunActive() && meta.jobId && !state.run.previousJobId) state.run.previousJobId = meta.jobId;
      const stalledPage = page > 1 && meta.hasMore && (companies.length === 0 || added === 0);
      feed.page = page;
      feed.hasMore = stalledPage ? false : meta.hasMore;
      feed.total = feed.hasMore ? Math.max(feed.order.length, meta.total) : feed.order.length;
      feed.loaded = true; feed.meta = data; feed.initialError = '';
      feed.errorEl.hidden = true;
      feed.loadingInitial = false; feed.loadingMore = false; feed.refreshing = false;
      if (feed.kind === 'current') {
        if (forPrevious && isRunActive()) {
          state.run.showingPrevious = feed.order.length > 0;
          dom.currentContext.textContent = 'Showing previous results for this brief while fresh research runs.';
          dom.currentContext.hidden = !state.run.showingPrevious;
        } else if (!isRunActive()) {
          if (forPrevious && feed.order.length) {
            const contextByStatus = {
              error: 'The fresh attempt was interrupted. Previously saved companies are shown below.',
              interrupted: 'The fresh attempt was interrupted. Previously saved companies are shown below.',
              'awaiting-results': 'Showing previously saved companies while the latest result set is checked.',
              limit: 'Fresh research was not started. Your previously saved results remain available.'
            };
            if (contextByStatus[state.run.status]) {
              dom.currentContext.textContent = contextByStatus[state.run.status];
              dom.currentContext.hidden = false;
            }
          }
          applyReadOnlyCompletionRecord(data);
          if (page === 1 && feed.order.length && state.run.status === 'idle') {
            const delivery = mergeDeliveryMetadata(data, null);
            if (delivery.status === 'partial' || (delivery.requested !== null && feed.order.length < delivery.requested)) {
              showDeliveryNotice(delivery, feed.order.length);
            } else clearNotice('delivery');
          }
        }
      }
      renderFeed(feed);
      if (stalledPage) {
        showToast('No additional unique companies were returned for this page.');
        announce(`No additional unique companies found. ${feed.order.length} companies shown.`);
      } else if (page > 1) {
        announce(`${added} more ${added === 1 ? 'company' : 'companies'} loaded. Showing ${feed.order.length} companies.`);
      }
      if (page > 1 && loadMoreHadFocus && !feed.hasMore) {
        requestAnimationFrame(() => {
          const nextCardAction = feed.listEl.children[previousCount]?.querySelector('[data-action="details"]');
          const fallback = state.query ? (feed.kind === 'current' ? dom.currentTab : dom.historyTab) : dom.historyRefreshBtn;
          (nextCardAction || fallback)?.focus();
        });
      }
      return data;
    } catch (error) {
      if (isAbort(error) || version !== feed.requestVersion || isAuthRedirect(error)) return null;
      feed.loadingInitial = false; feed.loadingMore = false; feed.refreshing = false;
      if (page === 1 && hadItems) {
        showNotice(`refresh-${feed.kind}`, {
          type: 'error', title: 'Could not refresh companies', body: error.message,
          actions: [{ label: 'Try again', kind: 'quiet', icon: 'refresh', onClick: () => loadFeedPage(feed, 1, { replace: true }) }],
          dismissible: true
        });
      } else if (page === 1) {
        feed.initialError = error.message; feed.loaded = true; renderFeed(feed);
      } else {
        feed.errorEl.textContent = `${error.message} Your loaded companies are still here.`;
        feed.errorEl.hidden = false;
      }
      return null;
    } finally {
      if (version === feed.requestVersion) {
        feed.loadingInitial = false; feed.loadingMore = false; feed.refreshing = false;
        feed.listEl.setAttribute('aria-busy', 'false');
        syncFeedControls(feed); updatePagination(feed);
      }
    }
  }

  function loadCurrentPage(page = 1, options = {}) { return loadFeedPage(state.current, page, options); }
  function loadHistoryPage(page = 1, options = {}) { return loadFeedPage(state.history, page, options); }

  function activateView(kind, { focusTab = false } = {}) {
    if (kind === 'current' && !state.query) kind = 'history';
    state.activeView = kind;
    const isCurrent = kind === 'current';
    if (state.query) {
      dom.currentPanel.hidden = !isCurrent; dom.historyPanel.hidden = isCurrent;
      dom.currentTab.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      dom.historyTab.setAttribute('aria-selected', isCurrent ? 'false' : 'true');
      dom.currentTab.tabIndex = isCurrent ? 0 : -1;
      dom.historyTab.tabIndex = isCurrent ? -1 : 0;
      if (focusTab) (isCurrent ? dom.currentTab : dom.historyTab).focus();
    } else {
      dom.currentPanel.hidden = true; dom.historyPanel.hidden = false;
    }
    if (!isCurrent && !state.history.loaded && !state.history.loadingInitial) loadHistoryPage(1, { replace: true });
    syncFeedControls(state.current); syncFeedControls(state.history);
  }

  function refreshActiveView() {
    const feed = state.activeView === 'current' ? state.current : state.history;
    if (feed.loadingInitial || feed.loadingMore || feed.refreshing) return;
    if (feed.kind === 'current' && isRunActive()) { reconcileManual(); return; }
    clearNotice(`refresh-${feed.kind}`);
    if (feed.kind === 'current') { state.run.status = 'idle'; hideFeedback(false); }
    loadFeedPage(feed, 1, { replace: true });
  }

  function resetWorkspaceForBoot() {
    clearRunTimers(); hideProgress();
    dom.appContent.hidden = true; dom.bootContainer.hidden = false;
    dom.bootSpinner.hidden = false; dom.bootActions.hidden = true;
    dom.bootTitle.textContent = 'Opening your research';
    dom.bootMessage.textContent = 'Checking your workspace session…';
    showPlanLoading();
  }

  async function boot() {
    if (state.booting || state.redirecting) return;
    state.booting = true;
    resetWorkspaceForBoot();
    let startFromHandoff = state.requestedNew;
    // A retry after a session-network failure is read-only unless the user
    // explicitly confirms research again inside the page.
    state.requestedNew = false;
    try {
      const { response } = await apiJson('/api/auth/me', { authEndpoint: true });
      if (!response.ok) throw new ApiError(response.status, 'Your session could not be verified.');
      state.authReady = true;
      dom.bootContainer.hidden = true; dom.appContent.hidden = false;
      renderBrief();
      loadPlan();
      loadSavedCompanies();

      if (state.queryError) {
        state.activeView = 'current'; activateView('current');
        setRunBadge('error', 'Brief too long'); dom.briefMeta.textContent = 'Research was not started';
        state.current.loaded = true; renderFeed(state.current);
      } else if (state.query) {
        state.activeView = 'current'; activateView('current');
        if (startFromHandoff) {
          loadCurrentPage(1, { replace: true, forPrevious: true });
          startResearch({ fromHandoff: true });
        } else {
          loadCurrentPage(1, { replace: true }).then(data => {
            if (!data || isRunActive()) return;
            const record = storageGet(queryStorageKey());
            if (data.companies.length && record && ['starting', 'streaming', 'needs-recovery', 'awaiting-results'].includes(record.state)) {
              showNotice('prior-run', {
                type: 'info', title: 'A previous research attempt needs a status check',
                body: 'These saved companies are available. Refresh later to see whether the interrupted attempt produced a newer set.',
                actions: [{ label: 'Check again', kind: 'quiet', icon: 'refresh', onClick: () => reconcileManual() }], dismissible: true
              });
            }
          });
        }
      } else {
        state.activeView = 'history'; activateView('history');
        loadHistoryPage(1, { replace: true });
      }
    } catch (error) {
      if (isAuthRedirect(error)) return;
      state.authReady = false;
      showPlanError();
      dom.bootSpinner.hidden = true;
      dom.bootTitle.textContent = 'We couldn’t verify your workspace';
      dom.bootMessage.textContent = `${error.message} No research or protected results request was started.`;
      dom.bootActions.hidden = false;
      dom.bootRetry.focus();
    } finally { state.booting = false; }
  }


  function delay(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) { reject(new DOMException('Aborted', 'AbortError')); return; }
      const onAbort = () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); };
      const timer = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
      signal?.addEventListener('abort', onAbort, { once: true });
    });
  }

  function resetFeedAfterExternalCommit(feed) {
    try { feed.controller?.abort('superseded'); } catch {}
    feed.requestVersion++;
    feed.loadingInitial = false; feed.loadingMore = false; feed.refreshing = false;
    feed.initialError = ''; feed.errorEl.hidden = true;
    feed.listEl.setAttribute('aria-busy', 'false');
  }

  function commitCurrentResults(data, { fromStream = true, showFeedback = true } = {}) {
    const refreshRecoveredUsage = !data.usage && state.run.status !== 'idle';
    const feed = state.current;
    resetFeedAfterExternalCommit(feed);
    ingestCompanies(feed, data.companies, { replace: true });
    const pageMeta = extractPageMeta(data, feed.order.length);
    feed.page = 1;
    feed.hasMore = pageMeta.hasMore;
    feed.total = feed.hasMore ? Math.max(feed.order.length, pageMeta.total) : feed.order.length;
    feed.loaded = true; feed.meta = data;
    state.run.status = 'complete'; state.run.completedAt = Date.now();
    state.run.jobId = pageMeta.jobId || state.run.jobId;
    if (state.run.jobId) dom.saveTemplateBtn.hidden = false;
    state.run.showingPrevious = false; state.run.message = '';
    dom.currentContext.hidden = true; dom.currentContext.textContent = '';
    clearNotice('run-error'); clearNotice('prior-run'); clearNotice('manual-check'); clearNotice('limit'); clearNotice('refresh-current');
    hideProgress();
    setRunBadge('complete', fromStream ? 'Completed just now' : 'Results updated');
    const completedDate = new Date(state.run.completedAt);
    dom.briefMeta.textContent = `Updated ${formatCompactDateTime(completedDate)}`;
    dom.briefMeta.title = formatDateTime(completedDate);
    storageRemove(queryStorageKey());
    if (data.usage) renderUsage(data.usage); else if (refreshRecoveredUsage) loadPlan();
    renderFeed(feed); syncFeedControls(feed);
    const delivery = mergeDeliveryMetadata(data, state.run.metadata);
    showDeliveryNotice(delivery, feed.order.length, { defaultRequested: fromStream ? 10 : null });
    if (showFeedback) showFeedbackForJob(state.run.jobId); else hideFeedback(false);
    announce(`${feed.order.length} ${feed.order.length === 1 ? 'company' : 'companies'} loaded for this research brief.`);
  }

  function commitNoResults(data, { fromStream = true } = {}) {
    const feed = state.current;
    resetFeedAfterExternalCommit(feed);
    ingestCompanies(feed, [], { replace: true });
    feed.page = 1; feed.total = 0; feed.hasMore = false; feed.loaded = true; feed.meta = data || {};
    state.run.status = 'no-results'; state.run.completedAt = Date.now(); state.run.showingPrevious = false;
    dom.currentContext.hidden = true;
    clearNotice('run-error'); clearNotice('manual-check'); clearNotice('prior-run');
    hideProgress(); hideFeedback(false);
    setRunBadge('warning', 'No qualifying matches');
    const completedDate = new Date(state.run.completedAt);
    dom.briefMeta.textContent = `Completed ${formatCompactDateTime(completedDate)}`;
    dom.briefMeta.title = formatDateTime(completedDate);
    storageSet(queryStorageKey(), { state: 'no-results', jobId: state.run.jobId, at: state.run.completedAt });
    showDeliveryNotice(mergeDeliveryMetadata(data || {}, state.run.metadata), 0, { defaultRequested: fromStream ? 10 : null });
    renderFeed(feed); syncFeedControls(feed);
    announce(fromStream ? 'Research completed. No companies met every required criterion.' : 'No qualifying companies are saved for this brief.');
  }

  function setAwaitingResults(message, title = 'Results are not available yet') {
    resetFeedAfterExternalCommit(state.current);
    state.run.status = 'awaiting-results'; state.run.message = message;
    hideProgress(); hideFeedback(false);
    setRunBadge('warning', 'Results pending');
    dom.briefMeta.textContent = 'Check again without starting a new run';
    storageSet(queryStorageKey(), {
      state: 'awaiting-results', requestId: state.run.requestId, jobId: state.run.jobId, at: Date.now()
    });
    if (state.current.order.length) {
      dom.currentContext.textContent = 'Showing previously saved companies while the latest result set is checked.';
      dom.currentContext.hidden = false;
    }
    state.current.loaded = true;
    showNotice('run-error', {
      type: 'warning', title, body: message,
      actions: [
        { label: 'Check for results', kind: 'primary', icon: 'refresh', onClick: () => reconcileManual() },
        { label: 'Return Home', kind: 'quiet', href: 'Home.html' }
      ], dismissible: true
    });
    renderFeed(state.current); syncFeedControls(state.current);
  }

  function showLimitState(payload) {
    clearRunTimers(); hideProgress(); hideFeedback(false);
    state.run.status = 'limit'; state.run.showingPrevious = false;
    storageRemove(queryStorageKey());
    if (payload?.usage) renderUsage(payload.usage);
    else if (state.authReady) loadPlan();
    const message = clampText(payload?.message, 500) || serverMessage(payload, 'You have used all available research credits.');
    setRunBadge('warning', 'Credit limit reached');
    dom.briefMeta.textContent = 'No new research was started';
    showNotice('limit', {
      type: 'limit', title: 'Research credit limit reached', body: message,
      actions: [
        { label: 'View plan', kind: 'primary', href: safeInternalUpgrade(payload?.upgradeUrl) },
        { label: 'Research history', kind: 'quiet', onClick: () => activateView('history', { focusTab: true }) }
      ], dismissible: true
    });
    if (state.current.order.length) {
      dom.currentContext.textContent = 'Fresh research was not started. Your previously saved results remain available.';
      dom.currentContext.hidden = false;
    } else {
      state.current.loaded = true;
      state.current.listEl.replaceChildren(buildEmpty({
        iconName: 'clock', title: 'Research was not started',
        body: 'Your current allowance cannot start another run. View your plan or browse companies from earlier research.',
        actions: [
          { label: 'View plan', kind: 'primary', href: 'Plan.html' },
          { label: 'Open research history', kind: 'secondary', onClick: () => activateView('history') }
        ]
      }));
      updatePagination(state.current);
    }
    announce('Research was not started because the credit limit was reached.');
  }

  function startResearch() {
    if (!state.authReady || !state.query || state.queryError || state.redirecting) return;
    if (isRunActive()) { showToast('Research is already running for this brief.'); return; }
    if (state.plan.usage && state.plan.usage.totalLeft === 0) {
      showLimitState({ message: 'You have used all available research credits.' }); return;
    }
    clearRunTimers();
    try { state.run.abort?.abort('superseded'); } catch {}
    const version = state.run.version + 1;
    const requestId = newRequestId();
    const showingPrevious = state.current.order.length > 0;
    Object.assign(state.run, {
      version, status: 'starting', jobId: null, previousJobId: clampText(state.current.meta?.jobId, 200) || null,
      requestId, startedAt: Date.now(),
      completedAt: null, abort: null, showingPrevious, metadata: {}, message: ''
    });
    hideFeedback(false);
    ['delivery', 'run-error', 'limit', 'prior-run', 'manual-check', 'refresh-current'].forEach(clearNotice);
    storageSet(queryStorageKey(), { state: 'starting', requestId, jobId: null, at: state.run.startedAt });
    if (showingPrevious) {
      dom.currentContext.textContent = 'Researching a fresh set. These previous results remain visible until the new run finishes.';
      dom.currentContext.hidden = false;
    } else {
      dom.currentContext.hidden = true;
      state.current.loaded = false;
    }
    activateView('current');
    showProgress('Researching companies…', 'Connecting to the research service…');
    renderFeed(state.current);
    executeResearchStream(version).catch(error => {
      if (!isAuthRedirect(error)) handleStreamFailure(error, version, false);
    });
  }

  function noteStreamActivity(version) {
    clearTimeout(state.run.slowTimer);
    state.run.slowTimer = setTimeout(() => {
      if (version !== state.run.version || !isRunActive()) return;
      dom.progressMessage.textContent = 'This is taking longer than usual. The research may still be working; you can keep waiting or check for completed results.';
      dom.checkResultsBtn.hidden = false;
    }, STREAM_SLOW_MS);
  }

  function parseStreamEventData(raw) {
    if (!raw.trim()) return {};
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch { throw new ApiError(502, 'The research service sent a malformed progress update. Check for results before trying again.'); }
    if (parsed === null) return {};
    if (typeof parsed !== 'object' || Array.isArray(parsed)) throw new ApiError(502, 'The research service sent an invalid progress update.');
    return parsed;
  }

  async function executeResearchStream(version) {
    const controller = new AbortController();
    state.run.abort = controller;
    let timedOut = false;
    let reader = null;
    const maxTimer = setTimeout(() => { timedOut = true; controller.abort('timeout'); }, STREAM_MAX_MS);
    noteStreamActivity(version);
    try {
      const response = await fetch(`${BACKEND_URL}/api/search/stream`, {
        method: 'POST', credentials: 'include', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify(state.templateId ? { q: state.query, templateId: state.templateId } : { q: state.query })
      });
      if (!response.ok) {
        const raw = await response.text();
        let payload = {};
        try { payload = raw ? JSON.parse(raw) : {}; } catch {}
        if (response.status === 401) { redirectToLogin(); throw new AuthRedirect(); }
        if (response.status === 403) {
          const validSession = await probeSessionAfterForbidden();
          if (!validSession) throw new AuthRedirect();
        }
        if (response.status === 429) { if (version === state.run.version) showLimitState(payload); return; }
        throw new ApiError(response.status, serverMessage(payload, 'The research service could not start this request. Please try again.'), payload);
      }
      if (!response.body?.getReader) throw new ApiError(502, 'Live research updates are not supported by this browser response. Check for results shortly.');
      state.run.status = 'streaming';
      storageSet(queryStorageKey(), { state: 'streaming', requestId: state.run.requestId, jobId: state.run.jobId, at: Date.now() });
      dom.progressMessage.textContent = 'Connected. Researching and qualifying companies…';
      resetRunTracker();

      reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '', eventName = 'message', dataLines = [], dataSize = 0, completed = null;

      const dispatchEvent = () => {
        if (!dataLines.length) { eventName = 'message'; dataSize = 0; return false; }
        const raw = dataLines.join('\n');
        const currentEvent = eventName || 'message';
        eventName = 'message'; dataLines = []; dataSize = 0;
        if (currentEvent === 'job_started' || currentEvent === 'started') {
          const payload = parseStreamEventData(raw);
          const jobId = clampText(payload.jobId, 200);
          if (jobId) {
            state.run.jobId = jobId;
            storageSet(queryStorageKey(), { state: 'streaming', requestId: state.run.requestId, jobId, at: Date.now() });
          }
          dom.progressMessage.textContent = 'Research is running. Qualified companies will appear when the run completes.';
        } else if (currentEvent === 'stage') {
          const payload = parseStreamEventData(raw);
          handleStageEvent(payload);
          return false;
        } else if (currentEvent === 'company') {
          const payload = parseStreamEventData(raw);
          handleCompanyEvent(payload);
          return false;
        } else if (currentEvent === 'research_completed') {
          const payload = parseStreamEventData(raw);
          const expectedJob = state.run.jobId;
          const jobId = clampText(payload.jobId, 200);
          const matchingJob = !expectedJob || !jobId || expectedJob === jobId;
          if (jobId && matchingJob) state.run.jobId = jobId;
          if (payload.usage && matchingJob) renderUsage(payload.usage);
          completed = payload;
          // R2.1 includes the sanitized first delivery page in this authenticated
          // completion event. Render it directly instead of making a completed run
          // depend on a second paginated GET succeeding. Keep GET reconciliation
          // for older backends, omitted companies, and multi-page result sets.
          if (matchingJob && payload.resultReady !== false && Array.isArray(payload.companies)) {
            completed.hasInlineResults = true;
          }
          return true;
        } else if (currentEvent === 'error' || currentEvent === 'failed') {
          const payload = parseStreamEventData(raw);
          const failure = new ApiError(500, serverMessage(payload, 'The research service reported a failure.'), payload);
          failure.serverReported = true;
          throw failure;
        }
        return false;
      };

      const processLine = line => {
        if (line === '') return dispatchEvent();
        if (line.startsWith(':')) { noteStreamActivity(version); return false; }
        const colon = line.indexOf(':');
        const field = colon === -1 ? line : line.slice(0, colon);
        let value = colon === -1 ? '' : line.slice(colon + 1);
        if (value.startsWith(' ')) value = value.slice(1);
        if (field === 'event') eventName = value.slice(0, 100);
        else if (field === 'data') {
          dataSize += value.length;
          if (dataSize > 1000000) throw new ApiError(502, 'A research update was too large to read safely.');
          dataLines.push(value);
        }
        return false;
      };

      const consumeText = (text, final = false) => {
        buffer += text;
        if (buffer.length > 2000000) throw new ApiError(502, 'The research update stream became unreadable.');
        while (buffer) {
          const match = /\r\n|\r|\n/.exec(buffer);
          if (!match) break;
          if (match[0] === '\r' && match.index + 1 === buffer.length && !final) break;
          const line = buffer.slice(0, match.index);
          buffer = buffer.slice(match.index + match[0].length);
          if (processLine(line)) return true;
        }
        if (final && buffer) { const line = buffer; buffer = ''; if (processLine(line)) return true; }
        noteStreamActivity(version);
        return false;
      };

      let finished = false;
      while (!finished) {
        const { value, done } = await reader.read();
        if (done) {
          finished = consumeText(decoder.decode(), true) || (dataLines.length ? dispatchEvent() : false);
          break;
        }
        finished = consumeText(decoder.decode(value, { stream: true }), false);
      }
      if (!finished || !completed) {
        throw new ApiError(0, 'The research connection closed before completion. The run may still be finishing on the server.');
      }
      if (version !== state.run.version || controller.signal.aborted) return;
      state.run.status = 'reconciling'; state.run.metadata = completed;
      if (completed.hasInlineResults) {
        if (completed.companies.length) {
          commitCurrentResults(completed, { fromStream: true, showFeedback: true });
          return;
        }
        if (completed.resultReady === true && completed.deliveryStatus === 'no_results') {
          commitNoResults(completed, { fromStream: true });
          return;
        }
      }
      storageSet(queryStorageKey(), { state: 'awaiting-results', requestId: state.run.requestId, jobId: state.run.jobId, at: Date.now() });
      showProgress('Research complete', 'Loading your qualified companies…');
      dom.stopWaitingBtn.hidden = true;
      await reconcileFreshResults(version, controller.signal);
    } catch (error) {
      if (controller.signal.aborted && ['results-found', 'navigation', 'superseded'].includes(controller.signal.reason)) return;
      if (version !== state.run.version || isAuthRedirect(error)) return;
      handleStreamFailure(error, version, timedOut);
    } finally {
      clearTimeout(maxTimer); clearTimeout(state.run.slowTimer);
      try { await reader?.cancel(); } catch {}
      try { reader?.releaseLock(); } catch {}
      if (state.run.abort === controller) state.run.abort = null;
    }
  }

  function beginDisconnectedRecovery(version, disconnectMessage) {
    const controller = new AbortController();
    state.run.abort = controller;
    state.run.status = 'recovering'; state.run.message = disconnectMessage;
    storageSet(queryStorageKey(), {
      state: 'awaiting-results', requestId: state.run.requestId, jobId: state.run.jobId, at: Date.now()
    });
    showProgress('Research may still be finishing', 'Live updates disconnected. Checking automatically for this job’s delivered companies; no new research has been started.');
    setRunBadge('running', 'Recovering results');
    dom.progressNote.textContent = 'Only read-only checks are being sent. Stop waiting to leave a manual Check for results action.';
    if (state.current.order.length) {
      dom.currentContext.textContent = 'Live updates disconnected. Previously saved companies remain visible while this job is checked.';
      dom.currentContext.hidden = false;
    }
    announce('Live updates disconnected. Checking automatically for delivered companies without starting another search.');
    recoverDisconnectedRun(version, controller);
  }

  async function recoverDisconnectedRun(version, controller) {
    const { signal } = controller;
    const delays = [0, 1000, 2000, 4000, 8000, 15000];
    const deadline = Date.now() + RECOVERY_MAX_MS;
    let attempt = 0, lastError = null;
    try {
      while (version === state.run.version && !signal.aborted && Date.now() <= deadline) {
        const wait = delays[Math.min(attempt, delays.length - 1)];
        if (wait) await delay(Math.min(wait, Math.max(0, deadline - Date.now())), signal);
        if (version !== state.run.version || signal.aborted) return;
        const expectedJob = state.run.jobId;
        try {
          const data = await fetchCurrentData(1, signal, expectedJob);
          if (version !== state.run.version || signal.aborted) return;
          const returnedJob = clampText(data.jobId, 200);
          if (expectedJob && returnedJob !== expectedJob) { attempt++; continue; }
          const pending = data.resultReady === false || data.deliveryStatus === 'processing' || ['queued', 'processing'].includes(data.jobStatus);
          if (!pending && data.companies.length) {
            state.run.jobId = returnedJob || expectedJob;
            commitCurrentResults(data, { fromStream: true, showFeedback: true }); return;
          }
          if (data.resultReady === true) {
            state.run.jobId = returnedJob || expectedJob;
            commitNoResults(data, { fromStream: true }); return;
          }
          lastError = null;
        } catch (error) {
          if (isAbort(error)) throw error;
          if (isAuthRedirect(error)) return;
          lastError = error;
          const retryable = error.status === 0 || error.status === 404 || error.status === 408 || error.status === 429 || error.status >= 500;
          if (!retryable) { error.serverReported = true; throw error; }
        }
        attempt++;
      }
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      setAwaitingResults(
        `${lastError?.message || 'This job has not published a readable result set yet.'} Live updates disconnected; use Check for results rather than starting another run.`,
        'Research may still be finishing'
      );
    } catch (error) {
      if (version !== state.run.version || isAuthRedirect(error)) return;
      if (isAbort(error)) {
        if (['navigation', 'superseded', 'results-found'].includes(signal.reason)) return;
        handleStreamFailure(error, version, false); return;
      }
      error.serverReported = true; handleStreamFailure(error, version, false);
    } finally {
      if (state.run.abort === controller) state.run.abort = null;
    }
  }

  function handleStreamFailure(error, version, timedOut) {
    if (version !== state.run.version || state.redirecting) return;
    const stopped = error?.name === 'AbortError' && !timedOut;
    if (state.run.jobId && !stopped && !timedOut && !error?.serverReported && state.run.status !== 'recovering') {
      hideFeedback(false);
      const disconnectMessage = error?.message || 'The research connection closed before completion.';
      beginDisconnectedRecovery(version, disconnectMessage); return;
    }
    hideProgress(); hideFeedback(false);
    const message = timedOut
      ? 'The live connection timed out. The research may still be completing on the server; check for results before starting again.'
      : stopped
        ? 'Stopped waiting. The research may still finish on the server. Check for results before starting another run.'
        : `${error?.message || 'The research connection failed.'} Check for results before starting another run.`;
    state.run.status = stopped ? 'interrupted' : 'error'; state.run.message = message;
    setRunBadge('error', stopped ? 'Stopped waiting' : 'Research interrupted');
    dom.briefMeta.textContent = 'No automatic retry will be sent';
    storageSet(queryStorageKey(), {
      state: 'needs-recovery', requestId: state.run.requestId, jobId: state.run.jobId, at: Date.now()
    });
    if (state.current.order.length) {
      dom.currentContext.textContent = 'The fresh attempt was interrupted. Previously saved companies are shown below.';
      dom.currentContext.hidden = false;
    }
    state.current.loaded = true;
    showNotice('run-error', {
      type: stopped ? 'info' : 'error', title: stopped ? 'Stopped waiting for live updates' : 'Research was interrupted',
      body: message,
      actions: [
        { label: 'Check for results', kind: 'primary', icon: 'refresh', onClick: () => reconcileManual() },
        { label: 'Start research again', kind: 'secondary', onClick: askStartResearch }
      ], dismissible: true
    });
    renderFeed(state.current); syncFeedControls(state.current);
    announce(message);
  }

  async function reconcileFreshResults(version, signal) {
    const delays = [0, 700, 1400, 2500];
    let lastError = null, lastEmptyData = null, sawMismatch = false;
    for (let index = 0; index < delays.length; index++) {
      if (delays[index]) await delay(delays[index], signal);
      try {
        const data = await fetchCurrentData(1, signal, state.run.jobId);
        if (version !== state.run.version || signal?.aborted) return;
        const returnedJob = clampText(data.jobId, 200);
        const wrongJob = Boolean(state.run.jobId && returnedJob && state.run.jobId !== returnedJob);
        const previousJob = Boolean(returnedJob && state.run.previousJobId && returnedJob === state.run.previousJobId && returnedJob !== state.run.jobId);
        const mismatch = wrongJob || previousJob;
        if (mismatch) { sawMismatch = true; lastEmptyData = null; continue; }
        if (data.resultReady === false || data.deliveryStatus === 'processing' || ['queued', 'processing'].includes(data.jobStatus)) {
          lastEmptyData = null; continue;
        }
        if (data.companies.length) { commitCurrentResults(data, { fromStream: true, showFeedback: true }); return; }
        lastEmptyData = data;
      } catch (error) {
        if (isAbort(error) || isAuthRedirect(error)) return;
        lastError = error;
      }
    }
    if (lastEmptyData && !sawMismatch) { commitNoResults(lastEmptyData, { fromStream: true }); return; }
    if (sawMismatch) {
      setAwaitingResults('The new research finished, but its result set is still being indexed. Check again shortly before starting another run.', 'New results are still being indexed');
      return;
    }
    setAwaitingResults(`${lastError?.message || 'Results could not be loaded yet.'} The research itself completed; use Check for results rather than starting another run.`, 'Research finished, but companies could not be loaded');
  }

  async function reconcileManual() {
    if (!state.authReady || !state.query || state.queryError || state.manualChecking) return;
    state.manualChecking = true;
    const wasActive = isRunActive();
    if (!wasActive) showNotice('manual-check', { type: 'info', title: 'Checking for results…', body: 'Looking for completed companies without starting a new research run.' });
    else { dom.checkResultsBtn.setAttribute('aria-disabled', 'true'); dom.checkResultsBtn.setAttribute('aria-busy', 'true'); }
    dom.refreshBtn.setAttribute('aria-busy', 'true');
    dom.refreshBtn.disabled = document.activeElement !== dom.refreshBtn;
    dom.refreshBtn.setAttribute('aria-disabled', 'true');
    try {
      const record = storageGet(queryStorageKey());
      const recoveryJob = state.run.jobId || clampText(record?.jobId, 200);
      const data = await fetchCurrentData(1, undefined, recoveryJob || null);
      const returnedJob = clampText(data.jobId, 200);
      const recovering = wasActive || ['error', 'interrupted', 'awaiting-results'].includes(state.run.status)
        || ['starting', 'streaming', 'needs-recovery', 'awaiting-results'].includes(record?.state);
      const wrongJob = Boolean(recoveryJob && returnedJob && recoveryJob !== returnedJob);
      const sameAsPrevious = Boolean(recovering && returnedJob && state.run.previousJobId
        && returnedJob === state.run.previousJobId && returnedJob !== recoveryJob);
      const unverifiablePrevious = Boolean(recovering && !returnedJob && !recoveryJob && state.run.previousJobId);
      const mismatch = wrongJob || sameAsPrevious || unverifiablePrevious;
      clearNotice('manual-check');
      if (data.companies.length && !mismatch) {
        if (wasActive) {
          state.run.jobId = returnedJob || state.run.jobId;
          try { state.run.abort?.abort('results-found'); } catch {}
        }
        commitCurrentResults(data, { fromStream: wasActive, showFeedback: wasActive });
        return;
      }
      if (mismatch) {
        showToast(sameAsPrevious || unverifiablePrevious
          ? 'Only the earlier saved result set is available so far. Check again shortly.'
          : 'The new result set is still being indexed. Check again shortly.', 'error');
      } else if (data.resultReady === false || data.deliveryStatus === 'processing' || ['queued', 'processing'].includes(data.jobStatus)) {
        showToast('This research job is still running. No new search was started.');
      } else if (!data.companies.length && data.resultReady === true && data.deliveryStatus === 'no_results') {
        state.run.jobId = returnedJob || recoveryJob || null;
        if (wasActive) { try { state.run.abort?.abort('results-found'); } catch {} }
        commitNoResults(data, { fromStream: wasActive }); return;
      } else if (!data.companies.length && !wasActive && (state.run.status === 'no-results' || storageGet(queryStorageKey())?.state === 'no-results')) {
        commitNoResults(data, { fromStream: false });
      } else {
        showToast(wasActive ? 'No completed results yet. Research is still running.' : 'No saved results found for this exact brief yet.');
        if (!wasActive && !state.current.order.length) renderCurrentEmpty();
      }
    } catch (error) {
      clearNotice('manual-check');
      if (isAuthRedirect(error)) return;
      if (wasActive) showToast(`${error.message} Live research is still running.`, 'error');
      else showNotice('manual-check', {
        type: 'error', title: 'Could not check for results', body: error.message,
        actions: [{ label: 'Try again', kind: 'quiet', icon: 'refresh', onClick: () => reconcileManual() }], dismissible: true
      });
    } finally {
      state.manualChecking = false; dom.checkResultsBtn.disabled = false;
      dom.checkResultsBtn.removeAttribute('aria-disabled'); dom.checkResultsBtn.removeAttribute('aria-busy');
      syncFeedControls(state.current); syncFeedControls(state.history);
    }
  }

  function askStartResearch() {
    if (!state.authReady || !state.query || state.queryError) return;
    if (isRunActive()) { showToast('Research is already running for this brief.'); return; }
    if (state.plan.usage?.totalLeft === 0) { showLimitState({ message: 'You have used all available research credits.' }); return; }
    state.confirmReturnFocus = document.activeElement;
    dom.confirmBrief.textContent = state.query;
    dom.confirmDialog.returnValue = 'cancel';
    document.body.classList.add('dialog-open');
    dom.confirmDialog.showModal();
    dom.confirmCancel.focus();
  }

  async function submitFeedback(event) {
    event.preventDefault();
    if (state.feedbackPending || !state.feedbackJobId) return;
    const checked = dom.feedbackForm.querySelector('input[name="rating"]:checked');
    const rating = Number(checked?.value || 0);
    if (rating < 1 || rating > 5) {
      dom.feedbackMessage.textContent = 'Choose a star rating before sending feedback.';
      dom.feedbackMessage.hidden = false;
      dom.feedbackForm.querySelector('input[name="rating"]')?.focus();
      return;
    }
    const comment = dom.feedbackComment.value.trim();
    if (comment.length > 1000) {
      dom.feedbackMessage.textContent = 'Keep the comment within 1,000 characters.';
      dom.feedbackMessage.hidden = false; dom.feedbackComment.focus(); return;
    }
    state.feedbackPending = true;
    setButtonBusy(dom.feedbackSubmit, true, 'Sending…', 'Send feedback');
    dom.feedbackDismiss.disabled = true; dom.feedbackComment.disabled = true;
    dom.ratingOptions.querySelectorAll('input').forEach(input => { input.disabled = true; });
    dom.feedbackMessage.hidden = true;
    try {
      await apiJson('/api/leads/feedback', {
        method: 'POST', timeout: MUTATION_TIMEOUT_MS,
        body: { jobId: state.feedbackJobId, rating, comment }
      });
      storageSet(FEEDBACK_DISMISS_PREFIX + state.feedbackJobId, { at: Date.now(), rated: true });
      dom.feedbackForm.hidden = true; dom.feedbackThanks.hidden = false; dom.feedbackThanks.focus();
      announce('Thank you. Your feedback has been sent.');
    } catch (error) {
      if (isAuthRedirect(error)) return;
      dom.feedbackMessage.textContent = `${error.message || 'Could not send feedback.'} Your rating and comment are still here.`;
      dom.feedbackMessage.hidden = false; dom.feedbackMessage.focus?.();
    } finally {
      state.feedbackPending = false;
      dom.feedbackDismiss.disabled = false; dom.feedbackComment.disabled = false;
      dom.ratingOptions.querySelectorAll('input').forEach(input => { input.disabled = false; });
      setButtonBusy(dom.feedbackSubmit, false, '', 'Send feedback');
      updateRatingUI(rating);
    }
  }

  function handleTabKeys(event) {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    let target = state.activeView;
    if (event.key === 'Home' || event.key === 'ArrowLeft') target = 'current';
    else if (event.key === 'End' || event.key === 'ArrowRight') target = 'history';
    if (event.key.startsWith('Arrow') && target === state.activeView) target = target === 'current' ? 'history' : 'current';
    activateView(target, { focusTab: true });
  }

  function openPublishModal() {
    if (!state.run.jobId) return;
    const records = selectedRecords();
    if (records.length) {
      const suggested = selectionSummaryText(records);
      dom.publishName.value = suggested.title;
      dom.publishSummary.value = suggested.text;
      dom.publishMode.textContent = `Creating a template from ${records.length} selected ${records.length === 1 ? 'company' : 'companies'}. The targeting criteria (industry, locations, team size) are derived from your selection — the companies themselves are never shared.`;
    } else {
      dom.publishName.value = (state.query || '').slice(0, 100);
      dom.publishSummary.value = (state.query || '').slice(0, 500);
      dom.publishMode.textContent = 'Saving this search’s targeting criteria as a template. Company results are never shared.';
    }
    dom.publishTags.value = '';
    dom.publishPrice.value = '0';
    dom.publishConfirm.checked = false;
    dom.publishForm.hidden = false;
    dom.publishResult.hidden = true;
    dom.publishOverlay.hidden = false;
    dom.publishName.focus();
  }

  function closePublishModal() {
    dom.publishOverlay.hidden = true;
    dom.publishForm.hidden = false;
    dom.publishResult.hidden = true;
  }

  function showPublishResult(template) {
    const status = template && template.status;
    const note = String((template && template.reviewNote) || '').trim();
    dom.publishForm.hidden = true;
    dom.publishResult.hidden = false;
    if (status === 'published') {
      dom.publishResultBadge.textContent = '✓';
      dom.publishResultBadge.className = 'result-badge ok';
      dom.publishResultTitle.textContent = 'Approved — your template is live!';
      dom.publishResultText.textContent = `It is now on Discover.${note ? ` Review note: ${note}` : ''}`;
      dom.publishResultAction.hidden = false;
      dom.publishResultAction.textContent = 'View on Discover';
      dom.publishResultAction.dataset.action = 'discover';
    } else if (status === 'rejected') {
      dom.publishResultBadge.textContent = '✗';
      dom.publishResultBadge.className = 'result-badge bad';
      dom.publishResultTitle.textContent = 'Not approved';
      dom.publishResultText.textContent = note
        ? `Why it was not approved: ${note} You can edit and resubmit from Discover → My published templates.`
        : 'It did not pass marketplace review. You can edit and resubmit from Discover → My published templates.';
      dom.publishResultAction.hidden = false;
      dom.publishResultAction.textContent = 'Edit & resubmit on Discover';
      dom.publishResultAction.dataset.action = 'mine';
    } else {
      dom.publishResultBadge.textContent = '⏳';
      dom.publishResultBadge.className = 'result-badge queue';
      dom.publishResultTitle.textContent = 'Submitted — in review queue';
      dom.publishResultText.textContent = 'Instant AI review was unavailable, so a human will review it shortly. Track it under Discover → My published templates.';
      dom.publishResultAction.hidden = true;
      dom.publishResultAction.dataset.action = '';
    }
  }

  async function submitPublish() {
    const title = dom.publishName.value.trim();
    const summary = dom.publishSummary.value.trim();
    const confirmRights = dom.publishConfirm.checked;
    if (!title || !summary) { showToast('Add a title and short description first.', 'error'); return; }
    if (!confirmRights) { showToast('Please confirm the permissions checkbox.', 'error'); return; }
    const priceRaw = Number(dom.publishPrice.value);
    if (!Number.isInteger(priceRaw) || priceRaw < 0 || priceRaw > 50) {
      showToast('Price must be a whole number from 0 to 50 credits.', 'error');
      return;
    }
    dom.publishSubmit.disabled = true;
    dom.publishSubmit.textContent = 'AI reviewing…';
    try {
      const requestBody = {
        sourceJobId: state.run.jobId,
        title,
        summary,
        tags: dom.publishTags.value.split(',').map((t) => t.trim()).filter(Boolean),
        priceCredits: priceRaw,
        confirmRights: true
      };
      const selection = buildSelectionRows();
      if (selection.length) requestBody.companySelection = selection;
      const res = await fetch(`${BACKEND_URL}/api/templates`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(requestBody)
      });
      const payload = await res.json().catch(() => ({}));
      if (res.status === 401) { redirectToLogin(); return; }
      if (!res.ok) {
        showToast(payload.message || 'Could not submit the template. Please try again.', 'error');
        return;
      }
      showPublishResult(payload.template || {});
    } catch {
      showToast('Network problem while submitting. Please try again.', 'error');
    } finally {
      dom.publishSubmit.disabled = false;
      dom.publishSubmit.textContent = 'Submit for review';
    }
  }

  // ── Outreach composer (Pass 1 · Feature 3) — self-contained ──
  (() => {
    const dlg = document.getElementById('composerDialog');
    if (!dlg) return;
    const ID_RE = /^[A-Za-z0-9_.@-]{1,160}$/;
    const g = (id) => document.getElementById(id);
    const statusEl = g('composerStatus'), resultsEl = g('composerResults');
    const submitBtn = g('composerSubmitBtn'), cancelBtn = g('composerCancelBtn');
    const goalSel = g('composerGoal'), toneSel = g('composerTone');
    const senderInput = g('composerSender'), companyInput = g('composerCompany');
    const aiBox = g('composerAi'), aiLabel = g('composerAiLabel');
    const openBtn = g('draftOutreachBtn');
    let lastIds = [];
    const toast = (m) => { try { if (typeof showToast === 'function') showToast(m); else if (typeof announce === 'function') announce(m); } catch (_) {} };
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    function requestScope() {
            try {
        const recs = selectedRecords();
        const jobId = String((recs[0] && recs[0].jobId) || (state.run && state.run.jobId) || '');
        return { scope: 'lead', jobId: ID_RE.test(jobId) ? jobId : '', ids: lastIds };
      } catch (_) { return { scope: 'lead', jobId: '', ids: lastIds }; }
    }

    function collectIds() {
            try {
        return selectedRecords()
          .map((r) => { const d = (r && r.d) || {}; return String(d._id || d.companyDomain || d.companyName || ''); })
          .filter((id) => id && ID_RE.test(id));
      } catch (_) { return []; }
    }

    function priceLabel() {
      const count = lastIds.length;
      const credits = aiBox.checked ? Math.ceil(count / 10) : 0;
      aiLabel.textContent = aiBox.checked
        ? `AI polish \u2014 ${credits} credit${credits === 1 ? '' : 's'} for ${count} ${count === 1 ? 'email' : 'emails'}`
        : 'AI polish (off) — free template drafts';
      submitBtn.textContent = credits > 0 ? `Generate · ${credits} credit${credits === 1 ? '' : 's'}` : 'Generate drafts (free)';
    }

    function setStatus(msg, ok) {
      statusEl.hidden = !msg;
      statusEl.textContent = msg || '';
      statusEl.className = 'composer-status ' + (ok ? 'is-status' : 'is-error');
    }

    function openComposer() {
      lastIds = collectIds();
      if (!lastIds.length) { toast('Select companies first.'); return; }
      const scope = requestScope();
      if (scope && scope.scope === 'lead' && !scope.jobId) {
        toast('No research job is attached to this view yet.'); return;
      }
      resultsEl.hidden = true;
      resultsEl.innerHTML = '';
      setStatus('');
      priceLabel();
      if (typeof dlg.showModal === 'function') dlg.showModal();
    }

    async function submitComposer() {
      const count = lastIds.length;
      if (!count) return;
      const wantAi = aiBox.checked;
      submitBtn.disabled = true;
      setStatus('Writing your drafts…', true);
      try {
        const body = Object.assign(requestScope(), {
          goal: goalSel.value, tone: toneSel.value,
          senderName: senderInput.value.trim().slice(0, 80),
          senderCompany: companyInput.value.trim().slice(0, 80),
          ai: wantAi
        });
        const res = await fetch(`${BACKEND_URL}/api/outreach/drafts`, {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(body)
        });
        const payload = await res.json().catch(() => ({}));
        if (res.status === 401) { if (typeof redirectToLogin === 'function') redirectToLogin(); return; }
        if (!res.ok) {
          if (res.status === 402) { try { if (typeof loadPlan === 'function') loadPlan(); } catch (_) {} }
          setStatus(payload.message || 'Could not generate drafts. Please try again.');
          return;
        }
        setStatus(`Drafts ready${payload.cost ? ` — ${payload.cost} credit${payload.cost === 1 ? '' : 's'} charged` : ' (free)'}.`, true);
        renderDrafts(payload);
      } catch (_) {
        setStatus('Network problem while generating drafts. Please try again.');
      } finally {
        submitBtn.disabled = false;
      }
    }

    function currentDrafts() {
      return [...resultsEl.querySelectorAll('.draft-card')].map((card) => ({
        company: card.dataset.company || '',
        name: card.dataset.name || '',
        email: card.dataset.email || '',
        subject: (card.querySelector('.draft-subject') || {}).value || '',
        body: (card.querySelector('.draft-body') || {}).value || ''
      }));
    }

    function renderDrafts(payload) {
      resultsEl.hidden = false;
      const warn = payload.aiFallback ? '<p class="composer-fallback">AI polish was unavailable — showing free template drafts. No credits were charged.</p>' : '';
      const cards = payload.drafts.map((d, i) => `
        <article class="draft-card" data-company="${esc(d.company || '')}" data-name="${esc((d.to && d.to.name) || '')}" data-email="${esc((d.to && d.to.email) || '')}">
          <header><strong>${esc(d.company || '')}</strong>
            <span class="draft-micro">${esc((d.to && d.to.name) || 'Unknown contact')}${d.role ? ' · ' + esc(d.role) : ''}${d.to && d.to.email ? ' · ' + esc(d.to.email) : ''}${d.polished ? ' · AI polished' : ''}</span></header>
          <label class="composer-label">Subject</label>
          <input class="draft-subject" type="text" value="${esc(d.subject || '')}">
          <label class="composer-label">Body</label>
          <textarea class="draft-body" rows="9">${esc(d.body || '')}</textarea>
          <button class="btn btn-quiet btn-compact draft-copy" type="button" data-i="${i}">Copy</button>
        </article>`).join('');
      resultsEl.innerHTML = `${warn}<div class="draft-grid">${cards}</div>
        <div class="composer-actions">
          <button class="btn btn-secondary btn-compact" type="button" id="draftsCsvBtn">Export drafts CSV</button>
          <button class="btn btn-primary btn-compact" type="button" id="draftsDoneBtn">Done</button>
        </div>`;
      resultsEl.querySelectorAll('.draft-copy').forEach((b) => b.addEventListener('click', () => {
        const d = currentDrafts()[Number(b.dataset.i)] || {};
        const text = `Subject: ${d.subject}\n\n${d.body}`;
        (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
          .then(() => toast('Draft copied.')).catch(() => toast('Copy failed — select the text manually.'));
      }));
      g('draftsCsvBtn').addEventListener('click', () => {
        const rows = [['email', 'subject', 'body', 'company']].concat(currentDrafts().map((d) => [d.email, d.subject, d.body, d.company]));
        const csv = rows.map((r) => r.map((v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
        const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'outreach-drafts.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast('Drafts exported.');
      });
      g('draftsDoneBtn').addEventListener('click', () => dlg.close());
      resultsEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    if (openBtn) openBtn.addEventListener('click', openComposer);
    submitBtn.addEventListener('click', submitComposer);
    cancelBtn.addEventListener('click', () => dlg.close());
    aiBox.addEventListener('change', priceLabel);

    window.addEventListener('skyline-cmd', (e) => {
      const id = e && e.detail && e.detail.id;
      if (id === 'draft-outreach') openComposer();
      else if (id === 'select-all') { const b = document.getElementById('selectVisibleBtn'); if (b) b.click(); }
      else if (id === 'clear-selection') { const b = document.getElementById('clearSelectionBtn'); if (b && !b.disabled) b.click(); }
      else if (id === 'report') { const b = document.getElementById('generateReportBtn'); if (b && !b.disabled) b.click(); }
    });
  })();

  function bindEvents() {
    dom.bootRetry.addEventListener('click', boot);
    dom.planError.addEventListener('click', loadPlan);
    dom.copyBriefBtn.addEventListener('click', copyCurrentBrief);
    dom.saveTemplateBtn.addEventListener('click', openPublishModal);
    dom.createTemplateBtn.addEventListener('click', openPublishModal);
    dom.clearSelectionBtn.addEventListener('click', clearSelection);
    dom.publishResultClose.addEventListener('click', closePublishModal);
    dom.publishResultAction.addEventListener('click', () => {
      window.location.href = dom.publishResultAction.dataset.action === 'mine' ? 'Discover.html?tab=mine' : 'Discover.html';
    });
    dom.publishCancel.addEventListener('click', closePublishModal);
    dom.publishSubmit.addEventListener('click', submitPublish);
    dom.publishOverlay.addEventListener('click', (e) => { if (e.target === dom.publishOverlay) closePublishModal(); });
    dom.briefToggle.addEventListener('click', () => {
      const expanded = dom.briefToggle.getAttribute('aria-expanded') === 'true';
      dom.briefText.classList.toggle('is-clamped', expanded);
      dom.briefToggle.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      dom.briefToggle.textContent = expanded ? 'Show full brief' : 'Show less';
    });
    let toastFrame = 0;
    const repositionToast = () => {
      if (toastFrame || !dom.toastHost.children.length) return;
      toastFrame = requestAnimationFrame(() => { toastFrame = 0; positionToastHost(); });
    };
    window.addEventListener('resize', () => { updateBriefToggle(); repositionToast(); });
    document.addEventListener('focusin', repositionToast);
    dom.main.addEventListener('scroll', repositionToast, { passive: true });
    dom.companyDialogBody.addEventListener('scroll', repositionToast, { passive: true });

    dom.currentTab.addEventListener('click', () => activateView('current'));
    dom.historyTab.addEventListener('click', () => activateView('history'));
    dom.currentTab.addEventListener('keydown', handleTabKeys);
    dom.historyTab.addEventListener('keydown', handleTabKeys);
    dom.refreshBtn.addEventListener('click', refreshActiveView);
    dom.historyRefreshBtn.addEventListener('click', refreshActiveView);
    dom.currentLoadMore.addEventListener('click', () => loadCurrentPage(state.current.page + 1, { replace: false }));
    dom.historyLoadMore.addEventListener('click', () => loadHistoryPage(state.history.page + 1, { replace: false }));
    dom.stopWaitingBtn.addEventListener('click', () => { try { state.run.abort?.abort('user'); } catch {} });
    dom.checkResultsBtn.addEventListener('click', reconcileManual);

    dom.companyDialogClose.addEventListener('click', closeCompanyDialog);
    dom.companyDialog.addEventListener('keydown', event => trapDialogTab(dom.companyDialog, event));
    dom.confirmDialog.addEventListener('keydown', event => trapDialogTab(dom.confirmDialog, event));
    dom.companyDialog.addEventListener('cancel', event => { event.preventDefault(); closeCompanyDialog(); });
    dom.companyDialog.addEventListener('close', cleanupCompanyDialog);
    dom.companyDialog.addEventListener('click', event => {
      if (event.target !== dom.companyDialog) return;
      const rect = dom.companyDialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeCompanyDialog();
    });
    dom.confirmDialog.addEventListener('cancel', () => { dom.confirmDialog.returnValue = 'cancel'; });
    dom.confirmDialog.addEventListener('close', () => {
      const confirmed = dom.confirmDialog.returnValue === 'confirm';
      restoreToastHost();
      if (!dom.companyDialog.open) document.body.classList.remove('dialog-open');
      const returnTarget = state.confirmReturnFocus; state.confirmReturnFocus = null;
      if (confirmed) {
        startResearch({ fromConfirmation: true });
        requestAnimationFrame(() => (dom.progressCard.hidden ? dom.currentTab : dom.stopWaitingBtn).focus());
      } else if (returnTarget?.isConnected) returnTarget.focus();
    });

    dom.ratingOptions.addEventListener('change', event => {
      if (event.target.matches('input[name="rating"]')) { updateRatingUI(event.target.value); dom.feedbackMessage.hidden = true; }
    });
    dom.feedbackComment.addEventListener('input', () => {
      dom.feedbackCounter.textContent = `${dom.feedbackComment.value.length.toLocaleString()} / 1,000`;
      dom.feedbackMessage.hidden = true;
    });
    dom.feedbackForm.addEventListener('submit', submitFeedback);
    dom.feedbackDismiss.addEventListener('click', () => { hideFeedback(true); announce('Feedback dismissed.'); });

    window.addEventListener('pagehide', event => {
      if (event.persisted) { try { state.run.abort?.abort('pagehide'); } catch {} }
      else { abortAllRequests(); clearRunTimers(); }
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted && state.authReady) { renderFeed(state.current); syncFeedControls(state.current); syncFeedControls(state.history); }
    });
  }

  consumeInitialUrl();
  bindEvents();
  boot();
})();
