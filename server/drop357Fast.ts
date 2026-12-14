import { isUuid } from '../src/lib/run21/model.js';
import type { Rpc } from './delayed/adapter.js';
import { sealFastRound } from './delayed/triFast.js';

type Kind = 'async' | 'arcade';

// The authenticated handler supplies actor. The stored mode, game and actor
// determine access in SQL. Never project the private opening on a state read.
export async function drop357Journal(rpc: Rpc, actor: string, kind: Kind, body: Record<string, any>) {
  const field = kind === 'async' ? 'childId' : 'runId';
  const scope = kind === 'async' ? 'delayed' : 'arcade';
  const { op, roundId, actions } = body;
  const fields = ['game', 'op', field, 'roundId'];
  if (kind === 'arcade') fields.push('presentationVersion');
  if (op !== 'open') fields.push('actions');
  if (!isUuid(body[field] ?? '') || !isUuid(roundId ?? '') ||
      Object.keys(body).some(k => !fields.includes(k)) ||
      (op !== 'open' && (!Array.isArray(actions) || !actions.length || actions.length > 17)))
    throw Error(scope + ':invalid_journal');
  const value = await rpc('drop357_fast_round', {
    p_kind: kind, p_actor: actor, p_id: body[field], p_op: op, p_round: roundId,
    p_actions: actions ?? null,
  });
  return op === 'open' ? sealFastRound(value) : value;
}

export async function drop357State(rpc: Rpc, actor: string, kind: Kind, id: string, board: unknown) {
  const b = board as {phase?:string; roundId?:string} | null;
  return rpc('drop357_fast_round', {
    p_kind: kind, p_actor: actor, p_id: id, p_op: 'state',
    p_board: b?.phase === 'playing' ? b.roundId : null,
  });
}
