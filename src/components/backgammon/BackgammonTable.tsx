import {useCallback,useEffect,useRef} from 'react';
import {MobileChatPanel} from '@/components/MobileChatPanel';
import BackgammonRules from '@/components/rules/BackgammonRules';
import {useGameChatContext} from '@/hooks/GameChatContext';
import {useAnnouncements} from '@/lib/canonicalShell/announcements';
import type {ShellTabId} from '@/lib/canonicalShell/ShellTabBar';
import type {ChipPresentationBatch} from '@/lib/canonicalShell/ChipPresentationLedger';
import {useChipPresentationCursorState,useChipTransferPresentationAdmission,usePresentationPlayerChipBalance} from '@/lib/canonicalShell/ChipTransportProvider';
import {celebrateCanonicalWinner} from '@/lib/canonicalShell/winnerCelebration';
import {matchesBatch,resultText} from './projection';
import {BackgammonView,MoveHistory} from './BackgammonView';
import {useBackgammon} from './useBackgammon';

interface Props {
  dealerGameId:string;userId:string;activeTab:ShellTabId;setActiveTab:(tab:ShellTabId)=>void;
  sessionEnded:boolean;liveEntry?:boolean;
  onTerminalActive:(active:boolean)=>void;onTerminalComplete:(token:string)=>void;
}
function Balance({id,seat,fallback}:{id:string;seat:number;fallback:number}){
  const chips=usePresentationPlayerChipBalance(id,fallback);
  return <b data-chip-center={seat} data-chip-reaction-target={seat}>{chips}</b>;
}

export function BackgammonTable(props:Props){
  const game=useBackgammon(props.dealerGameId,props.userId,'live'),v=game.view;
  const chat=useGameChatContext(),announcements=useAnnouncements();
  const live=useRef(false),announced=useRef(false),done=useRef(false),callbacks=useRef(props);
  callbacks.current=props;
  const admit=useCallback((b:ChipPresentationBatch)=>b.dealer_game_id!==props.dealerGameId||
    !!v&&!props.sessionEnded&&matchesBatch(v,b),[v,props.sessionEnded,props.dealerGameId]);
  useChipTransferPresentationAdmission(admit);
  const valid=v?.batch&&matchesBatch(v,v.batch);
  const cursor=useChipPresentationCursorState(valid?v!.batch!.cursor:null);
  useEffect(()=>{
    if(!v||props.sessionEnded||done.current)return;
    if(!v.terminal){live.current=true;return;}
    const {deadline,resultId}=v.terminal;
    if(!announced.current){
      announced.current=true;
      callbacks.current.onTerminalActive(true);
      if(live.current&&deadline>v.serverAt){
        announcements.emit({id:'match_win:backgammon:'+resultId,type:'match_win',
          scope:{dealerGameId:v.identity.sessionId,roundId:v.identity.roundId},
          payload:{text:resultText(v)},ttlMs:deadline-v.serverAt});
        celebrateCanonicalWinner(resultId,v.viewerId,v.winnerIds,v.viewerId===v.winnerIds?.[0],false);
      }
    }
    if(!v.finished||!valid||!['settled','reconciled'].includes(cursor))return;
    done.current=true;
    callbacks.current.onTerminalComplete(`backgammon|winseq|${v.identity.sessionId}|${v.id}|1|${resultId}|${v.identity.roundId}`);
    callbacks.current.onTerminalActive(false);
  },[v,cursor,valid,announcements,props.sessionEnded]);
  const panel=props.activeTab==='chat'?<MobileChatPanel messages={chat.allMessages} onSend={chat.sendMessage}
    isSending={chat.isSending} currentUserId={props.userId}/>:props.activeTab==='lobby'?<BackgammonRules/>:v&&<MoveHistory view={v}/>;
  return <BackgammonView {...game} {...props} panel={panel}
    error={game.error||(v?.terminal&&!valid?'Restoring settlement…':'')}
    balance={id=><Balance id={id} seat={v!.players.find(p=>p.id===id)!.seat} fallback={v!.balances?.[id]??0}/>}/>;
}
