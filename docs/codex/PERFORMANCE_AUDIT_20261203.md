# Performance audit — December 3, 2026

Approved corrections are implemented locally. Publication is explicitly held.
The overall issue remains open: sustained Async Run21 lag on the reported
devices has not been explained or reproduced. No physical iPad or iPhone PWA
was available; every browser measurement below used Windows Edge headless.

## Scope and baseline

Jeremy reports iPad PWA choppiness in River City Run and Charlie's Challenge,
and renewed Run21, Quintzee and Tri-Towers lag, worse in Async than Arcade.
Device/OS versions are unknown. An earlier River report specified iPad Chrome;
neither iOS browser nor installed-PWA behavior is established by desktop tests.

Baseline source is `71bca8ce054850960e6f68de8945b664038aace7`; its product files
match `origin/main` at `c10aa0486`. Published manifest observed during the audit:
`66cf6bc7d9829c10cd19d30fec83e12f342ff385`. Work is isolated on
`codex/performance-fixes-20261203`, preserving the unrelated dirty Golf checkout.

## Async Quintzee / Tri-Towers and shared entry

The exact failing boundary was `ChildResults → DelayedTurn`. A hidden six-second
`usePlayback` timer updated the parent every 50 ms. Its inline completion
callback changed `finish → accept → refresh`, restarting the gameplay effect,
removing/recreating its realtime subscription and invalidating pending reads.
The inline continuation appeared in `f05695ba5`; later round-flow changes retained
it. This is a reproduced regression, independent of rendering hypotheses.

With actual components and 100 ms synthetic state replies, each competitive
Quintzee/Tri-Towers continuation made **122 additional state reads and 61
replacement gameplay subscriptions in three seconds**. Reads were invalidated
before admission. Churn stopped when the hidden six-second clock ended.

Changes:

- Enable handoff/result playback only when that presentation is active.
- Stabilize the continuation destination callback.
- Read the latest completion callback through a ref in `DelayedTurn`; callback
  identity no longer owns the transport. Child/match/viewer/round guards,
  generation rejection, pending command replay and one-time return remain.
- Add regression cases mounting real `ChildResults` and `DelayedTurn` together
  with delayed replies. Existing review tests mocked away the affected child.

Afterward, the same three-second window has **zero additional reads or channel
replacements**, and the board is admitted. One subscription and the existing
two initial reads are retained. Ordinary entry also loses its unused two-second
handoff clock (Run21 initial commits 73 → 35 in this sample).

Both transport callers were inspected: ordinary `ChildTurn` and result/bonus
continuation. This shared path serves Run21, Tri-Towers, Quintzee, Chucky,
Boxdrop, Take 2, Crib Lab and Mega Card Golf. Words, Chess and Five Alive have
their separate owners; shared review paths were covered by the full suite.

The dashed gold pending outline was already disabled for Async by
`triTowersScene.css`. The retained November 30 192-tap comparison did not show a
consistent latency benefit from removal. No outline change is justified by this
regression. Solid keyboard focus remains.

## Charlie's Challenge

The page-level RAF called `setNow` every frame, reconciling navigation, HUD,
question, controls and scene even during untimed questions. Chase sprites also
changed layout-affecting `top`/`width` every frame. Recent vertical/chase artwork
changes (`c741ade2a`, `2b7495ca6`, `f98d14a6d`) added more work to that path;
the entry-recovery commit did not alter its animation ownership.

`AnimatedGameplay` now owns continuous transform/progress writes. React updates
only sprite or semantic boundaries, using the existing presentation functions.
Background, roadside, obstacles and pizza use scene-relative transforms; the
route bar uses scale. HUD and controls remain snapshot-driven. Idle, hidden and
offscreen scenes stop their RAF and pause decorative CSS effects. Resume derives
time from the same server/monotonic anchor, without advancing rules locally.

Sprite assets, alpha filter, controls, dodge/attack windows, route durations,
deadline refresh, audio admission, score and authority code are unchanged.
Assets inspected were roughly 218–327 KB WebP files; no oversized-asset cause
was established. Filter removal was not proven beneficial in a controlled
equivalent frame and is not part of this change.

## River City Run

The detailed road produced roughly 2,680 fills per frame. Each polygon allocated
and mapped camera, clipping and projected-point arrays; the unchanged cart was
regenerated each frame. An unconditional RAF also kept repainting HUD text and
running casino presentation while idle. During payout, the wait-dependent view
key rebuilt static card/chip/ledger markup each frame.

The correction reuses projection storage and caches cart projection/Path2D
geometry by exact pose and canvas dimensions. It retains all course geometry,
global depth sorting, canvas resolution and camera. Text updates are guarded;
payout movement is separated from static casino DOM. RAF runs only for travel,
finite result/payout/count animation, and wakes on relevant state/control/resize
events. Visibility, intersection, page suspension and iframe removal clean up
animation work. No polling, game-rule timing, input or settlement change.

An early audit note attributed idle casino mutations to card rebuilding; source
and follow-up checks refine that finding: the existing casino view key already
guarded idle cards. Idle HUD/chip text still changed every frame. Card rebuilding
was a payout-specific cost. The implemented changes address these separately.

## Comparable Edge measurements

Actual development components, synthetic local state, no production gameplay
writes. Phone viewport 390×844; tablet 820×1180; touch enabled; DPR 2. Scenes use
1.2 seconds warmup and 2.5 seconds sampling. Async uses three seconds.
Values are single controlled runs, not statistical device guarantees. Dev React,
instrumentation and host scheduling affect absolute times.

