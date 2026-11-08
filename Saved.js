/* Saved.js — Saved companies page (plain, no backend yet) */

(() => {
  'use strict';

  // ✅ Dummy data — no backend connection yet
  const DUMMY_SAVED = [
    {
      name: 'Rhillane',
      industry: 'Digital Marketing',
      location: 'Tangier, Morocco',
      description: 'Digital marketing agency focused on SEO, online advertising, and web development.',
      savedDate: 'Nov 8, 2026',
      teamSize: 'Not confirmed',
      avatar: { text: 'R', color: 'avatar-g3', leaf: true }
    },
    {
      name: 'GrowthBridge Agency',
      industry: 'Marketing agency',
      location: 'Lagos, Nigeria',
      description: 'Helps small businesses improve their digital growth.',
      savedDate: 'Nov 8, 2026',
      teamSize: 'Small team',
      avatar: { text: 'GB', color: 'avatar-g4', leaf: false }
    },
    {
      name: 'Digital Tide',
      industry: 'Digital marketing',
      location: 'Canada',
      description: 'Provides digital strategy and marketing services.',
      savedDate: 'Nov 8, 2026',
      teamSize: 'Small team',
      avatar: { text: 'DT', color: 'avatar-g1', leaf: false }
    }
  ];

  const el = {
    savedList: document.getElementById('savedList'),
    savedCount: document.getElementById('savedCount'),
  };

  const esc = s => String(s).replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[ch]));

  function barChartIcon() {
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M18 20V10M12 20V4M6 20v-6"/>
    </svg>`;
  }

  function pinIcon() {
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
      <circle cx="12" cy="10" r="3"/>
    </svg>`;
  }

  function calendarIcon() {
    return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2">
      <rect x="3" y="5" width="18" height="16" rx="2"/>
      <path d="M3 9h18M8 3v4M16 3v4"/>
    </svg>`;
  }

  function peopleIcon() {
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>`;
  }

  function chevronIcon() {
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M9 6l6 6-6 6"/>
    </svg>`;
  }

  function trashIcon() {
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
      <path d="M10 11v6M14 11v6"/>
    </svg>`;
  }

  function bookmarkIcon(filled) {
    return `<svg viewBox="0 0 24 24" width="16" height="16" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
      <path d="M6 3h12v18l-6-4-6 4z"/>
    </svg>`;
  }

  function savedCardHTML(c, idx) {
    const initialsHtml = esc(c.avatar.text);
    return `
      <article class="saved-card" data-idx="${idx}">
        <div class="card-left">
          <div class="card-head">
            <div class="card-avatar ${c.avatar.color}">
              <span>${initialsHtml}</span>
              ${c.avatar.leaf ? '<i class="avatar-leaf" aria-hidden="true"></i>' : ''}
            </div>
            <div class="card-headtext">
              <h3 class="card-name">${esc(c.name)}</h3>
              <div class="card-meta">
                <span class="meta-item">${barChartIcon()}<span>${esc(c.industry)}</span></span>
                <span class="meta-item">${pinIcon()}<span>${esc(c.location)}</span></span>
              </div>
            </div>
          </div>
          <p class="card-desc">${esc(c.description)}</p>
          <div class="card-date">${calendarIcon()}<span>Saved ${esc(c.savedDate)}</span></div>
        </div>

        <div class="card-right">
          <button class="bookmark-badge" type="button" aria-label="Unsave">
            ${bookmarkIcon(true)}
          </button>
          <div class="team-status">${peopleIcon()}<span>${esc(c.teamSize)}</span></div>
          <button class="card-cta" type="button">
            <span>View details</span>
            ${chevronIcon()}
          </button>
          <button class="card-remove" type="button">
            ${trashIcon()}
            <span>Remove</span>
          </button>
        </div>
      </article>
    `;
  }

  function render() {
    el.savedList.innerHTML = DUMMY_SAVED.map(savedCardHTML).join('');
    el.savedCount.textContent = DUMMY_SAVED.length;
  }

  document.addEventListener('DOMContentLoaded', render);
})();
