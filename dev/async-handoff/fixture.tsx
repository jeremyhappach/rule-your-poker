import {createRoot} from 'react-dom/client';
import {BrowserRouter,useLocation} from 'react-router-dom';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import {WordsTurn} from '@/components/delayed/WordsTurn';
import {ChessTurn} from '@/components/delayed/ChessTurn';
import {ChildResults,MatchFinale} from '@/components/delayed/ResultReview';
import {resultHome,resultReviews} from './client';
import '@/index.css';
import '@/lib/delayed/delayed.css';
const query=new URLSearchParams(location.search),Game=query.get('game')==='chess'?ChessTurn:WordsTurn;
if(query.get('game')==='result')history.replaceState({usr:{asyncPrepared:{userId:'me',matchId:'match',childId:'child',home:resultHome,reviews:resultReviews}}},'');
function Fixture(){const route=useLocation();return query.get('game')==='result'?route.search.includes('finale=1')?<MatchFinale matchId="match" userId="me"/>:<ChildResults childId="child" matchId="match" userId="me"/>:<Game childId="child" matchId="match" userId="me"/>;}
createRoot(document.getElementById('root')!).render(<TooltipProvider><ResponsiveGeometryProvider><BrowserRouter><Fixture/></BrowserRouter></ResponsiveGeometryProvider></TooltipProvider>);
