import type {FastContext} from './fastPlay';
import type {Run21Snapshot} from './localClient';
import type {ArcadeSnapshot} from '../arcade/model';
import type {Board,Config} from './model';
import type {project} from '../../../server/delayed/adapter';
export function liveFastContext(s:Run21Snapshot|null):FastContext|null{
 const v=s?.view,id=v?.viewerId,b=id?v!.boards[id]:null;
 if(!s?.fastDeck||!v||!id||!b||!v.roundId)return null;
 return {roundKey:v.roundId,board:b,config:v.config,deck:s.fastDeck,allowed:!s.finished&&!v.pausedAt&&!v.scorePresentation&&!b.result&&v.active_player_id===id,
  wire:{identity:v.identity,playerId:id,roundId:v.roundId,revision:b.revision}};
}
export function arcadeFastContext(s:ArcadeSnapshot|null):FastContext|null{
 const v=s?.view,id=v?.viewerId,b=id?v!.boards[id]:null;
 if(!s?.fastDeck||!v||!id||!b||!v.roundId)return null;
 return {roundKey:v.roundId,board:b,config:v.config,deck:s.fastDeck,allowed:s.status==='active'&&!v.scorePresentation&&!b.result,
  wire:{op:'action',game:'run21',fast:true,runId:s.id,roundId:v.roundId,revision:b.revision}};
}
export function asyncFastContext(s:Awaited<ReturnType<typeof project>>|null,user:string):FastContext|null{
 if(!s?.fastDeck||!s.board)return null;
 const b=s.board as Board;
 return {roundKey:s.id+':'+user+':'+s.segment,board:b,config:s.config as Config,deck:s.fastDeck,
  allowed:!s.held&&!s.terminal&&s.actor===user&&!b.result,
  wire:{op:'action',game:'run21',fast:true,flowVersion:s.flowVersion,childId:s.id,segment:s.segment,revision:b.revision}};
}
