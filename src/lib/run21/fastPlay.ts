import {IndexedActionJournal} from './durableAction';
import {boardActionError,moveBoardCard,presentBoardCard,type BoardAction} from './board';
import type {Board,Card,Config} from './model';
export type PlayMode='friendly_fast'|'server_enforced';
export interface FastContext {roundKey:string;board:Board;config:Config;deck:Card[];wire:Record<string,unknown>;allowed:boolean}
export interface FastEntry {requestId:string;roundKey:string;revision:number;intent:BoardAction;wire?:Record<string,unknown>}
/** Mounted presentation evidence only; never persisted or restored with the queue. */
export interface FastPlacement {requestId:string;playerId:string}
export interface FastQueue {requestId:string;version:number;queue:FastEntry[];rejected?:{reason:string;entries:FastEntry[]}}
export interface FastStore {read(scope:string):Promise<FastQueue|null>;change(scope:string,version:number,fn:(row:FastQueue)=>FastQueue):Promise<FastQueue>}
export class IndexedRun21Queue extends IndexedActionJournal<FastQueue> implements FastStore {
 change(scope:string,version:number,fn:(row:FastQueue)=>FastQueue){return this.transaction(scope,'readwrite',(value,store)=>{
  const row=value??{requestId:scope,version:0,queue:[]};
  if(row.version!==version||!Array.isArray(row.queue)||row.queue.length>60)throw Error('Saved plays changed in another tab. Reconnect to recover them.');
  const next=fn(structuredClone(row));next.version=row.version+1;store.put(next,scope);return next;
 });}
}
export interface FastResponse {context:FastContext|null;requestId?:string;acceptedRequestIds?:string[];accept:()=>void}
export interface FastTransport {send(wire:Record<string,unknown>):Promise<FastResponse>;sendBatch?(wires:Record<string,unknown>[]):Promise<FastResponse>;refresh():Promise<FastResponse>;uncertain(error:unknown):boolean;now():number}
/** Presentation uses shared rules. Only authenticated per-action responses retire
 * the durable queue. No client clock, score or result is sent to the authority. */
