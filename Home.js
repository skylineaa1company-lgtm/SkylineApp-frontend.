document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const charCounter = document.getElementById('charCounter');
    const findBtn = document.getElementById('findBtn');
    const recentList = document.getElementById('recentList');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ✅ Auth guard: redirect to login if not authenticated
    (async function checkAuth() {
        try {
            const res = await fetch(`${BACKEND_URL}/api/auth/me`, {
                credentials: 'include'
            });
            if (!res.ok) {
                window.location.href = 'Login.html';
                return;
            }
        } catch {
            // Network error — redirect to login to be safe
            window.location.href = 'Login.html';
            return;
        }

        // User is authenticated — load page content
        initPage();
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
                const query = (searchInput?.value || '').trim();
                if (!query) { searchInput?.focus(); return; }
                const params = new URLSearchParams();
                params.append('q', query);
                params.append('new', '1');
                window.location.href = `Results.html?${params.toString()}`;
            });
        }

        // ── RECENT SEARCHES ──
        loadRecentSearches();
    }

    async function loadRecentSearches() {
        try {
            const res = await fetch(`${BACKEND_URL}/api/history?limit=3&skip=0`, {
                credentials: 'include'
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            const items = Array.isArray(data?.items) ? data.items : [];
            recentList.innerHTML = '';

            if (items.length === 0) {
                recentList.innerHTML = '<p style="color:#8FA3C4; text-align:center; padding:10px;">No recent searches found.</p>';
                return;
            }

            items.forEach(item => {
                const q = item.query || 'Untitled search';
                const row = document.createElement('div');
                row.className = 'recent-item';
                row.innerHTML = `
                    <div class="item-icon">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    </div>
                    <span class="item-query">${escapeHTML(q)}</span>
                `;
                recentList.appendChild(row);
            });
        } catch {
            recentList.innerHTML = '<p style="color:#FF5555; text-align:center; padding:10px;">Could not load history.</p>';
        }
    }

    function escapeHTML(s) {
        return String(s).replace(/[&<>"']/g, ch => ({
            '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
        }[ch]));
    }
});
