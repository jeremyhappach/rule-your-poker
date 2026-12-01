# Async explicit result review — December 1, 2026

Jeremy approved separating simultaneous round play from opponent result review.
This supersedes the combined review/play and terminal exceptions documented in
`ASYNC_ROUND_BOUNDARY.md`.

## Cause and correction

`turnEntryHint`, `AsyncTurnEntry` and `ReviewGate` used pending-result metadata
to announce playback during play loading, even when the server embargoed that
round. The gate also played eligible older results before admitting a round.
Its handoff title and `DelayedTurn`'s loading title produced two introductions.
Final submission, stale terminal entry and Mega's presentation callback routed
directly into `ChildResults`. Five Alive had an equivalent terminal exception.

Play entry now validates the existing round/actor/deadline identity without
mounting simultaneous opponent review. Loading shares `Your Turn: Round N`.
After the player's own presentation, simultaneous submissions return to Match
Home, including terminal submissions, bonus skips and recovered completions.
Five Alive's play owner neither renders pending opponent reviews nor requires
their acknowledgment to accept a legal guess.

Game cards expose **View Results** whenever the server reports eligible pending
results, independently of Play Round and bonus availability. That route owns
ordered opponent playback and acknowledgment. An unfinished review returns to
Match Home; a completed game retains settlement OK and the server-qualified
match finale. Bonus choices remain separately reachable from the lobby.

## Preservation

No database migration, worker, score, rule, deal, timing, settlement, financial,
or historical-ACK mutation. Read-only deployed inspection confirmed that play
eligibility does not require review acknowledgment, same-round embargoes remain
server-owned, ACKs enforce ordered review, and playback/seen tables are unique
on `(event_id, viewer)`. Existing Words/Chess and sequential-game flows remain.
Arcade Five Alive retains its automatic solo progression.

The authoritative identity remains match UUID, child UUID, viewer UUID, round,
segment and revision. Existing stale-snapshot, review-revision, request replay,
visibility/online and score-disclosure guards remain. Explicit review keeps its
interruption/retry behavior and final OK; play entry and submission cannot write
review acknowledgments.

## Verification and owner smoke

Focused component checks cover pending and embargoed results, terminal/stale play
URLs, independent review/play links, both submission orders, optional bonuses,
Five Alive final awards, unread-result input, ACK retry and unchanged legacy flow.
Native Edge verification uses actual client routes with isolated HTTP authority:
`node dev/async-combined/explicit-results-browser.mjs`. It covers Run21 and
Tri-Towers, both finishing orders, pending results at next-round admission,
terminal submission, stale URL recovery, explicit review, interrupted playback,
lost-ACK retry, game OK, eligible match finale and four viewport widths.
Logs/screenshots are in `qualification.local/explicit-results/`.

All four native-browser cases passed, including zero review-begin/ACK calls
before explicit View Results and one durable ACK per presented result on retry.
The full release build passed TypeScript, 4,561 application tests, 241 harness
tests, release tooling, the production bundle and the 90 MB build-size gate.

These fixtures are client evidence, not hosted gameplay acceptance. Jeremy's
production smoke remains: repeat both completion orders; verify no opponent
announcement on Play Round, one turn introduction, lobby return after submission,
and results/game-over only after View Results. Confirm a pending bonus remains
available and the final game/match acknowledgment still works.

Checkpoint: `async-explicit-results-20261201`. Final validation and exact-SHA
production publication are recorded in the delivery report.
