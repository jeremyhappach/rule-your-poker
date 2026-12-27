import {createContext, useContext, type ReactNode} from 'react';
import {Pause} from 'lucide-react';
import './gameplayPause.css';

type Control = {label:string; disabled:boolean; pause:(detail?:Record<string,unknown>)=>void};
export const ResumedSelection=createContext<{revision:number;segment:number;draft:{placements?:unknown;selected?:number|null}}|null>(null);
export const GameplayPauseContext = createContext<Control|null>(null);

/** Preserve a local selection or journal only for an admitted pause. */
export function PauseDetail({children,disabled,detail}:{children:ReactNode;disabled?:boolean;detail?:Record<string,unknown>}){
  const control=useContext(GameplayPauseContext);
  return <GameplayPauseContext.Provider value={control&&{
    label:control.label,disabled:control.disabled||!!disabled,pause:()=>control.pause(detail),
  }}>{children}</GameplayPauseContext.Provider>;
}

/** The caller supplies an admitted gameplay action. A timer alone never enables it. */
export function GameplayPause({helper,compact=false}:{helper?:ReactNode;compact?:boolean}){
  const control=useContext(GameplayPauseContext);
  if(!control)return compact?<span>{helper}</span>:null;
  return <div className="gameplay-pause">
    <button type="button" aria-label="Pause game" disabled={control.disabled} onClick={()=>control.pause()}>
      <Pause size={19} fill="currentColor" aria-hidden="true"/>
    </button>
    <span>{helper||control.label}</span>
  </div>;
}
