import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import {DelayedTurn} from '@/components/delayed/DelayedTurn';
import '@/index.css';

createRoot(document.getElementById('root')!).render(
 <TooltipProvider><ResponsiveGeometryProvider><BrowserRouter>
  <DelayedTurn childId="child" matchId="match" userId="me"/>
 </BrowserRouter></ResponsiveGeometryProvider></TooltipProvider>
);
