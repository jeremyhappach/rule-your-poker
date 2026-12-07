import {createRoot} from 'react-dom/client';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import Delayed from '@/pages/Delayed';
import '@/index.css';
createRoot(document.getElementById('root')!).render(<TooltipProvider><ResponsiveGeometryProvider><MemoryRouter initialEntries={['/delayed/match']}><Routes>
 <Route path='/delayed' element={<h1>Async lobby destination</h1>}/><Route path='/delayed/:matchId' element={<Delayed/>}/><Route path='/delayed/:matchId/play/:childId' element={<Delayed/>}/>
</Routes></MemoryRouter></ResponsiveGeometryProvider></TooltipProvider>);
