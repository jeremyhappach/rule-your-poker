import {useState} from 'react';
import {DartsFormat} from '../darts/DartsFormat';
import {Plus,Minus} from 'lucide-react';
import {findGame} from '@/lib/gameCatalog';
import {gameName} from '@/lib/delayed/client';
import {defaultInviteStake,validInviteStake,reviewConfiguration,type Capabilities,type InviteEntry} from '@/lib/delayed/runback';
import {inviteGroups} from '@/lib/delayed/inviteGroups';
import {AsyncGameArtwork,AsyncGameHeader,AsyncGameTitle,AsyncPickerArtwork} from './AsyncGameHeader';
import {AmountControl} from '@/components/midnight/Settings';
import {BRADLEY} from '@/lib/frolf/identity.mjs';
import FrolfPicker from '@/components/frolf/FrolfPicker';
import CoursePicker,{type RoundConfig} from '../hillCountry/CoursePicker';
import {isGolfRound,golfTitle} from '@/lib/hillCountry/rounds.mjs';
import {MegaCompetitionSettings} from '@/components/megaCardGolf/MegaCompetitionConfig';
import type {MegaCompetitionConfig} from '@/lib/megaCardGolf/competition';

export const inviteGameName=(id:string)=>findGame(id)?.name??gameName(id);
const entryGame=(entry:InviteEntry)=>entry.game==='hill-country'&&(entry.config as RoundConfig)?.course===BRADLEY?'frolf':entry.game;
type EditorProps={
  lineup:InviteEntry[];caps:Capabilities;reviews:ReturnType<typeof reviewConfiguration>[];lineupValid:boolean;
  editing:InviteEntry|null;setEditing:(entry:InviteEntry|null)=>void;
  source:boolean;realMoney:boolean;locked:boolean;collapsed:boolean;
  onCollapse:(value:boolean)=>void;onChange:(value:InviteEntry[])=>void;onPlayMoney:()=>void;
};
export function AsyncLineupEditor({lineup,caps,reviews,lineupValid,editing,setEditing,source,realMoney,locked,collapsed,onCollapse,onChange,onPlayMoney}:EditorProps){
  const [stage,setStage]=useState<'pick'|'configure'|'review'>(source?'review':'pick');
  const [pickingDisc,setPickingDisc]=useState(false);
  const amount=(stake:string)=>realMoney?'$'+stake:stake+' chips';
  const groups=inviteGroups(lineup),index=editing?lineup.findIndex(c=>c.key===editing.key):-1;
  const review=editing?reviewConfiguration(editing,caps,realMoney):null;
  const settings=caps.games.find(g=>g.id===editing?.game);
  const golf=editing?.game==='hill-country';
  const disc=golf&&pickingDisc;
  const variableDisc=disc&&settings?.frolfAsync===true;
  const fixed=settings?.fixedStake&&!variableDisc;
  const course=(editing?.config as RoundConfig)?.course;
  const round=golf&&(disc?course===BRADLEY:isGolfRound(course))?editing.config as RoundConfig:null;
  const issue=golf&&!round?null:review?.issue;
  const invalidStake=!!editing&&!validInviteStake(editing.stake);
  const valid=!!editing&&(!golf||!!round)&&!issue&&!invalidStake;
  const name=disc?'P-Town Frolf':editing?inviteGameName(editing.game):'';
  const newEntry=(game:string):InviteEntry=>({key:editing?.key??crypto.randomUUID(),game,stake:source&&editing&&!caps.games.find(c=>c.id===game)?.fixedStake?editing.stake:defaultInviteStake(game,caps),...(source||game==='shootin-stick'||game==='darts'||game==='mega-card-golf'||game==='hill-country'?{config:structuredClone(caps.games.find(c=>c.id===game)?.rules??null)}:{})});
  const edit=(entry:InviteEntry,frolf=(entry.config as RoundConfig)?.course===BRADLEY)=>{setPickingDisc(frolf);setEditing(structuredClone(entry));setStage('configure');};
  const commit=()=>{if(!valid||locked)return;onChange(index<0?[...lineup,editing!]:lineup.map(c=>c.key===editing!.key?editing!:c));setEditing(null);setStage('review');};
  const remove=(key:string)=>{onChange(lineup.filter(c=>c.key!==key));setEditing(null);setStage('review');};
  return <fieldset className="delayed-form-card" disabled={locked}>
    <legend>Games{lineup.length?' ('+lineup.length+')':''}</legend>
    {collapsed?<>
      <button type="button" className="midnight-games-summary" onClick={()=>{setStage('review');setEditing(null);onCollapse(false);}}>
        {source?'Edit games':'Games'} ({lineup.length})
        <small>{groups.map(g=>`${g.entries.length}× ${amount(g.entries[0].stake)} ${inviteGameName(entryGame(g.entries[0]))}`).join(', ')}</small>
      </button>
      {!locked&&reviews.map(({issue,rules},i)=>issue&&!(source&&lineup[i].game==='chess'&&caps.games.some(g=>g.id==='chess'&&!g.rules))&&<div role="alert" key={lineup[i].key}>
        <strong>Game {i+1} · {inviteGameName(entryGame(lineup[i]))}</strong>
        <p>{issue}</p>
        {rules!==undefined&&<button type="button" className="delayed-secondary" onClick={()=>onChange(lineup.map((c,j)=>j===i?{...c,config:structuredClone(rules)}:c))}>Use current rules for game {i+1}</button>}
      </div>)}
    </>:<>
    {stage==='pick'&&<><h3>Choose game #{index<0?lineup.length+1:index+1}</h3><div className="midnight-tile-grid async-picker-grid">
      {caps.games.filter(game=>realMoney||!game.realOnly).map(game=><button type="button" className="midnight-tile async-brand-surface" data-brand={game.id} data-picker-game={game.id} key={game.id} disabled={source&&!game.rules} onClick={()=>edit(newEntry(game.id),false)}>
        <AsyncPickerArtwork game={game.id} name={inviteGameName(game.id)}/>
      </button>)}
      {caps.games.some(g=>g.id==='hill-country'&&g.rules&&(!realMoney||g.frolfAsync))&&<button type="button" className="midnight-tile" data-picker-game="frolf" onClick={()=>edit({...newEntry('hill-country'),config:null},true)}>
        <AsyncPickerArtwork game="frolf" name={inviteGameName('frolf')}/>
      </button>}
    </div>{lineup.length>0&&<button type="button" onClick={()=>{setEditing(null);setStage('review');}}>Back to review</button>}</>}
    {stage==='configure'&&editing&&<>
      <button type="button" onClick={()=>setStage('pick')}>← Back to games</button>
      <h3>Configure game #{index<0?lineup.length+1:index+1}</h3>
      <div className="midnight-config-card"><AsyncGameHeader realMoney={realMoney} game={disc?'frolf':editing.game} name={name} stake={fixed&&(!disc||round)?settings.stake:undefined}/><div className="midnight-config-controls">
        {!fixed&&(!disc||round)&&<><label htmlFor={'stake-'+editing.key}>Stake</label>
        <AmountControl prefix={realMoney?'$':''} label={'Stake '+(index<0?lineup.length+1:index+1)} id={'stake-'+editing.key} value={editing.stake} invalid={invalidStake} describedBy={invalidStake?'stake-error-'+editing.key:undefined} min={1} max={9999} disabled={locked||(!realMoney&&!source&&!variableDisc)} onChange={stake=>setEditing({...editing,stake})}/>
        {!realMoney&&<small>Play-money stake: {amount(editing.stake)}</small>}</>}
        {editing.game==='backgammon'&&!invalidStake&&<small>Single 1× · Gammon 2× · Backgammon 3× · Maximum loss {realMoney?'$':''}{Number(editing.stake)*3} · No doubling cube</small>}
        {invalidStake&&<p id={'stake-error-'+editing.key} role="alert">Stake must be a whole number from 1 to 9,999.</p>}
        {editing.game==='mega-card-golf'&&!!editing.config&&<MegaCompetitionSettings courses={caps.games.find(g=>g.id===editing.game)?.courses??[]} value={editing.config as MegaCompetitionConfig} disabled={locked} onChange={config=>setEditing({...editing,config})}/>}
        {editing.game==='shootin-stick'&&<p>One rack · Call ball, pocket and route · Submit your whole turn within 72 hours.</p>}
        {editing.game==='darts'&&<DartsFormat value={String((editing.config as {variant?:string})?.variant??'501')} onChange={variant=>setEditing({...editing,config:{...(settings?.rules as object),variant}})}/>}
        {golf&&<>
          {disc?<FrolfPicker value={round} onChange={config=>setEditing({...editing,config})}/>:<CoursePicker value={round} onChange={config=>setEditing({...editing,config})}/>}
          {round&&<small>One stake · 48 hours per hole</small>}
        </>}
        {realMoney&&settings&&(disc?!variableDisc:settings.realQualified===false)&&<button type="button" onClick={onPlayMoney}>Switch match to Fake Money</button>}
        {issue&&<p role="alert">{issue} {review?.rules!==undefined&&<button type="button" onClick={()=>setEditing({...editing,config:structuredClone(review.rules)})}>Use current rules for game {index+1}</button>}</p>}
      </div></div>
      {index>=0&&<div className="midnight-game-editor-actions"><button type="button" disabled={index===0} onClick={()=>{const next=[...lineup];[next[index-1],next[index]]=[next[index],next[index-1]];onChange(next);}}>Move game {index+1} up</button><button type="button" onClick={()=>remove(editing.key)}>Remove game {index+1}</button><button type="button" onClick={()=>{setEditing(null);setStage('review');}}>Cancel edit</button></div>}
      <button type="button" className="midnight-primary" disabled={!valid||locked||(index<0&&lineup.length>=caps.max_children)} onClick={commit}>OK</button>
    </>}
    {stage==='review'&&<><div className="midnight-review-list">{groups.map(group=>{const first=group.entries[0],stakeLabel=amount(first.stake);return <div className="midnight-review-card async-brand-surface" data-brand={entryGame(first)} key={group.key}>
      <span className="midnight-quantity" data-multiple={group.entries.length>1}>{group.entries.length}×</span><button type="button" className="midnight-review-edit" aria-label={`Edit ${inviteGameName(entryGame(first))}, ${stakeLabel}`} onClick={()=>edit(first)}>{(first.config as RoundConfig)?.course===BRADLEY?<strong>P-Town Frolf · Bradley Park Lower · {(first.config as RoundConfig).rounds} / {(first.config as RoundConfig).side}</strong>:<AsyncGameTitle game={first.game} name={inviteGameName(entryGame(first))}/>}<small>{first.game==='darts'?String((first.config as {variant:string}).variant)+' · ':''}{stakeLabel} stake{group.entries.length>1?' each':''}{first.game==='hill-country'&&isGolfRound((first.config as RoundConfig)?.course)?' · '+golfTitle((first.config as RoundConfig).course)+' · '+(first.config as RoundConfig).rounds+' / '+(first.config as RoundConfig).side:''}</small></button><AsyncGameArtwork game={entryGame(first)}/><div className="midnight-review-actions">
      <button type="button" aria-label={`Remove one ${inviteGameName(entryGame(first))}, ${stakeLabel}`} onClick={()=>remove(group.entries.at(-1)!.key)}><Minus size={19}/></button>
      <button type="button" disabled={lineup.length>=caps.max_children} aria-label={`Copy ${inviteGameName(entryGame(first))}, ${stakeLabel}`} onClick={()=>onChange([...lineup,{...structuredClone(first),key:crypto.randomUUID()}])}><Plus size={19}/></button></div>
    </div>;})}</div>
      {reviews.map(({issue},i)=>issue&&<p role="alert" key={lineup[i].key}>Game {i+1} · {inviteGameName(entryGame(lineup[i]))} — {issue}</p>)}
      <button type="button" className="midnight-create" disabled={lineup.length>=caps.max_children||!caps.games.length} onClick={()=>{setEditing(null);setStage('pick');}}>Add Game</button>
      <small>{lineup.length} of {caps.max_children} games · Repeats allowed</small>
      {lineup.length>caps.max_children&&<p role="alert">Only {caps.max_children} games are currently supported. Remove games before sending.</p>}
      <button type="button" className="midnight-primary" disabled={!lineupValid} onClick={()=>onCollapse(true)}>{source?'Done editing':'Choose Opponent'}</button>
    </>}
    </>}
  </fieldset>;
}
