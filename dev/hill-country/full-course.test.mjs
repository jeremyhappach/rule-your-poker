import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID as id} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {mount,hawley,freeze,resolveHole} from '../../server/hillCountry/import.mjs'
import {compactBoard,hydrateBoard} from '../../server/hillCountry/async.mjs'
import {practiceNine} from './mount-hawley/round.mjs'
import {asyncHole,swing} from './mount-hawley/strokes.mjs'
import {opening} from './opening.mjs'
import {MOUNT,configuration,order,totals} from '../../src/lib/hillCountry/rounds.mjs'
import {clubs,legal,putter,recommend,puttResistance,powerOnly,rest,dist,project,strike} from '../../src/lib/hillCountry/rules.mjs'
import {pinchView,surveyView} from '../../src/components/hillCountry/gestures.mjs'
import {shotFrame} from '../../src/components/hillCountry/course.mjs'
import {foregroundShot,trackShot} from '../../src/components/hillCountry/tracking.mjs'

test('the downloadable geometry matches the active survey without bundling artwork or terrain',()=>{
 const file=JSON.parse(readFileSync(new URL('../../public/ptown-links/mount-hawley-geometry.json',import.meta.url),'utf8'))
 assert.equal(file.courseHash,MOUNT)
 assert.equal(file.holes.length,18)
 // JSON represents a signed zero coordinate as 0.
 const holes=JSON.parse(JSON.stringify(mount.holes))
 for(const [i,h] of holes.entries()){
   const row=file.holes[i]
   for(const key of ['number','bounds','fairway','green','sand','rough','water','relief','pins'])assert.deepEqual(row[key],h[key])
   assert.deepEqual(row.fairwayIslands,h.fairwayIslands??[])
   assert.deepEqual(row.route,h.scene.route)
   assert.deepEqual(row.paths,h.scene.paths)
   assert.deepEqual(row.decks,h.scene.decks??[h.scene.deck])
   assert.deepEqual(row.tees,h.tees.map(t=>t.at))
   assert(!row.scene&&!row.terrain)
 }
})

test('all 72 openings resolve to the exact registered card and wind',()=>{
 const sql=readFileSync(new URL('../../supabase/migrations/20261221223645_links_mount_hawley_rounds.sql',import.meta.url),'utf8')
 const templates=JSON.parse(sql.split('$data$')[1])
 assert.equal(mount.hash,MOUNT)
 assert.deepEqual(mount.holes.slice(0,9),hawley.holes)
 assert.deepEqual(mount.sources.scorecard.holes,hawley.sources.scorecard.holes)
 assert.equal(mount.holes.reduce((n,h)=>n+h.par,0),71)
 for(const [i,h] of mount.holes.entries())for(const t of h.tees.keys()){
   const template=templates[i][t]
   assert.deepEqual(template,opening(t,0,mount,i))
   assert.deepEqual(resolveHole(template.hole),freeze(mount,t,0,i))
 }
 assert.throws(()=>configuration(4))
 assert.throws(()=>configuration(0,7))
 assert.throws(()=>configuration(1,18,'forward'))
 assert.throws(()=>freeze(mount,1,0,0,configuration(1,6,'back')))
})

