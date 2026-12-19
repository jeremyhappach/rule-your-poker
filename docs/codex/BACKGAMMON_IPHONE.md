# Backgammon on two iPhones

**Pending device acceptance · December 19, 2026** · [Release and rollback](BACKGAMMON_RELEASE.md)

## While admission is closed

- [ ] Use separate Safari sessions with two active adult accounts, A and B. Record the build SHA, iOS versions, time, play balances and outstanding invitations. Use an approved client build pointing to the qualified project. Leave real balances alone.
- [ ] Both accounts can still open the lobby, their ordinary Multiplayer games and Async history. Neither game picker offers Backgammon. The hosted proof also checked that direct creation fails.
- [ ] Compare the header, table and return controls with TriTowers or Run21. Check an existing Async game still opens with the right opponent, score and deadline.

**Stop here until Jeremy approves admission.** The mode switches apply to eligible accounts globally. These two testers are the smoke participants. If the release must be restricted to only A and B, use an isolated environment or qualify a server-side restriction first.

## Async · play money only

- [ ] A invites B to $5 Backgammon and $7 Run21. Both see $15 Backgammon maximum loss and $22 match exposure. Verify the same terms on acceptance. Neither player sees a cube.
- [ ] Start A in landscape and B in portrait. Compare the two names, opening dice, first mover, stake and 15 checkers a side. One player's home board is viewed from the other side. Confirm only the mover can act.
- [ ] Tap a point and a highlighted destination. Undo a partial turn, drag a legal step, rotate mid-turn and finish. The last usable die submits once. Check no extra numbered buttons, confirmation dialog or play clock. A blocked roll passes automatically.
- [ ] Hit a blot when possible. Both boards agree after submission. The opponent must enter from the bar first. Confirm blocked points refuse a move. Check the off counts during bearing off.
- [ ] Capture the Async due time. After a roll, background Safari, switch networks and reopen. The roll and due time survive. Only submitted moves persist. Interrupt a submission and reconnect both devices. Verify a single turn advance and matching boards.
- [ ] Finish one child. Check that the match remains open with no interim posting. Finish the other and compare history from both accounts. A $5 single, gammon or backgammon is worth $5, $10 or $15. A $15 win and a $7 loss produce an $8 match win. Use the actual outcomes for comparison. Check both histories describe the same net and no real-money entry was created.
- [ ] For a separate expiry check leave one turn unattended. Last Call is at 48 hours and forfeit at 72 hours costs one stake. Verify on the next scheduled recovery. Record this separately if still pending. Never edit deadlines or balances to force a result.

## Multiplayer · play money only

- [ ] Start a two-human $5 table. Verify a $60 ceiling, standard header, current player, stake, roll and cube. Swap orientations. Check the board and both edges are tappable and clear of Safari controls and safe areas.
- [ ] Before a later roll, offer 2×. Only the opponent may respond. Reopen Safari with the offer pending. Take it and confirm cube ownership passes to the taker. On that player's next eligible turn, offer 4×. Drop and check exactly $10 transferred at the old 2× value.
- [ ] Play another game, take 4×, confirm no higher offer and finish. Compare win type, cube, payout and both chip changes with one result. A 4× backgammon earns $60. Reopen on both devices to rule out a second payment.
- [ ] Check ordinary continuation into another game. Separately, request session end during play. Connected players retain the table through results, then see Session Ended with working HUD and no board. Back to Lobby affects that phone only. Fresh entry into the ended session goes to the lobby.

## Evidence and stop conditions

Record the session or match ID, times, final chip changes and a screenshot from each phone. Mark unobserved random positions as pending. The SQL proof covers rare rolls and outcomes without altering active games. Stop new admissions on any duplicate posting, wrong exposure, unauthorized move, lost roll, divergent board, stalled recovery or regression in another game. Preserve the original records and follow the [recovery procedure](BACKGAMMON_RELEASE.md#rollback).
