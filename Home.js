document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const charCounter = document.getElementById('charCounter');
    const findBtn = document.getElementById('findBtn');
    const recentList = document.getElementById('recentList');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ── CHARACTER COUNTER ──
    if (searchInput && charCounter) {
        searchInput.addEventListener('input', function() {
            charCounter.textContent = `${this.value.length} / 500`;
        });
    }

    // ── FIND BUTTON → navigate to Results.html?q=...&new=1 ──
    if (findBtn) {
        findBtn.addEventListener('click', function(e) {
            e.preventDefault();

            const query = (searchInput?.value || '').trim();
            if (!query) {
                searchInput?.focus();
                return;
            }

            const params = new URLSearchParams();
            params.append('q', query);
            params.append('new', '1');   // ✅ signal: this is a fresh Find click

            window.location.href = `Results.html?${params.toString()}`;
        });
    }

    // ── RECENT SEARCHES (kept as before) ──
    async function loadRecentSearches() {
        try {
            const res = await fetch(`${BACKEND_URL}/api/history/recent`, {
                method: 'GET',
                credentials: 'include'
            });
            if (!res.ok) throw new Error('Failed to load history');

            const data = await res.json();
            const searches = data.searches || [];
            recentList.innerHTML = '';

            if (searches.length === 0) {
                recentList.innerHTML = '<p style="color:#8FA3C4; text-align:center; padding:10px;">No recent searches found.</p>';
                return;
            }

            searches.slice(0, 3).forEach(item => {
                const row = document.createElement('a');
                row.className = 'recent-item';
                row.href = `Results.html?q=${encodeURIComponent(item.query)}`;
                row.innerHTML = `
                    <div class="item-icon">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    </div>
                    <span class="item-query">${item.query}</span>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6CA6FF" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
                `;
                recentList.appendChild(row);
            });
        } catch (err) {
            console.error('History load error:', err);
            recentList.innerHTML = '<p style="color:#FF5555; text-align:center; padding:10px;">Could not load history.</p>';
        }
    }
    loadRecentSearches();
});
