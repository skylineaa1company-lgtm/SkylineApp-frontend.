/* Settings.js — Skyline AI Settings page */

document.addEventListener('DOMContentLoaded', function () {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';

  const nameEl = document.getElementById('profileName');
  const emailEl = document.getElementById('profileEmail');
  const avatarEl = document.getElementById('avatarInitials');

  /* ---------- Load real user profile from /api/auth/me ---------- */
  async function loadUserProfile() {
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        credentials: 'include'
      });

      if (!res.ok) {
        if (nameEl) nameEl.textContent = 'Sign in to view your profile';
        if (emailEl) emailEl.textContent = 'No email linked';
        if (avatarEl) avatarEl.textContent = '??';
        return;
      }

      const data = await res.json();
      const user = data?.user || {};

      // Name: username first, fallback to fullName
      const displayName = user.username || user.fullName || null;
      if (displayName) {
        nameEl.textContent = displayName;
      } else {
        nameEl.textContent = 'Username not set yet';
      }

      // Email
      if (user.email) {
        emailEl.textContent = user.email;
      } else {
        emailEl.textContent = 'No email linked';
      }

      // Avatar initials
      const source = user.username || user.fullName || '?';
      const parts = source.trim().split(/\s+/).slice(0, 2);
      const initials = parts.map(p => p[0] || '').join('').toUpperCase() || '??';
      if (avatarEl) avatarEl.textContent = initials;

    } catch (err) {
      console.warn('[Settings] Could not load user profile:', err);
      if (nameEl) nameEl.textContent = 'Could not load profile';
      if (emailEl) emailEl.textContent = 'Check your connection';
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

  /* ---------- Row click placeholders (buttons only) ---------- */
  document.querySelectorAll('button.row:not(.row-static)').forEach(row => {
    row.addEventListener('click', () => {
      const label = row.querySelector('.row-label')?.textContent || 'unknown';
      console.log(`[Settings] Row clicked: ${label} (placeholder)`);
    });
  });
});
