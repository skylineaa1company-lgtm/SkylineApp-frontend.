(() => {
  'use strict';

  const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';
  const PAGE_SIZE = 10;
  const MAX_REPORT_SELECTION = 50;
  const LEGACY_WHITE_LABEL_COST = 5;
  const API_TIMEOUT_MS = 10000;
  const MUTATION_TIMEOUT_MS = 15000;
  const REPORT_TIMEOUT_MS = 90000;
  const MAX_JSON_CHARS = 8 * 1024 * 1024;
  const MAX_PDF_BYTES = 30 * 1024 * 1024;
  const $ = id => document.getElementById(id);
  const dom = {};
  [
    'main-content','bootContainer','bootPanel','bootSpinner','bootTitle','bootMessage','bootActions','bootRetry','appContent',
    'usageBadge','planLoading','planPill','planName','planError','searchInput','clearSearchBtn','sortSelect','filterBtn','filterCount',
    'refreshBtn','activeFilters','savedCountSummary','listContext','noticeHost','selectionBar','selectionCount','selectionHint',
    'selectVisibleBtn','selectMatchesBtn','clearSelectionBtn','bulkRemoveBtn','generateReportBtn','createTemplateBtn','savedList','pagination','paginationCounter','loadMoreBtn',
    'publishOverlay','publishName','publishSummary','publishTags','publishPrice','publishConfirm','publishCancel','publishSubmit','publishMode',
    'publishForm','publishResult','publishResultBadge','publishResultTitle','publishResultText','publishResultClose','publishResultAction',
    'companyDialog','companyDialogTitle','companyDialogAvatar','companyDialogDomain','companyDialogBody','companyDialogClose','companyDialogRemove','companyDialogVisit',
    'filterDialog','filterForm','filterDialogTitle','filterDialogBody','filterCloseBtn','filterCancelBtn','filterResetBtn','filterApplyBtn',
    'filterIndustry','filterCountry','filterCity','filterSize','filterDate','filterHasEmail','filterHasPhone','filterHasDm','filterFreshness','filterMatchCount',
    'reportDialog','reportForm','reportDialogTitle','reportDialogBody','reportSummary','reportCloseBtn','reportCancelBtn','reportSubmitBtn',
    'reportPlanNote','standardOption','whiteLabelOption','standardDescription','whiteLabelDescription','reportSelectedCount','reportCompanyList',
    'brandingSection','customAgencyName','customColor','logoInput','logoPickerText','logoPreviewContainer','logoPreview','logoFileName','logoFileMeta',
    'confirmDialog','confirmDialogTitle','confirmDialogBody','confirmCancelBtn','confirmAcceptBtn','removeLogoBtn','reportRetryWrap','reportRetryConfirm','reportCostNote','reportStatus','toastHost','liveStatus'
  ].forEach(id => { dom[id.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = $(id); });
  dom.main = $('main-content');

  class ApiError extends Error {
    constructor(status, message, payload = null) { super(message || 'Request failed'); this.name = 'ApiError'; this.status = status || 0; this.payload = payload; }
  }
  class AuthRedirect extends Error { constructor() { super('Authentication required'); this.name = 'AuthRedirect'; } }

  function defaultFilters() { return { industry: '', country: '', city: '', size: '', date: '', freshness: '', hasEmail: false, hasPhone: false, hasDm: false }; }
  const state = {
    authReady: false, booting: false, redirecting: false,
    records: [], loadStatus: 'idle', loadError: '', invalidCount: 0, duplicateCount: 0,
    savedVersion: 0, savedController: null, lastLoadedAt: 0, backgroundRefreshing: false,
    search: '', sort: 'recent', filters: defaultFilters(), visibleCount: PAGE_SIZE,
    selected: new Set(), notices: new Map(),
    plan: { status: 'loading', tier: null, usage: null, reportBalance: null, pricing: null, version: 0, loading: false },
    mutations: new Map(), mutationCount: 0,
    activeDialog: null, dialogReturnFocus: null, correctionAbort: null,
    filterReturnFocus: null, filterDraft: null,
    report: { returnFocus: null, ids: [], pending: false, controller: null, version: 0, logo: null, logoToken: 0, uncertain: false, success: false, pdfBlob: null, filename: '' },
    toastDismiss: null, refreshAfterDialog: false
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
    inbox: '<path d="M4 4h16l2 12h-6l-2 3h-4l-2-3H2z"/><path d="M2 16h6M16 16h6"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/>',
    filter: '<path d="M4 5h16l-6 7v5l-4 2v-7z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 15v5h16v-5"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 20h16"/>'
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
    if (options.attrs) for (const [key, value] of Object.entries(options.attrs)) {
      if (value !== null && value !== undefined && value !== false) node.setAttribute(key, value === true ? '' : String(value));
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
    const string = String(value); let hash = 2166136261 >>> 0;
    for (let i = 0; i < string.length; i++) { hash ^= string.charCodeAt(i); hash = Math.imul(hash, 16777619) >>> 0; }
    return hash.toString(16).padStart(8, '0');
  }
  function announce(message) {
    dom.liveStatus.textContent = '';
    requestAnimationFrame(() => { dom.liveStatus.textContent = String(message || ''); });
  }
  function anyDialogOpen() { return dom.companyDialog.open || dom.filterDialog.open || dom.reportDialog.open || dom.confirmDialog.open; }
  function dialogFocusAlreadyMoved(dialog) {
    const active = document.activeElement;
    // Native close restores focus before the queued close event; never overwrite a newer target.
    return Boolean(active?.isConnected && active !== document.body && active !== document.documentElement && active !== dom.main && !dialog.contains(active));
  }
  function syncDialogOpenClass() { document.body.classList.toggle('dialog-open', anyDialogOpen()); }
  function topLayerHost() {
    if (dom.reportDialog.open) return dom.reportDialog;
    if (dom.filterDialog.open) return dom.filterDialog;
    if (dom.companyDialog.open) return dom.companyDialog;
    if (dom.confirmDialog?.open) return dom.confirmDialog;
    return document.body;
  }
  function restoreToastHost() {
    const host = topLayerHost();
    if (dom.toastHost.parentElement !== host) host.append(dom.toastHost);
    if (dom.toastHost.children.length) positionToastHost();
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
      : parent === dom.filterDialog ? dom.filterDialogBody
      : parent === dom.reportDialog ? dom.reportDialogBody
      : parent === dom.confirmDialog ? dom.confirmDialog : dom.main;
    const bounds = scrollport.getBoundingClientRect();
    const top = Math.max(12, bounds.top + 12), bottom = Math.max(12, innerHeight - bounds.bottom + 12);
    const protectedRects = [...new Set([origin, document.activeElement])]
      .filter(node => node && node.isConnected && !host.contains(node) && typeof node.getBoundingClientRect === 'function')
      .map(node => node.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0 && rect.bottom > bounds.top && rect.top < bounds.bottom);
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
  function clearToastTimer() { if (state.toastDismiss) { clearTimeout(state.toastDismiss); state.toastDismiss = null; } }
  function showToast(message, typeOrOptions = 'success', originArg = null) {
    const options = typeof typeOrOptions === 'object' && typeOrOptions !== null ? typeOrOptions : { type: typeOrOptions, origin: originArg };
    const text = clampText(message, 300), type = options.type === 'error' ? 'error' : 'success';
    if (!text) return null;
    clearToastTimer();
    if (dom.toastHost.contains(document.activeElement)) (options.origin?.isConnected ? options.origin : dom.main).focus();
    topLayerHost().append(dom.toastHost);
    dom.toastHost.replaceChildren();
    const toast = el('div', { className: `toast is-${type}${options.action ? ' has-action' : ''}`, attrs: { role: type === 'error' ? 'alert' : 'status' } },
      icon(type === 'error' ? 'alert' : 'check', 18), el('span', { className: 'toast-message', text }));
    if (options.action && typeof options.action.onClick === 'function') {
      const actionLabel = clampText(options.action.label, 40) || 'Undo';
      const action = el('button', { className: 'toast-action', text: actionLabel, attrs: { type: 'button', ...(actionLabel === 'Undo' ? { 'aria-keyshortcuts': 'Control+Z Meta+Z', title: 'Undo (Ctrl/Cmd+Z)' } : {}) } });
      action.addEventListener('click', () => { clearToastTimer(); options.action.onClick(); });
      toast.append(action); toast.style.pointerEvents = 'auto';
    }
    dom.toastHost.append(toast); positionToastHost(options.origin || null);
    const dismiss = () => {
      if (!toast.isConnected) return;
      if (toast.contains(document.activeElement)) (options.origin?.isConnected ? options.origin : dom.main).focus();
      toast.classList.remove('is-visible'); setTimeout(() => toast.remove(), 220);
    };
    const schedule = () => { clearToastTimer(); state.toastDismiss = setTimeout(dismiss, options.duration || (options.action ? 9000 : 3600)); };
    toast.addEventListener('mouseenter', clearToastTimer); toast.addEventListener('mouseleave', schedule);
    toast.addEventListener('focusin', clearToastTimer);
    toast.addEventListener('focusout', () => setTimeout(() => { if (!toast.contains(document.activeElement)) schedule(); }, 0));
    requestAnimationFrame(() => toast.classList.add('is-visible')); schedule();
    return { toast, dismiss };
  }

  async function copyText(text) {
    const value = String(text || ''); if (!value) return false;
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(value); return true; } } catch {}
    const priorFocus = document.activeElement, host = topLayerHost();
    const area = el('textarea', { attrs: { readonly: true, 'aria-hidden': 'true' } });
    try {
      area.value = value; area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      host.append(area); area.focus(); area.select();
      return document.execCommand('copy');
    } catch { return false; }
    finally { area.remove(); if (priorFocus?.isConnected) priorFocus.focus(); }
  }
  function copyButton(text, label) {
    const button = el('button', { className: 'copy-mini', attrs: { type: 'button', 'aria-label': label, title: label } }, icon('copy', 15));
    button.addEventListener('click', async () => {
      const copied = await copyText(text);
      showToast(copied ? 'Copied to clipboard.' : 'Could not copy automatically. Select the text to copy it.', copied ? 'success' : 'error', button);
    });
    return button;
  }
  function externalLink(info, label, className = '') {
    return el('a', { className, text: label || info.domain, attrs: { href: info.href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${label || info.domain} (opens in a new tab)` } });
  }

  function createRequestControl(timeoutMs, externalSignal) {
    const controller = new AbortController(); let timedOut = false;
    const onAbort = () => controller.abort(externalSignal?.reason);
    if (externalSignal) { if (externalSignal.aborted) onAbort(); else externalSignal.addEventListener('abort', onAbort, { once: true }); }
    const timer = setTimeout(() => { timedOut = true; controller.abort('timeout'); }, timeoutMs);
    return { controller, isTimedOut: () => timedOut, cleanup() { clearTimeout(timer); if (externalSignal) externalSignal.removeEventListener('abort', onAbort); } };
  }
  function serverMessage(payload, fallback) {
    if (!payload || typeof payload !== 'object') return fallback;
    const candidate = typeof payload.error === 'string' ? payload.error : typeof payload.message === 'string' ? payload.message : '';
    return candidate.trim() ? candidate.trim().slice(0, 500) : fallback;
  }
  function abortAllRequests() {
    try { state.savedController?.abort('navigation'); } catch {}
    try { state.correctionAbort?.abort('navigation'); } catch {}
    try { state.report.controller?.abort('navigation'); } catch {}
  }
  function redirectToLogin() {
    if (state.redirecting) return;
    state.redirecting = true; abortAllRequests();
    const returnPath = `${location.pathname}${location.search}`;
    const next = returnPath.length <= 1800 ? `?next=${encodeURIComponent(returnPath)}` : '?next=%2FSaved.html';
    location.href = `Login.html${next}`;
  }
  function requestFailure(error, control) {
    if (error instanceof AuthRedirect || error instanceof ApiError) return error;
    if (error?.name === 'AbortError') {
      if (control.isTimedOut()) return new ApiError(408, 'The request took too long. Check your connection and try again.');
      return error;
    }
    return new ApiError(0, 'Could not reach Skyline. Check your connection and try again.');
  }
  async function errorPayload(response) {
    try {
      const raw = (await response.text()).slice(0, 100000);
      try { return JSON.parse(raw); } catch { return { message: raw.slice(0, 300) }; }
    } catch { return null; }
  }
  async function apiJson(path, options = {}) {
    const { method = 'GET', body, signal, timeout = API_TIMEOUT_MS } = options;
    const control = createRequestControl(timeout, signal);
    try {
      const headers = { Accept: 'application/json' }; if (body !== undefined) headers['Content-Type'] = 'application/json';
      const response = await fetch(`${BACKEND_URL}${path}`, { method, headers, credentials: 'include', signal: control.controller.signal, body: body === undefined ? undefined : JSON.stringify(body) });
      if (response.status === 401) { redirectToLogin(); throw new AuthRedirect(); }
      const length = Number(response.headers.get('content-length') || 0);
      if (response.ok && length > MAX_JSON_CHARS) throw new ApiError(502, 'The saved company response is too large to display safely. Please contact support.');
      const raw = await response.text();
      if (response.ok && raw.length > MAX_JSON_CHARS) throw new ApiError(502, 'The saved company response is too large to display safely. Please contact support.');
      let payload = null;
      if (raw) { try { payload = JSON.parse(raw); } catch { if (response.ok) throw new ApiError(502, 'The server returned an unreadable response. Please try again.'); } }
      if (!response.ok) {
        const fallback = response.status === 403 ? 'Your current plan or permissions do not allow this action.'
          : response.status >= 500 ? 'The server could not complete that request. Please try again.' : 'That action could not be completed.';
        throw new ApiError(response.status, serverMessage(payload, fallback), payload);
      }
      return { data: payload, response, raw };
    } catch (error) { throw requestFailure(error, control); }
    finally { control.cleanup(); }
  }
  function safeDownloadName(header) {
    const value = clampText(header, 300);
    const utf = /filename\*=UTF-8''([^;]+)/i.exec(value), plain = /filename="?([^";]+)"?/i.exec(value);
    let name = '';
    if (utf) { try { name = decodeURIComponent(utf[1]); } catch {} }
    if (!name && plain) name = plain[1];
    name = name.replace(/[^A-Za-z0-9._ -]/g, '').replace(/^\.+/, '').trim().slice(0, 120);
    if (!name) name = `Skyline_Report_${new Date().toISOString().slice(0, 10)}.pdf`;
    return name.toLowerCase().endsWith('.pdf') ? name : `${name}.pdf`;
  }
  async function apiPdf(path, { body, signal } = {}) {
    const control = createRequestControl(REPORT_TIMEOUT_MS, signal);
    try {
      const response = await fetch(`${BACKEND_URL}${path}`, { method: 'POST', headers: { Accept: 'application/pdf, application/json', 'Content-Type': 'application/json' }, credentials: 'include', signal: control.controller.signal, body: JSON.stringify(body) });
      if (response.status === 401) { redirectToLogin(); throw new AuthRedirect(); }
      if (!response.ok) {
        const payload = await errorPayload(response);
        const fallback = response.status === 402 ? 'The server could not approve this report under your current plan or credit balance.'
          : response.status === 403 ? 'Your current plan or permissions do not allow this report.' : 'The report could not be generated. Please try again.';
        throw new ApiError(response.status, serverMessage(payload, fallback), payload);
      }
      const type = (response.headers.get('content-type') || '').toLowerCase();
      if (!type.includes('application/pdf') && !type.includes('application/octet-stream')) throw new ApiError(502, 'The server did not return a PDF. No file was downloaded.');
      const length = Number(response.headers.get('content-length') || 0);
      if (length > MAX_PDF_BYTES) throw new ApiError(502, 'The generated PDF is too large to download safely.');
      const blob = await response.blob();
      if (!blob.size || blob.size > MAX_PDF_BYTES) throw new ApiError(502, 'The generated PDF was empty or too large.');
      const signature = await blob.slice(0, 5).text();
      if (signature !== '%PDF-') throw new ApiError(502, 'The server returned an invalid PDF file. No file was downloaded.');
      return { blob, filename: safeDownloadName(response.headers.get('content-disposition')), remaining: asCount(response.headers.get('x-credits-remaining'), null) };
    } catch (error) { throw requestFailure(error, control); }
    finally { control.cleanup(); }
  }
  function isAbort(error) { return error?.name === 'AbortError'; }
  function isAuthRedirect(error) { return error instanceof AuthRedirect || state.redirecting; }
  function setButtonBusy(button, busy, busyLabel, idleLabel) {
    if (!button) return;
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
      employeeRange: firstText(c.employeeCountRange, c.companySize, c.size, mv('employee_count_range')),
      foundedYear: firstText(c.foundedYear, mv('founded_year')),
      dmLinkedin: safeHttpUrl(firstText(c.decisionMakerLinkedin, mv('decision_maker_linkedin')), { allowBare: true, company: true }),
      businessType: firstText(c.businessType, ev('business_type')),
      metaDescription: firstText(c.metaDescription, ev('meta_description')),
      twitterHandle: firstText(c.twitterHandle, ev('twitter_handle')),
      language: firstText(c.language, ev('language')),
      originalQuery: firstText(c.searchQuery, c.query, c.search_query, c.searchQueryMatched, ev('search_query_matched')),
      savedAt: firstText(c.savedAt, c.saved_at, c.createdAt, c.created_at),
      currentValues: null
    };
    d.currentValues = {
      companyName: d.name, industry: d.industry, location: d.location, officialWebsite: d.websiteRaw,
      email: d.emailRaw, phoneNumber: d.phone?.display || '', other: '', city: d.city, country: d.country,
      serviceLines: d.serviceLines.join(', '), keyClients: d.keyClients.map(item => item.name).join(', '),
      growthSignal: d.growthSignal ? firstText(d.growthSignal.summary, JSON.stringify(d.growthSignal).slice(0, 4000)) : '',
      decisionMakerName: d.dmName, decisionMakerTitle: d.dmTitle, decisionMakerSeniority: d.dmSeniority,
      decisionMakerProfileUrl: d.dmProfileRaw, outreachAngle: d.outreachAngle,
      companyInformation: d.companyInformation, employeeCountRange: d.employeeRange,
      metaDescription: d.metaDescription, twitterHandle: d.twitterHandle, language: d.language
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

  function parseTimestamp(value) {
    const raw = clampText(value, 80);
    if (!raw) return null;
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    let time;
    if (dateOnly) {
      const year = Number(dateOnly[1]), month = Number(dateOnly[2]), day = Number(dateOnly[3]);
      const date = new Date(Date.UTC(year, month - 1, day));
      if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
      time = date.getTime();
    } else time = Date.parse(raw);
    if (!Number.isFinite(time)) return null;
    const year = new Date(time).getUTCFullYear();
    return year >= 1900 && year <= 2100 ? time : null;
  }

  function teamSizeGroup(value) {
    const raw = clampText(value, 120).toLowerCase();
    if (!raw) return 'Unknown';
    if (raw.includes('startup')) return 'Startup';
    const cleaned = raw.replace(/[,\s]/g, '');
    const range = cleaned.match(/(\d+)(?:-|–|—|to)(\d+)/);
    const number = range ? Number(range[2]) : (() => { const match = cleaned.match(/\d+/); return match ? Number(match[0]) : NaN; })();
    if (Number.isSafeInteger(number) && number > 0) {
      if (number <= 10) return 'Micro';
      if (number <= 50) return 'Small';
      if (number <= 250) return 'Medium';
      if (number <= 1000) return 'Large';
      return 'Enterprise';
    }
    for (const label of ['micro', 'small', 'medium', 'large', 'enterprise']) if (raw.includes(label)) return label[0].toUpperCase() + label.slice(1);
    return 'Unknown';
  }
  function teamSizeText(value) {
    const raw = clampText(value, 120), group = teamSizeGroup(raw);
    if (!raw) return '';
    if (group === 'Startup') return 'Startup · team size unconfirmed';
    if (/\d/.test(raw)) return `${raw} employees`;
    const ranges = { Micro: '1–10', Small: '11–50', Medium: '51–250', Large: '251–1,000', Enterprise: '1,001+' };
    return ranges[group] ? `${group} · ${ranges[group]} employees (estimated)` : raw;
  }
  function safeResultsHref(query) {
    const q = clampText(query, 4001);
    if (!q || q.length > 4000 || encodeURIComponent(q).length > 11500) return null;
    const href = `Results.html?q=${encodeURIComponent(q)}`;
    return href.length <= 12000 ? href : null;
  }

  function canonicalCompanyJson(value) {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return `[${value.map(canonicalCompanyJson).join(',')}]`;
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalCompanyJson(value[key])}`).join(',')}}`;
  }

  function makeSavedRecords(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !Array.isArray(payload.companies)) {
      throw new ApiError(502, 'The server returned an invalid saved company list. Please try again.');
    }
    const records = [], stableSeen = new Map(), keys = new Set();
    let rejected = 0, conflicts = 0;
    payload.companies.forEach((company, originalIndex) => {
      if (!company || typeof company !== 'object' || Array.isArray(company)) { rejected++; return; }
      const record = makeRecord(company);
      record.originalIndex = originalIndex; record.canMutate = record.stable; record.identityIssue = record.stable ? '' : 'Missing saved ID';
      record.d.savedTime = parseTimestamp(record.d.savedAt);
      if (record.d.savedTime === null) record.d.savedAt = '';
      record.d.verifiedTime = parseTimestamp(record.d.lastVerified);
      record.d.sizeGroup = teamSizeGroup(record.d.employeeRange);
      record.d.teamSizeText = teamSizeText(record.d.employeeRange);
      if (record.stable && stableSeen.has(record.apiId)) {
        const existing = stableSeen.get(record.apiId);
        if (canonicalCompanyJson(existing.company) === canonicalCompanyJson(record.company)) {
          if (!existing.identityIssue) {
            record.key = existing.key; record.canMutate = true; record.identityIssue = '';
            records[existing._position] = record; stableSeen.set(record.apiId, record);
          }
          return;
        }
        conflicts++;
        existing.canMutate = false; existing.identityIssue = 'Duplicate saved ID';
        record.canMutate = false; record.identityIssue = 'Duplicate saved ID';
        record.key = `${record.key}:conflict:${fnv1a(record.fingerprint)}`;
      }
      const baseKey = record.key; let suffix = 2;
      while (keys.has(record.key)) record.key = `${baseKey}:${suffix++}`;
      keys.add(record.key); record._position = records.length; records.push(record);
      if (record.stable && !stableSeen.has(record.apiId)) stableSeen.set(record.apiId, record);
    });
    records.forEach(record => { delete record._position; });
    return { records, rejected, conflicts };
  }

  function explicitReportBalance(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const candidates = [
      [data, 'credits'], [data, 'creditBalance'], [data, 'remainingCredits'], [data, 'balance'],
      [data.usage, 'totalRemaining'], [data.usage, 'remaining']
    ];
    for (const [object, key] of candidates) {
      if (object && typeof object === 'object' && Object.prototype.hasOwnProperty.call(object, key)) {
        const value = asCount(object[key], null);
        return value === null ? null : { totalLeft: value, explicitOnly: true };
      }
    }
    return null;
  }
  function readReportPricing(data) {
    const source = data?.reportPricing && typeof data.reportPricing === 'object' ? data.reportPricing
      : data?.reports && typeof data.reports === 'object' ? data.reports : {};
    const has = key => Object.prototype.hasOwnProperty.call(source, key);
    // Size-based model (current): white-label = 1 credit per 5 companies, standard free, Agency discount
    if (has('companiesPerCredit')) {
      return {
        sizeBased: true,
        companiesPerCredit: asCount(source.companiesPerCredit, 5) || 5,
        minCredits: asCount(source.minCredits, 1) || 1,
        agencyDiscountPercent: asCount(source.agencyDiscountPercent, 0) || 0,
        freeStandardDailyLimit: asCount(source.freeStandardDailyLimit, 10) || 10,
        standardEnabled: source.standardEnabled !== false,
        whiteLabelEnabled: source.whiteLabelEnabled !== false,
        quoted: true
      };
    }
    const standardRaw = source.standardCredits ?? source.standardCost;
    const whiteRaw = source.whiteLabelCredits ?? source.whiteLabelCost;
    const standardCost = standardRaw === undefined ? null : asCount(standardRaw, null);
    const whiteLabelCost = whiteRaw === undefined ? LEGACY_WHITE_LABEL_COST : asCount(whiteRaw, null);
    return {
      standardCost, whiteLabelCost,
      standardEnabled: typeof source.standardEnabled === 'boolean' ? source.standardEnabled : null,
      whiteLabelEnabled: typeof source.whiteLabelEnabled === 'boolean' ? source.whiteLabelEnabled : null,
      quoted: has('standardCredits') || has('standardCost') || has('whiteLabelCredits') || has('whiteLabelCost')
    };
  }


  function showUsagePlaceholder(kind) {
    const loading = kind === 'loading';
    dom.usageBadge.hidden = false; dom.usageBadge.className = `usage-badge ${loading ? 'is-loading' : 'is-unavailable'}`;
    dom.usageBadge.textContent = loading ? 'Checking credits…' : 'Usage unavailable';
    dom.usageBadge.setAttribute('aria-label', loading ? 'Checking credit allowance' : 'Credit usage unavailable. Retry plan status from the header.');
    dom.usageBadge.title = loading ? 'Checking your plan allowance' : 'Select Plan unavailable in the header to retry';
  }
  function showPlanLoading() { dom.planLoading.hidden = false; dom.planPill.hidden = true; dom.planError.hidden = true; showUsagePlaceholder('loading'); }
  function showPlanError() {
    dom.planLoading.hidden = true; dom.planPill.hidden = true; dom.planError.hidden = false;
    state.plan.status = 'error'; state.plan.usage = null; state.plan.reportBalance = null; state.plan.tier = null; state.plan.pricing = null;
    showUsagePlaceholder('unavailable');
  }
  function renderUsage(usage) {
    dom.usageBadge.className = 'usage-badge';
    if (!usage || usage.explicitOnly) { showUsagePlaceholder('unavailable'); return; }
    const visible = `${usage.totalLeft.toLocaleString()} ${usage.totalLeft === 1 ? 'credit' : 'credits'} left`;
    const breakdown = usage.limit === 0 && usage.bonus > 0
      ? `${usage.bonus} bonus ${usage.bonus === 1 ? 'credit' : 'credits'} remaining`
      : usage.bonus > 0 ? `${usage.monthlyLeft} of ${usage.limit} monthly credits plus ${usage.bonus} bonus credits remaining`
      : `${usage.monthlyLeft} of ${usage.limit} credits remaining`;
    dom.usageBadge.textContent = visible; dom.usageBadge.title = breakdown; dom.usageBadge.setAttribute('aria-label', breakdown);
    dom.usageBadge.classList.toggle('is-empty', usage.totalLeft === 0);
    dom.usageBadge.classList.toggle('is-low', usage.totalLeft > 0 && usage.limit > 0 && usage.totalLeft <= Math.max(1, Math.ceil(usage.limit * .2)));
    dom.usageBadge.hidden = false;
  }
  function renderPlanPayload(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new ApiError(502, 'Invalid plan response');
    const rawTier = firstText(data.tier, data.subscriptionTier, data.plan).toLowerCase();
    const labels = { free: 'Free plan', starter: 'Starter plan', growth: 'Growth plan', agency: 'Agency plan' };
    state.plan.tier = labels[rawTier] ? rawTier : null;
    state.plan.usage = parseUsage(data.usage);
    state.plan.reportBalance = state.plan.usage || explicitReportBalance(data);
    state.plan.pricing = readReportPricing(data);
    state.plan.status = 'ready'; state.plan.version++;
    dom.planName.textContent = labels[rawTier] || 'Workspace plan';
    dom.planPill.classList.toggle('is-paid', Boolean(rawTier && rawTier !== 'free'));
    dom.planPill.classList.toggle('is-free', rawTier === 'free');
    dom.planPill.setAttribute('aria-label', `${labels[rawTier] || 'Workspace plan'} — view plan details`);
    dom.planLoading.hidden = true; dom.planError.hidden = true; dom.planPill.hidden = false;
    renderUsage(state.plan.usage);
    if (dom.reportDialog.open) syncReportDialog();
  }

  function actionControl(action, compact = false) {
    const classes = `btn btn-${action.kind || 'secondary'}${compact ? ' btn-compact' : ''}`;
    let control;
    if (action.href) {
      control = el('a', { className: classes, text: action.label, attrs: { href: action.href } });
      if (action.external) { control.target = '_blank'; control.rel = 'noopener noreferrer'; }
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
    const existing = state.notices.get(id); if (!existing) return;
    const restoreFocus = existing.contains(document.activeElement);
    existing.remove(); state.notices.delete(id);
    if (restoreFocus) {
      const target = !dom.refreshBtn.disabled ? dom.refreshBtn : !dom.searchInput.disabled ? dom.searchInput : dom.main;
      target.focus({ preventScroll: true });
    }
  }
  function showNotice(id, config) {
    clearNotice(id);
    const type = config.type || 'info';
    const iconName = type === 'error' || type === 'warning' ? 'alert' : type === 'success' ? 'check' : 'info';
    const body = el('div', { className: 'notice-body' });
    if (config.body) body.append(el('p', { text: config.body }));
    if (config.list?.length) body.append(el('ul', { className: 'notice-list' }, config.list.map(item => el('li', { text: item }))));
    const content = el('div', { className: 'notice-content' }, el('h2', { className: 'notice-title', text: config.title }), body);
    const actions = el('div', { className: 'notice-actions' });
    for (const action of config.actions || []) actions.append(actionControl(action, true));
    if (config.dismissible) {
      const dismiss = el('button', { className: 'icon-btn', attrs: { type: 'button', 'aria-label': `Dismiss ${config.title}` } }, icon('close', 17));
      dismiss.addEventListener('click', () => clearNotice(id)); actions.append(dismiss);
    }
    const notice = el('section', { className: `inline-notice is-${type}`, attrs: { role: type === 'error' ? 'alert' : 'status', 'data-notice-id': id } },
      el('span', { className: 'notice-icon' }, icon(iconName, 21)), content);
    if (actions.children.length) notice.append(actions);
    state.notices.set(id, notice); dom.noticeHost.append(notice); return notice;
  }
  function renderDataWarnings() {
    clearNotice('data-quality');
    const missing = state.records.filter(record => record.identityIssue === 'Missing saved ID').length;
    const duplicates = state.records.filter(record => record.identityIssue === 'Duplicate saved ID').length;
    if (!state.invalidCount && !missing && !duplicates) return;
    const parts = [];
    if (state.invalidCount) parts.push(`${state.invalidCount} malformed ${state.invalidCount === 1 ? 'record was' : 'records were'} left out`);
    if (missing) parts.push(`${missing} ${missing === 1 ? 'company is' : 'companies are'} missing a stable saved ID`);
    if (duplicates) parts.push(`${duplicates} ${duplicates === 1 ? 'record shares' : 'records share'} a conflicting saved ID`);
    showNotice('data-quality', {
      type: 'warning', title: 'Some saved data needs attention',
      body: `${parts.join('; ')}. Affected companies remain viewable, but Remove, correction, and report selection are paused so another company cannot be changed by mistake. Refresh or contact support if this persists.`,
      dismissible: true
    });
  }

  function matchPreview(d) {
    if (d.whyMatched) {
      const lines = d.whyMatched.split(/\r?\n/).map(line => line.trim().replace(/^[-•]\s*/, '')).filter(Boolean);
      return lines.slice(0, 2).join(' · ').slice(0, 360);
    }
    if (d.companyInformation) return d.companyInformation.slice(0, 360);
    return d.serviceLines.slice(0, 4).join(' · ');
  }
  function selectionControl(record) {
    const d = record.d;
    const input = el('input', { attrs: { type: 'checkbox', 'data-select-key': record.key, 'aria-label': `Select ${d.name} for report` } });
    input.checked = state.selected.has(selectionToken(record)); input.disabled = Boolean(record.pending);
    input.addEventListener('change', () => toggleRecordSelection(record, input.checked, input));
    return el('label', { className: 'select-control', attrs: { title: `Select ${d.name} for report` } }, input, el('span', { className: 'select-box', attrs: { 'aria-hidden': 'true' } }, icon('check', 14)));
  }
  function savedCompanyCard(record) {
    const d = record.d, titleId = `saved_company_${fnv1a(record.key)}`;
    const selected = state.selected.has(selectionToken(record));
    const article = el('article', {
      className: `company-card saved-company-card${selected ? ' is-selected' : ''}${record.canMutate ? '' : ' is-readonly'}`,
      attrs: { 'data-company-key': record.key, 'aria-labelledby': titleId, tabindex: '-1', 'aria-busy': record.pending ? 'true' : null }
    });
    const title = el('h3', { className: 'company-name', text: d.name, attrs: { id: titleId } });
    const titleWrap = el('div', { className: 'company-title-wrap' }, title);
    if (d.websiteInfo) titleWrap.append(externalLink(d.websiteInfo, d.domain || d.websiteInfo.domain, 'company-domain'));
    else if (d.domain) titleWrap.append(el('span', { className: 'company-domain', text: d.domain }));
    const head = el('div', { className: 'company-head' }, titleWrap);
    if (record.canMutate) head.append(selectionControl(record));

    const meta = el('div', { className: 'company-meta' });
    [
      d.industry ? { icon: 'building', text: d.industry } : null,
      d.location ? { icon: 'pin', text: d.location } : null,
      d.teamSizeText ? { icon: 'users', text: d.teamSizeText } : null,
      d.dmName ? { icon: 'users', text: `${d.dmName}${d.dmTitle ? ` · ${d.dmTitle}` : ''}` } : null,
      d.savedAt ? { icon: 'calendar', text: `Saved ${formatDate(d.savedAt)}` } : null
    ].filter(Boolean).forEach(item => meta.append(el('span', { className: 'meta-item' }, icon(item.icon, 14), el('span', { text: item.text }))));

    const body = el('div', { className: 'company-body' }, head);
    if (meta.children.length) body.append(meta);
    const preview = matchPreview(d);
    if (preview) body.append(el('p', { className: 'match-preview', text: preview }));
    const facts = el('div', { className: 'card-facts' });
    if (d.email) {
      facts.append(el('span', { className: 'contact-chip' }, el('a', { className: 'contact-link', text: d.email, attrs: { href: `mailto:${d.email}` } }), copyButton(d.email, `Copy email for ${d.name}`)));
      if (d.emailStatus === 'role_based') facts.append(el('span', { className: 'fact-badge is-role', text: 'Role inbox' }));
      else if (d.emailStatus === 'named_verified' || d.emailStatus === 'verified') facts.append(el('span', { className: 'fact-badge is-email' }, icon('check', 12), el('span', { text: 'Verified work email' })));
    }
    if (d.phone) facts.append(el('span', { className: 'contact-chip' }, el('a', { className: 'contact-link', text: d.phone.display, attrs: { href: d.phone.href } }), copyButton(d.phone.display, `Copy phone number for ${d.name}`)));
    if (d.growthSignal) {
      const inferred = d.growthInferred;
      facts.append(el('span', { className: `fact-badge ${inferred ? 'is-inferred' : 'is-published'}`, attrs: { title: inferred ? 'Technology clue—not a published growth announcement' : 'Published company signal; inspect details for evidence' } },
        icon(inferred ? 'sparkle' : 'trend', 13), el('span', { text: growthLabel(d.growthSignal, inferred) })));
    }
    if (record.identityIssue) facts.append(el('span', { className: 'fact-badge is-warning', text: record.identityIssue }));
    if (facts.children.length) body.append(facts);

    const detailsButton = el('button', { className: 'card-action is-primary', attrs: { type: 'button', 'data-action': 'details', 'aria-label': `View details for ${d.name}` } }, icon('doc', 16), el('span', { text: 'View details' }));
    detailsButton.disabled = Boolean(record.pending);
    if (!record.pending) detailsButton.addEventListener('click', event => openCompanyDialog(record, event.currentTarget));
    const actions = el('div', { className: 'card-actions' }, detailsButton);
    if (d.websiteInfo) { const visit = externalLink(d.websiteInfo, 'Visit website', 'card-action card-website'); visit.prepend(icon('external', 16)); actions.append(visit); }
    if (record.canMutate) {
      const remove = el('button', { className: 'card-action is-remove', attrs: { type: 'button', 'data-action': 'remove', 'aria-label': `Remove ${d.name} from saved companies` } }, record.pending ? el('span', { className: 'plan-spinner', attrs: { 'aria-hidden': 'true' } }) : icon('trash', 16), el('span', { text: record.pending ? 'Removing…' : 'Remove' }));
      if (record.pending) { remove.disabled = true; remove.setAttribute('aria-busy', 'true'); }
      else remove.addEventListener('click', event => requestRemove(record, event.currentTarget));
      actions.append(remove);
    }
    article.append(el('div', { className: 'company-main' }, el('div', { className: 'card-layout' },
      el('div', { className: `company-avatar ${avatarClass(d.name)}`, text: initials(d.name), attrs: { 'aria-hidden': 'true' } }), body)), actions);
    return article;
  }

  function buildEmpty({ iconName = 'bookmark', title, body, note = '', actions = [] }) {
    return el('section', { className: 'empty-state' }, el('div', { className: 'empty-icon', attrs: { 'aria-hidden': 'true' } }, icon(iconName, 24)),
      el('h2', { text: title }), el('p', { text: body }), note ? el('p', { className: 'empty-note', text: note }) : null,
      actions.length ? el('div', { className: 'empty-actions' }, actions.map(action => actionControl(action))) : null);
  }
  function renderSkeletons(count = 3) {
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i++) fragment.append(el('div', { className: 'skeleton-card', attrs: { 'aria-hidden': 'true' } },
      el('div', { className: 'skeleton-line w40' }), el('div', { className: 'skeleton-line w70' }), el('div', { className: 'skeleton-line w90' }),
      el('div', { className: 'skeleton-line w55' }), el('div', { className: 'skeleton-actions' })));
    dom.savedList.replaceChildren(fragment); dom.savedList.setAttribute('aria-busy', 'true');
  }
  function renderActiveFilters() {
    const entries = activeFilterEntries();
    dom.activeFilters.hidden = !entries.length; dom.activeFilters.replaceChildren();
    if (!entries.length) return;
    dom.activeFilters.append(el('span', { className: 'active-filter-label', text: 'Active filters' }));
    entries.forEach((entry, index) => {
      const chip = el('button', { className: 'filter-chip', attrs: { type: 'button', 'aria-label': `Remove ${entry.label} filter: ${entry.value}` } },
        el('span', { text: `${entry.label}: ${entry.value}` }), icon('close', 13));
      chip.addEventListener('click', () => {
        clearFilterKey(entry.key);
        const remaining = dom.activeFilters.querySelectorAll('.filter-chip');
        (remaining[Math.min(index, remaining.length - 1)] || dom.filterBtn).focus({ preventScroll: true });
      });
      dom.activeFilters.append(chip);
    });
    const clear = el('button', { className: 'text-btn', text: 'Clear all', attrs: { type: 'button' } });
    clear.addEventListener('click', () => { clearAllFilters(); dom.filterBtn.focus(); }); dom.activeFilters.append(clear);
  }
  function renderSelectionBar(processed, visible) {
    const hasRecords = state.loadStatus === 'ready' && state.records.length > 0;
    dom.selectionBar.hidden = !hasRecords; if (!hasRecords) return;
    reconcileSelection();
    const count = state.selected.size;
    const processedTokens = new Set(processed.map(record => selectionToken(record)));
    const hiddenCount = [...state.selected].filter(token => !processedTokens.has(token)).length;
    dom.selectionCount.textContent = `${count} selected`;
    dom.selectionHint.textContent = count
      ? `${count} of ${MAX_REPORT_SELECTION} selection slots used${hiddenCount ? ` · ${hiddenCount} outside this filtered view` : ''}`
      : `Select up to ${MAX_REPORT_SELECTION} companies for a PDF report or a template.`;
    const visibleCandidates = visible.filter(record => record.canMutate && !state.selected.has(selectionToken(record)));
    const matchCandidates = processed.filter(record => record.canMutate && !state.selected.has(selectionToken(record)));
    const slots = MAX_REPORT_SELECTION - count;
    dom.selectVisibleBtn.disabled = !slots || !visibleCandidates.length;
    dom.selectMatchesBtn.hidden = matchCandidates.length <= visibleCandidates.length || !slots;
    dom.selectMatchesBtn.disabled = !slots;
    dom.selectMatchesBtn.textContent = matchCandidates.length > slots ? `Select ${slots} more ${slots === 1 ? 'match' : 'matches'}` : `Select all ${matchCandidates.length} ${matchCandidates.length === 1 ? 'match' : 'matches'}`;
    dom.selectionBar.classList.toggle('has-selection', Boolean(count));
    dom.clearSelectionBtn.hidden = !count; dom.clearSelectionBtn.disabled = !count;
    dom.bulkRemoveBtn.hidden = !count; dom.bulkRemoveBtn.disabled = !count || Boolean(state.mutationCount);
    dom.generateReportBtn.disabled = !count || state.report.pending;
    dom.generateReportBtn.setAttribute('aria-label', `Generate report for ${count} selected ${count === 1 ? 'company' : 'companies'}`);
    dom.createTemplateBtn.disabled = !count || Boolean(state.mutationCount);
    dom.createTemplateBtn.setAttribute('aria-label', `Create a template from ${count} selected ${count === 1 ? 'company' : 'companies'}`);
  }
  // ── Template-from-selection: criteria derived server-side from picked companies ──
  function buildTemplateSelectionRows() {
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

  function openTemplateModal() {
    const records = selectedRecords();
    if (!records.length) { showToast('Select at least one company first.', 'error'); return; }
    const industries = new Map();
    const places = [];
    for (const r of records) {
      const ind = r.d.industry || '';
      if (ind) industries.set(ind, (industries.get(ind) || 0) + 1);
      const place = [r.d.city, r.d.country].filter(Boolean).join(', ');
      if (place && !places.includes(place)) places.push(place);
    }
    const primary = [...industries.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
    dom.publishName.value = `${primary || 'Selected'} companies${places.length ? ` in ${places[0]}` : ''}`.slice(0, 100);
    dom.publishSummary.value = `Companies similar to ${records.length} hand-picked example${records.length === 1 ? '' : 's'}${primary ? `: ${primary}` : ''}${places.length ? ` in ${places.slice(0, 3).join('; ')}` : ''}. Targeting criteria are derived from the selected companies.`.slice(0, 500);
    dom.publishMode.textContent = `Creating a template from ${records.length} selected ${records.length === 1 ? 'company' : 'companies'}. The targeting criteria (industry, locations, team size) are derived from your selection — the companies themselves are never shared.`;
    dom.publishTags.value = '';
    dom.publishPrice.value = '0';
    dom.publishConfirm.checked = false;
    dom.publishForm.hidden = false;
    dom.publishResult.hidden = true;
    dom.publishOverlay.hidden = false;
    dom.publishName.focus();
  }

  function closeTemplateModal() {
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

  async function submitTemplateModal() {
    const title = dom.publishName.value.trim();
    const summary = dom.publishSummary.value.trim();
    if (!title || !summary) { showToast('Add a title and short description first.', 'error'); return; }
    if (!dom.publishConfirm.checked) { showToast('Please confirm the permissions checkbox.', 'error'); return; }
    const priceRaw = Number(dom.publishPrice.value);
    if (!Number.isInteger(priceRaw) || priceRaw < 0 || priceRaw > 50) {
      showToast('Price must be a whole number from 0 to 50 credits.', 'error');
      return;
    }
    const rows = buildTemplateSelectionRows();
    if (!rows.length) { showToast('Select at least one company first.', 'error'); return; }
    dom.publishSubmit.disabled = true;
    dom.publishSubmit.textContent = 'AI reviewing…';
    try {
      const res = await fetch(`${BACKEND_URL}/api/templates`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          title,
          summary,
          tags: dom.publishTags.value.split(',').map((t) => t.trim()).filter(Boolean),
          priceCredits: priceRaw,
          confirmRights: true,
          companySelection: rows
        })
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

  function setToolbarState() {
    const ready = state.loadStatus === 'ready' && state.records.length > 0;
    dom.searchInput.disabled = !ready; dom.sortSelect.disabled = !ready; dom.filterBtn.disabled = !ready;
    dom.refreshBtn.disabled = !state.authReady || state.backgroundRefreshing || Boolean(state.mutationCount);
    dom.refreshBtn.setAttribute('aria-busy', state.backgroundRefreshing ? 'true' : 'false');
  }
  function renderCards({ fromLoadMore = false, firstNewKey = null } = {}) {
    setToolbarState(); renderActiveFilters();
    dom.pagination.hidden = true;
    if (state.loadStatus === 'loading' && !state.records.length) {
      renderSkeletons(); dom.savedCountSummary.textContent = 'Loading saved companies…'; dom.listContext.textContent = '';
      dom.selectionBar.hidden = true; return;
    }
    dom.savedList.setAttribute('aria-busy', 'false');
    if (state.loadStatus === 'error' && !state.records.length) {
      dom.savedCountSummary.textContent = 'Saved companies unavailable'; dom.listContext.textContent = ''; dom.selectionBar.hidden = true;
      dom.savedList.replaceChildren(buildEmpty({ iconName: 'alert', title: 'Could not load saved companies', body: state.loadError || 'Check your connection and try again.', actions: [{ label: 'Try again', kind: 'primary', icon: 'refresh', onClick: () => loadSavedCompanies() }] }));
      return;
    }
    const processed = getProcessedRecords(), visible = processed.slice(0, state.visibleCount);
    const filtered = isViewFiltered();
    dom.savedCountSummary.textContent = filtered
      ? `${processed.length.toLocaleString()} ${processed.length === 1 ? 'match' : 'matches'} · ${state.records.length.toLocaleString()} saved`
      : `${state.records.length.toLocaleString()} saved ${state.records.length === 1 ? 'company' : 'companies'}`;
    dom.listContext.textContent = processed.length
      ? filtered ? `Showing ${visible.length} of ${processed.length} matching companies` : `Showing ${visible.length} of ${processed.length} companies`
      : '';
    if (!state.records.length) {
      dom.selectionBar.hidden = true;
      dom.savedList.replaceChildren(buildEmpty({ title: 'No saved companies yet', body: 'Save promising companies from your research results and they will appear here with contacts, evidence, and report tools.', actions: [{ label: 'Start research', kind: 'primary', icon: 'search', href: 'Home.html' }, { label: 'View results', kind: 'secondary', href: 'Results.html' }] }));
      return;
    }
    if (!processed.length) {
      renderSelectionBar(processed, []);
      const actions = [];
      if (state.search && activeFilterEntries().length) actions.push({ label: 'Clear search and filters', kind: 'primary', onClick: () => { clearSearchAndFilters(); dom.searchInput.focus(); } });
      else if (state.search) actions.push({ label: 'Clear search', kind: 'primary', onClick: () => { clearSearch(); dom.searchInput.focus(); } });
      else actions.push({ label: 'Clear filters', kind: 'primary', onClick: () => { clearAllFilters(); dom.filterBtn.focus(); } });
      dom.savedList.replaceChildren(buildEmpty({ iconName: 'search', title: 'No matching companies', body: 'Try a broader search or remove one of the active filters.', actions }));
      return;
    }
    const fragment = document.createDocumentFragment(); visible.forEach(record => fragment.append(savedCompanyCard(record)));
    dom.savedList.replaceChildren(fragment);
    dom.pagination.hidden = false;
    dom.paginationCounter.textContent = visible.length < processed.length
      ? `Showing ${visible.length} of ${processed.length} ${filtered ? 'matches' : 'saved companies'}`
      : `Showing all ${processed.length} ${filtered ? (processed.length === 1 ? 'match' : 'matches') : (processed.length === 1 ? 'saved company' : 'saved companies')}`;
    dom.loadMoreBtn.hidden = visible.length >= processed.length;
    renderSelectionBar(processed, visible);
    if (fromLoadMore) {
      announce(`${visible.length} of ${processed.length} companies shown.`);
      if (dom.loadMoreBtn.hidden && firstNewKey) {
        const target = [...dom.savedList.children].find(node => node.dataset.companyKey === firstNewKey);
        if (target) { target.focus(); target.scrollIntoView({ block: 'nearest' }); }
      }
    }
  }
  function syncSelectionUI() {
    if (state.loadStatus !== 'ready') return;
    const byKey = new Map(state.records.map(record => [record.key, record]));
    for (const card of dom.savedList.querySelectorAll('.saved-company-card')) {
      const key = card.dataset.companyKey, selected = state.selected.has(key);
      card.classList.toggle('is-selected', selected);
      const input = card.querySelector('[data-select-key]'); if (input && byKey.has(key)) input.checked = selected;
    }
    const processed = getProcessedRecords(); renderSelectionBar(processed, processed.slice(0, state.visibleCount));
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
        if (!record.canMutate || !record.apiId || !/^[A-Za-z0-9_-]{1,160}$/.test(record.apiId)) {
          error.textContent = 'This record has no unique saved ID. Refresh saved companies or contact support before sending a correction.';
          error.hidden = false; error.focus(); return;
        }
        const companyId = record.apiId;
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
      detailRow('Team size', d.teamSizeText || d.employeeRange), detailRow('Business type', d.businessType.replace(/_/g, ' ')),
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
    const originHref = safeResultsHref(d.originalQuery);
    const originLink = d.originalQuery ? el('div', { className: 'origin-brief' },
      el('span', { text: d.originalQuery }),
      originHref ? el('a', { text: 'Open research results', attrs: { href: originHref } }) : null) : null;
    const additional = detailSection('Additional information', detailRow('Founded', d.foundedYear),
      detailRow('Saved', d.savedAt ? formatDateTime(d.savedAt) : null), detailRow('Originating brief', originLink),
      detailRow('Language', d.language), detailRow('Twitter', d.twitterHandle), detailRow('Meta description', d.metaDescription),
      showExtraLinkedin ? detailRow('LinkedIn', externalLink(d.dmLinkedin, `Open LinkedIn · ${d.dmLinkedin.domain}`)) : null);
    if (additional) fragment.append(additional);
    if (record.canMutate) fragment.append(correctionPanel(record));
    else fragment.append(el('p', { className: 'correction-lock-note', text: 'Corrections are paused because this record has a missing or conflicting saved ID. Refresh or contact support if the issue persists.' }));
    return fragment;
  }

  function trapDialogTab(dialog, event) {
    if (event.key !== 'Tab' || !dialog.open) return;
    const focusable = [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter(node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden' && node.getAttribute('aria-hidden') !== 'true');
    if (!focusable.length) { event.preventDefault(); dialog.focus(); return; }
    const first = focusable[0], last = focusable[focusable.length - 1], active = document.activeElement;
    const dialogHeading = dialog.querySelector('h2[tabindex]');
    if (active === dialog || active === dialogHeading || !dialog.contains(active)) {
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
    const remove = dom.companyDialogRemove;
    remove.hidden = !record.canMutate; remove.disabled = false;
    remove.onclick = record.canMutate ? () => { closeCompanyDialog(); requestRemove(record); } : null;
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
    if (!anyDialogOpen()) document.body.classList.remove('dialog-open');
    const returnTarget = state.dialogReturnFocus;
    state.activeDialog = null; state.dialogReturnFocus = null;
    if (!dialogFocusAlreadyMoved(dom.companyDialog)) {
      if (returnTarget?.isConnected && !returnTarget.closest('[inert]')) returnTarget.focus();
      else dom.main.focus();
    }
    maybeRefreshAfterDialog();
  }


  function normalizeSearchText(value) {
    try { return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/\s+/g, ' ').trim(); }
    catch { return String(value || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  }
  function selectionToken(record) { return record.canMutate && record.apiId ? `id:${record.apiId}` : `key:${record.key}`; }
  function recordByToken(token) { return state.records.find(record => selectionToken(record) === token) || null; }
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
            return { scope: 'saved', ids: lastIds };
    }

    function collectIds() {
            try {
        const out = [];
        for (const token of state.selected) {
          const record = recordByToken(token);
          const id = record && record.apiId;
          if (id && ID_RE.test(String(id))) out.push(String(id));
        }
        return out;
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

  // ── Pass 1: first-run guide toast (?guide=1 from onboarding) ──
  (() => {
    try {
      if (new URLSearchParams(location.search).get('guide') === '1') {
        const tip = 'Tip: save companies → select them → Generate a PDF report or ✉ Draft outreach.';
        if (typeof showToast === 'function') showToast(tip); else if (typeof announce === 'function') announce(tip);
      }
    } catch (_) {}
  })();

  function selectedRecords() { return [...state.selected].map(recordByToken).filter(record => record?.canMutate); }
  function reconcileSelection() {
    for (const token of [...state.selected]) { const record = recordByToken(token); if (!record?.canMutate || record.pending) state.selected.delete(token); }
  }
  function toggleRecordSelection(record, checked, input) {
    const token = selectionToken(record);
    if (!record.canMutate || record.pending) { if (input) input.checked = false; return; }
    if (!checked) state.selected.delete(token);
    else if (state.selected.size >= MAX_REPORT_SELECTION && !state.selected.has(token)) {
      if (input) input.checked = false;
      showToast(`A report can include up to ${MAX_REPORT_SELECTION} companies. Clear a selection first.`, 'error', input);
      return;
    } else state.selected.add(token);
    syncSelectionUI();
  }
  function addSelection(candidates, origin) {
    const slots = MAX_REPORT_SELECTION - state.selected.size;
    if (slots <= 0) { showToast(`All ${MAX_REPORT_SELECTION} report slots are already selected.`, 'error', origin); return; }
    const chosen = candidates.slice(0, slots);
    chosen.forEach(record => state.selected.add(selectionToken(record)));
    syncSelectionUI();
    announce(`${chosen.length} ${chosen.length === 1 ? 'company' : 'companies'} selected. ${state.selected.size} total.`);
    if (chosen.length < candidates.length) showToast(`Selected ${chosen.length} companies. Reports are limited to ${MAX_REPORT_SELECTION} companies.`, 'error', origin);
  }

  const FILTER_KEYS = ['industry', 'country', 'city', 'size', 'date', 'freshness'];
  const FILTER_LABELS = { industry: 'Industry', country: 'Country', city: 'City', size: 'Team size', date: 'Saved', freshness: 'Verified' };
  const ENUMS = {
    sort: ['recent', 'oldest', 'name', 'verified'], size: ['Micro', 'Small', 'Medium', 'Large', 'Enterprise', 'Startup', 'Unknown'],
    date: ['7', '30', '90', 'older', 'unknown'], freshness: ['30', '90', 'stale', 'unknown']
  };
  const FILTER_VALUE_LABELS = {
    size: { Micro: 'Micro · 1–10', Small: 'Small · 11–50', Medium: 'Medium · 51–250', Large: 'Large · 251–1,000', Enterprise: 'Enterprise · 1,001+', Startup: 'Startup · not confirmed', Unknown: 'Not specified' },
    date: { '7': 'Last 7 days', '30': 'Last 30 days', '90': 'Last 90 days', older: 'More than 90 days ago', unknown: 'Date unavailable' },
    freshness: { '30': 'Last 30 days', '90': 'Last 90 days', stale: 'Over 90 days ago', unknown: 'Date unavailable' }
  };
  function cleanParam(value, max = 120) {
    const text = clampText(value, max + 1);
    return text.length <= max && !/[\u0000-\u001f\u007f]/.test(text) ? text : '';
  }
  function readViewFromUrl() {
    let params; try { params = new URLSearchParams(location.search); } catch { return; }
    state.search = cleanParam(params.get('q'), 200);
    const sort = params.get('sort'); state.sort = ENUMS.sort.includes(sort) ? sort : 'recent';
    const filters = defaultFilters();
    for (const key of FILTER_KEYS) {
      const raw = cleanParam(params.get(key), 120);
      if (ENUMS[key]) filters[key] = ENUMS[key].includes(raw) ? raw : '';
      else filters[key] = raw;
    }
    filters.hasEmail = params.get('email') === '1'; filters.hasPhone = params.get('phone') === '1'; filters.hasDm = params.get('dm') === '1';
    state.filters = filters; dom.searchInput.value = state.search; dom.sortSelect.value = state.sort;
  }
  function persistViewToUrl() {
    const params = new URLSearchParams();
    if (state.search) params.set('q', state.search);
    if (state.sort !== 'recent') params.set('sort', state.sort);
    for (const key of FILTER_KEYS) if (state.filters[key]) params.set(key, state.filters[key]);
    if (state.filters.hasEmail) params.set('email', '1'); if (state.filters.hasPhone) params.set('phone', '1'); if (state.filters.hasDm) params.set('dm', '1');
    const query = params.toString(), href = `${location.pathname}${query ? `?${query}` : ''}${location.hash || ''}`;
    if (href.length <= 1800) { try { history.replaceState(null, '', href); } catch {} }
  }
  function isViewFiltered(filters = state.filters, search = state.search) {
    return Boolean(search || FILTER_KEYS.some(key => filters[key]) || filters.hasEmail || filters.hasPhone || filters.hasDm);
  }
  function activeFilterEntries(filters = state.filters) {
    const entries = FILTER_KEYS.filter(key => filters[key]).map(key => ({ key, label: FILTER_LABELS[key], value: FILTER_VALUE_LABELS[key]?.[filters[key]] || filters[key] }));
    if (filters.hasEmail) entries.push({ key: 'hasEmail', label: 'Includes', value: 'Email' });
    if (filters.hasPhone) entries.push({ key: 'hasPhone', label: 'Includes', value: 'Phone' });
    if (filters.hasDm) entries.push({ key: 'hasDm', label: 'Includes', value: 'Decision-maker' });
    return entries;
  }
  function syncFilterBadge() {
    const count = activeFilterEntries().length;
    dom.filterCount.hidden = !count; dom.filterCount.textContent = String(count);
    dom.filterBtn.classList.toggle('has-filters', Boolean(count));
    dom.filterBtn.setAttribute('aria-label', count ? `Filters, ${count} active` : 'Filters');
  }
  function resetViewPage() { state.visibleCount = PAGE_SIZE; }
  function clearSearch() { state.search = ''; dom.searchInput.value = ''; dom.clearSearchBtn.hidden = true; resetViewPage(); persistViewToUrl(); syncFilterBadge(); renderCards(); }
  function clearAllFilters() { state.filters = defaultFilters(); resetViewPage(); persistViewToUrl(); syncFilterBadge(); renderCards(); announce('All filters cleared.'); }
  function clearSearchAndFilters() { state.search = ''; dom.searchInput.value = ''; dom.clearSearchBtn.hidden = true; clearAllFilters(); }
  function clearFilterKey(key) {
    if (!(key in state.filters)) return;
    state.filters[key] = typeof defaultFilters()[key] === 'boolean' ? false : '';
    resetViewPage(); persistViewToUrl(); syncFilterBadge(); renderCards();
  }

  function locationParts(d) {
    let city = d.city, country = d.country;
    if ((!city || !country) && d.location) {
      const parts = d.location.split(',').map(part => part.trim()).filter(Boolean);
      if (!country && parts.length > 1) country = parts[parts.length - 1];
      if (!city && parts.length > 1) city = parts[parts.length - 2];
      else if (!city && parts.length === 1 && !country) city = parts[0];
    }
    return { city, country };
  }
  function companyHaystack(d) {
    if (d._searchText) return d._searchText;
    const text = [d.name, d.domain, d.industry, d.location, d.city, d.country, d.email, d.phone?.display, d.dmName, d.dmTitle,
      d.serviceLines.join(' '), d.keyClients.map(client => client.name).join(' '), d.originalQuery, d.whyMatched, d.companyInformation].join(' ');
    Object.defineProperty(d, '_searchText', { value: normalizeSearchText(text), configurable: true });
    return d._searchText;
  }
  function matchesFilters(record, filters, search) {
    const d = record.d;
    if (search && !companyHaystack(d).includes(normalizeSearchText(search))) return false;
    if (filters.industry && normalizeSearchText(d.industry) !== normalizeSearchText(filters.industry)) return false;
    const { city, country } = locationParts(d);
    if (filters.country && normalizeSearchText(country) !== normalizeSearchText(filters.country)) return false;
    if (filters.city && normalizeSearchText(city) !== normalizeSearchText(filters.city)) return false;
    if (filters.size && d.sizeGroup !== filters.size) return false;
    const now = Date.now(), day = 86400000;
    if (filters.date) {
      if (filters.date === 'unknown') { if (d.savedTime !== null) return false; }
      else if (d.savedTime === null) return false;
      else if (filters.date === 'older') { if (now - d.savedTime <= 90 * day) return false; }
      else if (d.savedTime > now + day || now - d.savedTime > Number(filters.date) * day) return false;
    }
    if (filters.freshness) {
      if (filters.freshness === 'unknown') { if (d.verifiedTime !== null) return false; }
      else if (d.verifiedTime === null) return false;
      else if (filters.freshness === 'stale') { if (now - d.verifiedTime <= 90 * day) return false; }
      else if (d.verifiedTime > now + day || now - d.verifiedTime > Number(filters.freshness) * day) return false;
    }
    if (filters.hasEmail && !d.email) return false;
    if (filters.hasPhone && !d.phone) return false;
    if (filters.hasDm && !d.dmName) return false;
    return true;
  }
  function compareRecords(a, b, sort = state.sort) {
    let order = 0;
    if (sort === 'name') order = a.d.name.localeCompare(b.d.name, undefined, { sensitivity: 'base', numeric: true });
    else {
      const field = sort === 'verified' ? 'verifiedTime' : 'savedTime', av = a.d[field], bv = b.d[field];
      if (av === null && bv !== null) order = 1;
      else if (av !== null && bv === null) order = -1;
      else if (av !== null && bv !== null && av !== bv) order = sort === 'oldest' ? av - bv : bv - av;
    }
    return order || a.originalIndex - b.originalIndex;
  }
  function getProcessedRecords(filters = state.filters, search = state.search, sort = state.sort) {
    return state.records.filter(record => matchesFilters(record, filters, search)).sort((a, b) => compareRecords(a, b, sort));
  }

  function fillSelect(select, items, current, allLabel) {
    const values = [...new Map(items.filter(Boolean).map(value => [normalizeSearchText(value), value])).entries()]
      .sort((a, b) => a[1].localeCompare(b[1], undefined, { sensitivity: 'base' })).map(entry => entry[1]);
    if (current && !values.some(value => normalizeSearchText(value) === normalizeSearchText(current))) values.unshift(current);
    select.replaceChildren(el('option', { text: allLabel, attrs: { value: '' } }), ...values.map(value => el('option', { text: value, attrs: { value } })));
    select.value = current;
  }
  function readFilterDraft() {
    return {
      industry: dom.filterIndustry.value, country: dom.filterCountry.value, city: dom.filterCity.value,
      size: dom.filterSize.value, date: dom.filterDate.value, freshness: dom.filterFreshness.value,
      hasEmail: dom.filterHasEmail.checked, hasPhone: dom.filterHasPhone.checked, hasDm: dom.filterHasDm.checked
    };
  }
  function writeFilterDraft(filters) {
    dom.filterIndustry.value = filters.industry; dom.filterCountry.value = filters.country; dom.filterCity.value = filters.city;
    dom.filterSize.value = filters.size; dom.filterDate.value = filters.date; dom.filterFreshness.value = filters.freshness;
    dom.filterHasEmail.checked = filters.hasEmail; dom.filterHasPhone.checked = filters.hasPhone; dom.filterHasDm.checked = filters.hasDm;
  }
  function updateFilterMatchCount() {
    const draft = readFilterDraft(); state.filterDraft = draft;
    const count = getProcessedRecords(draft, state.search).length;
    dom.filterMatchCount.textContent = `${count.toLocaleString()} ${count === 1 ? 'company matches' : 'companies match'}${state.search ? ' current search and filters' : ' filters'}`;
  }
  function openFilterDialog(origin) {
    if (dom.filterDialog.open) return;
    state.filterReturnFocus = origin || dom.filterBtn;
    fillSelect(dom.filterIndustry, state.records.map(record => record.d.industry), state.filters.industry, 'All industries');
    fillSelect(dom.filterCountry, state.records.map(record => locationParts(record.d).country), state.filters.country, 'All countries');
    fillSelect(dom.filterCity, state.records.map(record => locationParts(record.d).city), state.filters.city, 'All cities');
    writeFilterDraft(state.filters); updateFilterMatchCount();
    document.body.classList.add('dialog-open'); dom.filterDialog.showModal(); dom.filterDialogTitle.focus();
  }
  function closeFilterDialog() { if (dom.filterDialog.open) dom.filterDialog.close(); }
  function cleanupFilterDialog() {
    restoreToastHost(); syncDialogOpenClass();
    const target = state.filterReturnFocus; state.filterReturnFocus = null;
    if (!dialogFocusAlreadyMoved(dom.filterDialog)) { if (target?.isConnected) target.focus(); else dom.filterBtn.focus(); }
    maybeRefreshAfterDialog();
  }

  async function checkSession() {
    try {
      const { data } = await apiJson('/api/auth/me');
      if (!data || typeof data !== 'object') throw new ApiError(502, 'The session response was invalid.');
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) { redirectToLogin(); return false; }
      if (isAuthRedirect(error)) return false;
      throw error;
    }
  }
  async function loadPlan() {
    if (!state.authReady || state.plan.loading || state.redirecting) return;
    state.plan.loading = true; state.plan.status = 'loading'; showPlanLoading();
    if (dom.reportDialog.open) syncReportDialog();
    try {
      const { data } = await apiJson('/api/subscription/me');
      if (!data || data.ok !== true) throw new ApiError(502, 'Invalid plan response');
      renderPlanPayload(data);
    } catch (error) { if (!isAuthRedirect(error) && !isAbort(error)) showPlanError(); }
    finally { state.plan.loading = false; }
  }
  async function loadSavedCompanies({ background = false, deferIfBusy = false } = {}) {
    if (!state.authReady || state.redirecting) return false;
    if (deferIfBusy && (anyDialogOpen() || state.mutationCount)) { state.refreshAfterDialog = true; return false; }
    if (state.mutationCount) { state.refreshAfterDialog = true; return false; }
    if (state.backgroundRefreshing) return false;
    const version = ++state.savedVersion;
    try { state.savedController?.abort('superseded'); } catch {}
    const controller = new AbortController(); state.savedController = controller;
    const hadRecords = state.records.length > 0;
    if (background && hadRecords) {
      state.backgroundRefreshing = true; clearNotice('refresh');
      dom.refreshBtn.setAttribute('aria-busy', 'true'); dom.refreshBtn.setAttribute('aria-disabled', 'true');
    } else { state.loadStatus = 'loading'; state.loadError = ''; renderCards(); }
    try {
      const { data } = await apiJson('/api/leads/saved-companies', { signal: controller.signal });
      if (controller.signal.aborted || version !== state.savedVersion) return false;
      if (state.mutationCount) { state.refreshAfterDialog = true; return false; }
      const parsed = makeSavedRecords(data);
      state.records = parsed.records; state.invalidCount = parsed.rejected;
      state.duplicateCount = parsed.conflicts; state.loadStatus = 'ready'; state.loadError = ''; state.lastLoadedAt = Date.now();
      reconcileSelection(); clearNotice('load'); renderDataWarnings(); syncFilterBadge(); renderCards();
      announce(`${state.records.length} saved ${state.records.length === 1 ? 'company' : 'companies'} loaded.`);
      return true;
    } catch (error) {
      if (isAbort(error) || isAuthRedirect(error) || version !== state.savedVersion) return false;
      if (background && hadRecords) {
        showNotice('refresh', { type: 'error', title: 'Could not refresh saved companies', body: `${error.message} Your previously loaded list is still shown.`, actions: [{ label: 'Retry refresh', kind: 'secondary', onClick: () => loadSavedCompanies({ background: true }) }] });
      } else {
        state.loadStatus = 'error'; state.loadError = error.status === 403 ? 'Your current workspace permissions do not allow access to saved companies.' : error.message;
        renderCards();
      }
      return false;
    } finally {
      if (version === state.savedVersion) {
        state.savedController = null; state.backgroundRefreshing = false;
        dom.refreshBtn.removeAttribute('aria-busy'); dom.refreshBtn.removeAttribute('aria-disabled'); setToolbarState();
      }
    }
  }
  function maybeRefreshAfterDialog() {
    if (state.refreshAfterDialog && !anyDialogOpen() && !state.mutationCount && state.authReady) {
      state.refreshAfterDialog = false; loadSavedCompanies({ background: state.records.length > 0 });
    }
  }
  async function boot() {
    if (state.booting || state.redirecting) return;
    state.booting = true; state.authReady = false;
    dom.bootContainer.hidden = false; dom.appContent.hidden = true; dom.bootPanel.setAttribute('role', 'status');
    dom.bootSpinner.hidden = false; dom.bootActions.hidden = true; dom.bootTitle.textContent = 'Opening saved companies'; dom.bootMessage.textContent = 'Checking your workspace session…';
    showPlanLoading();
    try {
      if (!(await checkSession())) return;
      state.authReady = true; dom.bootContainer.hidden = true; dom.appContent.hidden = false;
      readViewFromUrl(); syncFilterBadge(); dom.clearSearchBtn.hidden = !state.search;
      await Promise.allSettled([loadSavedCompanies(), loadPlan()]);
    } catch (error) {
      if (isAuthRedirect(error)) return;
      dom.bootPanel.setAttribute('role', 'alert'); dom.bootSpinner.hidden = true; dom.bootActions.hidden = false;
      dom.bootTitle.textContent = 'Could not open your workspace'; dom.bootMessage.textContent = error.message || 'Check your connection and try again.';
    } finally { state.booting = false; }
  }


  function renderPreservingPosition(anchorKey = null) {
    const scrollport = dom.main;
    const anchor = anchorKey ? [...dom.savedList.children].find(node => node.dataset.companyKey === anchorKey) : null;
    const top = anchor?.getBoundingClientRect().top;
    const scrollTop = scrollport.scrollTop;
    renderCards();
    if (anchor && Number.isFinite(top)) {
      const next = [...dom.savedList.children].find(node => node.dataset.companyKey === anchorKey);
      if (next) scrollport.scrollTop = scrollTop + (next.getBoundingClientRect().top - top);
    }
  }
  function focusAfterRemoval(preferredKey, fallbackKey) {
    const keys = [preferredKey, fallbackKey].filter(Boolean);
    for (const key of keys) {
      const card = [...dom.savedList.children].find(node => node.dataset.companyKey === key);
      if (card) { (card.querySelector('[data-action="details"]:not([disabled])') || card).focus({ preventScroll: true }); return; }
    }
    dom.savedCountSummary.tabIndex = -1; dom.savedCountSummary.focus({ preventScroll: true });
  }
  function beginMutation(record, type) {
    const token = selectionToken(record);
    if (!record.canMutate || state.mutations.has(token)) return null;
    const controller = new AbortController();
    record.pending = type; state.mutations.set(token, { record, type, controller, token }); state.mutationCount++;
    return state.mutations.get(token);
  }
  function endMutation(mutation) {
    if (!mutation || state.mutations.get(mutation.token) !== mutation) return;
    mutation.record.pending = null; state.mutations.delete(mutation.token); state.mutationCount = Math.max(0, state.mutationCount - 1);
    if (!state.mutationCount) maybeRefreshAfterDialog();
  }
  function removeSnapshot(record) {
    return { company: record.company, originalIndex: record.originalIndex, apiId: record.apiId, name: record.d.name, key: record.key };
  }
  function insertRestoredRecord(record, originalIndex) {
    const existing = state.records.find(item => item.apiId && item.apiId === record.apiId);
    if (existing) return existing;
    record.originalIndex = Math.max(0, Math.min(originalIndex, state.records.length));
    state.records.forEach(item => { if (item.originalIndex >= record.originalIndex) item.originalIndex++; });
    state.records.push(record); state.records.sort((a, b) => a.originalIndex - b.originalIndex);
    return record;
  }

  async function performRemove(record, options = {}) {
    const mutation = beginMutation(record, 'remove'); if (!mutation) return { ok: false, skipped: true };
    const token = mutation.token, snapshot = removeSnapshot(record);
    const processedBefore = getProcessedRecords(), visibleBefore = processedBefore.slice(0, state.visibleCount);
    const index = visibleBefore.findIndex(item => item.key === record.key);
    const nextKey = visibleBefore[index + 1]?.key || visibleBefore[index - 1]?.key || null;
    const anchorKey = visibleBefore.find(item => item.key !== record.key && !item.pending)?.key || null;
    const shouldRestoreFocus = !options.bulk && Boolean(options.origin && dom.savedList.contains(options.origin));
    state.selected.delete(token); renderPreservingPosition(anchorKey);
    let removed = false, alreadyGone = false;
    try {
      await apiJson(`/api/leads/save-company/${encodeURIComponent(record.apiId)}`, { method: 'DELETE', timeout: MUTATION_TIMEOUT_MS, signal: mutation.controller.signal });
      removed = true;
    } catch (error) {
      if (isAuthRedirect(error)) return { ok: false, error };
      if (isAbort(error)) return { ok: false, aborted: true, error };
      if (error.status === 404) { removed = true; alreadyGone = true; }
      else {
        if (!options.bulk) {
          const uncertain = error.status === 0 || error.status === 408;
          showNotice(`remove:${fnv1a(token)}`, {
            type: 'error', title: uncertain ? `Could not confirm removal of ${snapshot.name}` : `Could not remove ${snapshot.name}`,
            body: error.status === 403 ? 'Your current plan or workspace permissions do not allow this removal.'
              : uncertain ? 'The connection ended before the server confirmed the request. Refresh before trying again so you do not act on stale state.'
              : error.status === 409 ? 'The saved record changed on the server. Refresh to reconcile it before trying again.' : error.message,
            actions: [
              { label: 'Refresh state', kind: 'secondary', onClick: () => { clearNotice(`remove:${fnv1a(token)}`); loadSavedCompanies({ background: true }); } },
              ...(!uncertain && error.status !== 403 && error.status !== 409 ? [{ label: 'Retry remove', kind: 'quiet', onClick: () => { clearNotice(`remove:${fnv1a(token)}`); requestRemove(record); } }] : [])
            ], dismissible: true
          });
        }
        return { ok: false, error };
      }
    } finally {
      if (removed) {
        state.records = state.records.filter(item => item !== record && item.key !== record.key);
        state.selected.delete(token); clearNotice(`remove:${fnv1a(token)}`);
      }
      endMutation(mutation); renderPreservingPosition(removed ? nextKey : anchorKey);
      if (shouldRestoreFocus) focusAfterRemoval(nextKey, anchorKey);
    }
    if (options.bulk) return { ok: true, alreadyGone, snapshot };
    if (alreadyGone) {
      showToast(`${snapshot.name} was already removed. Your list is up to date.`, 'success', options.origin);
      announce(`${snapshot.name} was already removed.`);
      return { ok: true, alreadyGone };
    }
    let undoHandle = null;
    undoHandle = showToast(`${snapshot.name} removed.`, {
      type: 'success', origin: options.origin, duration: 15000,
      action: { label: 'Undo', onClick: () => undoRemoval(snapshot, undoHandle) }
    });
    announce(`${snapshot.name} removed from saved companies. Undo is available for 15 seconds; press Control or Command Z outside a text field, or use the Undo button.`);
    return { ok: true, snapshot };
  }
  function requestRemove(record, origin = null) {
    if (!record?.canMutate || record.pending) return;
    performRemove(record, { origin });
  }

  async function undoRemoval(snapshot, handle) {
    const probe = { canMutate: true, apiId: snapshot.apiId, key: snapshot.key };
    const token = selectionToken(probe);
    if (state.mutations.has(token)) return;
    if (state.records.some(record => record.apiId === snapshot.apiId)) { handle?.dismiss(); showToast(`${snapshot.name} is already in your saved companies.`, 'success'); return; }
    const placeholder = { canMutate: true, apiId: snapshot.apiId, key: snapshot.key, pending: 'restore' };
    const mutation = beginMutation(placeholder, 'restore'); if (!mutation) return;
    const actionButton = handle?.toast.querySelector('.toast-action');
    if (actionButton) { actionButton.disabled = true; actionButton.textContent = 'Restoring…'; }
    let restoredPayload = null, uncertain = false;
    try {
      const { data } = await apiJson('/api/leads/save-company', { method: 'POST', body: { company: snapshot.company }, timeout: MUTATION_TIMEOUT_MS, signal: mutation.controller.signal });
      const returned = data?.company || data?.savedCompany;
      const returnedId = returned?.companyId ?? data?.companyId ?? data?.id;
      if ((typeof returnedId === 'string' || typeof returnedId === 'number') && String(returnedId).trim()) {
        restoredPayload = { ...snapshot.company, ...(returned && typeof returned === 'object' && !Array.isArray(returned) ? returned : {}), companyId: String(returnedId).trim() };
      }
    } catch (error) {
      if (isAuthRedirect(error) || isAbort(error)) return;
      uncertain = error.status === 0 || error.status === 408 || error.status >= 500;
      if (error.status === 409) restoredPayload = null;
      else {
        if (actionButton) { actionButton.disabled = false; actionButton.textContent = uncertain ? 'Check state' : 'Retry Undo'; }
        showNotice(`undo:${fnv1a(token)}`, {
          type: 'error', title: uncertain ? `Undo may have restored ${snapshot.name}` : `Could not restore ${snapshot.name}`,
          body: uncertain ? 'The server did not confirm the Undo request. Refresh saved companies before trying again to avoid a duplicate save.'
            : error.status === 403 ? 'Your current plan or permissions do not allow saving this company.' : error.message,
          actions: [{ label: 'Refresh saved companies', kind: 'secondary', onClick: () => { clearNotice(`undo:${fnv1a(token)}`); handle?.dismiss(); loadSavedCompanies({ background: true }); } }], dismissible: true
        });
        if (uncertain) handle?.dismiss();
        return;
      }
    } finally { endMutation(mutation); }

    handle?.dismiss();
    if (restoredPayload) {
      try {
        const parsed = makeSavedRecords({ companies: [restoredPayload] });
        const restored = parsed.records[0];
        if (restored?.canMutate) {
          insertRestoredRecord(restored, snapshot.originalIndex); clearNotice(`undo:${fnv1a(token)}`); renderDataWarnings();
          renderPreservingPosition(restored.key); focusAfterRemoval(restored.key, null);
          showToast(`${snapshot.name} restored.`, 'success'); announce(`${snapshot.name} restored to saved companies.`);
          return;
        }
      } catch {}
    }
    showToast(errorMessageForRestore(snapshot.name, uncertain), 'success');
    await loadSavedCompanies({ background: state.records.length > 0 });
  }
  function errorMessageForRestore(name, uncertain) {
    return uncertain ? `Checking whether ${name} was restored…` : `${name} restored. Refreshing its saved ID…`;
  }

  let confirmReturnFocus = null, confirmAccepted = false;
  function closeConfirmDialog() { if (dom.confirmDialog.open) dom.confirmDialog.close(); }
  function cleanupConfirmDialog() {
    restoreToastHost(); syncDialogOpenClass();
    const target = confirmReturnFocus, accepted = confirmAccepted;
    confirmReturnFocus = null; confirmAccepted = false;
    if (!accepted && !dialogFocusAlreadyMoved(dom.confirmDialog)) {
      if (target?.isConnected && !target.disabled) target.focus();
      else { dom.savedCountSummary.tabIndex = -1; dom.savedCountSummary.focus({ preventScroll: true }); }
    }
    maybeRefreshAfterDialog();
  }
  function openBulkRemoveConfirmation() {
    const records = selectedRecords();
    if (!records.length || state.mutationCount) return;
    confirmAccepted = false; confirmReturnFocus = dom.bulkRemoveBtn;
    dom.confirmDialogTitle.textContent = `Remove ${records.length} selected ${records.length === 1 ? 'company' : 'companies'}?`;
    const names = records.slice(0, 6).map(record => record.d.name);
    dom.confirmDialogBody.replaceChildren(...[
      el('p', { text: 'These companies will be removed from your saved list and from this report selection.' }),
      el('ul', { className: 'confirm-company-list' }, names.map(name => el('li', { text: name }))),
      records.length > names.length ? el('p', { className: 'confirm-more', text: `And ${records.length - names.length} more selected companies.` }) : null,
      el('p', { className: 'confirm-warning', text: 'Bulk removal does not offer a single Undo. Remove one company at a time if you want an Undo action.' })
    ].filter(Boolean));
    dom.confirmAcceptBtn.textContent = `Remove ${records.length} ${records.length === 1 ? 'company' : 'companies'}`;
    dom.confirmAcceptBtn.onclick = () => {
      const chosen = records.slice();
      confirmAccepted = true; confirmReturnFocus = null;
      closeConfirmDialog(); bulkRemove(chosen);
    };
    document.body.classList.add('dialog-open'); dom.confirmDialog.showModal(); dom.confirmDialogTitle.focus();
  }
  async function bulkRemove(records) {
    const candidates = records.filter(record => record.canMutate && !record.pending);
    if (!candidates.length) return;
    candidates.forEach(record => state.selected.delete(selectionToken(record)));
    let completed = 0, succeeded = 0; const failures = [];
    const update = () => showNotice('bulk-remove', {
      type: completed < candidates.length ? 'info' : failures.length ? 'warning' : 'success',
      title: completed < candidates.length ? `Removing saved companies · ${completed} of ${candidates.length} complete`
        : failures.length ? `Removed ${succeeded} of ${candidates.length} companies` : `Removed ${succeeded} ${succeeded === 1 ? 'company' : 'companies'}`,
      body: completed < candidates.length ? 'Keep this page open while the server confirms each removal.'
        : failures.length ? `${failures.length} could not be removed and remain selected below. ${failures.slice(0, 2).join(' ')}` : 'Your saved list and pagination have been updated.',
      actions: completed < candidates.length ? [] : failures.length ? [{ label: 'Refresh state', kind: 'secondary', onClick: () => { clearNotice('bulk-remove'); loadSavedCompanies({ background: true }); } }, { label: 'Dismiss', kind: 'quiet', onClick: () => clearNotice('bulk-remove') }] : [{ label: 'Dismiss', kind: 'quiet', onClick: () => clearNotice('bulk-remove') }]
    });
    update(); dom.main.scrollTop = Math.min(dom.main.scrollTop, dom.noticeHost.offsetTop);
    let cursor = 0;
    async function worker() {
      while (cursor < candidates.length) {
        const record = candidates[cursor++];
        const result = await performRemove(record, { bulk: true });
        completed++; if (result.ok) succeeded++;
        else {
          state.selected.add(selectionToken(record));
          failures.push(`${record.d.name}: ${result.error?.message || 'not removed'}`);
        }
        syncSelectionUI(); update();
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, candidates.length) }, worker));
    announce(`Bulk removal finished. ${succeeded} removed${failures.length ? `, ${failures.length} failed` : ''}.`);
    focusAfterRemoval(getProcessedRecords()[0]?.key, null);
  }


  const MAX_LOGO_BYTES = 2 * 1024 * 1024;
  const MAX_LOGO_DIMENSION = 4096;
  const MAX_LOGO_PIXELS = 16 * 1024 * 1024;
  function reportType() { return dom.reportForm.querySelector('input[name="reportType"]:checked')?.value || 'standard'; }
  function currentReportQuote(type = reportType()) {
    const pricing = state.plan.pricing || readReportPricing(null);
    const count = (state.report.ids || []).length;
    if (pricing.sizeBased) {
      const isAgency = state.plan.tier === 'agency';
      if (type === 'white_label') {
        const base = Math.max(pricing.minCredits, Math.ceil(count / pricing.companiesPerCredit));
        const cost = count > 0 ? (isAgency ? Math.ceil(base * (100 - pricing.agencyDiscountPercent) / 100) : base) : null;
        const enabled = state.plan.status === 'ready' && pricing.whiteLabelEnabled && count > 0 && Boolean(state.plan.reportBalance);
        return { type, cost, enabled, known: cost !== null, legacy: false, sizeBased: true, isAgency, count };
      }
      const enabled = state.plan.status === 'ready' && pricing.standardEnabled;
      return { type, cost: 0, enabled, known: true, legacy: false, sizeBased: true, isAgency, count };
    }
    if (type === 'white_label') {
      const cost = pricing.whiteLabelCost;
      const enabled = state.plan.status === 'ready' && pricing.whiteLabelEnabled !== false && cost !== null && (cost === 0 || Boolean(state.plan.reportBalance));
      return { type, cost, enabled, known: cost !== null, legacy: !pricing.quoted };
    }
    const legacyAgency = state.plan.tier === 'agency' && pricing.standardCost === null;
    const cost = legacyAgency ? 0 : pricing.standardCost;
    const enabled = state.plan.status === 'ready' && pricing.standardEnabled !== false && cost !== null;
    return { type, cost, enabled, known: cost !== null, legacy: legacyAgency };
  }
  function reportIdsSignature(ids) { return ids.join('|'); }
  function setReportStatus(message, kind = 'error') {
    if (!message) { dom.reportStatus.hidden = true; dom.reportStatus.textContent = ''; return; }
    dom.reportStatus.hidden = false; dom.reportStatus.textContent = message;
    dom.reportStatus.className = `form-message ${kind === 'error' ? 'is-error' : 'is-status'}`;
    dom.reportStatus.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  }
  function renderReportPlanNote() {
    dom.reportPlanNote.replaceChildren();
    const balance = state.plan.reportBalance;
    if (state.plan.status === 'loading') {
      dom.reportPlanNote.className = 'report-plan-note is-loading';
      dom.reportPlanNote.append(el('span', { className: 'plan-spinner', attrs: { 'aria-hidden': 'true' } }), el('span', { text: 'Checking report eligibility and credit balance…' }));
      return;
    }
    if (state.plan.status !== 'ready' || !balance) {
      dom.reportPlanNote.className = 'report-plan-note is-warning';
      const retry = el('button', { className: 'text-btn', text: 'Retry plan status', attrs: { type: 'button' } });
      retry.addEventListener('click', () => loadPlan());
      dom.reportPlanNote.append(el('span', { text: state.plan.status === 'ready' ? 'Report credit balance is unavailable. Paid report choices are paused.' : 'Plan and report pricing are unavailable. Your companies and branding choices are preserved.' }), retry);
      return;
    }
    dom.reportPlanNote.className = 'report-plan-note';
    const tierLabel = dom.planName.textContent || 'Workspace plan';
    dom.reportPlanNote.append(el('span', { text: `${tierLabel} · ${balance.totalLeft.toLocaleString()} ${balance.totalLeft === 1 ? 'credit' : 'credits'} available. The server confirms final eligibility and pricing.` }));
  }
  function syncReportDialog() {
    if (!dom.reportDialog.open) return;
    renderReportPlanNote();
    const standardRadio = dom.reportForm.querySelector('input[value="standard"]');
    const whiteRadio = dom.reportForm.querySelector('input[value="white_label"]');
    if (state.report.success) {
      standardRadio.disabled = true; whiteRadio.disabled = true;
      dom.customAgencyName.disabled = true; dom.customColor.disabled = true; dom.logoInput.disabled = true; dom.removeLogoBtn.disabled = true;
      dom.reportRetryWrap.hidden = true; dom.reportSubmitBtn.disabled = false; dom.reportSubmitBtn.removeAttribute('aria-busy');
      dom.reportSubmitBtn.textContent = 'Download PDF again'; dom.reportCancelBtn.textContent = 'Done';
      dom.reportCostNote.textContent = 'Your PDF is ready. Downloading it again uses the generated file and does not send another report request.';
      return;
    }
    const standard = currentReportQuote('standard'), white = currentReportQuote('white_label');
    const whiteBalance = state.plan.reportBalance?.totalLeft ?? null;
    standardRadio.disabled = state.report.pending || !standard.enabled;
    whiteRadio.disabled = state.report.pending || !white.enabled || (white.cost > 0 && (whiteBalance === null || whiteBalance < white.cost));
    dom.standardOption.classList.toggle('is-disabled', standardRadio.disabled);
    dom.whiteLabelOption.classList.toggle('is-disabled', whiteRadio.disabled);
    if (pricingStandardForbidden()) dom.standardDescription.textContent = 'Standard reports are not available on your current plan.';
    else if (standard.sizeBased) {
      const limit = state.plan.pricing?.freeStandardDailyLimit ?? 10;
      dom.standardDescription.textContent = `Free · includes Skyline branding · ${limit} free ${limit === 1 ? 'report' : 'reports'} per day.`;
    }
    else if (standard.known) dom.standardDescription.textContent = standard.cost === 0
      ? `${standard.legacy ? 'Included with Agency' : 'No credit charge quoted'} · includes Skyline branding.`
      : `${standard.cost} ${standard.cost === 1 ? 'credit' : 'credits'} · includes Skyline branding.`;
    else dom.standardDescription.textContent = 'A server price quote is required for Standard reports on this plan. None was provided.';
    if (state.plan.pricing?.whiteLabelEnabled === false) dom.whiteLabelDescription.textContent = 'White-Label reports are not available on your current plan.';
    else if (white.sizeBased && white.known) {
      const units = `${white.cost} ${white.cost === 1 ? 'credit' : 'credits'}`;
      const scope = `for ${white.count} ${white.count === 1 ? 'company' : 'companies'}`;
      const discount = white.isAgency && state.plan.pricing?.agencyDiscountPercent ? ` · Agency ${state.plan.pricing.agencyDiscountPercent}% off applied` : '';
      if (white.cost > 0 && whiteBalance !== null && whiteBalance < white.cost) dom.whiteLabelDescription.textContent = `${units} ${scope}${discount} · only ${whiteBalance} available.`;
      else dom.whiteLabelDescription.textContent = `${units} ${scope}${discount} · adds your agency branding.`;
    }
    else if (!white.known) dom.whiteLabelDescription.textContent = 'White-Label pricing is unavailable. Retry plan status.';
    else if (white.cost > 0 && whiteBalance === null) dom.whiteLabelDescription.textContent = `${white.cost} credits · credit balance unavailable.`;
    else if (white.cost > 0 && whiteBalance < white.cost) dom.whiteLabelDescription.textContent = `${white.cost} credits required · ${whiteBalance} available.`;
    else dom.whiteLabelDescription.textContent = white.cost === 0 ? 'No credit charge quoted · adds your agency branding.' : `${white.cost} ${white.cost === 1 ? 'credit' : 'credits'} · adds your agency branding.`;
    const selectedRadio = dom.reportForm.querySelector('input[name="reportType"]:checked');
    if (!selectedRadio || selectedRadio.disabled) {
      const fallback = !standardRadio.disabled ? standardRadio : !whiteRadio.disabled ? whiteRadio : null;
      if (fallback) fallback.checked = true;
    }
    const type = reportType(), isWhite = type === 'white_label';
    dom.brandingSection.hidden = !isWhite;
    dom.standardOption.classList.toggle('is-selected', !isWhite && !standardRadio.disabled);
    dom.whiteLabelOption.classList.toggle('is-selected', isWhite && !whiteRadio.disabled);
    const quote = currentReportQuote(type), chosen = type === 'white_label' ? whiteRadio : standardRadio;
    const needsUncertainConfirm = !dom.reportRetryWrap.hidden && !dom.reportRetryConfirm.checked;
    dom.reportSubmitBtn.disabled = state.report.pending || chosen.disabled || needsUncertainConfirm;
    if (!state.report.pending) {
      if (chosen.disabled) {
        dom.reportSubmitBtn.textContent = 'Generate PDF';
        dom.reportCostNote.textContent = state.plan.status !== 'ready' ? 'Report pricing or usage is unavailable. Retry plan status before generating a report.'
          : 'No report format is currently available. Review the eligibility messages above or contact support.';
      } else if (quote.cost > 0) {
        dom.reportSubmitBtn.textContent = `Confirm · ${quote.cost} ${quote.cost === 1 ? 'credit' : 'credits'}`;
        dom.reportCostNote.textContent = `This request is quoted at ${quote.cost} ${quote.cost === 1 ? 'credit' : 'credits'} for ${state.report.ids.length} ${state.report.ids.length === 1 ? 'company' : 'companies'}. Select Confirm to ask the server to generate and charge for this PDF.`;
      } else {
        dom.reportSubmitBtn.textContent = 'Generate PDF';
        dom.reportCostNote.textContent = `Quoted cost: 0 credits for ${state.report.ids.length} ${state.report.ids.length === 1 ? 'company' : 'companies'}. Select Generate PDF to confirm.`;
      }
    }
  }
  function pricingStandardForbidden() { return state.plan.pricing?.standardEnabled === false; }
  function setReportControlsLocked(locked) {
    for (const control of dom.reportForm.querySelectorAll('input[name="reportType"], #customAgencyName, #customColor, #logoInput, #removeLogoBtn, #reportRetryConfirm')) control.disabled = locked;
    dom.reportCloseBtn.disabled = false; dom.reportCancelBtn.disabled = false;
    dom.reportCancelBtn.textContent = locked ? 'Stop waiting' : 'Cancel';
    dom.reportCloseBtn.setAttribute('aria-label', locked ? 'Stop waiting and close report dialog' : 'Close report dialog');
  }
  function resetReportDraft() {
    state.report.pdfBlob = null; state.report.filename = '';
    state.report.logoToken++;
    state.report.logo = null; state.report.uncertain = false; state.report.success = false; state.report.keepDraft = false;
    dom.reportForm.reset(); dom.customColor.value = '#00DFFF'; dom.logoInput.value = '';
    dom.logoPreview.removeAttribute('src'); dom.logoPreviewContainer.hidden = true; dom.logoFileName.textContent = ''; dom.logoFileMeta.textContent = '';
    dom.reportRetryWrap.hidden = true; dom.reportRetryConfirm.checked = false; setReportStatus('');
  }
  function openReportDialog(origin) {
    if (dom.reportDialog.open || state.report.pending) return;
    reconcileSelection(); const records = selectedRecords();
    if (!records.length) { showToast('Select at least one company for the report.', 'error', origin); syncSelectionUI(); return; }
    if (records.length > MAX_REPORT_SELECTION) { showToast(`Reports are limited to ${MAX_REPORT_SELECTION} companies.`, 'error', origin); return; }
    const ids = records.map(record => record.apiId);
    const sameDraft = state.report.keepDraft && reportIdsSignature(ids) === reportIdsSignature(state.report.ids);
    if (!sameDraft) resetReportDraft();
    state.report.ids = ids; state.report.returnFocus = origin || document.activeElement; state.report.version++;
    dom.reportSummary.textContent = `${records.length} selected ${records.length === 1 ? 'company' : 'companies'} · up to ${MAX_REPORT_SELECTION} per report`;
    dom.reportSelectedCount.textContent = `${records.length} ${records.length === 1 ? 'company' : 'companies'}`;
    dom.reportCompanyList.replaceChildren(...records.map(record => el('li', {}, el('span', { text: record.d.name }), record.d.domain ? el('small', { text: record.d.domain }) : null)));
    if (state.report.uncertain) dom.reportRetryWrap.hidden = false;
    setReportControlsLocked(false); dom.reportDialogBody.scrollTop = 0;
    document.body.classList.add('dialog-open'); dom.reportDialog.showModal(); syncReportDialog(); dom.reportDialogTitle.focus();
  }
  function cleanupReportDialog() {
    if (state.report.success && !state.report.keepDraft) { state.report.pdfBlob = null; state.report.filename = ''; state.report.success = false; }
    restoreToastHost(); syncDialogOpenClass();
    if (!state.report.pending) setReportControlsLocked(false);
    const target = state.report.returnFocus; state.report.returnFocus = null;
    if (!dialogFocusAlreadyMoved(dom.reportDialog)) { if (target?.isConnected && !target.disabled) target.focus(); else dom.generateReportBtn.focus?.(); }
    maybeRefreshAfterDialog();
  }
  function stopWaitingForReport() {
    if (!state.report.pending) { state.report.keepDraft = true; dom.reportDialog.close(); return; }
    const controller = state.report.controller;
    state.report.stopRequested = true; state.report.keepDraft = true; state.report.uncertain = true; state.report.version++;
    dom.reportRetryWrap.hidden = false; dom.reportRetryConfirm.checked = false;
    try { controller?.abort('stop-waiting'); } catch {}
    dom.reportDialog.close();
    showNotice('report-interrupted', {
      type: 'warning', title: 'Stopped waiting for the report response',
      body: 'Closing this view does not cancel work on the server. The report may still complete, and any quoted credits may already have been used. Check plan usage before requesting another PDF.',
      actions: [
        { label: 'Refresh plan usage', kind: 'secondary', onClick: () => loadPlan() },
        { label: 'Review selection', kind: 'quiet', onClick: () => { clearNotice('report-interrupted'); openReportDialog(dom.generateReportBtn); } },
        { label: 'Dismiss', kind: 'quiet', onClick: () => clearNotice('report-interrupted') }
      ]
    });
  }

  function readFileDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('The logo could not be read.'));
      reader.onerror = () => reject(new Error('The logo could not be read. Choose the file again.'));
      reader.onabort = () => reject(new Error('Logo reading was interrupted.'));
      reader.readAsDataURL(file);
    });
  }
  function decodeLogo(dataUrl) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        const width = image.naturalWidth, height = image.naturalHeight;
        if (!width || !height || width > MAX_LOGO_DIMENSION || height > MAX_LOGO_DIMENSION || width * height > MAX_LOGO_PIXELS) {
          reject(new Error(`Logo dimensions must be between 1×1 and ${MAX_LOGO_DIMENSION}×${MAX_LOGO_DIMENSION}, within 16 megapixels.`));
        } else resolve({ width, height });
      };
      image.onerror = () => reject(new Error('The selected file is not a readable PNG or JPEG image.'));
      image.src = dataUrl;
    });
  }
  async function hasExpectedImageSignature(file, mime) {
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (mime === 'image/png') return bytes.length >= 8 && [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((byte, index) => bytes[index] === byte);
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  async function handleLogoFile(file) {
    const token = ++state.report.logoToken;
    state.report.logo = null; dom.logoPreviewContainer.hidden = true; dom.logoPreview.removeAttribute('src'); setReportStatus('');
    if (!file) return;
    try {
      if (!['image/png', 'image/jpeg'].includes(file.type)) throw new Error('Choose a PNG or JPEG image. SVG and other formats are not accepted.');
      if (!file.size || file.size > MAX_LOGO_BYTES) throw new Error('The logo must be larger than 0 bytes and no more than 2 MB.');
      if (!(await hasExpectedImageSignature(file, file.type))) throw new Error('The file contents do not match its PNG or JPEG format.');
      const dataUrl = await readFileDataUrl(file);
      if (token !== state.report.logoToken || !dom.reportDialog.open) return;
      const dimensions = await decodeLogo(dataUrl);
      if (token !== state.report.logoToken || !dom.reportDialog.open) return;
      state.report.logo = { dataUrl, name: clampText(file.name, 160) || 'agency-logo', ...dimensions };
      dom.logoPreview.src = dataUrl; dom.logoFileName.textContent = state.report.logo.name;
      dom.logoFileMeta.textContent = `${dimensions.width}×${dimensions.height} · ${(file.size / 1024).toFixed(file.size < 10240 ? 1 : 0)} KB`;
      dom.logoPreviewContainer.hidden = false; announce('Agency logo ready for this report.');
    } catch (error) {
      if (token !== state.report.logoToken) return;
      dom.logoInput.value = ''; setReportStatus(error.message || 'The logo could not be used.'); dom.reportStatus.focus();
    }
  }
  function clearLogo() {
    state.report.logoToken++; state.report.logo = null; dom.logoInput.value = '';
    dom.logoPreview.removeAttribute('src'); dom.logoPreviewContainer.hidden = true; setReportStatus(''); dom.logoInput.focus();
  }

  function triggerPdfDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = el('a', { attrs: { href: url, download: filename } });
    document.body.append(anchor);
    try { anchor.click(); }
    finally { anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
  }
  function isUncertainReportError(error) {
    return ![400, 402, 403, 404, 409, 413, 422, 429].includes(error?.status);
  }
  async function submitReport(event) {
    event.preventDefault();
    if (state.report.success && state.report.pdfBlob) { triggerPdfDownload(state.report.pdfBlob, state.report.filename); return; }
    if (state.report.pending || state.report.success) return;
    syncReportDialog();
    const type = reportType(), isWhite = type === 'white_label', quote = currentReportQuote(type);
    const radio = dom.reportForm.querySelector(`input[value="${type}"]`);
    if (!quote.enabled || radio.disabled) { setReportStatus('This report format is not currently available. Review plan eligibility and pricing above.'); dom.reportStatus.focus(); return; }
    if (!dom.reportRetryWrap.hidden && !dom.reportRetryConfirm.checked) { setReportStatus('Confirm that you checked the prior request before generating another report.'); dom.reportRetryConfirm.focus(); return; }
    const agencyName = clampText(dom.customAgencyName.value, 121);
    if (agencyName.length > 120) { setReportStatus('Agency name must be 120 characters or fewer.'); dom.customAgencyName.focus(); return; }
    const color = /^#[0-9a-fA-F]{6}$/.test(dom.customColor.value) ? dom.customColor.value : '#00DFFF';
    let brandingOverride = null;
    if (isWhite) {
      if (!agencyName && !state.report.logo) { setReportStatus('Add an agency name or a valid logo for a White-Label report.'); dom.customAgencyName.focus(); return; }
      brandingOverride = { companyName: agencyName || 'Your Agency', primaryColor: color, logoUrl: state.report.logo?.dataUrl || null };
    }
    const ids = state.report.ids.slice();
    if (!ids.length || ids.length > MAX_REPORT_SELECTION || ids.some(id => !/^[A-Za-z0-9_-]{1,160}$/.test(id))) {
      setReportStatus('The selected saved IDs are no longer valid. Close this dialog and refresh saved companies.'); dom.reportStatus.focus(); return;
    }
    const version = ++state.report.version, controller = new AbortController();
    state.report.pending = true; state.report.controller = controller; state.report.stopRequested = false; state.report.uncertain = false;
    if (document.activeElement?.matches('#customAgencyName, #customColor, #logoInput, #removeLogoBtn, #reportRetryConfirm')) dom.reportStatus.focus();
    setReportControlsLocked(true); setButtonBusy(dom.reportSubmitBtn, true, 'Generating PDF…', 'Generate PDF');
    setReportStatus('Waiting for the server to generate your PDF. Keep this dialog open to receive the download.', 'status');
    try {
      const result = await apiPdf('/api/reports/generate', { body: { companyIds: ids, whiteLabel: isWhite, brandingOverride }, signal: controller.signal });
      if (version !== state.report.version || controller.signal.aborted || !dom.reportDialog.open) { return; }
      state.report.pdfBlob = result.blob; state.report.filename = result.filename; state.report.success = true; state.report.keepDraft = false;
      triggerPdfDownload(result.blob, result.filename);
      const idSet = new Set(ids);
      for (const token of [...state.selected]) { const record = recordByToken(token); if (record && idSet.has(record.apiId)) state.selected.delete(token); }
      syncSelectionUI(); clearNotice('report-interrupted');
      setReportControlsLocked(false); setButtonBusy(dom.reportSubmitBtn, false, '', 'Download PDF again');
      setReportStatus(`Report downloaded as ${result.filename}. If your browser blocked the download, select Download PDF again.`, 'status');
      dom.reportStatus.focus(); announce('Your PDF report was generated and downloaded.');
      state.plan.reportBalance = result.remaining !== null ? { totalLeft: result.remaining, explicitOnly: true } : null;
      loadPlan(); syncReportDialog();
    } catch (error) {
      if (isAuthRedirect(error) || version !== state.report.version) return;
      if (isAbort(error) && state.report.stopRequested) return;
      const uncertain = isAbort(error) || isUncertainReportError(error);
      state.report.uncertain = uncertain; state.report.keepDraft = true;
      dom.reportRetryWrap.hidden = !uncertain; dom.reportRetryConfirm.checked = false;
      let message = error.message || 'The report could not be generated. Your selections and branding are still here.';
      if (error.status === 402) message = message || 'You do not have enough research credits for this report.';
      else if (error.status === 403) message = message || 'Your current plan or permissions do not allow this report.';
      else if (error.status === 413) message = 'The report payload was too large. Use a smaller logo or fewer companies.';
      else if (error.status === 429) message = message || 'Too many report requests. Please wait and try again.';
      if (uncertain) message += ' The server may still have completed the request. Refresh plan usage and check before confirming a new attempt below.';
      setReportStatus(message); setReportControlsLocked(false); setButtonBusy(dom.reportSubmitBtn, false, '', 'Generate PDF'); syncReportDialog();
      dom.reportStatus.focus();
      if (error.status === 402) { state.plan.reportBalance = null; loadPlan(); }
    } finally {
      if (state.report.controller === controller) {
        state.report.pending = false; state.report.controller = null;
        if (dom.reportDialog.open && !state.report.success) { setReportControlsLocked(false); setButtonBusy(dom.reportSubmitBtn, false, '', 'Generate PDF'); syncReportDialog(); }
      }
    }
  }


  function bindBackdrop(dialog, onClose) {
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
    });
  }
  function installIcons() {
    dom.clearSearchBtn.append(icon('close', 17));
    dom.filterBtn.prepend(icon('filter', 17));
    dom.refreshBtn.append(icon('refresh', 19));
    dom.companyDialogClose.append(icon('close', 20));
    dom.filterCloseBtn.append(icon('close', 20));
    dom.reportCloseBtn.append(icon('close', 20));
    dom.generateReportBtn.prepend(icon('doc', 16));
    dom.confirmDialog.querySelector('.confirm-icon').append(icon('alert', 24));
    dom.loadMoreBtn.append(icon('chevron', 17));
  }
  function bindEvents() {
    installIcons();
    let searchTimer = null;
    dom.searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      const raw = dom.searchInput.value; dom.clearSearchBtn.hidden = !raw;
      searchTimer = setTimeout(() => {
        state.search = raw.trim(); resetViewPage(); persistViewToUrl(); renderCards();
      }, 150);
    });
    dom.searchInput.addEventListener('keydown', event => {
      if (event.key === 'Escape' && dom.searchInput.value) { event.preventDefault(); clearTimeout(searchTimer); clearSearch(); }
    });
    dom.clearSearchBtn.addEventListener('click', () => { clearTimeout(searchTimer); clearSearch(); dom.searchInput.focus(); });
    dom.sortSelect.addEventListener('change', () => {
      if (!ENUMS.sort.includes(dom.sortSelect.value)) return;
      state.sort = dom.sortSelect.value; resetViewPage(); persistViewToUrl(); renderCards();
      announce(`Saved companies sorted by ${dom.sortSelect.selectedOptions[0].textContent}.`);
    });
    dom.filterBtn.addEventListener('click', () => openFilterDialog(dom.filterBtn));
    dom.filterForm.addEventListener('input', updateFilterMatchCount);
    dom.filterForm.addEventListener('change', updateFilterMatchCount);
    dom.filterResetBtn.addEventListener('click', () => { writeFilterDraft(defaultFilters()); updateFilterMatchCount(); dom.filterIndustry.focus(); });
    dom.filterCancelBtn.addEventListener('click', closeFilterDialog);
    dom.filterCloseBtn.addEventListener('click', closeFilterDialog);
    dom.filterForm.addEventListener('submit', event => {
      event.preventDefault(); state.filters = readFilterDraft(); resetViewPage(); persistViewToUrl(); syncFilterBadge(); renderCards(); closeFilterDialog();
      const count = getProcessedRecords().length; announce(`Filters applied. ${count} matching ${count === 1 ? 'company' : 'companies'}.`);
    });
    dom.filterDialog.addEventListener('cancel', event => { event.preventDefault(); closeFilterDialog(); });
    dom.filterDialog.addEventListener('close', cleanupFilterDialog);
    bindBackdrop(dom.filterDialog, closeFilterDialog);

    dom.selectVisibleBtn.addEventListener('click', () => {
      const visible = getProcessedRecords().slice(0, state.visibleCount).filter(record => record.canMutate && !record.pending && !state.selected.has(selectionToken(record)));
      addSelection(visible, dom.selectVisibleBtn);
    });
    dom.selectMatchesBtn.addEventListener('click', () => {
      const matches = getProcessedRecords().filter(record => record.canMutate && !record.pending && !state.selected.has(selectionToken(record)));
      addSelection(matches, dom.selectMatchesBtn);
    });
    dom.clearSelectionBtn.addEventListener('click', () => {
      state.selected.clear(); syncSelectionUI(); announce('Report selection cleared.');
      if (!dom.selectVisibleBtn.disabled) dom.selectVisibleBtn.focus(); else dom.searchInput.focus();
    });
    dom.bulkRemoveBtn.addEventListener('click', openBulkRemoveConfirmation);
    dom.generateReportBtn.addEventListener('click', () => openReportDialog(dom.generateReportBtn));
    dom.createTemplateBtn.addEventListener('click', openTemplateModal);
    dom.publishCancel.addEventListener('click', closeTemplateModal);
    dom.publishSubmit.addEventListener('click', submitTemplateModal);
    dom.publishOverlay.addEventListener('click', (e) => { if (e.target === dom.publishOverlay) closeTemplateModal(); });
    dom.publishResultClose.addEventListener('click', closeTemplateModal);
    dom.publishResultAction.addEventListener('click', () => {
      window.location.href = dom.publishResultAction.dataset.action === 'mine' ? 'Discover.html?tab=mine' : 'Discover.html';
    });
    dom.loadMoreBtn.addEventListener('click', () => {
      const processed = getProcessedRecords(); if (state.visibleCount >= processed.length) return;
      const firstNewKey = processed[state.visibleCount]?.key || null;
      state.visibleCount = Math.min(state.visibleCount + PAGE_SIZE, processed.length);
      renderCards({ fromLoadMore: true, firstNewKey });
    });
    dom.refreshBtn.addEventListener('click', () => {
      if (dom.refreshBtn.disabled || dom.refreshBtn.getAttribute('aria-disabled') === 'true') return;
      loadSavedCompanies({ background: state.records.length > 0 });
    });
    dom.planError.addEventListener('click', loadPlan);
    dom.bootRetry.addEventListener('click', boot);

    dom.companyDialogClose.addEventListener('click', closeCompanyDialog);
    dom.companyDialog.addEventListener('cancel', event => { event.preventDefault(); closeCompanyDialog(); });
    dom.companyDialog.addEventListener('close', cleanupCompanyDialog);
    bindBackdrop(dom.companyDialog, closeCompanyDialog);

    dom.confirmCancelBtn.addEventListener('click', closeConfirmDialog);
    dom.confirmDialog.addEventListener('cancel', event => { event.preventDefault(); closeConfirmDialog(); });
    dom.confirmDialog.addEventListener('close', cleanupConfirmDialog);
    bindBackdrop(dom.confirmDialog, closeConfirmDialog);

    dom.reportForm.addEventListener('submit', submitReport);
    dom.reportForm.addEventListener('change', event => {
      if (event.target.matches('input[name="reportType"]')) { setReportStatus(''); syncReportDialog(); }
      if (event.target === dom.reportRetryConfirm) syncReportDialog();
      if (event.target === dom.logoInput) handleLogoFile(event.target.files?.[0] || null);
    });
    dom.reportRetryConfirm.addEventListener('change', syncReportDialog);
    dom.customAgencyName.addEventListener('input', () => setReportStatus(''));
    dom.removeLogoBtn.addEventListener('click', clearLogo);
    dom.reportCancelBtn.addEventListener('click', stopWaitingForReport);
    dom.reportCloseBtn.addEventListener('click', stopWaitingForReport);
    dom.reportDialog.addEventListener('cancel', event => { event.preventDefault(); if (!state.report.pending) stopWaitingForReport(); else setReportStatus('The server is still responding. Use Stop waiting to close without claiming the server cancelled the report.', 'status'); });
    dom.reportDialog.addEventListener('close', cleanupReportDialog);
    bindBackdrop(dom.reportDialog, () => {
      if (!state.report.pending) stopWaitingForReport();
      else setReportStatus('The report request is still in progress. Keep waiting for the download or explicitly select Stop waiting.', 'status');
    });
    [dom.companyDialog, dom.filterDialog, dom.reportDialog, dom.confirmDialog].forEach(dialog => dialog.addEventListener('keydown', event => trapDialogTab(dialog, event)));

    document.addEventListener('keydown', event => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'z' || anyDialogOpen()) return;
      const target = event.target;
      if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const undo = dom.toastHost.querySelector('.toast-action[aria-keyshortcuts]');
      if (undo?.isConnected && !undo.disabled) { event.preventDefault(); undo.click(); }
    });
    window.addEventListener('popstate', () => {
      if (!state.authReady) return;
      readViewFromUrl(); resetViewPage(); syncFilterBadge(); dom.clearSearchBtn.hidden = !state.search; renderCards();
    });
    window.addEventListener('pagehide', event => { if (!event.persisted) abortAllRequests(); });
    window.addEventListener('pageshow', event => {
      if (!event.persisted || !state.authReady || state.redirecting) return;
      state.savedVersion++; try { state.savedController?.abort('bfcache-restore'); } catch {}
      state.savedController = null; state.backgroundRefreshing = false;
      loadSavedCompanies({ background: state.records.length > 0, deferIfBusy: true }); loadPlan();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.authReady && Date.now() - state.lastLoadedAt > 60000) loadSavedCompanies({ background: state.records.length > 0, deferIfBusy: true });
    });
    let positionFrame = 0;
    const reposition = () => {
      if (positionFrame || !dom.toastHost.children.length) return;
      positionFrame = requestAnimationFrame(() => { positionFrame = 0; positionToastHost(); });
    };
    dom.main.addEventListener('scroll', reposition, { passive: true });
    window.addEventListener('resize', reposition, { passive: true });
  }

  bindEvents();
  boot();
})();
