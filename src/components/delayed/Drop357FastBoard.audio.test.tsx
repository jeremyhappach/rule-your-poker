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
 durationMs:name==='slide'?180:140,schedule:()=>{play(name);return true;},
})}));
vi.mock('@/lib/audio/cardSwoosh',()=>({cardSwooshCueAt:()=>({
 durationMs:98,schedule:()=>{play('swoosh');return true;},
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
 cue!.schedule({} as AudioContext,{} as AudioNode,node=>node);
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
 schedule(placement.cue);
 expect(play.mock.calls).toEqual([['slide']]);
 fireEvent.click(screen.getByText(/PASS/));
 await act(async()=>finish());
 expect(present).toHaveBeenCalledTimes(2);
 const pass=present.mock.calls[1][0];
 expect(pass.id).not.toBe(placement.id);
 schedule(pass.cue);
 expect(play.mock.calls).toEqual([['slide'],['flip']]);
 ui.unmount();
 await mount(arcade);
 expect(screen.getByText(/PASS/).textContent).toContain('2');
 expect(present).toHaveBeenCalledTimes(2);
});

it.each([false,true])('swooshes once when both carry cards are saved (Arcade=%s)',async arcade=>{
 const scored={vector:[],selected:[],natural:false,points:0,bonus:0,score:0,category:'High card',completedAt:0};
 open.mockResolvedValue({deal:{...deal,board:{...board,placements:7,carryChoices:[[0],null],
  lanes:[[1,2,3],[1,4,5,6,7],board.lanes[2]],laneResults:[scored,scored,null]}},accepted:[]});
 append.mockImplementation(async(_key,_round,moves,move)=>({actions:[...moves,move]}));
 await mount(arcade);
 fireEvent.click(screen.getByLabelText('Carry 5 lane card 1'));
 fireEvent.click(screen.getByLabelText('Drop carry into 7 lane slot 1'));
 expect(append).not.toHaveBeenCalled();
 expect(present).not.toHaveBeenCalled();
 fireEvent.click(screen.getByLabelText('Carry 5 lane card 2'));
 fireEvent.click(screen.getByLabelText('Drop carry into 7 lane slot 2'));
 await act(async()=>{});
 expect(present).toHaveBeenCalledTimes(1);
 schedule(present.mock.calls[0][0].cue);
 expect(play.mock.calls).toEqual([['swoosh']]);
});

it('keeps abandon silent',()=>{
 expect(dropActionCue('abandon')).toBeUndefined();
});
