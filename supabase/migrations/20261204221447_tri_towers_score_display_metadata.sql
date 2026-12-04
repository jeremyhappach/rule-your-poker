-- Display metadata only. Existing reducers, clocks, receipts and settlement stay owners.
CREATE INDEX IF NOT EXISTS delayed_commands_child_actor_revision
 ON private.delayed_commands(child_id,actor,revision);

CREATE OR REPLACE FUNCTION private.delayed_tri_display_board(r jsonb,b jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE high_i integer;
BEGIN
 IF b IS NULL OR b='null'::jsonb OR b ? 'highRun' THEN RETURN b;END IF;
 -- Historical completed boards without this statistic remain immutable/unknown.
 IF b->>'phase'='stage_complete' THEN RETURN b;END IF;
 WITH actions AS (
  SELECT revision,fingerprint#>>'{intent,type}' AS action
  FROM private.delayed_commands
  WHERE child_id=(r->>'id')::uuid AND actor=(r->>'actor')::uuid
   AND revision<=(r->>'revision')::bigint AND fingerprint->>'segment'=r->>'segment'
 ), segments AS (
  SELECT *,sum(CASE WHEN action IN('draw','start') THEN 1 ELSE 0 END)
   OVER(ORDER BY revision ROWS UNBOUNDED PRECEDING) AS segment FROM actions
 ), streaks AS (SELECT count(*) FILTER(WHERE action='remove') AS streak FROM segments GROUP BY segment)
 SELECT greatest(coalesce(max(streak),0),coalesce((b->>'run')::integer,0))::integer INTO high_i FROM streaks;
 RETURN b||jsonb_build_object('highRun',high_i);
END $$;
REVOKE ALL ON FUNCTION private.delayed_tri_display_board(jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.delayed_tri_core(p_operation text,p_config jsonb DEFAULT NULL,p_score bigint DEFAULT 0,
 p_board jsonb DEFAULT NULL,p_action text DEFAULT NULL,p_index integer DEFAULT NULL,p_at bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE b jsonb;
BEGIN
 CASE p_operation
 WHEN 'deal' THEN RETURN private.tri_towers_board_deal(jsonb_build_object('rules',p_config,'score',p_score),p_at)||jsonb_build_object('highRun',0);
 WHEN 'reduce' THEN
  b:=private.tri_towers_board_reduce(p_board,p_action,p_index,p_at);
  RETURN b||jsonb_build_object('highRun',greatest(coalesce((p_board->>'highRun')::int,0),coalesce((p_board->>'run')::int,0),coalesce((b->>'run')::int,0)));
 WHEN 'visible' THEN RETURN (private.tri_towers_visible(p_board)-ARRAY['activePlayerId','cursor'])||
  CASE WHEN p_board ? 'highRun' THEN jsonb_build_object('highRun',p_board->'highRun') ELSE '{}'::jsonb END;
 WHEN 'eligible' THEN RETURN to_jsonb(private.tri_towers_bonus_qualified_v2(p_score,p_config));
 ELSE RAISE EXCEPTION 'delayed:invalid_core_operation';
 END CASE;
END $$;
-- CREATE OR REPLACE preserves the existing service-only ACL.

-- Seed an already-playing board from committed receipts once, then retain the stat.
-- Guard exact owner seams rather than replacing newer auth/lifecycle definitions.
DO $$
DECLARE definition text; original text; replacement text; owner regprocedure;
BEGIN
 FOR owner,original,replacement IN VALUES
  ('private.delayed_sealed_board(jsonb,text,jsonb,bigint,jsonb)'::regprocedure,
   'IF r->>''game_type''=''tri-towers'' THEN',
   'IF r->>''game_type''=''tri-towers'' THEN board:=private.delayed_tri_display_board(r,board);'),
  ('private.delayed_tri_transition(jsonb,jsonb)'::regprocedure,
   'b:=nullif(s->''board'',''null'');',
   'b:=private.delayed_tri_display_board(r,nullif(s->''board'',''null''));'),
  ('private.delayed_tri_project(jsonb,uuid)'::regprocedure,
   'board_i:=public.delayed_tri_core(''visible'',NULL,0,s->''board'');',
   'board_i:=public.delayed_tri_core(''visible'',NULL,0,private.delayed_tri_display_board(r,s->''board''));'),
  ('private.delayed_review_board(text,jsonb)'::regprocedure,
   'WHEN ''tri-towers'' THEN private.tri_towers_visible(b)',
   'WHEN ''tri-towers'' THEN private.tri_towers_visible(b)||CASE WHEN b ? ''highRun'' THEN jsonb_build_object(''highRun'',b->''highRun'') ELSE ''{}''::jsonb END')
 LOOP
  definition:=pg_get_functiondef(owner);
  IF position(replacement IN definition)>0 THEN CONTINUE;END IF;
  IF position(original IN definition)=0 THEN RAISE EXCEPTION 'tri_score_display:owner_changed:%',owner;END IF;
  EXECUTE replace(definition,original,replacement);
 END LOOP;
END $$;
