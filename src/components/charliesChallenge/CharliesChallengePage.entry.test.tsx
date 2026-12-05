// @vitest-environment jsdom
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import {CharliesChallengePage} from './CharliesChallengePage';
import {createRun,project} from '@/lib/charliesChallenge/core';
const mocks=vi.hoisted(()=>({manifest:vi.fn(),art:vi.fn()}));
vi.mock('@/lib/releaseVersion/releaseManifest',()=>({fetchPublishedBuildManifest:mocks.manifest}));
vi.mock('@/lib/buildIdentity',()=>({BUILD_IDENTITY:{buildSha:'a'.repeat(40)}}));
vi.mock('@/lib/arcade/client',()=>({arcadeRequest:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{}}));
vi.mock('@/lib/audio/platformAudio',()=>({platformAudio:{acquireGameplay:()=>()=>{},unlock:vi.fn()}}));
vi.mock('@/components/GameplaySoundButton',()=>({GameplaySoundButton:()=>null}));
vi.mock('@/components/arcade/ArcadeInfo',()=>({ArcadeInfo:()=>null}));
vi.mock('./GameplayArt',()=>({preloadGameplayArt:mocks.art}));
vi.mock('./AnimatedGameplay',()=>({AnimatedGameplay:()=>null}));
const board=(admission:boolean)=>({admission,activeRun:null,personalBest:null,self:null,rows:[]});
const mount=(request:any,runId?:string)=>render(<MemoryRouter initialEntries={['/kids/charlies-challenge']}><Routes><Route path="/kids/charlies-challenge" element={<CharliesChallengePage userId="u" request={body=>(body as any).op==='defaults'?Promise.resolve({mathDifficulty:'standard',gameplayDifficulty:'standard'} as any):request(body)} runId={runId} basePath="/kids" restricted/>}/><Route path="/kids/charlies-challenge/run/:runId" element={<p>Run opened</p>}/></Routes></MemoryRouter>);
beforeEach(()=>{vi.stubEnv('PROD',true);mocks.manifest.mockResolvedValue({buildId:'a'.repeat(40)});mocks.art.mockResolvedValue(undefined);});
afterEach(()=>{cleanup();vi.clearAllMocks();vi.unstubAllEnvs();});
it('rechecks a closed selection and starts the chosen turtle once admission opens',async()=>{
 const request=vi.fn().mockResolvedValueOnce(board(false)).mockResolvedValueOnce(board(true)).mockResolvedValueOnce({id:'new-run'});mount(request);
 const button=await screen.findByRole('button',{name:'Check availability'});expect((button as HTMLButtonElement).disabled).toBe(false);
 fireEvent.click(screen.getByRole('button',{name:/Purple/}));fireEvent.click(button);await screen.findByText('Run opened');
 expect(request.mock.calls[2][0]).toMatchObject({op:'start',hero:'purple',version:'charlies-challenge/4',mathDifficulty:'standard',gameplayDifficulty:'standard'});
});
it('refreshes availability when a kept-open Kids screen resumes',async()=>{
 const request=vi.fn().mockResolvedValueOnce(board(false)).mockResolvedValue(board(true));mount(request);
 await screen.findByRole('button',{name:'Check availability'});fireEvent(window,new Event('app:page-resumed'));
 await screen.findByRole('button',{name:'Begin the challenge →'});expect(request).toHaveBeenCalledTimes(2);
});
it('does not start from an earlier open snapshot after the server closes admission',async()=>{
 const request=vi.fn().mockResolvedValueOnce(board(true)).mockResolvedValue(board(false));mount(request);
 await waitFor(()=>expect(request).toHaveBeenCalledTimes(1));fireEvent.click(await screen.findByRole('button',{name:'Begin the challenge →'}));
 await screen.findByText('New adventures are temporarily unavailable. Try checking again.');
 expect(request.mock.calls.some(([body])=>body.op==='start')).toBe(false);expect(mocks.art).not.toHaveBeenCalled();
});
it('offers refresh instead of coming soon when the open build is superseded',async()=>{
 mocks.manifest.mockResolvedValue({buildId:'b'.repeat(40)});const request=vi.fn().mockResolvedValue(board(false));mount(request);
 const button=await screen.findByRole('button',{name:'Refresh game'});expect((button as HTMLButtonElement).disabled).toBe(false);
 expect(screen.queryByText('Coming soon')).toBeNull();expect(request).toHaveBeenCalledTimes(1);
});
it('keeps release and admission checks out of an existing run',async()=>{
 const state=project(createRun('r','u','blue','simple',0,()=>0),0,0);const request=vi.fn().mockResolvedValue(state);mount(request,'r');
 await screen.findByRole('heading',{name:state.question.text+' = ?'});fireEvent(window,new Event('focus'));await waitFor(()=>expect(request).toHaveBeenCalledTimes(2));
 expect(request.mock.calls.every(([body])=>body.op==='state')).toBe(true);expect(mocks.manifest).not.toHaveBeenCalled();
});
