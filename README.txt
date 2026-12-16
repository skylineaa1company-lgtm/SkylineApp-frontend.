Skyline public pages — Phase 1, Category 1

Complete replacement HTML:
- index.html (existing landing page retained; About link added to its main nav)
- About.html (redesigned to use the same dark navy / blue / mint visual system and product language)
- Features.html (redesigned with consistent feature descriptions, workflow, evidence context, and no-outreach disclosure)

The associated local assets are included at the same root level because the pages use root-relative paths. To apply, overlay these files at the root of the existing Skyline frontend site; do not replace the rest of the site with this category-only bundle. The other linked routes (signup, login, legal, contact, Help) are expected to remain in the existing site.

Scope: frontend only. No backend or payment integration changes. No PayPro approval or provider-specific status is claimed.

Verification performed locally:
- All three pages returned HTTP 200 in the browser preview.
- No horizontal overflow at 320, 390, 768, 1024, or 1440 px.
- Axe WCAG 2.1 A/AA check: 0 violations at 320 px.
- Mobile nav opens and Escape closes it on About and Features.
- One H1 per page, all images loaded with alt attributes, no browser JavaScript errors.
- All local href/src references for these pages resolve in the full repo.
