# Async continuity and Words/Chess handoff — December 5, 2026

Jeremy approved the continuous-board preview and the related Async corrections.
Implemented on `codex/async-continuous-board-polish` from `226e7da23` in the
dedicated Async worktree. Publication and physical-device smoke are separate
from the local qualification below.

## Causes and corrections

| Observation | Owner and failure boundary | Correction |
| --- | --- | --- |
| Words repeatedly reconnects at ordinary turn entry | `usePtownWords` returned an unsuccessful subscription recovery result when an older background response was superseded by a newer accepted action. Separately, a review ACK changes the reveal mask without necessarily changing the child revision. | Treat a superseded read as healthy without applying it; preserve equal-revision conflict rejection. Mount the active command client after the review ACK so it reads the current reveal mask. |
| Words leaves the board between replay and play | `WordsTurn` mounted saved review and live play through separate owners and identities, with a standalone turn announcement between them. | `useWordsHandoff` projects saved public playback into the real inspected board identity. Retain private rack and geometry, finish the exact review ACK, then admit the existing command client. |
| Chess starts its clock before the requested handoff | `ChessTurn` opened the turn when transport became ready, independently of move presentation. | The existing `open` command waits for continuous move presentation and both board overlays. A recovered stale snapshot cannot admit the turn. |
| Saved-result and match-finale loading flashes | Outgoing owners navigated before result/review-begin/home/art data was available; refresh cleared existing review state. | Prepare destination data before navigation, retain outgoing boards/results during reads, seed destination state, and refresh behind the ready screen. Preload finale art during the final game result. |
| Match cards briefly have the wrong style | The provider retained prior full match records across route visits while lightweight activity refreshed separately. | Key full-list readiness to the route visit and render cards only after that visit's full authoritative response. |
| Async count/style appears after an initial zero | Unknown activity was rendered as zero before the first badge response. | Include badge readiness in launch readiness and show count/style together on the first visible tab render. |
| Timed notices cannot be advanced, while Your Turn auto-starts | Notice timers and start admission were directly coupled. | Optional OK skips only the remaining stake/opponent notice; untouched timers retain their duration. Other Async Your Turn notices require OK. Words/Chess instead use the approved three-second board overlays with no OK. |

The Words/Chess sequence is full board before the opponent move → Opponent's
Turn for three seconds → focus/move/score → zoom back out → Your Turn for three
seconds → existing authoritative start command. Camera transitions are 900 ms.
An acknowledgment already in flight remains valid if the viewer briefly leaves
the board tab; returning cannot strand the presentation waiting for its receipt.

## Main changed files

- Handoff: `src/components/delayed/WordsTurn.tsx`, `useWordsHandoff.ts`,
  `ChessTurn.tsx`, `BoardTurnOverlay.tsx`, `boardTurnOverlay.css`,
  `src/lib/delayed/boardHandoff.ts`, `src/components/chess/ChessBoard.tsx`,
  `ChessView.tsx`, `chess.css`, `src/components/ptownWords/PtownWordsView.tsx`.
- Recovery: `src/hooks/usePtownWords.ts`; saved score replay uses the optional
  nonpersistent presentation mode in `src/lib/ptownWords/useWordScorePresentation.ts`.
- Prepared transitions: `src/lib/delayed/preparedTransition.ts`,
  `src/components/delayed/AsyncResultLink.tsx`, `usePreparedExit.ts`,
  `ResultReview.tsx`, `DelayedTurn.tsx`, `src/pages/Delayed.tsx`,
  `src/components/fiveAlive/FiveAliveSession.tsx`, `FiveAliveInterlude.tsx`.
- Initial rendering: `src/components/delayed/AsyncActivity.tsx`,
  `src/components/midnight/LobbyBanner.tsx`, `src/pages/Index.tsx`.
- Focused regressions accompany these owners. Reproducible browser qualification
  is in `dev/async-handoff/{client.ts,fixture.tsx,browser.mjs}`.

## Preserved boundaries

