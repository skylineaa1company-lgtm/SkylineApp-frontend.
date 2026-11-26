/* Login.js — Skyline AI Login page */

document.addEventListener('DOMContentLoaded', function () {
    'use strict';

    const form = document.getElementById('loginForm');
    const googleBtn = document.getElementById('googleBtn');
    const loginBtn = document.getElementById('loginBtn');
    const toggleButtons = document.querySelectorAll('.toggle-password');
    const forgotLink = document.getElementById('forgotLink');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ✅ FIX T10: Enforce maxlength on inputs
    const identifierInput = document.getElementById('loginIdentifier');
    const passwordInput = document.getElementById('loginPassword');
    if (identifierInput) identifierInput.setAttribute('maxlength', 254);
    if (passwordInput) passwordInput.setAttribute('maxlength', 128);

    // ══════════════════════════════════════════════════════════════
    //  AUTO-REDIRECT IF ALREADY LOGGED IN
    // ══════════════════════════════════════════════════════════════
    (async function checkExistingSession() {
        try {
            const res = await fetch(`${BACKEND_URL}/api/auth/me`, {
                credentials: 'include'
            });
            if (res.ok) {
                window.location.href = 'Home.html';
            }
        } catch {
            // Session check failed — show login form normally
        }
    })();

    // ── PASSWORD VISIBILITY TOGGLE ──
    toggleButtons.forEach(btn => {
        btn.addEventListener('click', function () {
            const targetId = this.getAttribute('data-target');
            const input = document.getElementById(targetId);
            const eyeOpen = this.querySelector('.eye-open');
            const eyeClosed = this.querySelector('.eye-closed');

            if (!input) return;

            if (input.type === 'password') {
                input.type = 'text';
                if (eyeOpen) eyeOpen.style.display = 'none';
                if (eyeClosed) eyeClosed.style.display = 'block';
                this.setAttribute('aria-label', 'Hide password');
            } else {
                input.type = 'password';
                if (eyeOpen) eyeOpen.style.display = 'block';
                if (eyeClosed) eyeClosed.style.display = 'none';
                this.setAttribute('aria-label', 'Show password');
            }
        });
    });

    // ── FORGOT PASSWORD ──
    // ✅ FIX S14: Inline message instead of alert()
    if (forgotLink) {
        forgotLink.addEventListener('click', function (e) {
            e.preventDefault();
            // Show message in the identifier error slot (closest visible position)
            showError('identifierError', 'Password reset is coming soon. Please contact support if you need help.');
        });
    }

    // ── GOOGLE OAUTH ──
    // ✅ FIX C5: Use /google/login — does NOT create accounts for new users
    if (googleBtn) {
        googleBtn.addEventListener('click', function () {
            window.location.href = `${BACKEND_URL}/api/auth/google/login`;
        });
    }

    // ✅ FIX T8: In-flight flag prevents double-submit
    let isSubmitting = false;

    // ── FORM SUBMISSION ──
    if (form) {
        form.addEventListener('submit', async function (e) {
            e.preventDefault();

            if (isSubmitting) return;

            clearErrors();

            const identifierEl = document.getElementById('loginIdentifier');
            const passwordEl = document.getElementById('loginPassword');
            const rememberEl = document.getElementById('rememberMe');

            const identifier = identifierEl ? identifierEl.value.trim() : '';
            const password = passwordEl ? passwordEl.value : '';
            const rememberMe = rememberEl ? rememberEl.checked : false;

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

            isSubmitting = true;
            loginBtn.disabled = true;
            loginBtn.textContent = 'Logging in...';

            // ✅ FIX T7: AbortController timeout for Render cold starts
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000);

            try {
                const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ identifier, password, rememberMe }),
                    signal: controller.signal
                });

                clearTimeout(timeoutId);

                // Safe JSON parsing — server may return HTML on unexpected errors
                let data = {};
                try {
                    data = await res.json();
                } catch {
                    throw new Error('Something went wrong. Please try again.');
                }

                if (!res.ok) {
                    // Preserve status for routing
                    const err = new Error(data.message || 'Login failed. Please try again.');
                    err.status = res.status;
                    err.errorCode = data.errorCode;
                    throw err;
                }

                // ✅ FIX T9: No /me verification loop needed.
                // Server sets cookie before sending response — if we got 200, session is valid.
                window.location.href = 'Home.html';

            } catch (err) {
                clearTimeout(timeoutId);

                const msg = err.name === 'AbortError'
                    ? 'Request timed out. Please check your connection and try again.'
                    : (err.message || 'Failed to log in. Please try again.');

                // ✅ FIX S13: Route errors to the correct field
                const status = err.status || 0;
                const lowerMsg = msg.toLowerCase();

                if (err.errorCode === 'GOOGLE_ACCOUNT') {
                    // Google-only account → show under identifier (tells user to use Google button)
                    showError('identifierError', msg);
                } else if (status === 429) {
                    // Rate limited → generic position
                    showError('identifierError', msg);
                } else if (lowerMsg.includes('username') || lowerMsg.includes('email')) {
                    showError('identifierError', msg);
                } else {
                    // Wrong password, generic errors → password field
                    showError('passwordError', msg);
                }

                isSubmitting = false;
                loginBtn.disabled = false;
                loginBtn.textContent = 'Log in';
            }
        });
    }

    // ── HELPERS ──

    // ✅ FIX O2: Robust wrapper lookup — walks up siblings to find .input-wrapper
    function showError(elementId, message) {
        const el = document.getElementById(elementId);
        if (!el) return;
        el.textContent = message;
        el.style.display = 'block';

        let sibling = el.previousElementSibling;
        while (sibling) {
            if (sibling.classList.contains('input-wrapper')) {
                sibling.classList.add('has-error');
                break;
            }
            sibling = sibling.previousElementSibling;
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
