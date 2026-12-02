import {createRoot} from 'react-dom/client';
import {BrowserRouter,useParams,Routes,Route} from 'react-router-dom';
import {CharliesChallengePage} from '@/components/charliesChallenge/CharliesChallengePage';
import '@/index.css';
const request=async<T,>(body:object):Promise<T>=>{const r=await fetch('/__charlie',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const v=await r.json();if(!r.ok)throw Error(v.error);return v;};
function Game(){const {runId}=useParams();return <CharliesChallengePage key={runId??'select'} runId={runId} userId="00000000-cccc-4000-8000-000000000001" request={request}/>;}
createRoot(document.getElementById('root')!).render(<BrowserRouter><Routes><Route path="/arcade/charlies-challenge/run/:runId" element={<Game/>}/><Route path="*" element={<Game/>}/></Routes></BrowserRouter>);
