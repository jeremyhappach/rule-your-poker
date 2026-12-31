import {lazy,Suspense} from 'react';
import StickRules from '../rules/StickRules';
const StickBoard=lazy(()=>import('../stick/Stick').then(m=>({default:m.StickBoard})));
import {DartsBoard} from '../darts/DartsMatch';
import DartsRules from '../rules/DartsRules';
import {useEffect,useMemo,useRef,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import type {ShellTabId} from '@/lib/canonicalShell/ShellTabBar';
import {usePresentationPlayerChipBalance} from '@/lib/canonicalShell/ChipTransportProvider';
import {useAnnouncements} from '@/lib/canonicalShell/announcements';
import {celebrateCanonicalWinner} from '@/lib/canonicalShell/winnerCelebration';
import {useMegaFinancial} from '@/components/megaCardGolf/useMegaFinancial';
import {useGameChatContext} from '@/hooks/GameChatContext';
import {MobileChatPanel} from '@/components/MobileChatPanel';
import LinksRules from '@/components/rules/LinksRules';
import {BRADLEY} from '@/lib/frolf/identity.mjs';
import {FrolfSurface} from '../frolf/FrolfSurface';
import {CourseSurface,type LiveBoard} from './GolfArcade';

type Props={stick?:boolean;darts?:boolean;dealerGameId:string;userId:string;activeTab:ShellTabId;setActiveTab:(tab:ShellTabId)=>void;
 liveEntry?:boolean;sessionEnded:boolean;onTerminalActive:(active:boolean)=>void;onTerminalComplete:(id:string)=>void};
type Table=NonNullable<Parameters<typeof useMegaFinancial>[0]>&{
 winner:string|null;finished:boolean;stake:number;realMoney:boolean;hostUserId:string;pauseVersion:number;
};
type Snapshot={variant?:string;version?:string;h?:{hash?:string;number:number;scorecard?:{number:number;par:number}[];round?:{side:string;rounds:number}};table:Table;paused:boolean;revision:number;me:{score:number};other:{score:number};prior?:number[];peerScores?:number[]};
function Balance({player}:{player:Table['players'][number]}){
 const chips=usePresentationPlayerChipBalance(player.id,player.chips);
 return <span data-chip-center={player.seat} data-chip-reaction-target={player.seat}>{player.name} · {chips}</span>;
}

export function LinksTable(props:Props){
 const {stick,darts,dealerGameId,userId,activeTab,setActiveTab,sessionEnded}=props;
 const [view,setView]=useState<Snapshot|null>(null),[presented,setPresented]=useState(false);
 const callbacks=useRef(props),done=useRef(false),announced=useRef(false),seen=useRef(!!props.liveEntry);
 callbacks.current=props;
 const announcements=useAnnouncements(),chat=useGameChatContext();
 const liveBoard=useMemo<LiveBoard<Snapshot>>(()=>({
  id:dealerGameId,
  snapshot:(next:Snapshot)=>{
   if(next.table.id!==dealerGameId)return;
   if(!next.table.settlement)seen.current=true;
   setView(old=>old&&(old.revision>next.revision||old.revision===next.revision&&(!stick||old.paused===next.paused&&old.table.finished===next.table.finished&&old.table.pauseVersion===next.table.pauseVersion)&&(old.prior?.length??0)>=(next.prior?.length??0))?old:next);
  },
  presented:()=>setPresented(true),
  async pause({table,paused}:Snapshot){
   if(table.hostUserId!==userId)throw Error('Host only');
   const {data,error}=await supabase.rpc('set_game_paused',{p_game_id:table.identity.sessionId,
    p_expected_dealer_game_id:dealerGameId,p_expected_pause_version:table.pauseVersion,p_paused:!paused});
   if(error||!['paused','resumed','already_set'].includes((data as {outcome:string})?.outcome))throw Error('Pause unavailable');
  }
 }),[dealerGameId,userId,stick]);
 const v=view?.table??null;
 const ready=useMegaFinancial(v,presented,sessionEnded,dealerGameId);
 useEffect(()=>{
  if(!v?.settlement||sessionEnded||done.current)return;
  callbacks.current.onTerminalActive(true);
  if(!presented||view?.paused)return;
  const {sessionId,roundId}=v.identity,resultId=v.financial.resultId;
  if(!stick&&!announced.current){
   announced.current=true;
   const winner=v.players.find(p=>p.id===v.winner);
   announcements.emit({id:'links:'+resultId,type:'match_win',scope:{dealerGameId:sessionId,roundId},
    payload:{text:(winner?winner.name+' wins the ':'Tied ')+(darts?'game':view.prior?'round':'hole')},ttlMs:3000});
   celebrateCanonicalWinner(resultId,v.players.find(p=>p.userId===userId)?.id??'',v.winner?[v.winner]:[],seen.current,false);
  }
  if(!ready||!v.finished)return;
  done.current=true;
  callbacks.current.onTerminalComplete([stick?'shootin-stick':darts?'darts':'hill-country','winseq',sessionId,v.id,1,resultId,roundId].join('|'));
  callbacks.current.onTerminalActive(false);
 },[stick,darts,v,presented,view?.paused,ready,announcements,sessionEnded,userId]);
 const disc=view?.h?.hash===BRADLEY;
 const panel=activeTab==='chat'?<MobileChatPanel messages={chat.allMessages} onSend={chat.sendMessage} isSending={chat.isSending} currentUserId={userId}/>:
  stick?<StickRules/>:darts?(activeTab==='history'&&view?<p>{view.variant} · You {view.me.score} · Opponent {view.other.score}</p>:<DartsRules version={view?.version} mode="multiplayer"/>):
  activeTab==='history'&&view?<div>{[...view.prior??[],view.me.score].map((score,i)=><p key={i}>Hole {1+((i+(view.h?.round?.side==='back'?9:0))%18)} · You {score} · Opponent {view.peerScores?.[i]??view.other.score}</p>)}</div>:disc?<section><h3>P-Town Frolf</h3><p>Drag to aim. Tap the disc, flight or hand to change your line. Tap once to start, once for power and again in teal to release. Use a single power tap for putts. Missing a required tap resets the meter without costing a throw. The 35-second turn clock keeps running.</p><p>Lowest total wins. Road and creek OB cost one stroke. Leaving the table keeps the match and stake active. Only the host can pause. A missed turn costs one stroke. Two consecutive missed turns pick up the disc for at least eight strokes.</p></section>:<LinksRules/>;
 const scores=v&&<div style={{display:'flex',justifyContent:'space-around',gap:8,fontSize:13}}>
  {v.players.map(p=><Balance player={p} key={p.id}/>)}
 </div>;
 return <FullscreenGameShell className={stick?'stick-shell':darts?'throw-shell':''} title={stick?'Shootin’ Stick':darts?'Bullseye':disc?'P-Town Frolf':'P-Town Links'} description={v?(v.realMoney?'$'+v.stake:v.stake+' play chips'):''}
  activeTab={activeTab} setActiveTab={setActiveTab} panel={panel} scores={scores} sessionEnded={sessionEnded}
  actions={(darts||stick)&&view&&view.table.hostUserId===userId&&!view.table.settlement?
   <button type="button" onClick={()=>void liveBoard.pause(view)}>{view.paused?'Resume':'Pause'}</button>:undefined}>
  {!sessionEnded&&(stick?<Suspense fallback={<p>Opening table…</p>}><StickBoard id={dealerGameId} mode="live" userId={userId}
   onView={next=>liveBoard.snapshot({table:next.table as Table,revision:next.seq,paused:next.paused,me:{score:0},other:{score:0}})}
   onPresented={()=>liveBoard.presented()}/></Suspense>:darts?<DartsBoard id={dealerGameId} userId={userId}
   onView={next=>liveBoard.snapshot({table:next.table as Table,revision:next.seq,version:next.version,variant:next.variant,me:next.card,other:next.rival,paused:next.paused})}
   onPresented={next=>{if(next.result)liveBoard.presented();}}/>:disc?<FrolfSurface {...{userId,liveBoard}}/>:<CourseSurface {...{userId,liveBoard}} matches mode="live" practice={false}/>)}
 </FullscreenGameShell>;
}
