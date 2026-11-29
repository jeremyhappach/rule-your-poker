# Authoritative Async match badges — November 29, 2026

Jeremy approved the complete correction, migration and publication. Physical
iPhone Home Screen acceptance remains owner smoke.

## Confirmed cause and preserved production state

The installed icon helper counted child games; the tab independently counted
matches. Hap's snapshot returned four: three playable children in simultaneous
match 07a99491-ee68-455b-9ece-83f0647c9e65 and one in legacy match
63280bd2-8406-4bf4-b4ac-1cf1bd675fd9. The Bobbalouie and TheOG matches were waiting.
The corrected projection returns two against those exact rows.

The old helper also excluded invitations and eligible nonterminal round reviews.
The original app-badge document describes that superseded counting contract.
No historical result, ACK, ownership, gameplay, progression or financial record
is changed. Candidate comparison hashes proved gameplay and ACK rows unchanged.

## Owners

Private invoker helper `async_match_attention(who,parent)` reads authoritative
match, child, review and current settlement projections. It returns one row per
match with recipient invitation, eligible turn and result receipt keys.
Existing sealed/Five Alive eligibility, private-result embargoes, per-viewer
deadlines, untimed Chess, holds and removals remain enforced. Legacy turn-review
history does not create a new result action; current legal turns and final
outcomes remain its existing attention owners.

`async_badge_snapshot` counts qualifying parent rows once and labels snapshots
`actionable-matches/1`. Both `delayed_lobby` and `async_push_authorize` use it.
`AsyncActivityProvider` now exposes that count directly to both tab surfaces
and the existing app-badge bridge. It rejects invalid/regressive snapshots.
Successful commands/ACKs, Realtime, route returns, launch, visibility, focus,
pageshow, online and worker activation refresh the existing authoritative read.
There is no polling or local decrement. Crimson nonzero styling is unchanged.

The worker serializes foreground/push writes and retains the newest account-bound
snapshot. Obsolete counting formats, older snapshots, conflicting equal versions,
wrong bindings and expired payloads cannot overwrite it. Zero clears the native
badge and removes the tab counter; failed reads retain the last confirmed value.

Push episodes now track current result receipt keys, initialized without sending
historical alerts. Fresh results enqueue deduplicated visible notifications through
the existing per-match opt-in, quiet-hour, foreground, lease and authorization
guards. Simultaneous new turn/result work uses the existing turn notification.
Result payloads retain the recognized `turn` transport kind with an
`activity: result` discriminator so old installed workers still display a visible
notification during rollout. New workers say “Async results ready”.

## Qualification and release

Migration `20261129194502_async_actionable_match_badges` is installed.
Candidate installation twice and installed-authority rollback proofs pass:

- three available games/one match; four available games/two matches;
- four active matches exclusively waiting on opponents/zero;
- available turns plus unread results/one; result-only waiting/one;
- invitations, accept/decline, round submissions, result ACKs and finale zero;
- legacy and simultaneous rules; winner/tie financial preservation in both modes;
- duplicate/late outcome and ACK replay; outsider/private-helper isolation;
- real result-only push authorization, dedupe, opt-out, quiet hours and stale ACK;
- zero retained synthetic subscriptions and no real push dispatch.

Reproduce with `node dev/web-push/match-attention-proof.mjs` (or `--installed`)
and run the generated SQL, including its BEGIN/ROLLBACK. Never run the global
push claim/sender for qualification.

All 56 push tests and eight focused application tests pass. Native Edge exercised
the real provider, HTTP transport, service worker, Cache Storage and Badging API
with isolated authenticated fixtures: tab and badge 2 → 1 → 0, failure preservation
and launch recovery to 2. It is not an APNs delivery or physical iPhone test.
The service-worker tests exercise result push handling with no open app client.
The full release build passes TypeScript, 4,491 application tests, 241 harness
tests, 46 release-tool tests, Vite and the 90 MB gate (89,860,829 bytes).
Security-advisor findings are unchanged. The installed Hap read still returns
two with identical gameplay/ACK hashes; no synthetic subscription remains.
See [verification receipt](evidence/async-match-badge-count-20261129.json).
Implementation commit: `0aa299cd3`. Checkpoint:
`async-actionable-match-badges-20261129`.

Push delivery remains subject to system permissions, opt-in, quiet hours and
network delivery. A closed second device cannot receive a silent badge-only ACK
update; the next eligible visible push or foreground read reconciles it.

## Owner smoke

Reopen the installed iPhone PWA to update its worker. For the preserved Hap state,
confirm Async (2) and icon 2. Submit/review through ordinary gameplay and confirm
the last obligation clears both indicators. With the PWA closed and notifications
enabled, receive an opponent turn or result notification and verify the badge.
Confirm waiting-only matches never contribute and nonzero Async text is crimson.
