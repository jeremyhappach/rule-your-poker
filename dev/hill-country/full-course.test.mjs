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
import {legal,puttResistance,powerOnly,rest,dist,project,strike} from '../../src/lib/hillCountry/rules.mjs'
import {pinchView} from '../../src/components/hillCountry/gestures.mjs'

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
test('reversing at either zoom limit responds without a dead zone',()=>{
 let v={scale:1,x:0,y:0}
 for(const [a,b,k] of [[20,160,4],[160,240,4],[240,180,3],[180,30,1],[30,15,1],[15,30,2]]){
   v=pinchView(v,{distance:a,x:180,y:300},{distance:b,x:180,y:300},390,600)
   assert.equal(v.scale,k)
 }
})
