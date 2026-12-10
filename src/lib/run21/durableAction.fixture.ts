import {vi} from 'vitest';
/** Controlled store for React tests. Native IndexedDB is proved separately in Edge. */
export function memoryActionJournal(){
 const values=new Map<string,any>();
 return {values,
  read:vi.fn(async(scope:string)=>structuredClone(values.get(scope)??null)),
  save:vi.fn(async(scope:string,command:any)=>{const old=values.get(scope);if(old&&JSON.stringify(old)!==JSON.stringify(command))throw Error('conflicting saved play');values.set(scope,structuredClone(command));return structuredClone(command);}),
  remove:vi.fn(async(scope:string,id:string)=>{if(values.get(scope)?.requestId===id)values.delete(scope);}),
 };
}
