// Isolated browser transport. No hosted account, database or settlement writes.
import {createSealedGame,submitSealedGuess,sealedProjection} from '../../../server/fiveAlive/rules';
const q=new URLSearchParams(location.search),scenario=q.get('scenario')??'play',at=Date.now();
const answers=[{word:'APPLE',difficulty:1},{word:'BREAD',difficulty:5},{word:'CRANE',difficulty:2}] as const;
let game=createSealedGame(['me','other'],answers),revision=1,reviewRevision=1,failed=false;
const seen=new Set<number>(),calls:any[]=[];
function submit(player:string,word:string){game=submitSealedGuess(game,player,word,()=>true);revision++;}
if(scenario==='later'){submit('me','APPLE');submit('other','APPLE');seen.add(1);}
const round=game.current+1,answer=answers[game.current].word;
for(const word of ['STARE','PLANT',answer])submit('other',word);
const state=()=>{const view=sealedProjection(game,'me');view.opponentScore=view.revealed.reduce((n,w,i)=>n+(seen.has(i+1)?w.opponent.score??0:0),0);
 return {id:'child',status:'active',revision,reviewRevision,segment:view.round,orderedReviews:true,terminal:false,wordReviews:view.revealed.map((_,i)=>({id:'word'+(i+1),round:i+1,seen:seen.has(i+1)})),view};};
const home=()=>{const s=state();return {id:'match',status:'active',revision,policyVersion:'delayed/sealed/1',organizer:'me',opponent:'other',players:[{id:'me',name:'You'},{id:'other',name:q.get('long')?'A Very Long Opponent Name':'Hap'}],net:0,exposure:1,completed:0,realMoney:false,serverAt:Date.now(),acceptedAt:new Date(at).toISOString(),lineup:[{id:'child',game:'five-alive',ordinal:1,stake:1,round:s.view.round,segment:s.segment,revision,flowVersion:'delayed/sealed/1',terminal:false,playable:!s.view.current?.completed,actor:'me',expiresAt:new Date(at+3600000).toISOString(),scores:{me:s.view.ownScore+(s.view.ownResult?.score??0),other:s.view.opponentScore},pendingResults:{other:s.wordReviews.filter(r=>!r.seen).length},result:null}]};};
(window as any).__fiveAlive={calls,round,answer,state,home};
async function rpc(name:string,args:any={}){calls.push({name,args});
 if(['delayed_home','delayed_reviews'].includes(name))await new Promise(r=>setTimeout(r,300));
 if(name==='delayed_home'){
  if(scenario==='retry'&&seen.has(round)&&!failed){failed=true;throw Error('Simulated destination read failure');}
  return home();
 }
 if(name==='delayed_reviews')return {orderedReviews:true,terminal:false,actor:'me',segment:state().segment,serverAt:Date.now(),expiresAt:new Date(at+3600000).toISOString(),events:state().wordReviews.map(r=>({...r,kind:'attempt',actor:'other',actorName:'Hap',receipt:{game:'five-alive'},score:game.rounds[1][r.round-1].completed?490:0}))};
 if(name==='delayed_review_begin')return {seen:seen.has(Number(args.p_event.slice(4))),elapsed:0};
 if(name==='delayed_review_ack'){seen.add(Number(args.p_event.slice(4)));reviewRevision++;return {};}
 return null;
}
const realFetch=window.fetch.bind(window);window.fetch=async(input,init)=>{
 if(String(input)==='/api/delayed'){const b=JSON.parse(String(init?.body));calls.push({name:'game',args:b});if(b.op==='action')submit('me',b.intent.word);return new Response(JSON.stringify(state()),{status:200});}
 return realFetch(input,init);
};
export const supabase={rpc:(name:string,args:any)=>rpc(name,args).then(data=>({data,error:null}),error=>({data:null,error})),auth:{getSession:async()=>({data:{session:{access_token:'local-fixture'}}})},channel:()=>{const c={on:()=>c,subscribe:()=>c};return c;},removeChannel:async()=>{},from:()=>{const chain:any={select:()=>chain,eq:()=>chain,in:()=>chain,maybeSingle:async()=>({data:null,error:null}),then:(resolve:any)=>Promise.resolve({data:[],error:null}).then(resolve)};return chain;}};
export const useAuthGuard=()=>({user:{id:'me'},isReady:true});
export const useIsAdmin=()=>({isAdmin:false,loading:false});
export const usePlayingPresence=()=>{};export const playingTopic=()=>null;export const roundGameplayRunning=()=>false;
export const NotificationBell=()=>null;export const GameplaySoundButton=()=>null;export const PlayingNow=()=>null;
