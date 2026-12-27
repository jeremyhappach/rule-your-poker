-- The authenticated service computes the shot. Keep the existing row locks,
-- revision fences, terminal triggers and immutable request receipts.
create or replace function private.links_check_stroke(prior jsonb, candidate jsonb, shot_id text, live boolean)
returns void language plpgsql set search_path='' as $$
declare
  e jsonb:=candidate#>'{shots,-1}';
begin
  if prior->'done' is distinct from 'false'::jsonb or prior->'ball' is null
     or shot_id is null or candidate->>'lastAttempt' is distinct from shot_id
     or candidate->'attempt' is distinct from 'null'::jsonb
     or (candidate->'shots')-(-1) is distinct from prior->'shots'
     or e->'before' is distinct from prior->'ball'
     or e->'after' is distinct from candidate->'ball'
     or e->'score' is distinct from candidate->'score'
     or (e->'after'='null'::jsonb) is distinct from coalesce((e->>'holed')::boolean,false)
     or (candidate->>'ready')::bigint is distinct from (e->>'at')::bigint+(e->>'ms')::bigint
     or coalesce(jsonb_array_length(e->'trace'),0)<1 then
    raise exception 'links:invalid_stroke';
  end if;
  perform private.hill_score(candidate,live);
end $$;
revoke all on function private.links_check_stroke(jsonb,jsonb,text,boolean) from public,anon,authenticated;

-- Use guarded edits to avoid carrying a fork of the shared financial owners.
create or replace function pg_temp.links_edit(fn regprocedure, old_text text, new_text text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(fn),chr(13),'');
begin
  if strpos(src,new_text)>0 then return; end if;
  if cardinality(string_to_array(src,old_text))<>2 then raise exception 'Unexpected % near %',fn,old_text;end if;
  execute replace(src,old_text,new_text);
end $$;

do $migration$
declare
  arcade regprocedure:='public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure;
  live_rpc regprocedure:='public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid)'::regprocedure;
  live_step regprocedure:='private.hill_advance(private.hill_matches,uuid,text,jsonb,jsonb)'::regprocedure;
  sealed regprocedure:='public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)'::regprocedure;
begin
  perform pg_temp.links_edit(arcade,$a$p_action in ('read','commit')$a$,$b$p_action in ('read','commit','stroke')$b$);
  perform pg_temp.links_edit(arcade,$a$if p_action='commit' then$a$,$b$if p_action in ('commit','stroke') then$b$);
  perform pg_temp.links_edit(arcade,$a$if r.due_ms is null then$a$,$b$if p_action='stroke' then
       if r.state#>>'{h,rules}' is distinct from 'ptown-golf/1' or r.due_ms is not null
          or expiry is not null or p_expiry is not null
          or not (p_state->'receipts' @> (r.state->'receipts'))
          or (r.state->'receipts') ? (p_state#>>'{cards,0,lastAttempt}')
          or not ((p_state->'receipts') ? (p_state#>>'{cards,0,lastAttempt}'))
       then raise exception 'golf:stale';end if;
       perform private.links_check_stroke(r.state#>'{cards,0}',p_state#>'{cards,0}',p_state#>>'{cards,0,lastAttempt}',false);
     elsif r.due_ms is null then$b$);

  perform pg_temp.links_edit(live_rpc,$a$p_action in ('begin','finish')$a$,$b$p_action in ('begin','finish','stroke')$b$);
  perform pg_temp.links_edit(live_rpc,$a$p_action not in ('begin','finish')$a$,$b$p_action not in ('begin','finish','stroke')$b$);
  perform pg_temp.links_edit(live_step,$a$op not in ('begin','finish','timeout','pause','resume')$a$,
    $b$op not in ('begin','finish','stroke','timeout','pause','resume')$b$);
  perform pg_temp.links_edit(live_step,$a$then raise exception 'golf:turn';end if;$a$,$b$then raise exception 'golf:turn';end if;
   if op='stroke' then
     if prior#>>'{h,rules}' is distinct from 'ptown-golf/1' or m.mode<>'live'
        or (prior->'receipts') ? (next_state->'cards'->seat->>'lastAttempt')
        or not ((next_state->'receipts') ? (next_state->'cards'->seat->>'lastAttempt'))
     then raise exception 'golf:turn';end if;
     perform private.links_check_stroke(prior->'cards'->seat,next_state->'cards'->seat,next_state->'cards'->seat->>'lastAttempt',true);
   end if;$b$);

  perform pg_temp.links_edit(sealed,$a$IF b#>>'{h,number}' IS DISTINCT FROM private.links_number$a$,
    $b$IF p_fingerprint#>>'{intent,type}'='stroke' THEN
      IF c.config->>'version' IS DISTINCT FROM 'ptown-golf/1'
         OR p_fingerprint#>>'{intent,key}' IS DISTINCT FROM p_request::text
         OR part#>>'{board,card,attempt}' IS NOT NULL
         OR b->'score' IS DISTINCT FROM b#>'{card,score}' THEN RAISE EXCEPTION 'delayed:invalid_links_card'; END IF;
      PERFORM private.links_check_stroke(part#>'{board,card}',b->'card',p_request::text,false);
    END IF;
    IF b#>>'{h,number}' IS DISTINCT FROM private.links_number$b$);
  -- The existing event key remains the backstop. Only skip an identical
  -- historical prefix. Undo, correction and terminal event logic is unchanged.
  perform pg_temp.links_edit('private.delayed_capture_reviews()',
    $a$FOR a IN SELECT value FROM jsonb_array_elements(coalesce(NEW.state->'attempts','[]')) WHERE NOT coalesce((value->>'nonCompetitive')::boolean,false) LOOP$a$,
    $b$FOR a IN SELECT value FROM jsonb_array_elements(
     CASE WHEN NEW.game_type='hill-country' AND NEW.config->>'version'='ptown-golf/1' AND TG_OP='UPDATE' THEN
       CASE WHEN NEW.state->'attempts'=OLD.state->'attempts' THEN '[]'::jsonb
            WHEN (NEW.state->'attempts')-(-1)=OLD.state->'attempts' THEN jsonb_build_array(NEW.state#>'{attempts,-1}')
            ELSE coalesce(NEW.state->'attempts','[]') END
     ELSE coalesce(NEW.state->'attempts','[]') END) WHERE NOT coalesce((value->>'nonCompetitive')::boolean,false) LOOP$b$);
end $migration$;
