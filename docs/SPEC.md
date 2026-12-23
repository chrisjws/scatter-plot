# Product specification

## Premise
Someone on a balcony drops a log. The wind blows straight at the building. What wind lands it cleanly on a balcony below, clearing the rail?

## Goals
1. Funny within 10 seconds, on a phone, with no instructions.
2. Physics that holds up when a skeptical engineer checks it.
3. Any scenario can be shared as a link.

## Non-goals
Accounts, backend, online leaderboard, ads, analytics, 3D, native apps, real weather data.

## Decisions made by default (owner may override)
| Decision | Default |
|---|---|
| Name and repo | `balcony-drop` |
| Repo visibility | Public (required for Pages on GitHub Free) |
| License | MIT |
| Stack | Vite, TypeScript, no UI framework, SVG scene |
| Units | mph, inches, feet, with a metric toggle in Phase 5 |

## Screens
One page with hash routes, so refreshes work on GitHub Pages.

### `#/` Play (Phases 2 and 3)
Top to bottom on mobile:
1. **Target picker:** 3rd, 2nd, 1st, 10 floors
2. **Mode switch:** Steady wind / Time the gust
3. **Wind control:** a slider with landing strip (steady) or the meter chart (gust)
4. **Drop it** button, result line, score
5. **Scene:** building, plank, dropper, neighbors, log, trail
6. **Conditions** (collapsed): log orientation, gap, humidity, elevation

On screens 900 px and wider, put the scene on the left and controls on the right. The Drop button and the scene must both be visible at 390 x 844 without scrolling while a drop plays. The prototype does not manage this, so rework the layout.

### `#/odds` Odds (Phase 4)
Landing odds for the current scenario under three strategies: random drop, drop on the live reading, wait for the gust.

### `#/math` The math (Phase 4)
How the model works, log size and mass, assumptions and limits, and the proof.

### `#/paper` The paper (added after 1.0)
A mock master's thesis with real physics, figures and references. Every number is computed from the model.

### `#/about` About (added after 1.0)
The origin story, and a six-panel comic. Original characters only.

## Modes

### Steady wind
- Wind slider, 0 to 50 mph in 0.1 steps. Extend the maximum to 120 for the "pointing" orientation.
- The **landing strip** under the slider colors each wind by result: one color per floor, gray for rail or sidewalk. Label segments wide enough to hold text; do not rely on color alone.
- "Aim for me" sets a wind that works for the chosen target.

### Time the gust
- A wind meter sits 100 yards upwind and shows its live reading.
- The chart scrolls: "At the meter now" is at the right edge, "Reaching you now" is an orange marker one travel time back. A green band marks winning winds.
- The player drops when the line is inside the band at the marker.
- The gust that arrives is similar to the one measured, not identical (see PHYSICS.md section 7). That is intentional. The result line reports the average wind during the fall.
- Score is hits / tries per scenario, plus best streak, saved in `localStorage` inside try/catch.

## Results and copy
| Outcome | Result line | Neighbor or dropper says |
|---|---|---|
| Target hit | "Hit! 2nd floor." | "HEY!" |
| Other floor hit | "Wrong neighbor: 3rd floor." | "HEY!" |
| Lower rail hit | "Hit the 2nd floor rail." | "...what was that?" |
| Own rail hit | "Own goal: your own rail." | none |
| Missed everything | "Sidewalk." | none |
| 10-floor hit | "Hit! 1st floor." | "Destiny." |

- Only the affected neighbor speaks.
- 10-floor caption: "At this point it's not aim. It's destiny."
- No winning wind: "No steady wind can reach the 2nd floor with this log and gap." If a larger gap within the slider range works, offer it as a button.

## Visual design
- Hand-drawn stick figures, wobbly black lines, lots of white space. An SVG displacement filter works (see the prototype); confirm it runs smoothly on iOS Safari, and if not, bake the wobble into the paths.
- The style is a nod to nerdy web comics. All art and jokes must be original. Do not use the xkcd name, characters, logo or font in the site, metadata or repo description.
- Handwriting font for scene text only (Patrick Hand, self-hosted, include its license file). System sans for controls.
- Color carries meaning only: log brown, meter line blue, arrival marker orange, winning band green.
- Light and dark themes via `prefers-color-scheme`.
- Keep it cartoonish. The log is a plain brown shape; no graphic detail or nudity.
- State on screen that horizontal distances are stretched.

## Animation
- Falls play 2.5x slower than real time, with a "Real speed" toggle.
- The wind clock pauses during the replay so the player does not miss gusts.
- With `prefers-reduced-motion`: wind starts paused with a Start button, and a drop shows the finished trail at once.

## Shareable links
Encode the scenario in the hash query, for example `#/?t=2&mode=gust&o=vertical&g=24&h=50&e=0&w=17.1&seed=8231`.
- Clamp out-of-range values and ignore unknown keys. Never render raw URL text as HTML.
- The same seed must produce the same wind.

## Accessibility
- WCAG 2.2 AA contrast, full keyboard use, touch targets at least 44 px.
- Announce results through one `aria-live="polite"` element. Do not announce the moving meter value.
- Do not drop on Space/Enter key repeat.

## Architecture
```
src/
  physics/   constants, air, log, integrate, windows, wind, fall, odds (pure)
  scene/     SVG building, figures, trail
  ui/        controls, strip, meter chart, router
  state/     scenario type, URL encode/decode, storage
  workers/   odds.worker.ts
  main.ts
tests/       unit and property tests
e2e/         Playwright
```
- One `Scenario` object is the single source of truth. UI renders from it.
- The animation replays a precomputed path from `fall()`. It never runs separate physics.

## Budgets
- Under 150 KB gzipped total, fonts included, on the Play route
- Lighthouse mobile: 90+ performance, 95+ accessibility
- Slider input to updated strip in under 50 ms on a mid-range phone. Debounce or move to the worker if needed
- Steady 60 fps during a drop on a mid-range phone
