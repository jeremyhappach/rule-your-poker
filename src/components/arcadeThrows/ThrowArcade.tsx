import {useEffect,useRef,useState} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {ArrowLeft,FastForward} from 'lucide-react';
import {ArcadeAbandonButton} from '../arcade/ArcadeAbandonButton';
import {ArcadeInfo} from '../arcade/ArcadeInfo';
import {GameplaySoundButton} from '../GameplaySoundButton';
import {NotificationBell} from '../delayed/NotificationBell';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import {arcadeRequest} from '@/lib/arcade/client';
import {APPROVED_TILE_ARTWORK,bannerImage} from '@/lib/arcade/tileArtwork';
import {platformAudio} from '@/lib/audio/platformAudio';
import {findGame} from '@/lib/gameCatalog';
import {variants as dartFormats} from '@/lib/darts/rules.mjs';
import {variants as bowlingFormats} from '@/lib/bowling/rules.mjs';
import {mountThrows} from './surface.mjs';
import './throws.css';

type Game='bowling'|'darts';
type Props={game:Game;userId:string;runId?:string;kidsCorner?:'restricted'|'regular'};
type Run={id:string;variant:string;seq:number;status:string;version:string};
const throwRequest=<T,>(cmd:Record<string,unknown>)=>arcadeRequest<T>({...cmd,controls:cmd.game==='darts'?3:2});
type Board={
  version:string;
  enabled:boolean;
  active:Run|null;
  result:null|{id:string;score:number;record:{kind:string};card:{score:number;frames?:{total:number}[]}};
  rows:{name:string;score:number;self:boolean;rank:number}[];
};
const boardUrl=(path:string,variant:string,result?:string)=>
  path+'?variant='+encodeURIComponent(variant)+(result?'&result='+result:'');

function Leaderboard({game,path,kidsCorner}:Pick<Props,'game'|'kidsCorner'>&{path:string}){
  const navigate=useNavigate();
  const [params]=useSearchParams();
  const formats:string[]=game==='darts'?dartFormats:bowlingFormats;
  const variant=formats.find(v=>v===params.get('variant'))??formats[0];
  const result=params.get('result');
  const previous=params.get('previous')==='1';
  const legacy=game==='darts'&&params.get('previous')==='2';
  const [period,setPeriod]=useState('30');
  const [board,setBoard]=useState<Board>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [revision,refresh]=useState(0);
  const request=useRef<string>();
  const name=findGame(game)!.name;
  const unit=game==='darts'?'Darts':'Score';
  const resume=board?.active;
  const recent=board?.result;
  const original=board?.version===game+'/1';
  const own=board?.rows.find(r=>r.self);
  useEffect(()=>{
    let live=true;
    setBoard(undefined);setError('');request.current=undefined;
    throwRequest<Board>({op:'leaderboard',game,variant,window:period,id:result,previous,...(legacy?{legacy}:{})})
      .then(value=>{if(live)setBoard(value);})
      .catch(e=>{if(live)setError(e.message);});
    return ()=>{live=false;};
  },[game,variant,result,period,revision,previous,legacy]);
  async function start(){
    if(busy||!board)return;
    setBusy(true);setError('');
    try {
      request.current??=crypto.randomUUID();
      const run=resume??await throwRequest<Run>({game,op:'start',variant,requestId:request.current});
      navigate(path+'/run/'+run.id);
    } catch(e){setError((e as Error).message);setBusy(false);}
  }
  async function abandon(){
    if(!resume||busy||!window.confirm('Abandon this saved game? No score will be posted.'))return;
    setBusy(true);
    try {
      await throwRequest({game,op:'abandon',id:resume.id,seq:resume.seq,requestId:crypto.randomUUID()});
      refresh(n=>n+1);
    } catch(e){setError((e as Error).message);}
    finally {setBusy(false);}
  }
  return <main className="arcade-page throw-leaderboard">
    <div className="throw-nav"><Link className="arcade-back" to={kidsCorner?'/kids':'/arcade'}><ArrowLeft size={18}/>{kidsCorner?'Back to Kids Corner':'Arcade'}</Link>
      <GameplaySoundButton localOnly={kidsCorner==='restricted'}/>{!kidsCorner&&<NotificationBell/>}</div>
    <header className="arcade-heading arcade-board-heading">
      <h1>{name}</h1><ArcadeInfo game={game} name={name} ruleset={resume?.version??(game==='darts'?board?.version:undefined)}/>
    </header>
    <img className="throw-art" alt="" {...bannerImage(APPROVED_TILE_ARTWORK[game]!)}/>
    {formats.length>1&&<div className="arcade-tabs" role="group" aria-label="Format">
      {formats.map(v=><button key={v} disabled={busy} aria-pressed={v===variant} onClick={()=>navigate(boardUrl(path,v),{replace:true})}>{v}</button>)}
    </div>}
    {recent&&<section role="status" className="arcade-result">
      <span>{recent.record.kind==='broken'?'Personal best!':'Game complete'}</span>
      <strong>{recent.score} {game==='bowling'?'points':'darts'}</strong>
      {game==='darts'&&<span>{variant==='Cricket'?recent.card.score+' points':'Double out'}</span>}
    </section>}
    <div className="throw-start">
      <button className="arcade-primary" disabled={busy||!board||(!resume&&!board.enabled)} onClick={start}>
        {busy?'Please wait…':resume?'Resume '+resume.variant:board&&!board.enabled?'Starts paused':game==='darts'?'Play '+variant:'Start bowling'}
      </button>
      {resume&&<ArcadeAbandonButton disabled={busy} onClick={abandon}/>}
    </div>
    {resume&&resume.variant!==variant&&<p className="arcade-note">Finish or abandon your saved {resume.variant} game to start {variant}.</p>}
    {resume?.version===game+'/1'&&<p className="arcade-note">Your saved game uses the original controls and leaderboard.</p>}
    {error&&<p role="alert">{error} <button className="underline" onClick={()=>refresh(n=>n+1)}>Refresh</button></p>}
    {!error&&!board&&<p role="status">Loading scores…</p>}
    <div className="arcade-tabs" role="group" aria-label="Leaderboard period">
      {['30','all'].map(w=><button key={w} disabled={busy} aria-pressed={w===period} onClick={()=>setPeriod(w)}>{w==='30'?'Last 30 days':'All time'}</button>)}
    </div>
    {board&&<>
      {game==='darts'&&board.version?<div className="throw-edition">
        {['Current scores','Original scores','Previous scores'].map((label,i)=>
          board.version===['darts/3','darts/1','darts/2'][i]?<strong key={label}>{label}</strong>:
          <Link key={label} to={boardUrl(path,variant)+(i?'&previous='+i:'')} replace>{label}</Link>)}
      </div>:board.version&&<div className="throw-edition">
        <strong>{original?'Original scores':'Current scores'}</strong>
        <Link to={boardUrl(path,variant)+(original?'':'&previous=1')} replace>{original?'View current scores':'View original scores'}</Link>
      </div>}
      <div className="arcade-summary"><div><span>Your best</span><strong>{own?.score??'—'}</strong></div><div><span>Your rank</span><strong>{own?'#'+own.rank:'—'}</strong></div></div>
      <section className="arcade-leaderboard">
        <h2>{variant} · {game==='darts'?'Fewest darts':'Highest score'}</h2>
        {!board.rows.length?<p>Be the first to finish a game.</p>:
          <table><thead><tr><th>Rank</th><th>Player</th><th>{unit}</th></tr></thead><tbody>
            {board.rows.map((row,i)=><tr key={i} data-self={row.self}><td>{row.rank}</td><td>{row.name}</td><td>{row.score}</td></tr>)}
          </tbody></table>}
      </section>
    </>}
  </main>;
}

