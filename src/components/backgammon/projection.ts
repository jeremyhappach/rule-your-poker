import type {ChipPresentationBatch} from '@/lib/canonicalShell/ChipPresentationLedger';

export type Step = [from:number, to:number, die:number];
export type Intent = {type:'roll'|'double'|'take'|'drop'} | {type:'play';steps:Step[]};
export type Mode = 'live'|'async';
export interface Position {
  id:string;
  identity:{sessionId:string;dealerGameId:string;roundId:string};
  mode:Mode;
  players:{id:string;userId:string;name:string;seat:number}[];
  viewerId:string|null;
  rules:{version:string;liveCubeCap:number};
  actor:string;
  turnIndex:number;
  turn:number;
  phase:'rolled'|'roll'|'offer'|'complete';
  board:number[];
  plays?:Step[][];
  dice:number[];
  opening:number[];
  owner:number|null;
  cube:number;
  revision:number;
  paused:boolean;
  canAct:boolean;
  finished:boolean;
  serverAt:number;
  expiresAt:number|null;
  history:{turn:number;type:string;player:number;dice?:number[];steps?:Step[];passed?:boolean}[];
  stake:number;
  settlement:Record<string,number>|null;
  balances:Record<string,number>|null;
  batch:ChipPresentationBatch|null;
  terminal?:{resultId:string;startedAt:number;deadline:number};
  reason?:'single'|'gammon'|'backgammon'|'drop'|'timeout';
  winnerIds?:string[];
}
export type Projection = {
  pos:number[]; bar:number; hit:number; moves:Step[]; selected:number|null;
  ownOff:number; theirOff:number; used:boolean[];
};

export function sameStep(a:Step,b:Step) {
  return a.every((v,i)=>v===b[i]);
}

// Drafts may only follow prefixes of complete turns returned by the server.
// This projection handles orientation and local checker placement, never legality.
export function project(s:Position,draft:Step[],selected:number|null):Projection {
  const mirror=s.players[1].id===s.viewerId;
  const pos=Array.from({length:25},(_,p)=>p===0?0:mirror?-s.board[24-p]:s.board[p-1]);
  let bar=s.board[mirror?25:24],hit=s.board[mirror?24:25];
  const used=displayDice(s).map(()=>false);
  for(const [from,to,die] of draft){
    if(from===25)bar--;else pos[from]--;
    if(to){
      if(pos[to]===-1){hit++;pos[to]=0;}
      pos[to]++;
    }
    const i=displayDice(s).findIndex((d,k)=>d===die&&!used[k]);
    if(i!==-1)used[i]=true;
  }
  const moves:Step[]=[];
  for(const path of s.plays??[]){
    if(path.length<=draft.length||!draft.every((step,i)=>sameStep(path[i],step)))continue;
    const next=path[draft.length];
    if(!moves.some(m=>sameStep(m,next)))moves.push(next);
  }
  return {pos,bar,hit,moves,selected:bar&&moves.length?25:selected,used,
    ownOff:15-bar-pos.reduce((n,p)=>n+Math.max(p,0),0),
    theirOff:15-hit+pos.reduce((n,p)=>n+Math.min(p,0),0)};
}

export function displayDice(s:Position) {
  return s.dice.length===2&&s.dice[0]===s.dice[1]?[...s.dice,...s.dice]:s.dice;
}

export function resultText(s:Position) {
  const winner=s.players.find(p=>p.id===s.winnerIds?.[0]);
  const net=s.viewerId?s.settlement?.[s.viewerId]:undefined;
  const title={drop:'Drop',single:'Single',gammon:'Gammon',backgammon:'Backgammon',timeout:'Timeout'}[s.reason!];
  return `${title} · ${winner?.id===s.viewerId?'You won':winner?.name+' won'}${net==null?'':' · '+(net>0?'+':'−')+'$'+Math.abs(net)}`;
}

export function matchesBatch(v:Position,b:ChipPresentationBatch) {
  if(!v.settlement||v.batch?.id!==b.id||v.id!==b.dealer_game_id||v.identity.sessionId!==b.game_id||b.transfers.length!==1)return false;
  const t=b.transfers[0];
  if(t.from.kind!=='player'||t.to.kind!=='player'||!Number.isSafeInteger(t.amount)||t.amount<=0||t.to.playerId!==v.winnerIds?.[0])return false;
  return v.players.every(p=>{
    const k=`player:${p.id}` as const,delta=v.settlement![p.id];
    return (p.id===t.from.playerId?-t.amount:p.id===t.to.playerId?t.amount:NaN)===delta&&
      b.opening_balances[k]!+delta===b.closing_balances[k]&&b.closing_balances[k]===v.balances?.[p.id];
  });
}

export function validSnapshot(prev:Position|null,v:Position,id:string,user:string,mode:Mode,matchId?:string){
  if(v?.id!==id||v.mode!==mode||v.identity?.dealerGameId!==id||!v.identity.roundId||v.rules?.version!=='backgammon/1'||
     (matchId&&v.identity.sessionId!==matchId)||!Number.isSafeInteger(v.revision)||v.players?.length!==2||
     v.board?.length!==26||!v.board.every(x=>Number.isInteger(x)&&Math.abs(x)<=15)||
     (v.viewerId?v.players.find(p=>p.id===v.viewerId)?.userId!==user:mode==='async'||v.canAct)||
     (mode==='async'&&(v.cube!==1||v.phase==='offer')))return false;
  if(!prev)return true;
  if(v.revision<prev.revision||prev.viewerId!==v.viewerId||prev.identity.roundId!==v.identity.roundId||
     prev.identity.sessionId!==v.identity.sessionId)return false;
  if(v.revision>prev.revision)return true;
  const semantic=(p:Position)=>JSON.stringify(p,(key,value)=>key==='serverAt'||key==='replayed'?undefined:value);
  return semantic(prev)===semantic(v);
}
