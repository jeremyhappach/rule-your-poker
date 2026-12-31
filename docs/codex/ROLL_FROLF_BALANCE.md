# P-Town Roll and Frolf · December 31, 2026

These are reproducible simulations using the same scorers as the game. They
measure the specified inputs, not a population of players. The server draws
conditions privately for each delivery or stroke. Tests supply a fixed random
stream to make regressions reproducible.

## P-Town Roll

Each row covers 441 combinations. Both taps vary independently from −20 to
+20 ms in 2 ms increments around the named release. The strike mark comes
from all ten pins falling on a fresh rack. Frame and bonus scoring is unchanged.

| Start → aim | Power | Hook | bowling/2 | bowling/3 |
|---|---:|---:|---:|---:|
| R6 → R14 | 100% | 55% left | 94.3% | 56.7% |
| R6 → R15 | 100% | 60% left | 94.6% | 58.0% |
| R6 → R16 | 100% | 65% left | 97.7% | 53.7% |
| R6 → R15 | 95% | 60% left | 84.4% | 57.6% |
| R6 → R15 | 90% | 60% left | 79.4% | 52.4% |
| R5 → R15 | 100% | 60% left | 94.3% | 54.4% |
| R7 → R15 | 100% | 60% left | 95.9% | 58.7% |
| L6 → L15 | 100% | 60% right | 94.6% | 56.7% |
| R6 → R2 | 93% | Straight | 54.4% | 30.6% |
| R6 → R15 | 100% | 50% left | 0% | 0.7% |
| Center → center | 100% | Straight | 0% | 0% |

The extended sweep holds both taps exact. It covers R4 through R8, aims R13
through R17, three powers and five hooks around the pocket, 64 deliveries per
setup. The top ten of 375 setups each received 512 fresh trials. The highest
retest was 72.3%. This is an observed result, not a strike limit.

## Frolf

The X-Clone was thrown at full power with a centered release, neutral angles
and no wind. Distances in feet measure straight-line displacement to rest.
Each row uses 500 new roller shots. The percentiles describe simulated outcomes
for review. The game displays just Optimal, the clean trajectory in those
conditions. A kick can send the disc past that distance or leave it short.

| Ground | Backhand | Forehand | Prior roller | Optimal | 10th | Median | 90th |
|---|---:|---:|---:|---:|---:|---:|---:|
| Level grass | 351 | 337 | 483 | 371 | 319 | 360 | 414 |
| 7% uphill | 292 | 282 | 406 | 315 | 270 | 310 | 350 |
| 7% downhill | 368 | 353 | 574 | 422 | 364 | 409 | 468 |
| 8% side slope | 357 | 331 | 401 | 324 | 283 | 319 | 356 |
| Rough | 343 | 329 | 308 | 222 | 195 | 214 | 236 |
| Patchy grass | 351 | 337 | 408 | 286 | 247 | 274 | 306 |
| Roots | 346 | 331 | 241 | 184 | 160 | 174 | 190 |
| Mulch | 351 | 337 | 283 | 214 | 191 | 207 | 228 |
| Rock in line | 351 | 337 | 144 | 121 | 115 | 121 | 134 |
| Trunk in line | 351 | 337 | 144 | 134 | 123 | 134 | 390 |

The side slope rises to the right. The median roller finished 45 ft left of
the aiming line, compared with 4 ft left on level grass. The trunk can stop a
roller early or a kick can carry it clear.

## Reproduction and smoke

Run `node --test dev/throw-tuning/balance.test.mjs` with `ROLL_SWEEP=1` to
include the extended sweep. Use `node dev/arcade-throws/browser.mjs --balance`
and `node dev/frolf/recovery-browser.mjs --balance` for local touch checks.
`node dev/throw-tuning/balance-proof.mjs` emits the installed rollback proof.
Before and after installation it passed historical admission, all admin
levels, player override protection, retry and late replay, isolation, terminal
scores, winner and tie settlement, recovery and continuation checks. The
existing Frolf money restrictions and nonfinancial Arcade rules remain in place.

The production build passed TypeScript, 5,362 app tests, 241 harness tests
and 47 release checks. Local touch checks covered the course picker, saved
rounds, all three Frolf modes, a complete bowling game, resume and results.

On a phone, start fresh games. Repeat R6 → R15 and try both adjacent lines.
Check the remaining pins against the scorecard. In Frolf check the course
picker, clean flyover, one Optimal distance and no landing text after power
lock. Check a replay against the original finish. A changed admin difficulty
should affect only new rounds, including rematches.
