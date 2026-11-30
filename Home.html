document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const charCounter = document.getElementById('charCounter');
    const findBtn = document.getElementById('findBtn');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ✅ Page is visible immediately
    initPage();
    
    // ✅ Load Plan Pill
    loadPlanPill();

    // ✅ Auth check runs silently in background
    (async function checkAuth() {
        try {
            const res = await fetch(`${BACKEND_URL}/api/auth/me`, {
                credentials: 'include'
            });

            if (res.status === 401 || res.status === 403) {
                window.location.href = 'Login.html';
            }
        } catch {
            // Network error → stay on page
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

        if (query.length > 500) {
            searchInput.value = query.slice(0, 500);
        }

        const params = new URLSearchParams();
        params.append('q', query);
        params.append('new', '1');
        window.location.href = `Results.html?${params.toString()}`;
    }

    // ═══════════════════════════════════════════
    // ✅ PLAN PILL LOGIC
    // ═══════════════════════════════════════════
    async function loadPlanPill() {
        const pill = document.getElementById('planPill');
        const nameEl = document.getElementById('planName');
        if (!pill || !nameEl) return;

        try {
            const res = await fetch(`${BACKEND_URL}/api/subscription/me`, {
                credentials: 'include'
            });
            
            if (!res.ok) return;
            
            const data = await res.json();
            if (!data.ok) return;

            const tier = data.tier || 'free';
            const isPaid = ['starter', 'growth', 'agency'].includes(tier);

            // Format name
            nameEl.textContent = tier === 'free' ? 'Free Plan' : 
                                 tier.charAt(0).toUpperCase() + tier.slice(1) + ' Plan';

            // Style based on tier
            pill.classList.remove('is-free', 'is-paid');
            pill.classList.add(isPaid ? 'is-paid' : 'is-free');

            // Update link text/behavior if needed (optional)
            // For now, it always goes to Plan.html
            
            pill.hidden = false;

        } catch (err) {
            console.warn('[Home] Could not load plan pill', err);
        }
    }
});
