// @vitest-environment jsdom
import {afterEach,it,expect,vi} from 'vitest';
import {cleanup,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {statSync} from 'node:fs';
import {publicAssets} from '../../../server/publicAssets';
import {ArcadeSwitchboard} from './ArcadeSwitchboard';
import {ARCADE_GAMES,findGame} from '@/lib/gameCatalog';
import {APPROVED_TILE_ARTWORK} from '@/lib/arcade/tileArtwork';
import {throwURL,throwMedia} from '@/lib/arcade/throwMedia.mjs';
import type {ArcadeGame} from '@/lib/arcade/artwork';
vi.mock('@/lib/arcade/artwork',()=>({loadArtwork:async()=>[]}));
vi.mock('@/lib/arcade/lobbyLayoutClient',()=>({loadLobbyLayout:async()=>({revision:0,layout:{originals:['horses-blitz','357-drop','crib-lab','chucky-showdown'],other:['run21','tri-towers','eleven-up','boxdrop','trip-flip','take-two','royal-flash','mega-card-golf','quintzee']}})}));
vi.mock('./ArcadeInfo',()=>({ArcadeInfo:()=>null}));
const gate=vi.hoisted(()=>vi.fn(()=>true));
vi.mock('@/hooks/useChessAccess',()=>({useStickAccess:gate}));
afterEach(()=>{cleanup();gate.mockReturnValue(true)});
it('hides the practice tile until admission opens',async()=>{
 gate.mockReturnValue(false);
 render(<MemoryRouter><ArcadeSwitchboard userId="test" embedded/></MemoryRouter>);
 await screen.findByRole('link',{name:'Bullseye leaderboard'});
 expect(screen.queryByRole('link',{name:'Shootin’ Stick practice'})).toBeNull();
});
it('shows every approved banner in the compact grid and accounts for every game without one',async()=>{
  const {container}=render(<MemoryRouter><ArcadeSwitchboard userId="test" embedded/></MemoryRouter>);
  const links=await screen.findAllByRole('link',{name:/ (leaderboard|practice)$/});
  expect(links).toHaveLength(ARCADE_GAMES.length);
  const missing:string[]=[];
  for(const {id,name} of ARCADE_GAMES){
    const link=links.find(item=>item.getAttribute('href')==='/arcade/'+id)!;
    expect(link.getAttribute('aria-label')).toBe(name+(id==='shootin-stick'?' practice':' leaderboard'));
    expect(link.closest('.midnight-arcade-tile')).toBeTruthy();
    expect(link.querySelector('h2,.midnight-art,.arcade-banner-title')).toBeNull();
    const banner=APPROVED_TILE_ARTWORK[id as ArcadeGame];
    if(!banner){missing.push(id);continue;}
    const image=link.querySelector<HTMLImageElement>('img.arcade-banner-art')!;
    const cached=id==='bowling'?'ptown-roll':id==='darts'?'bullseye':null;
    const paths=cached?[480,960].map(width=>throwURL(cached+'-'+width)):'source' in banner ? [banner.source] :
      [480,960].map(width=>'/arcade/approved-v1/'+banner.slug+'-'+width+'.webp');
    expect(image.getAttribute('src'),id).toBe(paths[0]);
    expect(image.srcset).toBe(paths.length===1?'':paths[0]+' 480w, '+paths[1]+' 960w');
    expect(link.closest('article')?.classList.contains('arcade-tile--embedded-info')).toBe(!!banner.embeddedInfo);
    for(const path of paths){
      if(id==='shootin-stick'){
        expect(path).toBe(throwURL(id));
        expect([image.width,image.height]).toEqual([1921,819]);
        expect(statSync(throwMedia[id].path).size).toBeGreaterThan(0);
        continue;
      }
      if(cached){
        const asset=Object.entries<{path:string;type:string}>(throwMedia).find(([key])=>throwURL(key)===path)?.[1];
        expect(asset?.type).toBe('image/webp');
        expect(statSync(asset!.path).size).toBeGreaterThan(0);
        continue;
      }
      expect(publicAssets.has(path),path).toBe(true);
      expect(statSync('public'+path).size,path).toBeGreaterThan(0);
    }
  }
  expect(screen.getByRole('link',{name:/P-Town Frolf/}).getAttribute('href')).toBe('/arcade/frolf');
  expect(missing.sort()).toEqual(['charlies-challenge','five-alive','frolf']);
  expect(container.querySelector('[href="/arcade/frolf"] svg.arcade-banner-art')).toBeTruthy();
  expect(container.querySelector('[href="/arcade/five-alive"] .five-alive-logo')).toBeTruthy();
  expect(container.querySelector('[href="/arcade/charlies-challenge"] img')?.getAttribute('src')).toBe('/charlies-challenge/Turtle_Hero_Lineup.jpg');
});
it('places P-Town Links in the normal grid with its embedded info icon',async()=>{
  render(<MemoryRouter><ArcadeSwitchboard userId="test" embedded/></MemoryRouter>);
  const link=await screen.findByRole('link',{name:'P-Town Links leaderboard'});
  expect(link.getAttribute('href')).toBe('/arcade/hill-country');
  expect(link.querySelector('img')?.srcset).toMatch(/480w, .*960w/);
  expect(link.closest('article')?.classList.contains('arcade-tile--embedded-info')).toBe(true);
});
it('offers the isolated solo preview only when configured for development',async()=>{
  const uri='http://127.0.0.1:4198/arcade/hill-country#gate=test';
  vi.stubEnv('VITE_HILL_COUNTRY_PLAYTEST',uri);
  const frolf='http://127.0.0.1:4219/arcade/frolf#test';
  vi.stubEnv('VITE_FROLF_PLAYTEST',frolf);
  try{
    render(<MemoryRouter><ArcadeSwitchboard userId="test" embedded/></MemoryRouter>);
    expect((await screen.findByRole('link',{name:/P-Town Frolf/})).getAttribute('href')).toBe(frolf);
    expect((await screen.findByRole('link',{name:/Hill Country Golf/})).getAttribute('href')).toBe(uri);
  }finally{vi.unstubAllEnvs();}
});
it('removes the cancelled Yahtzee placeholder while retaining every existing Arcade game and multiplayer Yahtzee',async()=>{
 const {container}=render(<MemoryRouter><ArcadeSwitchboard userId="fixture"/></MemoryRouter>);
 const links=await screen.findAllByRole('link',{name:/ (leaderboard|practice)$/});
 expect(links.map(link=>link.getAttribute('href')).sort()).toEqual([
  'darts','bowling','frolf','hill-country','horses-blitz','357-drop','crib-lab','chucky-showdown','charlies-challenge','five-alive','quintzee','boxdrop','eleven-up','mega-card-golf','royal-flash','run21','take-two','tri-towers','trip-flip','river-city-run','ship-cap-voyage','shootin-stick',
 ].map(id=>'/arcade/'+id).sort());
 expect(container.querySelectorAll('.midnight-arcade-tile')).toHaveLength(22);
 expect(within(screen.getByRole('region',{name:'P-Town Originals'})).getAllByRole('link').map(link=>link.getAttribute('href'))).toEqual(['horses-blitz','357-drop','crib-lab','chucky-showdown','bowling','charlies-challenge','darts','five-alive','frolf','hill-country','river-city-run','ship-cap-voyage','shootin-stick'].map(id=>'/arcade/'+id));
 expect(within(screen.getByRole('region',{name:'Other Games'})).getAllByRole('link').map(link=>link.getAttribute('href'))).toEqual(['run21','tri-towers','eleven-up','boxdrop','trip-flip','take-two','royal-flash','mega-card-golf','quintzee'].map(id=>'/arcade/'+id));
 expect(screen.getAllByRole('region').map(region=>region.getAttribute('aria-labelledby'))).toEqual(['arcade-section-originals','arcade-section-other']);
 expect(screen.queryByText('Yahtzee')).toBeNull();
 expect(screen.queryByText('Coming Soon')).toBeNull();
 expect(findGame('yahtzee')).toMatchObject({modes:['multiplayer'],defaultsKey:'yahtzee',defaultsEditor:'legacy',rules:{kind:'traditional',key:'yahtzee'}});
});
