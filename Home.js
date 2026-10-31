document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const charCounter = document.getElementById('charCounter');
    const chips = document.querySelectorAll('.chip');
    const findBtn = document.getElementById('findBtn');
    const recentList = document.getElementById('recentList');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ── CHARACTER COUNTER ──
    if (searchInput && charCounter) {
        searchInput.addEventListener('input', function() {
            const len = this.value.length;
            charCounter.textContent = `${len}/500`;
            charCounter.style.color = len >= 450 ? '#FF5555' : '#9295A5';
        });
    }

    // ── CHIP CLICK TO POPULATE ──
    chips.forEach(chip => {
        chip.addEventListener('click', function() {
            if (searchInput) {
                searchInput.value = this.getAttribute('data-query');
                searchInput.dispatchEvent(new Event('input'));
                searchInput.focus();
            }
        });
    });

    // ── FIND BUTTON REDIRECT ──
    if (findBtn && searchInput) {
        findBtn.addEventListener('click', function() {
            const query = searchInput.value.trim();
            if (!query) {
                searchInput.focus();
                return;
            }
            // Navigate to existing results page with query param
            window.location.href = `/results?q=${encodeURIComponent(query)}`;
        });
    }

    // ── LOAD REAL RECENT SEARCHES ──
    async function loadRecentSearches() {
        try {
            // Fetch from existing backend endpoint for history
            const res = await fetch(`${BACKEND_URL}/api/history/recent`, {
                method: 'GET',
                credentials: 'include' // Send HttpOnly cookie
            });

            if (!res.ok) throw new Error('Failed to load history');
            
            const data = await res.json();
            const searches = data.searches || []; // Expecting array of { query, date }

            recentList.innerHTML = ''; // Clear skeletons

            if (searches.length === 0) {
                recentList.innerHTML = '<p style="color:#9295A5; text-align:center; padding:20px;">No recent searches found.</p>';
                return;
            }

            searches.slice(0, 2).forEach((item, index) => {
                const row = document.createElement('a');
                row.className = 'recent-item';
                row.href = `/results?q=${encodeURIComponent(item.query)}`;
                
                row.innerHTML = `
                    <div class="item-icon-box">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#9295A5" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    </div>
                    <div class="item-content">
                        <span class="item-query">${item.query}</span>
                        <span class="item-date">${new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    </div>
                    <svg class="item-chevron" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
                `;
                
                recentList.appendChild(row);
                
                // Add divider if not last item
                if (index < searches.slice(0, 2).length - 1) {
                    const divider = document.createElement('div');
                    divider.className = 'item-divider';
                    recentList.appendChild(divider);
                }
            });

        } catch (err) {
            console.error('History load error:', err);
            // Fallback to empty state or keep skeletons if preferred
            recentList.innerHTML = '<p style="color:#FF5555; text-align:center; padding:20px;">Could not load search history.</p>';
        }
    }

    // Initial load
    loadRecentSearches();
});
