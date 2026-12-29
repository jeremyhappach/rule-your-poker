import {createRun,applyIntent,recoverRun} from '../../src/lib/riverCityRun/authority.mjs';
import fs from 'node:fs';
const paths=JSON.parse(fs.readFileSync(new URL('ducks-paths.json',import.meta.url)));
export function arrive(path='raised'){
 let r=createRun('run','actor',0,'main-ducks');
 for(const a of paths[path])r=applyIntent(r,{...a,type:'input'},a.at*1000+22);
 return recoverRun(r,248000);
}
export function royal(){
 let r=applyIntent(arrive(),{type:'inside'},248100);
 const deck=['♥','♦','♣','♠'].flatMap(suit=>['10','J','Q','K','A','2','3','4','5','6','7','8','9'].map(rank=>({rank,suit})));
 r=applyIntent(r,{type:'deal',wager:1},248200,()=>deck);
 r=applyIntent(r,{type:'draw',holds:31},248300);
 return applyIntent(r,{type:'leave'},248400);
}
export function proof(){
 const bank=applyIntent(arrive(),{type:'bank'},248100);
 return fs.readFileSync(new URL('ducks-proof.sql',import.meta.url),'utf8')
  .replace(':bank',JSON.stringify(bank)).replace(':royal',JSON.stringify(royal()));
}
