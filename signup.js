document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('signupForm');
    const googleBtn = document.getElementById('googleBtn');
    const createBtn = document.getElementById('createBtn');
    const toggleButtons = document.querySelectorAll('.toggle-password');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ✅ Redirect logged-in users to Home — prevents seeing signup when already authenticated
    (async function checkExistingSession() {
        try {
            const res = await fetch(`${BACKEND_URL}/api/auth/me`, {
                credentials: 'include'
            });
            if (res.ok) {
                window.location.href = 'Home.html';
                return;
            }
        } catch {
            // Session check failed — show signup form normally
        }
        // User is NOT logged in — reveal the signup card
        document.querySelector('.signup-card')?.classList.add('visible');
    })();

    // ✅ FIX S3: Enforce maxlength on inputs to match schema limits
    const maxLengths = {
        fullName: 100,
        email: 254,
        password: 128,
        confirmPassword: 128
    };
    Object.entries(maxLengths).forEach(([id, max]) => {
        const input = document.getElementById(id);
        if (input) input.setAttribute('maxlength', max);
    });

    // ── PASSWORD VISIBILITY TOGGLE ──
    toggleButtons.forEach(btn => {
        btn.addEventListener('click', function() {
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

    // ── GOOGLE OAUTH HANDLER ──
    if (googleBtn) {
        googleBtn.addEventListener('click', function() {
            window.location.href = `${BACKEND_URL}/api/auth/google`;
        });
    }

    // ✅ FIX T2: In-flight flag prevents double-submit
    let isSubmitting = false;

    // ── FORM VALIDATION & SUBMISSION ──
    if (form) {
        form.addEventListener('submit', async function(e) {
            e.preventDefault();

            if (isSubmitting) return;

            clearErrors();

            const fullName = document.getElementById('fullName').value.trim();
            const username = fullName.replace(/[^a-zA-Z0-9]/g, '').toLowerCase().slice(0, 25) || 'user' + Date.now().toString().slice(-6);
            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;
            const confirmPassword = document.getElementById('confirmPassword').value;
            const termsChecked = document.getElementById('termsCheck').checked;

            let isValid = true;

            if (!fullName) { showError('fullNameError', 'Full name is required'); isValid = false; }
            if (!email || !isValidEmail(email)) { showError('emailError', 'Valid email address is required'); isValid = false; }
            if (!password || password.length < 8) { showError('passwordError', 'Password must be at least 8 characters'); isValid = false; }
            if (password !== confirmPassword) { showError('confirmPasswordError', 'Passwords do not match'); isValid = false; }
            if (!termsChecked) { showError('termsError', 'You must agree to the Terms of Service and Privacy Policy'); isValid = false; }

            if (!isValid) return;

            isSubmitting = true;
            createBtn.disabled = true;
            createBtn.textContent = 'Creating account...';

            // ✅ FIX T1: AbortController timeout
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000);

            try {
                const res = await fetch(`${BACKEND_URL}/api/auth/register`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ fullName, username, email, password }),
                    signal: controller.signal
                });

                clearTimeout(timeoutId);

                // ✅ FIX T3: Safe JSON parsing
                let data;
                try {
                    data = await res.json();
                } catch {
                    throw new Error('Something went wrong. Please try again.');
                }

                // ✅ Preserve HTTP status on the error object
                if (!res.ok) {
                    const err = new Error(data.message || 'Registration failed. Please try again.');
                    err.status = res.status;
                    throw err;
                }

                window.location.href = 'Home.html';

            } catch (err) {
                clearTimeout(timeoutId);

                const msg = err.name === 'AbortError'
                    ? 'Request timed out. Please check your connection and try again.'
                    : (err.message || 'Something went wrong. Please try again.');

                // ✅ Route by HTTP status FIRST, then fall back to message text
                const status = err.status || 0;
                const lowerMsg = msg.toLowerCase();

                if (status === 409 || lowerMsg.includes('email')) {
                    showError('emailError', msg);
                } else if (lowerMsg.includes('username') || lowerMsg.includes('name')) {
                    showError('fullNameError', msg);
                } else if (lowerMsg.includes('password')) {
                    showError('passwordError', msg);
                } else {
                    showError('fullNameError', msg);
                }

                isSubmitting = false;
                createBtn.disabled = false;
                createBtn.textContent = 'Create account';
            }
        });
    }

    // ─ HELPERS ──
    function isValidEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }

    // ✅ FIX O2: Robust wrapper lookup
    function showError(id, msg) {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = msg;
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
    }

    function clearErrors() {
        document.querySelectorAll('.error-msg').forEach(el => { el.textContent = ''; el.style.display = 'none'; });
        document.querySelectorAll('.input-wrapper').forEach(el => el.classList.remove('has-error'));
    }
});
