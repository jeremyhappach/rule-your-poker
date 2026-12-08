import test from 'node:test';import assert from 'node:assert/strict';
import {createDeviceController} from '../../src/lib/webPush/controller.mjs';
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
function fixture(overrides={}){
 let stored=null,worker=null,permission='default',user='a',sessionId='session-1',unsubscribed=0,registered=0,prompted=0,active=false;
 const sub={unsubscribe:async()=>{unsubscribed++;active=false;return true;}};
 const port={environment:()=>({secure:true,supported:true,permission}),load:()=>stored,save:v=>stored=v,worker:async v=>worker=v,
  subscription:async()=>active?sub:null,configured:()=>true,gesture:()=>true,requestPermission:async()=>{prompted++;permission='granted';return permission;},
  session:async()=>({userId:user,sessionId}),subscribe:async()=>{active=true;return sub;},register:async()=>{registered++;return {id:'device',binding:'secret-binding'};},revoke:async()=>{},...overrides};
 return {controller:createDeviceController(port),port,read:()=>({stored,worker,unsubscribed,registered,prompted}),user:v=>user=v,session:v=>sessionId=v,permission:v=>permission=v};
}
test('first confirmed account preserves saved binding and device enable requires explicit gesture',async()=>{
 const f=fixture();f.port.save({userId:'a',id:'device',binding:'b'});await f.controller.setAccount('a');assert(f.read().stored);assert.equal(f.read().unsubscribed,0);
 const g=fixture({gesture:()=>false});await g.controller.setAccount('a');await assert.rejects(g.controller.enable('a'));assert.equal(g.read().prompted,0);
});
test('permission alone never claims device setup; registration failure cleans up',async()=>{
 const f=fixture({register:async()=>{throw Error('network');}});await f.controller.setAccount('a');await assert.rejects(f.controller.enable('a'));
 assert.equal(f.read().stored,null);assert.equal(f.read().worker,null);assert.equal(f.read().unsubscribed,1);
});
test('configuration missing never requests OS permission',async()=>{
 const f=fixture({configured:()=>false});await f.controller.setAccount('a');await assert.rejects(f.controller.enable('a'));assert.equal(f.read().prompted,0);
});
test('account switches during server registration cannot bind old user',async()=>{
 const gate=deferred(),entered=deferred();const f=fixture({register:async()=>{entered.resolve();return gate.promise;}});await f.controller.setAccount('a');
 const pending=f.controller.enable('a');await entered.promise;f.user('b');const changed=f.controller.setAccount('b');gate.resolve({id:'old',binding:'old-binding'});
 await assert.rejects(pending);await changed;assert.equal(f.read().stored,null);assert.equal(f.read().worker,null);assert.equal(f.read().unsubscribed,1);
});
test('logout clears worker and OS subscription before server failure',async()=>{
 const f=fixture({revoke:async()=>{throw Error('offline');}});await f.controller.setAccount('a');await f.controller.enable('a');
 await f.controller.setAccount(null);assert.equal(f.read().stored,null);assert.equal(f.read().worker,null);assert.equal(f.read().unsubscribed,1);
 await f.controller.setAccount('a');await f.controller.enable('a');assert.equal(f.read().stored.userId,'a');
});
test('new-account enrollment waits for old enrollment cleanup and survives it',async()=>{
 const gate=deferred(),entered=deferred();let calls=0;
 const f=fixture({register:async()=>{if(++calls===1){entered.resolve();return gate.promise;}return {id:'new',binding:'new-binding'};}});
 await f.controller.setAccount('a');const old=f.controller.enable('a');const rejected=assert.rejects(old);await entered.promise;
 f.user('b');const switched=f.controller.setAccount('b'),next=f.controller.enable('b');assert.equal(calls,1);
 gate.resolve({id:'old',binding:'old-binding'});await rejected;await switched;await next;
 assert.equal(f.read().stored.userId,'b');assert.equal(f.read().worker.binding,'new-binding');assert.equal(f.read().unsubscribed,1);
});
test('shared browser lock serializes separate-tab enrollment and checks account again',async()=>{
 let tail=Promise.resolve();const exclusive=fn=>{const p=tail.then(fn);tail=p.catch(()=>{});return p;};
 const gate=deferred(),entered=deferred();const first=fixture({exclusive,register:async()=>{entered.resolve();return gate.promise;}}),second=fixture({exclusive});
 await first.controller.setAccount('a');await second.controller.setAccount('b');second.user('b');
 const old=first.controller.enable('a'),rejected=assert.rejects(old);await entered.promise;first.user('b');const next=second.controller.enable('b');
 gate.resolve({id:'old',binding:'old'});await rejected;await next;assert.equal(first.read().stored,null);assert.equal(second.read().stored.userId,'b');
});
test('delayed cleanup from another tab preserves the newly enrolled binding',async()=>{
 let tail=Promise.resolve(),stored=null,worker=null,unsubscribed=0;
 const exclusive=fn=>{const p=tail.then(fn);tail=p.catch(()=>{});return p;};
 const gate=deferred(),entered=deferred(),shared={exclusive,load:()=>stored,save:v=>stored=v,worker:async v=>worker=v,
  subscription:async()=>({unsubscribe:async()=>{unsubscribed++;return true;}})};
 const first=fixture(shared),second=fixture({...shared,register:async()=>{entered.resolve();return gate.promise;}});
 await first.controller.setAccount('a');await second.controller.setAccount('b');second.user('b');
 const pending=second.controller.enable('b');await entered.promise;const stale=first.controller.clear();gate.resolve({id:'new',binding:'new-binding'});
 await pending;await stale;assert.equal(stored.userId,'b');assert.equal(worker.binding,'new-binding');assert.equal(unsubscribed,0);
});
test('revocation and lost browser subscription clear persisted device enablement',async()=>{
 const f=fixture();await f.controller.setAccount('a');await f.controller.enable('a');f.permission('denied');await f.controller.reconcile();assert.equal(f.read().stored,null);
 const g=fixture({subscription:async()=>null});await g.controller.setAccount('a');await g.controller.enable('a');await g.controller.reconcile();assert.equal(g.read().stored,null);
});

