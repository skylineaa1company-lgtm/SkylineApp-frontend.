/* commandBar.js — "Ask Skyline" command palette (Pass 1 · Feature 2)
 * Self-injecting: adds a floating pill + Ctrl+K overlay to every app page.
 * Zero AI cost: deterministic commands, live account answers from /me. */
(() => {
  'use strict';
  const API = 'https://skyline-backend-8s0b.onrender.com';

  const pageKey = (() => {
    const p = (location.pathname.split('/').pop() || '').toLowerCase();
    if (p.startsWith('home')) return 'home';
    if (p.startsWith('results')) return 'results';
    if (p.startsWith('saved')) return 'saved';
    if (p.startsWith('settings')) return 'settings';
    if (p.startsWith('discover')) return 'discover';
    if (p.startsWith('welcome')) return 'welcome';
    return 'other';
  })();

  let meCache = null, meAt = 0;
  async function getMe() {
    if (meCache && Date.now() - meAt < 30000) return meCache;
    try {
      const r = await fetch(`${API}/api/subscription/me`, { credentials: 'include' });
      if (r.ok) { const j = await r.json(); if (j && j.ok) { meCache = j; meAt = Date.now(); } }
    } catch (_) { /* offline — answers degrade gracefully */ }
    return meCache;
  }

  const fmt = (n) => Number(n || 0).toLocaleString();

  async function answerCredits() {
    const me = await getMe();
    if (!me) return { title: 'Credits', lines: ['Could not load your balance right now. Check Settings → billing.'] };
    const u = me.usage || {};
    const total = u.remaining != null ? u.remaining : Math.max(0, (u.creditLimit || 0) - (u.creditsUsed || 0));
    const lines = [`Plan: ${me.tier || 'free'}.`];
    if (u.bonusCredits) lines.push(`Includes ${fmt(u.bonusCredits)} pack credits (expire ${u.bonusExpiresAt ? new Date(u.bonusExpiresAt).toLocaleDateString() : 'later'}).`);
    else lines.push('No credit pack on this account.');
    if (u.resetsAt) lines.push(`Monthly allowance resets ${new Date(u.resetsAt).toLocaleDateString()}.`);
    else lines.push('Free tier credits are lifetime.');
    return { title: 'Your research credits', big: fmt(total), lines };
  }

  async function answerHelp() {
    return {
      title: 'Quick help',
      lines: [
        'Runs cost research credits — you only pay per company delivered.',
        'Templates on Discover share targeting criteria, never anyone’s results.',
        'Select saved companies to build a PDF report or outreach drafts.',
        'More: open the Help page from the list below.'
      ]
    };
  }

  const GLOBAL = [
    { id: 'credits', label: 'My credits & balance', hint: 'answer', keywords: 'credits balance remaining usage how many', run: answerCredits },
    { id: 'plan', label: 'Plan & billing', hint: 'open', keywords: 'plan subscription upgrade billing pricing', nav: 'Settings.html' },
    { id: 'search', label: 'New search… (type: search fintech CEOs)', hint: 'action', keywords: 'search find leads new query run', mode: 'search' },
    { id: 'discover', label: 'Discover templates', hint: 'open', keywords: 'discover templates marketplace browse', nav: 'Discover.html?tab=discover' },
    { id: 'mine', label: 'My templates & earnings', hint: 'open', keywords: 'my templates earnings money creator', nav: 'Discover.html?tab=mine' },
    { id: 'saved', label: 'Saved companies', hint: 'open', keywords: 'saved companies library list', nav: 'Saved.html' },
    { id: 'history', label: 'Search history', hint: 'open', keywords: 'history jobs runs past searches', nav: 'History.html' },
    { id: 'help', label: 'Help & FAQ', hint: 'answer', keywords: 'help faq how do i support question', run: answerHelp, nav2: 'Help.html' },
    { id: 'settings', label: 'Settings & profile', hint: 'open', keywords: 'settings profile account password location', nav: 'Settings.html' },
    { id: 'home', label: 'Home', hint: 'open', keywords: 'home start dashboard', nav: 'Home.html' }
  ];

  const PAGE = {
    results: [
      { id: 'select-all', label: 'Select all companies', hint: 'page', keywords: 'select all mark', evt: true },
      { id: 'clear-selection', label: 'Clear selection', hint: 'page', keywords: 'clear deselect unselect', evt: true },
      { id: 'draft-outreach', label: 'Draft outreach emails', hint: 'page', keywords: 'outreach email draft write', evt: true }
    ],
    saved: [
      { id: 'select-all', label: 'Select all companies', hint: 'page', keywords: 'select all mark', evt: true },
      { id: 'clear-selection', label: 'Clear selection', hint: 'page', keywords: 'clear deselect unselect', evt: true },
      { id: 'draft-outreach', label: 'Draft outreach emails', hint: 'page', keywords: 'outreach email draft write', evt: true },
      { id: 'report', label: 'Generate PDF report', hint: 'page', keywords: 'report pdf generate download', evt: true }
    ]
  };

  function tokens(q) { return q.toLowerCase().split(/\s+/).filter(Boolean); }

  function score(cmd, q) {
    const hay = (cmd.label + ' ' + (cmd.keywords || '')).toLowerCase();
    const ts = tokens(q);
    let s = 0;
    if (hay.startsWith(q)) s += 120;
    for (const t of ts) {
      if (hay.split(/\s+/).some((w) => w.startsWith(t))) s += 30;
      else if (hay.includes(t)) s += 10;
    }
    return s;
  }

  function searchQuery(q) {
    const m = q.match(/^(?:search|find|new search|run)\s*:?\s+(.+)$/i);
    return m ? m[1].trim() : null;
  }

  function build() {
    const overlay = document.createElement('div');
    overlay.className = 'skb-overlay';
    overlay.innerHTML = `
      <div class="skb-panel" role="dialog" aria-modal="true" aria-label="Ask Skyline">
        <div class="skb-input-row">
          <span class="skb-spark" aria-hidden="true">✦</span>
          <input class="skb-input" type="text" autocomplete="off" spellcheck="false"
                 placeholder="Ask Skyline — try: my credits · search fintech CEOs · export saved" aria-label="Ask Skyline">
        </div>
        <ul class="skb-list" role="listbox"></ul>
        <div class="skb-answer" hidden></div>
        <div class="skb-foot"><span>↑↓ navigate</span><span>⏎ run</span><span>esc close</span></div>
      </div>`;
    document.body.appendChild(overlay);

    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'skb-pill';
    pill.innerHTML = '<span aria-hidden="true">✦</span><span class="skb-pill-text">Ask Skyline</span><kbd>Ctrl K</kbd>';
    pill.setAttribute('aria-label', 'Ask Skyline command bar — drag to move, click to open');
    pill.title = 'Drag to move · click to open · Shift-click to reset position';
    document.body.appendChild(pill);

    // ── Movable pill: drag to reposition (edge-snapped + persisted), mini when idle ──
    const POS_KEY = 'skb_pill_pos_v1';
    const clampP = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
    const defaultPos = () => ({ right: 18, bottom: 84 }); // clears the bottom-nav Settings button
    function loadPos() {
      try {
        const v = JSON.parse(localStorage.getItem(POS_KEY));
        if (v && Number.isFinite(v.right) && Number.isFinite(v.bottom)) return v;
      } catch (_) {}
      return defaultPos();
    }
    function applyPos(p) {
      pill.style.right = clampP(p.right, 10, innerWidth - pill.offsetWidth - 10) + 'px';
      pill.style.bottom = clampP(p.bottom, 10, innerHeight - pill.offsetHeight - 10) + 'px';
    }
    applyPos(loadPos());
    window.addEventListener('resize', () => {
      const r = parseFloat(pill.style.right) || 18, b = parseFloat(pill.style.bottom) || 84;
      applyPos({ right: r, bottom: b });
    });
    let miniTimer = null;
    function expandPill() {
      pill.classList.remove('skb-mini');
      clearTimeout(miniTimer);
      miniTimer = setTimeout(() => pill.classList.add('skb-mini'), 4000);
    }
    expandPill();
    pill.addEventListener('pointerenter', expandPill);
    pill.addEventListener('focus', expandPill);

    const input = overlay.querySelector('.skb-input');
    const listEl = overlay.querySelector('.skb-list');
    const answerEl = overlay.querySelector('.skb-answer');
    let items = [], sel = 0;

    function commands() {
      return (PAGE[pageKey] || []).concat(GLOBAL);
    }

    function renderAnswer(a) {
      answerEl.hidden = false;
      answerEl.innerHTML = `<h4>${a.title || 'Answer'}</h4>${a.big ? `<div class="skb-big">${a.big}</div>` : ''}` +
        (a.lines || []).map((l) => `<p>${String(l).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}</p>`).join('');
    }

    function render() {
      const q = input.value.trim();
      answerEl.hidden = true;
      answerEl.innerHTML = '';
      const sq = searchQuery(q);
      if (sq) {
        items = [{ id: '__search', label: `Search Skyline for “${sq}”`, hint: '⏎ run', _q: sq }];
      } else if (!q) {
        items = commands().slice(0, 8);
      } else {
        items = commands()
          .map((c) => ({ c, s: score(c, q) }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s)
          .slice(0, 8)
          .map((x) => x.c);
        if (!items.length) items = [{ id: '__search', label: `Search Skyline for “${q}”`, hint: '⏎ run', _q: q }];
      }
      sel = 0;
      listEl.innerHTML = items.map((it, k) =>
        `<li class="skb-item" role="option" data-k="${k}" aria-selected="${k === 0}">` +
        `<span>${String(it.label).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}</span>` +
        `<span class="skb-item-hint">${it.hint || ''}</span></li>`).join('');
    }

    function highlight() {
      listEl.querySelectorAll('.skb-item').forEach((li, k) => li.setAttribute('aria-selected', String(k === sel)));
    }

    async function runItem(it) {
      if (!it) return;
      if (it.id === '__search' || it._q) {
        location.href = `Home.html?q=${encodeURIComponent(it._q)}`;
        return;
      }
      if (it.evt) {
        window.dispatchEvent(new CustomEvent('skyline-cmd', { detail: { id: it.id } }));
        close();
        return;
      }
      if (it.mode === 'search') {
        const q = input.value.trim().replace(/^(?:search|find|new search|run)\s*:?\s*/i, '');
        location.href = `Home.html?q=${encodeURIComponent(q)}`;
        return;
      }
      if (it.run) {
        renderAnswer({ title: 'Loading…', lines: [] });
        try { renderAnswer(await it.run()); } catch (_) { renderAnswer({ title: 'Oops', lines: ['That answer failed to load.'] }); }
        return;
      }
      if (it.nav) location.href = it.nav;
    }

    function open() {
      overlay.setAttribute('open', '');
      input.value = '';
      render();
      setTimeout(() => input.focus(), 10);
    }
    function close() { overlay.removeAttribute('open'); }

    let drag = null, suppressClick = false;
    pill.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, right: parseFloat(pill.style.right) || 18, bottom: parseFloat(pill.style.bottom) || 84, moved: false };
      try { pill.setPointerCapture(e.pointerId); } catch (_) {}
    });
    pill.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      drag.moved = true;
      pill.classList.add('skb-dragging');
      applyPos({ right: drag.right - dx, bottom: drag.bottom - dy });
    });
    pill.addEventListener('pointerup', () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      pill.classList.remove('skb-dragging');
      if (!moved) return;
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 250);
      const r = parseFloat(pill.style.right) || 18, b = parseFloat(pill.style.bottom) || 84;
      const snapRight = (innerWidth - (r + pill.offsetWidth)) <= r;
      const snapped = {
        right: snapRight ? 14 : Math.max(innerWidth - pill.offsetWidth - 14, 10),
        bottom: b
      };
      pill.classList.add('skb-snap');
      applyPos(snapped);
      setTimeout(() => pill.classList.remove('skb-snap'), 220);
      try {
        localStorage.setItem(POS_KEY, JSON.stringify({ right: parseFloat(pill.style.right), bottom: parseFloat(pill.style.bottom) }));
      } catch (_) {}
    });
    pill.addEventListener('click', (e) => {
      if (suppressClick) return;
      if (e.shiftKey) {
        try { localStorage.removeItem(POS_KEY); } catch (_) {}
        pill.classList.add('skb-snap');
        applyPos(defaultPos());
        setTimeout(() => pill.classList.remove('skb-snap'), 220);
        return;
      }
      open();
    });
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    listEl.addEventListener('click', (e) => {
      const li = e.target.closest('.skb-item');
      if (li) runItem(items[Number(li.dataset.k)]);
    });
    input.addEventListener('input', render);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, items.length - 1); highlight(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); highlight(); }
      else if (e.key === 'Enter') { e.preventDefault(); runItem(items[sel]); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        overlay.hasAttribute('open') ? close() : open();
      } else if (e.key === 'Escape' && overlay.hasAttribute('open')) {
        close();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
