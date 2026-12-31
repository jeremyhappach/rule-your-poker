export default function DartsRules({version,mode}:{version?:string;mode?:string}){
  return <div className="space-y-3">
    <h3>How to play</h3>
    <p>Tap or drag on the board. The arrows move the sight 1 mm at a time.</p>
    {version!=='darts/1'?<>
      <p>Tap Start throw. When the gold marker reaches your sight, tap Lock Height. Your height stays marked in teal.</p>
      <p>Tap Lock Aim and Throw as the marker moves sideways. The dart lands at the crossing. You can tap the board for either lock.</p>
      {version==='darts/2'?<p>You can wait for another pass.</p>:
        <p>Each marker goes across and back once. Height starts at the bottom and aim starts on the left. Tap before the marker returns or the dart misses and counts as one throw.</p>}
    </>:<p>Start a throw and release in the center of the teal band. Early releases drift high and left. Late releases drift low and right.</p>}
    <p>Each visit lasts up to three darts. The narrow outer ring doubles a number. The narrow inner ring triples it. The outer bull scores 25 and the center scores 50.</p>
    <h3>What scores</h3>
    <h4>501 and 301</h4>
    <p>Reach zero on a double or the inner bull. Going below zero, leaving one or finishing on a single or triple ends the visit and restores the opening score.</p>
    <h4>Cricket</h4>
    <p>Mark 20 through 15 and bull three times each. Doubles count twice, triples three times and inner bull twice. Extra hits on closed numbers add points. Solo play ends when all seven are closed.</p>
    {mode==='async'||mode==='multiplayer'?<p>Two players alternate visits. Watch your opponent’s darts land and tap OK to clear the board. You have 72 hours per visit, including replay. A missed visit forfeits one stake. In Cricket, close all seven targets and at least match your opponent’s score. Extra hits only score while your opponent still has that target open.</p>:<p>Each format has its own leaderboard. Fewer darts are better. Leave with the back arrow to resume later, or abandon to switch formats.</p>}
  </div>;
}
