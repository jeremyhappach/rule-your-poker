// Offline fixture of the production board; no gameplay or database requests.
import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import {VisualPreferencesProvider} from '@/hooks/useVisualPreferences';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import {TriTowersBoard} from '@/components/triTowers/TriTowersBoard';
import rules from '@/lib/triTowers/rules-v4.json';
import '@/index.css';
import '@/lib/arcade/arcade.css';
import '@/components/triTowers/triTowers.css';
function Fixture(){
 const [start,setStart]=useState<number|null>(null),[elapsed,setElapsed]=useState(0),[epoch,setEpoch]=useState(0);
 useEffect(()=>{if(start===null)return;let id=0;const step=()=>{const time=performance.now()-start;setElapsed(time);if(time<8000)id=requestAnimationFrame(step);};step();return()=>cancelAnimationFrame(id);},[start]);
 const result=start===null?null:{id:'approved-example',stage:2,reason:'cleared',scoreBefore:40000,score:87020,stageScore:47020,timeBonus:420,stockBonus:7000,completedAt:10000,elapsed,displayScore:87020};
 const view={rules,phase:start===null?'playing' as const:'stage_complete' as const,cards:Array.from({length:28},()=>null),removed:[...Array.from({length:25},(_,i)=>i+3),1,0,2],waste:4,stockRemaining:7,run:3,highRun:9,deadline:start===null?52000:18000};
 return <div className="arcade-run" data-shell-presentation-mode="fullscreen"><FullscreenGameShell className="tri-scene" title="Tri-Towers" activeTab="cards" setActiveTab={()=>{}} panel={null} announcement={false}><div className="tri-game"><TriTowersBoard view={view} now={10000+elapsed} result={result} roundKey="fixture:round:2" recoveryEpoch={epoch} canAct={false} onIntent={()=>{}} scores={[{id:'me',score:result?.score??79600,active:true}]}/></div></FullscreenGameShell><div style={{position:'fixed',bottom:0,left:0,zIndex:1000,background:'#142632',color:'white',padding:8}}><button onClick={()=>setStart(performance.now())}>Play sequence</button><button onClick={()=>setEpoch(n=>n+1)}>Recover</button><output aria-label="Fixture elapsed">{Math.round(elapsed)}</output></div></div>;
}
createRoot(document.getElementById('root')!).render(<VisualPreferencesProvider><ResponsiveGeometryProvider><Fixture/></ResponsiveGeometryProvider></VisualPreferencesProvider>);
