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

    // ── GOOGLE OAUTH HANDLER ─
    if (googleBtn) {
        googleBtn.addEventListener('click', async function() {
            try {
                const originalHTML = this.innerHTML;
                this.disabled = true;
                this.innerHTML = '<span class="spinner"></span> Connecting...';

                const res = await fetch(`${BACKEND_URL}/api/auth/google`, { method: 'GET' });
                if (!res.ok) throw new Error('Google OAuth not configured');
                
                const data = await res.json();
                if (data.url) window.location.href = `${BACKEND_URL}${data.url}`;
                else throw new Error('No redirect URL received');
            } catch (err) {
                console.error('Google OAuth error:', err);
                alert('Google sign-in is currently unavailable.');
                this.disabled = false;
                this.innerHTML = `<svg class="google-icon" viewBox="0 0 24 24" width="40" height="40">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg> Continue with Google`;
            }
        });
    }

    // ── FORM VALIDATION & SUBMISSION ──
    if (form) {
        form.addEventListener('submit', async function(e) {
            e.preventDefault();
            clearErrors();

            const identifier = document.getElementById('loginIdentifier').value.trim();
            const password = document.getElementById('loginPassword').value;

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
                    body: JSON.stringify({ identifier, password })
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

    // ── HELPER FUNCTIONS ─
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
