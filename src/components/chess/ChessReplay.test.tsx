// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {newChess,playChess} from '@/lib/chess/rules';
import {ChessReplay} from './ChessReplay';

function records() {
 const start=newChess({
  identity:{sessionId:'match',dealerGameId:'game',roundId:'round'},
  mode:'live',backgroundId:'',
  players:[
   {id:'white',userId:'a',name:'White player',seat:1,isBot:false},
   {id:'black',userId:'b',name:'Black player',seat:2,isBot:false},
  ],
 },0);
 const e4=playChess(start,'white',{type:'move',from:'e2',to:'e4'},100);
 const e5=playChess(e4,'black',{type:'move',from:'e7',to:'e5'},200);
 const nf3=playChess(e5,'white',{type:'move',from:'g1',to:'f3'},300);
 return {start,e4,e5,nf3};
}

afterEach(()=>{cleanup();vi.restoreAllMocks();});
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));
const board=()=>screen.getByRole('img',{name:'Chess replay board'});
const square=(name:string)=>board().querySelector(`[data-history-square="${name}"]`)?.getAttribute('aria-label');
const pgnText=()=>(screen.getByRole('textbox',{name:'PGN text'}) as HTMLTextAreaElement).value;

it('steps through confirmed positions without input controls on an admitted non-player board',()=>{
 const {e5}=records(),time=vi.spyOn(window,'setTimeout');
 render(<ChessReplay view={{...e5,viewerId:'admitted-viewer'}}/>);
 expect(board().firstElementChild?.getAttribute('data-history-square')).toBe('a8');
 expect(board().querySelectorAll('button')).toHaveLength(0);
 expect(square('e5')).toBe('e5 Black Pawn');
 click('Previous');
 expect(square('e7')).toBe('e7 Black Pawn');
 click('Previous');
 expect(square('e2')).toBe('e2 White Pawn');
 expect((screen.getByRole('button',{name:'Previous'}) as HTMLButtonElement).disabled).toBe(true);
 click('Next');
 expect(square('e4')).toBe('e4 White Pawn');
 click('Latest');
 expect(square('e5')).toBe('e5 Black Pawn');
 expect(time).not.toHaveBeenCalled();
});

it('holds a valid earlier position across reconnect, then replaces an undone line with the corrected record',()=>{
 const {e4,e5,nf3}=records();
 const {rerender}=render(<ChessReplay view={{...e5,viewerId:'black'}}/>);
 expect(board().firstElementChild?.getAttribute('data-history-square')).toBe('h1');
 click('Previous');
 rerender(<ChessReplay view={{...structuredClone(nf3),viewerId:'black'}}/>);
 expect(screen.getByText('Earlier position · Move 1 of 3')).toBeTruthy();
 expect(square('g1')).toBe('g1 White Knight');
 click('Export PGN');
 expect(pgnText()).toContain('1. e4 e5 2. Nf3 *');
 click('Next');
 const corrected=playChess(e4,'black',{type:'move',from:'c7',to:'c5'},400);
 rerender(<ChessReplay view={{...corrected,viewerId:'black',adminUndoId:'undo'}}/>);
 expect(screen.getByText('Latest position · Move 2 of 2')).toBeTruthy();
 expect(square('c5')).toBe('c5 Black Pawn');
 expect(square('e5')).toBe('e5');
 click('Export PGN');
 expect(pgnText()).toContain('1. e4 c5 *');
 expect(pgnText()).not.toMatch(/e5|Nf3/);
});

it('copies and downloads the complete visible record while stepping through a completed game',async()=>{
 const writeText=vi.fn().mockResolvedValue(undefined);
 const clipboard=Object.getOwnPropertyDescriptor(navigator,'clipboard');
 Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText}});
 try{
  const {e5}=records();
  const complete=playChess(e5,'white',{type:'resign'},300);
  render(<ChessReplay view={{...complete,viewerId:'white'}}/>);
  expect(screen.getByRole('img',{name:'Saved final Chess board'})).toBeTruthy();
  click('Previous');
  click('Export PGN');
  const text=pgnText();
  expect(text).toContain('1. e4 e5 0-1');
  const link=screen.getByRole('link',{name:'Download PGN'});
  expect(link.getAttribute('download')).toBe('ptown-chess.pgn');
  expect(decodeURIComponent(link.getAttribute('href')!.split(',')[1])).toBe(text);
  click('Copy PGN');
  expect(await screen.findByText('PGN copied.')).toBeTruthy();
  expect(writeText).toHaveBeenCalledExactlyOnceWith(text);
  writeText.mockRejectedValueOnce(new Error('Clipboard denied'));
  click('Copy PGN');
  expect(await screen.findByText('Select and copy the PGN text below.')).toBeTruthy();
  click('Final');
  expect(screen.getByRole('img',{name:'Saved final Chess board'})).toBeTruthy();
 }finally{
  if(clipboard)Object.defineProperty(navigator,'clipboard',clipboard);
  else Reflect.deleteProperty(navigator,'clipboard');
 }
});
