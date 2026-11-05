document.addEventListener('DOMContentLoaded', function() {
    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';
    
    // UI Elements
    const searchDescription = document.getElementById('searchDescription');
    const progressFill = document.getElementById('progressFill');
    const researchStatus = document.getElementById('researchStatus');
    const resultsPlaceholder = document.getElementById('resultsPlaceholder');
    const resultsList = document.getElementById('resultsList');
    const recentSection = document.querySelector('.recent-section');
    const researchCard = document.querySelector('.research-card');

    // Get query params
    const urlParams = new URLSearchParams(window.location.search);
    const query = urlParams.get('q') || '';
    const locations = JSON.parse(urlParams.get('locations') || '[]');
    const industries = JSON.parse(urlParams.get('industries') || '[]');
    const sizes = JSON.parse(urlParams.get('sizes') || '[]');

    init();

    async function init() {
        updateHeader();
        if (!query && locations.length === 0 && industries.length === 0 && sizes.length === 0) {
            researchCard.style.display = 'none';
            resultsPlaceholder.style.display = 'none';
            resultsList.style.display = 'none';
            recentSection.style.display = 'block';
            loadRecentResults();
            return;
        }

        researchCard.style.display = 'flex';
        resultsPlaceholder.style.display = 'flex';
        resultsList.style.display = 'none';
        recentSection.style.display = 'none';
        
        resetTimeline();
        loadRecentResults();
        startResearchStream();
    }

    function updateHeader() {
        let descText = query;
        if (locations.length) descText += ` in ${locations.map(l => l.name).join(', ')}`;
        if (industries.length) descText += ` for ${industries.map(i => i.name).join(', ')}`;
        searchDescription.textContent = descText || "All companies";
    }

    function resetTimeline() {
        ['s1', 's2', 's3', 's4', 's5'].forEach(s => {
            const el = document.getElementById(`stage-${s}`);
            if (el) {
                el.className = 'stage-item';
                el.querySelector('.stage-label').textContent = 'Waiting';
            }
        });
        progressFill.style.width = '0%';
        researchStatus.textContent = "Research in progress";
        researchStatus.style.color = "#A9B9F5";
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
                            } catch (e) { console.error(e); }
                        }
                    });
                    return read();
                });
            }
            return read();
        })
        .catch(err => {
            console.error(err);
            researchStatus.textContent = "Research failed";
        });
    }

    function handleStageUpdate(event) {
        const { stage, data } = event;
        const stages = ['s1', 's2', 's3', 's4', 's5'];
        const currentIndex = stages.indexOf(stage);
        
        if (currentIndex !== -1) {
            progressFill.style.width = `${((currentIndex + 1) / 5) * 100}%`;
        }

        stages.forEach((s, index) => {
            const el = document.getElementById(`stage-${s}`);
            if (!el) return;
            const label = el.querySelector('.stage-label');
            if (index < currentIndex) {
                el.className = 'stage-item completed';
                label.textContent = 'Complete';
            } else if (index === currentIndex) {
                el.className = 'stage-item active';
                label.textContent = 'In progress';
            } else {
                el.className = 'stage-item';
                label.textContent = 'Waiting';
            }
        });

        if (stage === 'done') {
            researchStatus.textContent = "Research completed";
            progressFill.style.width = '100%';
            resultsPlaceholder.style.display = 'none';
            resultsList.style.display = 'flex';
            recentSection.style.display = 'block';

            // ✅ DIRECT MAPPING FROM YOUR LOGS
            // The backend sends: { companies: [ { companyName, companyInformation, ... } ] }
            const companies = data?.companies || [];
            
            if (companies.length > 0) {
                renderCompanies(companies);
            } else {
                resultsList.innerHTML = '<p style="text-align:center; color:#A9B9F5;">No companies found.</p>';
            }
        }
    }

    function renderCompanies(companies) {
        resultsList.innerHTML = '';
        
        // Save to localStorage for Leads page
        let existingLeads = [];
        try { existingLeads = JSON.parse(localStorage.getItem('skyline_leads_data') || '[]'); } catch(e){}
        const existingEmails = new Set(existingLeads.map(l => l.email?.toLowerCase()));
        const newLeads = companies.filter(c => !existingEmails.has(c.email?.toLowerCase()));
        if (newLeads.length) localStorage.setItem('skyline_leads_data', JSON.stringify([...newLeads, ...existingLeads]));

        companies.forEach(company => {
            const card = document.createElement('div');
            card.className = 'company-card';
            
            // ✅ USE EXACT FIELD NAMES FROM YOUR LOGS
            const name = company.companyName || "Unknown Company";
            const info = company.companyInformation || "No information available.";
            const email = company.email || "No email found";
            const domain = company.domain || "";
            
            const logoHtml = company.logo 
                ? `<img src="${company.logo}" style="width:100%; height:100%; object-fit:cover;">` 
                : `<div style="font-size:20px; font-weight:700; color:#078BDF;">${name.substring(0,2).toUpperCase()}</div>`;

            card.innerHTML = `
                <div class="company-logo" style="width:50px; height:50px; border-radius:8px; background:rgba(7,139,223,0.1); display:flex; align-items:center; justify-content:center; overflow:hidden; flex-shrink:0;">
                    ${logoHtml}
                </div>
                <div class="company-info" style="flex:1;">
                    <h3 style="font-size:16px; font-weight:700; color:white; margin:0 0 4px 0;">${name}</h3>
                    <p style="font-size:13px; color:#A9B9F5; margin:0; line-height:1.4;">${info}</p>
                    <div style="margin-top:8px; font-size:12px; color:#08C8F5;">${email}</div>
                </div>
            `;
            resultsList.appendChild(card);
        });

        if (newLeads.length) {
            const btn = document.createElement('button');
            btn.className = 'load-more-btn';
            btn.innerHTML = `View ${newLeads.length} new leads`;
            btn.style.marginTop = '20px';
            btn.onclick = () => window.location.href = 'leads.html';
            resultsList.appendChild(btn);
        }
    }

    async function loadRecentResults() {
        // ... (Existing recent results logic) ...
    }
});
