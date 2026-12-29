import {golfTitle,COYOTE,OLMOS,PEORIA,areaCourse,order} from '../../lib/hillCountry/rounds.mjs'
const ink=['','M3 7 L8 3 7 22','M2 7 Q5 0 10 4 Q15 8 3 21 L12 22','M2 4 Q13 0 11 8 L6 12 Q15 11 11 19 Q7 25 1 20','M9 2 L2 15 13 14 M10 4 L9 23','M12 3 L4 3 3 12 Q13 7 12 17 Q10 25 2 20','M11 3 Q3 5 2 16 Q2 25 10 21 Q16 15 9 13 Q5 12 3 16','M1 4 L13 3 Q8 12 6 23','M7 12 Q-1 5 6 3 Q16 1 11 9 L4 15 Q-1 22 8 22 Q17 21 7 12Z']
const signed=n=>n===0?'E':n>0?'+'+n:String(n)
export function paper(parent,h,scores,peers,start=0){
 const holes=order(h.round).slice(start).map(n=>h.scorecard[n-1])
 const element=(el,tag,text='')=>{
   const node=document.createElement(tag)
   node.textContent=text;el.append(node);return node
 }
 const card=element(parent,'section')
 card.className='links-paper'
 const complete=holes.slice(0,scores.length)
 const sum=values=>values.reduce((n,x)=>n+x,0)
 const par=sum(complete.map(c=>c.par)),total=sum(scores)
 const title=element(card,'header')
 element(title,'b',golfTitle(h.hash))
 element(title,'span',h.tee.name+' · '+holes.length+' holes')
 for(let offset=0;offset<holes.length;offset+=9){
   const slice=holes.slice(offset,offset+9)
   const table=element(card,'table')
   const row=(label,values,subtotal,write=false)=>{
     const tr=element(table,'tr')
     element(tr,'th',label)
     slice.forEach((_,i)=>{
       const value=values[i],cell=element(tr,'td',value??'')
       if(!write||!ink[value])return
       cell.setAttribute('aria-label',String(value))
       cell.innerHTML='<svg viewBox="0 0 16 26" aria-hidden="true"><path pathLength="1" d="'+ink[value]+'"/></svg>'
       if(offset+i===scores.length-1)cell.className='write'
     })
     element(tr,'th',subtotal)
   }
   const yards=slice.map(x=>x.yards[h.tee.name.toLowerCase()])
   row('Hole',slice.map(x=>x.number),slice[0].number===10?'IN':'OUT')
   row('Par',slice.map(x=>x.par),sum(slice.map(x=>x.par)))
   row('Yds',yards,sum(yards))
   if(h.hash===PEORIA||h.hash===COYOTE||h.hash===OLMOS||areaCourse(h.hash))row('Hcp',slice.map(x=>x.handicap.men),'')
   const mine=scores.slice(offset,offset+9)
   row('You',mine,mine.length?sum(mine):'–',true)
   if(peers){
     const other=peers.slice(offset,offset+9)
     row('Opp',other,other.length?sum(other):'–')
   }
 }
 const foot=element(card,'footer')
 element(foot,'b','Round '+signed(total-par))
 element(foot,'span',scores.length+' of '+holes.length+' played')
 return card
}
