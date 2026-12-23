# Balcony Drop

A static, client-side web app that simulates dropping a log off a balcony in the wind and landing it on a lower one. Deadpan toilet humor, real physics. Hosted on GitHub Pages.

## Read before coding
1. `docs/SPEC.md`: product, design, architecture
2. `docs/PHYSICS.md`: the model. This is the source of truth for all numbers
3. The current phase file in `docs/phases/`
4. `docs/PROOF.md`: needed in Phase 4 only
5. `reference/prototype.html`: working single-file prototype. Use it for behavior and look, not code structure

If documents conflict: PHYSICS.md wins on physics, then SPEC.md, then the phase file, then the prototype.

## How to work
- Do one phase at a time, in order. Stop at the end of each phase, report results against its acceptance criteria, and wait for approval.
- Write physics tests before the physics code. `docs/golden-windows.csv` holds the expected values.
- If a test disagrees with a golden value, find out why. Never edit goldens or widen tolerances to get a pass without asking.
- Ask before adding a runtime dependency. The target is zero, apart from self-hosted fonts.
- Never commit secrets. This app needs none.

## Commands (create in Phase 1)
- `npm run dev`
- `npm run build` (type-checks, then builds)
- `npm test` (Vitest)
- `npm run test:e2e` (Playwright)
- `npm run lint`

## Rules
- TypeScript strict mode. No `any`.
- `src/physics/` is pure: no DOM, no `Date`, no `Math.random`. Pass in time and a seeded random generator.
- SI units inside `src/physics/`. Convert to mph, inches and feet only at the UI boundary. Put units in names: `speedMps`, `gapIn`.
- No backend, analytics, cookies or third-party requests at runtime.
- Every asset URL must work under the `/<repo>/` base path.
- UI copy: short, plain, no em dashes. Round displayed numbers; never imply more precision than the model has.
