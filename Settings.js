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
        // 401 = not logged in
        if (nameEl) nameEl.textContent = 'Sign in to view your profile';
        if (emailEl) emailEl.textContent = 'No email linked';
        return;
      }

      const data = await res.json();
      const user = data?.user || {};

      // Name: prefer fullName, then username, then fallback
      if (user.fullName) {
        nameEl.textContent = user.fullName;
      } else if (user.username) {
        nameEl.textContent = user.username;
      } else {
        nameEl.textContent = 'Name not set yet';
      }

      // Email + optional @username on the same line
      if (user.email) {
        if (user.username) {
          emailEl.textContent = `${user.email} · @${user.username}`;
        } else {
          emailEl.textContent = user.email;
        }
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

  /* ---------- Placeholder handlers ---------- */
  const editProfileBtn = document.querySelector('.profile-edit');
  if (editProfileBtn) {
    editProfileBtn.addEventListener('click', () => {
      console.log('[Settings] Edit profile clicked (placeholder)');
    });
  }

  const logoutBtn = document.querySelector('.logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      console.log('[Settings] Log out clicked (placeholder)');
    });
  }

  /* ---------- Row click placeholders ---------- */
  document.querySelectorAll('.row:not(.row-static)').forEach(row => {
    row.addEventListener('click', () => {
      const label = row.querySelector('.row-label')?.textContent || 'unknown';
      console.log(`[Settings] Row clicked: ${label} (placeholder)`);
    });
  });
});
