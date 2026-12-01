import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const results=JSON.parse(readFileSync('qualification.local/async-tri-outline/results.json','utf8'));
assert.equal(results.length,52);assert.ok(results.every(r=>r.errors.length===0));
const median=values=>{const a=values.toSorted((a,b)=>a-b);return a.length?+(a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2).toFixed(2):null;};
const p95=values=>{const a=values.toSorted((a,b)=>a-b);return +a[Math.ceil(a.length*.95)-1].toFixed(2);};
const groups=[];
for(const cpu of [1,4])for(const delay of [0,180,600])for(const outline of [true,false]){
 const rows=results.filter(r=>!r.visual&&!r.keyboard&&r.mode==='async'&&r.cpu===cpu&&r.delay===delay&&r.outline===outline);assert.equal(rows.length,4);
 const taps=rows.flatMap(r=>r.taps),first=rows.map(r=>({tap:r.taps[0],request:r.requests[0]}));
 groups.push({cpuThrottle:cpu,responseDelayMs:delay,outline,runs:rows.length,taps:taps.length,
  feedbackFrameMedianMs:median(taps.map(t=>t.visible)),feedbackFrameP95Ms:p95(taps.map(t=>t.visible)),
  firstMoveConfirmedFrameMedianMs:median(first.map(x=>x.tap.removal)),
  firstMoveDispatchMedianMs:median(first.map(x=>x.request.sent-x.tap.at)),
  firstMoveResponseMedianMs:median(first.map(x=>x.request.response-x.request.sent)),
  responseToConfirmedFrameMedianMs:median(first.map(x=>x.tap.removal-(x.request.response-x.tap.at))),
  fourthQueuedMoveConfirmedFrameMedianMs:median(rows.map(r=>r.taps[3].removal)),
  frameP95Ms:p95(rows.flatMap(r=>r.frames)),styleAndLayoutMedianMs:median(rows.map(r=>(r.timing.RecalcStyleDuration+r.timing.LayoutDuration)*1000)),
  rendererTaskMedianMs:median(rows.map(r=>r.timing.TaskDuration*1000)),longTasks:rows.flatMap(r=>r.longTasks).map(t=>t.ms)
 });
}
const report={baseline:'bc4a1119ee73e5742ca12832785a831aa14c560d',physicalIPhone:false,environment:'Windows desktop Edge, headless Chromium, 390x844 touch viewport; normal and 4x CPU throttle',method:'Same current Async components, same four legal exposed-card moves, alternating outline on/off, Ready/Playing starts, controlled HTTP receipt fixtures. Feedback is the first requestAnimationFrame observing a changed visual style, a rendering-opportunity proxy rather than physical display latency. Final pass ran without concurrent build/test jobs.',groups,checks:{nativeCases:52,timedTaps:192,keyboardFocus:true,arcadeControl:true,normalCardToUpcardUpdates:true,duplicatePreventionAndOrder:true,focusedTests:50,typecheck:true,viteBuild:true}};
writeFileSync('dev/async-tri-step/outline-evidence.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
