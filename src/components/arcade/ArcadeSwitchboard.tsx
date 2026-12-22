import {DiscMark} from '../frolf/FrolfPicker';
import '@/pages/kidsArcade.css';
import {GameplaySoundButton} from '@/components/GameplaySoundButton';
import {NotificationBell} from '@/components/delayed/NotificationBell';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft,Gamepad2,Info} from 'lucide-react';
import {ArcadeTile} from './ArcadeTile';
import {loadArtwork,type Artwork,type ArcadeGame} from '@/lib/arcade/artwork';
import {ARCADE_GAMES} from '@/lib/gameCatalog';
import {visibleSections} from '@/lib/arcade/lobbyLayout';
import {useArcadeLobbyLayout} from '@/hooks/useArcadeLobbyLayout';
import '@/lib/arcade/arcade.css';
export function ArcadeSwitchboard({userId,embedded=false}:{userId:string;embedded?:boolean}){
 const layout=useArcadeLobbyLayout(userId);
 const [artwork,setArtwork]=useState<Artwork[]>([]),[error,setError]=useState('');
 const generation=useRef(0);
 const refresh=useCallback(()=>{
  const ticket=++generation.current;
  void loadArtwork().then(rows=>{if(ticket===generation.current){setArtwork(rows);setError('');}}).catch(e=>{if(ticket===generation.current)setError(e.message);});
 },[]);
 useEffect(()=>{refresh();window.addEventListener('focus',refresh);return()=>{generation.current++;window.removeEventListener('focus',refresh);};},[refresh]);
 return <section className={embedded?"midnight-arcade":"arcade-page"}>{!embedded&&<><Link className="arcade-back" to="/"><ArrowLeft size={18}/>Main Lobby</Link>
  <header className="arcade-heading arcade-switchboard-heading"><Gamepad2 size={36} aria-hidden="true"/><h1>Arcade Mode</h1><div className="arcade-heading-actions"><GameplaySoundButton/><NotificationBell/></div></header>
  </>}<p className="sr-only"><Info size={22} aria-hidden="true"/><span>Click the info icon to view game rules</span></p>
  {import.meta.env.DEV && import.meta.env.VITE_FROLF_PLAYTEST ? (
    <a className="kids-corner" href={import.meta.env.VITE_FROLF_PLAYTEST} referrerPolicy="no-referrer">
      <strong>P-Town Frolf</strong><span>Timber Hollow · Par 3 →</span>
    </a>
  ):<Link className="kids-corner" style={{background:'linear-gradient(110deg,#10342c,#285e46)',color:'#f7ffd9',borderColor:'#8da961'}} to="/arcade/frolf">
    <DiscMark/><strong>P-Town Frolf</strong><span>Bradley Park · 18 holes →</span>
   </Link>}
  {import.meta.env.DEV && import.meta.env.VITE_HILL_COUNTRY_PLAYTEST && (
    <a className="kids-corner" href={import.meta.env.VITE_HILL_COUNTRY_PLAYTEST} referrerPolicy="no-referrer">
      <strong>Hill Country Golf</strong><span>Solo playtest · Par 4 →</span>
    </a>
  )}
  {!layout.snapshot&&!layout.error&&<p role="status">Loading games…</p>}
  {layout.snapshot&&visibleSections(layout.snapshot.layout,ARCADE_GAMES).filter(section=>section.games.length>0).map(section=><section className="arcade-section" key={section.id} aria-labelledby={'arcade-section-'+section.id}>
  <h2 id={'arcade-section-'+section.id} className="sr-only">{section.label}</h2>
  <div className="midnight-tile-grid">{section.games.map(g=>{
   const row=artwork.find(item=>item.game===g.id);
   return <ArcadeTile compact original={section.id==='originals'} key={g.id} game={g.id as ArcadeGame} name={g.name} artwork={row} onOpen={refresh}/>;
  })}</div></section>)}
  {layout.error&&<p role="alert">{layout.error} <button className="underline" onClick={layout.refresh}>Retry ordering</button></p>}
  <Link className="kids-corner" to="/kids"><strong>★ Kids Corner</strong><span>Two big adventures. A space of their own. →</span></Link>{error&&<p role="alert">{error} <button className="underline" onClick={refresh}>Retry artwork</button></p>}</section>;
}
