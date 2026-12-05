import {supabase} from '@/integrations/supabase/client';
import {boundedAttempt,UncertainConnection} from '@/lib/connectivity/attempt';
import {connectivityMark} from '@/lib/connectivity/diagnostics';
import type {Intent,WordsSnapshot} from './model';
export interface Command {requestId:string;revision:number;intent:Intent}
export interface WordsTransport {load:()=>Promise<WordsSnapshot>;send:(c:Command)=>Promise<WordsSnapshot>;subscribe:(refresh:()=>void,status:(connected:boolean,error?:unknown)=>void)=>()=>void}
export async function wordsRpc<T>(name:string,args:Record<string,unknown>):Promise<T>{
 const attemptId=crypto.randomUUID();connectivityMark('start','words',args.p_request??args.p_request_id,attemptId);
 try{return await boundedAttempt(async signal=>{
 const {data,error,status}=await supabase.rpc(name as never,args as never).abortSignal(signal);
 if(signal.aborted)throw new UncertainConnection();
 if(error)throw Error(!error.code||status>=500?'Connection uncertain. Reconnect to retry.':error.message);
 const payload:unknown=data;if(payload&&typeof payload==='object'&&'error' in payload)throw Error(String(payload.error));connectivityMark('complete','words',args.p_request??args.p_request_id,attemptId);return payload as T;
 });}catch(e){connectivityMark(e instanceof UncertainConnection?'timeout':'failure','words',args.p_request??args.p_request_id,attemptId);throw e;}
}
export function wordsTransport(id:string):WordsTransport{return {
 load:()=>wordsRpc('ptown_words_snapshot',{p_dealer_game_id:id}),
 send:c=>wordsRpc<WordsSnapshot>('ptown_words_action',{p_dealer_game_id:id,p_request_id:c.requestId,p_revision:c.revision,p_action:c.intent.type,p_items:'items' in c.intent?c.intent.items:null}),
 subscribe:(refresh,status)=>{const channel=supabase.channel(`ptown-words:${id}:${crypto.randomUUID()}`).on('postgres_changes',{event:'*',schema:'public',table:'ptown_words_revisions',filter:`dealer_game_id=eq.${id}`},refresh).subscribe((s,error)=>status(s==='SUBSCRIBED',error??(s==='SUBSCRIBED'?undefined:new Error(`Words subscription: ${s}`))));return()=>{void supabase.removeChannel(channel);};},
};}
