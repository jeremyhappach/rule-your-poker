import React,{useLayoutEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter,useLocation,useNavigate} from 'react-router-dom'
import {platformAudio} from '@/lib/audio/platformAudio'
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell'
import {TurnReviewLink} from '@/components/delayed/AsyncResultLink'
import {ChildResults,MatchFinale} from '@/components/delayed/ResultReview'
import Stick,{StickBoard} from '@/components/stick/Stick'
import {draw,edge} from '@/components/stick/table.mjs'
import {W,H,seven} from '@/lib/stick/engine.mjs'
import {me,state,scene,reviewing,live,start,reset,last} from './store.mjs'
import '@/index.css'
import '@/lib/arcade/arcade.css'
import '@/lib/delayed/delayed.css'
import '@/components/delayed/matchLobby.css'
import './room.css'

platformAudio.setUser(me)
platformAudio.setPreference(me,true)
platformAudio.install()
const lineup=[
 ['win','Clean finish','Pocket the called 8'],
 ['scratch','Scratch on the 8','Watch the cue ball follow it in'],
 ['wrong','Wrong pocket','Call the side and sink the 8 in the corner'],
 ['rival','Opponent wins','Watch Riley’s turn'],
 ['foul','Opponent fouls','Review a late scratch'],
 ['run','Your turn next','Watch Riley’s visit, then play the table'],
 ['early','Early 8-ball','Pocket the 8 while a solid is still on the table'],
 ['chess','P-Town Chess','Open Riley’s move from the Async lobby']
]
const chosen=lineup.find(([key])=>key===scene)
const home=()=>{reset();location.assign(live?'/?live=1':'/')}
const restart=()=>{reset();location.reload()}
function Cover(){
 const board=useRef(null)
 useLayoutEffect(()=>{
  if(board.current)draw(board.current,{table:seven,balls:last.before.balls,angle:last.input.angle,spin:last.input.spin,call:last.input.call,aim:true,power:.36})
 },[])
 return <canvas className="sample" ref={board} width={W+2*edge} height={H+2*edge} aria-label="Prepared 8-ball shot"/>
}
function Menu(){
 const cases=live?lineup.filter(([key])=>key!=='run'&&key!=='chess'):lineup
 return <main className="preview-wrap"><section className="room">
  <small>P-TOWN · PREVIEW ROOM</small><h1>Shootin’ Stick</h1>
  <p>Sound on for the finish.</p>
  <nav className="preview-mode" aria-label="Preview mode">
   <a href="/" aria-current={!live?'page':undefined}>Async</a>
   <a href="/?live=1" aria-current={live?'page':undefined}>Live</a>
  </nav>
  <div className="cases">{cases.map(([key,name,caption],i)=><a key={key} href={'/?scene='+key+(live?'&live=1':'')} onClick={reset}>
    <i>{i+1}</i><div><strong>{name}</strong><span>{caption}</span></div><b>›</b>
  </a>)}</div><p>Simulated $5 stakes · No accounts or balances</p>
 </section></main>
}
function Entrance(){
 const go=useNavigate()
 const ready=state?.seen
 const opponent=reviewing||scene==='run'
 function begin(){
  platformAudio.unlock(true)
  start()
  go('/delayed/'+state.matchId+'/play/'+state.id)
 }
 return <main className="preview-wrap"><section className="room entrance">
  <small>{live?'LIVE TABLE':opponent?'ASYNC LOBBY':'ASYNC TABLE'} · PREVIEW</small>
  <h1>{scene==='chess'?'P-Town Chess':opponent?'Shootin’ Stick':chosen[1]}</h1>
  {opponent?<div className="lineup"><span>You</span><i>{scene==='chess'?'♞':'8'}</i><span>Riley</span></div>:<Cover/>}
  <p>{ready?'Result viewed':opponent?'Your turn':chosen[2]}</p>
  <strong>$5 simulated stake</strong>
  {ready?<button className="begin" onClick={restart}>Play again</button>:reviewing?
   <TurnReviewLink className="begin" userId={me} matchId={state.matchId} childId={state.id}/>:
   <button className="begin" onClick={begin}>{scene==='run'?'Take Turn':live&&['rival','foul'].includes(scene)?'Watch shot':scene==='early'?'Shoot the 1':'Shoot the 8'}</button>}
 </section></main>
}
function Live(){
 return <main className="arcade-run" data-shell-presentation-mode="fullscreen">
  <FullscreenGameShell className="stick-shell" title="Shootin’ Stick" description="$5" activeTab="cards" setActiveTab={()=>{}} panel={null} navigation={<b>Live</b>}>
   <StickBoard id={state.id} mode="live" userId={me}/>
  </FullscreenGameShell>
 </main>
}
function Room(){
 const location=useLocation()
 const q=new URLSearchParams(location.search)
 if(!chosen)return <Menu/>
 const props={userId:me,matchId:state?.matchId,childId:state?.id}
 const play=location.pathname.includes('/play/')
 return <div className="practice-room">
  <nav className="preview-nav"><button onClick={home}>‹ All previews</button><span>Preview · {live?'Live':'Async'}</span><button onClick={restart}>Restart</button></nav>
  {play?(live?<Live/>:<Stick {...props}/>):q.has('review')?<ChildResults {...props}/>:q.has('finale')?<MatchFinale {...props}/>:<Entrance/>}
 </div>
}
if(!chosen||performance.getEntriesByType('navigation')[0]?.type!=='reload')reset()
const resumed=!!state
if(chosen&&reviewing&&!state)start()
const entry=!resumed||state?.seen?'/':reviewing?'/delayed/'+state.matchId+'?review='+state.id:'/delayed/'+state.matchId+'/play/'+state.id
createRoot(document.getElementById('root')).render(<MemoryRouter initialEntries={[entry]}><Room/></MemoryRouter>)
