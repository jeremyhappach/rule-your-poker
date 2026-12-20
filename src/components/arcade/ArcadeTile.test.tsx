// @vitest-environment jsdom
import {afterEach,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter,useLocation} from 'react-router-dom';
import {ArcadeTile} from './ArcadeTile';
import {downloadArtwork,type Artwork} from '@/lib/arcade/artwork';
vi.mock('@/components/rules/RulesContent',()=>({RulesContent:({game}:{game:string})=><p>{game} existing rules</p>}));
vi.mock('@/lib/arcade/artwork',()=>({downloadArtwork:vi.fn(async()=>new Blob())}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.clearAllMocks();});
function Location(){return <output data-testid="location">{useLocation().pathname}</output>;}
it('opens Links rules from the gold info target without starting a game',()=>{
  render(<MemoryRouter><ArcadeTile compact game="hill-country" name="P-Town Links"/><Location/></MemoryRouter>);
  const info=screen.getByRole('button',{name:'P-Town Links rules and info'});
  expect(info.closest('a')).toBeNull();
  fireEvent.click(info);
  expect(screen.getByRole('dialog').textContent).toContain('hill-country existing rules');
  expect(screen.getByTestId('location').textContent).toBe('/');
});
it.each([false,true])('opens rules separately from the leaderboard (compact %s)',compact=>{
  render(<MemoryRouter initialEntries={['/arcade']}><ArcadeTile compact={compact} game="run21" name="Run21"/><Location/></MemoryRouter>);
  const info=screen.getByRole('button',{name:'Run21 rules and info'});
  expect(info.closest('a')).toBeNull();
  fireEvent.click(info);
  expect(screen.getByRole('dialog').textContent).toContain('run21 existing rules');
  expect(screen.getByTestId('location').textContent).toBe('/arcade');
  fireEvent.click(screen.getByRole('button',{name:'Close'}));
  fireEvent.click(screen.getByRole('link',{name:'Run21 leaderboard'}));
  expect(screen.getByTestId('location').textContent).toBe('/arcade/run21');
});
it.each([false,true])('supersedes old artwork and honors newer admin replacements (compact %s)',async compact=>{
  const revoke=vi.fn();
  vi.stubGlobal('URL',class extends URL {
    static createObjectURL=()=> 'blob:custom';
    static revokeObjectURL=revoke;
  });
  const row={game:'run21' as const,object_path:'run21/old.png',updated_at:'2026-10-20T00:00:00Z'};
  const tile=(artwork:Artwork)=><MemoryRouter><ArcadeTile compact={compact} game="run21" name="Run21" artwork={artwork}/></MemoryRouter>;
  const {container,rerender}=render(tile(row));
  const src=()=>container.querySelector('.arcade-banner-art')?.getAttribute('src');
  expect(src()).toContain('approved-v1/run21');
  expect(downloadArtwork).not.toHaveBeenCalled();
  rerender(tile({...row,updated_at:'2026-11-02T00:00:00Z'}));
  expect(src()).toContain('approved-v1/run21');
  await waitFor(()=>expect(src()).toBe('blob:custom'));
  expect(container.querySelector('.arcade-tile--embedded-info,img[srcset]')).toBeNull();
  expect(screen.getAllByRole('button',{name:'Run21 rules and info'})).toHaveLength(1);
  rerender(tile({...row,object_path:null,updated_at:'2026-11-03T00:00:00Z'}));
  expect(revoke).toHaveBeenCalledWith('blob:custom');
  expect(src()).toContain('approved-v1/run21');
  expect(container.querySelector('.arcade-tile--embedded-info')).toBeTruthy();
});
