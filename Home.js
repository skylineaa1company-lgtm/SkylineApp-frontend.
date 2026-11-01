document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const charCounter = document.getElementById('charCounter');
    const findBtn = document.getElementById('findBtn');
    const recentList = document.getElementById('recentList');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ── CHARACTER COUNTER ──
    if (searchInput && charCounter) {
        searchInput.addEventListener('input', function() {
            const len = this.value.length;
            charCounter.textContent = `${len} / 500`;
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

    // ── REAL LOCATION MODAL LOGIC ──
    const locationBtn = document.getElementById('locationFilterBtn');
    const locationModal = document.getElementById('locationModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const locationSearchInput = document.getElementById('locationSearchInput');
    const locationList = document.getElementById('locationList');
    const selectedLocationText = document.getElementById('selectedLocationText');

    let allLocations = []; // Will store real API data
    let currentSelection = null;

    // 1. Fetch Real Countries from RestCountries API
    async function fetchLocations() {
        locationList.innerHTML = '<div style="padding:20px; text-align:center; color:#8FA3C4;">Loading locations...</div>';
        
        try {
            // Fetching name, flag, and region for all countries
            const response = await fetch('https://restcountries.com/v3.1/all?fields=name,flags,region');
            if (!response.ok) throw new Error('API Error');
            
            const data = await response.json();
            
            // Map API data to our format
            allLocations = data.map(country => ({
                name: country.name.common,
                flag: country.flags.svg || '🌍', // Use SVG flag or fallback
                region: country.region
            }));

            // Sort alphabetically
            allLocations.sort((a, b) => a.name.localeCompare(b.name));

            // Add "Global" option manually at the top
            allLocations.unshift({ name: "Global / Worldwide", flag: "🌍", region: "All" });

            renderLocations();

        } catch (error) {
            console.error("Failed to fetch locations:", error);
            // Fallback to a small static list if API fails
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

    // 2. Render the list based on search filter
    function renderLocations(filter = "") {
        locationList.innerHTML = "";
        
        const filtered = allLocations.filter(loc => 
            loc.name.toLowerCase().includes(filter.toLowerCase()) ||
            (loc.region && loc.region.toLowerCase().includes(filter.toLowerCase()))
        );

        if (filtered.length === 0) {
            locationList.innerHTML = '<div style="padding:20px; text-align:center; color:#8FA3C4;">No locations found</div>';
            return;
        }

        // Limit display to first 100 results for performance if list is huge
        const displayList = filtered.slice(0, 100);

        displayList.forEach(loc => {
            const item = document.createElement('div');
            item.className = `location-item ${currentSelection === loc.name ? 'selected' : ''}`;
            // Using img tag for SVG flags for better quality
            item.innerHTML = `
                <img src="${loc.flag}" alt="flag" style="width:24px; height:auto; border-radius:4px;">
                <span>${loc.name}</span>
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

    // 3. Event Listeners
    locationBtn.addEventListener('click', () => {
        locationModal.classList.add('active');
        locationSearchInput.value = "";
        locationSearchInput.focus();
        // If data hasn't loaded yet, fetch it
        if (allLocations.length === 0) fetchLocations();
        else renderLocations();
    });

    closeModalBtn.addEventListener('click', () => {
        locationModal.classList.remove('active');
    });

    locationModal.addEventListener('click', (e) => {
        if (e.target === locationModal) {
            locationModal.classList.remove('active');
        }
    });

    locationSearchInput.addEventListener('input', (e) => {
        renderLocations(e.target.value);
    });

    // Initial fetch on page load so it's ready when clicked
    fetchLocations();
});
