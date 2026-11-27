document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const charCounter = document.getElementById('charCounter');
    const findBtn = document.getElementById('findBtn');
    const homeContainer = document.querySelector('.home-container');
    const bottomNav = document.querySelector('.bottom-nav');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // Hide page content until auth is verified
    if (homeContainer) homeContainer.style.opacity = '0';
    if (bottomNav) bottomNav.style.display = 'none';

    // Auth guard — redirect only if confirmed unauthorized, not on network error
    (async function checkAuth() {
        try {
            const res = await fetch(`${BACKEND_URL}/api/auth/me`, {
                credentials: 'include'
            });
            
            if (!res.ok) {
                // Confirmed not logged in → redirect to login
                window.location.href = 'Login.html';
                return;
            }
            
            // Authenticated → reveal page
            if (homeContainer) {
                homeContainer.style.transition = 'opacity 0.2s ease';
                homeContainer.style.opacity = '1';
            }
            if (bottomNav) bottomNav.style.display = '';
            
            initPage();
            
        } catch {
            // Network error — don't kick user out, show offline state
            if (homeContainer) {
                homeContainer.style.transition = 'opacity 0.2s ease';
                homeContainer.style.opacity = '1';
            }
            if (bottomNav) bottomNav.style.display = '';
            
            initPage();
        }
    })();

    function initPage() {
        // ── CHARACTER COUNTER ──
        if (searchInput && charCounter) {
            searchInput.addEventListener('input', function() {
                charCounter.textContent = `${this.value.length} / 500`;
            });
        }

        // ── FIND BUTTON → navigate with &new=1 ──
        if (findBtn) {
            findBtn.addEventListener('click', function(e) {
                e.preventDefault();
                submitSearch();
            });
        }

        // Cmd/Ctrl+Enter submits search from textarea
        if (searchInput) {
            searchInput.addEventListener('keydown', function(e) {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    submitSearch();
                }
            });
        }
    }

    function submitSearch() {
        const query = (searchInput?.value || '').trim();
        if (!query) { 
            searchInput?.focus(); 
            return; 
        }
        
        // Basic length guard before navigating
        if (query.length > 500) {
            searchInput.value = query.slice(0, 500);
        }
        
        const params = new URLSearchParams();
        params.append('q', query);
        params.append('new', '1');
        window.location.href = `Results.html?${params.toString()}`;
    }
});