| Sample | Phone before → after | Tablet before → after |
| --- | --- | --- |
| Charlie idle question commits / 2.5 s | 151 → 0 | 150 → 0 |
| Charlie chase commits / 2.5 s | 152 → 18 | 151 → 19 |
| Charlie chase layouts / 2.5 s | 151 → 17 | 151 → 18 |
| Charlie chase browser task time | 357 → 255 ms | 445 → 175 ms |
| River road browser task time | 668 → 533 ms | 694 → 537 ms |
| River idle casino RAF callbacks | ~150 → 0 | ~150 → 0 |
| River idle casino browser task time | 194 → 31 ms | 289 → 23 ms |

At 4× CPU throttling, River callbacks per 2.5 seconds improved from 102 → 151
(phone) and 105 → 135 (tablet); task time changed from about 2.49 s to 2.29/2.26 s.
Charlie chase task time fell from about 1.69/1.72 s to 0.67/0.66 s. Edge's ordinary
RAF p95 stayed around 16.8–17 ms, so there is no claim of an unthrottled FPS gain.
River's original iframe frame-gap sampler was empty: its valid RAF callback count
is reported instead of inventing frame times.

River backing canvases remain 780×1576 and 1080×2248. The tablet sample draws
almost twice as many pixels. Edge CPU throttling does not reproduce iPad Safari
GPU, thermal, memory or installed-PWA behavior. Physical device acceptance remains
required, especially for River under sustained load.

## Gameplay, async and lifecycle validation

- Full `npm run build`: TypeScript, **4,702 app tests**, **241 harness tests**,
  **46 release-tooling tests**, Vite and the 95 MB size gate passed.
- River authority/core: **16 tests** passed, including both complete approved
  routes, collision/duck/jump timing, stale/future input rejection, crash scoring,
  bank/abandon, hidden dealer/shoe, win/loss/push/blackjack settlement exactly once,
  double affordability, bust, three-deal limit and recovery.
- Existing Async tests cover ordered review/ACK, sealed opponent information,
  stale snapshots, lost-response replay, round/segment handoff, bonus consent,
  scoring/count holds and audio. New real-child cases prove no transport churn
  or gameplay-time ACK and cleanup after leaving.
- Charlie tests cover gestures, historic rule versions, chase/collision/pizza,
  posture/dodge/attack and entry recovery. Three new presentation tests prove
  no idle loop, no per-frame React commit, hidden/offscreen pause, anchored
  resume and unmount cleanup.
- Native Edge River checks pass at both sizes: keyboard command emission,
  synthetic hidden/resume, finite wager count, idle stop, private dealer hole,
  unchanged dealer DOM during payout and finite payout frames.
- River canvas PNG hashes match the baseline in **14/14** fixed-state samples:
  start, road, steering, jump, duck, skid and destination, at both sizes.
- Scene harness unmounts produced zero subsequent application RAF callbacks;
  River's iframe was removed. Browser checks reported no page errors.

No SQL, API, rule engine, financial ownership or production records changed.
Local fixtures and existing tests are not a fresh deployed settlement proof.

## Run21 investigation remains open

The shared unused handoff timer explains extra work in the first two seconds,
not sustained lag. No rollback of the recent batching/backend optimizations was
found. Run21 still uses its dedicated API and existing load/TypeScript
transition/commit path; Quintzee/Tri-Towers retain the one-call sealed board RPC.

The extended fixture performs 24 legal placements per run at both sizes with
4× CPU pressure, using the actual shared board functions and 100/400 ms synthetic
responses. The candidate retains one subscription/two initial reads, with no
read churn or progressive slowdown. Tentative placement p95 is 37–56 ms; request
p95 is 146–465 ms. Frame p95 is about 16.8 ms, with occasional 33–50 ms maxima.
This demonstrates the dependence of next-card availability on acknowledgment;
it does not establish the cause of Jeremy's production lag.

The equivalent baseline also completed 96 placements with one subscription per
run, frame p95 16.8–16.9 ms and tentative p95 35–42 ms. Candidate samples do not
show a sustained responsiveness gain (some candidate tails are slower), so the
entry-clock correction must not be described as a fix for sustained Run21 lag.

Read-only production metadata on December 3 found zero retained timing captures.
Existing opt-in Run21 capture is wired to Arcade and live table play, not the
Async route. Aggregate historical SQL timings cannot replace a trace of the
reported interaction. Physical Async PWA frame/input/network evidence is the
remaining diagnostic boundary; do not mark Run21 or the overall task complete.

## Reproduction and publication hold

Runnable fixtures are in `dev/performance-20261203`. They use the installed
Playwright Edge channel and local synthetic endpoints. Run from the desired
checkout, sequentially to avoid CPU contention:

```text
node dev/performance-20261203/scene-profile.mjs candidate
node dev/performance-20261203/scene-profile.mjs candidate 4
node dev/performance-20261203/async-profile.mjs candidate
node dev/performance-20261203/run21-long.mjs candidate
node dev/performance-20261203/river-parity.mjs <baseline-checkout-path>
```

Outputs go to ignored `qualification.local/performance-audit-20261203`.
The retained measurement receipt is `evidence/performance-20261203.json`.
No push, integration into main, deployment or production mutation is authorized
by this report. Jeremy explicitly requires a separate publication decision.
