// Presets use fixed, unranked rests. A separate preview action validates a
// complete course package before it can enter an unranked exercise.
import {createHmac,timingSafeEqual} from 'node:crypto'
import {apply,create,recover,uid,view} from './game.mjs'
import {hill,validate} from './import.mjs'
import {check,rest,approachFlight} from '../../src/lib/hillCountry/rules.mjs'

const lies={fairway:[0,244],rough:[24,247],sand:[22,366],pitch:[0,316],
  flat:[0,104],sloped:[0,135],tiered:[0,375],downhill:[0,385],good:[22,366],settled:[22,366]}
export function practiceCard(id,user,spot,now){
  check(typeof spot==='string')
  const s=create(id,user,'arcade',hill,0,0,now)
  const h=s.h
  h.practice=spot
  h.practiceFlight=approachFlight
  let p
  if(['1','3','10','30','100','200'].includes(spot)){
    if(+spot>=100){
      h.green=[[-12,305],[12,305],[12,400],[-12,400]]
      h.course='Practice green'
    }
    p=[h.pin[0],h.pin[1]-Number(spot)/3]
  }else if(Object.hasOwn(lies,spot))p=lies[spot]
  else check(spot==='tee')
  if(spot==='downhill')h.pin=[0,374]
  if(p){
    const quality={fairway:0,flat:0,sloped:0,pitch:0,good:0,settled:1}
    s.cards[0].ball=rest(h,p,n=>quality[spot]??n-1)
  }
  return s
}

// This unranked exercise has no persistent result. A signed snapshot travels
// with the active page, so another function instance can finish the same shot.
// Neither the normal Arcade read nor its commit action accepts a practice snapshot.
export function exercise(user,body,signingKey,now){
  const {id,op,card}=body
  const fields={
    practice:['key','spot'],preview:['key','package','tee','pin'],read:['card'],begin:['key','card','club','aim','spin','seq'],
    finish:['key','card','attempt','powerTap','accuracyTap','missed']
  }
  check(uid(user)&&uid(id)&&typeof op==='string'&&Object.hasOwn(fields,op))
  check(body.practice===true&&Buffer.isBuffer(signingKey)&&signingKey.length===32)
  check(Object.keys(body).every(k=>['id','op','game','presentationVersion','practice',...fields[op]].includes(k)))
  const mac=content=>createHmac('sha256',signingKey).update(user+':'+id+':'+hill.hash+':'+content).digest()
  let s
  if(op==='preview'){
    check(uid(body.key))
    const course=validate(body.package)
    s=create(id,user,'arcade',course,body.tee,body.pin,now)
    s.h.practice='preview'
    s.h.practiceFlight=approachFlight
  }else if(op==='practice'){
    check(uid(body.key))
    s=practiceCard(id,user,body.spot,now)
  }else{
    check(typeof card==='string'&&card.length<=240000&&card[64]==='.')
    const content=card.slice(65),sig=card.slice(0,64)
    check(/^[a-f0-9]{64}$/.test(sig)&&timingSafeEqual(mac(content),Buffer.from(sig,'hex')))
    s=JSON.parse(content)
    check(s.mode==='arcade'&&s.id===id&&s.users.length===1&&s.users[0]===user)
    recover(s,now)
    if(op!=='read'){
      const cmd={id,op}
      for(const field of fields[op])if(field!=='card'&&Object.hasOwn(body,field))cmd[field]=body[field]
      apply(s,user,cmd,now)
    }
  }
  const content=JSON.stringify(s)
  return {...view(s,user),now,card:mac(content).toString('hex')+'.'+content}
}
