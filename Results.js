document.addEventListener('DOMContentLoaded', function() {
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';
    
    // UI Elements
    const searchDescription = document.getElementById('searchDescription');
    const searchQueryDesc = document.getElementById('searchQueryDesc');
    const progressFill = document.getElementById('progressFill');
    const statusBadge = document.getElementById('statusBadge');
    const resultsPlaceholder = document.getElementById('resultsPlaceholder');
    const resultsList = document.getElementById('resultsList');
    const recentSection = document.querySelector('.recent-section');
    const researchCard = document.getElementById('researchCard');

    // Get query params
    const urlParams = new URLSearchParams(window.location.search);
    const query = urlParams.get('q') || '';
    const locations = JSON.parse(urlParams.get('locations') || '[]');
    const industries = JSON.parse(urlParams.get('industries') || '[]');
    const sizes = JSON.parse(urlParams.get('sizes') || '[]');

    init();

    async function init() {
        updateHeader();
        
        // If there are no search parameters, just show recent results
        if (!query && locations.length === 0 && industries.length === 0 && sizes.length === 0) {
            if (researchCard) researchCard.style.display = 'none';
            if (resultsPlaceholder) resultsPlaceholder.style.display = 'none';
            if (resultsList) resultsList.style.display = 'none';
            if (recentSection) recentSection.style.display = 'block';
            loadRecentResults();
            return;
        }

        // ✅ FORCE SHOW RESEARCH CARD IMMEDIATELY
        if (researchCard) researchCard.style.display = 'flex';
        if (resultsPlaceholder) resultsPlaceholder.style.display = 'flex';
        if (resultsList) resultsList.style.display = 'none';
        if (recentSection) recentSection.style.display = 'none';
        
        resetTimeline();
        loadRecentResults();
        startResearchStream();
    }

    function updateHeader() {
        let descText = query;
        if (locations.length) descText += ` in ${locations.map(l => l.name).join(', ')}`;
        if (industries.length) descText += ` for ${industries.map(i => i.name).join(', ')}`;
        
        // Update both header descriptions
        if (searchDescription) searchDescription.textContent = descText || "All companies";
        if (searchQueryDesc) searchQueryDesc.textContent = descText || "All companies";
    }

    function resetTimeline() {
        const stages = ['s1', 's2', 's3', 's4', 's5'];
        stages.forEach(s => {
            const row = document.getElementById(`stage-${s}`);
            if (!row) return;

            // Reset classes
            row.classList.remove('completed', 'active-highlight');
            
            // Reset Indicator
            const circle = row.querySelector('.stage-circle');
            if (circle) {
                circle.className = 'stage-circle upcoming';
                circle.innerHTML = '';
            }

            // Reset Status Pill
            const pill = row.querySelector('.status-pill');
            if (pill) {
                pill.className = 'status-pill next';
                pill.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> Next';
            }
        });

        if (progressFill) progressFill.style.width = '0%';
        if (statusBadge) {
            statusBadge.innerHTML = '<span class="badge-dot"></span> IN PROGRESS';
            statusBadge.style.borderColor = '#00DFFF';
            statusBadge.style.color = '#00DFFF';
        }
    }

    function startResearchStream() {
        fetch(`${BACKEND_URL}/api/search/stream`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ q: query, locations, industries, sizes })
        })
        .then(response => {
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            function read() {
                return reader.read().then(({ done, value }) => {
                    if (done) return;
                    
                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split('\n\n');
                    buffer = lines.pop();

                    lines.forEach(line => {
                        if (line.startsWith('data: ')) {
                            try {
                                handleStageUpdate(JSON.parse(line.slice(6)));
                            } catch (e) { console.error("Parse error", e); }
                        }
                    });
                    
                    return read();
                });
            }
            
            return read();
        })
        .catch(err => {
            console.error("Stream failed", err);
            if (statusBadge) {
                statusBadge.innerHTML = '<span class="badge-dot" style="background:#FF5555;"></span> FAILED';
                statusBadge.style.borderColor = '#FF5555';
                statusBadge.style.color = '#FF5555';
            }
        });
    }

    function handleStageUpdate(event) {
        const { stage, data } = event;
        
        const stages = ['s1', 's2', 's3', 's4', 's5'];
        const currentIndex = stages.indexOf(stage);
        
        // Update Progress Bar
        if (currentIndex !== -1) {
            const percent = ((currentIndex + 1) / 5) * 100;
            if (progressFill) progressFill.style.width = `${percent}%`;
        }

        // Update Timeline UI
        stages.forEach((s, index) => {
            const row = document.getElementById(`stage-${s}`);
            if (!row) return;

            // Reset classes
            row.classList.remove('completed', 'active-highlight');
            
            // Update Indicator Circle
            const circle = row.querySelector('.stage-circle');
            const statusPill = row.querySelector('.status-pill');

            if (index < currentIndex) {
                // Completed State
                row.classList.add('completed');
                if (circle) {
                    circle.className = 'stage-circle completed';
                    circle.innerHTML = '<svg class="check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>';
                }
                if (statusPill) {
                    statusPill.className = 'status-pill completed';
                    statusPill.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg> Complete';
                }
            } else if (index === currentIndex) {
                // Active State
                row.classList.add('active-highlight');
                if (circle) {
                    circle.className = 'stage-circle active';
                    circle.innerHTML = '<div class="active-center"></div>';
                }
                if (statusPill) {
                    statusPill.className = 'status-pill in-progress';
                    statusPill.innerHTML = '<span class="pulse-dot"></span> In progress';
                }
            } else {
                // Upcoming State
                if (circle) {
                    circle.className = 'stage-circle upcoming';
                    circle.innerHTML = '';
                }
                if (statusPill) {
                    statusPill.className = 'status-pill next';
                    statusPill.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> Next';
                }
            }
        });

        // Handle Completion
        if (stage === 'done') {
            if (statusBadge) {
                statusBadge.innerHTML = '<span class="badge-dot" style="background:#00EAC0; box-shadow:0 0 8px #00EAC0;"></span> COMPLETED';
                statusBadge.style.borderColor = '#00EAC0';
                statusBadge.style.color = '#00EAC0';
            }
            
            // Hide placeholder and show results
            if (resultsPlaceholder) resultsPlaceholder.style.display = 'none';
            if (resultsList) resultsList.style.display = 'flex';
            if (recentSection) recentSection.style.display = 'block';

            // Extract companies from the data object
            const companies = data?.companies || data?.meta?.companies || [];
            
            console.log("🏢 Final Companies Data:", companies);

            if (companies.length > 0) {
                renderCompanies(companies);
            } else {
                if (resultsList) resultsList.innerHTML = '<p style="text-align:center; color:#A9B9F5; padding:20px;">No companies found matching your criteria.</p>';
            }
        }
    }

    function renderCompanies(companies) {
        if (!resultsList) return;
        resultsList.innerHTML = '';
        
        // ✅ SAVE TO LOCAL STORAGE (For Leads Page)
        let existingLeads = []; 
        try { 
            const stored = localStorage.getItem('skyline_leads_data'); 
            if (stored) existingLeads = JSON.parse(stored); 
        } catch (e) {}
        
        const existingEmails = new Set(existingLeads.map(l => l.email?.toLowerCase()));
        const newUniqueLeads = companies.filter(c => !existingEmails.has(c.email?.toLowerCase()));
        
        if (newUniqueLeads.length > 0) {
            localStorage.setItem('skyline_leads_data', JSON.stringify([...newUniqueLeads, ...existingLeads]));
        }

        // Render UI
        companies.forEach(company => {
            const card = document.createElement('div');
            card.className = 'company-card';
            
            // ✅ USE EXACT FIELD NAMES FROM YOUR LOGS
            const name = company.companyName || "Unknown Company";
            const info = company.companyInformation || "No information available.";
            const email = company.email || "No email found";
            const domain = company.domain || "";
            
            const logoHtml = company.logo 
                ? `<img src="${company.logo}" alt="${name} logo" style="width:100%; height:100%; object-fit:cover; border-radius:8px;">` 
                : `<div style="font-size:24px; font-weight:700; color:#078BDF;">${name.substring(0,2).toUpperCase()}</div>`;

            card.innerHTML = `
                <div class="company-logo" style="width:60px; height:60px; border-radius:8px; background:rgba(7,139,223,0.1); display:flex; align-items:center; justify-content:center; overflow:hidden; flex-shrink:0;">
                    ${logoHtml}
                </div>
                <div class="company-info" style="flex:1; display:flex; flex-direction:column; gap:4px;">
                    <h3 style="font-size:18px; font-weight:700; color:white; margin:0;">${name}</h3>
                    <div style="display:flex; gap:12px; font-size:13px; color:#A9B9F5; margin-bottom:4px;">
                        <span>${company.industry || 'Unknown Industry'}</span>
                        <span>•</span>
                        <span>${company.location || 'Unknown Location'}</span>
                    </div>
                    <p style="font-size:14px; color:#A9B9F5; margin:0; line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">
                        ${info}
                    </p>
                    <div style="margin-top:8px; display:flex; gap:8px;">
                        <a href="${domain ? 'https://' + domain : '#'}" target="_blank" style="font-size:12px; color:#08C8F5; text-decoration:none; border:1px solid #08C8F5; padding:4px 8px; border-radius:4px;">View Website</a>
                    </div>
                </div>
            `;
            resultsList.appendChild(card);
        });

        // ✅ ADD "VIEW LEADS" BUTTON
        if (newUniqueLeads.length > 0) {
            const viewLeadsBtn = document.createElement('button');
            viewLeadsBtn.className = 'load-more-btn';
            viewLeadsBtn.innerHTML = `
                View ${newUniqueLeads.length} new leads in Leads Page
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
            `;
            viewLeadsBtn.style.marginTop = '20px';
            viewLeadsBtn.style.cursor = 'pointer';
            viewLeadsBtn.addEventListener('click', () => {
                window.location.href = 'leads.html';
            });
            resultsList.appendChild(viewLeadsBtn);
        }
    }

    async function loadRecentResults() {
        try {
            const res = await fetch(`${BACKEND_URL}/api/history/recent`, {
                credentials: 'include'
            });
            const data = await res.json();
            
            const recentList = document.getElementById('recentList');
            if (!recentList) return;

            recentList.innerHTML = '';
            (data.searches || []).slice(0, 2).forEach(search => {
                const item = document.createElement('div');
                item.className = 'recent-item';
                item.innerHTML = `
                    <div class="recent-icon-box">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#A9B9F5" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    </div>
                    <div class="recent-info">
                        <div class="recent-title">${search.query}</div>
                        <div class="recent-meta">
                            <div class="meta-item">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                                ${search.count || 0} companies
                            </div>
                            <div class="meta-item">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                                ${new Date(search.date).toLocaleDateString()}
                            </div>
                        </div>
                    </div>
                    <button class="open-btn" onclick="window.location.href='/results?q=${encodeURIComponent(search.query)}'">
                        Open results
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
                    </button>
                `;
                recentList.appendChild(item);
            });
        } catch (err) {
            console.error("Failed to load history", err);
        }
    }
});
