import type {FastAction} from './fastRules';
export interface Journal {id:string;actions:FastAction[]}
export interface JournalStore {merge(id:string,accepted:FastAction[]):Promise<Journal>;append(id:string,before:FastAction[],action:FastAction):Promise<Journal>}
// PostgreSQL jsonb does not preserve object key insertion order.
const canonical=(value:unknown):unknown=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)])):value;
export const sameJournalActions=(a:unknown,b:unknown)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export function mergeJournal(old:Journal,accepted:FastAction[]):Journal {
 const overlap=Math.min(accepted.length,old.actions.length);
 if(!sameJournalActions(old.actions.slice(0,overlap),accepted.slice(0,overlap)))throw Error('Saved moves conflict with the server. Play has stopped.');
 return {id:old.id,actions:structuredClone(accepted.length>old.actions.length?accepted:old.actions)};
}
/** One IndexedDB read/write transaction serializes tabs and persists before paint.
 * Only identities and ordered intentions are stored, never keys, decks or scores. */
export class IndexedFastJournal implements JournalStore {
 private db:Promise<IDBDatabase>|undefined;
 private open(){return this.db??=new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open('ptown-tri-fast-v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('rounds',{keyPath:'id'});
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('Storage is blocked by another tab.'));
 });}
 private async transaction(id:string,update:(old:Journal)=>Journal):Promise<Journal>{
  const db=await this.open();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('rounds','readwrite'),store=tx.objectStore('rounds'),read=store.get(id);
   let result:Journal;
   read.onsuccess=()=>{try{
    const old=read.result??{id,actions:[]};
    if(old.id!==id||!Array.isArray(old.actions)||old.actions.length>52)throw Error('Invalid saved journal.');
    result=update(old);store.put(result);
   }catch(e){reject(e);tx.abort();}};
   tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??Error('Journal write interrupted.'));
  });
 }
 merge(id:string,accepted:FastAction[]){return this.transaction(id,old=>{
  return mergeJournal(old,accepted);
 });}
 append(id:string,before:FastAction[],action:FastAction){return this.transaction(id,old=>{
  if(!sameJournalActions(old.actions,before))throw Error('This round changed in another tab. Reload to recover its saved moves.');
  if(before.length>=52)throw Error('Round journal limit reached.');
  return {id,actions:[...old.actions,structuredClone(action)]};
 });}
}
