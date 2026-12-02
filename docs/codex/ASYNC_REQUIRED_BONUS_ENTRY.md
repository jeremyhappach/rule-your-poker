# Async required bonus entry — December 2, 2026 — publication approved

Jeremy initially approved local implementation while Charlie's game was being
worked on separately. He subsequently authorized publication of this fix while
Charlie's artwork work continues. Implementation commit `ac4c196c1` is isolated
on `codex/async-required-bonus-entry`, based on main `6d5870912`. A fresh fetch
confirmed local and remote main still match that base. Release uses fast-forward
integration and the approved main push helper; Charlie's worktree remains separate.

## Cause and correction

The December 2 final-flow release intentionally mounted `DelayedTurn` directly
after final regular-round review. Its regular-round Play gate did not cover
required bonuses. The deployed review acknowledgment already persists which
opponent results have been watched; no database correction is required.

Read-only investigation found matching Quintzee evidence in child
`3b96f847-75cc-4d03-b2c1-4b299d9ed0a1`, match
`9ae0d4f2-7e06-464c-afee-7c3e5dac65c0`: three games, both players required in
Round 3, no optional bonus, and the second Round 2 finisher had acknowledged
the opponent's Round 2 and subsequently completed Round 3. Historical state
was not changed.

After ordered playback and its ACK, `ChildResults` now holds an unstarted
required bonus before mounting gameplay. Quintzee, Tri-Towers and Boxdrop offer
Play Bonus Round / Return to Lobby. Play admits only the exact child, segment
and round, using the existing Start command. Quintzee's required-bonus entry
also sends Start after this consent, so it does not require a second Start tap.

Return uses the existing complete-lineup destination: one game to Async Lobby,
two or more to Match Lobby. It sends no bonus command and creates no board or
gameplay deadline. The normal Async availability deadline is unchanged.
All three game cards offer Start Round 3 to the qualified viewer. The explicit
lobby entry is matched against the refreshed home segment and round; if earlier
results are already acknowledged, it admits the bonus directly. If playback is
still needed, the choice follows playback. Started boards resume through the
existing owner; stale entry identities cannot admit an unstarted bonus.

The home segment and the viewer's gameplay segment are distinct identities.
Lobby intent matches the home segment; local gameplay admission uses the review
projection's viewer segment. Regression coverage deliberately uses different
values for these identities.

Preserved: sole-qualifier Play/Skip, both-required qualification, scoring,
settlement, ordered review/ACK retry, future-round embargo, Run21 tiebreakers,
existing Tri-Towers bonus intro, ordinary Quintzee manual Start, legacy Async,
live multiplayer and Arcade. No migration, dependency or production-data change.

## Qualification

Focused component checks passed 225 tests across ResultReview, MatchLobby,
DelayedTurn sibling audit and Tri-Towers completion. Native Edge passed all 26
browser cases, with no page exceptions. This includes four Quintzee cases, four
Boxdrop cases, fourteen Tri-Towers cases and four Run21 cases. Both required
Quintzee paths include one- and two-game destinations with the opponent's Round
2 submitted first and Round 3 still pending for that opponent.

Evidence is in ignored `qualification.local/required-bonus/all-browser-cases.json`
and its three source receipts. Choice screenshots were captured at 390 × 844;
the Quintzee choice was visually inspected. The harness was corrected to await
the returned Start board before checking its deadline, and to allow 15 seconds
for lobby readiness. One cold Vite navigation timeout occurred during the first
concurrent build. No product change was needed for these harness timing issues.

The first complete build passed TypeScript and 4,655 application tests but hit
a five-second Words test timeout and an unrelated admin-hook callback after a
CompletedMatchRecord test teardown. The Words check passed in the focused run.
The complete build retry with four test workers and unchanged assertions and
timeouts passed all 4,656 application tests, 241 harness tests and 46 release
tooling tests. TypeScript and the Vite production build passed; static output is
94,611,648 bytes across 226 files, below the unchanged 95 MB limit. Final scope
and whitespace review passed. Validation's unrelated line-ending-only cribbage
snapshot rewrite was restored and is excluded from the commit.

Local qualification did not integrate, push or deploy. Publication is now
authorized; no migration or historical-data mutation is part of this release.
Charlie's worktree was not modified.

`dev/async-combined/round-flow-browser.mjs` extends the existing actual-route
HTTP fixture with the opponent-first Quintzee sequence, both-qualified bonuses,
immediate Play and Return/reload/Start in one- and two-game matches. It asserts
no Start or board before consent, no repeated Round 2 playback/ACK on return,
one bonus Start, a new gameplay deadline after consent, and terminal continuation.
Boxdrop and Tri-Towers use the same boundary checks. Existing optional-bonus,
Run21, completion-order and lost-ACK cases remain in the suite.

Browser fixtures are isolated local authority projections, not hosted human
games or physical iPhone/PWA acceptance. Existing deployed eligibility, Start
and ACK definitions were inspected read-only during investigation. Server and
financial owners are unchanged. Owner gameplay acceptance remains pending.
