document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const charCounter = document.getElementById('charCounter');
    const chips = document.querySelectorAll('.chip');
    const findBtn = document.getElementById('findBtn');

    // ── CHARACTER COUNTER ──
    if (searchInput && charCounter) {
        searchInput.addEventListener('input', function() {
            const len = this.value.length;
            charCounter.textContent = `${len}/500`;
            charCounter.style.color = len >= 450 ? '#FF5555' : '#777C8B';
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
            // Redirect to existing results page with query param
            window.location.href = `results.html?q=${encodeURIComponent(query)}`;
        });
    }
});
