import {readFileSync} from 'node:fs'
import {historicHoles} from '../../src/lib/frolf/historic.mjs'
import {lowerHoles} from '../../src/lib/frolf/lower/model.mjs'
import {LOWER_HASH,LOWER_855,LOWER_910,LOWER_910_HASH,CLASSIC_HASH,OPEN_FAIRWAYS,ADJUSTABLE_LOFT,BRADLEY,FIXED_PUTT,PARK_WOODS} from '../../src/lib/frolf/identity.mjs'
import {createHash} from 'node:crypto'
import {check} from '../../src/lib/hillCountry/rules.mjs'
import {settings,windOptions,version} from '../../src/lib/frolf/course.mjs'
import {classic,lower,lower910,timber,selection,ledgestone,total} from '../../src/lib/frolf/rounds.mjs'
import {fieldFor,withRoundRules} from '../../src/lib/frolf/field.mjs'
import {catalog,SHOT_MODES,profile,validBag,modern} from '../../src/lib/frolf/discs.mjs'
import {resolveThrow} from '../../src/lib/frolf/throws.mjs'

const historical=JSON.parse(readFileSync(new URL('../../src/lib/hillCountry/bradley-1998.json',import.meta.url)))
check(createHash('sha256').update(JSON.stringify(historical)).digest('hex')===CLASSIC_HASH,'Bradley 1998 revision changed')
export const park98=historicHoles(historical)
export const fields98=park98.map(fieldFor)

// Decode only when a round actually uses this revision. Reuse immutable
// base fields across requests, never a participant's bag or flight profile.
const surveys=new Map([
  [LOWER_855,{hash:LOWER_HASH,version:855,fields:new Map()}],
  [LOWER_910,{hash:LOWER_910_HASH,version:910,fields:new Map()}]
])
function lowerSurvey(woods){
  const entry=surveys.get(woods)
  check(entry,'Unknown Lower Bradley revision')
  if(!entry.data){
    const payload=JSON.parse(readFileSync(new URL('../../src/lib/hillCountry/lower-'+entry.version+'.json',import.meta.url)))
    check(createHash('sha256').update(JSON.stringify(payload)).digest('hex')===entry.hash,'Lower Bradley revision changed')
    entry.data=lowerHoles(payload)
  }
  return entry
}
export function lowerBase(index,woods=LOWER_855){
  const {fields,data}=lowerSurvey(woods)
  check(data[index],'Unknown Lower Bradley hole')
  if(!fields.has(index))fields.set(index,fieldFor(data[index]))
  return fields.get(index)
}

// The survey is supplied by the server. One immutable package is used for
// preview, adjudication, replays and every participant's scorecard.
export function rules(survey){
  const digest=createHash('sha256').update(JSON.stringify(survey)).digest('hex')
  check(digest===BRADLEY)
  const holes=survey.map(fieldFor)
  function admit({course=timber.key,rounds=1,side='front',number,wind=0,difficulty}){
    check(Number.isInteger(wind)&&windOptions[wind])
    const layout=[lower910,lower,classic,ledgestone,timber].find(item=>item.key===course)
    check(layout)
    if(course===timber.key)check(rounds===1&&side==='front')
    const round=selection(layout,rounds,side,layout===timber?1:number)
    const flight=difficulty===undefined?{}:profile(difficulty,SHOT_MODES)
    const woods=layout===lower910?LOWER_910:layout===lower?LOWER_855:layout===classic?OPEN_FAIRWAYS:PARK_WOODS
    return {...round,...flight,putt:FIXED_PUTT,loft:ADJUSTABLE_LOFT,...(layout===timber?{}:{woods}),
      survey:layout===timber?null:surveys.get(woods)?.hash??(layout===classic?CLASSIC_HASH:digest),wind:windOptions[wind],
      bag:difficulty===undefined?settings.bag:catalog(flight),basket:settings.basket}
  }
  function field(config,index){
    const h=config.holes[index]
    check(h&&config.version===version)
    if(config.course===timber.key)return withRoundRules(fieldFor(),config)
    if(config.course===lower.key||config.course===lower910.key){
      const woods=config.course===lower.key?LOWER_855:LOWER_910
      check(config.survey===surveys.get(woods).hash&&config.woods===woods)
      return withRoundRules(lowerBase(h.number-1,woods),config)
    }
    if(config.course===classic.key){
      check(config.survey===CLASSIC_HASH)
      return withRoundRules(fields98[h.number-1],config)
    }
    check(config.course===ledgestone.key&&config.survey===digest)
    return withRoundRules(holes[h.number-1],config)
  }
  function apply(config,index,prior,input){
    const h=field(config,index)
    check(!prior||prior.number===h.number&&!prior.holed)
    const {bag,...taps}=input
    if(modern(h))check(validBag(bag,h)&&bag.includes(taps.disc)&&(!config.chosen||config.chosen.every((id,i)=>bag[i]===id)))
    else check(bag===undefined)
    const result=resolveThrow(prior?.after??h.tee,config.wind,taps,h)
    return {...result,input,number:h.number,ordinal:index+1,seq:(prior?.seq??0)+1,
      score:(prior?.score??0)+1+(result.penalty??0),rules:version,course:config.course}
  }
  function view(id,config,index,history){
    const h=field(config,index)
    const shots=history.filter(e=>e.ordinal===index+1)
    const last=shots.at(-1)
    const scores=history.filter(e=>e.holed).map(e=>e.score)
    const totals=total(config,scores)
    const chosen=history[0]?.input?.bag
    return {id,rules:version,course:config.course,config:chosen?{...config,chosen}:config,index,number:h.number,
      data:surveys.has(config.woods)?lowerSurvey(config.woods).data[h.number-1]:config.survey===CLASSIC_HASH?park98[h.number-1]:config.survey?survey[h.number-1]:null,wind:config.wind,shots,score:last?.score??0,
      done:!!last?.holed,lie:last?.after??h.tee,scores,totals}
  }
  return {admit,field,apply,view}
}
