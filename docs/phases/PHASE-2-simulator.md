# Phase 2: Steady-wind simulator

**Outcome:** a playable, shareable simulator with adjustable steady wind.

## Tasks
1. `Scenario` type, defaults, and URL encode/decode with clamping.
2. SVG scene for 4 and 10 floors: building, plank that extends with the gap, dropper, neighbors, log drawn per orientation, trail.
3. Controls: target, wind, orientation, gap (3 to 30 in), humidity (0 to 100%), elevation (0 to 10,000 ft).
4. Landing strip under the wind slider. Build it from `findWindow()` for each floor, not by sampling.
5. Drop animation that replays the path from `fall()`, with the Real speed toggle and reduced-motion behavior.
6. Results, dialogue and the "no wind works" state from SPEC.md.
7. Mobile and desktop layouts, light and dark themes.

Defaults: 3rd floor, sideways, 24 in gap, 50% humidity, sea level, wind at the middle of the window.

## Tests
- URL round trip for random valid scenarios; malformed and hostile values clamp safely
- E2E: each target button then Drop gives a hit on that floor in steady mode at the default gap. At 24 in, the 10-floor window is about 0.001 mph wide, so "Aim for me" must pass the exact solved wind, not the rounded slider value
- E2E: 24 in gap, sideways, 40 mph lands on the 3rd; 50 mph is an own goal
- E2E at 390 x 844: Drop button and scene both visible during a drop
- Axe accessibility scan: no serious issues

## Done when
- [ ] Copying a URL to another device reproduces the scenario
- [ ] Strip and drop result always agree
- [ ] Works in current Chrome, Firefox and Safari, including iOS
- [ ] Deployed and approved by the owner
