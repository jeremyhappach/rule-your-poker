-- Read projection only: preserve every gameplay, review, financial and lifecycle owner.
DO $migration$
DECLARE src text:=pg_get_functiondef('public.delayed_home(uuid)'::regprocedure);old_part text;new_part text;
BEGIN
 IF strpos(src,'''opponentPlayableDeadline''')>0 THEN RETURN; END IF;
 old_part:=$old$'playableDeadline',least(c.expires_at,c.gameplay_due_at));$old$;
 new_part:=$new$'playableDeadline',least(c.expires_at,c.gameplay_due_at),
   'opponentPlayableDeadline',least(c.expires_at,c.gameplay_due_at));$new$;
 IF strpos(src,old_part)=0 THEN RAISE EXCEPTION 'navigation:home_deadline_owner_changed'; END IF;
 src:=replace(src,old_part,new_part);
 old_part:=$old$'completedRounds',progress,'round',c.state->'round',$old$;
 new_part:=$new$'opponentPlayableDeadline',least(c.expires_at,to_timestamp((CASE WHEN c.game_type IN('crib-lab','chucky-showdown')
    THEN c.state#>>ARRAY['parts',CASE WHEN who::text=h->>'organizer' THEN h->>'opponent' ELSE h->>'organizer' END,'board','nextDue']
    ELSE c.state#>>ARRAY['parts',CASE WHEN who::text=h->>'organizer' THEN h->>'opponent' ELSE h->>'organizer' END,'board','deadline'] END)::bigint/1000.0)),
   'completedRounds',progress,'round',c.state->'round',$new$;
 IF strpos(src,old_part)=0 THEN RAISE EXCEPTION 'navigation:sealed_deadline_owner_changed'; END IF;
 EXECUTE replace(src,old_part,new_part);
END $migration$;
