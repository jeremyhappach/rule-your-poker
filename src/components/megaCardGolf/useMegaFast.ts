import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {holeKey,openHole,predictStep,type HoleEnvelope,type MegaSteps} from '@/lib/megaCardGolf/fast';
import type {Intent,MegaView} from '@/lib/megaCardGolf/engine';

type Tail={from:number;actions:Intent[]};
type Local={key:string;deck:number[];base:MegaView;tail:Tail;views:MegaView[]};
const storageKey=(key:string)=>'ptown:mega:pending:'+key;
function save(key:string,tail:Tail){
 if(tail.actions.length)sessionStorage.setItem(storageKey(key),JSON.stringify(tail));
 else sessionStorage.removeItem(storageKey(key));
}
function restore(key:string,view:MegaView):Tail{
 const raw=sessionStorage.getItem(storageKey(key));
 if(raw){
  const saved=JSON.parse(raw) as Tail;
  if(saved.from===view.revision&&Array.isArray(saved.actions)&&saved.actions.length<=100)return saved;
  sessionStorage.removeItem(storageKey(key));
 }
 return {from:view.revision,actions:[]};
}
function sameBoard(a:MegaView,b:MegaView){
 return a.phase===b.phase&&a.status===b.status&&a.pending===b.pending&&a.draws===b.draws&&
  a.discards===b.discards&&a.discardTop===b.discardTop&&a.cards.every((c,i)=>b.cards[i]===c);
}
function replay(key:string,deck:number[],base:MegaView,tail:Tail){
 const views:MegaView[]=[];
 for(const action of tail.actions)views.push(predictStep(views.at(-1)??base,deck,action,base.serverAt));
 return {key,deck,base,tail,views};
}

// Only masked predictions feed presentation. The normal adapters retain request
// receipts, connectivity recovery, deadline handling and terminal navigation.
export function useMegaFast(base:MegaView|null,envelope:HoleEnvelope|undefined,user:string,now:number,
 pending:boolean,enabled:boolean,send:(batch:MegaSteps)=>unknown){
 const key=base&&envelope?holeKey(base,user):'';
 const [local,setLocal]=useState<Local|null>(null),[fallback,setFallback]=useState('');
 const [reset,setReset]=useState(0),retry=useRef(false);
 const sent=useRef(''),guard=useRef<MegaView|null>(null);
 const current=local?.key===key?local:null;
 const transport=useRef(send);transport.current=send;
 useLayoutEffect(()=>{
  if(!key||!base||!envelope){
   if(local&&base?.id===local.base.id&&(base.phase==='scoring'||base.hole!==local.base.hole)){
    try{sessionStorage.removeItem(storageKey(local.key));}catch{}
   }
   setLocal(null);sent.current='';return;
  }
  if(fallback===key)return;
  let alive=true;
  function fail(){
   if(!alive)return;
   try{sessionStorage.removeItem(storageKey(key));}catch{}
   setLocal(null);setFallback(key);setReset(n=>n+1);
  }
  if(!current){
   sent.current='';
   if('cached' in envelope){setFallback(key);return;}
   void openHole(envelope,base,user).then(deck=>{
    if(alive)setLocal(replay(key,deck,base,restore(key,base)));
   }).catch(fail);
  }else if(base.revision!==current.base.revision||base.deadline!==current.base.deadline){
   try{
    const accepted=base.revision-current.tail.from;
    const expected=accepted===0?current.base:current.views[accepted-1];
    // A second device can have won the revision race. Never transplant its tail.
    const matches=expected&&sameBoard(expected,base);
    if(!matches)setReset(n=>n+1);
    const actions=matches?current.tail.actions.slice(accepted):[];
    const tail={from:base.revision,actions};
    save(key,tail);sent.current='';setLocal(replay(key,current.deck,base,tail));
   }catch{fail();}
  }
  return()=>{alive=false;};
 },[key,base,envelope,user,current,fallback]);
 const prediction=current?.views.at(-1);
 const finishing=prediction?.phase==='scoring';
 const view=(finishing?current?.views.at(-2):prediction)??base;
 const ready=!!current&&enabled&&!!base&&now<base.deadline;
 useEffect(()=>{
  if(!ready){retry.current=true;return;}
  if(retry.current&&!pending){retry.current=false;sent.current='';}
  if(!current||pending||!current.tail.actions.length||current.base.revision!==base?.revision)return;
  const stamp=key+':'+current.tail.from;
  if(sent.current===stamp)return;
  sent.current=stamp;
  void transport.current({type:'mega_steps',hole:base.hole,...current.tail});
 },[current,ready,pending,key,base]);
 function act(action:Intent){
  if(!ready||!view||finishing||guard.current===view||document.hidden||!navigator.onLine)return false;
  guard.current=view;
  try{
   const next=predictStep(view,current.deck,action,now);
   const tail={...current.tail,actions:[...current.tail.actions,action]};
   save(key,tail);
   setLocal({...current,tail,views:[...current.views,next]});
   return true;
  }catch{guard.current=null;setFallback(key);setLocal(null);setReset(n=>n+1);return false;}
 }
 return {reset,view,act,local:!!current,blocked:!!key&&fallback!==key&&(!ready||finishing),buffered:!!current?.tail.actions.length};
}
