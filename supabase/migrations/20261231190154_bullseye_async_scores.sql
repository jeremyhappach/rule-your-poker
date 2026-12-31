-- Bullseye alternates visits. Its cards follow users (starter first), not
-- organizer order. Keep both existing participant checks and result gates.
do $migration$
declare
 home text := pg_get_functiondef('public.delayed_home(uuid)'::regprocedure);
 record_fn text := pg_get_functiondef('public.delayed_match_record(uuid,uuid)'::regprocedure);
 home_anchor text := $a$ELSIF c.game_type='ptown-words' THEN$a$;
 record_anchor text := $a$scores:=CASE$a$;
 card_branch text := $branch$ELSIF c.game_type='darts' THEN
   DECLARE
    side int;
    card jsonb;
    last_shot jsonb := c.state#>'{last,-1}';
    cricket boolean := c.config->>'variant'='Cricket';
   BEGIN
    -- Invitations have no state. A null card in an accepted game means
    -- that player hasn't thrown yet. Never substitute zero for an X01 start.
    IF c.state IS NULL THEN scores:=NULL;
    ELSE
     FOR side IN 0..1 LOOP
      person:=c.state->'users'->>side;
      card:=c.state->'cards'->side;
      shown:=coalesce((card->>'score')::bigint,CASE WHEN cricket THEN 0 ELSE (c.config->>'variant')::bigint END);
      pending_count:=0;
      IF person<>who::text THEN
       IF c.terminal AND NOT viewed THEN
        shown:=NULL;
        pending_count:=1;
       ELSIF NOT c.terminal AND c.actor=who AND c.state->>'review'='true' THEN
        -- The completed card's opening already belongs to the next visit.
        -- Undo only the recorded visit delta for display until replay OK.
        -- A bust has a zero delta. No hits or marks are rescored here.
        shown:=CASE WHEN (last_shot->>'visit')::int>1 THEN
          shown + (CASE WHEN cricket THEN -1 ELSE 1 END)*(last_shot->>'visitPoints')::bigint END;
        pending_count:=1;
       ELSIF NOT c.terminal AND c.actor<>who AND jsonb_array_length(c.state->'open')>0 THEN
        shown:=(card->>'opening')::bigint;
       END IF;
      END IF;
      scores:=scores||jsonb_build_object(person,shown);
      pending_counts:=pending_counts||jsonb_build_object(person,pending_count);
     END LOOP;
    END IF;
   END;
  $branch$;
 saved_branch text := $branch$scores:=CASE
   WHEN c.game_type='darts' THEN item->'scores'$branch$;
begin
 -- Fail closed on an unexpected definition. CREATE OR REPLACE retains grants.
 if strpos(home,card_branch)=0 then
  if cardinality(string_to_array(home,home_anchor))<>2 then raise exception 'Unexpected delayed_home score branch';end if;
  execute replace(home,home_anchor,card_branch||home_anchor);
 end if;
 if strpos(record_fn,saved_branch)=0 then
  if cardinality(string_to_array(record_fn,record_anchor))<>2 then raise exception 'Unexpected delayed_match_record score branch';end if;
  execute replace(record_fn,record_anchor,saved_branch);
 end if;
end $migration$;