export class Run21Fast {
 saved:FastQueue;context:FastContext|null=null;board:Board|null=null;
 ready=false;blocked=false;finished=false;message='';private disposed=false;private sending=false;private admitting=false;
 placement:FastPlacement|null=null;
 private changing:Promise<unknown>=Promise.resolve();
 constructor(readonly scope:string,readonly store:FastStore,readonly transport:FastTransport,readonly changed:()=>void){
  this.saved={requestId:scope,version:0,queue:[]};
 }
 get pending(){return this.saved.queue.length>0;}
 private paint(){
  this.board=this.context?structuredClone(this.context.board):null;this.finished=false;
  if(this.board&&this.context)for(const entry of this.saved.queue){
   if(entry.roundKey!==this.context.roundKey||entry.revision!==this.board.revision){this.board=null;break;}
   if(this.finished){this.board=null;break;}
   const at=this.transport.now(),b=this.board;
   if(b.result||!b.current||boardActionError(b,this.context.config,entry.intent,at)){this.board=null;break;}
   let reason:string|null=null;
   if(entry.intent.type==='collect'){reason='collect';b.current=null;}
   else {reason=moveBoardCard(b,this.context.config,entry.intent.type==='place'?entry.intent:{type:'pass'},at);if(!reason&&!presentBoardCard(b,this.context.deck))reason='exhausted';}
   b.revision++;this.finished=!!reason;
  }
  if(!this.disposed)this.changed();
 }
 observe(context:FastContext|null){if(!this.pending&&!this.sending){this.context=context;this.paint();}}
 private mutate(fn:(row:FastQueue)=>FastQueue,after?:()=>void){
  const work=this.changing.catch(()=>{}).then(async()=>{
   const next=await this.store.change(this.scope,this.saved.version,fn);
   this.saved=next;after?.();this.paint();
  });this.changing=work;return work;
 }
 async restore(context:FastContext|null){
  try{await this.changing.catch(()=>{});const saved=await this.store.read(this.scope)??{requestId:this.scope,version:0,queue:[]};
   if(this.disposed)return;
   if(saved.requestId!==this.scope||!Number.isSafeInteger(saved.version)||!Array.isArray(saved.queue)||saved.queue.length>60||
    saved.queue.some(e=>!e||typeof e.requestId!=='string'||typeof e.roundKey!=='string'||!Number.isSafeInteger(e.revision)||!e.intent||
     !['place','pass','collect'].includes(e.intent.type)||e.intent.type==='place'&&!Number.isInteger(e.intent.column)))throw Error('Invalid saved plays.');
   this.saved=saved;this.placement=null;
   this.context=context;this.ready=true;this.blocked=false;this.message=this.saved.rejected?.reason??'';this.paint();void this.flush();
  }catch{this.fail('Saved plays could not be loaded. Allow browser storage and reconnect.');}
 }
 private fail(message:string){this.blocked=true;this.message=message;this.paint();}
 async enqueue(intent:BoardAction){
  const b=this.board,c=this.context,at=this.transport.now();
  if(this.admitting||!this.ready||this.blocked||this.finished||!b||!c?.allowed||b.result||!b.current||b.deadline!==null&&at>=b.deadline||boardActionError(b,c.config,intent,at))return;
  this.admitting=true;
  const entry:FastEntry={requestId:crypto.randomUUID(),roundKey:c.roundKey,revision:b.revision,intent:structuredClone(intent)};
  try{await this.mutate(row=>{
    // Two clicks may arrive before the first transaction commits. Never attach
    // a second intention to the same card or silently rebase it onto the next.
    const last=row.queue.at(-1);
    if(last&&last.roundKey===entry.roundKey&&last.revision>=entry.revision)throw Error('A play is still saving.');
    if(row.queue.length>=60)throw Error('Saved play limit reached.');
    row.queue.push(entry);delete row.rejected;return row;
   },()=>{this.message='';if(entry.intent.type==='place')this.placement={requestId:entry.requestId,playerId:b.playerId};});
   void this.flush();
  }catch{this.fail('Your new play was not saved or sent. Close other game tabs, allow browser storage, then reconnect to recover saved plays.');}
  finally{this.admitting=false;}
 }
 async flush(){
  if(this.sending||this.disposed||!this.ready||this.blocked||!navigator.onLine||document.hidden)return;
  this.sending=true;
  try{
   while(this.pending&&!this.disposed){
    let entry=this.saved.queue[0];
    if(!entry.wire){
     const c=this.context;
     if(!c||c.roundKey!==entry.roundKey||c.board.revision!==entry.revision||!c.allowed){
      await this.reject('Saved plays were not accepted because this turn changed or expired. The server board has been restored.');break;
     }
     await this.mutate(row=>{
      if(row.queue[0]?.requestId!==entry.requestId)throw Error('Changed queue');
      for(const e of row.queue){if(e.roundKey!==c.roundKey)throw Error('Changed turn');e.wire??={...c.wire,revision:e.revision,requestId:e.requestId,intent:e.intent};}
      return row;
     });
     entry=this.saved.queue[0];
    }
    const unbound=this.saved.queue.findIndex(e=>!e.wire);
    const batch=this.transport.sendBatch?this.saved.queue.slice(0,unbound<0?undefined:unbound):[entry];
    let response:FastResponse;
    try{response=batch.length>1?await this.transport.sendBatch!(batch.map(e=>e.wire!)):await this.transport.send(entry.wire!);}
    catch(e){
     if(this.transport.uncertain(e)){this.message='Your plays are saved. Reconnect to verify them.';break;}
     await this.reject('Saved plays were not accepted. The server board has been restored.');break;
    }
    if(this.disposed)return;
    const accepted=response.acceptedRequestIds??(response.requestId?[response.requestId]:[]);
    if(!accepted.length||accepted.length>batch.length||accepted.some((id,i)=>id!==batch[i].requestId)){this.fail('The acknowledgment did not match the saved plays. Reconnect to verify them.');break;}
    await this.mutate(row=>{if(accepted.some((id,i)=>id!==row.queue[i]?.requestId))throw Error('Changed queue');row.queue.splice(0,accepted.length);return row;},
     ()=>{this.context=response.context;response.accept();this.message='';});
   }
  }catch{this.fail('Saved plays need recovery. Reconnect before playing again.');}
  finally{this.sending=false;this.paint();}
 }
 private async reject(reason:string){
  const response=await this.transport.refresh();
  if(this.disposed)return;
  await this.mutate(row=>{row.rejected={reason,entries:row.queue};row.queue=[];return row;},
   ()=>{this.context=response.context;response.accept();this.message=reason;});
 }
 async recover(){if(this.sending)return;try{const response=await this.transport.refresh();if(this.disposed)return;response.accept();await this.restore(response.context);}catch{this.fail('Unable to reconnect. Your saved plays are retained.');}}
 dispose(){this.disposed=true;}
}
