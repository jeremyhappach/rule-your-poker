import {createRoot} from 'react-dom/client';
import {BrowserRouter,Routes,Route,useParams} from 'react-router-dom';
import {ArcadeSwitchboard} from '@/components/arcade/ArcadeSwitchboard';
import ThrowArcade from '@/components/arcadeThrows/ThrowArcade';
import {platformAudio} from '@/lib/audio/platformAudio';
import '@/index.css';

const userId='local-fixture';
platformAudio.setUser(userId);
platformAudio.setPreference(userId,true);
function Play(){
  const {game,runId}=useParams();
  if(game!=='bowling'&&game!=='darts')return null;
  return <ThrowArcade key={game+runId} {...{game,runId,userId}}/>;
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><Routes>
  <Route path="/arcade/:game" element={<Play/>}/>
  <Route path="/arcade/:game/run/:runId" element={<Play/>}/>
  <Route path="*" element={<ArcadeSwitchboard userId={userId}/>}/>
</Routes></BrowserRouter>);
