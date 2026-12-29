import {useEffect,useRef,useState} from 'react';
import {Link,useNavigate,type LinkProps} from 'react-router-dom';
import {prepareAsyncTransition} from '@/lib/delayed/preparedTransition';

export function TurnReviewLink({matchId,childId,userId,className}:{matchId:string;childId:string;userId:string;className:string}){
 return <AsyncResultLink userId={userId} className={className} to={'/delayed/'+matchId+'?review='+childId}>Take Turn</AsyncResultLink>;
}

/** The current page remains mounted while a clicked result is prepared. */
export function AsyncResultLink({userId,to,state,children,...props}:LinkProps&{userId:string;to:string}){
 const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const navigate=useNavigate(),busy=useRef(false),[pending,setPending]=useState(false),[error,setError]=useState('');
 return <><Link {...props} to={to} state={state} aria-busy={pending||undefined} onClick={event=>{
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();if(busy.current)return;busy.current=true;setPending(true);setError('');
  void prepareAsyncTransition(to,userId).then(prepared=>{if(alive.current)navigate(prepared.asyncDestination??to,{state:{...state,...prepared}});}).catch(()=>{if(alive.current)setError('Unable to prepare results. Try again.');}).finally(()=>{busy.current=false;if(alive.current)setPending(false);});
 }}>{children}</Link>{error&&<p role="alert">{error}</p>}</>;
}
