import {referenceFeet} from './flightPreview.mjs'
import {rollerFlight} from '../../lib/frolf/discs.mjs'
import {simulate} from '../../lib/frolf/flight.mjs'
import {dist,feet} from '../../lib/frolf/course.mjs'

// A centered, clean roll follows the actual terrain without incidental kicks.
// This public preview never consumes the private draw for a scored release.
export function forecast(lie,wind,input,field){
  const roller=input.style==='roller'&&rollerFlight(field)
  const shot=simulate(lie,wind,input,undefined,field,roller?()=>.5:undefined)
  return roller?{...shot,optimal:'Optimal '+referenceFeet(input.disc,1,field,input.style)+' ft'}:shot
}

// Event positions precede subsequent kicks, skips, slides and any OB relief.
// A rising landing is measured at contact, not from the basket's elevation.
export function contactHint(shot,field){
  const {events,before,hazard}=shot
  const contact=events.find(e=>['tree','rock','wall','roof','post','beam','bench','foundation','edge','metal','chains'].includes(e.kind))??events[0]
  if(!contact)return ''
  const {kind,p}=contact
  const at=feet(dist(before,p))+' ft'
  const guard=kind==='tree'&&field.bush?.columns.some(([x,y,r])=>Math.hypot(x-p[0],y-p[1])<r+.15)
  const names={post:'Post',beam:'Beam',bench:'Bench',foundation:'Foundation',rock:'Rock',wall:'Passage wall',roof:'Passage roof',tree:guard?'Bush':'Tree',edge:'Boundary',metal:'Basket metal',chains:'Chains'}
  if(names[kind])return names[kind]+' at '+at+(hazard?' · OB +1':'')
  if(hazard)return ({road:'Road',path:'Path',creek:'Creek'})[hazard]+' OB +1'
  const rise=3*(field.height(...p)-field.height(...before))
  const what=kind==='skip'?'Skip':kind==='roll'?'Roll':'Landing'
  return (rise>=1?'Uphill '+what.toLowerCase():what)+' at '+at
}
