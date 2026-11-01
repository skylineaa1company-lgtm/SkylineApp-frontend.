document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const charCounter = document.getElementById('charCounter');
    const findBtn = document.getElementById('findBtn');
    const recentList = document.getElementById('recentList');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ── CHARACTER COUNTER & AUTOCOMPLETE TRIGGER ──
    if (searchInput && charCounter) {
        searchInput.addEventListener('input', function() {
            const len = this.value.length;
            charCounter.textContent = `${len} / 500`;
            handleSearchInput(this.value); // Trigger suggestions
        });
    }

    // ── FIND BUTTON LOGIC ──
    if (findBtn && searchInput) {
        findBtn.addEventListener('click', function() {
            const query = searchInput.value.trim();
            if (!query) {
                searchInput.focus();
                return;
            }
            window.location.href = `/results?q=${encodeURIComponent(query)}`;
        });
    }

    // ── LOAD REAL RECENT SEARCHES ──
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
                row.href = `/results?q=${encodeURIComponent(item.query)}`;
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

    // ── LOCATION MODAL LOGIC ──
    const locationBtn = document.getElementById('locationFilterBtn');
    const locationModal = document.getElementById('locationModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const locationSearchInput = document.getElementById('locationSearchInput');
    const locationList = document.getElementById('locationList');
    const selectedLocationText = document.getElementById('selectedLocationText');

    let allLocations = [];
    let currentSelection = null;

    async function fetchLocations() {
        locationList.innerHTML = '<div style="padding:20px; text-align:center; color:#8FA3C4;">Loading locations...</div>';
        try {
            const response = await fetch('https://restcountries.com/v3.1/all?fields=name,flags,region');
            if (!response.ok) throw new Error('API Error');
            const data = await response.json();
            allLocations = data.map(country => ({
                name: country.name.common,
                flag: country.flags.svg || '🌍',
                region: country.region
            }));
            allLocations.sort((a, b) => a.name.localeCompare(b.name));
            allLocations.unshift({ name: "Global / Worldwide", flag: "🌍", region: "All" });
            renderLocations();
        } catch (error) {
            console.error("Failed to fetch locations:", error);
            allLocations = [
                { name: "United States", flag: "🇺🇸" },
                { name: "United Kingdom", flag: "🇬🇧" },
                { name: "Nigeria", flag: "🇳🇬" },
                { name: "India", flag: "🇮🇳" },
                { name: "Global / Worldwide", flag: "🌍" }
            ];
            renderLocations();
        }
    }

    function renderLocations(filter = "") {
        locationList.innerHTML = "";
        const filtered = allLocations.filter(loc => loc.name.toLowerCase().includes(filter.toLowerCase()));
        if (filtered.length === 0) {
            locationList.innerHTML = '<div style="padding:20px; text-align:center; color:#8FA3C4;">No locations found</div>';
            return;
        }
        filtered.slice(0, 100).forEach(loc => {
            const item = document.createElement('div');
            item.className = `location-item ${currentSelection === loc.name ? 'selected' : ''}`;
            item.innerHTML = `<img src="${loc.flag}" alt="flag" style="width:24px; height:auto; border-radius:4px;"><span>${loc.name}</span>`;
            item.addEventListener('click', () => {
                currentSelection = loc.name;
                selectedLocationText.textContent = loc.name;
                selectedLocationText.style.color = "#FFFFFF";
                locationModal.classList.remove('active');
            });
            locationList.appendChild(item);
        });
    }

    locationBtn.addEventListener('click', () => {
        locationModal.classList.add('active');
        locationSearchInput.value = "";
        locationSearchInput.focus();
        if (allLocations.length === 0) fetchLocations();
        else renderLocations();
    });

    closeModalBtn.addEventListener('click', () => locationModal.classList.remove('active'));
    locationModal.addEventListener('click', (e) => {
        if (e.target === locationModal) locationModal.classList.remove('active');
    });
    locationSearchInput.addEventListener('input', (e) => renderLocations(e.target.value));
    fetchLocations();


    // ── ✅ NEW: SEARCH BOX AUTOCOMPLETE LOGIC ──
    let debounceTimer;
    const suggestionsDropdown = document.createElement('div');
    suggestionsDropdown.className = 'suggestions-dropdown';
    searchInput.parentElement.appendChild(suggestionsDropdown);

    function handleSearchInput(value) {
        clearTimeout(debounceTimer);
        
        if (value.length < 2) {
            suggestionsDropdown.classList.remove('active');
            return;
        }

        debounceTimer = setTimeout(() => {
            fetchSearchSuggestions(value);
        }, 300); // Wait 300ms after typing stops
    }

    async function fetchSearchSuggestions(query) {
        try {
            // Filter our existing country list first for instant results
            const localMatches = allLocations.filter(loc => 
                loc.name.toLowerCase().includes(query.toLowerCase())
            ).slice(0, 5);

            if (localMatches.length > 0) {
                showSuggestions(localMatches);
                return;
            }

            // If no local matches, hide dropdown to allow normal keyword search
            suggestionsDropdown.classList.remove('active');

        } catch (err) {
            console.error("Suggestion error:", err);
        }
    }

    function showSuggestions(matches) {
        suggestionsDropdown.innerHTML = '';
        matches.forEach(match => {
            const item = document.createElement('div');
            item.className = 'suggestion-item';
            item.innerHTML = `
                <img src="${match.flag}" class="suggestion-flag">
                <span>${match.name}</span>
            `;
            item.addEventListener('click', () => {
                searchInput.value = match.name; // Fill the search box
                suggestionsDropdown.classList.remove('active'); // Hide dropdown
                charCounter.textContent = `${match.name.length} / 500`; // Update counter
            });
            suggestionsDropdown.appendChild(item);
        });
        suggestionsDropdown.classList.add('active');
    }

    // Close suggestions when clicking outside
    document.addEventListener('click', (e) => {
        if (!searchInput.contains(e.target) && !suggestionsDropdown.contains(e.target)) {
            suggestionsDropdown.classList.remove('active');
        }
    });
});
