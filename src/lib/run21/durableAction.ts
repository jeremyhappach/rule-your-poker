/** A single immutable command per scope. Read/write transactions serialize tabs.
 * Success means transaction commit, never merely a successful put request. */
export interface DurableCommand {requestId:string}
export interface ActionJournal<T extends DurableCommand> {
 read(scope:string):Promise<T|null>;
 save(scope:string,command:T):Promise<T>;
 remove(scope:string,requestId:string):Promise<void>;
}
const canonical=(v:unknown):unknown=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)])):v;
export class IndexedActionJournal<T extends DurableCommand> implements ActionJournal<T> {
 private database?:Promise<IDBDatabase>;
 private open(){
  return this.database??=new Promise<IDBDatabase>((resolve,reject)=>{
   const request=indexedDB.open('ptown-run21-actions-v1',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('commands');
   request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();this.database=undefined;};resolve(db);};
   request.onerror=()=>{this.database=undefined;reject(request.error);};
   request.onblocked=()=>{this.database=undefined;reject(Error('Close other game tabs and retry.'));};
  });
 }
 protected async transaction<R>(scope:string,mode:IDBTransactionMode,update:(value:T|null,store:IDBObjectStore)=>R):Promise<R>{
  const db=await this.open();
  return new Promise<R>((resolve,reject)=>{
   const tx=db.transaction('commands',mode,{durability:'strict'}),store=tx.objectStore('commands'),read=store.get(scope);
   let result:R,failure:unknown;
   read.onsuccess=()=>{try{
    const value=read.result??null;
    if(value!==null&&(typeof value!=='object'||typeof value.requestId!=='string'))throw Error('Saved play is unreadable. Recovery is required.');
    result=update(value,store);
   }catch(e){failure=e;tx.abort();}};
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>reject(failure??tx.error??Error('Saving your play was interrupted.'));
   tx.onerror=()=>{failure??=tx.error;};
  });
 }
 read(scope:string){return this.transaction<T|null>(scope,'readonly',value=>value);}
 save(scope:string,command:T){return this.transaction(scope,'readwrite',(value,store)=>{
  if(value&&JSON.stringify(canonical(value))!==JSON.stringify(canonical(command)))throw Error('Another saved play needs recovery. Retry to load it.');
  const frozen=structuredClone(command);store.put(frozen,scope);return frozen;
 });}
 remove(scope:string,requestId:string){return this.transaction(scope,'readwrite',(value,store)=>{
  if(value?.requestId===requestId)store.delete(scope);
 });}
}
export const run21Journal=new IndexedActionJournal<any>();
