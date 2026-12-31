import {throwStyles,profile,FOUR_FLIGHT} from '../../lib/frolf/discs.mjs'
import {ADJUSTABLE_LOFT} from '../../lib/frolf/identity.mjs'
import {simulate} from '../../lib/frolf/flight.mjs'

export const scenes={
  fairway:'Flat grass',tree:'Clear a 45 ft tree',turn:'Tomahawk turnover',skip:'Low skip',
  uphill:'Uphill · 7%',downhill:'Downhill · 7%',side:'Side slope · 8%',rough:'Deep rough',
  stability:'Roller stability',trunk:'Trunk collision',bush:'Bush collision',rock:'Rock collision'
}
export const colors=['#65e4ff','#ffac75','#ffe16a','#b3ff8a']

// Comparison shots are ordinary simulator results. This isolated field has
// no reachable basket, penalties, reservations, score or persistent state.
export function comparison(scene,disc,power,wind=[0,0],version=FOUR_FLIGHT){
  const longitudinal=scene==='uphill'?7:scene==='downhill'?-7:0
  const cross=scene==='side'?8:0
  const field={...profile('medium',version),loft:ADJUSTABLE_LOFT,pin:[0,400],
    height:(x,y)=>(x*cross+y*longitudinal)/100,slope:()=>[cross,longitudinal],
    bounds:[[-500,-500],[500,-500],[500,500],[-500,500]],rough:()=>scene==='rough',
    trees:[],rocks:[]}
  if(scene==='tree'){
    field.trees=[[0,32,.85,15]]
    // Solid crown on the practice range. Test the full disc against it.
    field.foliage=()=>{
      let struck=false
      return (x,y,z,dx,dy,dz,r)=>{
        if(!struck&&Math.hypot(x/(10+r),(y-32)/(10+r),(z-10)/(5+r))<=1){
          struck=true
          return {fraction:0,part:'crown',treeId:'range'}
        }
      }
    }
  }
  if(scene==='trunk')field.trees=[[3.47,42,.83,16]]
  if(scene==='bush')field.trees=[[3.47,42,1.9,2.1]]
  if(scene==='rock')field.rocks=[[3.47,42,1.3,1.1]]
  const compare=scene==='stability'
  const choices=compare?['roadrunner','xclone']:throwStyles(field)
  const shots=choices.map((choice,index)=>{
    const style=compare?'roller':choice
    const low=scene==='skip'&&style==='tomahawk'
    const shot=simulate([0,0],wind,{disc:compare?choice:disc,style,power,
      angle:low?18:0,loft:low?-12:0,aim:0},undefined,field)
    const label=compare?['Roadrunner','X-Clone'][index]:style[0].toUpperCase()+style.slice(1)
    return {...shot,label,color:colors[compare?index+2:index]}
  })
  return {field,shots}
}
