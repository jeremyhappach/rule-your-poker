# P-Town Bowling private playtest

From this feature worktree, run `node dev/bowling/serve.mjs` with Node 24. Open [Bowling on this computer](http://127.0.0.1:4231/). The server defaults to loopback. To test a physical phone on trusted Wi-Fi, set `PRACTICE_BIND` to the computer's private IPv4 address before starting the server and open its printed address. This disposable HTTP preview allows local game creation. Keep access links private.

Move Start or drag the ball. Tap the lane or use Aim. The dotted line is the straight path. Start the roll, lock power on the outward pass and release for hook. The center of the return pass is straight. Try Start R 6 and Aim R 2 for the right pocket. The compact rack and standing numbers identify the spare leave. The scorecard waits for earned bonuses.

The lane solver uses fixed steps, lateral bend, ball and pin mass, pin scatter and pin-to-pin impulse transfer in the deck plane. Pin tipping is a visual approximation. Replays interpolate the recorded ball path and pin tracks at 20 ms intervals. One turn includes all deliveries in a frame, including earned tenth-frame fills.

Scoring and split fixtures use [USBC scoring](https://bowl.com/keeping-score) and [split examples](https://images.bowl.com/bowl/media/legacy/internap/bowl/rules/pdfs/ScoreHowto.pdf).

## Two players

Use the top-left menu. Start Async for paired sealed turns or Live to take turns. Open the opponent link in a separate tab or browser on the same network. Each link grants control of one side. Reload the same tab to resume. For an invitation, keep the link to reopen the guest view. Fast Mode speeds up playback only. Skip is available immediately. Normal opponent playback ends on OK. The menu replays the latest revealed turn.

## Checks

```powershell
node --test dev/bowling/rules.test.mjs dev/throw-practice/store.test.mjs
node dev/bowling/browser.mjs
```

Run the browser check with the playtest server running on loopback and the existing Playwright dependencies and Edge available. It drives two isolated browser contexts and writes portrait captures under `test-results/bowling`. The SQLite playtest file in that ignored directory holds grants, versioned runs and delivery receipts. Keep it local. The game-specific impact effect was generated with Sound, trimmed and gain adjusted for the contact cue.

## Production boundary

`src/lib/bowling/rules.mjs` owns `bowling/1` for all three playtest paths. The local server accepts aim and meter times and computes outcomes. It trusts reported tap times and uses disposable grants. The playtest does not register a catalog entry, create a Supabase session or touch balances.

For production, bind the same rules to authenticated membership, validated timing, versioned admission and server revision checks. Arcade needs a private run and immutable nonfinancial leaderboard receipt. Use the shared Async sealed coordinator for publication, review checkpoints, turn notifications and expiry. Integrate Live through the canonical shell, dealer-game consent, pause and continuation. Reuse the profile audio settings and recovery owner.

As in Links, validated terminal scores must drive one settlement per dealer game and settlement key under a database lock. Validate UUIDs, stake and money mode. Commit the result in `game_results`, the balanced `settle_gameplay_chip_transfers` batch, post-transfer `session_player_snapshots` and terminal state together. Preserve ties, retries, zero-client recovery and Session Ended behavior. Admission stays closed until the Arcade and financial rollback, concurrency, recovery and device checks pass.
