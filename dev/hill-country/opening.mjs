import {create,apply} from '../../server/hillCountry/game.mjs'
import {hill} from '../../server/hillCountry/import.mjs'
import {recoveryPlan} from '../../server/hillCountry/matches.mjs'
import {randomUUID as id} from 'node:crypto'

// Export only the rule engine's public opening lie and no-input timeline.
// SQL binds the actual players, dealer game and clock at consent.
export function opening(tee=0,pin=0){
 const s=create(id(),id(),'live',hill,tee,pin,0)
 apply(s,id(),{op:'accept',id:s.id,key:id(),join:s.invite},0)
 s.receipts={}
 const strip=({id,users,h,...state})=>state
 return {hole:s.h,initial:strip(s),plan:recoveryPlan(s).map(({at,state})=>({at,state:strip(state)}))}
}
