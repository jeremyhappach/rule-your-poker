import React,{lazy,Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,useLocation} from 'react-router-dom';
import {NotificationProvider} from '@/components/delayed/NotificationBell';
import {LobbyBanner} from '@/components/midnight/LobbyBanner';
import '@/index.css';
const List=lazy(()=>import('@/pages/Delayed').then(m=>({default:m.MatchList})));
function Route(){
 const {pathname}=useLocation();
 return <main className="midnight-lobby"><LobbyBanner/>{pathname==='/delayed'&&<Suspense><List userId={window.viewer}/></Suspense>}</main>;
}
createRoot(document.getElementById('root')).render(<BrowserRouter><NotificationProvider><Route/></NotificationProvider></BrowserRouter>);
