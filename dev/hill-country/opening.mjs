import {create,apply} from '../../server/hillCountry/game.mjs'
import {hill,reference} from '../../server/hillCountry/import.mjs'
import {recoveryPlan} from '../../server/hillCountry/matches.mjs'
import {randomUUID as id} from 'node:crypto'

// Export only the rule engine's public opening lie and no-input timeline.
// SQL binds the actual players, dealer game and clock at consent.
export function opening(tee=0,pin=0,course=hill,index=0){
 const s=create(id(),id(),'live',course,tee,pin,0,index)
 apply(s,id(),{op:'accept',id:s.id,key:id(),join:s.invite},0)
 s.receipts={}
 const strip=({id,users,h,...state})=>state
 const hole=s.h.frontNine||s.h.surveyed?reference(s.h,tee):s.h
 return {hole,initial:strip(s),plan:recoveryPlan(s).map(({at,state})=>({at,state:strip(state)}))}
}
