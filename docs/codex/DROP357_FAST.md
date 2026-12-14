# 357 Drop Fast and gameplay polish

The game-level choice at **My … → Defaults → Other → 357 Drop** starts on
**Server-Enforced**. Only enabled administrators may read or change it. An
Async child captures the setting when the invitation is created. A fresh Arcade
run captures it on insert. A new rematch reads the current choice. Both Async
money settings share the same choice. Existing games without a capture stay
Server-Enforced. Old clients must refresh before playing a newly created Fast
round. There is no setup override or live-dealer admission.

The application routes use the authenticated player from Async or Arcade.
Only the application service may call the journal RPC. The server encrypts
the player's original round and accepted prefix using the Tri-Towers envelope
routine. **A player who controls their device can inspect future cards in Fast.**
Encryption does not prevent lookahead. Leave the default on Server-Enforced
when future-card secrecy is required.

## Recovery and authority

- The browser persists moves before painting them. The carry gesture commits
  on the last valid drop. A staged 5s carry can be undone before that drop.
- A completed 3s or 5s row sends an ordered prefix in the background. A later
  checkpoint or final submission can cover missing earlier sends. The database
  rejects changed prefixes, late extensions, ineligible identities and attempts
  to mix a per-move command into Fast play.
- Under the game locks, canonical SQL replays the new suffix and commits the
  board and receipt together. Only an accepted board can earn timeout credit.
  Reload combines verified moves with any compatible IndexedDB tail. A device
  change can recover only accepted moves. The server sets all official scores.
- The same 357-drop/7 deal, score, bonus, deadline, settlement, solo leaderboard
  and review owners remain in use. The viewer's own cards stay visible during
  award playback. The compact header keeps the disclosed opponent total.
  Opponent review counts only the saved opponent contribution.

## Release and rollback

Apply only `20261214201950_drop357_fast_rounds.sql` after checking the two
guarded step definitions and the release proofs. This adds private game
captures and journals, the restricted RPCs and legacy-command guards. It
does not backfill sessions or change existing stakes. Verify the initial setting
and permissions before publishing the matching application. Keep the original
mode on existing games. To stop new Fast admission use Server-Enforced. Keep
the journal service available until admitted rounds have settled. Do not drop
stored rounds or revert to a client without Fast support while Fast games exist.

## Local evidence on December 14

The two step definitions, active 357 scoring functions, sealed commit,
Arcade commit, financial finalizer and canonical transfer journal triggers
were compared with the production catalog. The loopback template has
simplified identity checks and omits unrelated game, push, account-history
and owner-close guards. The production account checks remain in place. The
migration checks both step definitions before changing them. It contains no
changes to finance, account permissions outside 357 or clocks.

Rollback checks passed with the candidate and installed definitions in
disposable clones. Twelve worker cases across both modes and both money
settings matched the same winners and ties. The test deal kept 0, 372 or
2,722 points depending on the last accepted row. Requests blocked across
the normal deadline failed in both money settings and Arcade. Play Round 1
passed in Fast and Server-Enforced in both synthetic money settings.

[Local qualification and commands](../../dev/drop357/fast/README.md)

After publication, verify the admin default without changing it, observe a
fresh Server-Enforced round in Arcade and through Play Round 1, drag each carry,
undo the first staged card, rejoin, and compare the final awards with the
saved result. Physical-device play and authenticated owner smoke remain manual.
