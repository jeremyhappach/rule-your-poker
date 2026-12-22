import {createRoot} from 'react-dom/client'
import {BrowserRouter,Routes,Route} from 'react-router-dom'
import {ArcadeSwitchboard} from '@/components/arcade/ArcadeSwitchboard'
import Arcade from '@/pages/Arcade'

createRoot(document.getElementById('root')).render(
 <BrowserRouter><Routes>
  <Route path="/arcade" element={<ArcadeSwitchboard userId="fixture" embedded/>}/>
  <Route path="/arcade/:game" element={<Arcade/>}/>
  <Route path="/arcade/:game/run/:runId" element={<Arcade/>}/>
 </Routes></BrowserRouter>
)
