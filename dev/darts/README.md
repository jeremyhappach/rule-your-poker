# P-Town Darts private playtest

From this feature worktree, run `node dev/darts/serve.mjs` with Node 24. Open [Darts on this computer](http://127.0.0.1:4232/). The server defaults to loopback. To test a physical phone on trusted Wi-Fi, set `PRACTICE_BIND` to the computer's private IPv4 address before starting the server and open its printed address. This disposable HTTP preview allows local game creation. Keep access links private.

Tap the format selector for 501, 301 or Cricket. Tap or drag on the board, refine the sight with the 1 mm arrows, start a throw and tap Release at the center of the meter. Early releases drift high and left. Late releases drift low and right. The server computes the actual tip location and retains it with the scoring segment, input, visit, dart ordinal, visit points and outcome.

A turn lasts three darts at most. Both X01 formats are straight-in and double-out. A bust restores the visit opening score. Cricket counts 20 through 15 and bull. Solo ends at closure. Against a rival, finish with all closed and at least their score. In sealed play both visits use the rival's last published marks and points. Both outcomes are compared at reveal. Simultaneous successful checkouts tie. Confirm this house rule before competitive integration.

The board uses the [WDF wire-board dimensions](https://site.dartswdf.com/wp-content/uploads/2020/05/2018-02-28_WDF_Playing_and_Tournament_Rules_rev20.pdf#page=6). The [ADO tournament rules](https://cmdadarts.org/ADOTournamentRulesBooklet.pdf) cover double-out and Cricket.

## Two players

Use the top-left menu. Start Async for paired sealed turns or Live to take turns. Open the opponent link in a separate tab or browser on the same network. Each link grants control of one side. Reload the same tab to resume. For an invitation, keep the link to reopen the guest view. Fast Mode speeds up playback only. Skip is available immediately. Normal opponent playback ends on OK. The menu replays the latest revealed turn.

## Checks

```powershell
node --test dev/darts/rules.test.mjs dev/throw-practice/store.test.mjs
node dev/darts/browser.mjs
```

Run the browser check with the playtest server running on loopback and the existing Playwright dependencies and Edge available. It drives two isolated browser contexts and writes portrait captures under `test-results/darts`. The SQLite playtest file in that ignored directory holds grants, versioned runs and delivery receipts. Keep it local. The game-specific impact effect was generated with Sound, trimmed and gain adjusted for the contact cue.

## Production boundary

`src/lib/darts/rules.mjs` owns `darts/1` for all three playtest paths. The local server accepts aim and meter times and computes outcomes. It trusts reported tap times and uses disposable grants. The playtest does not register a catalog entry, create a Supabase session or touch balances.

For production, bind the same rules to authenticated membership, validated timing, versioned admission and server revision checks. Arcade needs a private run and immutable nonfinancial leaderboard receipt. Use the shared Async sealed coordinator for publication, review checkpoints, turn notifications and expiry. Integrate Live through the canonical shell, dealer-game consent, pause and continuation. Reuse the profile audio settings and recovery owner.

As in Links, validated terminal scores must drive one settlement per dealer game and settlement key under a database lock. Validate UUIDs, stake and money mode. Commit the result in `game_results`, the balanced `settle_gameplay_chip_transfers` batch, post-transfer `session_player_snapshots` and terminal state together. Preserve ties, retries, zero-client recovery and Session Ended behavior. Admission stays closed until the Arcade and financial rollback, concurrency, recovery and device checks pass.
