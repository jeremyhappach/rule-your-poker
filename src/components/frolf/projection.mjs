import {dist,feet} from '../../lib/frolf/course.mjs'

// Event positions precede subsequent kicks, skips, slides and any OB relief.
// A rising landing is measured at contact, not from the basket's elevation.
export function contactHint(shot,field){
  const {events,before,hazard}=shot
  const contact=events.find(e=>['tree','edge','metal','chains'].includes(e.kind))??events[0]
  if(!contact)return ''
  const {kind,p}=contact
  const at=feet(dist(before,p))+' ft'
  const names={tree:'Tree',edge:'Boundary',metal:'Basket metal',chains:'Chains'}
  if(names[kind])return names[kind]+' at '+at+(hazard?' · OB +1':'')
  if(hazard)return ({road:'Road',path:'Path',creek:'Creek'})[hazard]+' OB +1'
  const rise=3*(field.height(...p)-field.height(...before))
  const what=kind==='skip'?'Skip':kind==='roll'?'Roll':'Landing'
  return (rise>=1?'Uphill '+what.toLowerCase():what)+' at '+at
}
