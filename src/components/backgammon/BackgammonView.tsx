import {useLayoutEffect,useRef,useState,type PointerEvent,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import {GameplayScore} from '@/lib/canonicalShell/CompactGameplayHeader';
import type {ShellTabId} from '@/lib/canonicalShell/ShellTabBar';
import {displayDice,project,resultText,type Intent,type Position,type Projection,type Step} from './projection';
import {paint} from './paint';
import './backgammon.css';

interface Props {
  view:Position|null; connected:boolean; pending:boolean; error:string;
  act:(intent:Intent)=>void; reconnect:()=>void;
  activeTab:ShellTabId; setActiveTab:(id:ShellTabId)=>void; panel:ReactNode;
  navigation?:ReactNode; leading?:ReactNode; balance?:(id:string)=>ReactNode;
  sessionEnded?:boolean; readOnly?:boolean; exit?:ReactNode;
}

function point(node:EventTarget|null){
  return node instanceof Element?Number(node.closest<HTMLElement>('[data-action]')?.dataset.action?.split('-')[1]):NaN;
}

function Surface({model,choose}:{model:Projection;choose:(target:number,from?:number)=>void}){
  const ref=useRef<HTMLDivElement>(null);
  const [size,resize]=useState([0,0]);
  const drag=useRef<{id:number;from:number;x:number;y:number}>();
  const [ghost,move]=useState<{left:number;top:number}|null>(null);
  useLayoutEffect(()=>{
    const observer=new ResizeObserver(([entry])=>resize([entry.contentRect.width,entry.contentRect.height]));
    observer.observe(ref.current!);
    return ()=>observer.disconnect();
  },[]);
  const [w,h]=size;
  function pointerMove(e:PointerEvent<HTMLDivElement>){
    const d=drag.current;
    if(!d||d.id!==e.pointerId||!model.moves.some(m=>m[0]===d.from))return;
    if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return;
    const rect=e.currentTarget.getBoundingClientRect();
    move({left:e.clientX-rect.left,top:e.clientY-rect.top});
  }
  return <div ref={ref} className="bg-surface"
    onPointerDown={e=>{
      const from=point(e.target);
      if(!e.isPrimary||e.button!==0||!from)return;
      drag.current={id:e.pointerId,from,x:e.clientX,y:e.clientY};
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={pointerMove}
    onPointerCancel={()=>{drag.current=undefined;move(null);}}
    onPointerUp={e=>{
      const d=drag.current;
      if(!d||d.id!==e.pointerId)return;
      drag.current=undefined;move(null);
      const target=point(document.elementFromPoint(e.clientX,e.clientY));
      if(target===d.from)choose(target);
      else if(Number.isFinite(target))choose(target,d.from);
    }}
    onClick={e=>{if(e.detail===0)choose(point(e.target));}}>
    {w>0&&h>0&&<div className="bg-art" dangerouslySetInnerHTML={{__html:paint(model,w,h)}}/>}
    {ghost&&<div className="bg-ghost" style={ghost}/>}
  </div>;
}

function Die({value,spent,red}:{value:number;spent:boolean;red:boolean}){
  const pips=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][value-1];
  return <span className="bg-die" data-used={spent} data-red={red} aria-label={'Die '+value+(spent?', played':'')}>
    {pips.map(p=><i key={p} style={{gridArea:`${1+Math.floor(p/3)} / ${1+p%3}`}}/>)}
  </span>;
}

function Gameplay(props:Props&{view:Position;onOff:(total:number)=>void}){
  const {view:v,act,connected,pending,reconnect,error,readOnly,balance,exit}=props;
  const [draft,stage]=useState<Step[]>([]),[selected,select]=useState<number|null>(null);
  const host=useRef<HTMLSpanElement>(null);
  const [layer,setLayer]=useState<Element|null>(null);
  useLayoutEffect(()=>setLayer(host.current!.parentElement!.querySelector('[data-canonical-felt-interaction-layer]')),[]);
  const p=project(v,draft,selected);
  const active=v.canAct&&!readOnly&&connected&&!pending&&!v.paused&&!error;
  const live=v.mode==='live',mine=v.viewerId===v.players[1].id?1:0;
  const mineToPlay=v.actor===v.viewerId;
  const actor=v.players.find(x=>x.id===v.actor);
  const last=v.history.at(-1);
  const legalDouble=live&&v.phase==='roll'&&v.cube<v.rules.liveCubeCap&&(v.owner===null||v.owner===mine);
  const home=p.moves.some(([src,to])=>src===p.selected&&to===0);
  function choose(target:number,from=p.selected){
    if(!active||!Number.isFinite(target))return;
    const next=p.moves.find(([a,b])=>a===from&&b===target);
    if(!next){
      if(p.moves.some(m=>m[0]===target))select(selected===target?null:target);
      return;
    }
    const path=[...draft,next];
    select(null);stage(path);
    const projected=project(v,path,null);
    props.onOff(projected.ownOff);
    if(!projected.moves.length)act({type:'play',steps:path});
  }
  const label=error||(!connected?'Reconnecting…':pending?'Sending…':v.paused?'Paused':
    v.phase==='complete'?resultText(v):v.phase==='offer'?v.players[v.turnIndex].name+' offers '+(2*v.cube)+'×':
    !mineToPlay||readOnly?(actor?.name??'Opponent')+' to play':
    v.phase==='roll'?(last?.passed?'Opponent blocked · Your turn':'Your turn'):
    p.selected===25?'Enter from bar':p.selected?'Choose destination':v.turn===1?'You start':p.ownOff?'Your turn · '+(15-p.ownOff)+' left':'Your turn');
  const dice=displayDice(v);
  return <><span hidden ref={host}/>{layer&&createPortal(
    <div className="bg-play">
      {balance&&<div className="bg-balances">
        <span>Ivory {balance(v.players[mine].id)}</span>
        <span>{v.cube}× · {v.owner===null?'Centered':v.players[v.owner].name+' owns cube'}</span>
        <span>{balance(v.players[1-mine].id)} Ruby</span>
      </div>}
      <Surface model={active?p:{...p,moves:[],selected:null}} choose={choose}/>
      <div className="bg-controls">
        {dice.length>0&&v.phase!=='complete'&&<div className="bg-dice">
          {dice.map((d,i)=><Die key={i} value={d} spent={p.used[i]} red={v.turn===1?i!==mine:v.turnIndex!==mine}/>)}
        </div>}
        <strong aria-live="polite">{label}</strong>
        {(!connected||error)?<button onClick={reconnect}>Reconnect</button>:active&&<>
          {v.phase==='roll'&&<>
            {legalDouble&&<button onClick={()=>act({type:'double'})}>Double {2*v.cube}×</button>}
            <button className="bg-main" onClick={()=>act({type:'roll'})}>Roll</button>
          </>}
          {v.phase==='offer'&&<>
            <button onClick={()=>act({type:'drop'})}>Drop −${v.cube*v.stake}</button>
            <button className="bg-main" onClick={()=>act({type:'take'})}>Take {2*v.cube}×</button>
          </>}
          {!!draft.length&&<button onClick={()=>{const earlier=draft.slice(0,-1);stage(earlier);props.onOff(project(v,earlier,null).ownOff);select(null);}}>Undo</button>}
          {home&&<button className="bg-main" onClick={()=>choose(0)}>Bear off</button>}
        </>}
        {exit}
      </div>
    </div>,layer)}</>;
}

export function BackgammonView(props:Props){
  const {view:v,activeTab,setActiveTab,panel,navigation,leading,sessionEnded}=props;
  const mine=v?.viewerId===v?.players[1].id?1:0;
  const p=v&&project(v,[],null);
  const own=v?.players[mine],peer=v?.players[1-mine];
  const async=v?.mode==='async';
  const key=v&&[v.id,v.identity.roundId,v.viewerId,v.revision].join(':');
  const [draftOff,setOff]=useState<{key:string;total:number}>();
  const ownOff=draftOff&&draftOff.key===key?draftOff.total:p?.ownOff;
  return <FullscreenGameShell className="backgammon" title="Backgammon" description={v?'Turn '+v.turn:'Connecting…'}
    activeTab={activeTab} setActiveTab={setActiveTab} navigation={navigation}
    panel={panel} sessionEnded={sessionEnded} ready={!!v} panelDescription="Backgammon · checkers borne off appear beside each name."
    announcement={async?<></>:undefined}
    compactHeader={{leading,status:v?(async?'Async · ':'')+'Borne off':undefined,
      own:own&&p&&<GameplayScore name={own.name} total={ownOff}/>,
      opponent:peer&&p?{name:peer.name,total:p.theirOff}:undefined,
      detail:v&&<span>${v.stake} · ${v.stake*(async?3:3*v.rules.liveCubeCap)} max</span>}}>
    {!sessionEnded&&(v?<Gameplay key={key} onOff={total=>setOff({key,total})} {...props} view={v}/>:
      <div className="bg-loading" role="status">{props.error||'Restoring board…'}{props.error&&<button onClick={props.reconnect}>Reconnect</button>}</div>)}
  </FullscreenGameShell>;
}

export function MoveHistory({view:v}:{view:Position}){
  return <ol className="space-y-2">{[...v.history].reverse().map((event,i)=><li key={i}>
    {event.turn} · {v.players[event.player].name} · {event.type} {event.dice?.join(' + ')}
    {event.passed?' · blocked':event.steps?.map(([a,b])=>' · '+(a===25?'Bar':a)+' → '+(b||'Off'))}
  </li>)}</ol>;
}
