-- Called only in the rollback harness. The actor whose clock expires first
-- still earns the 3s checkpoint. No device supplies timestamps or scores.
DO $proof$
DECLARE
  a uuid; b uuid; stranger uuid; m uuid; c uuid; who uuid; k uuid;
  real_i boolean; tie boolean; finish boolean; first_receipt jsonb; first_key uuid;
  journal jsonb:='[{"type":"place","items":[0,0]},{"type":"pass","items":[]},{"type":"place","items":[1,1]},
    {"type":"pass","items":[]},{"type":"place","items":[2,2]},{"type":"place","items":[0,1]},
    {"type":"place","items":[0,2]},{"type":"carry","items":[0,0]},{"type":"place","items":[1,2]},
    {"type":"place","items":[1,3]},{"type":"place","items":[1,4]},{"type":"place","items":[2,3]},
    {"type":"place","items":[2,4]},{"type":"place","items":[2,5]},{"type":"place","items":[2,6]},
    {"type":"carry","items":[1,0,2]}]';
  short_i jsonb; long_i jsonb; v jsonb; due bigint; saved jsonb; actor_score bigint;
BEGIN
  SELECT x.a,x.b,x.outsideR INTO a,b,stranger FROM sealed_actors x;
  SELECT jsonb_agg(value ORDER BY i) FILTER (WHERE i<=7),jsonb_agg(value ORDER BY i) FILTER (WHERE i<=11)
   INTO short_i,long_i FROM jsonb_array_elements(journal) WITH ORDINALITY r(value,i);
  PERFORM pg_temp.sealed_assert((SELECT mode='server_enforced' FROM drop357_play.setting),'cold enforced');
  PERFORM pg_temp.sealed_assert(NOT has_function_privilege('authenticated','public.drop357_fast_round(text,uuid,uuid,text,uuid,jsonb,text)','execute')
    AND NOT has_function_privilege('anon','public.drop357_fast_round(text,uuid,uuid,text,uuid,jsonb,text)','execute')
    AND has_function_privilege('service_role','public.drop357_fast_round(text,uuid,uuid,text,uuid,jsonb,text)','execute'),'service boundary');
  UPDATE drop357_play.setting SET mode='friendly_fast';
  FOREACH real_i IN ARRAY ARRAY[false,true] LOOP
    FOREACH tie IN ARRAY ARRAY[false,true] LOOP
      m:=pg_temp.sealed_fixture('357-drop',real_i);
      SELECT id INTO STRICT c FROM private.delayed_children WHERE match_id=m;
      first_receipt:=NULL;
      FOR n IN 1..3 LOOP
        FOREACH who IN ARRAY ARRAY[a,b] LOOP
          k:=(pg_temp.fast_start(c,who)->>'fastRound')::uuid;
          PERFORM pg_temp.sealed_assert(k IS NOT NULL,'captured fast round');
          BEGIN
            PERFORM public.drop357_fast_round('async',c,stranger,'open',k);
            RAISE EXCEPTION 'unauthorized deal';
          EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'357:unauthorized' THEN RAISE; END IF; END;
          v:=public.drop357_fast_round('async',c,who,'checkpoint',k,short_i);
          PERFORM pg_temp.sealed_assert((v->>'ack')::int=7 AND
            public.drop357_fast_round('async',c,who,'checkpoint',k,short_i)=v,'matching checkpoint replay');
          finish:=who=a AND NOT tie;
          IF finish THEN
            PERFORM public.drop357_fast_round('async',c,who,'checkpoint',k,long_i);
            v:=public.drop357_fast_round('async',c,who,'finish',k,journal);
            PERFORM pg_temp.sealed_assert(public.drop357_fast_round('async',c,who,'finish',k,journal)=v,'exact final');
            IF n=1 THEN first_receipt:=v;first_key:=k;END IF;
          ELSE
            SELECT (saved_board#>>'{laneResults,0,score}')::bigint INTO actor_score FROM drop357_fast.rounds WHERE id=k;
            due:=floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1;
            UPDATE private.delayed_children SET state=jsonb_set(state,ARRAY['parts',who::text,'board','deadline'],to_jsonb(due)) WHERE id=c;
            UPDATE drop357_fast.rounds SET saved_board=jsonb_set(saved_board,'{deadline}',to_jsonb(due)) WHERE id=k;
            BEGIN
              PERFORM public.drop357_fast_round('async',c,who,'checkpoint',k,long_i);
              RAISE EXCEPTION 'late row';
            EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'357:expired' THEN RAISE; END IF; END;
            PERFORM public.delayed_sealed_board_step(c,who);
            PERFORM pg_temp.sealed_assert((SELECT (state#>>'{attempts,-1,score}')::bigint=actor_score FROM private.delayed_children WHERE id=c),'partial timeout');
          END IF;
          IF who=a THEN PERFORM pg_temp.sealed_assert((SELECT NOT private.delayed_sealed_can_play(x,a) AND private.delayed_sealed_can_play(x,b) FROM private.delayed_children x WHERE id=c),'paired progression');END IF;
        END LOOP;
      END LOOP;
      SELECT state INTO saved FROM private.delayed_children WHERE id=c AND terminal;
      PERFORM pg_temp.sealed_assert(jsonb_array_length(saved->'attempts')=6,'six attempts');
      PERFORM pg_temp.sealed_assert((SELECT CASE WHEN tie THEN winner IS NULL ELSE winner=a END FROM private.delayed_outcomes WHERE child_id=c),'winner or tie');
      PERFORM pg_temp.sealed_finance(m,real_i);
      IF first_receipt IS NOT NULL THEN
        PERFORM pg_temp.sealed_assert(public.drop357_fast_round('async',c,a,'finish',first_key,journal)=first_receipt,'post-settlement retry');
      END IF;
      PERFORM pg_temp.sealed_assert((SELECT state=saved FROM private.delayed_children WHERE id=c),'immutable terminal');
    END LOOP;
  END LOOP;
END $proof$;
