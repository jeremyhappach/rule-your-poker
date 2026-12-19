export function asyncExposure(lineup:readonly {game:string;stake:string|number}[]){
  return lineup.reduce((sum,c)=>sum+(Number(c.stake)||0)*(c.game==='backgammon'?3:1),0);
}

/** The signed outcome is authoritative, including a one-stake forfeit. */
export function backgammonOutcome(stake:number,delta:number|undefined,reason?:string) {
  if(!Number.isFinite(delta)||!stake)return 'Result unavailable';
  const amount=Math.abs(delta!);
  const label=reason==='timeout_forfeit'?'Timeout':({1:'Single',2:'Gammon',3:'Backgammon'})[amount/stake];
  return label?label+' · $'+amount:'Result unavailable';
}
