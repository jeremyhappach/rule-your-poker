import {olderCard,shotJournal} from './shotRecovery.mjs'
import {spinControl} from './spin.mjs'
import {canSpin,band,clubs,dist,flight,legal,lies,bearing,recommend,putter,powerOnly,swingDuration,tealCenter,meterPercent,meterTime} from '../../lib/hillCountry/rules.mjs'
import {playerCamera} from './camera.mjs'
import {coursePicker} from './selection.mjs'
import {paper} from './card.mjs'
import {totals,order,MOUNT,golfTitle} from '../../lib/hillCountry/rounds.mjs'
import {illustrate} from './art.mjs'
import {map} from './course.mjs'

import {initialAim,target,windRead,pinElevation,puttRead,greenPreview} from './contours.mjs'
import {playImpact,preloadSounds,holeOut,scoreName} from './impact.mjs'
import {courseGestures,minSurveyZoom,maxSurveyZoom} from './gestures.mjs'
import {shotSummary,sampleShotClock,meterFrame,powerOffset,foregroundShot} from './tracking.mjs'

export function mountGolf(root,host=null,sound=host?.sound){
// Only the standalone course playtest needs LAN invitations and event streams.
// Vite can omit those paths from the hosted build.
const hosted=import.meta.env?.PROD||!!host
const $=id=>root.querySelector('#'+id)??host?.tools?.querySelector('#'+id), q=id=>$('hv'+id)
const exit=host?.exit
const lifecycle=new AbortController()
const options={signal:lifecycle.signal}
const images=host?.images??{tee:'/tee.png',wide:'/wide.png',green:'/green.png'}
let disposed=false,attemptWake,localSwing,prepared,prepareFrame
let betweenHoles
function clearCard(){
  if(!betweenHoles)return
  clearTimeout(betweenHoles.timer)
  betweenHoles=null
}
let pendingWake=false,peers=[]
const say=(k,text)=>q(k).textContent=text
const show=(el,visible)=>el.hidden=!visible
const btn=q('Tap'),panel=$('panel'),bag=q('Club')
const spin=spinControl(q,syncToolbar)
const modes={arcade:'Arcade',live:'Live',async:'Async'}
const uuid=()=> '10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(+c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>+c/4).toString(16))
const saved=host?.storage??localStorage
let secret=hosted?undefined:saved.golfSecret,game=null,screen='',ticket=0,busy=false,animation,shot,film,clockOffset=0
let k=0,angle=0,camera='player',beforeZoom='player',courseMap,alertTimer,selected,stream
let setup
if(sound)preloadSounds()
let announcement
const stopVoice=()=>announcement?.abort()
const unsubscribe=sound?.subscribe?.(()=>{if(!sound.enabled())stopVoice()})
const summary=q('Summary')
let summaryTimer,summaryFrame
function dismiss(){
  clearTimeout(summaryTimer);cancelAnimationFrame(summaryFrame)
  show(summary,false)
}
function showDistances(result){
  dismiss()
  say('Travel',result.travel);say('Remaining',result.remaining)
  summaryFrame=requestAnimationFrame(()=>{
    if(disposed||screen!=='round'||shot||document.hidden)return
    show(summary,true)
    summaryTimer=setTimeout(dismiss,3000)
  })
}
q('OK').onclick=dismiss
const soundBtn=q('Sound')
if(sound?.toggle){
  soundBtn.addEventListener('click',stopVoice,options)
  const sync=()=>{
    soundBtn.setAttribute('aria-pressed',String(!sound.enabled()))
    soundBtn.setAttribute('aria-label',sound.enabled()?'Mute impacts':'Enable impacts')
  }
  show(soundBtn,true);sync();soundBtn.onclick=()=>{sound.toggle();sync()}
  root.addEventListener('pointerdown',()=>sound.unlock(),{...options,capture:true})
}
const atlas={tee:q('Tall'),green:q('Green'),wide:q('Wide')}
const study=host?.practice?host.study:null
let courseArt=study?.scene
// Surveyed holes draw the player and green entirely from their own scene.
// Only the original course needs the tee, wide and green images.
const sceneFor=h=>(h?.frontNine||h?.surveyed)?courseArt:study?.scene
const atlasReady=()=>Object.values(atlas).every(img=>img.complete&&img.naturalWidth)
const cameraReady=h=>!!sceneFor(h)||atlasReady()
for(const [id,img] of Object.entries(atlas)){
  img.addEventListener('load',()=>{if(!sceneFor(game?.h)&&atlasReady())draw()},options)
  img.src=images[id]
}
const now=()=>Date.now()+clockOffset
const fmt=t=>new Date(t).toLocaleString([],{weekday:'short',hour:'numeric',minute:'2-digit'})
function note(text){
  clearTimeout(alertTimer);$('notice').textContent=text;show($('notice'),true)
  alertTimer=setTimeout(()=>show($('notice'),false),2400)
}
async function request(data,path='/rpc'){
  if(hosted){
    if(disposed||path!=='/rpc')throw Error('Closed')
    const j=await host.request(data)
    if(!study&&j.h?.rules!=='ptown-frolf/1'&&(j.h?.frontNine||j.h?.surveyed)&&host.surveyArt)courseArt??=await host.surveyArt()
    if(disposed)throw Error('Closed')
    return j
  }
  const res=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:secret||''},body:JSON.stringify(data)})
  const j=await res.json()
  if(!res.ok){const e=Error(j.error);e.status=res.status;throw e}
  clockOffset=j.now-Date.now()
  return j
}
async function send(cmd) {
  const body={id:game?.id,key:uuid(),...host?.asyncBoard?.stamp(),...cmd}
  if((host?.liveBoard&&game?.h?.frontNine||game?.h?.round&&!host?.asyncBoard)&&['begin','finish'].includes(body.op))body.hole=game.h.number
  return request(body)
}
let journal, journalId,wakeDelivery
function signalDelivery(){
  wakeDelivery?.()
}
function connection(message){
  clearTimeout(alertTimer)
  $('notice').textContent=message
  show($('notice'),!!message)
}
// Only a pending command has a retry clock. Reconnect and foreground events
// can wake it early. A new mount always starts with an authoritative read.
function backoff(retries){
  return new Promise(resolve=>{
    const wake=()=>{
      clearTimeout(timer)
      if(wakeDelivery===wake)wakeDelivery=null
      lifecycle.signal.removeEventListener('abort',wake)
      resolve()
    }
    const timer=setTimeout(wake,Math.min(30000,500*2**Math.min(retries,6)))
    wakeDelivery=wake
    lifecycle.signal.addEventListener('abort',wake,{once:true})
  })
}
function measurement(name,start,end=performance.now()){
  if(!Number.isFinite(start)||!performance.measure)return
  try{
    performance.clearMeasures(name)
    performance.measure(name,{start,end})
  }catch{/* Timing support must never affect delivery. */}
}
function strokes(id){
  if(!journal||id!==journalId){
    journalId=id
    journal=shotJournal({slot:'stroke:'+id,storage:host?.practice?null:saved,
      send:body=>body.op==='read'?readCard(body.id):request(body),asyncBoard:host?.asyncBoard,liveBoard:host?.liveBoard})
  }
  return journal
}
function readCard(id){
  const attempt=host?.asyncBoard&&!host.asyncBoard.replayId&&localSwing?.id===id&&localSwing.key
  return request({op:'read',id,...(attempt?{recoverAttempt:attempt}:{})})
}
async function reconcile(ledger,v,entry,current){
  for(let retries=0;current()&&ledger.pending===entry;retries++){
    try{
      v??=await readCard(journalId)
      if(!current())return
      v=await ledger.reconcile(v,entry,current)
      if(!current())return
      if(ledger.pending!==entry){
        connection('')
        return v
      }
    }catch(error){
      if(!current())return
      if(error.status===401||error.status===403){
        connection('Sign in again to resume this shot.')
        await backoff(6)
        v=null
        continue
      }
    }
    connection('Reconnecting… Your shot is saved on this device.')
    await backoff(retries)
    v=null
  }
  return v
}
async function savedCard(id,current){
  const replay=host?.asyncBoard?.replayId
  const ledger=!replay&&strokes(id)
  const entry=ledger?.pending
  return entry?reconcile(ledger,null,entry,current):readCard(id)
}
function heading(text){
  if(host?.setCaption)host.setCaption(text.replace(' · P-Town Links','').replace('P-Town Links','').replace('Links practice','Practice'))
  else say('Title',host?.liveBoard?text.replace(' · P-Town Links','').replace('P-Town Links',''):text)
}
function syncToolbar(){
  if(!host?.tools)return
  const menu=!game
  host.tools.toggleAttribute('data-menu',menu)
  q('Back').hidden=menu
  if(host.asyncBoard)q('Back').setAttribute('aria-label','Match home')
  const choosing=!q('Chooser').hidden||!q('SpinSheet').hidden
  q('Plan').hidden=screen!=='round'||choosing
  if(exit){
    exit.hidden=game?.mode!=='arcade'||game.phase!=='play'
    exit.disabled=exit.hidden||busy||!!shot||!!game?.me?.attempt||screen!=='round'||choosing
  }
}
function panelView(title){
  clearCard()
  q('Title')?.classList.remove('round-label')
  closeBag();dismiss();resetZoom();stopFlow()
  if(host?.matches){q('Back').textContent='‹';q('Back').setAttribute('aria-label','P-Town Links lobby')}
  cancelAnimationFrame(animation);film=null
  screen='panel';show(panel,true);show(q('Game'),false);show(q('Replay'),false)
  q('Back').style.visibility=host?.liveBoard?'hidden':'visible';q('Plan').style.visibility='hidden'
  heading(title);syncToolbar();panel.replaceChildren();panel.scrollTop=0
}
function add(tag,text,cls='',host=panel){
  const el=document.createElement(tag);el.className=cls;el.textContent=text;host.append(el);return el
}
function hero(title,subtitle){
  const h=add('div','','photo'),img=add('img','','',h)
  img.src=(game?.h?.frontNine||game?.h?.surveyed)&&courseArt?courseArt.poster:images.tee;img.alt=''
  add('div',subtitle,'eyebrow',h);add('div',title,'headline',h)
}
function button(text,fn,cls='gold'){
  const b=add('button',text,cls);b.onclick=()=>act(fn);return b
}
function row(title,desc,label,action){
  const b=button('',action,'row'),left=add('span','','',b)
  add('strong',title,'',left);add('small',desc,'',left);add('b',label,'',b)
  return b
}
function fail(e){
  if(disposed)return
  localSwing=null
  busy=false;shot=null;cancelAnimationFrame(animation)
  panelView('P-Town Links')
  add('h2','Play paused')
  add('p',e.status?e.message:'Connection interrupted. Resume to load your saved ball.')
  button('Resume',()=>game?open(game.id):lobby())
}
async function act(fn){
  if(disposed||busy||shot)return
  busy=true;ticket++;syncToolbar()
  try{await fn()}catch(e){fail(e)}finally{
    busy=false
    if(!disposed)syncToolbar()
    if(pendingWake&&!disposed){pendingWake=false;refresh()}
  }
}
function rankings(container,board,tee,pin){
  container.replaceChildren()
  const group=board.find(x=>x.tee===tee.name&&x.pin.every((v,i)=>v===pin[i]))
  add('h2','Leaderboard · 30 days','',container)
  if(group?.best)add('p','Personal best · '+group.best+' strokes','',container)
  if(!group?.entries.length)add('p','Complete a round to post a score.','',container)
  for(const entry of group?.entries??[]){
    const line=add('div','','scoreline',container)
    add('span','#'+entry.place+(entry.current?' · This round':entry.mine?' · You':''),'',line)
    add('strong',String(entry.score),'',line)
  }
}
function practiceMenu(){
  tapReport=null
  clearTimeout(attemptWake)
  game=null;delete saved.golfCurrent
  if(study)return study.exit()
  panelView('Links practice');screen='practice'
  q('Back').style.visibility='hidden'
  hero('Choose a shot','HILL COUNTRY   /   PRACTICE')
  const launch=async spot=>render(await send({op:'practice',spot,id:uuid()}))
  for(const [title,choices] of [
    ['Player camera',['Tee','Fairway','Rough','Sand','Pitch','Good sand','Settled sand']],
    ['Terrain',['Flat fairway','Sloped fairway','Tiered green','Downhill putt']],
    ['Putting distance',['1 ft','3 ft','10 ft','30 ft','100 ft','200 ft']]
  ]){
    add('h2',title)
    const group=add('div','','practice-options')
    for(const label of choices){
      const spot=label.split(' ')[0].toLowerCase()
      group.append(button(spot==='tee'?'Tee Off':label,()=>launch(spot),'small-act'))
    }
  }
  add('p','Practice is unranked. Tap ‹ to change shots. The two longest putts use an extended green.')
  const details=add('details','')
  add('summary','Try a course file','',details)
  add('p','Choose a versioned JSON course to play its first hole privately. Map shows its terrain.','',details)
  const file=add('input','','',details)
  file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Golf course package')
  const report=add('p','','',details)
  report.setAttribute('role','status')
  const preview=button('Check and tee off',async()=>{
    const pkg=file.files[0]
    if(!pkg||pkg.size>170000){report.textContent='Select a JSON file under 170 KB.';return}
    try{
      const data=JSON.parse(await pkg.text())
      const v=await send({op:'preview',package:data,tee:0,pin:0,id:uuid()})
      render(v)
    }catch{report.textContent='Could not open this course. Check the file, version and connection.'}
  },'small-act')
  details.append(preview)
}
async function abandonRound(run){
  if(host?.practice||host?.matches||host?.asyncBoard||host?.liveBoard||run?.phase!=='play'||!Number.isSafeInteger(run.revision))return
  if(!window.confirm('Abandon this Arcade round? Your progress will be discarded. No score will be posted. This cannot be undone.'))return
  clearCard()
  clearTimeout(attemptWake)
  stopVoice()
  dismiss()
  try{
    const result=await request({op:'abandon',id:run.id,revision:run.revision})
    if(result.id!==run.id||result.phase!=='abandoned')throw Error('Round changed')
    saved.removeItem('stroke:'+run.id)
  }catch{
    // A lost response and a stale revision both need the current lobby.
    // Never retry with a newer revision without a new confirmation.
    await lobby()
    if(!disposed&&panel.querySelector('.resume-round'))note('Round changed. Check your saved round.')
    return
  }
  await lobby()
}
if(exit)exit.onclick=()=>{
  if(!exit.hidden&&!exit.disabled)act(()=>abandonRound(game))
}
async function lobby(loaded){
  tapReport=null
  if(host?.liveBoard)return open(host.liveBoard.id)
  if(host?.asyncBoard)return host.asyncBoard.exit()
  if(study?.club)return study.exit()
  if(host?.practice)return practiceMenu()
  const data=loaded??await request({op:'lobby'})
  clearTimeout(attemptWake)
  game=null;delete saved.golfCurrent
  panelView(host?.matches?modes[host.mode]+' · P-Town Links':'P-Town Links');screen='lobby';q('Back').style.visibility='hidden'
  peers=data.peers??[]
  if(!host?.matches&&hosted&&data.courses.some(c=>c.hash===MOUNT)){
    const active=data.games.find(g=>g.phase==='play')
    if(active){
      if(strokes(active.id).pending)return open(active.id)
      const actions=add('div','','resume-round')
      const detail=active.name+(active.hole?' · Hole '+active.hole:'')
      actions.append(row('Resume round',detail,'›',()=>open(active.id)),
        button('Abandon',()=>abandonRound(active),'abandon'))
    }else{
      const box=add('div','')
      let config=null
      const start=button('Tee Off',async()=>{
        if(!config)return
        const {course,tee,pin,rounds,side}=config
        render(await send({op:'create',mode:'arcade',id:uuid(),course,tee,pin,rounds,side}))
      })
      start.hidden=true
      coursePicker(box,null,value=>{config=value;start.hidden=!value;start.disabled=!value})
    }
    const finished=data.games.filter(g=>g.phase==='complete')
    if(finished.length){
      const list=add('details','')
      add('summary','Completed rounds','',list)
      for(const g of finished)list.append(row(g.name,g.settings?g.settings.rounds+' / '+g.settings.side:'Hole 1','Scorecard ›',()=>open(g.id)))
    }
    return
  }
  const pending=data.games.find(g=>g.mode==='arcade'&&g.phase==='play')
  if(host?.matches){
    add('p','Start a new round under Other at your Live table or from the Async game picker.')
  }else{
    selected=data.courses.find(c=>c.hash===selected?.hash)??data.courses.find(c=>c.id==='hill-country')
    hero(selected.name,'P-TOWN LINKS   /   HOLE 1   ·   '+selected.tees[0].yards+' YD')
    if(data.courses.length>1){
      const input=add('select','');input.setAttribute('aria-label','Course')
      data.courses.forEach(c=>input.add(new Option(c.name,c.hash)))
      input.value=selected.hash;input.onchange=()=>{selected=data.courses.find(c=>c.hash===input.value);act(lobby)}
    }
    const opts=add('details',''),caption=add('summary','','',opts)
    const tee=add('select','','',opts),pin=add('select','','',opts)
    tee.setAttribute('aria-label','Tees');pin.setAttribute('aria-label','Pin')
    selected.tees.forEach((t,j)=>tee.add(new Option(t.name+' · '+t.yards+' yd',j)))
    for(let n=0;n<selected.pins;n++)pin.add(new Option('Pin '+(n+1),n))
    let leaders
    const update=()=>{
      const t=selected.tees[tee.selectedIndex]
      if(leaders)rankings(leaders,data.board,t,selected.pinPoints[pin.selectedIndex])
      caption.textContent=t.name+' tees  ·  Pin '+(1+pin.selectedIndex)
      panel.querySelector('.eyebrow').textContent='P-TOWN LINKS   /   HOLE 1   ·   '+t.yards+' YD'
    }
    tee.onchange=pin.onchange=update;update()
    const newGame=async(mode,peer)=>{
      const v=await send({op:'create',mode,id:uuid(),course:selected.hash,tee:tee.selectedIndex,pin:pin.selectedIndex,peer})
      render(v)
    }
    row(pending?'Resume hole':'Tee Off','Solo · Play at your pace','›',()=>pending?open(pending.id):newGame('arcade'))
    if(hosted){
      leaders=add('div','','scorecard');update()
    }else{
      row('Live','Two players · Shot by shot','Invite ›',()=>newGame('live'))
      row('Async','Finish the hole independently','Invite ›',()=>newGame('async'))
    }
  }
  const games=data.games.filter(g=>(!host?.mode||host.mode===g.mode)&&g.phase!=='expired'&&g.id!==pending?.id)
  if(games.length)add('span','Your rounds','pill')
  for(const g of games){
    let text='Resume',desc=g.name
    if(host?.matches)desc=peers.find(p=>p.id===g.peer)?.name??desc
    if(g.phase==='invitation'){text=host?.matches?g.incoming?'Respond':'Invited':'Share invite';desc+=' · Until '+fmt(g.expires)}
    else if(g.phase==='complete')text=g.review==='sealed'?'Review':g.review==='opened'?'Resume replay':'Scorecard'
    else if(g.mode==='live')text=g.mine?'Your turn':'Watch'
    else if(g.done)text='Submitted'
    else if(g.expires)desc+=' · Due '+fmt(g.expires)
    row(modes[g.mode],desc,text+' ›',()=>open(g.id))
  }
  if(!host?.matches)add('p',hosted?'Solo Arcade · No stakes':'Private playtest · No stakes','sub')
}
function invite(v){
  panelView(modes[v.mode]+' invitation');screen='invite'
  hero(v.h.course,'HOLE 1   ·   PAR '+v.h.par+'   ·   '+v.h.tee.yards+' YD')
  if(host?.matches){
    const name=peers.find(p=>p.id===v.peer)?.name??'Another player'
    add('h2',v.incoming?name+' invited you':'Waiting for '+name)
    add('p',v.mode==='live'?'Play starts on acceptance. The inviter tees off first.':'Each player gets the same 48 hours to complete the hole. An unfinished card forfeits to a finished one.')
    add('p','Pin '+(v.h.pins.findIndex(p=>p.toString()===v.h.pin.toString())+1)+' · 5 play chips · No real money')
    add('p','Invitation expires '+fmt(v.expires))
    if(v.incoming)button('Accept invitation',async()=>render(await send({op:'accept'})))
    button(v.incoming?'Decline':'Cancel invitation',async()=>{await send({op:v.incoming?'decline':'cancel'});await lobby()},'small-act')
    return
  }
  if(hosted)return
  add('h2','Invite a second player')
  add('p','Send this private link to another browser on your Wi-Fi. It expires '+fmt(v.expires)+'.')
  const input=add('input','')
  input.readOnly=true;input.setAttribute('aria-label','Private invitation')
  input.value=location.origin+'/#id='+v.id+'&join='+v.invite
  input.onclick=()=>input.select()
  button('Copy invitation',async()=>{
    input.select();input.setSelectionRange(0,input.value.length)
    if(navigator.clipboard)await navigator.clipboard.writeText(input.value)
    else if(!document.execCommand('copy')){note('Select the link and copy it.');return}
    note('Invitation copied')
  })
  add('p',v.mode==='live'?'Play starts on acceptance. Leave this screen open to take the first shot.':'Both players have 48 hours from acceptance. Your opponent’s card stays sealed.')
  button('Cancel invitation',async()=>{await send({op:'cancel'});await lobby()},'small-act')
}
async function open(id){
  const stamp=ticket
  const v=await savedCard(id,()=>!disposed&&stamp===ticket)
  if(disposed||stamp!==ticket)return
  if(v.phase==='abandoned')return lobby()
  render(v)
}
function render(v,played=false){
  if(disposed||olderCard(game,v))return
  if(hosted&&v!==game&&Number.isFinite(v.now))clockOffset=v.now-Date.now()
  if(v.phase==='abandoned'){
    shot=null
    return act(lobby)
  }
  if(host?.liveBoard){
    if(v.id!==host.liveBoard.id||v.table?.id!==v.id)throw Error('Wrong table')
    if(game&&v.revision<game.revision)return
    host.liveBoard.snapshot(v)
    if(v.h.rules==='ptown-frolf/1')return
  }
  const opening=v.h?.round&&v.phase==='play'&&!v.paused&&!v.me.attempt&&!v.me.shots.length&&!v.other?.shots?.length
  // Duplicate wakes must neither dismiss nor restart the card. A changed
  // table, pause or actual play supersedes this presentation immediately.
  if(betweenHoles){
    if(opening&&v.id===game.id&&v.h.number===game.h.number&&v.prior.length===game.prior.length){
      game=v
      return
    }
    clearCard()
  }
  if(opening&&game?.id===v.id&&game.h?.round&&v.prior?.length>game.prior?.length&&
     !host?.practice&&!host?.asyncBoard){
    const prior=game.h
    clearTimeout(attemptWake)
    ticket++
    game=v
    panelView('Hole '+prior.number+' complete')
    const slip=paper(panel,prior,v.prior,v.peerScores?.slice(0,-1))
    const advance=()=>{
      if(betweenHoles?.advance!==advance||disposed||screen!=='panel')return
      clearCard()
      render(game)
    }
    betweenHoles={advance,timer:setTimeout(advance,5000)}
    add('button','OK','gold card-ok',panel).onclick=advance
    // Prepare the approved next hole under the card, after the pencil
    // animation. No extra request, command or change to the Live clock.
    Promise.allSettled(slip.getAnimations({subtree:true}).map(a=>a.finished)).then(()=>{
      if(!disposed&&betweenHoles?.advance===advance)courseArt?.prepare?.(v.h)
    }).catch(()=>{}) // Optional prepaint. The regular tee view can still load on demand.
    return
  }
  clearTimeout(attemptWake)
  if(host&&v.me?.attempt)attemptWake=setTimeout(refresh,Math.max(50,v.me.attempt.due-now()+100))
  closeBag();q('Scene').classList.toggle('swinging',!!v.me?.attempt)
  ticket++;game=v;saved.golfCurrent=v.id
  cancelAnimationFrame(animation);shot=null;film=null
  if(host?.asyncBoard&&v.phase==='closed')return host.asyncBoard.exit()
  if(host?.asyncBoard?.afterHole&&v.phase==='submitted')return host.asyncBoard.afterHole(v.completedHole)
  if(v.phase==='invitation')return invite(v)
  if(v.phase==='expired'){
    delete saved.golfCurrent;panelView('Invitation closed');button('Back to Links',lobby);return
  }
  const last=v.mode==='live'?v.events.at(-1):null
  if(v.paused){
    panelView('Live · P-Town Links')
    hero('Play paused',v.h.course+' · Hole '+v.h.number)
    if(host?.liveBoard){
      if(v.table.hostUserId===host.userId)button('Resume play',()=>toggleTablePause(v))
      else add('p','Waiting for the host to resume.')
    }else button('Resume play',async()=>render(await send({op:'resume'})))
    return
  }
  const e=last?(last.mine?v.me:v.other).shots[last.seq-1]:v.me.shots.at(-1)
  const at=last?.at??(v.me.ready-e?.ms)
  // A slow finish response or the server's no-input recovery can arrive
  // after contact. Present this swing once, without rewinding reconnects.
  const fresh=localSwing&&localSwing.id===v.id&&localSwing.hole===v.h.number&&
    localSwing.key===v.me.lastAttempt&&e?.seq===localSwing.seq&&(!last||last.mine)
  const progress=fresh?localSwing.progress??0:0
  if(!v.me.attempt||localSwing?.key!==v.me.attempt.key)localSwing=null
  if(fresh)return playback([foregroundShot(e,!!v.h.round)],progress*(e.contactMs??0),false,'Your shot')
  if(!played&&e&&now()-at<e.ms)return playback([e],Math.max(0,now()-at),false,last&&!last.mine?'Opponent':'Your shot')
  if(host?.asyncBoard&&v.phase==='play'&&v.me.done)return submittedHole(v)
  if(v.phase==='complete'){
    if(v.review==='sealed'){
      panelView('Hole complete')
      hero('Result sealed',v.h.course+' · Hole '+v.h.number)
      add('p','Both cards are closed. Open your result to watch your opponent’s hole.')
      scoreRows(v,false)
      button('Open result',async()=>render(await send({op:'open'})))
      return
    }
    if(v.review==='opened')return playback(v.other.shots,v.offset,true,'Opponent replay')
    return scorecard()
  }
  if(v.me.done&&v.mode==='async'){
    panelView('Hole submitted');screen='waiting'
    hero('Your card is in',v.h.course)
    scoreRows(v,false);add('p','Waiting for the hole to close. Your opponent’s result is sealed.')
    button('Back to Links',lobby);return
  }
  round(v)
}
function submittedHole(v){
  if(host.asyncBoard.afterHole&&v.completedHole)return host.asyncBoard.afterHole(v.completedHole)
  if(!v.h.round)return host.asyncBoard.exit()
  panelView('Hole '+v.h.number+' complete')
  paper(panel,v.h,[...v.prior,v.me.score])
  add('p','Your strokes are recorded. Review your opponent after both finish.','sub')
  button('Match home',host.asyncBoard.exit)
}
function scoreRows(v,reveal){
  const card=add('div','','scorecard')
  for(const [name,c] of [['You',v.me],['Opponent',v.other]]){
    if(!c&&v.mode!=='async')continue
    const line=add('div','','scoreline',card)
    add('span',name,'',line)
    add('strong',!reveal&&c!==v.me?'Sealed':c.done?String(c.score)+(c.shots.at(-1)?.holed?'':' · Cap'):'Unfinished','',line)
  }
}
function scorecard(){
  const v=game
  const next=v.h.round&&(v.previewStart??0)+v.prior.length+1<v.h.round.rounds
  panelView(next?'Hole '+v.h.number+' complete':host?.matches&&!host.liveBoard&&v.mode==='live'?'Session Ended':'Final scorecard')
  const r=v.result, delta=v.me.score-v.h.par
  const label=v.mode==='arcade'?delta===0?'Par':(delta>0?'+':'')+delta+' to par':r.reason==='draw'?'Draw':r.won?'You won the hole':'Opponent won'
  if(v.h.round){
    paper(panel,v.h,[...v.prior,v.me.score],v.peerScores,v.previewStart)
    if(next&&study?.nine){
      const number=order(v.h.round)[(v.previewStart??0)+v.prior.length+1]
      button('Play hole '+number,async()=>render(await send({op:'next'})))
    }else if(v.mode==='live')add('h2',r.reason==='draw'?'Draw':r.won?'You won the round':'Opponent won')
    else add('h2','Round complete')
  }else hero(v.h.frontNine&&r.won?'You won the round':label,v.h.course+' · Hole '+v.h.number+' · Par '+v.h.par)
  if(!v.h.frontNine&&!v.h.round)scoreRows(v,true)
  if(v.h.frontNine&&v.prior){
    const all=[...v.prior,v.me.score],total=all.reduce((a,b)=>a+b,0)
    const start=v.h.number-all.length
    const par=v.h.scorecard.slice(start,v.h.number).reduce((a,b)=>a+b.par,0)
    add('h2',total+(total===1?' stroke':' strokes')+' · '+(total===par?'Even':(total>par?'+':'')+(total-par))+' through '+v.h.number)
    if(v.peerScores)add('p','Opponent · '+v.peerScores.reduce((a,b)=>a+b,0)+' strokes')
    if(study?.nine&&v.h.number<9)button('Play hole '+(v.h.number+1),async()=>render(await send({op:'next'})))
    const grid=add('div','','scorecard')
    for(const [i,score] of all.entries()){
      const row=add('div','','scoreline',grid),hole=v.h.scorecard[start+i]
      add('span','Hole '+hole.number+' · Par '+hole.par+' · '+hole.yards[v.h.tee.name.toLowerCase()]+' yd','',row)
      add('strong',String(score)+(v.peerScores?' / '+v.peerScores[i]:''),'',row)
    }
  }
  showTapReport(panel)
  if(r.expired)add('p',r.reason==='draw'?'Neither player finished before the deadline.':'Hole decided by forfeit at the deadline.')
  if(host?.liveBoard){
    add('p',r.reason==='draw'?'No chips moved':(r.won?'+':'−')+(v.table.realMoney?'$'+v.table.stake:v.table.stake+' play chips'))
    host.liveBoard.presented()
    return
  }
  if(host?.practice){
    if(!v.h.round)add('p',study?.nine&&v.h.number<9?'Hole complete':'Practice complete')
  }
  else if(host?.matches)add('p',r.reason==='draw'?'No play chips moved.':r.won?'+5 play chips':'−5 play chips')
  else if(hosted)rankings(add('div','','scorecard'),v.board,v.h.tee,v.h.pin)
  else if(v.mode==='arcade')add('p','Arcade leaderboard  ·  '+v.board.join('    /    '))
  button(study?.nine?'Choose a round':host?.practice?'Choose another shot':'Back to Links',lobby,next?'small-act':'gold')
  if(v.other?.shots.length)button('Replay opponent',()=>playback(v.other.shots,0,true,'Opponent replay'),'small-act')
  if(v.me.shots.length)button('Replay my hole',()=>playback(v.me.shots,0,true,'Your replay'),'small-act')
  add('h2','Your shots')
  for(const e of v.me.shots){
    const line=add('div','','scoreline')
    add('span',e.seq+' · '+strokeLabel(e),'',line);add('span',outcome(e),'',line)
  }
}
const strokeLabel=e=>e.whiff?'Missed swing':clubs[e.club][0]
const outcome=e=>e.pickup?'Pickup':e.holed?'Holed':e.penalty?(e.hazard==='out'?'Out of bounds':'Water')+' · +1':e.hitTree?'Tree':lies[e.after.id][0]
function rangeText(h,b){
  if((h.frontNine||h.surveyed)&&b.ground==='tee')return h.tee.yards+' YD'
  const yards=dist(h.pin,b.p)
  return b.ground==='green'?(yards*3).toFixed(1)+' FT':Math.round(yards)+' YD'
}
function round(v){
  spin.reset()
  setPreview(false)
  setup=null
  dismiss();resetZoom();screen='round';show(panel,false);show(q('Replay'),false);show(q('Game'),true)
  q('Back').style.visibility='visible';q('Plan').style.visibility='visible'
  const b=v.me.ball??v.other?.shots.at(-1)?.after??v.me.shots.at(-1).before
  const h=v.h,watch=v.mode==='live'&&!v.mine
  const wait=watch||v.me.attempt
  if(host?.matches){
    const pause=v.mode==='live'&&!wait
    if(host.liveBoard)q('Back').style.visibility=v.table.hostUserId===host.userId&&!v.me.attempt?'visible':'hidden'
    q('Back').textContent=pause||host.liveBoard?'Ⅱ':'‹';q('Back').setAttribute('aria-label',pause||host.liveBoard?'Pause play':'P-Town Links lobby')
  }
  const ball=watch?v.other.shots.at(-1)?.after??{ground:'tee',id:'tee',mul:100,p:h.tee.at}:b
  game.display=ball
  q('Title')?.classList.toggle('round-label',!!(h.round||h.frontNine))
  if(h.round||h.frontNine){
    const {delta}=totals(h,v.prior)
    const rel=delta===0?'E':(delta>0?'+':'')+delta
    heading(golfTitle(h.hash)+' · '+rel)
  }else heading(v.mode==='live'?'You  '+v.me.score+'   ·   '+v.other.score+'  Opponent':v.mode==='arcade'?h.course:'Async · '+h.course)
  q('Game').querySelector('.hdr span').textContent=h.number+' · PAR '+h.par
  say('Distance',rangeText(h,ball))
  const green=ball.ground==='green'
  show(q('Read'),green)
  say('GreenKey','Dots move downhill · Faster means steeper · Still means flat')
  if(!green)say('Elevation',pinElevation(h,ball.p))
  if(green){
    const {hill,rise}=puttRead(h,ball.p)
    const change=Math.abs(rise)*36
    say('Hill',hill+(hill==='Uphill'||hill==='Downhill'?' '+(change<10?change.toFixed(1):Math.round(change))+'″':''))
  }
  show(q('Lie'),true)
  const [min,max]=ball.range??[ball.mul,ball.mul]
  say('Name',lies[ball.id][0]);say('Mul',min===max?max+'%':min+'–'+max+'%')
  illustrate(q('Thumb'),ball.id,(min+max)/2)
  const preset={flat:4,sloped:4,pitch:17}
  k=!v.me.shots.length&&Object.hasOwn(preset,h.practice)?preset[h.practice]:recommend(h,ball)
  angle=initialAim(h,ball,k)
  camera='player'
  bag.replaceChildren()
  legal(ball,h).forEach(i=>bag.add(new Option(clubs[i][0]+' · '+clubs[i][1]+(putter(i)?' ft':' yd'),i)))
  bag.value=k;say('Pick',bag.selectedOptions[0].textContent)
  setControls(!!wait)
  show(q('Arrows'),!wait)
  say('Tap',watch?'Opponent playing':wait?'Swing in progress':putter(k)?'Putt':'Swing')
  root.querySelector('.controls').classList.toggle('busy',!!wait)
  move(0,0);show(q('Lock'),false)
  syncToolbar();clock();draw()
  if(atomic&&!wait)prepareCamera()
}
function clock(){
  if(screen!=='round')return
  const v=game
  const n=v.mode==='live'&&!v.mine?v.other.score:v.me.score
  let text='Stroke '+(n+1)
  if(v.mode==='live')text+=' · '+Math.max(0,Math.ceil((v.turnDue-now())/1000))+'s'
  say('Stroke',text)
}
const clockTimer=setInterval(clock,500)
function draw(){
  if(disposed||screen!=='round')return
  const {h,display:b}=game
  const single=powerOnly(h,k)
  show(q('Spin'),canSpin(h,k)&&!btn.disabled&&!shot&&!setup)
  show(q('Wind'),!putter(k))
  show(q('Elevation'),!putter(k))
  if(h.round){
    if(!btn.disabled&&!shot)say('Tap',single?'Putt':'Swing')
  }
  const landing=camera==='landing'||camera==='shot',aerial=camera==='map',wide=magnification<1
  const surveyView=!!h.round&&camera!=='player'
  const canvas=q('Map')
  say('Plan',camera==='player'&&!wide?'Map':'Player View')
  q('Plan').setAttribute('aria-label',camera==='player'&&!wide?'Bird’s-eye view':'Return to player')
  canvas.setAttribute('aria-label',wide?'Wider shot view':landing?'Projected landing area':aerial?'Bird’s-eye view':b.ground==='green'?'Putting green':'Behind player')
  show(q('Zoom'),true)
  show(q('Explore'),surveyView&&!btn.disabled&&!shot)
  if(surveyView)say('Scale',Math.round(magnification*100)+'%')
  show(q('Breaks'),!!h.green?.length)
  show(q('Scout'),!!h.round&&!btn.disabled&&!shot)
  say('Scout',setup?'Exit Explore':'Explore')
  q('Scout').setAttribute('aria-pressed',String(!!setup))
  show(q('Arrows'),!setup&&!btn.disabled&&!shot)
  for(const el of [bag,q('Pick'),q('Prev'),q('Next')])el.disabled=!!setup||btn.disabled||!!shot
  q('Less').disabled=magnification<=minSurveyZoom
  q('More').disabled=magnification>=maxSurveyZoom
  const leave=landing||(!surveyView&&magnification>1)
  q('Zoom').classList.toggle('out',leave)
  say('ZoomText',surveyView?'Back':'Zoom out')
  q('Zoom').setAttribute('aria-label',leave?(surveyView?'Exit zoom':'Zoom out'):'Zoom to landing area')
  show(q('Target'),!single)
  root.querySelector('.meter').setAttribute('aria-label',single?'Putt power':'Swing meter with teal accuracy window')
  if(!single){
    const width=band(b,k,h)
    q('Target').style.left=(tealCenter-width)+'%';q('Target').style.width=2*width+'%'
  }
  const art=sceneFor(h)
  if(camera==='player'&&!wide&&cameraReady(h)){
    courseMap=playerCamera(canvas,h,b,atlas,false,art)
  }else{
    const end=target(h,b,k,angle)
    courseMap=map(canvas,h,b,aerial&&!putter(k),k,landing?end:null,art,
      h.round?{end,view:surveyCamera,fit:camera==='shot',controlsTop:q('Explore').offsetTop}:null)
  }
  drawAim()
}
// Only animate the downhill markers. Reuse the full, still planning image.
const aimBase=document.createElement('canvas')
let flowFrame,detailScale=1
function stopFlow(){cancelAnimationFrame(flowFrame)}
function setPreview(open){
  show(q('Preview'),open)
  q('Breaks').setAttribute('aria-pressed',String(open))
}
q('Breaks').onclick=()=>{
  if(screen!=='round'||shot||!game.h.green?.length)return
  setPreview(q('Preview').hidden)
  drawAim()
}
function drawAim(){
  stopFlow()
  if(!putter(k)){
    const wind=windRead(game.h.wind,angle)
    say('Speed',wind.mph+' MPH')
    q('Compass').style.transform='rotate('+wind.angle+'deg)'
    q('Compass').style.visibility=wind.mph?'visible':'hidden'
    q('Wind').setAttribute('aria-label',wind.mph?'Wind '+wind.mph+' MPH, '+Math.round(wind.angle)+' degrees clockwise from aim':'Calm')
  }
  const preview=!q('Preview').hidden
  const canvas=q(preview?'Contours':'Map')
  const flow=preview?greenPreview(canvas,game.h,game.display):courseMap.aim(k,angle,detailScale)
  if(!flow||!preview&&(shot||btn.disabled))return
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return flow(0)
  const c=canvas.getContext('2d')
  if(aimBase.width!==canvas.width||aimBase.height!==canvas.height){
    aimBase.width=canvas.width;aimBase.height=canvas.height
  }
  const base=aimBase.getContext('2d')
  base.clearRect(0,0,canvas.width,canvas.height)
  base.drawImage(canvas,0,0)
  let last=-Infinity
  function animateFlow(time){
    if(disposed||screen!=='round'||shot&&!preview)return
    if(time-last>=1000/30&&!document.hidden){
      last=time
      c.save();c.resetTransform()
      if(preview)c.clearRect(0,0,canvas.width,canvas.height)
      c.drawImage(aimBase,0,0);c.restore()
      flow(time)
    }
    flowFrame=requestAnimationFrame(animateFlow)
  }
  animateFlow(performance.now())
}
function setControls(lock){
  for(const el of [bag,q('Pick'),q('Prev'),q('Next'),q('Spin'),q('Plan'),q('L'),q('R'),q('Zoom')])el.disabled=lock
  btn.disabled=lock
  if(lock&&exit)exit.disabled=true
}
function aim(a){
  if(setup||shot||btn.disabled||screen!=='round')return
  const center=bearing(game.display.p,game.h.pin)
  angle=Math.max(center-90,Math.min(center+90,a))
  if(camera==='landing'||camera==='shot'||magnification<1)draw()
  else drawAim()
}
q('L').onclick=()=>aim(angle-.5);q('R').onclick=()=>aim(angle+.5)
const scene=q('Scene')
function setCamera(next){
  if(shot||btn.disabled||screen!=='round')return
  if(next==='landing')beforeZoom=camera
  resetZoom();camera=next;draw()
}
let magnification=1,surveyCamera
function toggleZoom(){
  if(camera==='shot')return setCamera('player')
  if(game?.h?.round)return setCamera(camera==='landing'?beforeZoom:'landing')
  if(magnification>1&&camera!=='landing')return setCamera(camera)
  setCamera(camera==='landing'?beforeZoom:'landing')
}
const {reset:resetZoom,step:zoomStep,restore:restoreZoom}=courseGestures(scene,q('Map'),{
  enabled:()=>screen==='round'&&q('Preview').hidden&&!btn.disabled&&!shot&&!busy,
  survey:()=>!!game?.h?.round,
  pan:()=>!!setup,
  club:step=>swipeClub(step),
  detail(view,reset){
    const {scale}=view
    surveyCamera=view
    magnification=scale
    if(reset){detailScale=1;return}
    if(game?.h?.round){
      if(screen!=='round'||shot)return
      if(camera==='player')camera='shot'
      draw()
      return
    }
    const out=camera==='landing'||scale>1
    q('Zoom').classList.toggle('out',out)
    q('Zoom').setAttribute('aria-label',out?'Zoom out':'Zoom to landing area')
    const rounded=Math.max(1,Math.round(scale*2)/2)
    if(detailScale===rounded)return
    detailScale=rounded
    if(camera==='landing'&&screen==='round'&&!shot)drawAim()
  },
  zoomed:()=>camera==='landing',toggle:toggleZoom,angle:()=>angle,aim,signal:lifecycle.signal
})
function closeBag(){
  spin.close()
  show(q('Chooser'),false);q('Pick').setAttribute('aria-expanded','false');syncToolbar()
  q('Game').inert=false
}
function chooseClub(){
  dismiss()
  const list=q('Choices')
  list.replaceChildren()
  const allowed=legal(game.display,game.h)
  for(const family of ['Wood','Iron','Wedge','Putter']){
    const members=allowed.filter(i=>clubs[i][6]===family)
    if(!members.length)continue
    add('div',family+'s','family',list)
    const group=add('div','','club-row'+(members.length===3?' triple':''),list)
    for(const i of members){
      const [name,length]=clubs[i]
      const item=add('button',name.replace('Pitching Wedge','Pitching').replace('Sand Wedge','Sand').replace('Lob Wedge','Lob').replace('Approach Wedge','Approach'),'cursor-interaction',group)
      add('small',length+(putter(i)?' ft':' yd'),'',item)
      item.setAttribute('aria-label',name+' '+length+(putter(i)?' ft':' yd'))
      item.setAttribute('aria-pressed',String(i===k))
      item.onclick=()=>{closeBag();bag.value=i;bag.onchange();q('Pick').focus({preventScroll:true})}
    }
  }
  showTapReport(list)
  q('Pick').setAttribute('aria-expanded','true')
  show(q('Chooser'),true);q('Game').inert=true;syncToolbar()
  list.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
}
q('Pick').onclick=chooseClub
q('Close').onclick=closeBag
q('Chooser').onclick=e=>{if(e.target===q('Chooser'))closeBag()}
q('Chooser').onkeydown=e=>{if(e.key==='Escape'){closeBag();q('Pick').focus()}}
bag.onchange=()=>{k=Number(bag.value);say('Pick',bag.selectedOptions[0].textContent);resetZoom();draw()}
function swipeClub(direction){
  if(setup||shot||busy||btn.disabled||screen!=='round')return
  // Keep vertical gestures separate from aim, but leave putter changes to the bag and arrows.
  if(game.display.ground==='green')return
  // Bag order groups woods, irons and putters. Compare their printed
  // distances in one unit and stop at either end instead of wrapping.
  const yards=i=>clubs[i][1]/(putter(i)?3:1)
  const ordered=Array.from(bag.options,o=>Number(o.value)).sort((a,b)=>yards(a)-yards(b))
  const next=ordered[ordered.indexOf(k)+direction]
  if(next===undefined)return
  bag.value=String(next)
  bag.onchange()
}
function cycleClub(step){
  if(setup||shot||busy||btn.disabled||screen!=='round')return
  bag.selectedIndex=(bag.selectedIndex+step+bag.length)%bag.length;bag.onchange()
}
for(const [name,step] of [['Next',1],['Prev',-1]])q(name).onclick=()=>cycleClub(step)
q('Scout').onclick=()=>{
  if(!game?.h?.round||screen!=='round'||shot||busy||btn.disabled)return
  if(setup){
    const saved=setup
    setup=null
    camera=saved.camera
    beforeZoom=saved.beforeZoom
    restoreZoom(saved.view)
  }else{
    setup={camera,beforeZoom,view:surveyCamera}
    if(camera==='player'){resetZoom();camera='map'}
    else restoreZoom(surveyCamera)
  }
  draw()
}
q('Zoom').onclick=toggleZoom
q('Less').onclick=()=>zoomStep(1/1.5)
q('More').onclick=()=>zoomStep(1.5)
q('Reset').onclick=()=>{
  if(shot||btn.disabled||screen!=='round')return
  resetZoom();draw()
}
q('Plan').onclick=()=>setCamera(camera==='player'&&magnification>=1?'map':'player')
const resize=new ResizeObserver(()=>{
  prepared=null
  if(screen==='round'){
    resetZoom();draw()
    if(atomic&&!btn.disabled&&!shot)prepareCamera()
  }
  if(film)film.index=-1
})
resize.observe(q('Phone'))
function move(x,w){
  q('Needle').style.left=x*100+'%';q('Fill').style.width=w*100+'%'
}
// Temporary phone diagnostics. Only the latest local swing, in memory, with
// relative times and control names. Never put input history on the game card.
const reportUntil=Date.UTC(2026,11,28,6)
let tapReport
function noteTap(t,where,result){
  if(!tapReport||tapReport.lines.length>=10)return
  tapReport.lines.push(Math.round(t)+' ms · '+where+' · '+result)
}
function showTapReport(parent){
  if(!tapReport||Date.now()>=reportUntil||tapReport.id!==game.id||tapReport.seq!==game.me.shots.length)return
  const last=game.me.shots.at(-1)
  if(!last?.whiff&&!last?.duff)return
  const report=add('details','','tap-report',parent)
  add('summary','Last swing · Tap details','',report)
  for(const line of tapReport.lines)add('div',line,'',report)
  add('div',last.whiff?'Timed out':'Strike outside teal','',report)
}
function tick(){
  if(!shot||shot.done)return
  const t=performance.now()-shot.at,T=meterTime(game.h,k),single=powerOnly(game.h,k)
  if(!single)shot.frames.push(t)
  const position=meterPercent(game.h,k,T,t)/100
  move(position,shot.powerTap?meterPercent(game.h,k,T,shot.powerTap)/100:position)
  if(single)say('Tap','Stop')
  else if(shot.powerTap)say('Tap',t<T?'Power set':'Accuracy')
  else say('Tap',t<=T||powerOffset(game.h,k,t)!==undefined?'Power':'Missed power')
  // Paint the endpoint before retiring the button. A queued pointer-down
  // can still select the in-range frame it saw.
  if(shot.atEnd){
    noteTap(t,'End',shot.powerTap?'No accuracy lock':'No power lock')
    shot.done=true;btn.disabled=true;say('Tap','Waiting')
    if(!document.hidden)note((shot.powerTap?'Missed accuracy':'Missed power')+' · No stroke added')
    if(shot.begin||shot.interrupted||document.hidden)void restoreMeter(shot)
    else{
      // Arcade and Async have no reservation until the final tap.
      // Leave the current club, aim and spin in place for another try.
      localSwing=null
      shot=null
      scene.classList.remove('swinging')
      setControls(false)
      say('Tap',putter(k)?'Putt':'Swing')
      move(0,0);show(q('Lock'),false)
      syncToolbar();draw()
    }
    return
  }
  shot.atEnd=t>=swingDuration(game.h,k)
  animation=requestAnimationFrame(tick)
}
function owns(current){
  return !disposed&&current===shot&&current.ticket===ticket&&current.id===game?.id&&current.hole===game.h?.number
}
async function startMeter(current){
  try{
    let receipt
    try{receipt=await send({op:'begin',key:current.key,club:k,aim:angle,...current.spinInput,seq:game.me.shots.length})}
    catch(error){
      if(!owns(current))return
      receipt=await request({op:'read',id:current.id})
    }
    if(!owns(current))return
    if(receipt.me?.attempt?.key===current.key&&!receipt.paused&&receipt.me.attempt.due>receipt.now)return receipt
    render(receipt)
  }catch(error){if(owns(current))fail(error)}
}
async function restoreMeter(current){
  await current.begin
  if(!owns(current))return
  localSwing=null
  shot=null
  await act(()=>open(current.id))
}
// Only local playback waits for the accuracy lock. Submission and the
// server clock run independently, even with an immediate confirmation.
function afterAccuracy(current,start){
  if(!owns(current))return
  if(performance.now()<current.holdUntil){
    animation=requestAnimationFrame(()=>afterAccuracy(current,start))
  }else start()
}
const atomic=hosted&&!host?.practice
async function finishMeter(current,fields){
  const ledger=strokes(current.id)
  if(atomic){
    const input={club:current.club,aim:current.aim,...current.spinInput,...fields,
      ...(game.mode==='live'?{attempt:current.reservation}:{})}
    let entry
    try{entry=ledger.stageStroke(game,current.key,input)}
    catch{
      // Storage was revoked between meter start and lock. Still commit this
      // exact decision before permitting another swing on this page.
      entry=ledger.stageStroke(game,current.key,input,false)
    }
    if(!entry)return restoreMeter(current)
    const submitted=performance.now()
    const delivery=reconcile(ledger,game,entry,()=>owns(current))
    const before=game.me.ball
    const event=flight(game.h,before,input)
    event.seq=entry.seq
    current.preview=foregroundShot(event,!!game.h.round)
    afterAccuracy(current,()=>playback([current.preview],0,false,'Your shot',current))
    const v=await delivery
    if(!owns(current)||!v)return
    const saved=v.me?.shots?.[entry.seq-1]
    const exact=v.id===entry.body.id&&v.h?.hash===entry.hash&&v.h.number===entry.hole&&
      v.me.lastAttempt===entry.body.key&&saved?.seq===entry.seq
    localSwing=null
    if(!exact){
      shot=null
      render(v)
      return
    }
    measurement('links.submit-to-confirmation',submitted)
    current.confirmed=v
    current.receivedAt=performance.now()
    // A slow response may already be older than the clock established when
    // the card opened. Never wait a second movie duration after a late ACK.
    current.serverAt=Math.max(v.now,now())
    // Never substitute the predicted lie or score for the saved one. The
    // same film continues at its current sample, including a delayed cup.
    current.preview=foregroundShot(saved,!!game.h.round)
    if(film?.delivery===current){
      film.events[0]=current.preview
      film.total=film.events[0].ms
      if(film.waiting){
        film.waiting=false
        film.last=performance.now()
        if(saved.holed)film.elapsed=saved.trace.at(-1)[0]
        animate()
      }
    }
    return
  }
  // Keep the tap even when the begin response is still in flight.
  const entry=ledger.stage(game,uuid(),current.key,fields)
  say('Tap','Saving…')
  const receipt=await current.begin
  if(!receipt||!owns(current))return
  try{
    const result=await reconcile(ledger,receipt,entry,()=>owns(current))
    afterAccuracy(current,()=>render(result))
  }catch(error){if(owns(current))fail(error)}
}
function tap(e,where='Button'){
  if(setup||screen!=='round'||busy||btn.disabled||!q('Chooser').hidden)return
  const at=e.timeStamp>0&&Math.abs(e.timeStamp-performance.now())<60000?e.timeStamp:performance.now()
  const T=meterTime(game.h,k)
  if(!shot){
    if(atomic){
      try{
        const slot='stroke:'+game.id
        if(saved.getItem(slot)){
          journal=null
          return act(()=>open(game.id))
        }
        saved.setItem(slot+':probe','1')
        saved.removeItem(slot+':probe')
      }catch{return note('Enable device storage to save your swing.')}
    }
    if(sound)preloadSounds()
    dismiss()
    if(!q('Preview').hidden){setPreview(false);drawAim()}
    if(camera!=='player')setCamera('player')
    stopFlow();resetZoom()
    const key=uuid()
    scene.classList.add('swinging')
    sound?.unlock?.()
    setControls(true);btn.disabled=false
    shot={at,key,club:k,aim:angle,spinInput:spin.selection(),frames:[],id:game.id,hole:game.h.number,ticket:++ticket}
    localSwing={id:game.id,hole:game.h.number,key,seq:game.me.shots.length+1}
    tapReport=Date.now()<reportUntil?{...localSwing,lines:[]}:null
    noteTap(0,where,'Started')
    if(!atomic)shot.begin=startMeter(shot)
    else if(game.mode==='live'){
      shot.reservation=uuid()
      shot.begin=send({op:'begin',key:shot.reservation,club:k,aim:angle,...shot.spinInput,seq:game.me.shots.length}).catch(()=>null)
    }
    tick();return
  }
  const t=at-shot.at
  if(t<=0)return noteTap(t,where,'Same or earlier timestamp')
  const current=shot
  const single=powerOnly(game.h,k)
  // Stop is still enabled for the painted endpoint. Select that frame's
  // full power until tick retires it, without extending the saved meter.
  if(single&&(current.interrupted||document.hidden))return
  const stop=single?Math.min(t,T):meterFrame(current.frames,t)
  if(!current.powerTap){
    const power=powerOffset(game.h,k,t<=T?t:stop)
    if(power===undefined)return noteTap(t,where,stop===undefined?'No frame yet':'Power window closed')
    current.powerTap=power
    current.lockedAt=t
    noteTap(t,where,'Power locked at '+Math.round(100*power/T)+'%')
    show(q('Lock'),true);q('Lock').style.left=100*power/T+'%'
    q('Fill').style.width=100*power/T+'%'
    if(!single){
      say('Tap',t<T?'Power set':'Accuracy')
      return
    }
  }
  if(!single){
    if(stop===undefined||stop<T)return noteTap(t,where,'Before accuracy pass')
    if(stop<=current.lockedAt)return noteTap(t,where,'Still on power frame')
    if(stop>swingDuration(game.h,k))return noteTap(t,where,'Accuracy window closed')
    noteTap(t,where,'Accuracy frame '+Math.round(stop)+' ms')
  }
  if(!single)current.holdUntil=performance.now()+1000
  current.locked=at
  current.done=true;btn.disabled=true;cancelAnimationFrame(animation)
  move(meterPercent(game.h,k,T,stop)/100,meterPercent(game.h,k,T,current.powerTap)/100)
  say('Tap',putter(k)?'Putt':'Swing')
  void finishMeter(current,{powerTap:current.powerTap,...(single?{}:{accuracyTap:stop})})
}
// One pointerdown per contact, including a new finger while the previous
// one is still down. A compatibility click must never advance a second step.
const controls=btn.closest('.controls'),meter=controls.querySelector('.meter')
q('Game').addEventListener('pointerdown',e=>{
  if(q('Spin').contains(e.target))return
  const where=btn.contains(e.target)?'Button':meter.contains(e.target)?'Meter':controls.contains(e.target)?'Controls':null
  if(!where){
    if(shot&&!shot.done)noteTap(e.timeStamp-shot.at,'Outside controls','Ignored')
    return
  }
  // Keep club selection and the gaps around it safe before the first tap.
  if(!shot&&where==='Controls')return
  if(e.button!==0||(!e.isPrimary&&e.pointerType!=='touch'))return
  e.preventDefault()
  tap(e,where)
},{...options,capture:true})
btn.onclick=e=>{if(e.detail===0&&!e.pointerType)tap(e)}
btn.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)tap(e)}}
function showFilm(label,review){
  panelView(label);show(panel,false);show(q('Replay'),true);screen='film'
  const h=game.h
  const fields=q('Replay').querySelectorAll('.hdr span')
  fields[0].textContent='HOLE '+h.number;fields[1].textContent='PAR '+h.par;fields[2].textContent=h.tee.yards+' YD'
  for(const el of root.querySelectorAll('.bar,.timeline'))show(el,review)
  show(q('Duff'),false);show(q('Score'),false)
}
function filmCamera(e){
  const art=sceneFor(game.h)
  return cameraReady(game.h)
    ?playerCamera(q('Film'),game.h,e.before,atlas,!!e.contactMs,art)
    :map(q('Film'),game.h,e.before,e.before.ground!=='green',undefined,null,art)
}
// Rasterize the same replay canvas while aiming. No second gameplay surface,
// guessed dimensions or shot inputs are involved.
function prepareCamera(){
  cancelAnimationFrame(prepareFrame)
  prepareFrame=requestAnimationFrame(()=>{
    if(disposed||shot||screen!=='round'||!cameraReady(game.h)||document.hidden)return
    const reel=q('Replay'),canvas=q('Film'),before=game.me.ball
    if(!before||!reel.hidden||prepared?.before===before)return
    reel.style.cssText='position:absolute;inset:0;grid-row:-2/-1;visibility:hidden;pointer-events:none'
    for(const el of reel.querySelectorAll('.bar,.timeline'))show(el,false)
    say('Shot','Your shot')
    try{
      show(reel,true)
      const camera=filmCamera({before,contactMs:1})
      prepared={before,camera,width:canvas.clientWidth,height:canvas.clientHeight}
    }finally{
      show(reel,false)
      reel.style.cssText=''
    }
  })
}
function playback(events,offset,review,label,delivery){
  showFilm(label,review)
  const total=events.reduce((sum,e)=>sum+e.ms,0)
  if(host?.asyncBoard&&review)offset=Math.min(offset,Math.max(0,total-1))
  const side=events===game.other?.shots||label==='Opponent'?'peer':'self'
  film={side,events,delivery,elapsed:offset,index:-1,last:performance.now(),rate:1,total,review,paused:false,checkpoint:offset}
  say('Pause','Pause');rates()
  if(!events.length){
    say('Shot','No shots recorded');say('FilmLabel','Deadline')
    q('Film').width=1;return
  }
  animate()
}
function animate(){
  const f=film
  if(!f)return
  const ts=performance.now(),previous=f.elapsed
  if(!f.paused)f.elapsed+=(ts-f.last)*f.rate
  if(!f.review&&!f.interrupted&&!document.hidden&&!f.cup){
    f.elapsed=sampleShotClock(f.events[0],previous,f.elapsed)
  }
  f.last=ts
  if(f.resultUntil){
    if(ts>=f.resultUntil)return endMovie()
    animation=requestAnimationFrame(animate);return
  }
  // A suspended frame can span both the cup and its confirmation. Show
  // the saved result once before handing off, without replaying impact.
  if(f.scoreEnd||f.delivery?.confirmed&&f.events[0].holed&&!f.cup)
    f.elapsed=Math.min(f.elapsed,f.total-1)
  if(f.elapsed>=f.total)return endMovie()
  let i=0,t=f.elapsed
  while(t>=f.events[i].ms)t-=f.events[i++].ms
  const e=f.events[i]
  if(f.index!==i){
    f.index=i
    show(q('Score'),false)
    say('Shot',e.seq+' · '+strokeLabel(e))
    if(e.whiff||e.duff)say('Duff',e.whiff&&e.before.ground==='green'?'PUTT TIMED OUT':'DUFFED IT')
    const canvas=q('Film')
    f.map=f.delivery&&prepared?.before===e.before&&prepared.width===canvas.clientWidth&&prepared.height===canvas.clientHeight
      ?prepared.camera:filmCamera(e)
    prepared=null
  }
  // Sample contact once even between slow frames or at 2×. The next frame
  // continues on server time. A seek or a reconnect past impact stays silent.
  const at=f.elapsed-t+(e.contactMs??0)
  const contact=e.contactMs&&previous<=at&&f.elapsed>=at&&f.sounded!==i
  const audible=!f.review&&!f.interrupted&&!document.hidden&&sound
  const id=game.id+':'+game.h.number+':'+f.side+':'+e.seq
  if(contact)t=e.contactMs
  const impact=t-(e.contactMs??0)
  f.map.frame(e,t)
  if(f.delivery&&!f.started){
    f.started=true
    measurement('links.meter-to-frame',f.delivery.locked)
  }
  if(contact){
    f.sounded=i
    if(f.delivery)measurement('links.meter-to-contact',f.delivery.locked)
    if(audible)try{
      stopVoice()
      announcement=new AbortController()
      playImpact(sound,id,e,announcement.signal)
    }catch{/* Presentation only. */}
  }
  const cup=e.trace.at(-1)[0]
  if(!f.review&&e.holed&&t>=cup&&Number.isFinite(e.score)){
    if(!f.cup){
      f.cup=true
      say('Score',scoreName(e.score,game.h.par));show(q('Score'),true)
      f.scoreEnd=ts+1500
      // A local preview can cross the cup before the saved score arrives.
      // The first confirmed banner owns its sound. A reconnect still has
      // to cross the cup on screen to be audible.
      if(audible&&(f.delivery?.confirmed||previous<=cup)&&sound.enabled()){
        stopVoice()
        announcement=new AbortController()
        try{holeOut(sound,id,e,game.h.par,announcement.signal)}catch{/* Muted or unavailable. */}
        // Leave time for the cup and score tone, even on a fast tap.
        f.scoreEnd=ts+2600
      }
    }
    if(f.scoreEnd&&t>=cup+175)f.resultUntil=f.scoreEnd
  }
  f.interrupted=false
  show(q('Duff'),!!(e.duff||e.whiff)&&impact>=0&&impact<1250&&!f.cup)
  say('FilmLabel',t>e.ms-530?f.delivery&&!f.delivery.confirmed?'Saving shot…':outcome(e):lies[e.before.id][0])
  q('Elapsed').style.width=100*(contact?at:f.elapsed)/f.total+'%'
  if(f.review&&f.elapsed-f.checkpoint>1400)checkpoint()
  animation=requestAnimationFrame(animate)
}
function checkpoint(){
  if(film?.review&&game.review==='opened'){
    film.checkpoint=film.elapsed
    send({op:'checkpoint',offset:film.elapsed}).catch(()=>{})
  }
}
function endMovie(skipped=false){
  if(!film)return
  if(film.delivery){
    const current=film.delivery
    if(!current.confirmed){
      film.waiting=true
      say('FilmLabel','Saving shot…')
      return
    }
    const v=current.confirmed
    const serverNow=current.serverAt+performance.now()-current.receivedAt
    const remaining=v.me.ready-serverNow
    if(remaining>0){
      film.waiting=true
      attemptWake=setTimeout(()=>{if(owns(current)&&film?.delivery===current)endMovie()},Math.ceil(remaining))
      return
    }
    const result=shotSummary(v.me.shots.at(-1),v.h)
    shot=null;film=null
    if(v.me.done&&v.phase==='play'&&v.mode!=='async'&&(v.mode!=='live'||v.other?.done)){
      return act(async()=>{
        for(let retries=0;!disposed;retries++){
          try{await open(v.id);connection('');return}
          catch{
            if(disposed)return
            connection('Reconnecting… Your shot is confirmed.')
            await backoff(retries)
          }
        }
      })
    }
    render({...v,now:serverNow},true)
    if(result&&screen==='round')showDistances(result)
    if(pendingWake){pendingWake=false;refresh()}
    return
  }
  cancelAnimationFrame(animation)
  const {review,events,side}=film
  stopVoice()
  film=null
  const finish=async()=>{
    if(!review){
      const e=events.at(-1)
      const result=side==='self'&&shotSummary(e,game.h)
      const id=game.id
      // This card's final shot has already played. Hand off the submitted
      // hole without reentering playback or reading a later segment.
      if(host?.asyncBoard&&game.phase==='play'&&game.me.done)return submittedHole(game)
      await open(id)
      if(result&&game?.id===id&&game.me?.shots.length===e.seq&&!film&&screen==='round'){
        showDistances(result)
      }
      return
    }
    if(game.review==='opened')game=await send({op:'viewed',...(host?.asyncBoard?{skipped}:{})})
    if(!host?.asyncBoard)scorecard()
  }
  if(busy)queueMicrotask(()=>act(finish))
  else act(finish)
}
function rates(){
  root.querySelectorAll('[data-rate]').forEach(el=>{
    el.setAttribute('aria-pressed',String(+el.dataset.rate===film.rate))
    el.onclick=()=>{if(film){film.rate=+el.dataset.rate;rates()}}
  })
}
q('Skip').onclick=()=>endMovie(true)
q('Pause').onclick=()=>{
  if(!film)return
  film.paused=!film.paused;say('Pause',film.paused?'Play':'Pause');checkpoint()
}
async function toggleTablePause(v){
  try{await host.liveBoard.pause(v)}catch{note('Pause unavailable. Try again between swings.')}
  await open(v.id)
}
q('Back').onclick=()=>{
  if(shot||busy)return
  if(!q('Chooser').hidden)return closeBag()
  if(host?.liveBoard)return screen==='round'&&act(()=>toggleTablePause(game))
  if(host?.matches&&screen==='round'&&game?.mode==='live'&&game.mine&&!game.me.attempt){
    return act(async()=>render(await send({op:'pause'})))
  }
  stopVoice();checkpoint();cancelAnimationFrame(animation);film=null;act(lobby)
}
function refresh(){
  if(disposed)return
  if(wakeDelivery){signalDelivery();return}
  if(shot&&host?.liveBoard){pendingWake=true;return}
  if(host?.matches&&busy){pendingWake=true;return}
  if(busy||shot||film||screen==='join')return
  const stamp=++ticket
  if(!game){
    if(screen==='lobby')act(lobby)
    return
  }
  savedCard(game.id,()=>!disposed&&stamp===ticket).then(v=>{
    if(disposed||stamp!==ticket||film||busy||shot)return
    if(screen==='round'&&game.phase===v.phase&&!v.paused&&(!host?.liveBoard||v.revision===game.revision)&&game.h.number===v.h.number&&game.me.shots.length===v.me.shots.length&&game.me.attempt?.key===v.me.attempt?.key&&game.events?.length===v.events?.length)return
    render(v)
  }).catch(()=>{if(!disposed&&stamp===ticket)note('Reconnecting…')})
}
async function connect(){
  if(hosted||disposed)return
  const abort=new AbortController()
  stream?.abort();stream=abort
  try{
    const res=await fetch('/updates',{method:'POST',headers:{'Content-Type':'application/json',Authorization:secret},body:'{"op":"updates"}',signal:abort.signal})
    if(!res.ok)throw Error()
    const reader=res.body.getReader(),decoder=new TextDecoder()
    let chunk=''
    for(;;){
      const entry=await reader.read()
      if(entry.done)break
      chunk+=decoder.decode(entry.value,{stream:true})
      const parts=chunk.split('\n\n');chunk=parts.pop()
      for(const p of parts)if(p.startsWith('data:'))refresh()
    }
  }catch{}
  if(stream===abort)setTimeout(()=>{if(stream===abort)connect()},2000)
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    if(!shot?.done)localSwing=null
    if(shot&&!shot.done)shot.interrupted=true
    dismiss();resetZoom();stopVoice()
    if(film&&!film.review)film.interrupted=true
    if(film?.review&&!film.paused)q('Pause').click()
  }else{connect();refresh()}
},options)
window.addEventListener('online',()=>{connect();refresh()},options)
window.addEventListener('pagehide',()=>{
  if(shot&&!shot.done)shot.interrupted=true
  checkpoint()
},options)
window.addEventListener('pageshow',event=>{if(event.persisted)refresh()},options)
async function boot(){
  if(host?.liveBoard){
    host.subscribe(refresh)
    return open(host.liveBoard.id)
  }
  if(host?.asyncBoard){
    // The saved course may still be downloading after the replay prompt.
    if(host.asyncBoard.replayId){
      panelView('Opponent replay')
      const skip=add('button','Skip','gold')
      skip.onclick=()=>{
        skip.disabled=true
        request({op:'viewed',id:host.asyncBoard.childId,skipped:true}).catch(fail)
      }
    }
    return open(host.asyncBoard.childId)
  }
  if(host?.practice){
    q('Back').setAttribute('aria-label','Choose another shot')
    if(study)return render(await send({op:'preview',id:uuid(),tee:study.tee,pin:0}))
    return practiceMenu()
  }
  if(hosted){
    host.subscribe?.(refresh)
    const data=await request({op:'lobby'})
    peers=data.peers??[]
    const active=data.games.find(g=>g.phase==='play'&&(!host.matches||g.mode==='live'&&host.mode!=='async'))
    if(active&&host.matches&&active.mode==='live')return open(active.id)
    return lobby(data)
  }
  const url=new URLSearchParams(location.hash.slice(1))
  const join=url.get('join'),id=url.get('id'),gate=url.get('gate')
  if(!secret){
    if(!gate&&!join){
      panelView('P-Town Links')
      add('h2','Private playtest');add('p','Open the playtest link or an invitation on this device.')
      return
    }
    secret=(await request({op:'enter',join,id,gate},'/enter')).secret
    saved.golfSecret=secret
  }
  connect()
  if(join&&id){
    const offer=await request({op:'offer',id,join})
    panelView(modes[offer.mode]+' invitation');screen='join'
    hero(offer.course,'PAR '+offer.par+'  ·  '+offer.tee.name+' tees  ·  '+offer.tee.yards+' yd')
    add('p',offer.mode==='live'?'Join this private live round. Play starts immediately.':'Play this hole independently. Both players have 48 hours to finish. Missing the deadline forfeits the hole if your opponent has finished.')
    add('p','Invite expires '+fmt(offer.expires)+' · No stakes')
    button('Accept invitation',async()=>{
      const v=await send({op:'accept',id,join});history.replaceState(null,'','/');render(v)
    })
    return
  }
  history.replaceState(null,'',location.pathname)
  if(location.pathname==='/arcade/hill-country'){
    const data=await request({op:'lobby'})
    const current=data.games.find(g=>g.mode==='arcade'&&g.phase==='play')
    if(current)await open(current.id)
    else render(await send({op:'create',mode:'arcade',id:uuid(),course:data.courses.find(c=>c.id==='hill-country').hash,tee:0}))
  }else if(saved.golfCurrent&&location.pathname==='/')await open(saved.golfCurrent)
  else await lobby()
}
act(boot)
return ()=>{
  if(host?.asyncBoard)checkpoint()
  if(exit){exit.hidden=true;exit.disabled=true;exit.onclick=null}
  if(host?.tools){q('Back').onclick=null;q('Plan').onclick=null}
  clearCard();dismiss();stopFlow();stopVoice();unsubscribe?.();cancelAnimationFrame(prepareFrame)
  disposed=true;ticket++;film=null;shot=null;stream?.abort();stream=null
  resize.disconnect();lifecycle.abort();cancelAnimationFrame(animation)
  clearInterval(clockTimer);clearTimeout(attemptWake);clearTimeout(alertTimer)
}
}
if(!import.meta.env?.PROD&&document.body.id==='hillview')mountGolf(document.body)
