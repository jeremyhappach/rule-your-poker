// LAN-only shot lab. The private server owns each disposable card. Practice
// actions have no connection to the hosted RPC, database scores or real rounds.
import {randomUUID} from 'node:crypto'
import {view,apply,recover} from '../../server/hillCountry/game.mjs'
import {practiceCard} from '../../server/hillCountry/practice.mjs'
import {check} from '../../src/lib/hillCountry/rules.mjs'

const cards=new Map()
function start(who,spot){
  const s=practiceCard(randomUUID(),who,spot,Date.now())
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
