import { useContext,useRef,useState, type ReactNode } from 'react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { ShellAnnouncementRail } from './ShellHudChrome';
import type { ShellTabId } from './ShellTabBar';
import './fullscreenGameShell.css';
import {usePresentationSurfaceReady} from './CinematicPresentation';
import {GameplaySoundButton} from '@/components/GameplaySoundButton';
import {GameplayPause,GameplayPauseContext} from './GameplayPause';
import {CompactGameplayHeader,GameplayHeaderSlots,type CompactGameplayHeaderOptions} from './CompactGameplayHeader';

interface Props {
  className?:string;
  ready?: boolean;
  title: string;
  description: string;
  activeTab: ShellTabId;
  setActiveTab: (tab: ShellTabId) => void;
  panel: ReactNode;
  scores?: ReactNode;
  timer?: ReactNode;
  actions?: ReactNode;
  sessionEnded?: boolean;
  children: ReactNode;
  navigation?: ReactNode;
  endControl?: ReactNode;
  announcement?: ReactNode;
  panelTitle?: string;
  panelDescription?: string;
  sessionLabel?: ReactNode;
  gameplay?: boolean;
  compactHeader?: CompactGameplayHeaderOptions;
}

/** Layout only. PersistentTableShell keeps the existing session/overlay providers. */
export function FullscreenGameShell({className="", ready = true, title, description, activeTab, setActiveTab, panel, scores, timer, actions, sessionEnded, children, navigation, endControl, announcement, panelTitle, sessionLabel = 'Session', panelDescription = 'Game clocks continue while this panel is open.', gameplay = true,compactHeader}: Props) {
  usePresentationSurfaceReady('fullscreen', ready);
  const sessionButton = useRef<HTMLButtonElement>(null);
  const [ownSlot,setOwnSlot]=useState<HTMLDivElement|null>(null);
  const [detailSlot,setDetailSlot]=useState<HTMLDivElement|null>(null);
  const [clockSlot,setClockSlot]=useState<HTMLDivElement|null>(null);
  const pause=useContext(GameplayPauseContext);
  const useCompact=!!compactHeader&&gameplay&&!sessionEnded;
  const gameNavigation=navigation??<nav aria-label="Game information">
    <button ref={sessionButton} onClick={() => setActiveTab('lobby')}>{sessionLabel}</button>
    <button onClick={() => setActiveTab('chat')}>Chat</button>
    <button onClick={() => setActiveTab('history')}>History</button>
  </nav>;
  const toolbar = <>
    <div className="fullscreen-game-heading"><strong>{title}</strong>{pause&&gameplay&&ready&&!sessionEnded?<GameplayPause helper={description}/>:<span>{description}</span>}</div>
    {gameplay && ready && !sessionEnded && <GameplaySoundButton />}
    {gameNavigation}
  </>;
  return <section className={`fullscreen-game ${className}`} data-fullscreen-game-shell data-compact-gameplay-header={useCompact||undefined} aria-label={`${title} fullscreen game`}>
    {useCompact?<CompactGameplayHeader {...compactHeader} title={title} round={ready?description:null}
      status={compactHeader.status??(!ready?description:undefined)} sound={ready}
      leading={compactHeader.leading??endControl} controls={<>{gameNavigation}{compactHeader.leading&&endControl}</>}
      slotRefs={{own:setOwnSlot,detail:setDetailSlot,clock:setClockSlot}}/>:
    <header className={endControl ? "fullscreen-game-toolbar arcade-toolbar" : "fullscreen-game-toolbar"}>
      {endControl ? <><div className="arcade-toolbar-main">{toolbar}</div>{endControl}</> : toolbar}
    </header>}
    {!useCompact&&scores&&<div className="fullscreen-game-scores">{scores}</div>}
    {announcement ?? <ShellAnnouncementRail />}
    <main className="fullscreen-game-board" data-fullscreen-board-slot>
      <GameplayHeaderSlots.Provider value={useCompact?{own:ownSlot,detail:detailSlot,clock:clockSlot}:null}>{children}</GameplayHeaderSlots.Provider>
      <div data-canonical-felt-interaction-layer="" className="fullscreen-game-interaction-layer" />
    </main>
    <footer className="fullscreen-game-actions" data-hud-row="pane" data-session-ended={sessionEnded || undefined}>
      {timer}{actions}
    </footer>
    <Sheet open={activeTab !== 'cards'} onOpenChange={open => { if (!open) setActiveTab('cards'); }}>
      <SheetContent className="fullscreen-game-panel" onCloseAutoFocus={event => { if (sessionButton.current) { event.preventDefault(); sessionButton.current.focus(); } }}>
        <SheetTitle>{title} · {panelTitle ?? (activeTab === 'lobby' ? 'Session & rules' : activeTab === 'chat' ? 'Chat' : 'History')}</SheetTitle>
        <SheetDescription>{panelDescription}</SheetDescription>
        <div className="fullscreen-game-panel-body">{panel}</div>
      </SheetContent>
    </Sheet>
  </section>;
}
