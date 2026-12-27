import {createContext, useContext, type ReactNode} from 'react';
import {Pause} from 'lucide-react';
import './gameplayPause.css';

type Control = {disabled:boolean; pause:(detail?:Record<string,unknown>)=>void};
type PauseSlot = {label:string; action:Control|null};
export const ResumedSelection=createContext<{revision:number;segment:number;draft:{placements?:unknown;selected?:number|null}}|null>(null);
export const GameplayPauseContext = createContext<PauseSlot|null>(null);

/** Preserve a local selection or journal only for an admitted pause. */
export function PauseDetail({children,disabled,detail}:{children:ReactNode;disabled?:boolean;detail?:Record<string,unknown>}){
  const slot=useContext(GameplayPauseContext);
  const action=slot?.action;
  const value=slot&&action?{
    label:slot.label,
    action:{disabled:action.disabled||!!disabled,pause:()=>action.pause(detail)},
  }:slot;
  return <GameplayPauseContext.Provider value={value}>{children}</GameplayPauseContext.Provider>;
}

/** A timed turn keeps its header geometry even while no pause is admitted. */
export function GameplayPause({helper,available=true}:{helper?:ReactNode;available?:boolean}){
  const slot=useContext(GameplayPauseContext);
  if(!slot)return <span>{helper}</span>;
  const action=available?slot.action:null;
  return <div className="gameplay-pause">
    <button type="button" aria-label="Pause game" aria-hidden={!action||undefined}
      disabled={!action||action.disabled} onClick={()=>action?.pause()}>
      <Pause size={19} fill="currentColor" aria-hidden="true"/>
    </button>
    <span>{helper||slot.label}</span>
  </div>;
}
