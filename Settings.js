/* Settings.js — Skyline AI Settings page */

document.addEventListener('DOMContentLoaded', function () {
  'use strict';

  const API_BASE = 'https://skyline-backend-8s0b.onrender.com';

  const nameEl = document.getElementById('profileName');
  const emailEl = document.getElementById('profileEmail');

  /* ---------- Load real user profile from /api/auth/me ---------- */
  async function loadUserProfile() {
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        credentials: 'include'
      });

      if (!res.ok) {
        if (nameEl) nameEl.textContent = 'Sign in to view your profile';
        if (emailEl) emailEl.textContent = 'No email linked';
        return;
      }

      const data = await res.json();
      const user = data?.user || {};

      // Username first — fallback to fullName if no username
      if (user.username) {
        nameEl.textContent = user.username;
      } else if (user.fullName) {
        nameEl.textContent = user.fullName;
      } else {
        nameEl.textContent = 'Username not set yet';
      }

      // Email only
      if (user.email) {
        emailEl.textContent = user.email;
      } else {
        emailEl.textContent = 'No email linked';
      }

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

  /* ---------- Logout placeholder ---------- */
  const logoutBtn = document.querySelector('.logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      console.log('[Settings] Log out clicked (placeholder)');
    });
  }

  /* ---------- Row click placeholders (buttons only, not links) ---------- */
  document.querySelectorAll('button.row:not(.row-static)').forEach(row => {
    row.addEventListener('click', () => {
      const label = row.querySelector('.row-label')?.textContent || 'unknown';
      console.log(`[Settings] Row clicked: ${label} (placeholder)`);
    });
  });
});
