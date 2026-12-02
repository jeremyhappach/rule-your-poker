import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {build} from 'esbuild';
// Installed v23 is the release baseline. The general entry also imports
// unrelated Five Alive recovery dependencies. Preserve existing runtime bytes.
const prior=fs.readFileSync('supabase/functions/arcade-recovery/baselines/installed-v23.mjs','utf8');
const anchor='async function synchronize(rpc, input, actor, token = null) {';
assert.equal(prior.split(anchor).length,2);
const importLine="import {synchronizeCharlie} from './server/charliesChallenge/service.ts';\n";
const dispatch='\n  if (input.game === "charlies-challenge") return synchronizeCharlie(rpc, input, actor, token);';
const candidate=importLine+prior.replace(anchor,anchor+dispatch);
assert.equal(candidate.replace(importLine,'').replace(dispatch,''),prior);
const output=await build({stdin:{contents:candidate,resolveDir:process.cwd(),sourcefile:'charlie-recovery-release.ts',loader:'ts'},bundle:true,write:false,format:'esm',platform:'neutral',external:['node:crypto'],target:'es2022'});
fs.writeFileSync('dev/charlies-challenge/evidence/recovery-bundle.mjs',output.outputFiles[0].text);
fs.writeFileSync('dev/charlies-challenge/evidence/worker.json',JSON.stringify({baselineVersion:23,baselineSha256:createHash('sha256').update(prior).digest('hex'),preservedBytes:true,changes:'one Charlie dispatch; shared service/rules compiled'},null,2));
console.log('PASS installed v23 preserved byte-for-byte before bundling; one Charlie dispatch and shared reducer added');
