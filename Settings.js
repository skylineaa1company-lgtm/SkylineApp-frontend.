/* Settings.js — Skyline AI Settings page */

document.addEventListener('DOMContentLoaded', function () {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';

  const nameEl = document.getElementById('profileName');
  const emailEl = document.getElementById('profileEmail');
  const avatarEl = document.getElementById('avatarInitials');
  const locationValueEl = document.getElementById('businessLocationValue');
  const searchesCountEl = document.getElementById('searchesCount');
  const savedCountEl = document.getElementById('savedCount');

  /* ---------- 26-color map (A–Z) ---------- */
  const AVATAR_COLORS = {
    A: 'linear-gradient(135deg, #7C5CFF 0%, #4EA8FF 100%)',
    B: 'linear-gradient(135deg, #FF7AD9 0%, #FF5C5C 100%)',
    C: 'linear-gradient(135deg, #2AD4B0 0%, #7BE495 100%)',
    D: 'linear-gradient(135deg, #FFC15E 0%, #FF8A3D 100%)',
    E: 'linear-gradient(135deg, #5B6BFF 0%, #3DE0F0 100%)',
    F: 'linear-gradient(135deg, #FF6B9E 0%, #FF9472 100%)',
    G: 'linear-gradient(135deg, #1FB88D 0%, #A0E44A 100%)',
    H: 'linear-gradient(135deg, #9A5CFF 0%, #FF5CD0 100%)',
    I: 'linear-gradient(135deg, #3B82F6 0%, #7DD3FC 100%)',
    J: 'linear-gradient(135deg, #FFB37A 0%, #FF6F91 100%)',
    K: 'linear-gradient(135deg, #5EEAD4 0%, #3BC9F0 100%)',
    L: 'linear-gradient(135deg, #EF4444 0%, #F472B6 100%)',
    M: 'linear-gradient(135deg, #A3B54E 0%, #34D399 100%)',
    N: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)',
    O: 'linear-gradient(135deg, #FACC15 0%, #F59E0B 100%)',
    P: 'linear-gradient(135deg, #E879F9 0%, #A855F7 100%)',
    Q: 'linear-gradient(135deg, #64748B 0%, #94A3B8 100%)',
    R: 'linear-gradient(135deg, #06D6A0 0%, #118AB2 100%)',
    S: 'linear-gradient(135deg, #FB923C 0%, #EF4444 100%)',
    T: 'linear-gradient(135deg, #38BDF8 0%, #A78BFA 100%)',
    U: 'linear-gradient(135deg, #BEF264 0%, #22D3EE 100%)',
    V: 'linear-gradient(135deg, #FB7185 0%, #FBBF24 100%)',
    W: 'linear-gradient(135deg, #1E3A8A 0%, #3B82F6 100%)',
    X: 'linear-gradient(135deg, #FF7E5F 0%, #FEB47B 100%)',
    Y: 'linear-gradient(135deg, #8B5CF6 0%, #38BDF8 100%)',
    Z: 'linear-gradient(135deg, #14B8A6 0%, #84CC16 100%)',
  };

  const FALLBACK_COLOR = 'linear-gradient(135deg, #7C5CFF 0%, #4EA8FF 100%)';

  function colorForInitial(firstLetter) {
    if (!firstLetter) return FALLBACK_COLOR;
    const upper = firstLetter.toUpperCase();
    return AVATAR_COLORS[upper] || FALLBACK_COLOR;
  }

  function formatLocation(location) {
    if (!location) return 'Not set';
    const parts = [location.city, location.state, location.country]
      .map(p => (typeof p === 'string' ? p.trim() : ''))
      .filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : 'Not set';
  }

  /* ---------- 3-dot loading indicator ---------- */
  const dotsLoadingHtml = `
    <span class="dots-loading" aria-label="Loading">
      <span></span><span></span><span></span>
    </span>
  `;

  /* ---------- Load real user profile ---------- */
  async function loadUserProfile() {
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, { credentials: 'include' });

      if (!res.ok) {
        if (avatarEl) {
          avatarEl.classList.remove('skeleton');
          avatarEl.textContent = '??';
        }
        if (nameEl) {
          nameEl.classList.remove('skeleton', 'skeleton-text');
          nameEl.textContent = 'Sign in to view your profile';
        }
        if (emailEl) {
          emailEl.classList.remove('skeleton', 'skeleton-text');
          emailEl.textContent = 'No email linked';
        }
        if (locationValueEl) locationValueEl.textContent = 'Not set';
        if (searchesCountEl) {
          searchesCountEl.classList.remove('skeleton', 'skeleton-text');
          searchesCountEl.textContent = '0';
        }
        if (savedCountEl) {
          savedCountEl.classList.remove('skeleton', 'skeleton-text');
          savedCountEl.textContent = '0';
        }
        return;
      }

      const data = await res.json();
      const user = data?.user || {};

      const displaySource = user.username || user.fullName || '';
      const displayName = displaySource || null;

      if (nameEl) {
        nameEl.classList.remove('skeleton', 'skeleton-text');
        nameEl.textContent = displayName || 'Username not set yet';
      }

      if (emailEl) {
        emailEl.classList.remove('skeleton', 'skeleton-text');
        emailEl.textContent = user.email || 'No email linked';
      }

      if (avatarEl) {
        avatarEl.classList.remove('skeleton');
        const source = displaySource || '?';
        const parts = source.trim().split(/\s+/).slice(0, 2);
        const initials = parts.map(p => p[0] || '').join('').toUpperCase() || '??';
        avatarEl.textContent = initials;
        avatarEl.style.background = colorForInitial(source.trim()[0] || '');
        avatarEl.style.color = '#FFFFFF';
        avatarEl.style.border = '2px solid rgba(255,255,255,0.18)';
        avatarEl.style.textShadow = '0 1px 2px rgba(0,0,0,0.35)';
      }

      if (locationValueEl) {
        locationValueEl.textContent = formatLocation(user.location);
      }

      const stats = user.stats || {};
      const totalSearches = Number.isFinite(stats.totalSearches) ? stats.totalSearches : 0;
      const totalSavedCompanies = Number.isFinite(stats.totalSavedCompanies) ? stats.totalSavedCompanies : 0;

      if (searchesCountEl) {
        searchesCountEl.classList.remove('skeleton', 'skeleton-text');
        searchesCountEl.textContent = String(totalSearches);
      }
      if (savedCountEl) {
        savedCountEl.classList.remove('skeleton', 'skeleton-text');
        savedCountEl.textContent = String(totalSavedCompanies);
      }

    } catch (err) {
      console.warn('[Settings] Could not load user profile:', err);
      if (avatarEl) {
        avatarEl.classList.remove('skeleton');
        avatarEl.textContent = '??';
      }
      if (nameEl) {
        nameEl.classList.remove('skeleton', 'skeleton-text');
        nameEl.textContent = 'Could not load profile';
      }
      if (emailEl) {
        emailEl.classList.remove('skeleton', 'skeleton-text');
        emailEl.textContent = 'Check your connection';
      }
      if (locationValueEl) locationValueEl.textContent = 'Not set';
      if (searchesCountEl) {
        searchesCountEl.classList.remove('skeleton', 'skeleton-text');
        searchesCountEl.textContent = '—';
      }
      if (savedCountEl) {
        savedCountEl.classList.remove('skeleton', 'skeleton-text');
        savedCountEl.textContent = '—';
      }
    }
  }

  loadUserProfile();

  /* ---------- Toggle switches ---------- */
  document.querySelectorAll('.toggle').forEach(toggle => {
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  });

  /* ---------- Placeholder handlers ---------- */
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      console.log('[Settings] Log out clicked (placeholder)');
    });
  }

  const deleteAccountBtn = document.getElementById('deleteAccountBtn');
  if (deleteAccountBtn) {
    deleteAccountBtn.addEventListener('click', () => {
      console.log('[Settings] Delete account clicked (placeholder)');
    });
  }

  const viewUsageBtn = document.getElementById('viewUsageBtn');
  if (viewUsageBtn) {
    viewUsageBtn.addEventListener('click', () => {
      console.log('[Settings] View usage clicked (placeholder)');
    });
  }

  /* ---------- Log out of all devices ---------- */
  const logoutAllBtn = document.getElementById('logoutAllBtn');
  const logoutAllLabel = document.getElementById('logoutAllLabel');
  const logoutAllAction = document.getElementById('logoutAllAction');

  if (logoutAllBtn) {
    let isLoggingOut = false;

    logoutAllBtn.addEventListener('click', async () => {
      if (isLoggingOut) return;

      const confirmed = window.confirm(
        'Log out of all devices?\n\nYou will be signed out everywhere, including this device.'
      );
      if (!confirmed) return;

      isLoggingOut = true;
      logoutAllBtn.disabled = true;
      logoutAllBtn.classList.add('is-loading');

      // Save the original chevron so we can restore it if the request fails
      const originalChevron = logoutAllAction.innerHTML;
      const originalLabel = logoutAllLabel.textContent;

      // Swap chevron → 3-dot loader
      logoutAllLabel.textContent = 'Logging out…';
      logoutAllAction.innerHTML = dotsLoadingHtml;

      try {
        const res = await fetch(`${API_BASE}/api/auth/logout-all`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          throw new Error(data.error || 'Failed to log out of all devices');
        }

        // Success → brief pause so the loader is visible → redirect
        setTimeout(() => {
          window.location.href = 'Login.html';
        }, 400);

      } catch (err) {
        console.warn('[Settings] logout-all error:', err);
        isLoggingOut = false;
        logoutAllBtn.disabled = false;
        logoutAllBtn.classList.remove('is-loading');
        logoutAllLabel.textContent = originalLabel;
        logoutAllAction.innerHTML = originalChevron;
        alert(err.message || 'Could not log out. Please try again.');
      }
    });
  }

  /* ---------- Row click placeholders (buttons only) ---------- */
  document.querySelectorAll('button.row:not(.row-static)').forEach(row => {
    if (row.id === 'logoutAllBtn') return;   // handled above
    row.addEventListener('click', () => {
      const label = row.querySelector('.row-label')?.textContent || 'unknown';
      console.log(`[Settings] Row clicked: ${label} (placeholder)`);
    });
  });
});
