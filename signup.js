document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('signupForm');
    const googleBtn = document.getElementById('googleBtn');
    const createBtn = document.getElementById('createBtn');
    const toggleButtons = document.querySelectorAll('.toggle-password');

    // ✅ CRITICAL: Use absolute URL for Render backend
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ── PASSWORD VISIBILITY TOGGLE ─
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
            } else {
                input.type = 'password';
                eyeOpen.style.display = 'block';
                eyeClosed.style.display = 'none';
            }
        });
    });

    // ── GOOGLE OAUTH HANDLER ─
    if (googleBtn) {
        googleBtn.addEventListener('click', function() {
            window.location.href = `${BACKEND_URL}/api/auth/google`;
        });
    }

    // ── FORM VALIDATION & SUBMISSION 
    if (form) {
        form.addEventListener('submit', async function(e) {
            e.preventDefault();
            clearErrors();

            const fullName = document.getElementById('fullName').value.trim();
            const username = document.getElementById('username').value.trim(); // ✅ Added
            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;
            const confirmPassword = document.getElementById('confirmPassword').value;
            const termsChecked = document.getElementById('termsCheck').checked;

            let isValid = true;

            if (!fullName) {
                showError('fullNameError', 'Full name is required');
                isValid = false;
            }

            // ✅ New username validation
            if (!username) {
                showError('usernameError', 'Username is required');
                isValid = false;
            } else if (username.length < 3 || username.length > 30) {
                showError('usernameError', 'Username must be 3–30 characters');
                isValid = false;
            } else if (!/^[a-zA-Z0-9_]+$/.test(username)) {
                showError('usernameError', 'Username can only contain letters, numbers, and underscores');
                isValid = false;
            }

            if (!email || !isValidEmail(email)) {
                showError('emailError', 'Valid email address is required');
                isValid = false;
            }

            if (!password || password.length < 8) {
                showError('passwordError', 'Password must be at least 8 characters');
                isValid = false;
            }

            if (password !== confirmPassword) {
                showError('confirmPasswordError', 'Passwords do not match');
                isValid = false;
            }

            if (!termsChecked) {
                showError('termsError', 'You must agree to the Terms of Service and Privacy Policy');
                isValid = false;
            }

            if (!isValid) return;

            // Prevent duplicate submissions
            createBtn.disabled = true;
            createBtn.innerHTML = '<span class="spinner"></span> Creating account...';

            try {
                const res = await fetch(`${BACKEND_URL}/api/auth/register`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    // ✅ Include username in payload
                    body: JSON.stringify({ fullName, username, email, password })
                });

                const data = await res.json();

                if (!res.ok) {
                    throw new Error(data.message || 'Registration failed');
                }

                // ✅ Token already stored as HttpOnly cookie by backend
                window.location.href = '/Home.html';

            } catch (err) {
                console.error('Registration error:', err);
                showError('fullNameError', err.message || 'Failed to create account. Please try again.');
                createBtn.disabled = false;
                createBtn.innerHTML = `Create account
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;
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
            const inputWrapper = el.previousElementSibling?.previousElementSibling || el.previousElementSibling;
            if (inputWrapper && inputWrapper.classList.contains('input-wrapper')) {
                inputWrapper.classList.add('has-error');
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
