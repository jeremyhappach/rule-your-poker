// LAN-only shot lab. The private server owns each disposable card. Practice
// actions have no connection to the hosted RPC, database scores or real rounds.
import {randomUUID} from 'node:crypto'
import {create,view,apply,recover} from '../../server/hillCountry/game.mjs'
import {hill} from '../../server/hillCountry/import.mjs'
import {rest,check} from '../../src/lib/hillCountry/rules.mjs'

const lies={fairway:[0,244],rough:[24,247],sand:[22,366],pitch:[0,347]}
const cards=new Map()
function start(who,spot){
  const s=create(randomUUID(),who,'arcade',hill,0,0,Date.now())
  const h=s.h
  let p
  if(['1','3','10','30','100','200'].includes(spot)){
    if(+spot>=100){
      h.green=[[-12,305],[12,305],[12,400],[-12,400]]
      h.course='Practice green'
    }
    p=[h.pin[0],h.pin[1]-Number(spot)/3]
  }else if(Object.hasOwn(lies,spot))p=lies[spot]
  else check(spot==='tee')
  if(p)s.cards[0].ball=rest(h,p,n=>n-1)
  cards.set(who,s)
  return s
}
export function practice(user,cmd){
  const s=cmd.op==='practice'?start(user,cmd.spot):cards.get(user)
  check(s&&(cmd.op==='practice'||s.id===cmd.id))
  recover(s,Date.now())
  if(cmd.op!=='practice'&&cmd.op!=='read'){
    check(cmd.op==='begin'||cmd.op==='finish')
    apply(s,user,cmd,Date.now())
  }
  return {...view(s,user),board:[]}
}