for(const side of ['front','back'])for(const rounds of [3,6,9,18])for(const tee of [0,1,2,3])
test('complete Practice and sealed Async · '+side+' / '+rounds+' tee '+tee,()=>{
 const cfg=configuration(tee,rounds,side),sequence=order(cfg)
 assert.deepEqual(sequence,(side==='front'?[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18]:
  [10,11,12,13,14,15,16,17,18,1,2,3,4,5,6,7,8,9]).slice(0,rounds))
 const user=id(),round=practiceNine(user),game=id()
 let time=0,par=0,total=0
 const send=({type,...args})=>round({op:type,id:game,...args},time)
 let v=send({type:'preview',...cfg,hole:sequence[0]})
 const scores=[]
 for(const [ordinal,hole] of sequence.entries()){
   assert.equal(v.h.number,hole)
   assert.deepEqual(v.prior,scores)
   assert.deepEqual(totals(v.h,v.prior),{sequence,strokes:total,delta:total-par,completed:sequence.slice(0,ordinal)})
   while(!v.me.done){
     const [start,end]=swing(v.h,v.me)
     const active=send({...start,hole})
     assert.equal(active.me.attempt.key,start.key)
     time+=end.accuracyTap??end.powerTap
     v=send({...end,hole,attempt:start.key})
     time=v.me.ready+1
   }
   assert.equal(v.phase,'complete')
   scores.push(v.me.score)
   par+=v.h.par;total+=v.me.score
   const board=compactBoard(asyncHole(cfg,game,user,ordinal+1),tee)
   assert.equal(board.h.number,hole)
   assert(!board.h.terrain)
   assert.deepEqual(hydrateBoard(board).h,v.h)
   assert.equal(board.score,board.card.shots.at(-1).score)
   assert(v.me.shots.at(-1).holed||v.me.score===8)
   if(ordinal+1<rounds)v=send({type:'next',hole})
 }
 assert.equal(scores.length,rounds)
 assert.equal(totals(v.h,v.prior,v.me.score).strokes,total)
})
test('putters have one power tap and lose speed through longer grass and sand',()=>{
 const h=freeze(mount,1,0,1)
 const b=rest(h,[9.068,385.874],()=>1)
 assert.equal(b.id,'tight')
 const chip=freeze(hawley,1,0,1)
 assert(!legal(b,chip).includes(5))
 const resistance=[]
 for(const ground of ['green','fairway','rough','sand','tee']){
   const ball={...b,ground}
   for(const club of [5,6,7]){
     assert(legal(ball,h).includes(club)&&powerOnly(h,club))
     const shot=strike(h,ball,{club,aim:40,powerTap:400},()=>0)
     assert(shot.trace.every(p=>p[3]===0))
     assert(!shot.duff)
   }
   resistance.push(puttResistance(ball,ground))
 }
 assert(resistance[0]>resistance[1]&&resistance[1]>resistance[2]&&resistance[2]>resistance[3])
 assert(dist(b.p,project(h,b,5,0,10))<dist(b.p,project(h,b,5,0,20)))
})
test('green and short fairway defaults use the shortest covering putter, including saved cards',()=>{
 const h=freeze(mount,1,0,8,configuration(1,18))
 const fringe=rest(h,[11.7313,168.0505],()=>0)
 assert.equal(fringe.ground,'fairway')
 assert.equal(Math.round(dist(fringe.p,h.pin)*3),25)
 assert.equal(recommend(h,fringe),5)
 for(const [ft,club] of [[1,5],[21,5],[29.9,5],[30,5],[30.1,6],[99.9,6],[100,6],[100.1,7],[200,7],[205,7]]){
   const p=[h.pin[0],h.pin[1]-ft/3]
   const b={p,ground:'green',range:[100,100]}
   assert.equal(recommend(h,b),club)
   assert.equal(recommend({...h,putting:undefined},{p,ground:'green',mul:100}),club)
   if(ft<36)assert.equal(recommend(h,{...b,ground:'fairway'}),club)
 }
})
test('all 72 tee defaults match the nearest listed yardage and leave manual choices available',()=>{
 const parThrees=[]
 for(let i=0;i<18;i++)for(let tee=0;tee<4;tee++){
   const h=freeze(mount,tee,0,i,configuration(tee,18))
   const b=rest(h,h.tee.at,()=>0,true),k=recommend(h,b)
   const allowed=legal(b,h)
   const yards=mount.sources.scorecard.holes[i].yards[h.tee.name.toLowerCase()]
   assert.equal(h.tee.yards,yards)
   assert(allowed.includes(k)&&!putter(k))
   const gap=n=>Math.abs(clubs[n][1]-yards)
   for(const n of allowed)if(!putter(n)&&!(h.par===3&&n===0))assert(gap(k)<=gap(n))
   if(h.par===3){
     assert(k!==0&&allowed.includes(0))
     if(tee===1)parThrees.push([h.number,clubs[k][0]])
   }
 }
 assert.deepEqual(parThrees,[[7,'7 Wood'],[9,'8 Iron'],[11,'9 Iron'],[13,'7 Iron'],[17,'7 Iron']])
})

