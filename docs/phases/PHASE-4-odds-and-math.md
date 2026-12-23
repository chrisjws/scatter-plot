# Phase 4: Odds and math

**Outcome:** the pages that show the work.

## Tasks
1. **Odds worker:** Monte Carlo from PHYSICS.md section 8 in a Web Worker, seeded, 6,000 trials per strategy, with progress and cancel when the scenario changes.
2. **Odds page:** three bars (random, live reading, wait for the gust), each with its percentage. Show the a = 0.83 to a = 3 range as a span, labeled "gust holds together" to "gust breaks up."
3. **Comparison table:** winning winds by orientation and floor at the current gap, computed live.
4. **Math page**, in this order:
   - The question and a labeled diagram of the geometry
   - The log: size, volume, density, mass, and the check against published data
   - Forces and drag by orientation
   - Humidity and elevation, each with a live before/after number
   - The meter and why gusts arrive changed
   - The proof from PROOF.md, with typeset math
   - Known limits, all five from PHYSICS.md section 9
   - Sources, linked
5. Render math at build time (KaTeX to static HTML, or MathML). No runtime math library.
6. Mark every estimate as an estimate, matching PHYSICS.md.

## Tests
- Odds match the golden table within 4 percentage points at a fixed seed
- The worker cancels cleanly and never shows stale results
- Property test of the lemma using a simplified integrator (no vertical drag, acceleration K*V*sqrt(V^2 + g^2 t^2)): for n = 1 to 20 and V = 1 to 60 mph, the drift ratio stays strictly between q and q^(3/2)
- Every simulated minimum gap in PROOF.md falls between bounds (a) and (b)

## Done when
- [ ] Odds finish in under 3 seconds on a mid-range phone, with the UI still responsive. If not, reduce trials and show the margin of error
- [ ] Math is readable at 390 px without the page scrolling sideways
- [ ] Every number on the math page is computed or traceable to PHYSICS.md
- [ ] Deployed and approved by the owner
