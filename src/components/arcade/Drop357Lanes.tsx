import {memo} from 'react';
import {PlayingCard} from '@/components/PlayingCard';
import {cardFace,cardRank,laneSizes} from '@/lib/drop357/model';
import {dropHandLabel} from '@/lib/drop357/presentation';
import type {DropBoardGame} from './Drop357Board';
import {useDrop357Carry} from './useDrop357Carry';

export const DropFace=memo(function Face({card}:{card:number}){return <PlayingCard card={cardFace(card)} frontStyle="arcade-classic" size="sm" style={{width:'100%',height:'100%'}}/>;});
const Face=DropFace;
export function Drop357Lanes({game,userId,partial,carry,locked,revealedLanes,visibleCards,carryLane}:{
 game:DropBoardGame;userId:string;partial:boolean;carry:boolean;locked:boolean;revealedLanes:number;visibleCards:number;carryLane:number|null
}){
 const v=game.snapshot!,input=useDrop357Carry(game,userId,carryLane,locked);
 return <>{laneSizes.map((size,index)=>{const scored=index<revealedLanes?v.laneResults[index]:null,fresh=!!scored&&game.liveLanes.includes(index)&&game.now-scored.completedAt<800;
    const inherited=partial?index:carry?[0,3,5][index]:0,Tag=carry?'div':'button';
    const choosing=index===carryLane;
    return <Tag key={size} className="drop357-lane" data-lane={size} data-revealed={index<revealedLanes} data-wild={!scored&&v.current!==null&&cardRank(v.current)===size} data-natural={scored?.natural??false} data-fresh={fresh}
     data-category={scored?.category} {...(!carry?{disabled:locked||!!scored,'aria-label':'Place in '+size+' lane',onClick:()=>game.act('place',[index],v.revision)}:{})}>
     <span className="drop357-label"><strong>{size}</strong><small>WILD</small></span>
     <span className="drop357-slots">{Array.from({length:size},(_,slot)=>{const accepted=v.lanes[index][slot];
      const landing=game.placement?.roundId===v.roundId&&game.placement.revision===v.revision&&game.placement.lane===index&&game.placement.slot===slot;
      const Inherited=slot<inherited,target=carryLane!==null&&index===carryLane+1&&Inherited;
      const staged=target&&input.staged?.target===slot,dragging=choosing&&input.drag?.source===slot;
      const carried=target?input.landing?.sources[slot]:undefined;
      const card=carried!==undefined?v.lanes[carryLane!][carried]:staged?v.lanes[carryLane!][input.staged!.source]:landing?game.placement!.card:accepted;
      const Slot=choosing||target||carry&&!Inherited?'button':'span';
      return <Slot key={slot} className="drop357-slot" data-inherited={Inherited} data-carry-choice={choosing} data-carry-picked={choosing&&(input.staged?.source===slot||input.selected===slot)} data-carry-staged={staged} data-dragging={dragging} data-pending={landing} data-selected={!!scored&&scored.score>0&&scored.selected.includes(slot)} data-muted={!!scored&&!scored.selected.includes(slot)}
       {...(choosing?{...input.sourceProps(slot),'aria-label':'Carry '+size+' lane card '+(slot+1)}:target?
        {...input.targetProps(slot),'aria-label':(staged?'Undo carry in ':'Drop carry into ')+size+' lane slot '+(slot+1)}:carry&&!Inherited?{'data-drop357-place':true,disabled:locked||accepted!=null,'aria-label':'Place in '+size+' lane slot '+(slot+1),onClick:()=>game.act('place',[index,slot],v.revision)}:{'aria-label':Inherited?'Inherited from '+(index===1?'3':'5')+' lane':undefined})}>
       {card==null?<span className="drop357-slot-hint" aria-hidden="true">{Inherited?'↳':'+'}</span>:index>=visibleCards?<PlayingCard isHidden frontStyle="arcade-classic" size="sm" style={{width:'100%',height:'100%'}}/>:<Face card={card}/>}
       {dragging&&card!=null&&<span aria-hidden="true" className="drop357-carry-ghost" style={{transform:`translate(${input.drag!.x}px,${input.drag!.y}px)`}}><Face card={card}/></span>}</Slot>;
     })}</span>
     <span className="drop357-lane-result" data-filled={!!scored}>{scored&&<><span className="drop357-hand"><b>{dropHandLabel(scored)}</b></span><strong>{scored.score.toLocaleString()}</strong></>}</span>
     {choosing&&<span className="drop357-carry-controls">Carry {index+1} to {[5,7][index]}s · {input.staged?1:0}/{index+1}</span>}
     {scored?.natural&&<small className="drop357-natty" aria-label="Natural bonus, 20 percent">Natty +20%</small>}
    </Tag>;
   })}</>;
}
