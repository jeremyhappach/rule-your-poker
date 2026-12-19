// @vitest-environment jsdom
import {afterEach,it,expect,vi} from 'vitest';
import {cleanup,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {ArcadeSwitchboard} from './ArcadeSwitchboard';
import {findGame} from '@/lib/gameCatalog';
const role=vi.hoisted(()=>({isAdmin:false}));
vi.mock('@/hooks/useIsAdmin',()=>({useIsAdmin:()=>role}));
vi.mock('@/lib/arcade/artwork',()=>({loadArtwork:async()=>[]}));
vi.mock('@/lib/arcade/lobbyLayoutClient',()=>({loadLobbyLayout:async()=>({revision:0,layout:{originals:['horses-blitz','357-drop','crib-lab','chucky-showdown'],other:['run21','tri-towers','eleven-up','boxdrop','trip-flip','take-two','royal-flash','mega-card-golf','quintzee']}})}));
vi.mock('./ArcadeInfo',()=>({ArcadeArtwork:()=>null,ArcadeInfo:()=>null}));
afterEach(cleanup);
it.each([true,false])('restricts the hosted Golf link to admins (admin %s)',async admin=>{
  vi.stubEnv('DEV',false);
  role.isAdmin=admin;
  try{
    render(<MemoryRouter><ArcadeSwitchboard userId="test" embedded/></MemoryRouter>);
    await screen.findAllByRole('link',{name:/ leaderboard$/});
    const link=screen.queryByRole('link',{name:/Hill Country Golf/});
    if(admin)expect(link?.getAttribute('href')).toBe('/arcade/hill-country');
    else expect(link).toBeNull();
  }finally{role.isAdmin=false;vi.unstubAllEnvs();}
});
it('offers the isolated solo preview only when configured for development',async()=>{
  const uri='http://127.0.0.1:4198/arcade/hill-country#gate=test';
  vi.stubEnv('VITE_HILL_COUNTRY_PLAYTEST',uri);
  try{
    render(<MemoryRouter><ArcadeSwitchboard userId="test" embedded/></MemoryRouter>);
    expect((await screen.findByRole('link',{name:/Hill Country Golf/})).getAttribute('href')).toBe(uri);
  }finally{vi.unstubAllEnvs();}
});
it('removes the cancelled Yahtzee placeholder while retaining every existing Arcade game and multiplayer Yahtzee',async()=>{
 const {container}=render(<MemoryRouter><ArcadeSwitchboard userId="fixture"/></MemoryRouter>);
 const links=await screen.findAllByRole('link',{name:/ leaderboard$/});
 expect(links.map(link=>link.getAttribute('href')).sort()).toEqual([
  'horses-blitz','357-drop','crib-lab','chucky-showdown','charlies-challenge','five-alive','quintzee','boxdrop','eleven-up','mega-card-golf','royal-flash','run21','take-two','tri-towers','trip-flip','river-city-run','ship-cap-voyage',
 ].map(id=>'/arcade/'+id).sort());
 expect(container.querySelectorAll('.midnight-arcade-tile')).toHaveLength(17);
 expect(within(screen.getByRole('region',{name:'P-Town Originals'})).getAllByRole('link').map(link=>link.getAttribute('href'))).toEqual(['horses-blitz','357-drop','crib-lab','chucky-showdown','charlies-challenge','five-alive','river-city-run','ship-cap-voyage'].map(id=>'/arcade/'+id));
 expect(within(screen.getByRole('region',{name:'Other Games'})).getAllByRole('link').map(link=>link.getAttribute('href'))).toEqual(['run21','tri-towers','eleven-up','boxdrop','trip-flip','take-two','royal-flash','mega-card-golf','quintzee'].map(id=>'/arcade/'+id));
 expect(screen.getAllByRole('region').map(region=>region.getAttribute('aria-labelledby'))).toEqual(['arcade-section-originals','arcade-section-other']);
 expect(screen.queryByText('Yahtzee')).toBeNull();
 expect(screen.queryByText('Coming Soon')).toBeNull();
 expect(findGame('yahtzee')).toMatchObject({modes:['multiplayer'],defaultsKey:'yahtzee',defaultsEditor:'legacy',rules:{kind:'traditional',key:'yahtzee'}});
});
