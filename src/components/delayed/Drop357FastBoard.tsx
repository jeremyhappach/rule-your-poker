import {PauseDetail} from '@/lib/canonicalShell/GameplayPause';
import {arcadeRequest} from '@/lib/arcade/client';
import {delayedRequest, DelayedRequestError} from '@/lib/delayed/client';
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Drop357TurnBoard as EnforcedBoard } from './Drop357TurnBoard';
import {
  advance,
  closedRow,
  equalMoves,
  initialDraft,
  journal,
  openRound,
  scope,
  type Deal,
  type Envelope,
  type Move,
  type Receipt,
} from '@/lib/drop357/fastRound';

type Props = ComponentProps<typeof EnforcedBoard>;
type Session = { deal: Deal; draft: ReturnType<typeof initialDraft>; moves: Move[]; cue?: Props['cue'] };
class Rejected extends Error {}
async function request<T>(endpoint: string, op: string, body: Record<string, unknown>): Promise<T> {
  const { child, ...payload } = body;
  const params = { game: '357-drop', op, ...payload };
  try {
    return endpoint === 'arcade'
      ? await arcadeRequest<T>({ ...params, runId: child })
      : await delayedRequest<T>({ ...params, childId: child });
  } catch (error) {
    if ((error instanceof DelayedRequestError && error.status === 409) ||
        (error as {definitive?:boolean})?.definitive)
      throw new Rejected('Unable to verify the round. Reconnect to restore it.');
    throw error;
  }
}
export function Drop357TurnBoard(props: Props) {
  const roundId = (props.board as Props['board'] & { fastRound?: string }).fastRound;
  const identity = scope(props.id, props.userId, props.board.roundId);
  const lastLocalRound = useRef<string | null>(null);
  if (roundId && !props.replay) lastLocalRound.current = identity;
  return !roundId || props.replay ? (
    <EnforcedBoard {...props} continuedFromPlay={lastLocalRound.current === identity} />
  ) : (
    <LocalBoard key={roundId} {...props} roundId={roundId} />
  );
}

