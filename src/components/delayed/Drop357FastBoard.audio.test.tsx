// @vitest-environment jsdom
import {afterEach, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {Drop357TurnBoard} from './Drop357FastBoard';
import {Drop357Board} from '../arcade/Drop357FastBoard';
import {dropActionCue} from '@/lib/drop357/audio';
import type {Move} from '@/lib/drop357/fastRound';
import type {DropSnapshot} from '@/lib/drop357/model';

const {open,append,present,play}=vi.hoisted(()=>({open:vi.fn(),append:vi.fn(),present:vi.fn(),play:vi.fn()}));
vi.mock('@/lib/drop357/fastRound',async load=>({
 ...await load<typeof import('@/lib/drop357/fastRound')>(),openRound:open,
 journal:{restore:async(_key:string,_id:string,moves:Move[])=>moves,append},
}));
vi.mock('@/lib/delayed/client',()=>({delayedRequest:async()=>({})}));
vi.mock('@/lib/arcade/client',()=>({arcadeRequest:async()=>({})}));
vi.mock('@/lib/audio/platformAudio',()=>({platformAudio:{present}}));
vi.mock('@/lib/audio/presentationSound',()=>({isSoundSurfaceVisible:()=>true}));
vi.mock('@/lib/audio/approvedSounds',()=>({approvedSound:(name:string)=>({
 durationMs:name==='slide'?180:140,schedule:(_:unknown,output:unknown)=>{play(name,output);return true;},
})}));
vi.mock('@/components/GameplaySoundButton',()=>({GameplaySoundButton:()=>null}));
vi.mock('@/components/arcade/ArcadeInfo',()=>({ArcadeInfo:()=>null}));
vi.mock('@/components/PlayingCard',()=>({PlayingCard:()=> <span>Card</span>}));
vi.mock('@/components/triTowers/TriTowersPresentation',()=>({
 TriScorePill:()=>null,TriRoundIntro:()=>null,useTriRoundPresentation:()=>({fraction:0}),
}));
vi.mock('@/hooks/usePresentedScoreAudio',()=>({usePresentedScoreAudio:()=>{}}));
afterEach(()=>{cleanup();vi.resetAllMocks();sessionStorage.clear();});

const board:DropSnapshot&{fastRound:string}={id:'game',fastRound:'fast-id',revision:5,roundId:'game:me:1',round:1,status:'active',phase:'playing',
 ruleset:'357-drop/7',current:0,placements:0,stockLeft:51,passesLeft:3,score:0,deadline:120000,
 startedAt:0,serverAt:500,result:null,completion:null,
 lanes:[3,5,7].map(size=>Array(size).fill(null)),carryChoices:[null,null],laneResults:[null,null,null]};
const deal={board,deck:Array.from({length:52},(_,index)=>index)};
async function mount(arcade:boolean){
 const game={snapshot:board,now:500,ready:true,pending:false,error:'',liveLanes:[],liveRevision:-1,
  recoveryEpoch:0,bornEnded:false,placement:null,cue:null,act:vi.fn(),reconnect:vi.fn()};
 const ui=render(<MemoryRouter>{arcade
  ?<Drop357Board userId="me" liveEntry game={game}/>
  :<Drop357TurnBoard id="game" revision={5} board={board} userId="me" now={500} canAct/>}</MemoryRouter>);
 await act(async()=>{});
 return ui;
}
function schedule(cue:ReturnType<typeof dropActionCue>){
 const output={},delay={delayTime:{value:0},connect:vi.fn()};
 cue!.schedule({createDelay:()=>delay} as never,output as never,node=>node);
 return {delay,output};
}

it.each([false,true])('plays each newly saved action once and restores silently (Arcade=%s)',async arcade=>{
 const saved:Move[]=[];
 open.mockImplementation(async()=>({deal,accepted:saved.slice()}));
 let finish!:()=>void;
 append.mockImplementation((_key,_round,moves,move)=>new Promise(resolve=>{
  finish=()=>{saved.push(move);resolve({actions:[...moves,move]});};
 }));
 const ui=await mount(arcade);
 fireEvent.click(screen.getByLabelText('Place in 3 lane slot 1'));
 expect(present).not.toHaveBeenCalled();
 await act(async()=>finish());
 expect(present).toHaveBeenCalledTimes(1);
 const placement=present.mock.calls[0][0];
 const {delay,output}=schedule(placement.cue);
 expect(play.mock.calls).toEqual([['slide',output],['flip',delay]]);
 expect(delay.delayTime.value).toBeCloseTo(.14);
 expect(delay.connect).toHaveBeenCalledWith(output);
 expect(placement.cue.durationMs).toBe(280);
 fireEvent.click(screen.getByText(/PASS/));
 await act(async()=>finish());
 expect(present).toHaveBeenCalledTimes(2);
 const pass=present.mock.calls[1][0];
 expect(pass.id).not.toBe(placement.id);
 schedule(pass.cue);
 expect(play.mock.calls.map(([name])=>name)).toEqual(['slide','flip','flip']);
 ui.unmount();
 await mount(arcade);
 expect(screen.getByText(/PASS/).textContent).toContain('2');
 expect(present).toHaveBeenCalledTimes(2);
});

it('slides a carry and the last placement without turning a nonexistent card',()=>{
 schedule(dropActionCue('carry',true));
 schedule(dropActionCue('place',false));
 expect(play.mock.calls.map(([name])=>name)).toEqual(['slide','slide']);
 expect(dropActionCue('abandon',false)).toBeUndefined();
});
