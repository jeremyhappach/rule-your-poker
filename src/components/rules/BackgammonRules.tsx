import type {RuleRendererProps} from '@/lib/gameCatalog/types';

export default function BackgammonRules({mode}:RuleRendererProps) {
  return <article className="space-y-3">
    <h3>Backgammon</h3>
    <p>Move all 15 ivory checkers toward point 1 and bear them off first. Each player rolls one die to open. Ties reroll. The higher roll starts using both dice.</p>
    <p>Touch a gold point and then a green destination, or drag between them. Use each die separately, and use doubles four times. Play as many dice as possible. If only one works and either could be used, play the higher die. Undo is available until the final move sends your turn. Blocked rolls pass automatically.</p>
    <p>Two or more opposing checkers block a point. Landing on a lone checker sends it to the bar. Re-enter from the bar first. A 1 enters on point 24, a 6 on point 19.</p>
    <p>Once all your remaining checkers are on points 1–6, use an exact die to bear off. A larger die can take your farthest checker off.</p>
    <p>A single pays 1×. A gammon pays 2× if the loser has borne off none. It pays 3× for a backgammon if the loser also has a checker on the bar or in the winner’s home.</p>
    {mode==='multiplayer'&&<p>For solo testing, start a play-money table and use Add Bot to seat one opponent. The bot plays the same rules and can offer, take or drop a double.</p>}
    {mode==='async'?<p>Maximum loss is three stakes. There is no cube. Last Call comes after 48 hours. A 72-hour timeout costs one stake. The match pays the net result after all games finish.</p>:
      <p>Before rolling, offer a double if the cube is centered or yours. Taking gives you ownership of the doubled cube. Dropping loses at its previous value. The cube stops at 4×, so the maximum loss is 12 stakes.</p>}
  </article>;
}
