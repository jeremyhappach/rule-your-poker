import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
const base='qualification.local/run21-20261204/',scenarios=new Map();
for(const file of readdirSync(base).filter(f=>f.startsWith('capture-harness')&&f.endsWith('.json'))){
 for(const row of JSON.parse(readFileSync(base+file,'utf8')))scenarios.set(row.scenario,row);
}
if(scenarios.size!==9)throw Error('Missing diagnostic cases');
const summary={version:1,physicalIPadTested:false,browser:'Installed Windows Edge headless; touch tablet 820x1180; standalone emulated; CPU 4x',productionDataWrites:0,
 controls:['admin-only','start','active indicator','automatic round stop','copy','clipboard-denied fallback','share','download','clear'],
 cases:[...scenarios.values()].map(r=>({scenario:r.scenario,placements:r.diagnostic.placements.length,mutations:r.mutations,requests:r.actionRequests,stateReads:r.stateReads,subscriptions:r.turnSubscriptions,errors:r.errors,status:r.diagnostic.status,timings:r.diagnostic.placements.map(p=>({durationsMs:p.durationsMs,attempts:p.attempts.map(a=>({outcome:a.outcome,durationsMs:a.durationsMs}))}))}))};
writeFileSync('docs/codex/evidence/run21-local-capture-20261204.json',JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary.cases.map(c=>({case:c.scenario,placements:c.placements,mutations:c.mutations,requests:c.requests,status:c.status})),null,2));
