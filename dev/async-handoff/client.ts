// Local deterministic transport for the actual Words/Chess views; no production connection.
import {newChess,playChess} from '@/lib/chess/rules';
const query=new URLSearchParams(location.search),delay=Number(query.get('delay')??0);
const players=[{id:'other',userId:'other',name:'Opponent',seat:0,isBot:false},{id:'me',userId:'me',name:'You',seat:1,isBot:false}];
const identity={sessionId:'match',dealerGameId:'child',roundId:'child'};
const oldBoard=Array(225).fill(null);for(const [i,face] of [...'HELLO'].entries())oldBoard[110+i]={id:20+i,face,letter:face,value:1};
const board=[...oldBoard];for(const [i,face] of [...'CAT'].entries())board[125+i]={id:40+i,face,letter:face,value:1};
const move={turn:1,playerId:'other',action:'place',points:12,count:3,words:[{word:'CAT',points:12,square:125,direction:0}]};
const base={identity,revision:1,serverAt:Date.now(),rules:{version:'ptown-words/4',dictionaryId:'enable2k/1',dictionarySha256:'fixture',turnMs:300000,timeBankUses:2,timeBankMs:180000},players,viewerId:'me',activePlayerId:'me',board,rack:[...'RAINSET'].map((face,i)=>({id:i+1,face,value:1})),scores:{me:12,other:24},turn:2,deadline:Date.now()+129600000,playDeadline:null,availabilityDeadline:Date.now()+129600000,canAct:true,paused:false,phase:'playing',bagCount:70,rackCounts:{me:7,other:7},pausedAt:null,finished:false,settlement:null,financial:{balances:{},resultId:null,batch:null},moves:[move],event:{label:'Word played',points:12},movePresentation:{version:1,turn:1,playerId:'other',squares:[125,126,127],startedAt:1000,announceAt:2700,readyAt:6300,focusMs:800,flipMs:300,noticeMs:3600}};
let ack=false,opened=false;
const initialChess=newChess({identity,players,mode:'async'},Date.now());
const chess={...initialChess,...playChess({...initialChess,opened:true,deadline:Date.now()+300000},'other',{type:'move',from:'e2',to:'e4'},Date.now()),identity,revision:1,viewerId:'me',serverAt:Date.now(),canAct:true,opened:false,deadline:Date.now()+129600000};
const trace={calls:[] as {name:string;args:any;at:number}[]};(window as any).__handoff=trace;
export const resultHome={id:'match',revision:1,status:'settled',organizer:'me',opponent:'other',players,realMoney:false,net:5,receipt:{match_id:'match'},completed:1,serverAt:Date.now(),policyVersion:'delayed/sealed/1',reviewsComplete:false,lineup:[{id:'child',ordinal:1,game:'chucky-showdown',stake:5,terminal:true,flowVersion:'delayed/sealed/1',round:2,completedRounds:{me:2,other:2},result:{winner:'me',delta:5},scores:{me:200,other:100}}]};
export const resultReviews={orderedReviews:true,terminal:true,events:[{id:'final-child',kind:'child',actor:null,round:0,receipt:{game:'chucky-showdown',winner:'me'},seen:false}],actor:'me',segment:2,revision:1,started:true,expiresAt:new Date(base.deadline).toISOString(),held:false,serverAt:Date.now()};
export const roundHome={...resultHome,status:'active',receipt:null,completed:0,reviewsComplete:false,lineup:[{...resultHome.lineup[0],game:query.get('game'),terminal:false,playable:false,round:2,completedRounds:{me:1,other:0},result:null}]};
export const roundReviews={...resultReviews,terminal:false,events:[]};
const wait=()=>new Promise(resolve=>setTimeout(resolve,delay));
export async function rpc(name:string,args:any={}){
 trace.calls.push({name,args,at:performance.now()});
 if(['tri-towers','run21'].includes(query.get('game')??'')){await wait();return name==='delayed_home'?roundHome:name==='delayed_reviews'?roundReviews:name==='delayed_lobby'?{serverAt:Date.now(),matches:[roundHome],badge:{basis:'actionable-matches/1',count:0,version:1}}:{};}
 if(query.get('game')==='result'){
  await wait();if(name==='delayed_reviews')return resultReviews;
  if(name==='delayed_review_ack'){ack=true;return {};}
  if(name==='delayed_home'||name==='delayed_history_detail')return {...resultHome,reviewsComplete:ack};
  return {};
 }
 if(['delayed_reviews','delayed_review_begin','delayed_words_snapshot','delayed_review_ack'].includes(name))await wait();
 if(name==='delayed_reviews')return {events:[{id:'opponent',kind:'attempt',actor:'other',actorName:'Opponent',round:1,score:12,beforeScore:12,afterScore:24,at:new Date().toISOString(),receipt:{game:'ptown-words',rules:base.rules,move},board:base,seen:ack}],turnReviewId:'opponent',revealedThrough:ack?1:-1,terminal:false,actor:'me',segment:2,revision:1,started:opened,expiresAt:new Date(base.deadline).toISOString(),held:false,serverAt:Date.now()};
 if(name==='delayed_review_begin')return {elapsed:0,seen:ack};
 if(name==='delayed_review_ack'){ack=true;return {};}
 if(name==='delayed_words_action'){if(args.p_action!=='begin_turn')throw Error('Unexpected action');opened=true;}
 if(name.startsWith('delayed_words_'))return {...base,revision:opened?2:1,serverAt:Date.now(),board:ack?board:oldBoard,scores:ack?base.scores:{me:12,other:12},moves:ack?[move]:[],movePresentation:undefined,playDeadline:opened?Date.now()+300000:null};
 if(name==='delayed_chess_inspect')return chess;
 if(name==='chess-state'){await wait();return {...chess,opened,revision:opened?2:1,serverAt:Date.now()};}
 if(name==='chess-action'){if(args.intent.type!=='open')throw Error('Unexpected chess action');opened=true;return {...chess,opened,revision:2,serverAt:Date.now(),deadline:Date.now()+300000};}
 return null;
}
const realFetch=window.fetch.bind(window);window.fetch=async(input,init)=>String(input)==='/api/chess'?new Response(JSON.stringify(await rpc('chess-'+JSON.parse(String(init?.body)).op,JSON.parse(String(init?.body)))),{status:200}):realFetch(input,init);
export const supabase={rpc:(name:string,args:any)=>{const result=rpc(name,args).then(data=>({data,error:null}));return Object.assign(result,{abortSignal:()=>result});},auth:{getSession:async()=>({data:{session:{access_token:'local-fixture'}}})},channel:()=>{let closed=false;const c={on:()=>c,subscribe:(status?:(s:string)=>void)=>{queueMicrotask(()=>{if(!closed)status?.('SUBSCRIBED');});return c;},close:()=>{closed=true;}};return c;},removeChannel:async(c:any)=>c.close()};
export const usePlayingPresence=()=>{};
export const playingTopic=()=>null;
export const useIsAdmin=()=>({isAdmin:false,loading:false});

export const roundGameplayRunning=()=>false;
