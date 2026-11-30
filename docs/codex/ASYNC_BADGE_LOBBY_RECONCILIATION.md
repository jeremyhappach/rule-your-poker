# Async badge / lobby reconciliation — November 30, 2026

Jeremy approved implementation, the read-only projection migration, validation,
and publication. Physical iPhone acceptance remains owner smoke.

## Exact cause

Hap's count of one came from settled match
`07a99491-ee68-455b-9ece-83f0647c9e65` against mcru81, game #4, Tri-Towers
`113f2ec8-4d18-43ee-9b6f-9a4c758ae90d`. The optional bonus choice was pending.
The game result and finale were already acknowledged; no unread result or invite
contributed. The three active matches in the screenshot were waiting on opponents.

`private.async_match_attention` correctly retained the winner's optional bonus.
`public.delayed_lobby` independently excluded settled matches after results/finale
ACKs. The client also excluded terminal games and settled bonus-only matches.
History had an entry but no pending-action indicator. No customer state was repaired.

## Correction and preservation

Migration `20261130182328_async_lobby_attention_reconciliation` materializes the
existing attention helper once. Its rows determine lobby membership, the badge,
and each viewer's invitation, turn-child IDs, eligible review count and finale.
The existing private helper still owns eligibility and push counts. Only the
participant's permitted action summary is exposed; no hidden game state is added.

The client uses that summary for counts, highlighting and settled-match retention.
The same bonus/result summary appears on Active and Completed cards. Match Home
sorts eligible bonuses first and suppresses expired/held bonus entry. Every match
keeps View This Match; turn and review controls remain on individual game cards.
Successful actions/ACKs, route return, Realtime, deadlines and refresh use existing
reconciliation. No local decrement, new polling, rules, financial or ACK changes.
Account/snapshot version guards, opponent deadlines and private reviews remain intact.

Shared consumers reviewed: AsyncActivityProvider (both tab surfaces and app badge),
MatchList, AsyncHistory (lobby versus passive account/history), Match Home sorting,
and all supported child types. Bonus proof covers Tri-Towers, Quintzee and Boxdrop.

## Qualification

Candidate installation twice and installed-authority rollback passed the existing match-badge proof
plus 36 bonus cases: both winners, both money modes, three bonus games, and
Play/completion, Skip and expiry. Real-participant list/count parity, invitations,
waiting-only zero, result/finale ACKs, duplicate/late replay, outsider isolation,
canonical chips, snapshots, balanced ledger and account postings are asserted.
No global push sender or claimant is run. Fixtures roll back completely.

The post-install authenticated Hap read returns the previously missing completed
match with exactly one Tri-Towers turn-child ID and zero review/finale obligations.
Ordinary gameplay progressed during implementation: Bobbalouie's Chess game also
became Hap's turn, so the current authoritative badge is two. Both counted matches
are present in the same lobby response. No automatic action was taken for Hap.
Security review retains the existing participant-checked SECURITY DEFINER RPC and
unchanged grants; its existing signed-in-execution advisory remains intentional.

The combined proof resets the push fixture's immediate constraint mode to the
normal deferred mode before bonus settlement. This keeps actual financial triggers
enabled and does not relax any assertion. Reproduce:
`node dev/async-combined/lobby-attention-proof.mjs` (or `--installed`) and execute
the generated BEGIN/ROLLBACK SQL in `qualification.local/lobby-attention/`.

Native Edge exercises actual provider, tab, lobby, Completed and Match Home with
isolated HTTP responses at widths 320, 390, 430 and 1024. It verifies the pending
bonus, navigation to its game, count 1 → 0 after a committed completion snapshot,
and zero after reload, with no overflow or browser errors. Actual command outcomes
are proved separately in SQL; browser fixtures do not mutate production games.
Runner: `node dev/async-combined/lobby-attention-browser.mjs`.

The full release build passes TypeScript, 4,539 application tests, 241 harness
tests, release tooling, Vite and the 90 MB gate. Final focused coverage passes
53 tests, including a response arriving after its action deadline. Native browser
evidence is in `qualification.local/lobby-attention/browser.json`; the production
commit/deployment identity is recorded in the delivery report. The unrelated
dirty Golf and main worktrees are preserved; publication uses a clean release clone.

Owner smoke: reopen the PWA, enter the highlighted completed mcru81 match
through View This Match, then use the Tri-Towers bonus control to Play or Skip.
After normal completion and any newly eligible review, return and refresh; with
no remaining action, Async must have neither a count nor crimson highlighting.
