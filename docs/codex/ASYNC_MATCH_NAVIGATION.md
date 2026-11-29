# Async match navigation — November 29, 2026

Jeremy approved implementation, read-only projection migration and publication.
Physical production smoke remains pending.

## Findings and correction

Match cards combined entry, direct turn shortcuts and result/finale links. A
single available turn bypassed Match Home; waiting matches had no primary CTA.
Every active, waiting, invited and completed card in the Async lobby now has
one **View This Match** CTA. It opens the selected ordinary match-home route
without starting a turn, playing results or acknowledging anything.

Existing completed/total progress, game mix, per-player availability, green
action highlighting and actionable sorting are retained. A pending match finale
has a status indicator rather than a lobby playback shortcut. Invitation response,
game actions and the gated match finale remain inside Match Home. Archived game
records and Run It Back remain reachable there; unrelated Live/balance history
surfaces keep their existing passive record links.

Game cards say **View Round Results** for eligible intermediate receipts and
**View Game Results** for completed games. **Take Turn**, **Resume Turn** and
**Play Next Round** remain explicit game actions behind the existing review gate.

## Counts and authority

The old pendingReviewCount converted all eligible sealed receipts to a boolean,
so three unread results in one game displayed as one. It now uses the server's
exact reviewCount for ordered rounds and retains legacy final-outcome semantics.
Private/sealed attempts are not counted before the server admits review.

The old lobby filtered both players through the viewer's round deadline.
Migration 20261129213254 adds opponentPlayableDeadline to delayed_home, using the
same existing deadline/nextDue and availability cap for the other UUID. Existing
authorization, output values, result concealment and underlying game functions
are unchanged. Both players are counted independently once per eligible game;
a viewer's expired clock cannot remove an opponent's available action.
Game-card timing uses the same projected deadline.

The actionable-match badge continues to use async_badge_snapshot unchanged:
result receipt totals and available games do not become additional match badges.

Installed live read for Hap (ordinary play had progressed since the badge report):

| Match | Hap turns | Opponent turns | Eligible unread results |
| --- | ---: | ---: | ---: |
| mcru81 simultaneous, 07a99491… | 5 | 0 | 2 |
| mcru81 legacy, 63280bd2… | 1 | 0 | 0 |
| Bobbalouie Chess, 0c2059c0… | 0 | 1 | 0 |
| TheOG legacy, 678aebe0… | 0 | 1 | 0 |

Hap's projected own counts equal the private attention owner; the match badge is 2.

## Qualification

- Candidate installed twice inside rollback, then installed-authority proof: PASS.
- Real participant homes equal the preimage except the additive field/server time;
  gameplay and acknowledgment rows remain unchanged by these reads.
- Existing complete badge proof also exercises legacy/sealed play, both money
  modes, winners/ties, replay/late replay, actual balanced financial postings,
  invitation responses, ordered ACKs, terminal/finale sequence and outsider guards.
- Synthetic asymmetric deadline and nextDue fixtures verify both viewer directions,
  the availability cap and untimed Chess. No synthetic rows or test pushes remain.
- 104 focused tests cover navigation, independent counts, hidden results, legacy
  semantics, score concealment, failed ACKs and existing automatic final handoff.
- Native Edge with isolated HTTP fixtures enters waiting, single/multiple action,
  review, finale, invitation and completed matches without mutation calls.
  Widths 320/390/430/1024 have no overflow and 44px CTA targets; screenshot reviewed.
- Security advisor findings unchanged. The full build passes 4,511 application
  tests, 241 harness tests, 46 release-tool tests, TypeScript, Vite and the
  90 MB gate (89,861,130 bytes). The final 62-test focused rerun includes the
  added independent-deadline regression; final TypeScript passes.

Reproduce SQL using node dev/async-combined/match-navigation-proof.mjs, or
--installed, then run the generated BEGIN/ROLLBACK file. No global push claimant
or sender is used. Browser runner: dev/async-combined/match-navigation-browser.mjs.
Receipt: evidence/async-match-navigation-20261129.json.

## Preserve and smoke

No existing gameplay, result acknowledgment, ownership, settlement or match
progression was repaired. No game rules, financial formulas, review/ACK RPCs,
push payloads, background badge handling or notification tap routes changed.

After publication, reopen the PWA. Enter a waiting match and an actionable match
using View This Match; both must show Match Home first. Start/review only from an
individual game card, check Round versus Game terminology, return to the lobby
and confirm counters/highlights reconcile. Repeat with invitation and completed
cards; verify saved records remain reachable. Normal last-game ACK must retain
the existing match finale and completion sequence.

Release checkpoint: async-match-navigation-20261129. Hosted verification and
physical iPhone smoke are tracked separately from local qualification.
