import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import {AccountAccessContext} from '@/lib/accountAccessContext';
import {Run21CaptureOwner} from '@/components/admin/Run21Diagnostics';
import {TriTowersDiagnostics} from '@/components/admin/TriTowersDiagnostics';
import {DelayedTurn} from '@/components/delayed/DelayedTurn';
import '@/index.css';
function Fixture(){const [playing,setPlaying]=useState(false);return <>
 <Run21CaptureOwner/>{playing?<DelayedTurn childId="child" matchId="match" userId="me" onComplete={()=>setPlaying(false)}/>:<><TriTowersDiagnostics/><button onClick={()=>setPlaying(true)}>Play fixture</button></>}
 </>;}
createRoot(document.getElementById('root')!).render(<AccountAccessContext.Provider value={{access:{userId:'me',enabled:true,kid:false,status:'enabled',revision:1,email:'',verified:true,admin:true},reminderOpen:false}}><TooltipProvider><ResponsiveGeometryProvider><BrowserRouter><Fixture/></BrowserRouter></ResponsiveGeometryProvider></TooltipProvider></AccountAccessContext.Provider>);
