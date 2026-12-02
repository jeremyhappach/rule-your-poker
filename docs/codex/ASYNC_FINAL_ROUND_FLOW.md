# Final Async round flow and viewer-first cards — December 2, 2026

Jeremy approved this specification after read-only investigation. It supersedes
the December 2 post-round review choice and the subsequently abandoned proposal
to skip the opponent's terminal Run21 result. Publication was initially held;
Jeremy subsequently authorized it with a fresh main check and live verification.

## Behavior and ownership

Play Round N retains ReviewGate's ordered playback through N−1, followed by one
game-owned turn intro. The database still owns the same-round embargo, the
one-round lead limit, eligibility, outcomes, financial settlement and recovery.

After the player's own presentation, ChildResults automatically plays eligible
unseen paired results, including the final Run21 round. Playback completion and
its existing acknowledgment must precede the next step. With no paired result,
the player returns to the appropriate lobby. An unlocked regular round offers
Play Round N+1 and Return to Lobby; it never starts without that Play action.
Bonus and terminal branches continue directly after their prerequisite reveal.

Return to Lobby uses the complete match lineup: one game goes to `/delayed`;
multiple games go to `/delayed/:matchId`. The same helper handles automatic
waiting exits and the final match exit.

Game cards expose one applicable entry. Regular turns, required bonus turns and
tiebreakers use a play label. Tri-Towers' first bonus entry says Start Round 3
only for a qualified viewer, regardless of the opponent's qualification. A
viewer with no remaining turn gets View Results when pending final results are
available. There is no View Results decision inside simultaneous gameplay.

After Tri-Towers Round 2 reveal, a sole qualifier gets Play Bonus Round / Skip;
both qualifiers enter the required bonus with the existing readable intro;
a nonqualifier enters the ending. The deployed capture trigger excludes
noncompetitive personal bonuses from opponent review events, and the locked
competitive outcome remains independent of that bonus. No migration is needed.

MatchHome orders complete score panels by signed-in player UUID, preserving
each player's names, scores, round counts and sealed-result indicators. Five
Alive retains its existing viewer-relative projection; Chess retains its
existing card without numeric score panels. The server's player array is not
mutated. The shared bonus dialog accepts Async-specific button labels while
other callers retain their existing labels.

## Validation and limitations

Baseline: `c269a3e6c5d6b755e7be55aadaa7df08b12ea3ac`, confirmed equal to remote
main at task start, including Charlie's Challenge activation documentation.
Implementation is isolated on `codex/async-final-flow`.

- Focused component tests cover ordered playback, acknowledgment retry,
  background interruptions, sealed future rounds, waiting/explicit lobby
  destinations, bonus ownership and both viewer panel orders.
- `dev/async-combined/round-flow-browser.mjs` exercises both Run21 finishing
  orders in one- and two-game matches; all four Tri-Towers qualification
  combinations, sole Play/Skip, both Round 2 finishing orders and both required
  bonus finishing orders. It checks readable intro ordering, final reveal before
  Game Complete, applicable match finale and an interrupted ACK.
- `dev/async-combined/viewer-card-browser.mjs` opens the same match as both
  viewers and checks ten card types at 320, 390, 430 and 1024 px: 80 panel-pair
  cases with correct side, score, name, applicable round counts and indicators.
- `npm run build` passed: 605 application test files / 4,612 tests, 12 harness
  files / 241 tests, and 46 release-tooling tests; TypeScript, Vite and the
  static-output gate passed. Build size: 94,602,942 bytes under the 95 MB limit.
- Both viewer browser checks passed all 80 panel-pair cases; the 390 px
  screenshots were also visually inspected for both accounts.
- All 16 flow browser scenarios passed with no browser exceptions: four
  Run21 cases and twelve Tri-Towers cases, including both finish orders,
  both lobby destinations, sole Play/Skip and required-bonus finish orders.
  The final diff check passed. Remote main was rechecked and still matched
  the baseline above; nothing was pushed or published during local qualification.

Browser evidence uses the real route components with isolated local HTTP
responses matching the deployed authority contract. It does not represent
hosted human gameplay or physical iPhone/PWA smoke. No production records,
review acknowledgments, notifications, rules or financial state are changed.
Local artifacts are in ignored `qualification.local/final-flow/`.

## Publication — December 2, 2026

Before integration, a fresh fetch confirmed local and remote main still at
`c269a3e6c`. The clean Async branch was one commit ahead with no divergence.
Commit `844199ac4feaacc64221eb17f1804a1c373b23e7` was tagged
`async-final-flow-20261202`, fast-forwarded into main and pushed through the
approved helper. The automatic duplicate branch preview was canceled to free
the build slot; the production deployment ran the full validation unchanged.

Production deployment `dpl_JAfPWfKRJGb4dLWjg38cJfmBLFhG` reached Ready and
assigned both public aliases. Both live manifests identify the exact release
commit. Sixteen public resource/route checks passed across `holm357.com` and
`ptown-poker.vercel.app`, including the index, auth and Async shells, main/CSS
bundles, the separately loaded Async bundle and the expected unauthenticated
method guards on both Async APIs. The Async bundle contains the new Return to
Lobby and Play Bonus Round labels. A fresh 390 px native Edge visit to
`/delayed` reached sign-in with no browser exceptions. The deployment-scoped
15-minute error/fatal runtime-log scan returned no entries. These checks did
not create a session, submit gameplay or change production data.

Evidence: [publication receipt](evidence/async-final-flow-publication-20261202.json).
Authenticated gameplay and physical-device acceptance remain owner smoke.

Owner acceptance after publication: repeat both Run21
finishing orders, all Tri-Towers branches and both lobby destinations; open a
shared match from each account and confirm each viewer is left with their own
stats. Final same-round playback must finish before the finale, including a
submission that determines the winner. An opponent's personal bonus must remain
outside the nonqualifier's flow and cannot delay the competitive result.
