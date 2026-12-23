# Physics model

Source of truth for all numbers. SI internally: 1 mph = 0.44704 m/s, 1 in = 0.0254 m, 1 ft = 0.3048 m.

## 1. Geometry
Identical balconies, stacked flush, 12 ft apart, with 3 ft rails 2 in thick. Slab thickness is ignored.

The log is released level with the **top of the dropper's own rail**. For a target `n` floors down, measured in feet below release:
- Own balcony floor: 3
- Target rail top: `12n`
- Target floor: `12n + 3`
- Ground, building with `N` floors: `12N - 6`

`G` is the gap in inches from the balcony's outer edge to the near side of the log at release. Drift `x` is horizontal travel toward the building.

## 2. The log
| Property | Value | Basis |
|---|---|---|
| Length L | 6 in (0.1524 m) | Assumption |
| Diameter D | 1.25 in (0.03175 m) | Assumption |
| Density | 1050 kg/m3 | Assumption, no published source found |
| Mass | 0.1267 kg | pi/4 x D^2 x L x density |

Sanity check: a literature review reports medians of 128 g/day and 1.10 defecations/day, about 116 g each (Rose et al. 2015, PMC4500995).

Areas: side `As = L*D`; end `Ae = pi/4*D^2`; tumbling mean `At = (pi*D*L + 2*Ae)/4`.

## 3. Air density
```
p   = 101325 * (1 - 2.25577e-5 * elevation_m)^5.25588
e   = RH/100 * 2339                      (saturation pressure at 20 C)
rho = ((p - e)/287.05 + e/461.5) / 293.15
```
Temperature is fixed at 68 F (20 C). Normalize so the default (sea level, 50% RH) is exactly 1.2 kg/m3: `rhoUsed = rho * 1.2 / rho(0, 50)`.

## 4. Drag by orientation
`u = V - vx` (wind relative to log), `w` = fall speed (down positive), `q = sqrt(u^2 + w^2)`, `g = 9.81`.

```
kSide = 0.5*rho*0.75*As/m    kEnd = 0.5*rho*0.81*Ae/m    kTum = 0.5*rho*0.77*At/m
```

| Orientation | Horizontal accel | Vertical drag accel |
|---|---|---|
| sideways (parallel to wall) | kSide*q*u | kSide*q*w |
| vertical | kSide*abs(u)*u | kEnd*q*w |
| tumbling | kTum*q*u | kTum*q*w |
| pointing (at the building) | kEnd*q*u | kSide*w*w |

At rho = 1.2: kSide = 0.01719, kEnd = 0.00304, kTum = 0.01530 (1/m).

The 0.75 and 0.77 coefficients are estimates. 0.81 is Hoerner's value for a blunt cylinder in axial flow. Lift on a tilted log is ignored.

Integrate with semi-implicit Euler (velocity, then position) from rest. Use dt = 0.0005 s for windows and 0.002 s for gusty falls, and interpolate linearly at height crossings.

## 5. Outcome rules
| Orientation | need (in) | lim (in) | extra (ft) |
|---|---|---|---|
| sideways | 3.25 | 0 | 0 |
| vertical | 3.25 | 0 | 0.5 |
| tumbling | 5.625 | -2.375 | 0 |
| pointing | 8 | 0 | 0 |

`need` = log width toward the wall + 2 in rail. `extra` lets the trailing top end of a vertical log pass. Tumbling is conservative: the log must clear in every rotation.

Going down the building, for each balcony still outside of:
1. **At the rail top** (lower balconies only): `x >= G + need` means it is inside, and it lands on that floor. `G + lim < x < G + need` means it hits the rail.
2. **Between rail top and floor + extra** (own balcony included): `x > G + lim` means it hits the rail's outer face.
3. Otherwise it keeps falling. Reaching the ground means "Sidewalk."

Rule 2 matters. At a 3 in gap, winds of roughly 5 to 6.3 mph pass the 3rd floor rail top but still hit its outer face. An early version wrongly called these misses.

## 6. Steady-wind windows
Drift increases with wind, so winning winds form one interval. Find each end by bisection:
- `lo`: `x(12n) = G + need`
- `hi`: `x(H1 + extra) = G + lim`, where `H1 = 3` if n = 1, else `12(n-1) + 3`
- If `G + lim <= 0`, no wind works. If `hi < lo`, no wind works.

