# Async Tri-Towers pending outline — November 30, 2026

Owner reports that Async is much snappier after `bc4a1119e`, but Tri-Towers card
selection still feels delayed. The requested correction removes its dashed gold
pending outline. Checkpoint: `async-tri-outline-20261130`.

## Owner and correction

`TriIntentBuffer.pendingCards` marks sent/queued intentions. The shared board
renders `data-pending`; `triTowersScene.css` paints its dashed outline. This CSS
does not dispatch requests or advance gameplay. Two Async-scoped rules remove
the pending outline and retain the standard solid keyboard focus indicator.
Press feedback, pending saturation, card/upcard changes, input order, duplicate
guards, recovery, audio and all rules remain unchanged. Arcade and live-game
boards do not match the new selectors. Opponent review has no pending input.

The current accepted presentation displays each confirmed upcard immediately;
it has no card-flight hold between the response and that update. The historical
unused flight hook was not reintroduced. No server or database changes were made.

## Controlled before/after measurements

Windows desktop Edge, 390×844 touch viewport; normal CPU and 4× CPU throttling.
No connected physical iPhone was available. This does not emulate iOS/Safari.
The same current components receive legal HTTP receipt fixtures, with 0, 180 or
600 ms controlled response delay. Four legal exposed-card selections are made
in order, alternating outline on/off across four repetitions per condition and
Ready/Playing starts. There are 192 timed taps. The final timing pass ran without
concurrent build/test jobs; screenshots and control checks are excluded from it.

Feedback means the first animation frame observing a changed visual style. This
is a rendering-opportunity proxy, not a physical touch-to-photon measurement.
Confirmed movement means the first frame where the selected tableau card is
removed after the authoritative fixture response. Values below are medians.

| CPU | Added response delay | Feedback, outline → none | First confirmed move, outline → none |
|---|---:|---:|---:|
| Normal | 0 ms | 14.8 → 15.1 ms | 31.0 → 34.0 ms |
| Normal | 180 ms | 14.2 → 14.9 ms | 218.0 → 230.7 ms |
| Normal | 600 ms | 14.3 → 14.6 ms | 631.5 → 630.6 ms |
| 4× throttle | 0 ms | 20.6 → 21.8 ms | 111.0 → 108.9 ms |
| 4× throttle | 180 ms | 24.6 → 24.7 ms | 271.4 → 275.7 ms |
| 4× throttle | 600 ms | 22.5 → 23.5 ms | 699.8 → 693.4 ms |

Removing the outline produced **no consistent measurable responsiveness gain**.
At normal CPU/600 ms delay, style plus layout work over four moves was
14.83 → 14.96 ms and renderer task time was 233.82 → 233.29 ms. Frame p95 stayed
16.9 ms. Normal-CPU runs recorded no long tasks; throttled runs recorded isolated
50–80 ms tasks with both variants. CSS paint time was not independently isolated.

The remaining confirmed-move wait tracks the request: normal first dispatch was
about 3 ms, request round-trip about 612–614 ms in the 600 ms condition, and the
confirmed frame followed the response by about 11–13 ms. Four rapid selections
are serialized by the existing buffer; the fourth card waited about 2.15 seconds
from its tap in that condition. No animation gate was inserted between them.

CPU throttling also exposes client processing/frame scheduling cost: the first
confirmed frame followed its response by roughly 45–68 ms across conditions.
This is not attributed specifically to outline rendering or an individual React
component. The controlled evidence supports request/queue waiting plus client
work under load; it does not establish the exact remaining physical-iPhone cause.

## Validation

All 52 browser cases passed: 48 timing cases, two pending-card screenshots,
keyboard activation/focus, and the Arcade control. Four accepted moves retain
their order without duplicate submission. An initial control assertion assumed
Arcade's outline was always dashed; its existing first-frame style can be solid.
The corrected control checks actual gameplay and verifies that the new scoped
selectors cannot match Arcade. This was a fixture assertion issue, not a product
regression. The Async measurements passed throughout.

The 50 existing focused presentation, invalid-play audio, intent-buffer and Async
transport tests passed. TypeScript and a fresh Vite production bundle passed.
Physical iPhone/PWA acceptance remains pending.

Reproduce with `node dev/async-tri-step/outline-browser.mjs`, then
`node dev/async-tri-step/outline-report.mjs`. `--controls-only` preserves the
completed timing matrix while rerunning the four separate controls.
Tracked summary: `dev/async-tri-step/outline-evidence.json`; raw results, logs
and screenshots: `qualification.local/async-tri-outline`.
