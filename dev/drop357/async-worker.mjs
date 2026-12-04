// Preserve deployed delayed-recovery v7; only add 357 Drop's shared core dispatch.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const source=read('dev/drop357/async-worker-preimage.mjs','utf8').replaceAll('\r\n','\n');
const sha=s=>createHash('sha256').update(s).digest('hex');
assert.equal(sha(source),'d80d0543a1fb4d49e9ddf2c7e6710d9e064cf983cab55e82198edce5698b9501');
const anchor='async function q(e,r,n,t,o,i){';
const dispatch='if(e.game==="357-drop")return o("delayed_drop357_core",{p_child:e.child,p_actor:p(e),p_operation:r,p_round:e.round,p_score:e.totals[p(e)],p_board:e.board,p_action:i?.type??null,p_items:i&&"items"in i?i.items:null,p_at:t});';
assert.equal(source.split(anchor).length,2);
const release=source.replace(anchor,anchor+dispatch);
assert.equal(release.replace(dispatch,''),source);
write('qualification.local/drop357-async/recovery-worker.mjs',release);
write('qualification.local/drop357-async/recovery-worker.json',JSON.stringify({deployedPreimageVersion:7,preimageSha:sha(source),releaseSha:sha(release),onlyDropDispatchChanged:true},null,2));
console.log('PASS exact deployed worker preservation outside the 357 Drop dispatch');
