// @vitest-environment jsdom
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter,Route,Routes,useParams} from 'react-router-dom';
import {CharliesChallengePage} from './CharliesChallengePage';
import middleware from '../../../middleware';
import {charlieOperation} from '../../../server/charliesChallenge/service';
import {createRun} from '@/lib/charliesChallenge/core';
import {VERSION,type Hero} from '@/lib/charliesChallenge/rules';

const fixtures=vi.hoisted(()=>({user:'11111111-1111-4111-8111-111111111111',run:'22222222-2222-4222-8222-222222222222'}));
vi.mock('@vercel/functions',()=>({next:()=>new Response(null,{headers:{'x-middleware-next':'1'}})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{
 auth:{getSession:async()=>({data:{session:{access_token:'fixture-token'}}})},
 channel:()=>({on(){return this;},subscribe(){return this;}}),removeChannel:vi.fn(),
}}));
vi.mock('@/lib/audio/platformAudio',()=>({platformAudio:{acquireGameplay:()=>()=>{},unlock:vi.fn()}}));
vi.mock('@/components/GameplaySoundButton',()=>({GameplaySoundButton:()=>null}));
vi.mock('@/components/arcade/ArcadeInfo',()=>({ArcadeInfo:()=>null}));
vi.mock('./GameplayArt',()=>({preloadGameplayArt:async()=>{}}));
vi.mock('./AnimatedGameplay',()=>({AnimatedGameplay:()=>null}));

type Defaults={mathDifficulty:string;gameplayDifficulty:string};
function deferred<T>(){let resolve!:(value:T)=>void;const promise=new Promise<T>(done=>{resolve=done;});return {promise,resolve};}
let defaults:()=>Promise<Defaults>,admission:boolean,row:any;
let rpc:ReturnType<typeof vi.fn>,operations:Record<string,any>[];
function RunPage(){return <CharliesChallengePage userId={fixtures.user} runId={useParams().runId} basePath="/kids" restricted/>;}
function mount(){return render(<MemoryRouter initialEntries={['/kids/charlies-challenge']}><Routes>
 <Route path="/kids/charlies-challenge" element={<CharliesChallengePage userId={fixtures.user} basePath="/kids" restricted/>}/>
 <Route path="/kids/charlies-challenge/run/:runId" element={<RunPage/>}/>
</Routes></MemoryRouter>);}
const begin=()=>screen.getByRole('button',{name:'Begin the challenge →'}) as HTMLButtonElement;

beforeEach(()=>{
 vi.stubEnv('PROD',false);
 vi.stubEnv('RUN21_SUPABASE_URL','https://xvhmbuppghwmwpwrkzao.supabase.co');
 vi.stubEnv('RUN21_SUPABASE_SERVICE_ROLE_KEY','fixture-only');
 defaults=async()=>({mathDifficulty:'standard',gameplayDifficulty:'standard'});admission=true;row=null;operations=[];
 rpc=vi.fn(async(name:string,args:Record<string,any>)=>{
  if(name==='arcade_charlie_defaults')return defaults();
  if(name==='arcade_charlie_board_v4')return {admission,activeRun:null,personalBest:null,self:null,rows:[]};
  if(name==='arcade_charlie_start'){
   const config=args.p_config;
   row={id:fixtures.run,user_id:fixtures.user,game:'charlies-challenge',ruleset:VERSION,config,status:'active',revision:0,server_at:0,due_at:null,
    state:createRun(fixtures.run,fixtures.user,config.hero,config.difficulty,0,()=>0,VERSION,config.mathDifficulty)};
   return row;
  }
  if(name==='arcade_load')return row;
  throw Error('Unexpected fixture RPC: '+name);
 });
 // Exercise the real client, account middleware and Charlie service. Only Auth,
 // account lookup and game RPC storage are fixtures; no network leaves the test.
 vi.stubGlobal('fetch',vi.fn(async(input:string,init?:RequestInit)=>{
  if(input.endsWith('/auth/v1/user'))return Response.json({id:fixtures.user});
  if(input.endsWith('/rest/v1/rpc/account_server_access'))return Response.json({userId:fixtures.user,kid:true,enabled:true,revision:1});
  if(input!=='/api/arcade')throw Error('Unexpected fixture request: '+input);
  const body=JSON.parse(String(init?.body));operations.push(body);
  // The server Request uses Node's AbortSignal, not jsdom's browser signal.
  const gate=await middleware(new Request('https://app.test/api/arcade',{...init,signal:undefined}));
  if(!gate.headers.has('x-middleware-next'))return gate;
  return Response.json(await charlieOperation(rpc,fixtures.user,body));
 }));
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.unstubAllEnvs();vi.clearAllMocks();});

