import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {connect} from '../../async-words/local.mjs';

// The clone holds synthetic accounts only. Run identical checks with the DDL
// rolled back, then with the candidate installed in this disposable database.
const name='drop357_fast_fixture_'+randomUUID().replaceAll('-','');
assert.match(name,/^drop357_fast_fixture_[0-9a-f]{32}$/);
const control=await connect('postgres');
const read=file=>readFileSync(file,'utf8').replaceAll('\r','');
const migration=read('supabase/migrations/20261214201950_drop357_fast_rounds.sql');
const sealed=read('supabase/delayed/sealed-proof.sql');
const drop=read('supabase/drop357/async-proof.sql');
const setup=sealed.slice(0,sealed.indexOf('CREATE FUNCTION pg_temp.sealed_empty'))+
  sealed.slice(sealed.indexOf('CREATE FUNCTION pg_temp.sealed_finance'),sealed.indexOf('\nDO $$'));
const start=drop.slice(drop.indexOf('CREATE FUNCTION pg_temp.drop_round'),drop.indexOf(' IF play THEN'))
  .replace('pg_temp.drop_round','pg_temp.fast_start')
  .replace('child uuid,who uuid,play boolean','child uuid,who uuid')+
  ` UPDATE private.delayed_children SET state=
      jsonb_set(jsonb_set(state,ARRAY['parts',who::text,'board','deck'],to_jsonb(ARRAY[47,0,42,2,39,34,16,8,21,40,43,11,49,44]||
        ARRAY(SELECT g FROM generate_series(0,51) g WHERE g<>ALL(ARRAY[47,0,42,2,39,34,16,8,21,40,43,11,49,44])))),
        ARRAY['parts',who::text,'board','current'],'47') WHERE id=child;
    RETURN public.drop357_fast_round(\'async\',child,who,\'state\',NULL,NULL,b->>\'roundId\'); END $$;`;
let db,created=false;
try {
  await control.query('CREATE DATABASE '+name+' TEMPLATE tri_fast_1796857249445');
  created=true;
  db=await connect(name);
  for(const installed of [false,true]){
    if(installed)await db.query(migration);
    await db.query('BEGIN');
    try {
      if(!installed)await db.query(migration);
      await db.query(`UPDATE private.delayed_words_health SET enabled=true,last_tick=clock_timestamp();
        UPDATE private.delayed_recovery_state SET enabled=true,last_success=clock_timestamp(),failure=NULL;
        UPDATE private.delayed_drop357_release SET enabled=true,real_qualified=true;
        UPDATE private.delayed_sealed_release SET enabled=true;`);
      await db.query(setup+start);
      await db.query(read('dev/drop357/fast/rollback.sql'));
      console.log('PASS',installed?'installed':'candidate','both money modes, filled/timeout, winner/tie, isolation and replay');
    } finally {await db.query('ROLLBACK');}
    assert.equal((await db.query("SELECT to_regnamespace('drop357_fast') IS NOT NULL installed")).rows[0].installed,installed);
  }
} finally {
  await db?.end();
  if(created)await control.query('DROP DATABASE '+name);
  await control.end();
}
