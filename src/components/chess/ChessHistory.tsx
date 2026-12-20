import {useEffect,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {watchChessHistory} from '@/hooks/useReopenedChess';
import {Sheet,SheetContent,SheetDescription,SheetTitle} from '@/components/ui/sheet';
import type {ComponentProps} from 'react';
import {ChessReplay} from './ChessReplay';
import './chess.css';
export {ChessReplay as ChessFinalPosition};
export type ChessSavedPosition=ComponentProps<typeof ChessReplay>['view'];
type Saved={id:string;sessionId:string;completedAt:number;state:ChessSavedPosition};
export function ChessSavedHistory({mode,matchId,id}:{mode:'live'|'async';matchId?:string;id?:string}){
 const [rows,setRows]=useState<Saved[]|null>(null),[error,setError]=useState(''),[attempt,retry]=useState(0);
 useEffect(()=>{
  let alive=true,epoch=0;setRows(null);setError('');
  const load=async()=>{
   const ticket=++epoch;
   try{
    const {data,error}=await (supabase.rpc as any)('chess_history',{p_mode:mode,p_match:matchId??null,p_id:id??null});
    if(!alive||ticket!==epoch)return;
    if(error||!Array.isArray(data))throw Error();
    setRows(data);setError('');
   }catch{if(alive&&ticket===epoch)setError('Saved Chess boards could not be loaded.');}
  };
  void load();
  const stop=watchChessHistory(mode,matchId,id,load);
  return ()=>{alive=false;stop();};
 },[mode,matchId,id,attempt]);
 if(error)return <div role="alert"><p>{error}</p><button onClick={()=>retry(n=>n+1)}>Retry</button></div>;
 if(!rows)return <p role="status">Loading saved Chess boards…</p>;
 if(!rows.length)return <p>No completed Chess games to show.</p>;
 return <div className="chess-saved-history">{rows.map(row=><details key={row.id} open={rows.length===1||undefined}><summary>P-Town Chess · {new Date(row.completedAt).toLocaleString()}</summary><ChessReplay view={row.state}/></details>)}{rows.length===50&&<p>Showing the 50 most recent Chess games.</p>}</div>;
}
export function ChessHistoryButton({mode,matchId,id,onOpenChange,label='History'}:{mode:'live'|'async';matchId?:string;id?:string;onOpenChange?:(open:boolean)=>void;label?:string}){
 const [open,setOpen]=useState(false);const change=(value:boolean)=>{setOpen(value);onOpenChange?.(value);};
 return <><button className="chess-history-button" onClick={()=>change(true)}>{label}</button><Sheet open={open} onOpenChange={change}><SheetContent className="fullscreen-game-panel"><SheetTitle>P-Town Chess · History</SheetTitle><SheetDescription>Replay completed games and export PGN.</SheetDescription><div className="fullscreen-game-panel-body">{open&&<ChessSavedHistory mode={mode} matchId={matchId} id={id}/>}</div></SheetContent></Sheet></>;
}
