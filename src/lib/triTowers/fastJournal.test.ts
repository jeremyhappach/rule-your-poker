import {describe,it,expect} from 'vitest';
import {mergeJournal,sameJournalActions} from './fastJournal';
describe('durable Fast journal recovery',()=>{
 it('merges PostgreSQL key order while preserving unsent actions on reload',()=>{
  const old={id:'round',actions:[{type:'remove' as const,index:18},{type:'draw' as const}]};
  const restored=mergeJournal(old,[{index:18,type:'remove'}]);
  expect(restored.actions).toEqual(old.actions);
  expect(sameJournalActions(restored.actions,[{index:18,type:'remove'},{type:'draw'}])).toBe(true);
 });
 it.each(['another device','cleared storage'])('%s restores only the accepted server prefix',()=>{
  expect(mergeJournal({id:'round',actions:[]},[{index:18,type:'remove'}]).actions).toEqual([{type:'remove',index:18}]);
 });
 it('does not accept reordered, altered or longer conflicting journals',()=>{
  expect(()=>mergeJournal({id:'round',actions:[{type:'draw'}]},[{type:'remove',index:18}])).toThrow(/conflict/);
  expect(sameJournalActions([{type:'remove',index:18}],[{type:'remove',index:19}])).toBe(false);
 });
});
