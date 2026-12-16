# Skyline Phase 3 — Research workflow deep review

## Scope
Reviewed the research workflow pages: `Home.html`, `Location.html`, `Results.html`, `Saved.html`, and `History.html`. This refresh supersedes the earlier Phase 3 package. It does not include Phase 4 account/onboarding work.

## Verified live observations
- With JavaScript enabled and no authenticated session, Home, Results, and Saved resolve to Login; protected company data and successful research/save/report flows could not be inspected live.
- With JavaScript disabled, public/fallback content is visible on Home, Results, and Saved. The static copy and links checked matched the local baseline.
- Location is directly reachable, but its `/api/auth/me` request returns 401 without a session. Its authenticated save behavior cannot be validated against live data.
- History is directly reachable, but its `/api/history` request returns 401 and the page presents a load error. Live history records are inaccessible.
- The inspected product UI presents public-source/contact evidence and an “Outreach angle” with a Copy action. No outreach-sending control or sending API path was found in the reviewed Results/Saved interfaces.

## Changes made
- Refreshed Location’s layout, palette, company-intelligence brand wording, “State / region” label, and helper copy to match the current public page and Phase 1 visual conventions.
- Added a programmatic association and live announcement for Location’s required-City validation; invalid state is set and cleared on the field. Added an accessible status announcement for save feedback.
- Refreshed History’s current public layout, workspace navigation, product wording, and retry behavior.
- Fixed History’s initial-error pagination display: `.pagination-footer` uses a flex display rule, which overrides the browser’s default `[hidden]` behavior. Added an explicit hidden-state rule so Load more does not appear when initial history loading fails. Retry remains available.

## Local QA performed
All API responses below were controlled Playwright mocks; no user data or real backend mutations were used.
- Home: blank-brief validation/focus, character count, Ctrl+Enter handoff and query preservation; the one-time `new=1` flag is consumed by Results as designed.
- Results: mock company rendering, source/contact details, details dialog, copy-only outreach angle, and save toggle.
- Saved: mock list, search/clear, filter dialog/apply, selection, and report quote UI. No PDF-generation request was sent.
- Location: mock `/me` data, city validation/focus/ARIA, dirty-state button behavior, save failure preservation, and successful-save state.
- History: initial error/retry, pagination failure/retry, final-page state, alert semantics, and safe rendering of HTML-like company-query text.
- Responsive overflow checked at 320, 360, 390, 768, 1024, 1440, and 1920 CSS pixels on each of the five pages; no horizontal overflow found.
- Static HTML checks found no duplicate IDs and no unlabeled static form controls. `git diff --check` passed.

## Boundaries
- Local behavior checks are mocked, not authenticated live end-to-end tests.
- Live account data, Location save, research streaming, saved-company mutations, and PDF delivery were not verified.
- Changes are local workspace files only. No deployment, payment-provider approval, or backend change is claimed.
- No Axe/WCAG automated audit was run for this restarted Phase 3 pass.
