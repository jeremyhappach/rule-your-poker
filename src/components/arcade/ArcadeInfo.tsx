import {RulesContent} from '@/components/rules/RulesContent';
import FiveAliveRules from '@/components/rules/FiveAliveRules';
import '@/components/catalog/catalog.css';
import {useState,type ReactNode} from 'react';
import {Info} from 'lucide-react';
import {GameplayRulesLabel} from '@/components/GameplayRulesLabel';
import {Dialog,DialogContent,DialogDescription,DialogTitle,DialogTrigger} from '@/components/ui/dialog';
import type {ArcadeGame} from '@/lib/arcade/artwork';

export function ArcadeInfo({game,name,ruleset,children,onOpen,banner=false,triggerLabel,gameplayTrigger=false}:{game:ArcadeGame;name:string;ruleset?:string;children?:ReactNode;onOpen?:()=>void;banner?:boolean;triggerLabel?:string;gameplayTrigger?:boolean}){
  const [open,setOpen]=useState(false);
  return <Dialog open={open} onOpenChange={value=>{setOpen(value);if(value)onOpen?.();}}>
    <DialogTrigger asChild><button type="button" className={'arcade-info-button'+(banner?' arcade-info-button--banner':'')+(triggerLabel?' arcade-info-button--labeled':'')} aria-label={name+' rules and info'}>
      {banner?<span className="arcade-info-face" aria-hidden="true">i</span>:gameplayTrigger?<GameplayRulesLabel/>:<Info size={21} aria-hidden="true"/>}{triggerLabel&&<span>{triggerLabel}</span>}
    </button></DialogTrigger>
    <DialogContent className="arcade-info"><DialogTitle>{name} · Rules &amp; info</DialogTitle>
      <DialogDescription>{game==='shootin-stick'?'Aim, set spin and practice your shots.':game!=='yahtzee'?'How to play and compare your scores.':'Coming Soon'}</DialogDescription>
      {open&&(game==='yahtzee'?<p>Arcade rules will be available when this game launches.</p>:game==='five-alive'?<FiveAliveRules/>:<RulesContent game={game} version={ruleset} mode="arcade"/>)}
      {children}
    </DialogContent>
  </Dialog>;
}