No SQL, schema, historical session, rule, scoring formula, stake, settlement,
turn-order or financial authority changes. Existing exact-event ACKs still gate
disclosure and final-finale eligibility; preparation never acknowledges a result.
Existing `begin_turn`, `open`, game action and replay-safe command owners remain
authoritative. New state only controls presentation and command admission.
Inspection and prepared state are validated against user/match/child identity.
History retains its ordinary Recorded Turn presentation. Live and Arcade retain
their original default presentation paths.

## Local qualification

- Full release command: `npm run build` (TypeScript, app suite, harness,
  release-tooling tests, Vite and 95 MB size gate). Final counts: 4,806 app tests,
  241 harness tests and 46 release-tooling tests. The completed-record fixture
  stubs its admin lookup so no request escapes test teardown.
- Focused coverage includes superseded Words reads, exact ACK ordering, delayed
  reads, ACK failure/retry, off-board pause, in-flight ACK return, optional notice
  skips, required OK, stale card styling, initial badge visibility, destination
  preparation failures/retry and unmount cancellation.
- Real production components in a loopback fixture with simulated transport:
  eight Words/Chess cases covering 390×844 and 1280×800 layouts, with normal and
  1,500 ms delayed responses. Same board DOM survives; no OK or Recorded Turn
  pause; timer starts only after the overlay; exactly one start command; Words
  ACK precedes active client load; no page errors or horizontal overflow.
- Four final-result → boxer cases cover both layouts and response delays.
  Outgoing result remains visible, destination art is loaded, exactly one child
  ACK occurs, and a DOM observer sees no saved-result/finale loading flash.
- Browser receipts and inspected screenshots are under ignored
  `qualification.local/async-handoff/{browser.json,results.json}`. No production
  credentials, historical session changes or synthetic production data are used.

## Production acceptance

After the exact commit is READY in Vercel, Jeremy should test a fresh app entry,
an unseen opponent Words turn, an unseen Chess move/capture, a delayed connection,
the optional and required OK notices in another Async game, and final game →
boxer progression on desktop and physical iPhone/iPad. Confirm board continuity,
score/clock order, correct first-render cards/count, and the unchanged next turn
and settlement. Local responsive fixtures are not physical-device acceptance.

## Follow-up: round-ahead false tie flash

Jeremy reported Tri Towers definitely, and likely Run21, briefly showing a
game-over/tie message after completing one round ahead. Reproduced both against
`de56cf312`: prepared nonterminal home/review data mounted ChildResults with no
eligible opponent review and no playable continuation. The component fell through
to its final panel while a second read was pending; an absent winner formatted as
Tie · $0. Releasing that read returned to the proper lobby. No ACK or settlement
was issued. The delayed reproduction held the false panel for 1,500 ms.

Correction: `preparedTransition.ts` resolves the existing lobby destination
while the completed round is retained. All five consumers honor that prepared
destination: AsyncResultLink, usePreparedExit, DelayedTurn, FiveAliveSession and
ResultReview. ChildResults independently guards its nonterminal/no-review return
before rendering a final panel. Eligible review, playable continuation, bonus and
real terminal-result paths keep their existing sequencing and destinations.

Twelve focused regressions cover Tri Towers/Run21, single/mixed-game lobby
returns, delayed reads, first-render exclusion of the false tie, eligible review,
true final tie, playable next round and optional bonus. Existing true-tie UI and
ACK/bonus tests also pass. Eight browser transition fixtures cover both games,
390×844 and 1280×800, with normal and 1,500 ms delayed reads: no Game Complete/Tie
DOM flash, no review begin/ACK, outgoing result retained until ready, no page
errors or horizontal overflow. Receipts: ignored
`qualification.local/async-handoff/nonfinal.json`. The frozen original repro
and its passing diagnostic report remain local; production data was not changed.

Full release build: TypeScript, 4,818 app tests, 241 harness tests, 46 tooling
tests, Vite and the 95 MB size gate pass. Checkpoint:
`async-nonfinal-flash-qualified-20261205`.

Physical acceptance: finish one round ahead in Tri Towers and Run21, verify the
return without a final-result flash, then verify ordinary opponent playback and
a real final result.
