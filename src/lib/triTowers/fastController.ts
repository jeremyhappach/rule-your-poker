import {openFastEnvelope,type FastEnvelope} from './fastCrypto';
import {predictFastMove,type FastAction,type FastBoard} from './fastRules';
import type {JournalStore} from './fastJournal';
export class FastController {
 board:FastBoard|null=null;message='Preparing local play…';blocked=true;syncing=false;ack=0;
 private actions:FastAction[]=[];private envelope:FastEnvelope|null=null;
 private initial:FastBoard|null=null;private chain:Promise<unknown>=Promise.resolve();
 private timer:ReturnType<typeof setTimeout>|undefined;private active=true;private failures=0;
 constructor(private io:{store:JournalStore;scope:string;now:()=>number;change:()=>void;
  send:(roundId:string,actions:FastAction[])=>Promise<{ack:number;snapshot:unknown}>;
  accept:(value:unknown)=>void;reject:(error:unknown)=>boolean}){}
 private key(){return this.io.scope+':'+this.envelope!.roundId;}
 private changed(){if(this.active)this.io.change();}
 private fail(e:unknown){this.blocked=true;this.message=e instanceof Error?e.message:'Unable to save moves safely.';this.changed();}
 private replay(){
  if(!this.initial)return;
  let b=this.initial;
  // Actions never carry client times. The display predicts the current bonus;
  // the server calculates the actual result at receipt.
  for(const action of this.actions)b=predictFastMove(b,action,Math.min(this.io.now(),this.initial.deadline-1));
  this.board=b;
 }
 async restore(envelope:FastEnvelope){
  this.chain=this.chain.then(async()=>{
   if(!this.active)return;
   if(this.envelope&&this.envelope.roundId!==envelope.roundId)throw Error('Round identity changed. Reload to recover safely.');
   if(this.envelope&&envelope.ack<this.ack)return;
   const value=await openFastEnvelope(envelope);
   const saved=await this.io.store.merge(this.io.scope+':'+envelope.roundId,value.actions);
   if(!this.active)return;
   this.envelope=envelope;this.initial=value.board;this.actions=saved.actions;this.ack=envelope.ack;
   this.replay();this.blocked=false;this.message='';this.changed();
   if(this.actions.length>this.ack)void this.flush();
  }).catch(e=>this.fail(e));
  await this.chain;
 }
 enqueue(action:FastAction){
  this.chain=this.chain.then(async()=>{
   if(!this.active||this.blocked||!this.board)return;
   let next:FastBoard;
   try{next=predictFastMove(this.board,action,this.io.now());}
   catch(e){this.message=e instanceof Error?e.message:'That play is unavailable.';this.changed();return;}
   // A storage failure must leave the visible board exactly where it was.
   const saved=await this.io.store.append(this.key(),this.actions,action);
   if(!this.active)return;
   this.actions=saved.actions;this.board=next;if(!this.failures)this.message='';this.changed();
   if(next.phase==='stage_complete'||this.actions.length-this.ack>=8)void this.flush();else this.schedule();
  }).catch(e=>this.fail(e));
 }
 private schedule(){if(!this.timer&&this.active)this.timer=setTimeout(()=>{this.timer=undefined;void this.flush();},1000);}
 async flush(){
  if(!this.active||this.syncing||this.blocked||!this.envelope||this.actions.length<=this.ack)return;
  clearTimeout(this.timer);this.timer=undefined;this.syncing=true;
  const sent=structuredClone(this.actions),round=this.envelope.roundId;
  try{
   const result=await this.io.send(round,sent);
   if(!this.active)return;
   // A count alone cannot verify a tail written by another device while this
   // request was in flight. Reopen and compare its actual accepted intentions.
   if(!Number.isSafeInteger(result.ack)||result.ack!==sent.length){this.fail(Error('The saved journal changed on another device. Reload safely.'));return;}
   this.ack=Math.max(this.ack,result.ack);this.failures=0;this.message='';this.io.accept(result.snapshot);
  }catch(e){if(this.active){
   if(this.io.reject(e))this.fail(e);
   else {this.failures++;this.message='Moves are saved on this device. Reconnecting to verify them…';}
  }}finally{this.syncing=false;this.changed();if(this.active&&!this.blocked&&this.failures<3&&this.actions.length>this.ack)this.schedule();}
 }
 get playDeadline(){return this.initial?.deadline??0;}
 get pending(){return this.actions.length>this.ack;}
 get finishedLocally(){return this.board?.phase==='stage_complete';}
 recover(){if(!this.blocked)return this.flush();}
 close(){this.active=false;clearTimeout(this.timer);this.board=null;this.initial=null;this.envelope=null;}
}
