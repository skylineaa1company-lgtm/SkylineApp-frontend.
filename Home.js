document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const charCounter = document.getElementById('charCounter');
    const findBtn = document.getElementById('findBtn');
    const recentList = document.getElementById('recentList');
    const homeContainer = document.querySelector('.home-container');
    const bottomNav = document.querySelector('.bottom-nav');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ✅ FIX C7: Hide page content until auth is verified
    if (homeContainer) homeContainer.style.opacity = '0';
    if (bottomNav) bottomNav.style.display = 'none';

    // ✅ FIX S18: Auth guard — redirect only if confirmed unauthorized, not on network error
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
            
            showOfflineNotice();
            initPage(true); // Init without history loading
        }
    })();

    function showOfflineNotice() {
        if (!recentList) return;
        recentList.innerHTML = `
            <div style="text-align:center; padding:20px; color:#F59E0B;">
                <p>Connection lost. Some features may be unavailable.</p>
                <button id="retryAuthBtn" style="margin-top:12px; padding:8px 16px; background:transparent; border:1px solid #F59E0B; color:#F59E0B; border-radius:8px; cursor:pointer; font-family:inherit;">Retry connection</button>
            </div>
        `;
        document.getElementById('retryAuthBtn')?.addEventListener('click', () => {
            location.reload();
        });
    }

    function initPage(skipHistory = false) {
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

        // ✅ FIX O18: Cmd/Ctrl+Enter submits search from textarea
        if (searchInput) {
            searchInput.addEventListener('keydown', function(e) {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    submitSearch();
                }
            });
        }

        // ── RECENT SEARCHES ──
        if (!skipHistory) {
            loadRecentSearches();
        } else {
            // Skip history when offline — show placeholder
            if (recentList) {
                recentList.innerHTML = '<p style="color:#8FA3C4; text-align:center; padding:10px;">Recent searches unavailable.</p>';
            }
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

    async function loadRecentSearches() {
        if (!recentList) return;
        
        // Show skeletons while loading
        recentList.innerHTML = `
            <div class="skeleton-item"><div class="skeleton-icon"></div><div class="skeleton-text"></div></div>
            <div class="skeleton-item"><div class="skeleton-icon"></div><div class="skeleton-text"></div></div>
        `;

        // ✅ FIX T11: AbortController timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        try {
            const res = await fetch(`${BACKEND_URL}/api/history?limit=3&skip=0`, {
                credentials: 'include',
                signal: controller.signal
            });
            
            clearTimeout(timeoutId);
            
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            
            const data = await res.json();
            const items = Array.isArray(data?.items) ? data.items : [];
            
            if (items.length === 0) {
                recentList.innerHTML = '<p style="color:#8FA3C4; text-align:center; padding:10px;">No recent searches found.</p>';
                return;
            }

            recentList.innerHTML = '';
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
            
        } catch (err) {
            clearTimeout(timeoutId);
            
            // ✅ FIX M1: Friendly error with retry button
            const isTimeout = err.name === 'AbortError';
            const msg = isTimeout 
                ? 'Loading took too long.' 
                : 'Could not load history.';
                
            recentList.innerHTML = `
                <div style="text-align:center; padding:10px;">
                    <p style="color:#FF5555; margin-bottom:8px;">${msg}</p>
                    <button id="retryHistoryBtn" style="padding:6px 14px; background:transparent; border:1px solid var(--accent-cyan); color:var(--accent-cyan); border-radius:6px; cursor:pointer; font-size:13px; font-family:inherit;">Try again</button>
                </div>
            `;
            
            document.getElementById('retryHistoryBtn')?.addEventListener('click', () => {
                loadRecentSearches();
            });
        }
    }

    function escapeHTML(s) {
        return String(s).replace(/[&<>"']/g, ch => ({
            '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
        }[ch]));
    }
});
