document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('signupForm');
    const googleBtn = document.getElementById('googleBtn');
    const createBtn = document.getElementById('createBtn');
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

            createBtn.disabled = true;
            createBtn.textContent = 'Creating account...';

            try {
                const res = await fetch(`${BACKEND_URL}/api/auth/register`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ fullName, username, email, password })
                });

                const data = await res.json();
                if (!res.ok) throw new Error(data.message || 'Registration failed');

                window.location.href = '/Home.html';

            } catch (err) {
                console.error('Registration error:', err);
                showError('fullNameError', err.message || 'Failed to create account. Please try again.');
                createBtn.disabled = false;
                createBtn.textContent = 'Create account';
            }
        });
    }

    // ─ HELPERS ──
    function isValidEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }

    function showError(id, msg) {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = msg; el.style.display = 'block';
            const wrapper = el.previousElementSibling?.previousElementSibling || el.previousElementSibling;
            if (wrapper && wrapper.classList.contains('input-wrapper')) wrapper.classList.add('has-error');
        }
    }

    function clearErrors() {
        document.querySelectorAll('.error-msg').forEach(el => { el.textContent = ''; el.style.display = 'none'; });
        document.querySelectorAll('.input-wrapper').forEach(el => el.classList.remove('has-error'));
    }
});
