import {describe,it,expect} from 'vitest';
import {describe as describeCall,free,guide,judge,made,play,rack,simulate,validCall,seven,nine,W,H,version,tableFor} from './engine.mjs';
import {stick} from '../../../server/arcade/stick.mjs';

const fresh=()=>rack('12345678');
const direct={ball:3,pocket:0,route:[3]};
const pot=['pot',3,0],hit=['hit',0,3];
const shot={action:'shot',spin:[0,0],angle:-Math.PI/2,power:1};
const open=()=>({...fresh(),breaking:false,hand:null});
function outcome(events:unknown[],call:unknown=direct,board:any=open()){
 const balls=board.balls.slice();
 for(const [kind,i] of events as [string,number][])if(kind==='pot')balls[i]=null;
 return judge(board,0,call,{events,balls});
}
describe('Shootin’ Stick shared rules',()=>{
 it('scales rack, contact, placement and pocket jaws from the same cushion nose dimensions',()=>{
  expect(2*seven.R/W).toBeCloseTo(2.25/39,10);
  expect(2*seven.R/H).toBeCloseTo(2.25/78,10);
  expect(seven.corner*Math.SQRT2*39/W).toBeCloseTo(4.5);
  expect(seven.side*2*39/W).toBeCloseTo(5);
  for(const geometry of [nine,seven]){
   const {balls}=rack('12345678',geometry);
   const diameter=2*geometry.R;
   const neighbors=balls.slice(1).flatMap(([x,y]:number[],i:number)=>balls.slice(i+2).map(([a,b]:number[])=>Math.hypot(x-a,y-b)));
   expect(neighbors.filter((d:number)=>d<diameter+.05)).toHaveLength(30);
   expect(Math.min(...neighbors)).toBeGreaterThanOrEqual(diameter);
   expect(guide(balls,shot.angle,geometry).y).toBeCloseTo(500+diameter);
   expect(free(balls,[500,500+diameter-.01],'any',geometry)).toBe(false);
   expect(free(balls,[500,500+diameter+.01],'any',geometry)).toBe(true);
  }
 });
 it('retains the original full-power break and rejects unknown versions',()=>{
  const replay=simulate(rack('12345678',nine).balls,shot,true,tableFor('shootin-stick/1'));
  expect([replay.ticks,replay.events.length,replay.balls[0]]).toEqual([2310,55,[513.78207,814.76437]]);
  expect(replay.film.at(-1)).toEqual(replay.balls);
  expect(()=>tableFor('unknown')).toThrow();
 });
 it('resolves actual bar-table banks, combinations, and side pocket lips in order',()=>{
  function trace(points:number[][],angle:number){
   const balls=Array(16).fill(null);
   points.forEach((p,i)=>balls[i]=p);
   return simulate(balls,{...shot,power:.26,angle}).events.map((e:unknown[])=>e.slice(0,3));
  }
  const slope=1000/(W-seven.R-500+(W-seven.R)*1.25);
  const bank=trace([[250,1000-250*slope],[500,1000]],Math.atan(slope));
  expect(bank).toEqual([['hit',0,1],['rail',1,'R'],['pot',1,4]]);
  expect(made(bank,{ball:1,pocket:4,route:[1,'R']})).toBe(true);
  expect(made(bank,{ball:1,pocket:4,route:[1]})).toBe(false);
  expect(trace([[500,500],[350,350],[220,220]],shot.angle-Math.PI/4)).toEqual([['hit',0,1],['hit',1,2],['pot',2,0]]);
  expect(trace([[500,1000]],0)).toEqual([['pot',0,3]]);
  expect(trace([[500,1045]],0)[0]).toEqual(['rail',0,'R']);
 });
 it('credits the direct 12 after grazing the top-right jaw, with the original motion and timing',()=>{
  const board={...open(),groups:['STRIPES','SOLIDS'],balls:[
   [513.95,1328.19566],[814.96954,33.04153],[482.54457,256.9959],[680.98932,398.90004],
   [537.796,488.92078],[102.80789,1835.35293],null,null,[478.59404,440.13228],
   [893.35177,379.83757],[958.03185,327.46896],[441.68624,505.98577],[780.90454,454.71894],
   null,[580.76061,1769.30941],[490.7034,1425.11763],
  ]};
  const input={action:'shot',angle:-1.2853808405939127,power:.20634284051680057,
   spin:[.005218525766470972,.9517286366601435],call:{ball:12,pocket:1,route:[12]}};
  const result=play(board,0,input,'12345678');
  expect(result).toMatchObject({label:'Made 12 · shoot again',pass:false,won:null,ticks:916});
  expect(result.events).toEqual([['hit',0,12,423],['rail',12,'R',745,1],['pot',12,1,794]]);
  expect(result.board.balls[0]).toEqual([635.09562,596.22641]);
  expect(result.board.balls[12]).toBeNull();
  const replay=simulate(board.balls,input,true);
  expect(replay.events).toEqual(result.events);
  expect(replay.film.at(-1)).toEqual(result.board.balls);
  expect(made(result.events,{...input.call,route:[12,'R']})).toBe(false);
 });
 it('ignores only the called ball rattling into its own pocket after the declared route',()=>{
  const jaw=['rail',3,'L',70,0],otherJaw=['rail',3,'L',70,2],bank=['rail',3,'L',65];
  const finish=[jaw,['hit',1,9,73],['rail',3,'T',75,0],pot];
  expect(made([hit,...finish],direct)).toBe(true);
  expect(made([hit,bank,...finish],direct)).toBe(false);
  expect(made([hit,bank,...finish],{...direct,route:[3,'L']})).toBe(true);
  expect(made([hit,otherJaw,...finish],direct)).toBe(false);
  expect(made([hit,jaw,['hit',1,3],pot],direct)).toBe(false);
  expect(made([hit,jaw,['hit',1,3],pot],{...direct,route:[3,'o1']})).toBe(false);
  expect(made([['rail',0,'L',10,0],hit,...finish],direct)).toBe(false);
  expect(made([hit,jaw,['pot',3,2]],direct)).toBe(false);
  expect(outcome([hit,...finish,['pot',0,1]])).toMatchObject({pass:true,board:{hand:'any'}});
 });
 it('credits a side-pocket jaw on a legal 8 but still enforces banks and late scratches',()=>{
  const board={...open(),groups:['STRIPES','SOLIDS']};
  board.balls.fill(null);
  board.balls[0]=[650,1040];
  board.balls[8]=[350,1040];
  const eight={ball:8,pocket:2,route:[8]};
  const result=play(board,0,{...shot,angle:Math.PI,power:.24,call:eight},'12345678');
  expect(result.won).toBe(0);
  expect(result.events).toEqual([['hit',0,8,89],['rail',8,'L',228,2],['pot',8,2,240]]);
  const [first,...entry]=result.events;
  expect(outcome([first,['rail',8,'L',150],...entry],eight,board).won).toBe(1);
  expect(outcome([first,...entry,['pot',0,1]],eight,board).won).toBe(1);
 });
 it('uses the saved rules for both clients and upgrades practice only on an explicit rerack',async()=>{
  const uid=crypto.randomUUID(),id=crypto.randomUUID(),seed='12345678';
  const state={id,users:[uid],seed,mode:'practice',rules:{version:nine.version},turn:0,phase:'play'};
  const row={state,side:0,revision:3,practiceRules:{version}};
  const request={mode:'practice',id,op:'state',stickVersion:version};
  const old=await stick(async()=>row,uid,request);
  expect(old.board).toEqual(rack(seed,nine));
  const active={...row,state:{...state,rules:{version}}};
  expect((await stick(async()=>active,uid,request)).board).toEqual(rack(seed,seven));
  await expect(stick(async()=>active,uid,{...request,stickVersion:undefined})).rejects.toThrow('refresh_required');
  for(const action of ['reset','rerack']){
   let upgrade;
   await stick(async(_:string,args:any)=>{
    if(args.p_op==='play')upgrade=args.p_play.nextRules;
    return row;
   },uid,{...request,op:'play',requestId:crypto.randomUUID(),seq:3,input:{action}});
   expect(upgrade).toEqual(action==='rerack'?{version}:undefined);
  }
 });
 it('breaks an open rack with the eight centered and opposite corner groups',()=>{
  const start=fresh();
  expect(start.balls[8][0]).toBe(500);
  const row=start.balls.flatMap(([x,y]:number[],i:number)=>y<350?[{i,x}]:[]).sort((a,b)=>a.x-b.x);
  expect(row[0].i<8).not.toBe(row[4].i<8);
  expect(guide(start.balls,shot.angle).first).toBe(start.balls.findIndex((p:number[])=>p[1]===500));
  expect(outcome([hit,pot,['pot',9,3]],null,start)).toMatchObject({pass:false,board:{groups:null}});
  expect(outcome([hit],null,start).board.choice).toBe('illegal');
  expect(outcome([hit,['pot',8,1]],null,start)).toMatchObject({won:null,board:{choice:'eight'}});
 });
 it('replays identically and settles at every tested break strength',()=>{
  for(const power of [.05,.28,.71,1]){
   const a=simulate(fresh().balls,{...shot,power});
   const b=simulate(fresh().balls,{...shot,power},true);
   expect(a.ticks).toBeLessThan(9600);
   expect(a.events).toEqual(b.events);
   expect(a.balls).toEqual(b.film.at(-1));
  }
 });
 it('enforces direct, bank, carom and combination routes without counting unrelated balls',()=>{
  for(const [route,events] of [
   [[3],[hit,['hit',1,11],pot]],
   [[5,3],[['hit',0,5],['hit',3,5],pot]],
   [[3,'o5'],[hit,['hit',3,5],pot]],
   [[5,7,3,'R','B'],[['hit',0,5],['hit',5,7],['hit',3,7],['rail',3,'R'],['rail',3,'B'],pot]],
  ]){
   expect(made(events,{...direct,route})).toBe(true);
   expect(made(events,{...direct,route:[...route,'L']})).toBe(false);
  }
  expect(made([hit,['rail',3,'T'],pot],direct)).toBe(false);
  expect(made([hit,['hit',3,5],pot],direct)).toBe(false);
  expect(made([hit,['rail',3,'R'],['rail',3,'B'],pot],{...direct,route:[3,'B','R']})).toBe(false);
 });
 it('binds the seven and bottom-right pocket to the ordered contacts, distinguishing banks from kicks',()=>{
  const own={...open(),groups:['SOLIDS','STRIPES']};
  const seven=['hit',0,7],top=['rail',7,'T'],pocket=['pot',7,5];
  const bank={ball:7,pocket:5,route:[7,'T']};
  expect(describeCall(bank)).toBe('Call 7 · top rail → bottom right');
  expect(validCall(own,0,{...bank,route:['T']})).toBe(false);
  expect(validCall(own,1,bank)).toBe(false);
  for(const [route,contacts] of [
   [[7],[seven]],
   [[7,'T'],[seven,top]],
   [['T',7],[['rail',0,'T'],seven]],
   [[1,7],[['hit',0,1],['hit',1,7]]],
   [[7,'T','L','T'],[seven,top,['rail',7,'L'],top]],
  ] as const){
   const call={...bank,route};
   expect(validCall(own,0,call)).toBe(true);
   expect(outcome([...contacts,pocket],call,own)).toMatchObject({label:'Made 7 · shoot again',pass:false});
   expect(made([...contacts,['pot',7,4]],call)).toBe(false);
  }
  expect(made([['rail',0,'T'],seven,pocket],bank)).toBe(false);
  expect(made([seven,top,pocket],{...bank,route:['T',7]})).toBe(false);
 });
 it('leaves incidental balls down without assigning groups or extending the turn',()=>{
  for(const events of [[hit,['pot',9,0]],[hit,['pot',3,2]],[hit,pot,['pot',0,3]]]){
   expect(outcome(events)).toMatchObject({pass:true,board:{groups:null}});
  }
  const legal=outcome([hit,['pot',11,1],pot]);
  expect(legal.board.balls[11]).toBeNull();
  expect(legal).toMatchObject({pass:false,board:{groups:['SOLIDS','STRIPES']}});
  expect(outcome([['hit',0,10],pot],direct,legal.board).board.hand).toBe('any');
  expect(outcome([hit]).board.hand).toBe('any');
 });
 it('distinguishes a scratch, an early eight, an incorrect route and a legal win',()=>{
  const own={...open(),groups:['SOLIDS','STRIPES']};
  const eight={ball:8,pocket:2,route:[8]};
  const legal=[['hit',0,8],['pot',8,2]];
  expect(outcome(legal,eight,own).won).toBe(1);
  own.balls.fill(null,1,8);
  expect(outcome(legal,eight,own).won).toBe(0);
  expect(outcome(legal,{...eight,route:[8,'B']},own).won).toBe(1);
  expect(outcome([...legal,['pot',0,3]],eight,own).won).toBe(1);
  expect(outcome([legal[0],['pot',0,2]],eight,own)).toMatchObject({won:null,board:{hand:'any'}});
 });
 it('rejects missing calls, invalid placements and power outside the cue range',()=>{
  expect(validCall(open(),0,{...direct,route:[5]})).toBe(false);
  expect(()=>play(open(),0,shot,'test')).toThrow();
  expect(()=>play(fresh(),0,{...shot,power:2},'test')).toThrow();
  expect(free(fresh().balls,[500,500])).toBe(false);
  expect(free(fresh().balls,[400,1200],'head')).toBe(false);
  expect(free(fresh().balls,[400,1200])).toBe(true);
 });
 it('resolves practice scratches and pocketing the eight without ending play',()=>{
  const b=open();b.balls.fill(null,1);b.balls[0]=[500,500];b.balls[8]=[250,250];
  const first=play(b,0,{...shot,power:.24,angle:-Math.PI*.75},'12345678',true);
  expect(first.won).toBeNull();expect(first.board.balls[8]).toBeNull();
  const second=play(first.board,0,{...shot,power:.24,angle:-Math.PI*.75},'12345678',true);
  expect(second.label).toContain('reset');expect(second.board.balls[0]).toBeTruthy();
  expect(play(second.board,0,{action:'rerack'},'12345678',true).board).toEqual(fresh());
 });
 it('transfers follow, draw and sidespin into the resulting motion',()=>{
  const b=open();b.balls.fill(null,1);b.balls[0]=[500,1400];b.balls[1]=[500,1000];
  const y=(v:number)=>simulate(b.balls,{...shot,power:.22,spin:[0,v]}).balls[0][1];
  expect(y(1)).toBeGreaterThan(y(-1)+60);
  b.balls[1]=null;
  const x=(v:number)=>simulate(b.balls,{...shot,power:.28,spin:[v,0]}).balls[0][0];
  expect(Math.abs(x(1)-x(-1))).toBeGreaterThan(20);
 });
 it('rejects browser-supplied outcomes before requesting authority',async()=>{
  const uid=crypto.randomUUID();
  for(const field of ['winner','play','board','actor','stake'])await expect(stick(()=>{throw Error('called')},uid,{mode:'async',id:uid,op:'play',[field]:uid})).rejects.toThrow('invalid_action');
 });
});
