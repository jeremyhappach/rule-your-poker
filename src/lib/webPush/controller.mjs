import {enableFromGesture,deviceStatus} from './device.mjs';

/** One browser installation, one account binding. Ports permit deterministic race tests. */
export function createDeviceController(port){
 let account,epoch=0,tail=Promise.resolve();
 const serialize=fn=>{const task=tail.then(()=>port.exclusive?port.exclusive(fn):fn());tail=task.catch(()=>{});return task;};
 const assertCurrent=(owner,version)=>{if(account!==owner||version!==epoch)throw Error('Sign-in changed. Enable notifications again.');};
 const sessionFor=async(owner,version,expected)=>{
  const session=await port.session();assertCurrent(owner,version);
  if(!session?.sessionId||session.userId!==owner||expected&&session.sessionId!==expected.sessionId)throw Error('Sign-in changed. Enable notifications again.');
  return session;
 };
 const status=()=>deviceStatus(port.environment(),!!port.load());
 async function clearBinding(old){
   // Another tab may have completed enrollment while this cleanup waited for
   // the origin lock. Never revoke that successor installation binding.
   const current=port.load();if(current&&(!old||current.binding!==old.binding))return;
   port.save(null);
   await port.worker(null);
   const subscription=await port.subscription();
   if(subscription&&!await subscription.unsubscribe())throw Error('This device could not unsubscribe. Please retry.');
   // OS unsubscribe + cleared worker binding already protect this device offline.
   // Server delivery also rejects a revoked session and retires expired endpoints.
   if(old)await port.revoke(old).catch(()=>{});
 }
 function clear(){
  ++epoch;const old=port.load();
  return serialize(()=>clearBinding(old));
 }
 function setAccount(next){
  // Auth can replace a login session without changing the account UUID.
  if(next===account)return reconcile();const prior=account;account=next;++epoch;
  const old=port.load();
  return prior!==undefined||old&&old.userId!==next?clear():Promise.resolve();
 }
 function reconcile(){
  const owner=account,version=epoch;
  return serialize(async()=>{
   assertCurrent(owner,version);const old=port.load();if(!old)return;
   const subscription=await port.subscription();assertCurrent(owner,version);
   if(old.userId!==owner||port.environment().permission!=='granted'||!subscription){await clearBinding(old);return;}
   const session=await sessionFor(owner,version);
   if(old.sessionId===session.sessionId)return;
   // Renew only a locally opted-in, still-existing browser subscription. The
   // authenticated RPC validates the current login and rotates its binding.
   // Never call subscribe(), requeue old events or reset match attention here.
   const saved=await port.register(subscription);
   await sessionFor(owner,version,session);
   const value={...saved,userId:owner,sessionId:session.sessionId};
   if(saved.binding!==old.binding||saved.id!==old.id)await port.worker(value);
   assertCurrent(owner,version);port.save(value);
   // Transport/worker failures leave enrollment intact for the next wake.
  });
 }
 function enable(owner){
  if(account!==owner)return Promise.reject(Error('Wait for sign-in to finish.'));
  if(!port.configured())return Promise.reject(Error('Notification delivery is not configured yet.'));
  const version=++epoch;
  return enableFromGesture({gesture:port.gesture,status,permission:()=>port.environment().permission,requestPermission:port.requestPermission,
   subscribe:()=>serialize(async()=>{
    assertCurrent(owner,version);
    const subscription=await port.subscribe();
    try{
     assertCurrent(owner,version);
     const session=await sessionFor(owner,version);
     const saved=await port.register(subscription);assertCurrent(owner,version);
     await sessionFor(owner,version,session);
     const value={...saved,userId:owner,sessionId:session.sessionId};
     await port.worker(value);assertCurrent(owner,version);
     port.save(value);
    }catch(error){
     await port.worker(null);await subscription.unsubscribe();throw error;
    }
   })});
 }
 return {status,setAccount,reconcile,enable,clear};
}
