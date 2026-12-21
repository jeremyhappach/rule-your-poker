import {mountGolf} from '/src/components/hillCountry/client.mjs'
import {guestSound} from '/preview-audio.mjs'
import {surveyScene} from './scene.mjs'

const scene=await surveyScene()
const choice=new URLSearchParams(location.search).get('tee')
const tee=/^[0-3]$/.test(choice)?Number(choice):1
let card
async function request(body){
  const previous=card
  const response=await fetch('/exercise',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body.op==='preview'?body:{...body,card:previous})})
  if(!response.ok)throw Error('Practice request failed')
  const result=await response.json()
  if(body.op!=='read'||previous===card)card=result.card
  return result
}
document.body.id='hillview'
mountGolf(document.body,{practice:true,request,sound:guestSound,storage:sessionStorage,
  study:{scene,tee,exit:()=>location.assign('/')},
  images:{tee:scene.poster,green:scene.poster,wide:scene.poster}})
