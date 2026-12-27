// @vitest-environment jsdom
import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {APPROVED_TILE_ARTWORK,bannerImage} from '@/lib/arcade/tileArtwork';
import type {ChildSummary} from '@/lib/delayed/client';
import {findGame} from '@/lib/gameCatalog';
import {AsyncPickerArtwork} from './AsyncGameHeader';

afterEach(cleanup);

// Account for every invitation game and the play-money Links course shortcut.
const expected={
  'crib-lab':'banner','chucky-showdown':'banner','357-drop':'banner','shootin-stick':'banner',darts:'banner',
  run21:'logo','tri-towers':'logo',quintzee:'logo',boxdrop:'logo','mega-card-golf':'logo',
  'take-two':'logo','hill-country':'logo','five-alive':'mark','ptown-words':'mark',frolf:'mark',
  chess:'illustration',backgammon:'illustration',
} as const satisfies Record<ChildSummary['game']|'frolf','banner'|'logo'|'mark'|'illustration'>;

it.each(Object.entries(expected))('keeps a named, branded choice for %s (%s)',(game,kind)=>{
  const name=findGame(game)!.name;
  render(<button><AsyncPickerArtwork game={game} name={name}/></button>);
  const tile=screen.getByRole('button',{name:game==='ptown-words'?'P-Town Words':name});
  if(kind==='mark'){
    expect(tile.querySelector('svg')).toBeTruthy();
    expect(tile.querySelector('.midnight-art')).toBeNull();
    if(game==='frolf')expect(tile.querySelector('.async-picker-banner[data-loaded]')).toBeTruthy();
    return;
  }
  if(kind==='illustration'){
    expect(tile.querySelectorAll('.async-brand-name')).toHaveLength(1);
    expect(tile.querySelector('.midnight-art')).toBeTruthy();
    return;
  }
  const image=tile.querySelector<HTMLImageElement>('.async-brand-logo')!;
  if(kind==='banner'){
    const banner=APPROVED_TILE_ARTWORK[game as keyof typeof APPROVED_TILE_ARTWORK]!;
    expect(image.getAttribute('src')).toBe(bannerImage(banner).src);
    expect(tile.querySelector('.midnight-art')).toBeNull();
  }else{
    expect(image.getAttribute('src')).toBe('/game-branding/async-v1/'+game+'-logo.webp');
  }
  const title=tile.querySelector('.async-brand-title')!;
  expect(title.hasAttribute('data-loaded')).toBe(false);
  fireEvent.load(image);
  expect(title.hasAttribute('data-loaded')).toBe(true);
  expect(screen.getByRole('button',{name})).toBe(tile);
  fireEvent.error(image);
  expect(title.hasAttribute('data-loaded')).toBe(false);
  expect(title.textContent).toBe(name);
});

it('inherits an Arcade banner without an Async override and keeps unknown games readable',()=>{
  const {container,rerender}=render(<AsyncPickerArtwork game="bowling" name="P-Town Roll"/>);
  expect(container.querySelector('img')?.getAttribute('src')).toContain('ptown-roll');
  rerender(<AsyncPickerArtwork game="future" name="Future Game"/>);
  expect(screen.getByText('Future Game')).toBeTruthy();
  expect(container.querySelector('img')).toBeNull();
});
