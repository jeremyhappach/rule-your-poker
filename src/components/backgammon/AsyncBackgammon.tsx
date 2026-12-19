import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ChevronLeft} from 'lucide-react';
import {usePreparedExit} from '@/components/delayed/usePreparedExit';
import BackgammonRules from '@/components/rules/BackgammonRules';
import type {ShellTabId} from '@/lib/canonicalShell/ShellTabBar';
import {BackgammonView,MoveHistory} from './BackgammonView';
import {useBackgammon} from './useBackgammon';

export function AsyncBackgammon({matchId,id,userId}:{matchId:string;id:string;userId:string}){
  const [tab,setTab]=useState<ShellTabId>('cards');
  const game=useBackgammon(id,userId,'async',matchId),v=game.view;
  const exit=usePreparedExit(userId),home='/delayed/'+matchId;
  const entry=useRef<number>();
  if(v&&entry.current===undefined)entry.current=v.turn;
  const left=!!v&&v.turn!==entry.current;
  useEffect(()=>{if(left&&!game.pending)exit.leave(home);},[left,game.pending,exit.leave,home]);
  return <div className="async-words-turn">
    <BackgammonView {...game} readOnly={left} activeTab={tab} setActiveTab={setTab}
      leading={<Link to={home} aria-label="Match Home"><ChevronLeft size={20}/></Link>}
      navigation={<nav><button onClick={()=>setTab('lobby')}>Rules</button><button onClick={()=>setTab('history')}>History</button></nav>}
      panel={tab==='history'&&v?<MoveHistory view={v}/>:<BackgammonRules mode="async"/>}
      exit={exit.error?<button onClick={exit.retry}>Retry return</button>:v?.finished?<button onClick={()=>exit.leave(home)}>Match Home</button>:null}/>
  </div>;
}
