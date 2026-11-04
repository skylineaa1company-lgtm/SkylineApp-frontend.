document.addEventListener('DOMContentLoaded', function() {
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';
    const resultsList = document.getElementById('resultsList');
    const resultsCount = document.getElementById('resultsCount');
    const searchDescription = document.getElementById('searchDescription');
    const activeFiltersContainer = document.getElementById('activeFilters');
    const loadMoreBtn = document.getElementById('loadMoreBtn');
    
    // Get query params from URL
    const urlParams = new URLSearchParams(window.location.search);
    const query = urlParams.get('q') || '';
    const industries = JSON.parse(urlParams.get('industries') || '[]');
    const locations = JSON.parse(urlParams.get('locations') || '[]');
    const sizes = JSON.parse(urlParams.get('sizes') || '[]');

    let currentPage = 1;
    let isLoading = false;

    // Initialize Page
    async function init() {
        updateSearchSummary();
        await fetchResults();
    }

    function updateSearchSummary() {
        // Update Description
        let descText = query;
        if (locations.length > 0) descText += ` in ${locations.map(l => l.name).join(', ')}`;
        if (industries.length > 0) descText += ` for ${industries.map(i => i.name).join(', ')}`;
        searchDescription.textContent = descText || "All companies";

        // Render Active Filters
        activeFiltersContainer.innerHTML = '';
        
        locations.forEach(loc => {
            createFilterChip('Location', loc.name, () => removeFilter('location', loc.name));
        });
        
        industries.forEach(ind => {
            createFilterChip('Industry', ind.name, () => removeFilter('industry', ind.id));
        });

        sizes.forEach(size => {
            createFilterChip('Size', size, () => removeFilter('size', size));
        });
    }

    function createFilterChip(type, value, onRemove) {
        const chip = document.createElement('div');
        chip.className = 'filter-chip';
        chip.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                ${type === 'Location' ? '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>' : 
                  type === 'Industry' ? '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>' : 
                  '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'}
            </svg>
            <span>${value}</span>
            <svg class="remove-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        `;
        chip.querySelector('.remove-icon').addEventListener('click', onRemove);
        activeFiltersContainer.appendChild(chip);
    }

    function removeFilter(type, value) {
        // Logic to remove filter and reload page would go here
        // For now, we'll just alert as a placeholder for the refinement logic
        alert(`Removing ${type}: ${value}. Implement refinement logic here.`);
    }

    async function fetchResults() {
        if (isLoading) return;
        isLoading = true;
        
        // Show skeleton if first load
        if (currentPage === 1) {
            resultsList.innerHTML = `
                <div class="skeleton-card"><div class="skeleton-logo"></div><div class="skeleton-content"><div class="skeleton-title"></div><div class="skeleton-meta"></div><div class="skeleton-desc"></div></div></div>
                <div class="skeleton-card"><div class="skeleton-logo"></div><div class="skeleton-content"><div class="skeleton-title"></div><div class="skeleton-meta"></div><div class="skeleton-desc"></div></div></div>
            `;
        }

        try {
            // Construct API URL
            let apiUrl = `${BACKEND_URL}/api/search?q=${encodeURIComponent(query)}&page=${currentPage}`;
            if (industries.length) apiUrl += `&industries=${encodeURIComponent(JSON.stringify(industries))}`;
            if (locations.length) apiUrl += `&locations=${encodeURIComponent(JSON.stringify(locations))}`;
            if (sizes.length) apiUrl += `&sizes=${encodeURIComponent(JSON.stringify(sizes))}`;

            const res = await fetch(apiUrl, { credentials: 'include' });
            if (!res.ok) throw new Error('Failed to fetch results');
            
            const data = await res.json();
            
            // Clear skeletons on first load
            if (currentPage === 1) resultsList.innerHTML = '';
            
            resultsCount.textContent = `${data.total || 0} companies found`;
            
            if (data.companies && data.companies.length > 0) {
                data.companies.forEach(company => renderCompanyCard(company));
                loadMoreBtn.style.display = data.hasMore ? 'flex' : 'none';
            } else {
                if (currentPage === 1) {
                    resultsList.innerHTML = '<p style="text-align:center; color:#8FA3C4; padding:20px;">No companies found matching your criteria.</p>';
                }
                loadMoreBtn.style.display = 'none';
            }
            
        } catch (err) {
            console.error("Search error:", err);
            if (currentPage === 1) {
                resultsList.innerHTML = '<p style="text-align:center; color:#FF5555; padding:20px;">Error loading results. Please try again.</p>';
            }
        } finally {
            isLoading = false;
        }
    }

    function renderCompanyCard(company) {
        const card = document.createElement('div');
        card.className = 'company-card';
        
        const logoHtml = company.logo 
            ? `<img src="${company.logo}" alt="${company.name} logo" />` 
            : `<div class="company-logo-initials">${company.name.substring(0, 2).toUpperCase()}</div>`;
            
        const isSaved = company.isSaved || false; // Assuming backend returns this
        
        card.innerHTML = `
            <div class="company-logo">${logoHtml}</div>
            <div class="company-info">
                <div class="company-name">${company.name}</div>
                <div class="company-meta">
                    <div class="meta-item">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
                        ${company.industry || 'Unknown Industry'}
                    </div>
                    <div class="meta-item">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                        ${company.location || 'Unknown Location'}
                    </div>
                    <div class="meta-item">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                        ${company.employeeRange || 'Unknown Size'}
                    </div>
                </div>
                <div class="company-desc">${company.description || 'No description available.'}</div>
                <div class="card-actions">
                    <button class="view-details-btn" onclick="window.location.href='/company/${company.id}'">
                        View details
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
                    </button>
                    <button class="save-btn ${isSaved ? 'saved' : ''}" data-id="${company.id}">
                        <svg viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
                        ${isSaved ? 'Saved' : 'Save'}
                    </button>
                </div>
            </div>
        `;
        
        // Add Save Event Listener
        const saveBtn = card.querySelector('.save-btn');
        saveBtn.addEventListener('click', () => toggleSave(company.id, saveBtn));
        
        resultsList.appendChild(card);
    }

    async function toggleSave(companyId, btn) {
        try {
            const isCurrentlySaved = btn.classList.contains('saved');
            const method = isCurrentlySaved ? 'DELETE' : 'POST';
            
            const res = await fetch(`${BACKEND_URL}/api/saved/${companyId}`, {
                method: method,
                credentials: 'include'
            });
            
            if (res.ok) {
                if (isCurrentlySaved) {
                    btn.classList.remove('saved');
                    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg> Save`;
                } else {
                    btn.classList.add('saved');
                    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg> Saved`;
                }
            }
        } catch (err) {
            console.error("Save error:", err);
        }
    }

    // Load More Event
    loadMoreBtn.addEventListener('click', () => {
        currentPage++;
        fetchResults();
    });

    // Refine Search Event
    document.getElementById('refineBtn').addEventListener('click', () => {
        window.location.href = '/'; // Go back to home to refine
    });

    init();
});
