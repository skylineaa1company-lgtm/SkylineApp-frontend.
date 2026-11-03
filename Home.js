document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const charCounter = document.getElementById('charCounter');
    const findBtn = document.getElementById('findBtn');
    const recentList = document.getElementById('recentList');
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';
    
    // ✅ MAX SELECTIONS LIMIT (General)
    const MAX_SELECTIONS = 3;

    // ✅ SKELETON LOADING LOGIC
    const mainHeading = document.querySelector('.main-heading');
    const skeletonItems = document.querySelectorAll('.skeleton-item');
    
    if (mainHeading) {
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.addedNodes.length > 0 || mutation.target.textContent.length > 0) {
                    skeletonItems.forEach(item => item.style.display = 'none');
                    observer.disconnect();
                }
            });
        });
        observer.observe(mainHeading, { childList: true, characterData: true, subtree: true });
    }

    let selectedLocationData = []; 
    let selectedIndustries = [];
    let selectedSizes = []; // Will now hold max 1 item

    // ── CHARACTER COUNTER & AUTOCOMPLETE TRIGGER ──
    if (searchInput && charCounter) {
        searchInput.addEventListener('input', function() {
            const len = this.value.length;
            charCounter.textContent = `${len} / 500`;
            handleSearchInput(this.value);
        });
    }

    // ── FIND BUTTON LOGIC ──
    if (findBtn) {
        findBtn.addEventListener('click', function() {
            const query = searchInput.value.trim();
            if (!query && selectedIndustries.length === 0 && selectedLocationData.length === 0 && selectedSizes.length === 0) {
                searchInput.focus();
                return;
            }
            
            // Prepare structured payload for Understanding Layer
            const payload = {
                query: query,
                locations: selectedLocationData.map(loc => ({ id: loc.name, name: loc.name })),
                industries: selectedIndustries.map(ind => ({ id: ind._id, name: ind.name })),
                sizes: selectedSizes
            };
            
            console.log("Sending to Understanding Layer:", payload);
            window.location.href = `/results?q=${encodeURIComponent(query)}&industries=${JSON.stringify(payload.industries)}&locations=${JSON.stringify(payload.locations)}&sizes=${JSON.stringify(payload.sizes)}`;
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

    // ── MULTI-SELECT LOCATION LOGIC ──
    const locationSearchInputMain = document.getElementById('locationSearchInputMain');
    const locationTagsContainer = document.getElementById('locationTags');
    const locationSuggestionsMain = document.getElementById('locationSuggestionsMain');
    const locationCounter = document.getElementById('locationCounter');

    if (locationSearchInputMain) {
        let locationDebounce;
        
        locationSearchInputMain.addEventListener('input', (e) => {
            clearTimeout(locationDebounce);
            const query = e.target.value.trim();
            
            if (query.length < 1) {
                locationSuggestionsMain.classList.remove('active');
                return;
            }

            locationDebounce = setTimeout(async () => {
                try {
                    const res = await fetch(`${BACKEND_URL}/api/locations/search?query=${encodeURIComponent(query)}`);
                    const data = await res.json();
                    
                    if (data && data.length > 0) {
                        renderLocationSuggestions(data);
                    } else {
                        renderCustomOption(query, 'location');
                    }
                } catch (err) {
                    console.error("Location search error:", err);
                }
            }, 300);
        });

        function renderLocationSuggestions(locations) {
            locationSuggestionsMain.innerHTML = '';
            locations.forEach(loc => {
                if (selectedLocationData.some(s => s.name === loc.name)) return;

                const item = document.createElement('div');
                item.className = 'suggestion-item';
                item.innerHTML = `
                    <span style="font-size:18px;">📍</span>
                    <div style="display:flex; flex-direction:column;">
                        <span>${loc.name}</span>
                        <span style="font-size:12px; color:#8FA3C4;">${loc.city ? loc.city + ', ' : ''}${loc.country || ''}</span>
                    </div>
                `;
                item.addEventListener('click', () => addLocationTag(loc));
                locationSuggestionsMain.appendChild(item);
            });
            locationSuggestionsMain.classList.add('active');
        }

        function addLocationTag(loc) {
            if (selectedLocationData.length >= MAX_SELECTIONS) {
                alert(`You can only select up to ${MAX_SELECTIONS} locations.`);
                return;
            }
            selectedLocationData.push(loc);
            updateLocationUI();
            locationSearchInputMain.value = '';
            locationSuggestionsMain.classList.remove('active');
        }

        window.removeLocationTag = function(name) {
            selectedLocationData = selectedLocationData.filter(loc => loc.name !== name);
            updateLocationUI();
        }

        function updateLocationUI() {
            locationTagsContainer.innerHTML = '';
            selectedLocationData.forEach(loc => {
                const tag = document.createElement('div');
                tag.className = 'location-tag';
                tag.innerHTML = `
                    ${loc.name}
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" onclick="removeLocationTag('${loc.name}')"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                `;
                locationTagsContainer.appendChild(tag);
            });

            if (locationCounter) locationCounter.textContent = `${selectedLocationData.length}/${MAX_SELECTIONS}`;
            locationSearchInputMain.disabled = selectedLocationData.length >= MAX_SELECTIONS;
            locationSearchInputMain.placeholder = selectedLocationData.length >= MAX_SELECTIONS ? "Limit reached" : "Select locations...";
        }
    }

    // ── MULTI-SELECT INDUSTRY LOGIC ──
    const industrySearchInput = document.getElementById('industrySearchInput');
    const industryTagsContainer = document.getElementById('industryTags');
    const industrySuggestions = document.getElementById('industrySuggestions');
    const industryCounter = document.getElementById('industryCounter');

    if (industrySearchInput) {
        let industryDebounce;
        
        industrySearchInput.addEventListener('input', (e) => {
            clearTimeout(industryDebounce);
            const query = e.target.value.trim();
            
            if (query.length < 1) {
                industrySuggestions.classList.remove('active');
                return;
            }

            industryDebounce = setTimeout(async () => {
                try {
                    const res = await fetch(`${BACKEND_URL}/api/industries/search?q=${encodeURIComponent(query)}`);
                    const data = await res.json();
                    
                    if (data.success && data.results.length > 0) {
                        renderIndustrySuggestions(data.results);
                    } else {
                        renderCustomOption(query, 'industry');
                    }
                } catch (err) {
                    console.error("Industry search error:", err);
                }
            }, 300);
        });

        function renderIndustrySuggestions(industries) {
            industrySuggestions.innerHTML = '';
            industries.forEach(ind => {
                if (selectedIndustries.some(s => s._id === ind._id)) return;

                const item = document.createElement('div');
                item.className = 'suggestion-item';
                item.innerHTML = `
                    <span>${ind.name}</span>
                    <span style="font-size:12px; color:#8FA3C4;">${ind.category || ''}</span>
                `;
                item.addEventListener('click', () => addIndustryTag(ind));
                industrySuggestions.appendChild(item);
            });
            industrySuggestions.classList.add('active');
        }

        function renderCustomOption(query, type) {
            industrySuggestions.innerHTML = '';
            const item = document.createElement('div');
            item.className = 'suggestion-item';
            item.innerHTML = `
                <span style="color: var(--accent-cyan);">+ Add "${query}" as custom ${type}</span>
            `;
            item.addEventListener('click', () => {
                if (type === 'industry') {
                    if (selectedIndustries.length >= MAX_SELECTIONS) {
                        alert(`You can only select up to ${MAX_SELECTIONS} industries.`);
                        return;
                    }
                    const customInd = { _id: `custom-${Date.now()}`, name: query, category: 'Custom' };
                    selectedIndustries.push(customInd);
                    updateIndustryUI();
                } else if (type === 'location') {
                    if (selectedLocationData.length >= MAX_SELECTIONS) {
                        alert(`You can only select up to ${MAX_SELECTIONS} locations.`);
                        return;
                    }
                    const customLoc = { name: query, city: '', country: 'Custom' };
                    selectedLocationData.push(customLoc);
                    updateLocationUI();
                }
                industrySearchInput.value = '';
                if(type === 'location') locationSearchInputMain.value = '';
                industrySuggestions.classList.remove('active');
            });
            industrySuggestions.appendChild(item);
            industrySuggestions.classList.add('active');
        }

        function addIndustryTag(industry) {
            if (selectedIndustries.length >= MAX_SELECTIONS) {
                alert(`You can only select up to ${MAX_SELECTIONS} industries.`);
                return;
            }
            selectedIndustries.push(industry);
            updateIndustryUI();
            industrySearchInput.value = '';
            industrySuggestions.classList.remove('active');
        }

        window.removeIndustryTag = function(id) {
            selectedIndustries = selectedIndustries.filter(ind => ind._id !== id);
            updateIndustryUI();
        }

        function updateIndustryUI() {
            industryTagsContainer.innerHTML = '';
            selectedIndustries.forEach(ind => {
                const tag = document.createElement('div');
                tag.className = 'industry-tag';
                tag.innerHTML = `
                    ${ind.name}
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" onclick="removeIndustryTag('${ind._id}')"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                `;
                industryTagsContainer.appendChild(tag);
            });

            if (industryCounter) industryCounter.textContent = `${selectedIndustries.length}/${MAX_SELECTIONS}`;
            industrySearchInput.disabled = selectedIndustries.length >= MAX_SELECTIONS;
            industrySearchInput.placeholder = selectedIndustries.length >= MAX_SELECTIONS ? "Limit reached" : "Select industries...";
        }
    }

    // ── COMPANY SIZE MODAL LOGIC (Single Selection & Direct Display) ──
    const sizeFilterBtn = document.getElementById('sizeFilterBtn');
    const sizeModal = document.getElementById('sizeModal');
    const closeSizeModalBtn = document.getElementById('closeSizeModalBtn');
    const selectedSizeText = document.getElementById('selectedSizeText');
    const minEmployeesInput = document.getElementById('minEmployees');
    const maxEmployeesInput = document.getElementById('maxEmployees');
    const addCustomSizeBtn = document.getElementById('addCustomSizeBtn');

    if (sizeFilterBtn) {
        // Open Modal
        sizeFilterBtn.addEventListener('click', () => {
            sizeModal.classList.add('active');
            // Pre-fill with existing values if they exist
            if (selectedSizes.length > 0) {
                const current = selectedSizes[0];
                const match = current.match(/\((\d+)-(\d+)\)/);
                if (match) {
                    minEmployeesInput.value = match[1];
                    maxEmployeesInput.value = match[2];
                }
            } else {
                minEmployeesInput.value = "";
                maxEmployeesInput.value = "";
            }
            minEmployeesInput.focus();
        });

        // Close Modal
        closeSizeModalBtn.addEventListener('click', () => {
            sizeModal.classList.remove('active');
        });

        sizeModal.addEventListener('click', (e) => {
            if (e.target === sizeModal) {
                sizeModal.classList.remove('active');
            }
        });

        // Handle Custom Size Addition
        if (addCustomSizeBtn) {
            addCustomSizeBtn.addEventListener('click', () => {
                const minVal = parseInt(minEmployeesInput.value);
                const maxVal = parseInt(maxEmployeesInput.value);
                
                // Validation: Both must be numbers
                if (isNaN(minVal) || isNaN(maxVal)) {
                    alert("Please enter valid numbers for both Minimum and Maximum.");
                    return;
                }

                // Validation: Min cannot be greater than Max
                if (minVal > maxVal) {
                    alert("Minimum value cannot be greater than Maximum value.");
                    return;
                }

                // Create Tag Label in (Min-Max) format
                const label = `(${minVal}-${maxVal})`;
                
                // Replace existing size (Single Selection Logic)
                selectedSizes = [label];
                updateSizeUI();
                
                // Clear inputs and close modal
                minEmployeesInput.value = '';
                maxEmployeesInput.value = '';
                sizeModal.classList.remove('active');
            });
        }

        function updateSizeUI() {
            // Update Text in Filter Button directly
            if (selectedSizes.length > 0) {
                selectedSizeText.textContent = selectedSizes[0]; // Shows e.g., "(2-4)"
                selectedSizeText.style.color = "#FFFFFF";
            } else {
                selectedSizeText.textContent = "Company size";
                selectedSizeText.style.color = "var(--accent-blue)";
            }
        }
    }

    // ── SEARCH BOX AUTOCOMPLETE (Locations) ──
    let debounceTimer;
    let autocompleteAbortController = null;
    const suggestionsDropdown = document.createElement('div');
    suggestionsDropdown.className = 'suggestions-dropdown';
    searchInput.parentElement.appendChild(suggestionsDropdown);

    function handleSearchInput(value) {
        clearTimeout(debounceTimer);
        if (value.length < 2) {
            suggestionsDropdown.classList.remove('active');
            return;
        }
        debounceTimer = setTimeout(() => fetchSearchSuggestions(value), 300);
    }

    async function fetchSearchSuggestions(query) {
        if (autocompleteAbortController) autocompleteAbortController.abort();
        autocompleteAbortController = new AbortController();

        try {
            const res = await fetch(`${BACKEND_URL}/api/locations/search?query=${encodeURIComponent(query)}`, {
                signal: autocompleteAbortController.signal
            });
            if (!res.ok) throw new Error('API Error');
            const matches = await res.json();
            
            if (matches.length > 0) showSuggestions(matches);
            else suggestionsDropdown.classList.remove('active');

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
