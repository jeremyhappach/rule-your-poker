// Offline projections for layout tests. Only the test driver changes phase.
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import '@/index.css';
import '@/lib/arcade/arcade.css';
import '@/lib/delayed/delayed.css';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import {VisualPreferencesProvider} from '@/hooks/useVisualPreferences';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import {GameplayPauseContext} from '@/lib/canonicalShell/GameplayPause';
import {TriTowersBoard,type TriTowersBoardView} from '@/components/triTowers/TriTowersBoard';
import '@/components/triTowers/triTowers.css';
import rules4 from '@/lib/triTowers/rules-v4.json';

const root=createRoot(document.getElementById('root')!);
const rules={...rules4,version:'tri-towers/5'};
const actor='00000000-0000-4000-8000-000000000001';
const cards=Array.from({length:28},(_,i)=>i<18?null:i);
function project(mode:string,phase:TriTowersBoardView['phase'],round:number,played=false,elapsed=0){
 const asyncMode=mode==='Async',live=mode==='Live',playing=phase==='playing',ready=phase==='ready';
 const key=mode+':'+round,label='Round '+round+(mode==='Arcade'?(round===3?' · Bonus':' of 2'):'');
 const now=100000+elapsed;
 const view={rules,phase,cards,removed:played?[18]:[],waste:played?18:17,stockRemaining:23,run:played?1:0,highRun:1,
  deadline:100000+(ready?rules.readyMs:playing?rules.stageMs:phase==='intro'?rules.roundIntroMs:rules.holdMs)};
 const result=phase==='stage_complete'?{id:key+':end',stage:round,reason:'take_score',scoreBefore:0,score:1300,
  stageScore:1300,timeBonus:1200,completedAt:100000,elapsed,displayScore:1300}:null;
 const scores=[{id:actor,name:'You',score:played?100:0,active:true,balance:live?<small className="tri-balance">100 chips</small>:null}];
 if(live)scores.push({...scores[0],id:'00000000-0000-4000-8000-000000000002',name:'Opponent',active:false});
 const pause=asyncMode?{label,action:ready||playing?{disabled:false,pause(){}}:null}:null;
 const compactHeader=live?undefined:asyncMode?{leading:<a>Back</a>,opponent:{name:'Opponent',sealed:true}}:{};
 const record=(intent:{type:string})=>{Object.assign(window,{lastIntent:intent});};
 flushSync(()=>root.render(<VisualPreferencesProvider><ResponsiveGeometryProvider><GameplayPauseContext.Provider value={pause}>
  <div className={asyncMode?'arcade-run async-turn':'arcade-run'} data-shell-presentation-mode="fullscreen">
   <FullscreenGameShell className="tri-scene" title="TriTowers" description={label} activeTab="cards" setActiveTab={()=>{}}
    panel={null} announcement={false} compactHeader={compactHeader} navigation={live?undefined:<nav><button>?</button></nav>}>
    <div className="tri-game" data-tri-towers data-phase={phase}>
     <TriTowersBoard view={view} now={now} result={result} roundKey={key} userId={actor} canAct={playing||ready}
      onIntent={record} scores={scores} takeScore={playing?<button className="tri-take-score" onClick={()=>record({type:'take_score'})}>Take Score</button>:null}/>
    </div>
   </FullscreenGameShell>
  </div>
 </GameplayPauseContext.Provider></ResponsiveGeometryProvider></VisualPreferencesProvider>));
}
Object.assign(window,{project});
