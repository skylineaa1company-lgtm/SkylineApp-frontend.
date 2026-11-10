/* Settings.js — Skyline AI Settings page (static, no backend) */

document.addEventListener('DOMContentLoaded', function () {
  'use strict';

  // Toggle switches — handle click and prevent row click bubbling
  document.querySelectorAll('.toggle').forEach(toggle => {
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  });

  // Placeholder handlers — no backend yet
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

  // Row click placeholders
  document.querySelectorAll('.row:not(.row-static)').forEach(row => {
    row.addEventListener('click', () => {
      const label = row.querySelector('.row-label')?.textContent || 'unknown';
      console.log(`[Settings] Row clicked: ${label} (placeholder)`);
    });
  });
});
