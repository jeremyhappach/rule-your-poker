import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID as id} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {opening} from './opening.mjs'
import {hill,freeze} from '../../server/hillCountry/import.mjs'
import {linksStep} from '../../server/hillCountry/async.mjs'
import {puttRead,windRead} from '../../src/components/hillCountry/contours.mjs'
import {rest,legal,putter,strike} from '../../src/lib/hillCountry/rules.mjs'

test('both tee snapshots come from the reducer and include the same wind as sealed Async',()=>{
 const sql=readFileSync('supabase/migrations/20261221153932_links_live_table.sql','utf8')
 const gold=JSON.parse(sql.split('$opening$')[1]),white=JSON.parse(sql.split('$white$')[1])
 assert.deepEqual(gold,opening())
 const {hole,...plan}=opening(1)
 assert.deepEqual(white,plan)
 for(const tee of [0,1])for(const pin of [0,1]){
  const config={tee,pin,version:hill.rules,course:hill.hash}
  const child=id()
  const start=at=>linksStep(null,config,child,id(),{type:'start',key:id()},at,90000)
  const h=freeze(hill,tee,pin)
  assert.deepEqual(start(100).h,h)
  assert.deepEqual(start(61000).h,h)
  assert.deepEqual(h.wind,gold.hole.wind)
 }
})
test('all 15 long clubs drift, all 3 putters ignore wind at three bearings',()=>{
 const h=freeze(hill)
 for(const ball of [rest(h,h.tee.at,()=>0,true),rest(h,[0,380],()=>0)])
  for(const club of legal(ball))for(const aim of [-12,0,12]){
   const hit=wind=>strike({...h,wind},ball,{club,aim,powerTap:710,...(putter(club)?{}:{accuracyTap:2256})},()=>0)
   if(putter(club))assert.deepEqual(hit([0,0]),hit(h.wind))
   else assert.notDeepEqual(hit([0,0]).land,hit(h.wind).land)
  }
 assert.deepEqual(windRead(h.wind,45),{mph:6,angle:0})
 assert.deepEqual(windRead(h.wind,135),{mph:6,angle:270})
 assert.deepEqual(windRead([0,0],-105),{mph:0,angle:0})
})
test('reversing a tiered putt reverses both the slope and lateral read',()=>{
 const h=freeze(hill),p=[0,375]
 const a=puttRead(h,p),b=puttRead({...h,pin:p},h.pin)
 assert.deepEqual([a.hill,a.side,b.hill,b.side],['Uphill','Left','Downhill','Right'])
 assert.equal(a.rise,-b.rise)
 assert(Math.abs(a.lateral+b.lateral)<1e-6)
})
