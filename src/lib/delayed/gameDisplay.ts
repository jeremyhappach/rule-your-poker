import {isBradleyRound} from '@/lib/frolf/identity.mjs';
import type {ChildSummary} from './client';

// Compact cards carry only a server-computed override. Match details and
// Run It Back have the frozen round instead. Never submit this key as game.
type GameEntry={game:string;config?:unknown;displayGame?:'frolf'};
export type CompactGame=Pick<ChildSummary,'game'|'ordinal'> & Pick<GameEntry,'displayGame'>;

export function displayGame(entry:GameEntry){
 if(entry.game!=='hill-country')return entry.game;
 const disc=entry.config===undefined?entry.displayGame==='frolf':isBradleyRound(entry.config);
 return disc?'frolf':entry.game;
}

const names=new Map<string,string>(Object.entries({
 'shootin-stick':'Shootin’ Stick',darts:'Bullseye','hill-country':'P-Town Links',frolf:'P-Town Frolf',
 '357-drop':'357 Drop','five-alive':'Five Alive',backgammon:'Backgammon',chess:'P-Town Chess',
 'crib-lab':'Crib Lab','chucky-showdown':'Chucky Showdown','take-two':'Take 2',
 'mega-card-golf':'Mega Card Golf','ptown-words':'Ptown Words',run21:'Run 21',
 'tri-towers':'Tri Towers',quintzee:'Quintzee',boxdrop:'Box Drop',
} satisfies Record<ChildSummary['game']|'frolf',string>));

export function gameName(game:string){
 return names.get(game)??game;
}

export function gameTitle(entry:GameEntry){
 const game=displayGame(entry);
 return {game,name:gameName(game)};
}

export function matchGameName(game:string){
 return game==='run21'?'Run21':game==='tri-towers'?'Tri-Towers':game==='ptown-words'?'P-Town Words':gameName(game);
}
