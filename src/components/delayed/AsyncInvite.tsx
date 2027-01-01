import {useCallback,useEffect,useRef,useState} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {ArrowDownAZ,History,Info} from 'lucide-react';
import {Dialog,DialogTrigger,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {delayedRpc,realChessTimer,type Home} from '@/lib/delayed/client';
import {asyncExposure} from '@/components/backgammon/result';
import {AsyncLineupEditor} from './AsyncLineupEditor';
import '@/components/midnight/midnight.css';
import {AlertDialog,AlertDialogAction,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogTitle} from '@/components/ui/alert-dialog';
import {defaultInviteStake,validInviteStake,reviewConfiguration,readRunback,reconstructRunback,runbackReturn,saveRunback,supportedRunbackPolicy,validDraftId,type Capabilities,type InviteEntry,type InvitePerson,type RunbackDraft} from '@/lib/delayed/runback';
import {SEALED_POLICY} from '@/lib/delayed/sealedRounds';

export function AsyncInvite({userId=''}:{userId?:string}){
 const navigate=useNavigate(),[query,setQuery]=useSearchParams(),source=query.get('runback');
 const [draftId]=useState(()=>validDraftId(query.get('draft'))?query.get('draft')!:crypto.randomUUID());
 const returnTo=source?runbackReturn(query.get('return'),source):'/delayed';
 const [lineup,setLineup]=useState<InviteEntry[]>([]);
 const [editing,setEditing]=useState<InviteEntry|null>(null);
 const [available,setCaps]=useState<Capabilities>({enabled:false,fake_money_only:true,max_children:1,games:[]});
 const [chessTimer,setChessTimer]=useState<Awaited<ReturnType<typeof realChessTimer>>|null>();
 const [search,setSearch]=useState(''),[sort,setSort]=useState<'username'|'recent'>('recent');
 const [realMoney,setRealMoney]=useState(!source),[draft,setDraft]=useState<RunbackDraft|null>(null),[loaded,setLoaded]=useState(!source);
 const [opponentStage,setOpponentStage]=useState(false);
 const [originalRealMoney,setOriginalRealMoney]=useState(false);
 const [confirmFake,setConfirmFake]=useState(false);
 const sendButton=useRef<HTMLButtonElement>(null);
 const [people,setPeople]=useState<InvitePerson[]>([]),[opponent,setOpponent]=useState<InvitePerson|null>(null),[cursor,setCursor]=useState<unknown>(null),[more,setMore]=useState(false);
 const [loading,setLoading]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState(''),[peopleError,setPeopleError]=useState(''),[storageError,setStorageError]=useState('');
 const edited=useRef(false),request=useRef<string|null>(null),epoch=useRef(0),busy=useRef(false);
 const needsChess=!!source&&loaded&&!draft?.submission&&realMoney&&available.games.some(g=>g.id==='chess')&&
  (!opponentStage||lineup.some(c=>c.game==='chess'));
 useEffect(()=>{
  if(!needsChess||chessTimer!==undefined)return;
  let alive=true;
  void realChessTimer().then(timer=>{if(alive)setChessTimer(timer);}).catch(()=>{if(alive)setChessTimer(null);});
  return()=>{alive=false;};
 },[needsChess,chessTimer]);
 const caps=needsChess?{...available,games:available.games.map(g=>g.id==='chess'
  ?{...g,rules:chessTimer&&g.rules&&typeof g.rules==='object'?{...g.rules,...chessTimer}:undefined}:g)}:available;
 const realAvailable=!caps.fake_money_only,enabled=caps.enabled,maxChildren=caps.max_children;
 const stake=asyncExposure(lineup);
 const policyIssue=!!source&&!draft?.submission&&!supportedRunbackPolicy(draft?.policyVersion);
 const reviews=lineup.map(c=>reviewConfiguration(c,caps,realMoney));
 const lineupValid=lineup.length>0&&lineup.length<=maxChildren&&lineup.every((c,i)=>!reviews[i].issue&&validInviteStake(c.stake));
 const valid=loaded&&!storageError&&!policyIssue&&(!realMoney||realAvailable)&&lineupValid;
 const locked=pending||!!draft?.submission;

 useEffect(()=>{
  if(source&&query.get('draft')!==draftId){const next=new URLSearchParams(query);next.set('draft',draftId);setQuery(next,{replace:true});}
 },[source,draftId,query,setQuery]);
 useEffect(()=>{let alive=true;
  void Promise.all([delayedRpc<Capabilities>('delayed_capabilities'),source?delayedRpc<Home>('delayed_history_detail',{p_match:source}):Promise.resolve(null)]).then(([capabilities,home])=>{
   if(!alive)return;setCaps(capabilities);
   if(home&&source){
    const original=reconstructRunback(home,userId,source),saved=readRunback(userId,draftId,source),value=saved??original;
    if(saved?.sent){navigate('/delayed',{replace:true});return;}
    if(value.opponent.id===original.opponent.id)value.opponent=original.opponent;
    setOriginalRealMoney(original.realMoney);
    setDraft(value);setLineup(value.lineup);setOpponent(value.opponent);setRealMoney(value.realMoney);setLoaded(true);
    setOpponentStage(value.lineup.length>0);
   }else{
    if(capabilities.fake_money_only)setRealMoney(false);
    if(!edited.current)setLineup(old=>old.map(c=>({...c,stake:String(capabilities.games.find(g=>g.id===c.game)?.stake??c.stake)})));
   }
  }).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};
 },[source,userId,draftId,navigate]);
 useEffect(()=>{
  if(!source||!loaded||!draft||!opponent)return;
  try{saveRunback(userId,draftId,{...draft,lineup,opponent,realMoney});setStorageError('');}
  catch(e){setStorageError((e as Error).message);}
 },[source,loaded,draft,lineup,opponent,realMoney,userId,draftId]);

 const loadPeople=useCallback((after:unknown=null)=>{const generation=++epoch.current;setLoading(true);
  void delayedRpc<{items:InvitePerson[];next:unknown;hasMore:boolean}>('delayed_opponent_page',{p_search:search,p_sort:sort,p_after:after}).then(v=>{
   if(generation!==epoch.current)return;const humans=v.items.filter(p=>p.isHuman===true);
   setPeople(old=>after?[...old,...humans.filter(p=>!old.some(o=>o.id===p.id))]:humans);setCursor(v.next);setMore(v.hasMore);setPeopleError('');
  }).catch(e=>{if(generation===epoch.current)setPeopleError(e.message);}).finally(()=>{if(generation===epoch.current)setLoading(false);});
 },[search,sort]);
 useEffect(()=>{setPeople([]);setCursor(null);setMore(false);loadPeople();return()=>{epoch.current++;};},[loadPeople]);
 function changeMoney(value:boolean){
  if(locked||value===realMoney||(value&&!realAvailable))return;
  // Only an explicit switch resets stakes. Restoring a draft keeps its chosen amounts.
  const resetStake=(entry:InviteEntry)=>({...entry,stake:defaultInviteStake(entry.game,caps)});
  setLineup(old=>old.map(resetStake));
  setEditing(old=>old&&resetStake(old));
  setRealMoney(value);
  request.current=null;
  setError(previous=>/^delayed:(real_money_closed|invalid_mode|invalid_child|invalid_offer)$/.test(previous)?'':previous);
 }
 async function invite(confirmedFake=false){
  if(busy.current||(!draft?.submission&&(!enabled||!opponent?.isHuman||!valid)))return;
  if(!realMoney&&(!source||originalRealMoney)&&!draft?.submission&&!confirmedFake){setConfirmFake(true);return;}
  setConfirmFake(false);
  busy.current=true;setPending(true);setError('');request.current??=source?draftId:crypto.randomUUID();
  try{
   const payload=draft?.submission??{p_request:request.current,p_opponent:opponent!.id,p_real_money:realMoney,
    p_lineup:lineup.map(({game,stake,config},i)=>({game,stake:Number(stake),...(source?{config:reviews[i].rules}:config!==undefined?{config}:{} )}))};
   if(source&&draft){const sending={...draft,lineup,opponent:opponent!,realMoney,submission:payload};saveRunback(userId,draftId,sending);setDraft(sending);}
   await delayedRpc<string>('delayed_create',payload);
   if(source&&draft)saveRunback(userId,draftId,{...draft,lineup,opponent:opponent!,realMoney,submission:payload,sent:true});
   navigate('/delayed',{replace:true});
  }catch(e){
   const message=e instanceof Error?e.message:'Unable to invite.';
   // A declared validation rejection rolls the SQL transaction back. A lost response
   // stays locked to its original payload until the existing receipt is recovered.
   if(source&&draft&&/^(delayed:(unsupported_configuration|invalid_child|invalid_offer|not_authorized|real_money_closed|admission_closed|scope_closed|maintenance|invalid_mode|fast_unavailable|fast_rules)|backgammon:async_closed|chess:async_closed|originals:async_closed)$/.test(message)){
    const editable={...draft,lineup,opponent:opponent!,realMoney,submission:undefined};
    try{saveRunback(userId,draftId,editable);setDraft(editable);}catch(storage){setStorageError((storage as Error).message);}
   }
   setError(source&&message==='delayed:unsupported_configuration'?'Game settings changed. Reload this draft to review the current rules.':message);busy.current=false;setPending(false);
  }
 }
 if(source&&!loaded)return <section className="delayed-invite midnight-invite"><Link className="delayed-back" to={returnTo}>← Back</Link><p role={error?'alert':'status'}>{error||'Restoring completed match…'}</p></section>;
 return <section className="delayed-invite midnight-invite"><Link className="delayed-back" to={returnTo}>{source?'← Cancel Run It Back':'← All matches'}</Link>
  <div className="delayed-match-heading midnight-invite-heading"><h2>{source?'Run It Back':'New Async Match'}</h2>
   <Dialog><DialogTrigger asChild><button type="button" className="midnight-info-button" aria-label="Match information"><Info size={20}/></button></DialogTrigger>
    <DialogContent className="midnight-match-info"><DialogTitle>Match information</DialogTitle><DialogDescription>How this invitation and its games work.</DialogDescription>
     <p>Both players can start simultaneous games after acceptance. Chess and Words select a first player.</p>
     <p>Standard turns expire at 72 hours with Last Call at 48 hours. P-Town Links and Frolf give both players 48 hours per hole. Words passes a missed turn. Quintzee scores zero for a missed, unstarted round and continues. Other games retain their timeout rules.</p>
     <p>No funds are reserved; {realMoney?'one net amount is posted to both players’ balances after all games finish.':'real balances are unaffected.'}</p>
     <p>Invitations expire in 72 hours.</p>
    </DialogContent>
   </Dialog>
  </div>
  {source&&<p>Copied from <Link to={'/delayed/'+source+'?history=1'}>your completed match</Link>.</p>}
  {!enabled&&<p role="status">New async matches are unavailable.</p>}
  <fieldset className="delayed-form-card" disabled={locked}><legend>Match settings</legend>
   <label className="delayed-money-toggle"><span>Fake Money</span><span className="delayed-money-switch"><input type="checkbox" role="switch" aria-label="Real Money" checked={realMoney} disabled={!realAvailable&&!realMoney} onChange={e=>changeMoney(e.target.checked)}/><span aria-hidden="true"/></span><span>Real Money</span></label>
   {!realAvailable&&<small>Real-money matches are currently unavailable.</small>}
   {policyIssue&&<p role="alert">This match used an unrecognized invitation policy. Review the current terms in Match information. <button onClick={()=>setDraft(old=>old?{...old,policyVersion:SEALED_POLICY}:old)}>Use the current match terms</button></p>}
  </fieldset>
  {needsChess&&chessTimer===undefined&&<p role="status">Checking the Chess timer…</p>}
  {needsChess&&chessTimer===null&&<p role="alert">Unable to check the Chess timer. <button onClick={()=>setChessTimer(undefined)}>Retry</button></p>}
  <AsyncLineupEditor onPlayMoney={()=>changeMoney(false)} lineup={lineup} caps={caps} reviews={reviews}
   editing={editing} setEditing={setEditing} lineupValid={lineupValid} source={!!source} realMoney={realMoney}
   locked={locked} collapsed={opponentStage} onCollapse={setOpponentStage}
   onChange={value=>{edited.current=true;request.current=null;setLineup(value);}}/>
  {opponentStage&&<>
  <fieldset className="delayed-form-card" disabled={locked}><legend>Your opponent</legend>
   <div className="delayed-filter"><input aria-label="Filter opponents" placeholder="Filter human players" value={search} maxLength={80} onChange={e=>setSearch(e.target.value)}/><button aria-label={sort==='username'?'Sort by recent opponents':'Sort by username'} onClick={()=>setSort(s=>s==='username'?'recent':'username')}>{sort==='username'?<ArrowDownAZ size={19}/>:<History size={19}/>}</button></div>
   <label>Opponent<select aria-label="Opponent" value={opponent?.id??''} onChange={e=>{setOpponent(people.find(p=>p.id===e.target.value)??null);request.current=null;}}><option value="">Choose a human player</option>{opponent&&!people.some(p=>p.id===opponent.id)&&<option value={opponent.id}>{opponent.name}</option>}{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
   {opponent&&!opponent.isHuman&&<p role="alert">{opponent.name} is no longer eligible to receive invitations. Choose another active human player.</p>}
   {loading&&<small role="status">Loading players…</small>}{more&&<button disabled={loading} onClick={()=>loadPeople(cursor)}>Load more players</button>}{!loading&&!people.length&&<small>No matching active human players.</small>}
   {peopleError&&<p role="alert">{peopleError}</p>}
  </fieldset>
  <div className="delayed-offer-summary"><span>Maximum loss per player</span><strong>{realMoney?'$':''}{stake}</strong></div>
  {draft?.submission&&!pending&&<p role="status">A send was attempted. Retry the same invitation to confirm its outcome before starting another draft.</p>}
  <button ref={sendButton} className="delayed-primary midnight-primary" disabled={pending||!!storageError||(!draft?.submission&&(!opponent?.isHuman||!enabled||!valid))} onClick={()=>void invite()}>{pending?'Sending…':'Send Invite'}</button></>}
  <AlertDialog open={confirmFake} onOpenChange={setConfirmFake}>
   <AlertDialogContent onCloseAutoFocus={event=>{event.preventDefault();sendButton.current?.focus();}}>
    <AlertDialogTitle>Are you sure you want to set up a fake money match?</AlertDialogTitle>
    <AlertDialogDescription>Confirm to send the invitation to {opponent?.name}.</AlertDialogDescription>
    <AlertDialogFooter>
     <AlertDialogCancel>Cancel</AlertDialogCancel>
     <AlertDialogAction onClick={()=>void invite(true)}>Send Fake Money Invitation</AlertDialogAction>
    </AlertDialogFooter>
   </AlertDialogContent>
  </AlertDialog>
  {(error||storageError)&&<p role="alert">{error||storageError}</p>}
 </section>;
}
