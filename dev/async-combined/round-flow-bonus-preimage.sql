CREATE OR REPLACE FUNCTION private.optional_bonus_async_actor(game text, cfg jsonb, s jsonb)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
BEGIN
 IF game NOT IN('tri-towers','quintzee','boxdrop') OR s->>'round'<>'3' OR coalesce((s->>'completed')::boolean,false) OR nullif(s->'board','null') IS NOT NULL THEN RETURN NULL;END IF;
 RETURN private.optional_bonus_winner(game,cfg,s->'players',s->'totals',s->'attempts');
END $function$
