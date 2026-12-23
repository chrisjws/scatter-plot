# Phase 5: Polish and release

**Outcome:** ready to share publicly.

## Tasks
1. Share button: Web Share API, falling back to copy link.
2. Page title, description, favicon and a 1200 x 630 social preview image, all original art. Use absolute URLs for the preview image.
3. Metric toggle (km/h, cm, m), saved locally.
4. Performance pass against the budgets in SPEC.md.
5. Accessibility pass: keyboard only, VoiceOver on iOS, 200% zoom, reduced motion, dark mode.
6. README: what it is, live link, screenshot, how to run it, model summary, known limits, license.
7. Footer: link to the repo, the math page, and "For amusement and arithmetic. Please use a bathroom."
8. Add `404.html` that sends visitors to the app.
9. Tag `v1.0.0`.

## Optional, ask first
- Custom domain (Vite `base` changes to `/`)
- Offline support
- Model upgrades: near-wall slowdown slider, release speed, slab thickness. Each changes the golden values, so generate and review new ones first

## Done when
- [ ] Lighthouse mobile: 90+ performance, 95+ accessibility
- [ ] The Network tab shows zero third-party requests
- [ ] The link preview looks right in iMessage and Slack
- [ ] Owner has played it on a phone and signed off
