import {NavLink} from 'react-router-dom';
import bridge from '@/assets/peoria-bridge-mobile.jpg';
import {useAsyncActionCount,useAsyncActivity} from '@/components/delayed/AsyncActivity';
import './midnight.css';
export type LobbyMode='multiplayer'|'async'|'arcade';
export function LobbyBanner({disabled=false}:{disabled?:boolean}){
  const count=useAsyncActionCount(),activity=useAsyncActivity();
  return <section className="midnight-banner" aria-label="Peoria Poker League"><img src={bridge} alt="I-74 Bridge, Peoria Illinois"/><div className="midnight-brand"><span aria-hidden="true">♠</span><h1>Peoria Poker League</h1></div><nav style={{visibility:activity&&!activity.ready?'hidden':undefined}} className="midnight-mode-tabs" aria-label="Game modes">{[{path:'/',label:'Live'},{path:'/delayed',label:`Async${count>0?' ('+count+')':''}`},{path:'/arcade',label:'Arcade'}].map(tab=><NavLink key={tab.path} end to={tab.path} data-activity={tab.path==='/delayed'&&count>0||undefined} aria-disabled={disabled||undefined} onClick={e=>{if(disabled)e.preventDefault();}}>{tab.label}</NavLink>)}</nav></section>;
}
