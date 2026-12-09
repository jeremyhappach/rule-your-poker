import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import {DelayedTurn} from '@/components/delayed/DelayedTurn';
import '@/index.css';
const props=(window as any).__fixture;
createRoot(document.getElementById('root')!).render(
 <TooltipProvider><ResponsiveGeometryProvider><BrowserRouter>
  <DelayedTurn childId={props.child} matchId={props.match} userId={props.actor}/>
 </BrowserRouter></ResponsiveGeometryProvider></TooltipProvider>
);
