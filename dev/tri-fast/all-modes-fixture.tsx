import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import {SoloTriTowers} from '@/components/arcade/SoloTriTowers';
import {useTriTowers} from '@/hooks/useTriTowers';
import {TriTowersView} from '@/components/triTowers/TriTowersView';
import {platformAudio} from '@/lib/audio/platformAudio';
import '@/index.css';
import '@/lib/arcade/arcade.css';
const w=window as any,props=w.__fixture;
w.__sounds=[];const follow=platformAudio.follow.bind(platformAudio);
platformAudio.follow=(event:any)=>{w.__sounds.push(event.id);return follow(event);};
function Live(){const game=useTriTowers(props.id);return game.view?<TriTowersView {...game} userId={props.actor} view={game.view} onIntent={game.act} activeTab="cards" setActiveTab={()=>{}} panel={null} error={game.error}/>:<p>Restoring…</p>;}
createRoot(document.getElementById('root')!).render(<TooltipProvider><ResponsiveGeometryProvider><BrowserRouter>
 {props.kind==='arcade'?<SoloTriTowers runId={props.id} userId={props.actor}/>:<div className="arcade-run" data-shell-presentation-mode="fullscreen"><Live/></div>}
</BrowserRouter></ResponsiveGeometryProvider></TooltipProvider>);