export function LocalBoard(props: Props & {
  roundId: string;
  endpoint?: string;
  renderBoard?: (view: Props) => ReactNode;
}) {
  const endpoint = props.endpoint ?? 'async';
  const { id: child, userId: actor, roundId } = props,
    key = scope(child, actor, roundId);
  const current = useRef<Session | null>(null),
    busy = useRef(false),
    [view, setView] = useState<Session | null>(null);
  const [error, setError] = useState(''),
    [saving, setSaving] = useState(false),
    [epoch, retry] = useState(0);
  const alive = useRef(false),
    reconnect = useRef(props.reconnect);
  reconnect.current = props.reconnect;
  // A newer prefix (including finish) supersedes a pending send immediately.
  // Replies never drive presentation or remove moves from the durable journal.
  const pending = useRef<Move[] | null>(null);
  const checkpoint = useCallback(async function send(actions: Move[], retryOnce = true) {
    pending.current = actions;
    try {
      const reply = await request<{ roundId: string; ack: number }>(endpoint, 'checkpoint', {
        child, roundId, actions,
      });
      if (!alive.current || pending.current !== actions) return;
      if (reply.roundId !== roundId || reply.ack !== actions.length)
        throw new Rejected('Checkpoint changed. Reconnect to reload.');
      pending.current = null;
    } catch (e) {
      if (!alive.current || pending.current !== actions) return;
      if (e instanceof Rejected) {
        setError(String(e));
        reconnect.current?.();
      } else if (retryOnce && navigator.onLine) {
        void send(actions, false);
      }
    }
  }, [child, roundId, endpoint]);
  const submit = useCallback(
    async (session: Session) => {
      pending.current = null;
      const receipt = await request<Receipt>(endpoint, 'finish', { child, roundId, actions: session.moves });
      if (receipt.roundId !== roundId || !equalMoves(receipt.actions, session.moves))
        throw Error('Round receipt mismatch.');
      await journal.acknowledge(key, receipt);
      if (alive.current) reconnect.current?.();
    },
    [child, roundId, key, endpoint],
  );
  useEffect(() => {
    let mounted = true;
    alive.current = true;
    async function restore() {
      setError('');
      setSaving(true);
      busy.current = true;
      try {
        const envelope = await request<Envelope>(endpoint, 'open', { child, roundId });
        const { deal, accepted } = await openRound(envelope, child, actor, roundId);
        if (!mounted) return;
        const moves = await journal.restore(key, roundId, accepted);
        let draft = initialDraft(deal), boundary = 0;
        for (const [i, move] of moves.entries()) {
          const before = draft;
          draft = advance(deal, draft, move);
          if (closedRow(before, draft)) boundary = i + 1;
        }
        if (!mounted) return;
        const session = { deal, draft, moves };
        current.current = session;
        setView(session);
        if (draft.complete) await submit(session);
        else if (boundary > accepted.length) void checkpoint(moves.slice(0, boundary));
      } catch (e) {
        if (mounted) setError(String(e));
      } finally {
        if (mounted) {
          busy.current = false;
          setSaving(false);
        }
      }
    }
    void restore();
    return () => {
      mounted = false;
      alive.current = false;
      pending.current = null;
    };
  }, [child, actor, roundId, key, submit, checkpoint, epoch, endpoint]);
  const recover = () => {
    if (busy.current) return;
    const session = current.current;
    if (!session?.draft.complete) {
      reconnect.current?.();
      retry((n) => n + 1);
      return;
    }
    busy.current = true;
    setSaving(true);
    setError('');
    void submit(session)
      .catch((e) => {
        if (alive.current) {
          setError(String(e));
          reconnect.current?.();
        }
      })
      .finally(() => {
        busy.current = false;
        if (alive.current) setSaving(false);
      });
  };
  useEffect(() => {
    const online = () => {
      if (error) recover();
      else if (pending.current) void checkpoint(pending.current);
    };
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, [error, checkpoint]);
  async function act(intent: Record<string, unknown>) {
    const session = current.current;
    if (
      !session ||
      busy.current ||
      error ||
      !props.canAct ||
      props.now >= session.draft.board.deadline ||
      session.draft.complete
    )
      return;
    busy.current = true;
    setSaving(true);
    try {
      const move = { type: intent.type, items: intent.items } as Move;
      const draft = advance(session.deal, session.draft, move);
      const log = await journal.append(key, roundId, session.moves, move);
      if (!alive.current) return;
      // Only a fresh append carries audio into the painted board. A restored
      // prefix, checkpoint or finish receipt must never replay those moves.
      const next: Session = {
        deal: session.deal, draft, moves: log.actions,
        cue: { requestId: key + ':' + log.actions.length, roundId: draft.board.roundId,
          revision: props.revision, intent: move },
      };
      current.current = next;
      setView(next);
      if (draft.complete) await submit(next);
      else if (closedRow(session.draft, draft)) void checkpoint(next.moves);
    } catch (e) {
      if (alive.current) setError(String(e));
    } finally {
      if (alive.current) {
        busy.current = false;
        setSaving(false);
      }
    }
  }
  const projected = {
    ...props,
    board: view ? { ...props.board, ...view.draft.board } : props.board,
    cue: view?.cue ?? null,
    canAct: !!view && !error && !saving && !view.draft.complete && props.canAct,
    error: error || props.error,
    reconnect: recover,
    onIntent: act,
  };
  return (
    <PauseDetail disabled={!projected.canAct} detail={{id:roundId,moves:view?.moves??[]}}>
      {props.renderBoard ? props.renderBoard(projected) : <EnforcedBoard {...projected} />}
      {view?.draft.complete && !error && <div role="status">Verifying round…</div>}
    </PauseDetail>
  );
}
