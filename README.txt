Skyline frontend redesign — Category 1

Included replacement pages:
- Pricing.html
- Plan.html
- signup.html
- Login.html
- Password.html
- Account.html
- design-system.css (shared system; required by all six pages)

Install: deploy/replace the six HTML files and add design-system.css in the same directory.
All current page scripts, API calls, checkout code, and form IDs were retained. This category is a visual redesign only. No payment-provider or merchant-of-record claims were changed because the provider is not yet selected.

Verification:
- All 9 repository JavaScript files pass node --check.
- All 6 pages load in Chromium without page errors.
- No horizontal overflow at 320, 390, 768, 1024, and 1440 px (30 checks).

Important before payment-provider submission: Plan.html currently loads Paddle.js / paddleCheckout.js, while Privacy.html refers to Polar.sh and Lemon Squeezy. Confirm the actual provider and align checkout, privacy, and refund disclosures before applying. This visual-only package does not resolve that mismatch.
