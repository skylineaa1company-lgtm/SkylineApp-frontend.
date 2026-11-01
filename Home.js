document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const charCounter = document.getElementById('charCounter');
    const findBtn = document.getElementById('findBtn');
    const recentList = document.getElementById('recentList');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ✅ STORE SELECTED LOCATION STRUCTURE
    let selectedLocationData = null; 

    // ── CHARACTER COUNTER & AUTOCOMPLETE TRIGGER ──
    if (searchInput && charCounter) {
        searchInput.addEventListener('input', function() {
            const len = this.value.length;
            charCounter.textContent = `${len} / 500`;
            handleSearchInput(this.value);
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
            console.log("Searching for:", query, "in", selectedLocationData);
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

    // ── LOCATION MODAL LOGIC (Using Geoapify via Backend) ──
    const locationBtn = document.getElementById('locationFilterBtn');
    const locationModal = document.getElementById('locationModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const locationSearchInput = document.getElementById('locationSearchInput');
    const locationList = document.getElementById('locationList');
    const selectedLocationText = document.getElementById('selectedLocationText');

    let currentSelection = null;
    let retryCount = 0;
    let currentAbortController = null; // ✅ For cancelling old requests

    async function fetchLocationsFromBackend(query = "") {
        // Cancel any previous pending request
        if (currentAbortController) {
            currentAbortController.abort();
        }
        currentAbortController = new AbortController();

        // Show loading state
        locationList.innerHTML = '<div style="padding:20px; text-align:center; color:#8FA3C4;">Searching...</div>';
        
        try {
            const url = query 
                ? `${BACKEND_URL}/api/locations/search?query=${encodeURIComponent(query)}`
                : `${BACKEND_URL}/api/locations/search?query=world`;

            // Pass the signal to fetch
            const res = await fetch(url, { signal: currentAbortController.signal });
            
            if (!res.ok) {
                throw new Error(`Server returned ${res.status}`);
            }
            
            const data = await res.json();
            
            // Reset retry count on success
            retryCount = 0; 
            renderLocationList(data);

        } catch (error) {
            // Ignore errors if the request was intentionally cancelled
            if (error.name === 'AbortError') return;

            console.error("Failed to fetch locations:", error);
            
            // Retry logic
            if (retryCount < 3) {
                retryCount++;
                locationList.innerHTML = `<div style="padding:20px; text-align:center; color:#8FA3C4;">Retrying... (${retryCount}/3)</div>`;
                setTimeout(() => fetchLocationsFromBackend(query), 2000);
            } else {
                locationList.innerHTML = '<div style="padding:20px; text-align:center; color:#FF5555;">Could not load locations. Please check your connection.</div>';
            }
        }
    }

    function renderLocationList(locations) {
        locationList.innerHTML = "";
        
        if (!locations || locations.length === 0) {
            locationList.innerHTML = '<div style="padding:20px; text-align:center; color:#8FA3C4;">No locations found</div>';
            return;
        }

        locations.forEach(loc => {
            const item = document.createElement('div');
            item.className = `location-item ${currentSelection === loc.name ? 'selected' : ''}`;
            item.innerHTML = `
                <span style="font-size:20px;">📍</span>
                <div style="display:flex; flex-direction:column;">
                    <span style="color:white; font-weight:500;">${loc.name}</span>
                    <span style="font-size:12px; color:#8FA3C4;">${loc.city ? loc.city + ', ' : ''}${loc.country || ''}</span>
                </div>
            `;
            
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
        retryCount = 0;
        fetchLocationsFromBackend("");
    });

    closeModalBtn.addEventListener('click', () => locationModal.classList.remove('active'));
    locationModal.addEventListener('click', (e) => {
        if (e.target === locationModal) locationModal.classList.remove('active');
    });
    
    // Debounce search in modal
    let modalDebounce;
    locationSearchInput.addEventListener('input', (e) => {
        clearTimeout(modalDebounce);
        modalDebounce = setTimeout(() => {
            retryCount = 0;
            fetchLocationsFromBackend(e.target.value);
        }, 500); // ✅ Increased debounce to 500ms for stability
    });


    // ── ✅ SEARCH BOX AUTOCOMPLETE (The Core Feature) ──
    let debounceTimer;
    let autocompleteAbortController = null; // ✅ For cancelling autocomplete requests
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
        }, 500); // ✅ Increased debounce to 500ms
    }

    async function fetchSearchSuggestions(query) {
        // Cancel previous autocomplete request
        if (autocompleteAbortController) {
            autocompleteAbortController.abort();
        }
        autocompleteAbortController = new AbortController();

        try {
            const res = await fetch(`${BACKEND_URL}/api/locations/search?query=${encodeURIComponent(query)}`, {
                signal: autocompleteAbortController.signal
            });
            
            if (!res.ok) throw new Error('API Error');
            
            const matches = await res.json();
            
            if (matches.length > 0) {
                showSuggestions(matches);
            } else {
                suggestionsDropdown.classList.remove('active');
            }

        } catch (err) {
            if (err.name === 'AbortError') return;
            console.error("Suggestion error:", err);
        }
    }

    function showSuggestions(matches) {
        suggestionsDropdown.innerHTML = '';
        matches.forEach(match => {
            const item = document.createElement('div');
            item.className = 'suggestion-item';
            item.innerHTML = `
                <span style="font-size:18px;">📍</span>
                <div style="display:flex; flex-direction:column;">
                    <span>${match.name}</span>
                    <span style="font-size:12px; color:#8FA3C4;">${match.city ? match.city + ', ' : ''}${match.country || ''}</span>
                </div>
            `;
            item.addEventListener('click', () => {
                selectedLocationData = match; 
                searchInput.value = match.name;
                suggestionsDropdown.classList.remove('active');
                charCounter.textContent = `${match.name.length} / 500`;
            });
            suggestionsDropdown.appendChild(item);
        });
        suggestionsDropdown.classList.add('active');
    }

    document.addEventListener('click', (e) => {
        if (!searchInput.contains(e.target) && !suggestionsDropdown.contains(e.target)) {
            suggestionsDropdown.classList.remove('active');
        }
    });
});