it.each<Hero>(['blue','red','purple','orange'])('starts the selected %s turtle with saved settings after slow initialization',async(hero)=>{
 const loading=deferred<Defaults>();defaults=()=>loading.promise;mount();
 await waitFor(()=>expect(rpc).toHaveBeenCalledWith('arcade_charlie_defaults',{p_actor:fixtures.user}));
 expect(begin().disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:new RegExp(hero,'i')}));
 expect(screen.getByRole('button',{name:new RegExp(hero,'i')}).getAttribute('aria-pressed')).toBe('true');
 expect(begin().disabled).toBe(true);
 await act(async()=>loading.resolve({mathDifficulty:'challenge',gameplayDifficulty:'simple'}));
 await waitFor(()=>expect(begin().disabled).toBe(false));
 expect(screen.getByLabelText('Math Difficulty')).toHaveProperty('value','challenge');
 expect(screen.getByLabelText('Gameplay Difficulty')).toHaveProperty('value','simple');
 const button=begin();fireEvent.click(button);fireEvent.click(button);
 await screen.findByText('Play: Simple · Math: Challenge');
 const prompt=row.state.question.text;
 expect(screen.getByRole('heading',{name:prompt.includes('?')?prompt:prompt+' = ?'})).toBeTruthy();
 expect(rpc).toHaveBeenCalledWith('arcade_charlie_start',expect.objectContaining({p_actor:fixtures.user,p_config:expect.objectContaining({hero,mathDifficulty:'challenge',difficulty:'simple',version:VERSION})}));
 expect(operations.filter(body=>body.op==='defaults')).toHaveLength(1);
 expect(operations.filter(body=>body.op==='start')).toHaveLength(1);
});

it('starts with independent player overrides and keeps selection from reloading defaults',async()=>{
 mount();await waitFor(()=>expect(begin().disabled).toBe(false));
 fireEvent.change(screen.getByLabelText('Math Difficulty'),{target:{value:'simple'}});
 fireEvent.change(screen.getByLabelText('Gameplay Difficulty'),{target:{value:'challenge'}});
 fireEvent.click(screen.getByRole('button',{name:/Purple/}));fireEvent.click(begin());
 await screen.findByText('Play: Challenge · Math: Simple');
 expect(operations.find(body=>body.op==='start')).toMatchObject({hero:'purple',mathDifficulty:'simple',gameplayDifficulty:'challenge'});
 expect(operations.filter(body=>body.op==='defaults')).toHaveLength(1);
});

it('preserves the settings requirement and retries a failed read without losing the turtle',async()=>{
 defaults=async()=>({mathDifficulty:'invalid',gameplayDifficulty:'standard'});mount();
 await screen.findByText('Could not load saved difficulty.');
 fireEvent.click(screen.getByRole('button',{name:/Orange/}));expect(begin().disabled).toBe(true);
 fireEvent.click(begin());expect(operations.some(body=>body.op==='start')).toBe(false);
 defaults=async()=>({mathDifficulty:'simple',gameplayDifficulty:'challenge'});
 fireEvent.click(screen.getByRole('button',{name:'Retry settings'}));
 await waitFor(()=>expect(begin().disabled).toBe(false));fireEvent.click(begin());
 await screen.findByText('Play: Challenge · Math: Simple');
 expect(operations.find(body=>body.op==='start')).toMatchObject({hero:'orange',mathDifficulty:'simple',gameplayDifficulty:'challenge'});
});

it('ignores defaults arriving from an abandoned selection screen',async()=>{
 const old=deferred<Defaults>();defaults=()=>old.promise;const first=mount();
 await waitFor(()=>expect(rpc).toHaveBeenCalledWith('arcade_charlie_defaults',{p_actor:fixtures.user}));first.unmount();
 defaults=async()=>({mathDifficulty:'simple',gameplayDifficulty:'challenge'});mount();
 await waitFor(()=>expect(begin().disabled).toBe(false));
 fireEvent.click(screen.getByRole('button',{name:/Purple/}));
 await act(async()=>old.resolve({mathDifficulty:'challenge',gameplayDifficulty:'simple'}));
 expect(screen.getByLabelText('Math Difficulty')).toHaveProperty('value','simple');
 expect(screen.getByLabelText('Gameplay Difficulty')).toHaveProperty('value','challenge');
 expect(screen.getByRole('button',{name:/Purple/}).getAttribute('aria-pressed')).toBe('true');
 fireEvent.click(begin());await screen.findByText('Play: Challenge · Math: Simple');
 expect(operations.find(body=>body.op==='start')).toMatchObject({hero:'purple',mathDifficulty:'simple',gameplayDifficulty:'challenge'});
});

it('still rechecks server admission after settings are ready',async()=>{
 mount();await waitFor(()=>expect(begin().disabled).toBe(false));admission=false;
 fireEvent.click(screen.getByRole('button',{name:/Red/}));fireEvent.click(begin());
 await screen.findByText('New adventures are temporarily unavailable. Try checking again.');
 expect(operations.some(body=>body.op==='start')).toBe(false);
});
