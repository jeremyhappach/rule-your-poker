import {Link} from 'react-router-dom';
import {matchGameMix} from '@/lib/delayed/lobbyPresentation';
import {displayGame} from '@/lib/delayed/gameDisplay';
import {FrolfMark} from '@/components/frolf/FrolfMark';
import {GameArtwork} from '@/components/midnight/GameArtwork';
import {AsyncHistory} from '@/components/delayed/AsyncHistory';
import {MatchActionSummary} from '@/components/delayed/MatchActionSummary';
import {Tabs,TabsList,TabsTrigger,TabsContent} from '@/components/ui/tabs';
import {AsyncSessionName} from '@/components/delayed/AsyncSessionName';
import {AsyncActivityProvider,useAsyncActivity} from '@/components/delayed/AsyncActivity';

export function MatchList({userId}:{userId:string}){
 const activity=useAsyncActivity();
 return activity?<MatchListContent userId={userId}/>:<AsyncActivityProvider userId={userId}><MatchListContent userId={userId}/></AsyncActivityProvider>;
}
function MatchListContent({userId}:{userId:string}){
 const activity=useAsyncActivity()!;
 const {matches,refresh}=activity;
 const loaded=activity.userId===userId&&activity.loaded;
 const error=activity.userId===userId?activity.error:'';
 return <div className="space-y-4"><Link className="midnight-create" to="/delayed/new">New Match</Link><Tabs defaultValue="active"><TabsList className="grid grid-cols-2"><TabsTrigger value="active">Active{loaded&&' ('+matches.length+')'}</TabsTrigger><TabsTrigger value="completed">Completed</TabsTrigger></TabsList><TabsContent value="active">
  {error&&<p role="alert">{error} <button onClick={refresh}>Retry</button></p>}{!loaded&&!error&&<p role="status">Loading matches…</p>}
  {loaded&&!error&&!matches.length&&<p>No active async matches.</p>}
  <ul className="delayed-lineup">{(loaded?matches:[]).map(status=>{const {home:row,opponent,own,other,invitation,accepts,actionable}=status;return <li className="midnight-match" key={row.id} data-match-id={row.id} data-turn={actionable?'own':'opponent'} data-acceptance={invitation?(accepts?'own':'opponent'):undefined}>
   {row.lineup[0]&&displayGame(row.lineup[0])==='frolf'?<span className="midnight-art"><FrolfMark/></span>:<GameArtwork game={row.lineup[0]?.game??'holm-game'}/>}
   <Link className="delayed-card-link" to={'/delayed/'+row.id}><strong><AsyncSessionName realMoney={row.realMoney}>vs. {opponent}</AsyncSessionName></strong></Link>
   <p>{!status.hideProgress&&<>{!invitation&&<>{row.status} · </>}{row.completed}/{row.lineup.length} complete · </>}{row.realMoney?'Real money':'Play money'}</p>
   <p className="delayed-game-mix" aria-label="Match game mix">{matchGameMix(row.lineup)}</p>
   {invitation?<strong className="midnight-pending">Pending acceptance</strong>:
    row.held?<strong>On hold</strong>:status.takeTurn?<strong>Take Turn</strong>:
    row.status==='active'&&<strong>Turns - You: {own}, {opponent}: {other}</strong>}
   <MatchActionSummary status={status} activeList/>
   </li>;})}</ul>
  <Link to="/?sessions=completed">Live session archive</Link></TabsContent><TabsContent value="completed"><AsyncHistory profileId={userId} showGameMix/></TabsContent></Tabs></div>;
}
