import {createHash} from 'node:crypto'
import {check} from '../../src/lib/hillCountry/rules.mjs'
import {settings,windOptions,version} from '../../src/lib/frolf/course.mjs'
import {timber,selection,ledgestone,total} from '../../src/lib/frolf/rounds.mjs'
import {fieldFor} from '../../src/lib/frolf/field.mjs'
import {resolveThrow} from '../../src/lib/frolf/throws.mjs'

// The survey is supplied by the server. One immutable package is used for
// preview, adjudication, replays and every participant's scorecard.
export function rules(survey){
  const digest=createHash('sha256').update(JSON.stringify(survey)).digest('hex')
  check(digest==='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530')
  const holes=survey.map(fieldFor)
  function admit({course=timber.key,rounds=1,side='front',number,wind=0}){
    check(Number.isInteger(wind)&&windOptions[wind])
    check(course===ledgestone.key||course===timber.key)
    if(course===timber.key)check(rounds===1&&side==='front')
    const layout=course===timber.key?timber:ledgestone
    const round=selection(layout,rounds,side,layout===timber?1:number)
    return {...round,survey:layout===timber?null:digest,wind:windOptions[wind],
      bag:settings.bag,basket:settings.basket}
  }
  function field(config,index){
    const h=config.holes[index]
    check(h&&config.version===version)
    if(config.course===timber.key)return fieldFor()
    check(config.course===ledgestone.key&&config.survey===digest)
    return holes[h.number-1]
  }
  function apply(config,index,prior,input){
    const h=field(config,index)
    check(!prior||prior.number===h.number&&!prior.holed)
    const result=resolveThrow(prior?.after??h.tee,config.wind,input,h)
    return {...result,number:h.number,ordinal:index+1,seq:(prior?.seq??0)+1,
      score:(prior?.score??0)+1+(result.penalty??0),rules:version,course:config.course}
  }
  function view(id,config,index,history){
    const h=field(config,index)
    const shots=history.filter(e=>e.ordinal===index+1)
    const last=shots.at(-1)
    const scores=history.filter(e=>e.holed).map(e=>e.score)
    const totals=total(config,scores)
    return {id,rules:version,course:config.course,config,index,number:h.number,
      data:config.survey?survey[h.number-1]:null,wind:config.wind,shots,score:last?.score??0,
      done:!!last?.holed,lie:last?.after??h.tee,scores,totals}
  }
  return {admit,field,apply,view}
}
