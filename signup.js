document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('signupForm');
    const googleBtn = document.getElementById('googleBtn');
    const createBtn = document.getElementById('createBtn');
    const toggleButtons = document.querySelectorAll('.toggle-password');

    // ✅ CRITICAL: Use absolute URL for Render backend
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ─ PASSWORD VISIBILITY TOGGLE ──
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
        googleBtn.addEventListener('click', async function() {
            try {
                // Show loading state immediately
                const originalHTML = this.innerHTML;
                this.disabled = true;
                this.innerHTML = '<span class="spinner"></span> Connecting...';

                const res = await fetch(`${BACKEND_URL}/api/auth/google`, { 
                    method: 'GET',
                    credentials: 'include' 
                });
                
                if (!res.ok) throw new Error(`Server returned ${res.status}`);
                const data = await res.json();
                
                // ✅ Use the FULL URL returned by backend directly
                if (data.url && typeof data.url === 'string' && data.url.startsWith('http')) {
                    window.location.href = data.url;
                } else {
                    throw new Error('Invalid or missing redirect URL from server');
                }
            } catch (err) {
                console.error('Google OAuth error:', err);
                alert('Google sign-in is currently unavailable. Please use email registration.');
                
                // Restore button state on failure
                this.disabled = false;
                this.innerHTML = originalHTML;
            }
        });
    }

    // ── FORM VALIDATION & SUBMISSION ─
    if (form) {
        form.addEventListener('submit', async function(e) {
            e.preventDefault();
            clearErrors();

            const fullName = document.getElementById('fullName').value.trim();
            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;
            const confirmPassword = document.getElementById('confirmPassword').value;
            const termsChecked = document.getElementById('termsCheck').checked;

            let isValid = true;

            if (!fullName) {
                showError('fullNameError', 'Full name is required');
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
                    body: JSON.stringify({ fullName, email, password })
                });

                const data = await res.json();

                if (!res.ok) {
                    throw new Error(data.message || 'Registration failed');
                }

                if (data.token) localStorage.setItem('token', data.token);
                window.location.href = data.redirectUrl || '/dashboard';

            } catch (err) {
                console.error('Registration error:', err);
                showError('fullNameError', err.message || 'Failed to create account. Please try again.');
                createBtn.disabled = false;
                createBtn.innerHTML = `Create account
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;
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
