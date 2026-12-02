import {useEffect,useState} from 'react';
import {Navigate,useLocation,Link} from 'react-router-dom';
import {platformAudio} from '@/lib/audio/platformAudio';
import {supabase} from '@/integrations/supabase/client';
import {useAccountAccess} from '@/lib/accountAccessContext';
import {syncPageSession} from '@/lib/pageSession';
import {isKidsPath} from '@/lib/kidsAccess';
import {CharliesChallengePage} from '@/components/charliesChallenge/CharliesChallengePage';
import {RiverCityRunPage} from '@/components/riverCityRun/RiverCityRunPage';
import './kidsArcade.css';

export default function KidsArcade(){
 const account=useAccountAccess()?.access,path=useLocation().pathname;
 const [error,setError]=useState('');
 useEffect(()=>{if(account?.kid){platformAudio.setUser(account.userId);platformAudio.setPreference(account.userId,true);}},[account?.userId,account?.kid]);
 if(!account)return <Navigate to="/auth" replace/>;
 if(!isKidsPath(path))return <Navigate to="/kids" replace/>;
 const restricted=account.kid===true;
 const logout=async()=>{try{await syncPageSession(null);await supabase.auth.signOut({scope:'local'});window.location.assign('/auth');}catch{setError('Could not log out. Please try again.');}};
 return <div className="kids-world">
  <header className="kids-bar"><Link to="/kids" aria-label="Kids Arcade home">★ Kids Arcade</Link><div>{!restricted&&<Link to="/arcade">Back to Arcade</Link>}<button onClick={()=>void logout()}>Log out</button></div></header>{error&&<p role="alert">{error}</p>}
  {path.startsWith('/kids/charlies-challenge')?<CharliesChallengePage userId={account.userId} runId={path.split('/run/')[1]} basePath="/kids" restricted={restricted}/>
   :path==='/kids/river-city-run'?<RiverCityRunPage userId={account.userId} lobbyPath="/kids" restricted={restricted}/>
   :<main className="kids-lobby"><span className="kids-spark" aria-hidden="true">✦ ✧ ✦</span><p className="kids-eyebrow">A LITTLE PLAY. A BIG ADVENTURE.</p><h1>Ready, set,<br/><em>let’s play!</em></h1><p>Pick your next adventure.</p>
    <div className="kids-games"><Link className="kids-game kids-charlie" to="/kids/charlies-challenge"><img src="/charlies-challenge/Turtle_Hero_Lineup.jpg" alt="Four colorful turtle heroes"/><div><span>HERO TIME</span><h2>Charlie’s Challenge</h2><p>Think fast. Be brave. Save the city.</p><strong>Let’s go →</strong></div></Link>
    <Link className="kids-game kids-river" to="/kids/river-city-run"><img src="/river-city-run/the-boat.png" alt="River City Run’s riverboat adventure"/><div><span>ON YOUR MARKS</span><h2>River City Run</h2><p>Race through the city and collect points.</p><strong>Let’s go →</strong></div></Link></div>
   </main>}
 </div>;
}