test('the survey keeps the focal point through 1x and can pan at any scale',()=>{
 const initial={scale:1,x:0,y:0},a={x:158,y:208,distance:100}
 const step=(v,b,c)=>surveyView(v,b,c,390,580)
 const up=step(initial,a,{...a,distance:300})
 const down=step(up,{...a,distance:300},{...a,distance:60})
 assert(Math.abs(down.scale-.6)<1e-9)
 for(const v of [initial,up,down]){
   assert(Math.abs(a.x*v.scale+v.x-a.x)<1e-8&&Math.abs(a.y*v.scale+v.y-a.y)<1e-8)
   const moved=step(v,a,{...a,x:a.x+40,y:a.y-45})
   assert.equal(moved.x,v.x+40)
   assert.equal(moved.y,v.y-45)
 }
})

test('reversing at either zoom limit responds without a dead zone',()=>{
 let v={scale:1,x:0,y:0}
 for(const [a,b,k] of [[20,160,4],[160,240,4],[240,180,3],[180,30,1],[30,15,1],[15,30,2]]){
   v=pinchView(v,{distance:a,x:180,y:300},{distance:b,x:180,y:300},390,600)
   assert.equal(v.scale,k)
 }
})

test('a pinch can pass through 1x and frame the ball, pin and full wedge in either orientation',()=>{
 const h=freeze(mount,1,0,0,configuration())
 const b=rest(h,[-2.5476,307.9186],()=>0)
 const az=Math.atan2(h.pin[0]-b.p[0],h.pin[1]-b.p[1])
 const end=project(h,b,17,az*180/Math.PI)
 assert(Math.abs(dist(b.p,h.pin)-20)<.01&&dist(b.p,end)>65)
 for(const [w,H] of [[390,580],[557,270]]){
   const points=[b.p,h.pin,end]
   const frame=shotFrame(points,az,w,H,w>H)
   const v=pinchView({scale:2,x:-50,y:-100},{distance:160,x:100,y:100},{distance:36,x:100,y:100},w,H,.35)
   assert(v.scale<.5&&v.x===0&&v.y===0)
   for(const p of points){
     const [x,y]=frame.trans(p,Math.sqrt(v.scale))
     assert(x>w*.15&&x<w*.85&&y>H*.22&&y<H*.9)
   }
   assert(pinchView(v,{distance:36,x:100,y:100},{distance:160,x:100,y:100},w,H,.35).scale>1)
 }
})

test('longer foreground carry and rollout use the original trace, contact and result',()=>{
 const h=freeze(mount,1,0,0,configuration())
 const b=rest(h,h.tee.at,()=>0,true)
 const e=strike(h,b,{club:0,aim:0,powerTap:h.meterMs,accuracyTap:1.88*h.meterMs},()=>0)
 const original=structuredClone(e)
 const movie=foregroundShot(e,true)
 const touchdown=event=>event.trace.find(q=>q[0]>e.contactMs&&q[3]===0)[0]
 assert(!e.duff&&!e.hitTree&&touchdown(movie)>touchdown(e))
 assert(movie.ms-touchdown(movie)>e.ms-touchdown(e))
 assert.deepEqual(movie.trace.map(p=>p.slice(1)),e.trace.map(p=>p.slice(1)))
 assert.equal(movie.contactMs,e.contactMs)
 assert.deepEqual(trackShot(movie,movie.ms).p,trackShot(e,e.ms).p)
 assert.deepEqual(e,original)
 assert.equal(foregroundShot(e),e)
 const putt={...e,club:5}
 assert.equal(foregroundShot(putt,true),putt)
})
