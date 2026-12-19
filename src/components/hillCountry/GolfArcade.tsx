import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import {arcadeRequest} from '@/lib/arcade/client';
import {useIsAdmin} from '@/hooks/useIsAdmin';
import {mountGolf} from './client.mjs';
import layout from './index.html?raw';
import css from './play.css?inline';
import tee from './tee.webp';
import wide from './wide.webp';
import green from './green.webp';

const request=(body:Record<string,unknown>)=>arcadeRequest({...body,game:'hill-country'});
const markup=layout.slice(layout.indexOf('<div class="phone"'),layout.indexOf('<script'))
  .replace(' data-canonical-felt-interaction-layer','');
function Board({userId}:{userId:string}){
  const target=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const root=target.current.shadowRoot??target.current.attachShadow({mode:'open'});
    // All markup is static and checked in. Game and leaderboard values use textContent.
    root.innerHTML='<style>'+css+'#hillview{width:100%;height:100%;}#hillview .phone{--top:0px;--bottom:0px;--left:0px;--right:0px}</style><div id="hillview">'+markup+'</div>';
    const key=(id:string)=>'hill-country/'+userId+'/'+id;
    const storage={
      setItem:(id:string,v:string)=>localStorage.setItem(key(id),v),
      getItem:(id:string)=>localStorage.getItem(key(id)),
      removeItem:(id:string)=>localStorage.removeItem(key(id))
    };
    const stop=mountGolf(root,{request,storage,images:{tee,green,wide}});
    return ()=>{stop();root.replaceChildren();};
  },[userId]);
  return <main className="arcade-run hill-admin" data-shell-presentation-mode="fullscreen">
    <style>{'.hill-admin .fullscreen-game-actions{display:none}.hill-admin .fullscreen-game{padding:0;gap:0}.hill-admin .fullscreen-game-toolbar{padding:4px 14px;min-height:44px}.hill-admin a{color:#ffdb8e}'}</style>
    <FullscreenGameShell title="Golf" description="Admin Arcade" gameplay={false} activeTab="cards"
      setActiveTab={()=>{}} navigation={<Link to="/arcade">Back to Arcade</Link>} panel={null} announcement={<></>}>
      <div ref={target} style={{position:'absolute',inset:0}}/>
    </FullscreenGameShell>
  </main>;
}
export default function GolfArcade({userId}:{userId:string}){
  const {isAdmin,loading}=useIsAdmin(userId);
  const [checked,setChecked]=useState<'loading'|'open'|'closed'>('loading');
  useEffect(()=>{
    let active=true;
    if(isAdmin)request({op:'access'}).then(()=>{if(active)setChecked('open');},()=>{if(active)setChecked('closed');});
    return ()=>{active=false;};
  },[userId,isAdmin]);
  if(loading||(isAdmin&&checked==='loading'))return <main className="arcade-page">Connecting…</main>;
  if(!isAdmin||checked!=='open')return <main className="arcade-page"><p>This game is unavailable.</p><Link to="/arcade">Back to Arcade</Link></main>;
  return <Board userId={userId}/>;
}
