import { useEffect, type ComponentProps } from 'react';
import { Drop357Board as Board } from './Drop357Board';
import { LocalBoard } from '../delayed/Drop357FastBoard';
import { journal, scope, type Receipt } from '@/lib/drop357/fastRound';

export function Drop357Board(props: ComponentProps<typeof Board>) {
  const { game, userId } = props;
  const board = game.snapshot as NonNullable<typeof game.snapshot> & {
    fastRound?: string;
    verifiedRounds?: Receipt[];
  };
  useEffect(() => {
    // A state read can confirm a committed final even when its original reply was lost.
    for (const receipt of board.verifiedRounds ?? []) {
      void journal.acknowledge(scope(board.id, userId, receipt.roundId), receipt).catch(() => {});
    }
  }, [userId, board.id, board.verifiedRounds]);

  if (!board.fastRound) return <Board {...props} />;
  return <LocalBoard key={board.fastRound} endpoint="arcade"
    id={board.id} roundId={board.fastRound} revision={board.revision} board={board} userId={userId}
    now={game.now} canAct={game.ready && !game.pending} error={game.error} reconnect={game.reconnect}
    renderBoard={view => <Board {...props} interactive={view.canAct} game={{
      ...game, snapshot:view.board, cue:view.cue ?? null, error:view.error ?? '', reconnect:view.reconnect ?? game.reconnect,
      act(type, items=[], revision) {
        if (type === 'abandon') return game.act(type, items, revision);
        if (view.canAct && (revision === undefined || revision === board.revision)) void view.onIntent?.({type,items});
      },
    }} />} />;
}
