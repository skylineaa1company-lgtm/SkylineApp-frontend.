<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <title>Skyline AI · Home</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
    <link rel="stylesheet" href="Home.css" />
</head>
<body>
    <!-- Background Effects -->
    <div class="bg-sphere-top-right"></div>
    <div class="bg-sphere-bottom-left"></div>
    <div class="bg-grid"></div>

    <main class="home-container">
        <!-- Top Branding -->
        <header class="brand-header">
            <canvas id="skylineLogo" class="skyline-s-logo"></canvas>
            <div class="brand-text">
                <h1 class="brand-name">Skyline AI</h1>
                <span class="brand-subtitle">COMPANY RESEARCH</span>
            </div>
        </header>

        <!-- Main Heading -->
        <div class="hero-section">
            <h2 class="main-heading">Find the right companies</h2>
            <p class="supporting-desc">Describe the type of company you want to research.</p>
        </div>

        <!-- Company Search Card -->
        <div class="search-card">
            <h3 class="card-heading">What kind of companies are you looking for?</h3>

            <div class="textarea-wrapper">
                <textarea id="searchInput" placeholder="Example: marketing agencies in Lagos serving small businesses" maxlength="500"></textarea>
                <span class="char-counter" id="charCounter">0 / 500</span>
            </div>

            <button class="find-btn" id="findBtn">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#050A08" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                Find companies
            </button>
        </div>

        <!-- Recent Searches Section -->
        <div class="info-card">
            <div class="card-header-row">
                <h3 class="section-title">Recent searches</h3>
                <a href="History.html" class="view-all-link">View all <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6CA6FF" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></a>
            </div>
            <div class="recent-list" id="recentList">
                <div class="skeleton-item">
                    <div class="skeleton-icon"></div>
                    <div class="skeleton-text"></div>
                </div>
                <div class="skeleton-item">
                    <div class="skeleton-icon"></div>
                    <div class="skeleton-text"></div>
                </div>
            </div>
        </div>

        <!-- Saved Companies Section -->
        <div class="info-card">
            <div class="saved-content">
                <div class="saved-icon-box">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#6CA6FF" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
                </div>
                <div class="saved-text">
                    <h3 class="section-title">Saved companies</h3>
                    <p class="saved-desc">Review the companies you saved</p>
                </div>
                <a href="Saved.html" class="view-saved-btn">View saved <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6CA6FF" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></a>
            </div>
        </div>

        <!-- Footer -->
        <footer class="page-footer">
            <a href="/privacy">Privacy</a>
            <span class="footer-sep">•</span>
            <a href="/terms">Terms</a>
            <span class="footer-sep">•</span>
            <a href="/contact">Contact support</a>
        </footer>
    </main>

    <!-- Bottom Navigation -->
    <nav class="bottom-nav">
        <a href="Home.html" class="nav-item active">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z"/></svg>
            <span>Home</span>
            <div class="active-indicator"></div>
        </a>
        <a href="Results.html" class="nav-item">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <span>Results</span>
        </a>
        <a href="Saved.html" class="nav-item">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
            <span>Saved</span>
        </a>
        <a href="Settings.html" class="nav-item">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            <span>Settings</span>
        </a>
    </nav>

    <script src="Home.js"></script>

    <!-- Skyline S Logo Renderer (identical to Login.html / Results.html) -->
    <script>
    document.addEventListener('DOMContentLoaded', function() {
        const canvas = document.getElementById('skylineLogo');
        if (!canvas) return;

        const DATA = {
            w: 1620, h: 1080,
            navy: "#00235C", blue: "#006EFE",
            navyPaths: [
                [[1297,849],[1297,990],[1431,990],[1431,961],[1332,960],[1333,935],[1419,934],[1419,906],[1333,905],[1332,879],[1430,878],[1430,849]],
                [[1092,849],[1092,990],[1127,990],[1128,988],[1128,900],[1209,989],[1249,990],[1249,849],[1213,849],[1212,941],[1129,850]],
                [[1007,849],[1007,883],[1006,884],[1006,887],[1007,888],[1007,990],[1043,990],[1043,849]],
                [[814,849],[814,990],[961,990],[962,989],[962,959],[852,959],[851,958],[851,849]],
                [[593,849],[667,930],[667,990],[705,990],[705,929],[778,849],[733,849],[686,901],[681,897],[639,849]],
                [[396,849],[396,990],[432,990],[433,928],[509,990],[561,990],[478,922],[565,849],[514,849],[434,914],[432,913],[432,849]],
                [[201,863],[192,878],[190,896],[196,916],[206,927],[218,933],[229,935],[300,935],[307,942],[307,951],[298,959],[189,959],[189,990],[307,990],[323,986],[336,977],[346,959],[347,939],[342,925],[332,914],[313,906],[240,906],[231,900],[229,890],[238,881],[338,881],[338,849],[228,849],[209,856]],
                [[523,338],[522,388],[535,439],[559,478],[592,508],[628,528],[682,547],[896,602],[915,615],[917,625],[898,641],[661,641],[624,647],[566,677],[479,769],[1002,769],[1040,762],[1086,743],[1110,726],[1139,691],[1151,654],[1148,621],[1130,591],[1096,564],[1000,525],[637,425],[561,385]],
                [[565,215],[571,230],[582,243],[633,272],[785,322],[937,362],[834,306],[822,291],[825,273],[834,265],[847,261],[987,260],[1053,243],[1094,220],[1132,185],[1153,155],[1174,101],[754,101],[716,106],[656,125],[609,151],[571,186],[565,200]]
            ],
            bluePaths: [
                [[543,226],[536,253],[537,285],[543,306],[568,346],[608,379],[657,403],[720,424],[952,484],[1055,516],[1090,531],[1124,551],[1156,583],[1149,542],[1130,504],[1093,463],[1053,435],[1010,414],[965,398],[779,348],[630,300],[570,268],[550,246]]
            ]
        };

        function renderLogo() {
            const rect = canvas.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            canvas.width = rect.width * dpr;
            canvas.height = rect.height * dpr;
            const ctx = canvas.getContext('2d');
            ctx.scale(dpr, dpr);
            ctx.clearRect(0, 0, rect.width, rect.height);
            const scale = Math.min(rect.width / DATA.w, rect.height / DATA.h);
            const offsetX = (rect.width - DATA.w * scale) / 2;
            const offsetY = (rect.height - DATA.h * scale) / 2;
            ctx.save();
            ctx.translate(offsetX, offsetY);
            ctx.scale(scale, scale);
            function buildPath(points) {
                const p = new Path2D();
                p.moveTo(points[0][0], points[0][1]);
                for (let i = 1; i < points.length; i++) p.lineTo(points[i][0], points[i][1]);
                p.closePath();
                return p;
            }
            ctx.fillStyle = DATA.navy;
            for (const pts of DATA.navyPaths) ctx.fill(buildPath(pts));
            ctx.fillStyle = DATA.blue;
            for (const pts of DATA.bluePaths) ctx.fill(buildPath(pts));
            ctx.restore();
        }

        renderLogo();
        let resizeTimeout;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(renderLogo, 50);
        });
        const observer = new ResizeObserver(() => {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(renderLogo, 50);
        });
        observer.observe(canvas);
    });
    </script>
</body>
</html>
