import {expect,it} from 'vitest';
import {visit} from '../../../dev/stick/preview/positions.mjs';
import {rackDetail} from './outcome';

it.each([
 ['scratch','scratched while pocketing the 8-ball.'],
 ['early','pocketed the 8-ball too early.'],
 ['wrong','pocketed the 8-ball in the wrong pocket.'],
])('explains %s for both viewers from the saved shot', (kind,reason)=>{
 const shot={...visit(kind).at(-1),actor:'shooter'};
 expect(shot.won).toBe(1);
 expect(rackDetail(shot,'shooter','Opponent won')).toBe('You '+reason);
 expect(rackDetail(shot,'viewer','You won')).toBe('Your opponent '+reason);
});
it('omits the helper on a legal finish, incomplete shot or missing shot',()=>{
 const shot={...visit('win').at(-1),actor:'shooter'};
 expect(rackDetail(shot,'shooter','You won')).toBeUndefined();
 expect(rackDetail(shot,'viewer','Opponent won')).toBeUndefined();
 expect(rackDetail({...shot,won:null},'viewer','You won')).toBeUndefined();
 expect(rackDetail(undefined,'viewer','You won')).toBeUndefined();
});
it('distinguishes a missed route from a wrong pocket',()=>{
 const shot={actor:'me',won:1,label:'Missed 8 call · rack lost',input:{call:{ball:8,pocket:3}}};
 expect(rackDetail({...shot,events:[['pot',8,3,17]]},'me','Opponent won')).toBe('You missed the called route on the 8-ball.');
 expect(rackDetail(shot,'me','Opponent won')).toBe('You missed the called 8-ball shot.');
});