test('same-account replacement login renews an existing subscription once without asking permission',async()=>{
 const f=fixture();await f.controller.setAccount('a');await f.controller.enable('a');
 f.session('session-2');await f.controller.setAccount('a');await f.controller.reconcile();
 assert.equal(f.read().registered,2);assert.equal(f.read().stored.sessionId,'session-2');
 await Promise.all([f.controller.reconcile(),f.controller.reconcile()]);
 assert.equal(f.read().registered,2);assert.equal(f.read().prompted,1);assert.equal(f.read().unsubscribed,0);
});

test('legacy enrollment renews once and unchanged binding leaves worker receipts and displayed alerts alone',async()=>{
 const f=fixture();await f.controller.setAccount('a');await f.controller.enable('a');
 const legacy={...f.read().stored};delete legacy.sessionId;f.port.save(legacy);
 f.port.worker=async()=>assert.fail('unchanged binding must not reset worker presentation');
 await f.controller.reconcile();await f.controller.reconcile();
 assert.equal(f.read().registered,2);assert.equal(f.read().stored.sessionId,'session-1');
});

test('renewal publishes the server-rotated binding before marking the new session as synchronized',async()=>{
 const f=fixture();await f.controller.setAccount('a');await f.controller.enable('a');f.session('session-2');
 f.port.register=async()=>({id:'device',binding:'new-binding'});
 const write=f.port.worker;f.port.worker=async value=>{
  assert.equal(f.read().stored.sessionId,'session-1');assert.equal(value.binding,'new-binding');await write(value);
 };
 await f.controller.reconcile();assert.equal(f.read().worker.binding,'new-binding');assert.equal(f.read().stored.binding,'new-binding');
});

