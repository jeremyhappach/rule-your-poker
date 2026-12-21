import {mountGolf} from '/src/components/hillCountry/client.mjs'
import {guestSound} from '/preview-audio.mjs'
import {surveyScene} from './scene.mjs'

const scene=await surveyScene()
const choice=new URLSearchParams(location.search).get('tee')
const tee=/^[0-3]$/.test(choice)?Number(choice):1
const hole=Number(new URLSearchParams(location.search).get('hole'))
const nine=Number.isInteger(hole)&&hole>=1&&hole<=9
let active=hole
let card
async function request(body){
  const previous=card
  const response=await fetch(nine?'/nine':'/exercise',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(nine?{...body,hole:active}:body.op==='preview'?body:{...body,card:previous})})
  if(!response.ok)throw Error('Practice request failed')
  const result=await response.json()
  if(nine)active=result.h.number
  if(body.op!=='read'||previous===card)card=result.card
  return result
}
document.body.id='hillview'
mountGolf(document.body,{practice:true,request,sound:guestSound,storage:sessionStorage,
  study:{scene,tee,nine,exit:()=>location.assign(nine?'/front?tee='+tee:'/')},
  images:{tee:scene.poster,green:scene.poster,wide:scene.poster}})
