# Charlie’s Challenge chase clarity — December 2, 2026

Jeremy approved distinct attack/dodge audio, readable obstacle crossings, an
early pizza approach and doubled travel through publication. Work is scoped to
Charlie on `codex/charlie-chase-clarity-v3`, based on main `618635f8c`.

## Correction

Attack previously reused the dodge swish with a low thump. It now uses a dry
55 ms crack and two short midrange resonances; dodge remains a swept airy swish.
Existing event receipts, global preference, recovery silence and audio ownership
remain unchanged. Native Web Audio renders are non-silent and unclipped.

Obstacles previously disappeared at their authoritative collision check. Low
barriers and taller overhead beams now approach, visibly cross the hero and exit
for 750 ms. Ground shadows and depth ordering show the barrier beneath a jump and
the beam above a crouch. The accepted posture remains visible through clearance;
confirmed clear/hit receipts drive explicit feedback. Animation never awards a
clear, changes damage or advances gameplay. The readable route cue identifies
the required action even while the distant object is small.

Pizza previously appeared only 700 ms before collection, immediately after the
last obstacle. It now approaches for 2400 ms, collects 2700 ms after the final
crossing, and animates toward the energy HUD only after the server pickup receipt.
Its route cue is separate from ducking. Recovery remains capped at 100 energy.

Rules /3 freezes routes at 16000/16000/18000 ms for Simple/Standard/Challenge,
with the same obstacle counts, damage, scores, math, life system and combat
timings. The shared world projection maintains travel speed. /1 and /2 remain
frozen in the same reducer/service/worker and have separate record selectors.
Existing runs, receipts and results are not rewritten. Kids guards are retained.

## Authority and validation

Migration `20261203020333_charlies_challenge_chase_v3` adds disabled /3 admission,
extends the existing start version allowlist and adds a service-only /3 board.
Both hosted candidate and installed rollback proofs pass winners/ties, duplicate
and late replay, authorization, atomic failure, immutable results, continuation,
all three rules versions and zero writes outside Arcade. The existing indexes
and deployed definitions were inspected first; no Charlie security-advisor
findings were reported.

Recovery worker v26 preserves installed v25 non-Charlie source and bundles the
shared service/rules. Its actual bundled handler passed authorization, zero-client
recovery of all three versions, one result each and repeat dispatch no-op.
The service proof passed independent-connection races, one receipt and preserved
direction/cycle fingerprints. Production /3 admission was held disabled until
the matching client was Ready.

45 Charlie tests pass, including the original nine /1 tests and 14 frozen /2
tests. The new tests cover doubled durations without combat changes, visible
crossing retention, wrong-posture damage, pizza lead time and one capped recovery.
TypeScript passes. The complete release build passes 4692 app tests, 241 harness
tests, 46 release-tooling checks and the 95 MB gate at 93,688,634 bytes.

The first native Edge phone smoke at 390x844 passed the math gate, both obstacle
crossings and first boss with 100 energy/three lives. Captures visibly show the
jump above the barrier and crouch under the beam. The initial fixture assertion
incorrectly required the pickup visual after its 700 ms exit had finished; the
fixture was corrected to inspect the visible collection interval.

Full-game phone smoke also passed Bazooka, all three routes and bosses, six
visible obstacle crossings, three pizza approaches with over two seconds of
lead time, 15 safe dodge returns and native distinct attack/dodge sources. The
run finished with 100 energy, three lives and 3900 points. No page/API errors or
page scrolling occurred. Evidence summary:
`evidence/charlies-chase-clarity-20261202.json`.

Production verification passed after the main push. Scripts:
`chase-proof.mjs`, `chase-service-proof.mjs`, `chase-worker.mjs`,
`chase-worker-proof.mjs` and `chase-smoke.mjs` under `dev/charlies-challenge`.
The baseline, generated rollback SQL, captures, audio samples and raw receipts
are in that folder’s ignored evidence directory. Physical phone/PWA feel and
speaker acceptance remain with Jeremy.

## Publication checkpoint

Main `00069e42b18ca16243a06b7102028e96bb11d4c1` is pushed and tagged
`charlies-chase-clarity-20261202`. Production deployment
`dpl_8BTjQBEaeXpExW3i85NknaeANMBV` is Ready, and both production aliases serve
that commit. /3 is enabled for new adventures; /1 and /2 remain available for
existing runs and record viewing. The final fresh-server phone
smoke also passed and confirmed the readable PIZZA AHEAD cue while the slice was
still distant. Authenticated production phone entry, six current difficulty/date
boards, all three version admission states, static gameplay assets, rules help
and unauthenticated denial pass without synthetic gameplay writes. The runtime
error/fatal scan is empty and recovery is healthy. The original five run/result
hashes match the pre-change baseline exactly. Three additional completed /2 runs
created during the work explain the increase to eight records and remain intact.
