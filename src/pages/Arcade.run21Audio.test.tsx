// @vitest-environment jsdom
import {cleanup,render} from '@testing-library/react';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import {act as gameAct,fixtureMatch,PLAYERS} from '@/lib/run21/fixtures';
import {project} from '@/lib/run21/engine';
import {RUN21_RULES} from '@/lib/run21/rulesets';
import {loadAuditionedFixtures} from '@/lib/audio/approvedSounds.fixture';
import Arcade from './Arcade';
const state=vi.hoisted(()=>({run:null as any,follow:vi.fn(()=>vi.fn())}));
vi.mock('@/hooks/useAuthGuard',()=>({useAuthGuard:()=>({isReady:true,user:{id:'00000000-0000-4000-8000-000000000001'}})}));
vi.mock('@/hooks/useArcadeRun',()=>({useArcadeRun:()=>state.run}));
vi.mock('@/hooks/useRun21Diagnostics',()=>({useRun21Diagnostics:()=>{}}));
vi.mock('@/components/GameplaySoundButton',()=>({GameplaySoundButton:()=>null}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{}}));
vi.mock('@/lib/audio/platformAudio',()=>({platformAudio:{follow:state.follow,request:vi.fn(()=>vi.fn()),present:vi.fn()}}));
const tree=()=> <TooltipProvider><ResponsiveGeometryProvider><MemoryRouter initialEntries={['/arcade/run21/run/audio-run']}><Routes><Route path="/arcade/:game/run/:runId" element={<Arcade/>}/></Routes></MemoryRouter></ResponsiveGeometryProvider></TooltipProvider>;
beforeEach(async()=>{
 await loadAuditionedFixtures();state.follow.mockClear();
 vi.stubGlobal('ResizeObserver',class{observe(){}unobserve(){}disconnect(){}});
 Object.defineProperty(document,'hidden',{configurable:true,value:false});
 Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 const view=project(gameAct(fixtureMatch(RUN21_RULES),PLAYERS[0].id,{type:'ready'},1000),PLAYERS[0].id);
 state.run={snapshot:{view,status:'active',run21Mode:'friendly_fast',events:[]},fastPlacement:null,now:4000,error:'',pending:false,audioEpoch:0,passReceipt:null,act:vi.fn(),refresh:vi.fn()};
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.restoreAllMocks();});
it('the Arcade screen plays fresh Fast receipts and suppresses its own confirmed placement',()=>{
 const ui=render(tree());const sounds=()=>state.follow.mock.calls.filter(([e]:any)=>e.id.startsWith('run21-swoosh:'));
 expect(sounds()).toHaveLength(0);
 state.run={...state.run,fastPlacement:{requestId:'fresh',playerId:PLAYERS[0].id}};ui.rerender(tree());
 expect(sounds()).toHaveLength(1);
 state.run={...state.run,snapshot:{...state.run.snapshot,events:[{sequence:1,type:'card_placed',actorId:PLAYERS[0].id,operands:{column:0},frame:{boards:state.run.snapshot.view.boards,config:RUN21_RULES}}]}};ui.rerender(tree());
 expect(sounds()).toHaveLength(1);
 ui.unmount();render(tree());expect(sounds()).toHaveLength(1);
});
