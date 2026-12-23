# Proof: a small gap only reaches the next balcony

Content for the math page. Keep the logic and the scope note at the end intact when restyling.

## Setup
Sideways log, steady wind V > 0. Two simplifications:
- Vertical air drag is ignored, so h = (1/2) g t^2.
- The log's sideways speed is small compared with V.

Sideways acceleration is then a(t) = K V sqrt(V^2 + g^2 t^2), with K > 0. Let x(h) be drift after falling h, G > 0 the gap, c = 3.25 in (log + rail), and n the number of floors down.

Let H2 = 12n (target rail top) and H1 = 12n - 9 (floor above it, or your own floor when n = 1), in feet. Since drift only increases, a clean landing means exactly:

**x(H1) < G and x(H2) >= G + c**

Let q = H2/H1 = 4n/(4n - 3) > 1.

## Lemma: q < x(H2)/x(H1) < q^(3/2)
Starting from rest, substituting s = tu:

x = integral from 0 to t of (t - s) a(s) ds = t^2 * integral from 0 to 1 of (1 - u) a(tu) du

- a is strictly increasing, so x/t^2 is strictly increasing.
- a(s)/s = K V sqrt(V^2/s^2 + g^2) is strictly decreasing, and x/t^3 = integral from 0 to 1 of (1 - u) u [a(tu)/(tu)] du, so x/t^3 is strictly decreasing.

Since t^2 is proportional to h, x/h increases and x/h^(3/2) decreases. Compare H1 with H2. QED

## Theorem
**(a) If G <= c/(q^(3/2) - 1), no steady wind works.** A landing needs x(H2)/x(H1) > (G + c)/G = 1 + c/G >= q^(3/2), contradicting the lemma. QED

**(b) If G >= c/(q - 1) = c(4n - 3)/3, some wind works.** Drift rises continuously from 0 to infinity with V, so some V gives x(H2) = G + c. By the lemma, x(H1) < (G + c)/q <= G. QED

**(c) For any fixed gap, only finitely many floors are reachable.** As n grows, q tends to 1, so the bound in (a) grows without limit. QED

**(d) The winning winds form one interval, and Vmax/Vmin <= q^(3/2) * G/(G + c).** Drift strictly increases with V, which gives one interval with x(H1) = G at Vmax and x(H2) = G + c at Vmin. Since a(t)/V increases with V, scaling the wind by a factor r >= 1 scales drift by at least r. So G >= (Vmax/Vmin) x(H1 at Vmin) >= (Vmax/Vmin)(G + c)/q^(3/2). As n grows, the relative width shrinks to zero for any gap. QED

## The original case
n = 2 gives q = 8/5, so (a) rules out any gap up to 3.25/(1.6^1.5 - 1) = 3.17 in. The original gap was 3 in.

## Check against the full simulation
| Floors down | Impossible up to (a) | Simulated minimum | Guaranteed from (b) |
|---|---|---|---|
| 1 | 0.46 in | ~1 in | 1.08 in |
| 2 | 3.17 in | ~4 in | 5.42 in |
| 3 | 6.02 in | ~6.75 in | 9.75 in |
| 9 | 23.3 in | ~24 in | 35.75 in |

## Scope
This proves the simplified model only. For the full model the evidence is the simulation. Gusts, tumbling or a sideways launch break the assumptions.
