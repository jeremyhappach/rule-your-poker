import {createRoot} from 'react-dom/client';
import {BrowserRouter,Route,Routes} from 'react-router-dom';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import {AsyncActivityProvider} from '@/components/delayed/AsyncActivity';
import {LobbyBanner} from '@/components/midnight/LobbyBanner';
import Delayed from '@/pages/Delayed';
import '@/index.css';
createRoot(document.getElementById('root')!).render(<TooltipProvider><ResponsiveGeometryProvider><BrowserRouter>
 <AsyncActivityProvider userId="me"><LobbyBanner/><Routes><Route path="/delayed/*" element={<Delayed/>}/>
 <Route path="/delayed/:matchId" element={<Delayed/>}/><Route path="/delayed/:matchId/play/:childId" element={<Delayed/>}/></Routes></AsyncActivityProvider>
</BrowserRouter></ResponsiveGeometryProvider></TooltipProvider>);
