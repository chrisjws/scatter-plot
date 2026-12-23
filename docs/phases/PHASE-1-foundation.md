# Phase 1: Foundation and physics engine

**Outcome:** a live placeholder page on GitHub Pages and a fully tested physics library.

## Tasks
1. Scaffold Vite with strict TypeScript, Vitest, Playwright, ESLint and Prettier. Commit `package-lock.json`.
2. Set Vite `base` to `/<repo>/` for builds. Read the repo name from one config constant.
3. Add `.github/workflows/ci.yml`: lint, unit tests and build on pull requests.
4. Add `.github/workflows/deploy.yml`: on push to `main` and manual runs, test, build, and deploy `dist`. Follow the current sample at https://vite.dev/guide/static-deploy.html and use the action versions it lists. Permissions: `contents: read`, `pages: write`, `id-token: write`.
5. Build `src/physics/` for PHYSICS.md sections 1 to 6: `airDensity`, `dragConstants`, `driftAt`, `findWindow`, and `fall(scenario, windFn)` returning the path, outcome and average wind.
6. Deploy a placeholder page showing the 3rd floor window at a 3 in gap, computed live.

## Owner steps (ask, do not assume)
- Create the public repo, or approve creating it with `gh`.
- In Settings > Pages, set Source to **GitHub Actions**.

## Tests
- Every row of `docs/golden-windows.csv`, plus the drift and elevation tables
- `fall()` with constant wind agrees with `findWindow()`: just inside each end lands, just outside does not. Skip windows narrower than 0.05 mph
- 3 in gap, sideways: 3 mph hits the 2nd floor rail, 5.7 mph hits the 3rd floor rail, 12 mph lands on the 3rd, 16 mph is an own goal
- Property tests: drift strictly increases with wind and with height; drift falls as elevation rises
- Halving dt moves any golden window end by less than 0.02 mph

## Done when
- [ ] CI is green and the page is live at the Pages URL with no 404s or console errors
- [ ] All golden tests pass at the stated tolerances
- [ ] `src/physics/` has 95%+ line coverage and no DOM imports
