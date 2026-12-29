// Only mounted by the isolated preview build. All storage is tab-local.
import {version,play,tableFor} from '../../../src/lib/stick/engine.mjs'
import {visit} from './positions.mjs'
import {newChess,playChess} from '../../../src/lib/chess/rules'

export const me='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002'
const key='stick-preview-v1'
export const query=new URLSearchParams(location.search)
export const scene=query.get('scene')
const chess=scene==='chess',game=chess?'chess':'shootin-stick'
export const live=query.has('live')&&!chess&&scene!=='run'
const own=['win','scratch','wrong','early'].includes(scene)
export const reviewing=!live&&!own&&scene!=='run'
export const strokes=chess?[]:visit(scene==='foul'?'scratch':scene)
export const last=strokes.at(-1)

// Local-network HTTP pages lack randomUUID in some browsers.
if(!crypto.randomUUID)crypto.randomUUID=()=>{
 const bytes=crypto.getRandomValues(new Uint8Array(16))
 bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128
 const hex=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
 return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-')
}
export const users=own?[me,other]:[other,me]
const saved=JSON.parse(sessionStorage.getItem(key)||'null')
export let state=saved?.scene===scene&&saved?.live===live?saved:null
export function save(){sessionStorage.setItem(key,JSON.stringify(state))}
export function reset(){state=null;sessionStorage.removeItem(key)}
function chessFinish(id,matchId){
 const players=[{id:me,userId:me,seat:1,name:'You',isBot:false},{id:other,userId:other,seat:2,name:'Riley',isBot:false}]
 let board=newChess({mode:'async',identity:{sessionId:matchId,dealerGameId:id,roundId:id},players,backgroundId:''},1000)
 for(const [from,to] of [['f2','f3'],['e7','e5'],['g2','g4'],['d8','h4']]){
  const actor=board.players[board.turnIndex].id,at=board.turn*1000
  board=playChess(board,actor,{type:'open'},at)
  board=playChess(board,actor,{type:'move',from,to},at+500)
 }
 return {...board,viewerId:me,revision:board.turn}
}
export function start(){
 const id=crypto.randomUUID(),matchId=crypto.randomUUID()
 if(chess){
  const board=chessFinish(id,matchId)
  state={id,matchId,live,scene,board,seq:board.revision,terminal:true,winner:board.winnerIds[0],shots:[],watched:0,seen:false,finale:false}
  save();return
 }
 const shots=strokes.map((shot,i)=>({...shot,actor:users[0],seq:i+2,visit:1,key:crypto.randomUUID()}))
 const first=own||live?shots.at(-1):null
 const terminal=last.won!==null&&(!own||live)
 const seq=shots.at(-1).seq+(first?0:terminal?2:1)
 state={id,matchId,live,scene,seq,terminal,visit:first?1:2,side:own?0:1,turn:scene==='run'?1:0,
  board:last.board,latest:first,shots:own?[]:live?[first]:shots,closed:own&&!live,watched:0,
  winner:last.won===null?null:users[last.won],receipts:{},seen:false,finale:false,submissions:0}
 save()
}
export function home(){
 const s=state,delta=s.winner===me?5:-5
 return {id:s.matchId,policyVersion:'delayed/sealed/1',status:s.terminal?'settled':'active',revision:s.seq,realMoney:true,
  players:[{id:me,name:'You'},{id:other,name:'Riley'}],reviewsComplete:s.seen,receipt:s.terminal?{}:null,finaleViewed:s.finale,
  net:delta,serverAt:Date.now(),lineup:[{id:s.id,game,ordinal:1,stake:5,config:chess?s.board.rules:{version},revision:s.seq,
   terminal:s.terminal,viewed:s.seen,reviewId:s.id,reviewCount:s.seen?0:1,result:s.seen?{winner:s.winner,delta,reason:'normal'}:null}]}
}
async function rpc(name,args){
 if(name==='set_gameplay_sound_preference')return {data:args.p_enabled,error:null}
 const s=state
 if(chess&&name==='chess_history')return {data:[{state:s.board}]}
 if(name==='delayed_home'||name==='delayed_history_detail')return {data:home()}
 if(name==='delayed_reviews')return {data:{events:s.terminal?[{id:s.id,kind:'child',seen:s.seen,
  receipt:{winner:s.winner,stake:5,reason:chess?s.board.reason:'normal',game}}]:[],revision:s.seq,terminal:s.terminal}}
 if(name==='delayed_review_ack'&&args.p_event===s.id&&s.terminal){
  if(s.shots.length!==s.watched)throw Error('Premature acknowledgement')
  s.seen=true;save();return {data:null}
 }
 if(name==='delayed_finale_ack'&&args.p_match===s.matchId&&s.seen){s.finale=true;save();return {data:null}}
 throw Error('Unexpected preview RPC '+name)
}
const channel={on(){return this},subscribe(){return this}}
export const supabase={rpc,from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{play_sounds:true}})})})}),
 channel:()=>channel,removeChannel:()=>{},auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),getSession:async()=>({data:{session:null}})}}

export async function arcadeRequest(cmd){
 const s=state
 if(cmd.id!==s.id)throw Error('Unknown practice rack')
 let delivery
 if(cmd.op==='watch'){
  if(cmd.seq!==s.seq||cmd.input.watched>s.watched+1||cmd.input.watched>s.shots.length)throw Error('Out of order')
  s.watched=Math.max(s.watched,cmd.input.watched)
 }else if(cmd.op==='play'&&!s.receipts[cmd.requestId]){
  if(s.terminal||s.closed||s.turn!==s.side||s.watched!==s.shots.length||s.seq!==cmd.seq)throw Error('Turn unavailable')
  const result=play(s.board,s.side,cmd.input,'01020304',false,tableFor(version))
  delivery={...result,before:s.board,input:cmd.input,actor:me,key:cmd.requestId,visit:s.visit,seq:++s.seq}
  s.receipts[cmd.requestId]=delivery;s.latest=delivery;s.board=result.board;s.closed=result.pass||result.won!==null
  if(result.won!==null)s.winner=users[result.won]
 }else if(cmd.op==='submit'&&!s.receipts[cmd.requestId]){
  if(s.terminal||!s.closed||s.seq!==cmd.seq)throw Error('Stale submission')
  s.terminal=!!s.winner;s.seq+=s.terminal?2:1;s.visit++;s.closed=false;s.submissions++
  if(!s.terminal)s.turn=1-s.side
  s.shots=[];s.watched=0;s.receipts[cmd.requestId]=true
  if(query.has('lost')&&s.submissions===1){save();throw Error('Dropped response')}
 }
 save()
 return {id:s.id,matchId:live?undefined:s.matchId,version,mode:cmd.mode,seq:s.seq,side:s.side,turn:s.turn,visit:s.visit,stake:5,
  board:s.board,waiting:s.turn!==s.side,submit:s.closed,latest:live||!s.terminal?s.latest:undefined,delivery,
  finalShot:!live&&s.terminal&&s.latest?.actor===me?s.latest:undefined,
  replay:live?[]:s.shots,watched:s.watched,reason:s.terminal?'normal':null,table:live?{finished:true}:undefined,
  result:s.terminal?(s.winner===me?'You won':'Opponent won'):null}
}
