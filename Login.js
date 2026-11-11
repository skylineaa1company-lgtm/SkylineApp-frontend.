/* Login.js — Skyline AI Login page */

document.addEventListener('DOMContentLoaded', function () {
    'use strict';

    const form = document.getElementById('loginForm');
    const googleBtn = document.getElementById('googleBtn');
    const loginBtn = document.getElementById('loginBtn');
    const toggleButtons = document.querySelectorAll('.toggle-password');
    const forgotLink = document.getElementById('forgotLink');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ── PASSWORD VISIBILITY TOGGLE ──
    toggleButtons.forEach(btn => {
        btn.addEventListener('click', function () {
            const targetId = this.getAttribute('data-target');
            const input = document.getElementById(targetId);
            const eyeOpen = this.querySelector('.eye-open');
            const eyeClosed = this.querySelector('.eye-closed');

            if (input.type === 'password') {
                input.type = 'text';
                eyeOpen.style.display = 'none';
                eyeClosed.style.display = 'block';
                this.setAttribute('aria-label', 'Hide password');
            } else {
                input.type = 'password';
                eyeOpen.style.display = 'block';
                eyeClosed.style.display = 'none';
                this.setAttribute('aria-label', 'Show password');
            }
        });
    });

    // ── FORGOT PASSWORD (placeholder) ──
    if (forgotLink) {
        forgotLink.addEventListener('click', function (e) {
            e.preventDefault();
            alert('Password reset is coming soon. Please contact support if you need help.');
        });
    }

    // ── GOOGLE OAUTH ──
    if (googleBtn) {
        googleBtn.addEventListener('click', function () {
            window.location.href = `${BACKEND_URL}/api/auth/google`;
        });
    }

    // ── FORM SUBMISSION ──
    if (form) {
        form.addEventListener('submit', async function (e) {
            e.preventDefault();
            clearErrors();

            const identifier = document.getElementById('loginIdentifier').value.trim();
            const password = document.getElementById('loginPassword').value;
            const rememberMe = document.getElementById('rememberMe').checked;

            let isValid = true;

            if (!identifier) {
                showError('identifierError', 'Username or email is required');
                isValid = false;
            }
            if (!password) {
                showError('passwordError', 'Password is required');
                isValid = false;
            }
            if (!isValid) return;

            loginBtn.disabled = true;
            loginBtn.textContent = 'Logging in...';

            try {
                // ── Step 1: POST to /api/auth/login ──
                const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ identifier, password, rememberMe })
                });

                console.log('[Login] Response status:', res.status);

                let data = {};
                try {
                    data = await res.json();
                } catch (jsonErr) {
                    console.warn('[Login] Could not parse JSON response:', jsonErr);
                }

                if (!res.ok) {
                    const msg = data.message || data.error || `Login failed (HTTP ${res.status})`;
                    throw new Error(msg);
                }

                console.log('[Login] Server says success. Verifying session…');

                // ── Step 2: Verify the cookie is actually set and valid ──
                // This catches the "login succeeds but cookie never lands" case.
                const verifyRes = await fetch(`${BACKEND_URL}/api/auth/me`, {
                    method: 'GET',
                    credentials: 'include',
                });

                console.log('[Login] Verification /me status:', verifyRes.status);

                if (!verifyRes.ok) {
                    // The backend accepted the login but doesn't recognize us on the next request.
                    // That means the cookie was not set or was rejected by the browser.
                    let verifyBody = '';
                    try { verifyBody = await verifyRes.text(); } catch {}
                    console.warn('[Login] Verification failed. Response:', verifyBody);
                    throw new Error(
                        'Login succeeded but session could not be established. ' +
                        'This usually means your browser is blocking the auth cookie. ' +
                        'Please check that cookies are enabled for this site, then try again.'
                    );
                }

                const meData = await verifyRes.json();
                console.log('[Login] Verification OK. User:', meData?.user?.username || meData?.user?.email || 'unknown');

                // ── Step 3: Redirect ──
                window.location.href = 'Home.html';

            } catch (err) {
                console.error('[Login] Error:', err);
                showError('identifierError', err.message || 'Failed to log in. Please try again.');
                loginBtn.disabled = false;
                loginBtn.textContent = 'Log in';
            }
        });
    }

    // ── HELPERS ──
    function showError(elementId, message) {
        const el = document.getElementById(elementId);
        if (el) {
            el.textContent = message;
            el.style.display = 'block';
            const wrapper = el.previousElementSibling;
            if (wrapper && wrapper.classList.contains('input-wrapper')) {
                wrapper.classList.add('has-error');
            }
        }
    }

    function clearErrors() {
        document.querySelectorAll('.error-msg').forEach(el => {
            el.textContent = '';
            el.style.display = 'none';
        });
        document.querySelectorAll('.input-wrapper').forEach(el => {
            el.classList.remove('has-error');
        });
    }
});
