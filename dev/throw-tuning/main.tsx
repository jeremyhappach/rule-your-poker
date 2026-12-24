import {createRoot} from 'react-dom/client';
import {BrowserRouter,Link,Route,Routes,useParams} from 'react-router-dom';
import {ChevronRight,Gamepad2} from 'lucide-react';
import '@/index.css';
import '@/lib/arcade/arcade.css';
import ThrowArcade from '@/components/arcadeThrows/ThrowArcade';
import {platformAudio} from '@/lib/audio/platformAudio';
import {GameplaySoundButton} from '@/components/GameplaySoundButton';
import {APPROVED_TILE_ARTWORK,bannerImage} from '@/lib/arcade/tileArtwork';
import './preview.css';

// WebKit omits randomUUID on local Wi-Fi HTTP. Only the command UUID needs
// this fallback. The preview server assigns a separate HttpOnly session.
if(!crypto.randomUUID){
  Object.defineProperty(crypto,'randomUUID',{value:()=>{
    const bytes=crypto.getRandomValues(new Uint8Array(16));
    bytes[6]=bytes[6]&15|64;
    bytes[8]=bytes[8]&63|128;
    return [...bytes].map((v,i)=>([4,6,8,10].includes(i)?'-':'')+v.toString(16).padStart(2,'0')).join('');
  }});
}
const userId='local-fixture';
platformAudio.setUser(userId);
platformAudio.setPreference(userId,localStorage.getItem('playtest-sound')!=='off');
platformAudio.subscribe(()=>{
  const enabled=platformAudio.getSnapshot().enabled;
  if(enabled!==null)localStorage.setItem('playtest-sound',enabled?'on':'off');
});

const games=[
  ['bowling','P-Town Roll','Ten-pin bowling','Set your line, then lock power and hook.'],
  ['darts','Bullseye','501 · Cricket · 301','Lock height first, then your line.'],
] as const;

function Home(){
  return <main className="arcade-page tuning-home">
    <header><Gamepad2 size={28}/><h1>P-Town Arcade</h1><GameplaySoundButton/></header>
    <div className="playtest"><span>Playtest</span>Scores stay in this preview.</div>
    {games.map(([id,title,modes,description])=>
      <Link key={id} to={'/arcade/'+id} aria-label={title} className="test-game">
        <img {...bannerImage(APPROVED_TILE_ARTWORK[id]!)} alt={title}/>
        <div><strong>{modes}</strong><span>{description}</span><ChevronRight/></div>
      </Link>)}
  </main>;
}
function Play(){
  const {game,runId}=useParams();
  return game==='bowling'||game==='darts'
    ?<ThrowArcade key={game+runId} {...{game,runId,userId}}/>:<Home/>;
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><Routes>
  <Route path="/arcade/:game" element={<Play/>}/>
  <Route path="/arcade/:game/run/:runId" element={<Play/>}/>
  <Route path="*" element={<Home/>}/>
</Routes></BrowserRouter>);