Never find windows by scanning. The 10-floor window at 24 in is about 0.001 mph wide.

Expected values: `docs/golden-windows.csv` (rho = 1.2). Tolerance +/-0.03 mph on both ends. For the 10-floor sideways case at 24 in, only require `lo` = 3.11 +/-0.03 and treat `hi >= lo - 0.01` as reachable.

Golden drift, sideways, rho = 1.2, inches (tolerance 0.5%):
| Wind | 3 ft | 12 ft | 15 ft | 24 ft | 36 ft |
|---|---|---|---|---|---|
| 5 mph | 0.389 | 2.143 | 2.873 | 5.405 | 9.457 |
| 10 mph | 1.334 | 6.145 | 7.976 | 14.042 | 23.299 |
| 20 mph | 5.026 | 20.739 | 26.218 | 43.360 | 67.777 |

Golden elevation check, sideways, 12 in gap, 50% RH (tolerance 0.05 mph):
| Elevation | 3rd | 2nd | 1st |
|---|---|---|---|
| 5,280 ft | 18.74 to 34.44 | 11.94 to 14.32 | 8.47 to 9.28 |
| 10,000 ft | 20.63 to 37.63 | 13.35 to 15.84 | 9.63 to 10.46 |

## 7. Gusty wind and the upwind meter
Mean wind `U`, turbulence intensity 0.15 (`sigma = 0.15*U`), meter distance `d` = 91.44 m, travel time `tau = d/U`.

Sum of cosines at log-spaced frequencies, 0.001 to 4 Hz (50 for play, 70 for odds):
```
n_k   = f_k * 68 / U                                   (Kaimal, length scale 68 m)
A_k   = sqrt(2 * sigma^2 * 4*n_k / (1 + 6*n_k)^(5/3) * dlnf)
c_k   = sqrt(exp(-a * f_k * d / U))                    (how much of the gust survives)

meter(t)    = U + sum A_k * cos(2*pi*f_k*t + p_k)
building(t) = U + sum A_k * [ c_k*cos(2*pi*f_k*(t - tau) + p_k)
                            + sqrt(1 - c_k^2)*cos(2*pi*f_k*t + q_k) ]
```
`p_k`, `q_k` are random phases from the seeded generator. Clamp building wind at 0. The displayed reading is a 1 s average: multiply each `A_k` by `sin(pi*f)/(pi*f)`.

Default `a = 0.83`, from a lidar fit at 11.3% turbulence (NREL/TORQUE 2020, nrel.gov/docs/fy20osti/77052.pdf). `a = 3` is a guess for choppier air near the ground, used as a pessimistic bound.

## 8. Odds (Monte Carlo)
Set `U` to the middle of the window. Per trial, draw new phases, then:
- **Random:** drop at a random time.
- **Live reading:** drop when the 3 s trailing average of the meter crosses the target wind.
- **Wait for the gust:** same trigger, then drop at `trigger - 1.5 s + tau + N(0, 0.3 s)`.

Golden odds, sideways, 24 in gap, 6,000 trials (tolerance 4 percentage points):
| Target | U (mph) | Random | Live | Wait, a = 0.83 | Wait, a = 3 |
|---|---|---|---|---|---|
| 3rd | 33.9 | 98% | 98% | 100% | 100% |
| 2nd | 17.1 | 58% | 52% | 81% | 69% |
| 1st | 12.0 | 42% | 38% | 62% | 49% |
| 1st from 10th | 3.11 | 1% | 1% | 1% | 1% |

Random and Live columns are for a = 0.83. With a = 3 they differ by up to about 4 points.

## 9. Known limits (show these on the math page)
1. Air slows near a wall, so balcony wind is below the open-air forecast. Not modeled; a rough estimate is that the forecast could need to be 2 to 5 times higher.
2. No sideways or downward release speed. Even 0.1 m/s sideways moves the drift about 3 in by the 3rd floor rail.
3. Slab thickness ignored. A 10 in slab would lower the maximum wind.
4. Log size, density and two drag coefficients are estimates.
5. No breakup, bending, lift or updrafts, and wind is the same at every height.
