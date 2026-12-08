import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
const norm=p=>read(p,'utf8').replaceAll('\r\n','\n');
let financial=norm('supabase/chess/financial-proof.sql');
financial=financial.replace("s->>'opened'='false' AND s->>'backgroundId' IS NOT NULL","(CASE WHEN mode_i=1 THEN s->>'opened'='false' ELSE s->>'timingPolicy'='play-money-untimed/1' END) AND s->>'backgroundId' IS NOT NULL");
financial=financial.replace("  ELSE\n   UPDATE private.delayed_children SET state=jsonb_set(state,'{deadline}','0')",`  ELSIF mode_i=0 THEN
   terminal_s:=s||jsonb_build_object('phase','complete','reason','resignation','winnerIds',jsonb_build_array(s#>>'{players,1,id}'),'scores',jsonb_build_object(s#>>'{players,0,id}',0,s#>>'{players,1,id}',1));request_i:=gen_random_uuid();
   v:=public.chess_commit('async',child,(s#>>'{players,0,userId}')::uuid,before_revision,terminal_s,request_i,'{"intent":{"type":"resign"}}');
   PERFORM pg_temp.chess_assert(v->>'outcome'='committed','untimed forfeit legal');
  ELSE
   UPDATE private.delayed_children SET state=jsonb_set(state,'{deadline}','0')`);
financial=financial.replace('offer timestamptz;mode_i integer;','offer timestamptz;timer_i integer;mode_i integer;')
 .replace(' FOR mode_i IN 0..1 LOOP FOR draw_i IN 0..1 LOOP', " FOR timer_i IN 0..1 LOOP\n UPDATE public.game_defaults SET chess_timer_enabled=timer_i=1,chess_turn_seconds=300 WHERE game_type='chess';\n FOR mode_i IN 0..1 LOOP FOR draw_i IN 0..1 LOOP")
 .replace(' END LOOP;END LOOP;',' END LOOP;END LOOP;END LOOP;');
financial=financial.replace("  failed:=false;\n  BEGIN PERFORM pg_temp.chess_rpc(users[1],format('SELECT public.chess_load", `  IF mode_i=1 AND timer_i=0 THEN
   PERFORM pg_temp.chess_assert(s->>'deadline' IS NULL,'off Live has no deadline');
   UPDATE public.games SET is_paused=true WHERE id=g;
   UPDATE public.games SET is_paused=false WHERE id=g;
   SELECT state,revision INTO s,before_revision FROM private.chess_matches WHERE dealer_game_id=d;
   PERFORM pg_temp.chess_assert(s->>'deadline' IS NULL AND s->>'phase'='playing','off Live pause/resume preserves full state');
  END IF;
  failed:=false;
  BEGIN PERFORM pg_temp.chess_rpc(users[1],format('SELECT public.chess_load`);
const body="UPDATE private.chess_release SET timer_defaults_enabled=true;\n"+financial+'\n'+norm('supabase/chess/timer-proof.sql')+'\n'+norm('supabase/chess/timer-match-repair.sql');
const start="BEGIN;SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='90s';\n";
mkdirSync('qualification.local/chess-timer',{recursive:true});
for(const [kind,candidate] of [['candidate',true],['installed',false]])write('qualification.local/chess-timer/'+kind+'-proof.sql',start+(candidate?norm('supabase/chess/timer-defaults.sql')+'\n':'')+body+"\nROLLBACK;SELECT 'PASS: Chess timer, financial lifecycle and rollback proof' result;");
