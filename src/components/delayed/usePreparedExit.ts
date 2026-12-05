import {useCallback,useEffect,useRef,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {prepareAsyncTransition} from '@/lib/delayed/preparedTransition';

/** A completed game stays mounted until its next route is ready. */
export function usePreparedExit(userId:string){
 const navigate=useNavigate(),alive=useRef(true),destination=useRef(''),busy=useRef(false),[error,setError]=useState('');
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const leave=useCallback((path:string)=>{
  if(busy.current||destination.current===path)return;
  destination.current=path;busy.current=true;setError('');
  void prepareAsyncTransition(path,userId).then(state=>{if(alive.current)navigate(state?.asyncDestination??path,{replace:true,state});}).catch(()=>{if(alive.current)setError('Unable to prepare the next screen. Retry to continue.');}).finally(()=>{busy.current=false;});
 },[navigate,userId]);
 return {leave,error,retry:()=>{const path=destination.current;destination.current='';leave(path);}};
}
