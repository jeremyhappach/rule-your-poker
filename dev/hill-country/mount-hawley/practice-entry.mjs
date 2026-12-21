import {mountGolf} from '/src/components/hillCountry/client.mjs'
import {guestSound} from '/preview-audio.mjs'
import {surveyScene} from './scene.mjs'
import {MOUNT,order,roundCard} from '/src/lib/hillCountry/rounds.mjs'
import {rest} from '/src/lib/hillCountry/rules.mjs'

const scene=await surveyScene()
const choice=new URLSearchParams(location.search).get('tee')
const tee=/^[0-3]$/.test(choice)?Number(choice):1
const hole=Number(new URLSearchParams(location.search).get('hole'))
const club=location.pathname==='/club'
const examples=location.pathname==='/examples'
const nine=Number.isInteger(hole)&&hole>=1&&hole<=18
const params=new URLSearchParams(location.search)
const rounds=Number(params.get('rounds')||9),side=params.get('side')||(hole>9?'back':'front')
let active=hole
let card
async function request(body){
  if(club){
    if(body.op==='lobby')return {now:Date.now(),games:[],courses:[{hash:MOUNT}]}
    if(body.op==='create'){
      location.assign('/play?hole='+order(body)[0]+'&tee='+body.tee+'&rounds='+body.rounds+'&side='+body.side)
      return new Promise(()=>{})
    }
  }
  if(examples){
    if(body.op!=='preview')throw Error('Visual study only')
    const pack=await (await fetch('/course.json')).json()
    const h=roundCard(pack,tee,hole,{rounds,side})
    const p=params.get('p').split(',').map(Number)
    const ball=rest(h,p,()=>Number(params.get('lie')||0))
    return {id:body.id,h,now:Date.now(),mode:'arcade',phase:'play',me:{score:hole===2?2:1,shots:[],ball},prior:hole===2?[4]:[4,5,4,4]}
  }
  const previous=card
  const response=await fetch(nine?'/nine':'/exercise',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(nine?{...body,hole:active, ...body.op==='preview'?{side,rounds}:{}}:body.op==='preview'?body:{...body,card:previous})})
  if(!response.ok)throw Error('Practice request failed')
  const result=await response.json()
  if(nine)active=result.h.number
  if(body.op!=='read'||previous===card)card=result.card
  return result
}
document.body.id='hillview'
mountGolf(document.body,{practice:!club,request,sound:guestSound,storage:sessionStorage,
  study:{scene,tee,nine,exit:()=>location.assign(nine?'/club':'/')},
  images:{tee:scene.poster,green:scene.poster,wide:scene.poster}})
