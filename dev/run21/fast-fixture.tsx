import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import {useRun21Local} from '@/hooks/useRun21Local';
import {useArcadeRun} from '@/hooks/useArcadeRun';
import {Run21Felt} from '@/components/run21/Run21Felt';
import {Run21FullscreenActions} from '@/components/run21/Run21PlayerPane';
import {Run21FullscreenView} from '@/components/run21/Run21FullscreenView';
import {DelayedTurn} from '@/components/delayed/DelayedTurn';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import '@/index.css';
import '@/lib/arcade/arcade.css';
const w=window as any,p=w.__fixture;
function Live(){const g=useRun21Local(p.game,p.id);w.__game=g;return <Run21FullscreenView {...g} onIntent={g.onIntent} sessionEnded={false} activeTab="cards" setActiveTab={()=>{}} panel={null} replay={null} onReturnLive={()=>{}} error={g.error&&<p role="alert">{g.error}<button onClick={g.reconnect}>Reconnect</button></p>}/>;}
function Arcade(){const g=useArcadeRun(p.id);w.__game=g;const v=g.snapshot?.view;return <FullscreenGameShell className="run21-space-theme" title="Run21" ready={!!v} activeTab="cards" setActiveTab={()=>{}} panel={null} actions={v&&<Run21FullscreenActions view={v} now={g.now} pending={g.pending} onIntent={g.act}/>}>
 {g.error&&<p role="alert">{g.error}<button onClick={()=>void g.refresh()}>Reconnect</button></p>}
 {v&&<Run21Felt solo layout="fullscreen" view={v} now={g.now} pending={g.pending} placement={g.placement} onIntent={g.act}/>}
 </FullscreenGameShell>;}
createRoot(document.getElementById('root')!).render(<TooltipProvider><ResponsiveGeometryProvider><BrowserRouter>
 {p.kind==='async'?<DelayedTurn childId={p.id} matchId={p.match} userId={p.actor}/>:p.kind==='live'?<Live/>:<Arcade/>}
 </BrowserRouter></ResponsiveGeometryProvider></TooltipProvider>);
