/* Login.js — Skyline AI Login page */

document.addEventListener('DOMContentLoaded', function () {
    'use strict';

    const form = document.getElementById('loginForm');
    const googleBtn = document.getElementById('googleBtn');
    const loginBtn = document.getElementById('loginBtn');
    const toggleButtons = document.querySelectorAll('.toggle-password');
    const forgotLink = document.getElementById('forgotLink');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ══════════════════════════════════════════════════════════════
    //  ⭐ AUTO-REDIRECT IF ALREADY LOGGED IN
    //  If user already has valid session, send them to Home.html
    //  instead of showing the login form again.
    // ══════════════════════════════════════════════════════════════
    (async function checkExistingSession() {
        try {
            const res = await fetch(`${BACKEND_URL}/api/auth/me`, {
                credentials: 'include'
            });
            if (res.ok) {
                console.log('[Login] Already logged in — redirecting to Home.html');
                window.location.href = 'Home.html';
                return;
            }
            console.log('[Login] No active session — showing login form');
        } catch (err) {
            console.log('[Login] Session check failed (will show form):', err.message);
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

            loginBtn.disabled = true;
            loginBtn.textContent = 'Logging in...';

            try {
                // ══════════════════════════════════════════════════════════
                //  STEP 1: POST to /api/auth/login
                // ══════════════════════════════════════════════════════════
                console.log('[Login] Submitting credentials for:', identifier);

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

                console.log('[Login] Server accepted credentials. Verifying session…');

                // ══════════════════════════════════════════════════════════
                //  STEP 2: Verify the cookie is actually set
                //  Retry a few times because cookies may land slightly delayed
                // ══════════════════════════════════════════════════════════
                let verifyRes = null;
                let verifyAttempts = 0;
                const MAX_VERIFY_ATTEMPTS = 3;

                while (verifyAttempts < MAX_VERIFY_ATTEMPTS) {
                    verifyAttempts++;
                    verifyRes = await fetch(`${BACKEND_URL}/api/auth/me`, {
                        method: 'GET',
                        credentials: 'include',
                    });

                    console.log(`[Login] Verification /me attempt ${verifyAttempts} → status:`, verifyRes.status);

                    if (verifyRes.ok) break;

                    // Wait 400ms before retry (cookie may not have landed yet)
                    if (verifyAttempts < MAX_VERIFY_ATTEMPTS) {
                        await new Promise(r => setTimeout(r, 400));
                    }
                }

                if (!verifyRes || !verifyRes.ok) {
                    let verifyBody = '';
                    try { verifyBody = await verifyRes.text(); } catch {}
                    console.warn('[Login] Verification failed after retries. Response:', verifyBody);
                    throw new Error(
                        'Login succeeded but session could not be established. ' +
                        'Your browser may be blocking cookies. ' +
                        'Please check that cookies are enabled for skyline-backend-8s0b.onrender.com, then try again.'
                    );
                }

                const meData = await verifyRes.json();
                console.log('[Login] ✅ Session verified. User:', meData?.user?.username || meData?.user?.email || 'unknown');

                // ══════════════════════════════════════════════════════════
                //  STEP 3: Redirect to Home.html
                // ══════════════════════════════════════════════════════════
                console.log('[Login] Redirecting to Home.html');
                window.location.href = 'Home.html';

            } catch (err) {
                console.error('[Login] ❌ Error:', err);

                // Show error on the appropriate field
                const errMsg = err.message || 'Failed to log in. Please try again.';
                showError('passwordError', errMsg);

                // Reset button
                loginBtn.disabled = false;
                loginBtn.textContent = 'Log in';
            }
        });
    }

    // ── HELPERS ──
    function showError(elementId, message) {
        const el = document.getElementById(elementId);
        if (!el) return;
        el.textContent = message;
        el.style.display = 'block';
        const wrapper = el.previousElementSibling;
        if (wrapper && wrapper.classList.contains('input-wrapper')) {
            wrapper.classList.add('has-error');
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
