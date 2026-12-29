// Single-deck, points-only Jacks or Better. Only the server sees the draw pile.
// Multipliers include the stake, with a flat royal payout at any wager.
export const payouts=[
 ['No win',0],['Jacks or better',1],['Two pair',2],['Three of a kind',3],
 ['Straight',4],['Flush',6],['Full house',9],['Four of a kind',25],
 ['Straight flush',50],['Royal flush',250]
];
const ranks=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
export function evaluate(cards){
 const values=cards.map(c=>ranks.indexOf(c.rank)).sort((a,b)=>a-b);
 const groups=values.map(v=>values.filter(n=>n===v).length);
 const flush=cards.every(c=>c.suit===cards[0].suit);
 const straight=new Set(values).size===5&&
  (values[4]-values[0]===4||values.join(',')==='0,1,2,3,12');
 if(flush&&straight)return values[0]===8?9:8;
 if(groups.includes(4))return 7;
 if(groups.includes(3)&&groups.includes(2))return 6;
 if(flush)return 5;
 if(straight)return 4;
 if(groups.includes(3))return 3;
 if(groups.filter(n=>n===2).length===4)return 2;
 return Number(groups.some((n,i)=>n===2&&values[i]>=9));
}
export function createPoker(balance){
 return {game:'jacks',phase:'betting',balance,deals:0,events:[],cards:[],shoe:[],
  lastMessage:'',lastNet:0,wait:0,actionDelay:0};
}
export function pokerAction(c,intent,shuffle){
 if(intent.type==='leave'&&['betting','settled'].includes(c.phase)){
  c.phase='closed';return true;
 }
 if(intent.type==='again'&&c.phase==='settled'){
  c.phase='betting';c.cards=[];return true;
 }
 if(intent.type==='deal'&&c.phase==='betting'&&c.deals<3){
  const stake=Math.round(intent.wager*100);
  if(!Number.isSafeInteger(stake)||stake<1||stake/100!==intent.wager||intent.wager>c.balance)return false;
  const deck=shuffle?.(1);
  if(!deck||deck.length!==52)throw Error('arcade:server_deck_required');
  c.deals++;c.stake=stake/100;c.balance=(Math.round(c.balance*100)-stake)/100;
  c.cards=deck.slice(0,5);c.shoe=deck.slice(5);c.phase='playing';c.events.push({type:'card'});
  return true;
 }
 if(intent.type!=='draw'||c.phase!=='playing'||!Number.isInteger(intent.holds)||intent.holds<0||intent.holds>31)return false;
 c.cards=c.cards.map((card,i)=>intent.holds&(1<<i)?card:c.shoe.shift());
 c.shoe=[];c.category=evaluate(c.cards);
 const [label,multiplier]=payouts[c.category],stake=Math.round(c.stake*100);
 c.lastMessage=label;c.lastNet=(multiplier-1)*stake/100;
 c.balance=(Math.round(c.balance*100)+stake*multiplier)/100;
 c.events.push({type:multiplier>1?'win':'card'});
 c.phase=c.deals===3||!c.balance?'payout':'settled';
 if(c.phase==='payout')c.wait=3;
 return true;
}
