# Phase 3: Time the gust

**Outcome:** the wind meter game.

## Tasks
1. `src/physics/wind.ts`: seeded generator and the `meter(t)` and `building(t)` signals from PHYSICS.md section 7.
2. Scrolling meter chart: line, winning band, arrival marker, travel time label, live reading.
3. Connect Drop to `fall()` using `building(t)` from the moment of the drop. Pause the wind clock during the replay.
4. Pause/Start wind control, score, best streak, and "New wind" (new seed).
5. Set mean wind to the middle of the current window. If there is no window, disable Drop and show the message from SPEC.md.
6. First-visit hint: "Drop when the blue line is in the green band at the orange marker."

## Notes
- Throttle chart drawing to about 20 fps. Precompute per-frequency constants when the scenario changes.
- Pause the clock when the tab is hidden, and cap the time step after returning.
- The 10-floor gust takes about 66 seconds to arrive. Keep it. Suggested label: "Gusts take 66 s to get here. Get comfortable."

## Tests
- Same seed gives identical signals; different seeds differ
- Over many seeds, `meter` has mean U within 2% and standard deviation within 10% of the discrete sum `sqrt(sum(A_k^2)/2)`
- With `a = 0`, `building(t)` equals `meter(t - tau)`
- Correlation between `meter(t - tau)` and `building(t)` is lower at a = 3 than at a = 0.83
- E2E with a fixed seed and controlled clock: a known drop time gives a known result

## Done when
- [ ] Playable with one thumb on a phone
- [ ] No frame drops from the chart on a mid-range phone
- [ ] Reduced-motion users can start, pause and play
- [ ] Deployed and approved by the owner
