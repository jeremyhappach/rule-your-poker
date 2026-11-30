# Async match attention push latch — November 30, 2026

Jeremy approved implementation, migration, validation and publication. Physical
iPhone delivery and owner smoke remain acceptance truth.

## Confirmed cause

Production match `3dddc5b1-bef1-43fb-903b-3e1adeaec4b4` recorded a Hap turn
delivery at 20:14 UTC and four result deliveries at 20:22, 20:25, 20:28 and
20:32 UTC. The November 29 result path emitted an event for each fresh result,
independently of the earlier turn cycle. Last Call and the admin restoration
override could also generate gameplay pushes outside that cycle.

## Correction and preservation

`private.push_sync` now reads the same `async_match_attention` projection as
`delayed_lobby` and `async_badge_snapshot`. Existing locked
`push_episodes(match_id,user_id)` rows persist `attention_active` and
`attention_epoch`. Only false → true emits one `attention` event and queues
currently opted-in devices in the same transaction. Partial play, result ACKs,
finale handoff, newly available rounds and optional bonuses retain the cycle.
Only an authoritative empty state rearms it. Invitations retain their own event,
preferences and wording; accepting an invitation does not duplicate its existing
attention cycle.

Claim/authorization uses the current epoch plus current authoritative attention.
Old cycles, legacy turn/result/Last Call events, and cleared work cannot dispatch.
The existing unique event/delivery keys, leases, receipts, quiet hours,
account/device bindings, foreground suppression and deep links remain.
Admin restoration retains identical gameplay/financial code and calls only
the shared notification owner; its forced-event block is removed.

The transport retains its older-worker-compatible `turn` kind, with
`activity: match`. Updated workers display **Async match ready** and
“Your async match with <opponent> requires your attention.” Rebinding the same
account/device on app refresh preserves retry receipts; new account/binding
changes still clear them. Existing transport retries remain silent.

No gameplay, result/ACK history, deadlines, scores, stakes, balances or
settlement rules change. Game-level counts are not collapsed.

## Migration and qualification

Migration **20261130210807_async_match_attention_push_latch** is installed.
It takes the existing recovery/admission advisory lock before the match lock,
silently baselines all existing participant/match episodes once, and retires
only pending/sending legacy gameplay deliveries. Invitations, table alerts,
registration alerts and sent history are preserved. Reapplication neither
baselines again nor emits historical alerts.

Candidate and installed rollback proofs pass:
- five separate opponent round completions → one event; five turns/five results;
- mixed actions and partial clearing retain one cycle;
- final outstanding ACK → zero, later work → one new cycle;
- independent matches and stale/duplicate/late replay isolation;
- result-only, completed-game and match-finale attention;
- 36 completed-bonus cases across Tri-Towers, Quintzee and Boxdrop, both winners,
  both money modes, Play/completion, Skip, expiry and ACK/replay;
- authoritative lobby/green-card, tab, icon/push badge and latch parity;
- opt-out, quiet deferral, foreground suppression and private-helper privileges;
- actual canonical finance/settlement regressions in the retained bonus proof;
- silent baseline/idempotence, unchanged gameplay and unrelated deliveries.

Generate with `node dev/web-push/attention-cycle-proof.mjs` or `--installed`;
execute its complete generated BEGIN/ROLLBACK SQL. No global sender or claim
sweep runs against production fixtures. Initial proof attempts rolled back on
a statement timeout and a migration/recovery lock-order conflict; the final
harness isolates bonus cases with savepoints and the migration uses canonical
lock order. No failed attempt was installed.

`node dev/web-push/attention-cycle-races.mjs` passes against a disposable local
sealed-rule clone: two independent connections complete five actual rounds,
producing one event/queued delivery; ten concurrent synchronizations produce
none further. The clone is removed. Its older admission wrapper requires initializing the new, unplayed fixture
through the canonical sealed initializer;
hosted rollback proofs cover current production admission and security.
No real push provider is called by qualification.

After installation, Hap's current five turns and five results remain under
one active, silently baselined cycle. Obsolete queued gameplay deliveries: zero.
Retained synthetic push subscriptions: zero. Security-advisor findings unchanged.

Push worker/transport suite: 57 passing tests, including restart/refresh/dismissal
retry suppression, generic content, navigation and badge preservation.
Full production build passes TypeScript, 4,539 application tests, 241 harness
tests, 46 release-tool tests, Vite and the 90 MB size gate. Exact-commit publication
is recorded in the delivery report and local qualification artifacts.

## Owner smoke

Reopen the installed PWA once to update its worker (this does not clear the
server latch). With preferences enabled and outside quiet hours, clear all
attention in a test match, background the app, and create several opponent
actions: expect one generic alert. Clear only some and add more: no alert.
Clear everything and create new work: one new alert. Repeat with another match
and with completed results/bonuses. Confirm exact game counts and shared badge.
Checkpoint: `async-match-attention-push-20261130`.

