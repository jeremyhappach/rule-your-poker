import {createRoot} from 'react-dom/client';
import {useState} from 'react';
import {AccountAccessContext} from '@/lib/accountAccessContext';
import {Run21CaptureOwner,Run21CaptureIndicator,Run21Diagnostics} from '@/components/admin/Run21Diagnostics';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Tabs,TabsList,TabsTrigger,TabsContent} from '@/components/ui/tabs';
import {Button} from '@/components/ui/button';
import {BrowserRouter} from 'react-router-dom';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import {DelayedTurn} from '@/components/delayed/DelayedTurn';
import {onAsyncActivityInvalidated} from '@/lib/delayed/activityUpdates';
import '@/index.css';
import '@/lib/delayed/delayed.css';
// An unrelated activity refresh may outlive the move; it must not gate admission.
onAsyncActivityInvalidated(()=>{void fetch('/fixture-activity');});
function Fixture(){const [settings,setSettings]=useState(false),[playing,setPlaying]=useState(false);return <AccountAccessContext.Provider value={{access:{userId:'fixture-admin',admin:true,enabled:true,kid:false,status:'enabled',revision:1,email:'',verified:true},reminderOpen:false}}><Run21CaptureOwner/>
 <header><Button onClick={()=>setSettings(true)}>Profile Settings</Button><Button onClick={()=>setPlaying(true)}>Play fixture round</Button><Run21CaptureIndicator/></header>
 <Dialog open={settings} onOpenChange={setSettings}><DialogContent><DialogTitle>Settings</DialogTitle><DialogDescription>Offline control fixture</DialogDescription><Tabs defaultValue="profile"><TabsList><TabsTrigger value="profile">Profile</TabsTrigger><TabsTrigger value="admin">Admin</TabsTrigger></TabsList><TabsContent value="profile">Fixture profile</TabsContent><TabsContent value="admin"><Run21Diagnostics/></TabsContent></Tabs></DialogContent></Dialog>
 {playing&&<DelayedTurn childId="child" matchId="match" userId="me" autoStart/>}</AccountAccessContext.Provider>;}
createRoot(document.getElementById('root')!).render(<TooltipProvider><ResponsiveGeometryProvider><BrowserRouter><Fixture/></BrowserRouter></ResponsiveGeometryProvider></TooltipProvider>);