for(const stage of ['session','register','worker'])test('transient '+stage+' failure preserves enrollment and retries on the next wake',async()=>{
 const f=fixture();await f.controller.setAccount('a');await f.controller.enable('a');f.session('session-2');
 f.port.register=async()=>({id:'device',binding:'new-binding'});
 const original=f.port[stage];f.port[stage]=async()=>{throw Error('offline');};
 await assert.rejects(f.controller.reconcile(),/offline/);
 assert.equal(f.read().stored.sessionId,'session-1');assert.equal(f.read().unsubscribed,0);
 f.port[stage]=original;await f.controller.reconcile();assert.equal(f.read().stored.sessionId,'session-2');
});

test('no local enrollment or missing authenticated session cannot enroll a device automatically',async()=>{
 const f=fixture();await f.controller.setAccount('a');await f.controller.reconcile();assert.equal(f.read().registered,0);
 await f.controller.enable('a');f.session(null);await assert.rejects(f.controller.reconcile());
 assert.equal(f.read().registered,1);assert.equal(f.read().unsubscribed,0);
});

test('an account switch during renewal cannot publish the old account binding',async()=>{
 const f=fixture();await f.controller.setAccount('a');await f.controller.enable('a');f.session('session-2');
 const gate=deferred(),entered=deferred();f.port.register=async()=>{entered.resolve();return gate.promise;};
 const pending=f.controller.reconcile(),rejected=assert.rejects(pending);await entered.promise;
 f.user('b');const switched=f.controller.setAccount('b');gate.resolve({id:'device',binding:'late-binding'});
 await rejected;await switched;assert.equal(f.read().stored,null);assert.equal(f.read().worker,null);
});

test('a second same-account login during renewal cannot mark the wrong session synchronized',async()=>{
 const f=fixture();await f.controller.setAccount('a');await f.controller.enable('a');f.session('session-2');
 const gate=deferred(),entered=deferred();f.port.register=async()=>{entered.resolve();return gate.promise;};
 const pending=f.controller.reconcile(),rejected=assert.rejects(pending);await entered.promise;
 f.session('session-3');gate.resolve({id:'device',binding:'late-binding'});await rejected;
 assert.equal(f.read().stored.sessionId,'session-1');assert.equal(f.read().unsubscribed,0);
 f.port.register=async()=>({id:'device',binding:'current-binding'});await f.controller.reconcile();
 assert.equal(f.read().stored.sessionId,'session-3');assert.equal(f.read().worker.binding,'current-binding');
});

test('explicit disable wins over an in-flight renewal and does not auto-enable on later wakes',async()=>{
 const f=fixture();await f.controller.setAccount('a');await f.controller.enable('a');f.session('session-2');
 const gate=deferred(),entered=deferred();f.port.register=async()=>{entered.resolve();return gate.promise;};
 const pending=f.controller.reconcile(),rejected=assert.rejects(pending);await entered.promise;
 const disabled=f.controller.clear();gate.resolve({id:'device',binding:'late-binding'});await rejected;await disabled;
 await f.controller.reconcile();assert.equal(f.read().stored,null);assert.equal(f.read().worker,null);assert.equal(f.read().unsubscribed,1);
});

test('separate tabs coalesce session renewal under the shared installation lock',async()=>{
 let tail=Promise.resolve(),stored={userId:'a',id:'device',binding:'old-binding',sessionId:'session-1'},registrations=0;
 const exclusive=fn=>{const p=tail.then(fn);tail=p.catch(()=>{});return p;};
 const shared={exclusive,load:()=>stored,save:v=>stored=v,environment:()=>({permission:'granted'}),
  subscription:async()=>({unsubscribe:async()=>assert.fail('must keep existing subscription')}),
  session:async()=>({userId:'a',sessionId:'session-2'}),register:async()=>{registrations++;return {id:'device',binding:'new-binding'};}};
 const first=fixture(shared),second=fixture(shared);await first.controller.setAccount('a');await second.controller.setAccount('a');
 await Promise.all([first.controller.reconcile(),second.controller.reconcile()]);assert.equal(registrations,1);assert.equal(stored.sessionId,'session-2');
});
