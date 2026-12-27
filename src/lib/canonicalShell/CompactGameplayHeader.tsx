import {createContext,useContext,type ReactNode,type Ref} from 'react';
import {createPortal} from 'react-dom';
import {GameplaySoundButton} from '@/components/GameplaySoundButton';
import './compactGameplayHeader.css';
import {GameplayPause} from './GameplayPause';
export {GameplayTimeBar} from './GameplayTimeBar';

export interface GameplayOpponent {
  name: string;
  total?: number;
  sealed?: boolean;
}

export interface CompactGameplayHeaderOptions {
  leading?: ReactNode;
  own?: ReactNode;
  opponent?: GameplayOpponent;
  detail?: ReactNode;
  clock?: ReactNode;
  status?: string;
}

type HeaderSlot = 'own'|'detail'|'clock';
export const GameplayHeaderSlots = createContext<Record<HeaderSlot,HTMLDivElement|null>|null>(null);

/** Lets a board keep the presentation values and animation refs it already owns. */
export function GameplayHeaderSlot({slot,children}:{slot:HeaderSlot;children:ReactNode}) {
  const target=useContext(GameplayHeaderSlots)?.[slot];
  return target?createPortal(children,target):null;
}

export function GameplayScore({name,total,sealed,scoreRef}:GameplayOpponent&{scoreRef?:Ref<HTMLDivElement>}) {
  return <div className="gameplay-score" ref={scoreRef}>
    <span title={name}>{name}</span>
    <strong aria-label={total===undefined?`${name}: no revealed score`:`${name} score ${total.toLocaleString()}`}>{total?.toLocaleString()??'—'}</strong>
    <small>{sealed?'Result Sealed':null}</small>
  </div>;
}

interface HeaderProps extends CompactGameplayHeaderOptions {
  title: ReactNode;
  round: ReactNode;
  controls?: ReactNode;
  sound?: boolean;
  slotRefs?: Record<HeaderSlot,Ref<HTMLDivElement>>;
}

export function CompactGameplayHeader({title,round,leading,own,opponent,detail,clock,status,controls,sound=true,slotRefs}:HeaderProps) {
  return <header className="compact-gameplay-header">
    <div className="compact-gameplay-toolbar">
      <div className="compact-gameplay-leading">{leading}</div>
      <div className="compact-gameplay-heading">
        <strong>{title}</strong>
        <small>{status}</small>
      </div>
      <div className="compact-gameplay-tools">
        {sound&&<GameplaySoundButton/>}
        {controls}
      </div>
    </div>
    <div className="compact-gameplay-scores" aria-label="Game scores">
      <div className="compact-gameplay-own" ref={slotRefs?.own}>{own}</div>
      <div className="compact-gameplay-round">
        <GameplayPause compact helper={round}/>
        <div ref={slotRefs?.detail}>{detail}</div>
      </div>
      <div className="compact-gameplay-peer">{opponent&&<GameplayScore {...opponent}/>}</div>
    </div>
    <div className="compact-gameplay-timer" ref={slotRefs?.clock}>{clock}</div>
  </header>;
}
