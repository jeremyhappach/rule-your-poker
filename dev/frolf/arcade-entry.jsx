import {createRoot} from 'react-dom/client'
import {MemoryRouter,Routes,Route,useParams} from 'react-router-dom'
import FrolfArcade from '@/components/frolf/FrolfSurface'
import '@/lib/arcade/arcade.css'
function Surface(){
 const {id}=useParams()
 return <FrolfArcade userId="fixture" id={id}/>
}
createRoot(document.getElementById('root')).render(
 <MemoryRouter><Routes><Route path="/" element={<Surface/>}/><Route path="/arcade/frolf/:id?" element={<Surface/>}/></Routes></MemoryRouter>
)
