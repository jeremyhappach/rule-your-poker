# Charlie’s Challenge vertical polish — December 2, 2026

Approved implementation, validation and publication from main, preserving Kids
Arcade restrictions, historical scores and in-progress runs. The task branch
fast-forwarded through main 2e444def9; unrelated Golf work remains untouched.

## Implementation

The supplied Hero, Enemy and Environment/Props archives replace gameplay portrait
cutouts. Four-frame walk atlases, distinct action poses, clipped SVG atlas cells,
alpha cleanup and contact shadows render against the supplied vertical scenes.
The selection portrait remains confined to selection. Original source artwork is
retained under dev/charlies-challenge/reference-art; conventional resampling/WebP
encoding produces 3.37 MB of runtime assets. No alternative image generation was
used after the earlier service rejection.

The hero advances up the route from the lower screen. Obstacles approach from
above. Chase accepts up/jump and down/duck; fights accept horizontal lane dodges
and one Attack button. Pointer capture, touch-action and phase/cycle identity
prevent page scrolling and cross-phase controls. Dodge translates into a lane;
jump, duck and attack use dedicated poses plus movement.

Rules /2 freezes Simple at 2400 ms warning, 2600 ms attack opening and 1200 ms
recovery; Standard is 2000/2200/1000 and Challenge 1600/1800/800. Dodge remains
valid throughout the warning. Jack alternates clear, left-blocked and right-blocked
cycles; both the cue and approaching crate identify the blocked side. Recovery
recenters the hero. A wrong-side dodge can be corrected before impact.

Rules /1 remain unchanged and supported by the shared reducer, API and worker.
Missing-version old-client requests retain /1 receipt fingerprints. Current and
Legacy leaderboards remain separate. No historical run, receipt or result is
rewritten. Kids navigation and server/database guards remain in force.

## Validation

- First-route native Edge touch smoke at 390x844 passed before extending the
  renderer across all stages: math, chase, first boss, visible lane displacement,
  jump/duck/attack frames, no page scroll or browser/API errors.
- Full phone smoke passed wrong-answer Bazooka, fresh question, all three chases,
  all three bosses, both blocked-side patterns and victory with 100 energy and
  three lives. Screenshots confirmed grounded sprites and no background halo.
- All four hero sprites, wrong-axis rejection, four layouts (320x568, 390x844,
  844x390, 1440x900), legacy resume, pizza/damage and life-retry presentation pass.
- 33 Charlie tests pass, including all nine original /1 tests, all three difficulty
  completions, late/corrected dodges, fair combinations and zero-client exhaustion.
- Local and hosted rollback proofs pass both versions, wins/ties, duplicate and
  late replay, authorization, atomic failure, immutable results, continuation,
  terminal recovery, history preservation and zero non-Arcade/financial writes.
- Actual service tests pass concurrent same-command and directional-dodge races,
  one receipt, direction/cycle fingerprint conflicts and immutable recovery.
- Actual bundled worker recovers /1 and /2 with no clients, one result each;
  repeated dispatch is a no-op and unauthorized dispatch is denied.
- Production build: TypeScript, 4680 app tests, 241 harness tests, 46 tooling tests,
  Vite and 95 MB gate pass; static output 93,680,634 bytes.
- React review covered effect dependencies, pointer ownership, run identity resets
  and presentation-only animation state.

## Release

Migration 20261202235410 installed /2 disabled, extended start and added a /2 board;
its installed hosted rollback proof passed. Recovery worker v25 preserves the
installed v24 non-Charlie source byte-for-byte before bundling and retains its
existing dispatcher authentication. Commit 37081960fe494e500d806839d7409f0e4bc573c0 fast-forwarded into main and
published through the approved push helper. Checkpoint:
charlies-vertical-polish-20261202. Preview and production builds passed. Production
dpl_Hd6cGEJ4PPa4JDzafjn4VfSvrL2K is Ready; both holm357.com and
ptown-poker.vercel.app serve that commit. New admission is /2; /1 is closed only
for new starts. Authenticated phone entry, six current difficulty/date boards,
legacy board, unauthenticated denial, gameplay assets and rules help pass.
Historical run/result hashes match before and after release; recovery is healthy
and the deployment-scoped error/fatal scan is empty. Preview content was blocked
by Vercel Authentication in the connector; live verification used public production
with the existing authorized test accounts and zero gameplay writes.
Owner physical-phone/PWA acceptance remains pending.

Evidence scripts: vertical-browser.mjs, vertical-input.mjs, vertical-proof.mjs,
vertical-service-proof.mjs, vertical-worker.mjs and vertical-worker-proof.mjs in
dev/charlies-challenge. Local fixture artifacts remain in its ignored evidence
folder. No synthetic production gameplay writes were retained.