function GameRun({game,runId,userId,kidsCorner,path}:Props&{runId:string;path:string}){
  const name=findGame(game)!.name;
  const root=useRef<HTMLDivElement>(null);
  const navigate=useNavigate();
  const fastKey='arcade-fast:'+userId+':'+game;
  const [fast,setFast]=useState(()=>localStorage.getItem(fastKey)==='on');
  const speed=useRef(fast);
  const [format,setFormat]=useState('');
  const [version,setVersion]=useState<string>();
  useEffect(()=>{
    const request=(cmd:Record<string,unknown>)=>throwRequest({...cmd,id:runId,game});
    const exit=(variant:string,completed:boolean)=>navigate(boardUrl(path,variant,completed?runId:undefined),{replace:true});
    return mountThrows(root.current!,{game,request,runId,userId,platformAudio,exit,setFormat,setVersion,fast:()=>speed.current});
  },[game,runId,userId,navigate,path]);
  function toggle(){
    speed.current=!fast;
    localStorage.setItem(fastKey,speed.current?'on':'off');
    setFast(speed.current);
  }
  return <main className="arcade-run" data-shell-presentation-mode="fullscreen">
    <FullscreenGameShell className="throw-shell" title={name} description={format} activeTab="cards" setActiveTab={()=>{}} panel={null}
      gameplay={!kidsCorner} announcement={kidsCorner?<></>:undefined}
      navigation={<nav aria-label="Game controls">
        {kidsCorner&&<GameplaySoundButton localOnly={kidsCorner==='restricted'}/>}
        <Link to={kidsCorner?'/kids':boardUrl(path,format)} aria-label={kidsCorner?'Back to Kids Corner':'Back to leaderboard'}><ArrowLeft size={19}/></Link>
        <button onClick={toggle} aria-label="Fast Mode" aria-pressed={fast}><FastForward size={18}/></button>
        <ArcadeInfo game={game} name={name} ruleset={version}/>
      </nav>}>
      <div className="throw-surface" data-arcade-game={game} ref={root}/>
    </FullscreenGameShell>
  </main>;
}

export default function ThrowArcade({game,runId,userId,kidsCorner}:Props){
  const path=(kidsCorner?'/kids/':'/arcade/')+game;
  return runId?<GameRun {...{game,runId,userId,kidsCorner,path}}/>:<Leaderboard {...{game,kidsCorner,path}}/>;
}
