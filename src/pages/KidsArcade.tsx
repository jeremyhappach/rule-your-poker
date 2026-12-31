import {lazy,Suspense,useEffect,useState} from 'react';
import {Navigate,useLocation,Link} from 'react-router-dom';
import {platformAudio} from '@/lib/audio/platformAudio';
import {supabase} from '@/integrations/supabase/client';
import {useAccountAccess} from '@/lib/accountAccessContext';
import {syncPageSession} from '@/lib/pageSession';
import {isKidsPath} from '@/lib/kidsAccess';
import {APPROVED_TILE_ARTWORK,bannerImage} from '@/lib/arcade/tileArtwork';
import {FrolfMark} from '@/components/frolf/FrolfMark';
import {CharliesChallengePage} from '@/components/charliesChallenge/CharliesChallengePage';
import {RiverCityRunPage} from '@/components/riverCityRun/RiverCityRunPage';
import '@/lib/arcade/arcade.css';
import './kidsArcade.css';

const GolfArcade=lazy(()=>import('@/components/hillCountry/GolfArcade'));
const FrolfArcade=lazy(()=>import('@/components/frolf/FrolfSurface'));
const ThrowArcade=lazy(()=>import('@/components/arcadeThrows/ThrowArcade'));

export default function KidsArcade(){
 const account=useAccountAccess()?.access,path=useLocation().pathname;
 const [error,setError]=useState('');
 useEffect(()=>{if(account?.kid){platformAudio.setUser(account.userId);platformAudio.setPreference(account.userId,true);}},[account?.userId,account?.kid]);
 if(!account)return <Navigate to="/auth" replace/>;
 if(!isKidsPath(path))return <Navigate to="/kids" replace/>;
 const restricted=account.kid===true;
 const [,,game,,runId]=path.split('/');
 const kidsCorner=restricted?'restricted':'regular';
 const sports=game==='frolf'||game==='bowling'||game==='darts';
 const logout=async()=>{try{await syncPageSession(null);await supabase.auth.signOut({scope:'local'});window.location.assign('/auth');}catch{setError('Could not log out. Please try again.');}};
 return <div className="kids-world" key={sports?path:'kids'}>
  {!(sports&&runId)&&<header className="kids-bar"><Link to="/kids" aria-label="Kids Arcade home">★ Kids Arcade</Link><div>{!restricted&&<Link to="/arcade">Back to Arcade</Link>}<button onClick={()=>void logout()}>Log out</button></div></header>}{error&&<p role="alert">{error}</p>}
  {path.startsWith('/kids/charlies-challenge')?<CharliesChallengePage userId={account.userId} runId={path.split('/run/')[1]} basePath="/kids" restricted={restricted}/>
   :path==='/kids/river-city-run'?<RiverCityRunPage userId={account.userId} lobbyPath="/kids" restricted={restricted}/>
   :path==='/kids/hill-country'?<Suspense fallback={<p role="status">Opening P-Town Links…</p>}><GolfArcade key={account.userId} userId={account.userId} kidsCorner/></Suspense>
   :sports?<Suspense fallback={<p role="status">Opening game…</p>}>
    {game==='frolf'
      ?<FrolfArcade key={account.userId} userId={account.userId} id={runId} kidsCorner={kidsCorner}/>
      :<ThrowArcade key={account.userId} userId={account.userId} game={game} runId={runId} kidsCorner={kidsCorner}/>}
   </Suspense>
   :<main className="kids-lobby"><span className="kids-spark" aria-hidden="true">✦ ✧ ✦</span><p className="kids-eyebrow">A LITTLE PLAY. A BIG ADVENTURE.</p><h1>Ready, set, <em>let’s play!</em></h1><p>Pick your next adventure.</p>
    <div className="kids-games"><Link className="kids-game kids-charlie" to="/kids/charlies-challenge"><img src="/charlies-challenge/Turtle_Hero_Lineup.jpg" alt="Four colorful turtle heroes"/><div><span>HERO TIME</span><h2>Charlie’s Challenge</h2><p>Think fast. Be brave. Save the city.</p><strong>Let’s go →</strong></div></Link>
    <Link className="kids-game kids-river" to="/kids/river-city-run"><img src="/river-city-run/the-boat.png" alt="River City Run’s riverboat adventure"/><div><span>ON YOUR MARKS</span><h2>River City Run</h2><p>Race through the city and collect points.</p><strong>Let’s go →</strong></div></Link>
    <Link className="kids-game kids-links" to="/kids/hill-country"><img src="/arcade/approved-v1/ptown-links-480.webp" srcSet="/arcade/approved-v1/ptown-links-960.webp 2x" alt=""/><div><span>TEE TIME</span><h2>P-Town Links</h2><p>Pick your club and putt for par.</p><strong>Let’s go →</strong></div></Link>
    <Link className="kids-game kids-sport kids-frolf" to="/kids/frolf"><FrolfMark/><div><span>DISC GOLF</span><h2>P-Town Frolf</h2><p>Pick a disc and aim for the basket.</p><strong>Let’s go →</strong></div></Link>
    <Link className="kids-game kids-sport kids-bowling" to="/kids/bowling"><img alt="" {...bannerImage(APPROVED_TILE_ARTWORK.bowling!)}/><div><span>STRIKE TIME</span><h2>Bowling</h2><p>Line up a roll and go for a strike.</p><strong>Let’s go →</strong></div></Link>
    <Link className="kids-game kids-sport kids-darts" to="/kids/darts"><img alt="" {...bannerImage(APPROVED_TILE_ARTWORK.darts!)}/><div><span>TAKE AIM</span><h2>Bullseye</h2><p>Steady your aim and throw for the center.</p><strong>Let’s go →</strong></div></Link></div>
   </main>}
 </div>;
}
