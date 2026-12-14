import type {GameplayOpponent} from '@/lib/canonicalShell/CompactGameplayHeader';
import type {Home} from './client';

/** Keep the score and disclosure metadata in the same viewer-scoped response. */
export function gameplayOpponent(home:Home,childId:string,userId:string):GameplayOpponent|undefined {
  if (!home.players.some(player=>player.id===userId)) return;
  const opponent=home.players.find(player=>player.id!==userId);
  if (!opponent) return;
  const child=home.lineup.find(game=>game.id===childId);
  const total=child?.scores?.[opponent.id];
  const pending=child?.pendingResults?.[opponent.id];
  const completed=child?.completedRounds?.[opponent.id];
  const sealed=(pending??0)>0;
  // Personal bonus attempts can contribute to the completed count without
  // counting toward the competitive score. Use regular rounds to prove zero.
  const reviewed=completed!==undefined&&pending!==undefined
    &&Math.min(completed,child?.regularRounds??completed)>pending;
  return {
    name:opponent.name,
    total:typeof total==='number'&&Number.isFinite(total)&&(total!==0||reviewed)?total:undefined,
    sealed,
  };
}
