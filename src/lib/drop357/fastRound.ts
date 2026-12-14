import { IndexedActionJournal } from '../run21/durableAction';
import type { DropSnapshot } from './model';
import { scoreCompletedRow, verifiedLaneRules, type LaneRules } from './laneScore';

export type Move = { type: 'place' | 'pass' | 'carry'; items: number[] };
export type Envelope = { roundId: string; ack: number; key: string; iv: string; ciphertext: string };
export type Deal = {
  id: string;
  child: string;
  actor: string;
  deck: number[];
  board: DropSnapshot;
  rules: LaneRules;
};
type Log = { requestId: string; actions: Move[] };
export type Receipt = { roundId: string; actions: Move[]; acceptedAt: number; roundScore: number };
type Draft = { board: DropSnapshot; cursor: number; complete: boolean };
const bytes = (v: string) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0));
export const scope = (child: string, actor: string, id: string) =>
  ['drop357-fast/1', child, actor, id].join(':');
export const equalMoves = (a: Move[], b: Move[]) =>
  a.length === b.length &&
  a.every(
    (m, i) =>
      m.type === b[i].type &&
      m.items.length === b[i].items.length &&
      m.items.every((v, j) => v === b[i].items[j]),
  );
class RoundLog extends IndexedActionJournal<Log> {
  restore(key: string, id: string, accepted: Move[]) {
    return this.transaction(key, 'readwrite', (old, store) => {
      const local = old?.actions ?? [];
      const overlap = Math.min(local.length, accepted.length);
      if ((old && old.requestId !== id) || !equalMoves(local.slice(0, overlap), accepted.slice(0, overlap)))
        throw Error('Saved moves conflict with the verified round.');
      if (local.length >= accepted.length) return local;
      store.put({ requestId: id, actions: accepted }, key);
      return accepted;
    });
  }
  append(key: string, id: string, previous: Move[], move: Move) {
    return this.transaction(key, 'readwrite', (old, store) => {
      if ((old && old.requestId !== id) || !equalMoves(old?.actions ?? [], previous))
        throw Error('Saved moves changed in another tab. Reconnect to reload.');
      if (previous.length >= 17) throw Error('Round journal is full.');
      const log = { requestId: id, actions: [...previous, structuredClone(move)] };
      store.put(log, key);
      return log;
    });
  }
  acknowledge(key: string, receipt: Receipt) {
    return this.transaction(key, 'readwrite', (old, store) => {
      if (old?.requestId === receipt.roundId && equalMoves(old.actions, receipt.actions)) store.delete(key);
    });
  }
}
export const journal = new RoundLog();

export async function openRound(envelope: Envelope, child: string, actor: string, id: string) {
  if (envelope.roundId !== id) throw Error('Wrong round envelope.');
  const key = await crypto.subtle.importKey('raw', bytes(envelope.key), 'AES-GCM', false, ['decrypt']);
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes(envelope.iv), additionalData: new TextEncoder().encode(id) },
    key,
    bytes(envelope.ciphertext),
  );
  const { board: deal, actions } = JSON.parse(new TextDecoder().decode(plaintext)) as {
    board: Deal;
    actions: Move[];
  };
  if (
    !Array.isArray(actions) ||
    actions.length !== envelope.ack ||
    actions.length > 17 ||
    deal.id !== id ||
    deal.child !== child ||
    deal.actor !== actor ||
    deal.board.ruleset !== '357-drop/7' ||
    deal.deck.length !== 52 ||
    new Set(deal.deck).size !== 52 ||
    deal.deck.some((n) => !Number.isInteger(n) || n < 0 || n > 51) ||
    deal.board.current !== deal.deck[0] ||
    deal.board.placements !== 0
  )
    throw Error('Invalid round deal.');
  await verifiedLaneRules(deal.rules);
  return { deal, accepted: actions };
}
export async function openDeal(envelope: Envelope, child: string, actor: string, id: string) {
  return (await openRound(envelope, child, actor, id)).deal;
}
export const initialDraft = (deal: Deal): Draft => ({ board: deal.board, cursor: 1, complete: false });
export const closedRow = (before: Draft, after: Draft) =>
  [0, 1].some(i => !before.board.laneResults[i] && !!after.board.laneResults[i]);

/** Project each completed 3/5 row once from the pinned deal. SQL assigns all official awards. */
export function advance(deal: Deal, draft: Draft, move: Move): Draft {
  if (draft.complete || draft.board.phase !== 'playing') throw Error('Round already ended.');
  const board = structuredClone(draft.board),
    { items, type } = move;
  if (!Array.isArray(items) || items.some((v) => !Number.isInteger(v) || v < 0))
    throw Error('Invalid selection.');
  let cursor = draft.cursor;
  if (type === 'carry') {
    const [source, ...indices] = items;
    if (
      (source !== 0 && source !== 1) ||
      !board.laneResults[source] ||
      board.carryChoices?.[source] !== null ||
      indices.length !== source + 1 ||
      new Set(indices).size !== indices.length ||
      indices.some((i) => i >= board.lanes[source].length)
    )
      throw Error('Invalid carry.');
    const sorted = indices.sort((a, b) => a - b);
    board.carryChoices[source] = sorted;
    sorted.forEach((index, i) => {
      board.lanes[source + 1][i] = board.lanes[source][index];
    });
  } else {
    if (board.current === null || board.placements >= 12) throw Error('No card available.');
    if (type === 'pass') {
      if (items.length || board.passesLeft <= 0) throw Error('No pass available.');
      board.passesLeft--;
    } else if (type === 'place') {
      const [lane, slot] = items;
      if (items.length !== 2 || lane > 2 || slot < lane || board.lanes[lane]?.[slot] !== null)
        throw Error('Slot unavailable.');
      board.lanes[lane][slot] = board.current;
      board.placements++;
    } else throw Error('Unknown move.');
    board.current = board.placements === 12 ? null : deal.deck[cursor++];
    board.stockLeft = 52 - cursor;
  }
  for (const i of [0, 1]) {
    const cards = board.lanes[i];
    if (board.laneResults[i] || !cards.every((card): card is number => card !== null)) continue;
    board.laneResults[i] = { ...scoreCompletedRow(cards, deal.rules), completedAt: 0 };
  }
  board.score = (board.banked ?? 0) + board.laneResults.reduce((n, r) => n + (r?.score ?? 0), 0);
  return { board, cursor, complete: board.lanes.every((row) => row.every((c) => c !== null)) };
}
