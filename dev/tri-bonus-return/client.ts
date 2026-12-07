// Isolated browser transport. No production request or database write.
import rules from '@/lib/triTowers/rules-v4.json';
const query=new URLSearchParams(location.search),count=Number(query.get('count')??1),delay=Number(query.get('delay')??0);
const expiresAt=new Date(Date.now()+129600000).toISOString();
let done=false,failed=false;
const calls:{name:string;args:any}[]=[];
const board={rules,phase:'playing',cards:Array.from({length:28},(_,i)=>i),removed:Array.from({length:20},(_,i)=>i),waste:1,stockRemaining:6,run:7,highRun:9,score:39200,deadline:Date.now()+120000};
let snapshot:any={id:'child',matchId:'match',game:'tri-towers',flowVersion:'delayed/sealed/1',config:rules,revision:47,segment:5,actor:'me',round:3,board,totals:{me:80000,other:80000},terminal:false,held:false,expiresAt,serverAt:Date.now(),ownResults:[]};
function home(){const child={id:'child',ordinal:1,game:'tri-towers',stake:5,config:rules,actor:done?'other':'me',terminal:false,flowVersion:'delayed/sealed/1',regularComplete:true,regularRounds:2,round:3,segment:5,revision:done?48:47,startedAt:new Date().toISOString(),expiresAt,completedRounds:{me:done?3:2,other:2},playable:!done,reviewCount:0,result:null,scores:{me:done?125780:80000,other:80000}};return {id:'match',revision:done?48:47,status:'active',organizer:'me',opponent:'other',players:[{id:'me',name:'Hap'},{id:'other',name:'Opponent'}],realMoney:false,net:0,completed:0,exposure:5,held:false,receipt:null,serverAt:Date.now(),policyVersion:'delayed/sealed/1',reviewsComplete:false,lineup:count===1?[child]:[child,{...child,id:'sibling',playable:false}]};}
function reviews(){return {orderedReviews:true,terminal:false,events:[],actor:done?'other':'me',segment:5,revision:done?48:47,started:true,expiresAt,held:false,serverAt:Date.now()};}
function lobby(){return {serverAt:Date.now(),matches:[home()],badge:{basis:'actionable-matches/1',count:done?0:1,version:done?2:1}};}
async function rpc(name:string,args:any={}){
 calls.push({name,args});
 if(done&&['delayed_home','delayed_reviews','delayed_lobby'].includes(name))await new Promise(resolve=>setTimeout(resolve,delay));
 if(done&&query.has('fail')&&name==='delayed_home'&&!failed){failed=true;throw Error('Simulated lost destination read');}
 if(name==='delayed_home')return home();
 if(name==='delayed_reviews')return reviews();
 if(name==='delayed_lobby'||name==='delayed_activity')return lobby();
 if(name==='delayed_review_begin'||name==='delayed_review_ack')throw Error('No review is owed in this fixture');
 return [];
}
const realFetch=window.fetch.bind(window);window.fetch=async(input,init)=>{
 if(String(input)!=='/api/delayed')return realFetch(input,init);
 const body=JSON.parse(String(init?.body));calls.push({name:'turn:'+body.op,args:body});
 if(body.op==='action'){
  if(body.intent.type!=='take_score'||done)throw Error('Unexpected gameplay command');
  const at=Date.now(),result={score:125780,scoreBefore:80000,stageScore:45780,timeBonus:580,stockBonus:6000,reason:'take_score',completedAt:at};
  snapshot={...snapshot,revision:48,segment:6,actor:'other',board:null,serverAt:at,totals:{me:125780,other:80000},ownResults:[{round:3,score:45780,at,result,board:{...board,phase:'stage_complete',score:125780,deadline:at+rules.holdMs,result}}]};done=true;
 }
 return new Response(JSON.stringify({...snapshot,serverAt:Date.now()}),{status:200});
};
(window as any).__bonus={calls,get done(){return done;}};
export const supabase={rpc:(name:string,args:any)=>rpc(name,args).then(data=>({data,error:null})).catch(error=>({data:null,error:{message:error.message}})),auth:{getSession:async()=>({data:{session:{access_token:'local-fixture'}}})},channel:()=>{const c={on:()=>c,subscribe:()=>c};return c;},removeChannel:async()=>{},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:null})})})})};
export const usePlayingPresence=()=>{};
export const playingTopic=()=>null;
export const roundGameplayRunning=()=>false;
export const useIsAdmin=()=>({isAdmin:false,loading:false});
export const useAuthGuard=()=>({user:{id:'me'},isReady:true});
