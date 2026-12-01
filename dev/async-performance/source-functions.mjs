import {readFileSync as read} from 'node:fs';
export function migratedFunction(path,name){
 const sql=read(path,'utf8'),start=sql.indexOf('CREATE OR REPLACE FUNCTION '+name+'(');
 const open=sql.indexOf('$function$',start),end=sql.indexOf('$function$',open+10);
 if(start<0||open<0||end<0)throw Error('Missing migration function '+name);
 return sql.slice(start,end+10)+';';
}
// Use the shared source reducers when refreshing the disposable database clone.
export function originalsFunctions(){
 const sql=read('supabase/originals-competition/gameplay.sql','utf8');
 const reducers=['private.originals_board','private.originals_visible','public.delayed_originals_core'].map(name=>{
  const start=sql.indexOf('CREATE FUNCTION '+name+'(');if(start<0)throw Error('Missing shared function '+name);
  const end=sql.indexOf('$$;',start);if(end<0)throw Error('Missing shared function body '+name);
  return sql.slice(start,end+3).replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION');
 }).join('\n');
 const migration=read('supabase/migrations/20261107184515_originals_competitive_release.sql','utf8');
 const start=migration.indexOf('CREATE OR REPLACE FUNCTION private.delayed_review_board(');
 const opening=migration.indexOf('$function$',start),end=migration.indexOf('$function$',opening+10);
 if(start<0||opening<0||end<0)throw Error('Missing originals review projection');
 return reducers+'\n'+migration.slice(start,end+10)+';';
}
