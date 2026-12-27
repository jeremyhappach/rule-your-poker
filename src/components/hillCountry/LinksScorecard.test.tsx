// @vitest-environment jsdom
import {afterEach,expect,it} from 'vitest';
import {cleanup,render,screen,within} from '@testing-library/react';
import type {ChildSummary,Home} from '@/lib/delayed/client';
import {configuration} from '@/lib/hillCountry/rounds.mjs';
import {LinksScorecard} from './LinksScorecard';

afterEach(cleanup);
const home={players:[{id:'peer',name:'Mike'},{id:'me',name:'Jeremy'}]} as Home;
const score=(actor:string,hole:number,value=4)=>({actor,hole,score:value,at:hole});
const show=(child:Partial<ChildSummary>)=><LinksScorecard home={home} child={child as ChildSummary} userId="me"/>;
function row(name:string){
 const board=screen.getByRole('table',{name:'Links leaderboard'});
 return within(within(board).getByText(name).closest('tr')!);
}

// Four strokes on every hole. Back starts play 10 first, so par differs even
// for rounds of identical length. Thru always counts completed holes.
it.each([
 [3,'front','E'],[6,'front','−1'],[9,'front','E'],[18,'front','+1'],
 [3,'back','+1'],[6,'back','+1'],[9,'back','+1'],[18,'back','+1'],
] as const)('scores a %i-hole %s start relative to its own par',(rounds,side,expected)=>{
 const results=Array.from({length:rounds},(_,i)=>score('me',i+1));
 render(show({config:configuration(1,rounds,side),holeResults:results}));
 expect(row('Jeremy').getAllByRole('cell').map(cell=>cell.textContent)).toEqual([expected,String(rounds)]);
 expect(row('Mike').getAllByRole('cell').map(cell=>cell.textContent)).toEqual(['—','0']);
});

it('uses just the revealed ordinals across the turn, without counting a duplicate or sealed stroke totals',()=>{
 const mine=Array.from({length:11},(_,i)=>score('me',i+1));
 const child={config:configuration(2,18,'back'),completedRounds:{me:11,peer:12},scores:{me:44,peer:51},
  pendingResults:{peer:10},holeResults:[...mine,score('peer',11,3),score('peer',2,3),score('peer',2,3)]};
 render(show(child));
 // Ordinals 2 and 11 are course holes 11 (par 3) and 2 (par 4).
 expect(row('Mike').getByText('2 shown')).toBeTruthy();
 expect(row('Mike').getByText('−1')).toBeTruthy();
 expect(row('Mike').getByText('6')).toBeTruthy();
 expect(row('Mike').getByText('12')).toBeTruthy();
 expect(screen.queryByText('51')).toBeNull();
 expect(screen.getByText('You trail by 2 through hole 2')).toBeTruthy();
});
