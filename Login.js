document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('loginForm');
    const googleBtn = document.getElementById('googleBtn');
    const loginBtn = document.getElementById('loginBtn');
    const toggleButtons = document.querySelectorAll('.toggle-password');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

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

    // ── FORM VALIDATION & SUBMISSION ──
    if (form) {
        form.addEventListener('submit', async function(e) {
            e.preventDefault();
            clearErrors();

            const identifier = document.getElementById('loginIdentifier').value.trim();
            const password = document.getElementById('loginPassword').value;
            const rememberMe = document.getElementById('rememberMe').checked;

            let isValid = true;

            if (!identifier) {
                showError('identifierError', 'Email address is required');
                isValid = false;
            } else if (!isValidEmail(identifier)) {
                showError('identifierError', 'Please enter a valid email address');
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
                const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ identifier, password, rememberMe })
                });

                const data = await res.json();

                if (!res.ok) {
                    throw new Error(data.message || 'Invalid credentials');
                }

                window.location.href = '/Home.html';

            } catch (err) {
                console.error('Login error:', err);
                showError('identifierError', err.message || 'Failed to log in. Please try again.');
                loginBtn.disabled = false;
                loginBtn.textContent = 'Log in';
            }
        });
    }

    // ── HELPER FUNCTIONS ──
    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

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
