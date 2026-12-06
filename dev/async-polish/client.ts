import {RUN21_RULES} from '@/lib/run21/rulesets';
import {emptyBoard,startBoardClock,presentBoardCard} from '@/lib/run21/board';
const q=new URLSearchParams(location.search),scenario=q.get('scenario'),delay=Number(q.get('delay')??0),at=Date.now();
const calls:any[]=[];(window as any).__polish={calls};
const child={id:'child',game:'run21',ordinal:2,stake:5,config:RUN21_RULES,starter:'me',actor:'me',segment:2,revision:2,terminal:false,flowVersion:'delayed/sealed/1',playable:true,opponentPlayable:false,round:2,completedRounds:{me:1,other:1},scores:{me:50,other:40},expiresAt:new Date(at+90000).toISOString(),playableDeadline:new Date(at+90000).toISOString(),reviewCount:0,result:null};
export const home={id:'match',status:'active',revision:2,realMoney:false,organizer:'me',opponent:'other',players:[{id:'me',name:'You'},{id:'other',name:'Opponent'}],net:0,unsettled:5,exposure:5,completed:0,serverAt:at,acceptedAt:new Date(at).toISOString(),policyVersion:'delayed/sealed/1',receipt:null,lineup:scenario==='lobby'?[{...child,id:'later',ordinal:1,playableDeadline:new Date(at+180000).toISOString()},child,{...child,id:'waiting',ordinal:3,playable:false,actor:'other'}]:[child]};
const events=scenario==='review'?[{id:'result',kind:'attempt',actor:'other',actorName:'Opponent',round:1,score:40,at:new Date(at).toISOString(),receipt:{game:'run21'},board:null,seen:false}]:[];
let state:any={id:'child',matchId:'match',game:'run21',config:RUN21_RULES,revision:2,segment:2,actor:'me',round:2,flowVersion:'delayed/sealed/1',board:null,totals:{me:50,other:40},terminal:false,held:false,expiresAt:child.expiresAt,serverAt:at,ownResults:[],winner:null,result:null};
async function rpc(name:string,args:any={}){calls.push({name,args});if(delay&&['delayed_home','delayed_reviews'].includes(name))await new Promise(r=>setTimeout(r,delay));
 if(name==='delayed_home')return {...home,serverAt:Date.now()};
 if(name==='delayed_reviews')return {events,orderedReviews:true,terminal:false,actor:'me',segment:2,revision:2,started:!!state.board,expiresAt:child.expiresAt,serverAt:Date.now()};
 if(name==='delayed_review_begin')return {elapsed:0,seen:false};
 if(name==='delayed_review_ack'){events.forEach(e=>e.seen=true);return {};}
 return null;
}
const realFetch=window.fetch.bind(window);window.fetch=async(input,init)=>{
 if(['/api/delayed','/api/delayed-run21'].includes(String(input))){const body=JSON.parse(String(init?.body));calls.push({name:'turn',args:body});
  if(body.intent?.type==='start'){const board=emptyBoard('me',RUN21_RULES);startBoardClock(board,RUN21_RULES,Date.now());presentBoardCard(board,[{rank:'2',suit:'spades'}]);state={...state,board,revision:3,serverAt:Date.now()};}
  return new Response(JSON.stringify({...state,serverAt:Date.now()}),{status:200});
 }return realFetch(input,init);
};
export const supabase={rpc:(name:string,args:any)=>rpc(name,args).then(data=>({data,error:null})),auth:{getSession:async()=>({data:{session:{access_token:'local-fixture'}}})},channel:()=>{const c={on:()=>c,subscribe:()=>c};return c;},removeChannel:async()=>{},from:()=>{const chain:any={select:()=>chain,eq:()=>chain,in:()=>chain,maybeSingle:async()=>({data:null,error:null}),then:(resolve:any)=>Promise.resolve({data:[],error:null}).then(resolve)};return chain;}};
export const useAuthGuard=()=>({user:{id:'me'},isReady:true});
export const useIsAdmin=()=>({isAdmin:false,loading:false});
export const usePlayingPresence=()=>{};export const playingTopic=()=>null;export const roundGameplayRunning=()=>false;
export const NotificationBell=()=>null;export const GameplaySoundButton=()=>null;export const PlayingNow=()=>null;
