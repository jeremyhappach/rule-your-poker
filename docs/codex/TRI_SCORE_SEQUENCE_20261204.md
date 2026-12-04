# Tri-Towers score sequence and Hi Run — December 4, 2026

Jeremy approved the working preview and implementation, then explicitly approved
the Async metadata migration. Checkpoint: `tri-towers-score-sequence-20261204`.

The shared board presents existing v4/v5 scores in this order: live net run points;
earned tower badges; all-clear stock cards; timer. An all-clear keeps its existing
three-second celebration before the existing five-second result window. The pill
centers in 250 ms, each tower flies for 220 ms and counts for 400 ms within a
650 ms slot, stock cards divide a 1,150 ms window, the timer finishes at 4,400 ms,
and the pill returns by 4,700 ms. Each stock card is an immediate 1,000-point jump
with a two-tone ding. Timer and tower counts use the existing count sound.

Display offsets subtract already-authoritative tower points during play. Completed
results decompose the committed final score, never recompute awards or settle.
Existing draw penalties and their canonical floor remain intact. A low-score
partial round can have a negative displayed pre-bonus subtotal if draws have spent
already-awarded tower points; clamping that subtotal would invent points.
Frozen v1–v3 presentation remains unchanged. Recovery/reduced motion settles to
the final display without replaying sounds; historical reviews stay silent unless
the existing first-disclosure admission explicitly enables audio.

`TriTowersBoard.tsx` owns presentation; `scoreSequence.ts` supplies the finite
timeline, `useTriScoreSequence.ts` renders it and admits its single audio timeline,
and `TriBonusFlight.tsx` measures the existing badge and board anchors. Existing
result identity, recovery guards, shell geometry, round clocks, gameplay reducers,
results, financial owners, and continuation ownership remain unchanged.

Async's server adapter omitted `highRun`. Migration
`20261204221447_tri_towers_score_display_metadata.sql` now retains the maximum
confirmed removal streak, exposes it in live and saved-board projections, and
resets it on deal. An existing active board without the field recovers it from
committed receipts bounded by child UUID, actor UUID, segment and revision, using
an added index. Existing completed historical boards are not rewritten. Arcade
and live multiplayer retain their existing authoritative high-run readers.

Local rollback proof compares reduced boards field-for-field after excluding only
`highRun`, verifies nine removals, draw, completion, next-round reset, private-card
redaction, ACLs, receipt identity/revision isolation, duplicate rejection and
migration idempotence. Function hashes restrict changes to the six display adapter
functions. Production's read-only proof passed: high/live/review = 9, next round =
0, identical scores/deadlines, no private deck/cursor, authenticated core denied.

Browser qualification uses the actual shared board, Windows Chrome headless,
and deterministic elapsed time. The approved example remains 49,600, becomes
79,600 after towers, 86,600 after seven stock cards, and 87,020 after time. Hi Run
stays 9 while Current Run is 3. See `dev/tri-towers/score-sequence.browser.mjs` and
the offline fixture. Audio tests verify seven dings, timing separation and seeking.

Jeremy's acceptance smoke: play an Async round, observe live run points without
tower additions, then check each badge flight, seven-card-style countdown and
timer last. Confirm Hi Run survives a draw and the result, and resets in the next
round. Check an ordinary partial finish as well as an all-clear. Repeat the shared
board sequence in Arcade/live multiplayer when practical. Physical PWA smoke is
still pending; no physical-device or real-match acceptance is claimed.
