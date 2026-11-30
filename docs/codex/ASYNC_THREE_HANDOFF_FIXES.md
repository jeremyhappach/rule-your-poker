# Async Words, Five Alive and TriTowers handoffs — November 30, 2026

Jeremy approved these three corrections after read-only source and deployed-state investigation.
Scope is client presentation, result admission and acknowledgment. No database migration,
financial change, rule change or historical-state repair is included.

## Failure boundaries and corrections

- Words' ReviewGate acknowledged the saved opponent pass/exchange, then the playable
  board used an independent sessionStorage receipt and repeated the notice. ReviewGate
  now passes the server's disclosed opponent-turn boundary into the existing board
  notice hook. A later opponent action still displays; history remains intact. The
  boundary is scoped by the existing child/viewer/turn admission and undo reset.
- Five Alive's final state was committed and its opponent-word ACK succeeded. The
  subsequent response advanced reviewRevision and disclosed opponentScore while
  retaining the gameplay revision. FiveAliveSession rejected it as a conflicting
  gameplay snapshot. It now admits that specific review progression only when the
  committed word view is unchanged, previously seen receipts remain seen, and the
  disclosed total equals the sum of acknowledged opponent words. Older revisions,
  changed own gameplay and inconsistent totals remain rejected. Failed post-ACK
  reads remain retryable, including an already-seen review restored on entry.
- Sealed TriTowers records a certain winner before the optional noncompetitive bonus.
  ChildResults treated terminal as presentation completion and ignored bonusAvailable.
  After ordered opponent reviews, the server-owned bonus takes precedence over the
  final overlay and ACK. Play/Skip use the existing gameplay command owner. A viewer's
  outstanding bonus also prevents local match-finale admission. The same shared guard
  applies to Quintzee and Boxdrop, without changing their eligibility.
  The real Play Bonus browser check also exposed useAsyncTriInput rejecting every
  post-settlement move. Its existing queue now honors bonusAvailable while retaining
  actor, deadline, board, visibility, connectivity and receipt checks. All three
  input regressions (remove/draw/take score) failed before this correction and pass.

## Preserved production evidence

Match `07a99491-ee68-455b-9ece-83f0647c9e65` contains both reported handoffs.
TriTowers child `113f2ec8-4d18-43ee-9b6f-9a4c758ae90d` at revision 208 has saved
81,620–64,770 (the report recalled 82,620). The deployed tri-towers/5 threshold is
80,000. The server returns eligible bonus actor and bonus-open true for Hap, with
choice pending, completed false and a recorded competitive winner. The existing
bonus expires December 2, 2026 at 8:20 PM Central. Both final ACKs already exist;
the correction also supports reentering this outstanding bonus without deleting ACKs.

Five Alive child `942185f9-2699-44d5-b527-5c3d4021cdae` is terminal at revision 30,
with all three mutually completed words and final scores 1,140–758. Hap's word-three
ACK was saved at 14:46:18 UTC and the child-final ACK at 14:57:11 UTC. This establishes
the review-to-final-screen boundary; the database did not require another completion.
Investigation performed SELECTs only. These records remain unchanged.

## Verification

Focused component tests cover all three handoffs, pass/exchange reentry with empty
sessionStorage, three Five Alive word ACKs, stale/equal/conflicting responses, lost
post-ACK refresh retry, and pending bonuses with an already-seen final receipt.
The shared bonus path is exercised for TriTowers, Quintzee and Boxdrop.

`node dev/async-three-fixes/browser.mjs` exercises the real routed components through
isolated bearer-authenticated HTTP fixtures, with mobile screenshots and request
receipts under `qualification.local/async-three-fixes/`. It covers Words history and
return home, Five Alive's final realtime update through final ACK/finale/lobby, and
TriTowers Play/Skip after opponent review, reload and recorded settlement. These
fixtures are not hosted player sessions or financial authority proofs. Existing
server authority remains unchanged; no synthetic production state is created.

The full release build passed 4,530 application tests, 241 harness tests and 46
release-tool tests. The subsequent TriTowers input correction passes all 24 affected
hook/presentation/review tests, including six additional bonus-input cases, and a
final full typecheck. A final Vite bundle and size check qualify that last change.
All six browser scenarios pass with zero page errors. Screenshots of the saved
Words action, final Five Alive result and pending bonus were inspected. The final
bundle passes the unchanged 90 MB gate. Owner production smoke remains pending.

## Owner smoke

1. Words: view an opponent pass and exchange; observe each once, enter your turn,
   confirm History retains the action, then return to Match Home and reopen.
2. Five Alive: finish word 3 after the opponent and also wait while the opponent
   finishes last. Review the final word, reach Game Complete without leaving,
   acknowledge it, and confirm the match lobby's completed/reviewed state.
3. TriTowers: after the opponent's round-two result, an eligible winner receives
   Play Bonus / Skip Bonus. Try both, plus reload at the choice. Game Complete and
   final acknowledgment follow the choice/bonus completion. An ineligible player
   receives the normal final result. Confirm saved results and lobby continuation.
