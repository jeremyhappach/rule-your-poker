import type {RuleRendererProps} from '@/lib/gameCatalog/types';

export default function StickRules({solo,mode}:RuleRendererProps){
 return <section className="space-y-3">
  <h2>How to play</h2>
  <p>Each shot starts in Explore. Pinch or use + and − to zoom, drag to pan and tap the expand icon to see the full table. Shoot locks the current view. Switch freely without losing your setup.</p>
  <p>In Shoot, drag the felt to aim. The ring shows first contact. Tap English and move the red dot up for follow, down for draw or sideways for spin. Pull back along the cue or its power strip. Release to shoot.</p>
  {solo?<p>Practice as long as you like. Use Practice to rerack, reset the cue ball or place it anywhere clear. A scratch returns the cue ball. Sinking the 8 leaves the table open for more shots.</p>:<>
   <p>Break from behind the head string. Pocket a ball or drive four different object balls to rails. The table stays open. An illegal break gives the incoming player a choice of accepting or reracking. On an 8-ball break, spot the 8 or rerack. The opponent chooses after a scratch.</p>
   <p>Call a ball and pocket before every other shot. If the ball clips the jaws of that pocket on the way in, the call still counts. For a bank, tap Add route and select the rails in order. For a kick or combination, choose Start at cue and tap each rail and ball in order, including the called ball. For a carom, tap Off and the contact ball. Tap Confirm call to aim and shoot. A different route misses the call. Incidental balls stay down.</p>
  </>}
  <h2>What scores</h2>
  {solo?<p>No stakes, opponent, clock, fouls or score. This table is yours.</p>:<>
   <p>Your first legal called pot after the break assigns solids or stripes. Make your call to continue. A miss passes play. Hit your group first, then pocket a ball or reach a cushion. While open, hit either group first. If one group has already disappeared on an open table, you may claim it by calling the 8. Scratching, missing contact or hitting the wrong ball gives ball in hand.</p>
   <p>Clear your group before calling the 8. Sink it legally to win one stake. Pocketing it early, on a foul or by a wrong pocket or route loses the rack. Scratching without sinking it gives ball in hand.</p>
   <p>Each turn has 72 hours. An unfinished turn forfeits the game at expiry. {mode==='async'?'Play all earned shots. Your turn sends automatically when it ends. Tap Back to Lobby or wait five seconds. Watch the entire opponent turn before shooting. The match settles once all games finish.':'The host can pause. Leaving does not pause the table.'}</p>
  </>}
 </section>;
}
