/* Settings.js — Skyline AI Settings page */
/* Supports password + Google account deletion */

document.addEventListener('DOMContentLoaded', function () {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';

  const nameEl = document.getElementById('profileName');
  const emailEl = document.getElementById('profileEmail');
  const avatarEl = document.getElementById('avatarInitials');
  const locationValueEl = document.getElementById('businessLocationValue');
  const searchesCountEl = document.getElementById('searchesCount');
  const savedCountEl = document.getElementById('savedCount');

  // ⭐ Tracks whether current user has a password (set after /me loads)
  let userHasPassword = null; // null = unknown, true = password account, false = Google account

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

  /* ---------- Helper: redirect to login on 401 ---------- */
  function redirectToLogin() {
    const next = encodeURIComponent(location.pathname + location.search);
    window.location.href = `Login.html?next=${next}`;
  }

  /* ---------- Helper: show fallback state ---------- */
  function showFallbackState(reason) {
    console.warn('[Settings] Falling back:', reason);
    if (avatarEl) {
      avatarEl.classList.remove('skeleton');
      avatarEl.textContent = '??';
      avatarEl.style.background = FALLBACK_COLOR;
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
  }

  /* ---------- Fetch with timeout + retries ---------- */
  async function fetchProfileWithRetry(retries, timeoutMs) {
    retries = typeof retries === 'number' ? retries : 3;
    timeoutMs = typeof timeoutMs === 'number' ? timeoutMs : 15000;

    for (let attempt = 1; attempt <= retries; attempt++) {
      console.log(`[Settings] Fetching profile — attempt ${attempt}/${retries}`);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(`${API_BASE}/api/auth/me`, {
          credentials: 'include',
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (res.status === 401) {
          return { ok: false, authFailed: true, status: 401 };
        }

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = await res.json();
        return { ok: true, data };

      } catch (err) {
        clearTimeout(timeoutId);
        console.warn(`[Settings] Attempt ${attempt} failed:`, err.message);

        if (attempt === retries) {
          return { ok: false, error: err.message };
        }

        await new Promise(r => setTimeout(r, 1000 * attempt));
      }
    }

    return { ok: false, error: 'Max retries reached' };
  }

  /* ---------- Load real user profile ---------- */
  async function loadUserProfile() {
    try {
      const result = await fetchProfileWithRetry(3, 15000);

      if (!result.ok) {
        if (result.authFailed) {
          redirectToLogin();
          return;
        } else {
          showFallbackState('Fetch failed: ' + (result.error || 'unknown'));
        }
        return;
      }

      const data = result.data;
      const user = data?.user || data || {};

      // ⭐ Capture hasPassword from backend
      userHasPassword = Boolean(user.hasPassword);
      console.log('[Settings] User hasPassword:', userHasPassword);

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
      const totalSearches = Number(stats.totalSearches) || 0;
      const totalSavedCompanies = Number(stats.totalSavedCompanies) || 0;

      if (searchesCountEl) {
        searchesCountEl.classList.remove('skeleton', 'skeleton-text');
        searchesCountEl.textContent = String(totalSearches);
      }
      if (savedCountEl) {
        savedCountEl.classList.remove('skeleton', 'skeleton-text');
        savedCountEl.textContent = String(totalSavedCompanies);
      }

      console.log('[Settings] ✅ Profile loaded:', displayName, user.email);

    } catch (err) {
      console.warn('[Settings] Could not load user profile:', err);
      showFallbackState('Unexpected error: ' + err.message);
    }
  }

  loadUserProfile();

  /* ---------- Toggle switches ---------- */
  document.querySelectorAll('.toggle').forEach(toggle => {
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  });

  /* ---------- View usage placeholder ---------- */
  const viewUsageBtn = document.getElementById('viewUsageBtn');
  if (viewUsageBtn) {
    viewUsageBtn.addEventListener('click', () => {
      console.log('[Settings] View usage clicked (placeholder)');
    });
  }

  /* ─────── HELPER: Fetch with timeout ─────── */
  async function fetchWithTimeout(url, options = {}, ms = 15000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), ms);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      return res;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /* ---------- LOG OUT ---------- */
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    let isLoggingOut = false;

    logoutBtn.addEventListener('click', async () => {
      if (isLoggingOut) return;

      const confirmed = window.confirm('Log out of Skyline AI?');
      if (!confirmed) return;

      isLoggingOut = true;
      logoutBtn.disabled = true;
      const label = logoutBtn.querySelector('span') || logoutBtn;
      const originalText = label.textContent;
      label.textContent = 'Logging out…';

      try {
        const res = await fetchWithTimeout(`${API_BASE}/api/auth/logout`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Failed to log out');
        }

        setTimeout(() => {
          window.location.href = 'Login.html';
        }, 300);
      } catch (err) {
        console.warn('[Settings] logout error:', err);
        isLoggingOut = false;
        logoutBtn.disabled = false;
        label.textContent = originalText;

        if (err.name === 'AbortError') {
          alert('Request timed out. Please try again.');
        } else {
          alert(err.message || 'Could not log out. Please try again.');
        }
      }
    });
  }

  /* ---------- DELETE ACCOUNT (Custom Modal) ---------- */
  const deleteAccountBtn = document.getElementById('deleteAccountBtn');
  const deleteModal = document.getElementById('deleteAccountModal');
  const closeDeleteModalBtn = document.getElementById('closeDeleteModalBtn');
  const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
  const deleteModalError = document.getElementById('deleteModalError');

  // Password input (password accounts)
  const deletePasswordInput = document.getElementById('deletePasswordInput');
  const deletePasswordBlock = document.getElementById('deletePasswordBlock');

  // Confirm input (Google accounts)
  const deleteConfirmInput = document.getElementById('deleteConfirmInput');
  const deleteConfirmBlock = document.getElementById('deleteConfirmBlock');

  function showDeleteModal() {
    if (!deleteModal) return;

    // Reset state
    if (deletePasswordInput) deletePasswordInput.value = '';
    if (deleteConfirmInput) deleteConfirmInput.value = '';
    if (deleteModalError) deleteModalError.hidden = true;
    if (confirmDeleteBtn) {
      confirmDeleteBtn.disabled = false;
      confirmDeleteBtn.textContent = 'Delete account';
    }

    // ⭐ Show correct block based on account type
    if (userHasPassword === false) {
      // Google account → confirm-text flow
      if (deletePasswordBlock) deletePasswordBlock.hidden = true;
      if (deleteConfirmBlock) deleteConfirmBlock.hidden = false;
    } else if (userHasPassword === true) {
      // Password account → password flow
      if (deletePasswordBlock) deletePasswordBlock.hidden = false;
      if (deleteConfirmBlock) deleteConfirmBlock.hidden = true;
    } else {
      // Still loading / unknown → show password block as fallback
      if (deletePasswordBlock) deletePasswordBlock.hidden = false;
      if (deleteConfirmBlock) deleteConfirmBlock.hidden = true;
    }

    deleteModal.hidden = false;
    document.body.style.overflow = 'hidden';

    // Focus correct input
    setTimeout(() => {
      if (userHasPassword === false) {
        deleteConfirmInput?.focus();
      } else {
        deletePasswordInput?.focus();
      }
    }, 100);
  }

  function hideDeleteModal() {
    if (!deleteModal) return;
    deleteModal.hidden = true;
    document.body.style.overflow = '';
  }

  function showDeleteError(msg) {
    if (!deleteModalError) return;
    deleteModalError.textContent = msg;
    deleteModalError.hidden = false;
  }

  if (deleteAccountBtn) {
    deleteAccountBtn.addEventListener('click', showDeleteModal);
  }

  if (closeDeleteModalBtn) {
    closeDeleteModalBtn.addEventListener('click', hideDeleteModal);
  }
  if (cancelDeleteBtn) {
    cancelDeleteBtn.addEventListener('click', hideDeleteModal);
  }
  if (deleteModal) {
    deleteModal.addEventListener('click', (e) => {
      if (e.target === deleteModal) hideDeleteModal();
    });
  }

  // Handle actual deletion
  if (confirmDeleteBtn) {
    confirmDeleteBtn.addEventListener('click', async () => {
      let body = null;

      if (userHasPassword === false) {
        // ─── Google account ───
        if (!deleteConfirmInput) return;
        const confirmText = deleteConfirmInput.value;

        if (confirmText !== 'DELETE') {
          showDeleteError('Type DELETE (all caps) to confirm account deletion.');
          deleteConfirmInput.focus();
          return;
        }
        body = { confirmText: 'DELETE' };

      } else {
        // ─── Password account ───
        if (!deletePasswordInput) return;
        const password = deletePasswordInput.value.trim();

        if (!password) {
          showDeleteError('Please enter your password.');
          deletePasswordInput.focus();
          return;
        }
        body = { password };
      }

      confirmDeleteBtn.disabled = true;
      confirmDeleteBtn.textContent = 'Deleting…';
      if (deleteModalError) deleteModalError.hidden = true;

      try {
        const res = await fetchWithTimeout(`${API_BASE}/api/auth/account`, {
          method: 'DELETE',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          throw new Error(data.error || 'Failed to delete account');
        }

        // Success! Redirect to login.
        setTimeout(() => {
          window.location.href = 'Login.html';
        }, 400);
      } catch (err) {
        console.warn('[Settings] delete-account error:', err);
        confirmDeleteBtn.disabled = false;
        confirmDeleteBtn.textContent = 'Delete account';

        if (err.name === 'AbortError') {
          showDeleteError('Request timed out. Please try again.');
        } else {
          showDeleteError(err.message || 'Could not delete account. Please try again.');
        }
      }
    });
  }

  /* ---------- Row click placeholders ---------- */
  document.querySelectorAll('button.row:not(.row-static)').forEach(row => {
    row.addEventListener('click', () => {
      const label = row.querySelector('.row-label')?.textContent || 'unknown';
      console.log(`[Settings] Row clicked: ${label} (placeholder)`);
    });
  });
});
