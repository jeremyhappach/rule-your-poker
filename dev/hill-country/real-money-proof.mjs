// Compose the installed course proof with the unchanged stake, weather, replay,
// deadline and financial assertions. No customer identity or saved game is used.
import fs from 'node:fs'
import assert from 'node:assert/strict'

function replace(src, anchor, value) {
  assert.equal(src.split(anchor).length,2,'Course proof changed near '+anchor)
  return src.replace(anchor,()=>value)
}

export function linksProof() {
  let proof=fs.readFileSync('supabase/hill-country/mount-hawley-rollback.sql','utf8').replaceAll('\r','')
  proof=proof.slice(proof.indexOf('savepoint links_live;'),proof.indexOf('rollback;\nselect \'PASS\''))
  proof=replace(proof,'update public.games set real_money=false where id=gid;',`
  failed:=false;
  begin perform public.links_configure(gid,x,4,'hill-country','{"ante_amount":5,"course":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","side":"front","rounds":3,"tee":0,"pin":0}',deadline);
  exception when others then if sqlerrm<>'links:play_money_only' then raise;end if;failed:=true;end;
  perform pg_temp.links_assert(failed,'real Frolf refused');`)
  // A replay with changed price must still reach the setup identity guard.
  proof=replace(proof,'{"ante_amount":3}', '{"ante_amount":3,"course":"02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361"}')
  proof=replace(proof,"'service result');","'service result');perform pg_temp.links_assert(v#>>'{table,realMoney}'='true','real table');")
  // The service reads the frozen weather from its public projection.
  proof=replace(proof,"private.links_saved_flight(r->'config')","jsonb_build_object('flight',r#>'{config,flight}')")
  proof=proof.replaceAll('public.delayed_create(req,b,false,games)','public.delayed_create(req,b,true,games)')
  proof=replace(proof,'"realQualified":false','"realQualified":true')
  proof=replace(proof,'scenario=1,case scenario when 1 then games',`scenario=1,case scenario when 1 then
    '[{"game":"hill-country","stake":5,"config":{"version":"ptown-frolf/1","tee":0,"pin":0,"rounds":3,"side":"front","course":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530"}}]'::jsonb`)
  proof=replace(proof,"status='session_ended' and not real_money","status='session_ended' and real_money")
  proof=replace(proof,"and not exists(select from public.player_transactions where source_game_id=m)",`and (select count(*)=2 and sum(amount)=0 and bool_and(amount=case profile_id when a then delta when b then -delta end)
        from public.player_transactions where source_game_id=m and transaction_type='SessionResult')`)
  return "update private.links_admission set links_real=true,terrain_flight=true where singleton;\n"+proof
}
