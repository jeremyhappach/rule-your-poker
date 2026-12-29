import {BRADLEY} from '../frolf/identity.mjs'
import {bearing,isTerrainFlight} from './rules.mjs'
export const MOUNT='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361'
export const PEORIA='3c3b132c23cf66eabe63f81966346355b919f3fa9b42882496f33c9b6e5679e8'
export const COYOTE='931653a4868b76ebe10e54000d904da688da831a0ba1d22c55939a5cc200f3fd'
export const OLMOS='8240f5232dd2242715d136ef520e39b424c21f6e52d55b96c238c5fd8d52be2a'
// The lobby needs only the par sequence. Fetch the full survey on selection.
export const peoriaArea=[
  {id:'donovan',title:'Donovan 2014',tee:'Blue',pars:'453444444444434543',hash:'461398b6d3a74a55b7efd0a20d22d741b7f529a34c118e73feaa1ab77d07f665'},
  {id:'madison',title:'Madison',tee:'Blue',pars:'454344344444344434',hash:'103eca35614b2c64fe780096250d524bfb629fecff7b79c85572621210714bb2'},
  {id:'kellogg',title:'Kellogg',tee:'Blue',pars:'454354434453444354',hash:'cfdf58d816c501c498d44b6e52a1eb41a585e9e4f5fdacf864b9880cb8d2766b'},
  {id:'weaverridge',title:'WeaverRidge',tee:'Gold',pars:'545344434453444435',hash:'ee5534710636db190d2d00a9ec9cd562ef3995a6453225935acc4f6d508b1616'}
]
export const areaCourse=hash=>peoriaArea.find(course=>course.hash===hash)
export const isGolfRound=hash=>!!areaCourse(hash)||hash===OLMOS||hash===MOUNT||hash===PEORIA||hash===COYOTE
export const golfTitle=hash=>areaCourse(hash)?.title??(hash===OLMOS?'Olmos Basin':hash===COYOTE?'Coyote Creek':hash===PEORIA?'Peoria CC':'Mt. Hawley')
export const tees=['Black','White','Gold','Red']
export const golfTees=hash=>areaCourse(hash)?[areaCourse(hash).tee]:hash===OLMOS?['Blue']:hash===COYOTE?['Black','Blue','White','Gold','Black-Blue']:hash===PEORIA?['Gold','Blue','Chairman','Green']:tees
export const lengths=[3,6,9,18]
export function order({rounds,side}){
  if(!lengths.includes(rounds)||!['front','back'].includes(side))throw Error('Invalid round')
  return Array.from({length:rounds},(_,i)=>(i+(side==='back'?9:0))%18+1)
}
// Replays and receipts stay keyed by ordinal. Only the display label wraps.
export function holeNumber(config,ordinal){
  return isGolfRound(config?.course)||config?.course===BRADLEY?order(config)[Math.min(config.rounds,ordinal)-1]??ordinal:ordinal
}
export function configuration(tee=1,rounds=9,side='front',course=MOUNT){
  if(!isGolfRound(course))throw Error('Invalid course')
  order({rounds,side})
  if(!Number.isInteger(tee)||!golfTees(course)[tee])throw Error('Invalid tee')
  return {version:'ptown-golf/1',course,tee,pin:0,rounds,side}
}
// Each survey's +Y axis follows the whole hole. Its compass observation
// follows only the first route segment, which can differ on doglegs.
export function localWind(scene,mph,heading){
  const northOffset=scene.compass-bearing(scene.route[0],scene.route[1])
  const a=(heading-northOffset)*Math.PI/180
  return [Math.sin(a)*mph,Math.cos(a)*mph]
}

// One prevailing breeze per round. Smooth neighboring samples so a change
// of hole can shift the breeze without drawing a completely new weather system.
export function roundWind(flight,ordinal){
  if(!isTerrainFlight(flight?.version)||!/^([\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12})$/i.test(flight.seed))
    throw Error('Invalid flight settings')
  let state=0
  for(const c of flight.seed)state=(Math.imul(31,state)+c.charCodeAt(0))>>>0
  function sample(){
    state=(Math.imul(1664525,state)+1013904223)>>>0
    return state/4294967296
  }
  const base=3+6*(sample()+sample()),direction=360*sample()
  let speed=0,shift=0
  for(let i=0;i<=ordinal;i++){
    speed=speed*.55+4*(sample()-.5)
    shift=shift*.55+42*(sample()-.5)
  }
  return {mph:Math.max(1,Math.round(base+speed)),heading:(direction+shift+360)%360}
}
export function roundCard(course,tee,number,settings){
  const {rounds,side}=settings
  const item=course.holes[number-1]
  const ordinal=order(settings).indexOf(number)
  if(ordinal<0||!isGolfRound(course.hash)||!item?.tees[tee])throw Error('Unknown round')
  const round={rounds,side}
  let wind=course.wind
  if(Object.hasOwn(settings,'flight')){
    const {mph,heading}=roundWind(settings.flight,ordinal)
    wind=localWind(item.scene,mph,heading)
    round.flight=settings.flight
  }
  return {...item,course:course.name,courseId:course.id,hash:course.hash,theme:course.theme,
    version:course.version,rules:course.rules,accuracy:'return/2',surveyed:true,round,
    tee:item.tees[tee],pin:item.pins[0],wind,meterMs:course.meterMs,scorecard:course.sources.scorecard.holes}
}
export function totals(h,prior=[],score=0){
  const sequence=h.round?order(h.round):h.scorecard.map(c=>c.number)
  const start=sequence.indexOf(h.number)-prior.length
  const completed=sequence.slice(start,start+prior.length)
  const strokes=prior.reduce((a,b)=>a+b,0)
  const par=completed.reduce((a,n)=>a+h.scorecard[n-1].par,0)
  return {sequence,strokes:strokes+score,delta:strokes-par,completed}
}
