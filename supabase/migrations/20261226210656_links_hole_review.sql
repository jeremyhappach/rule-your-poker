-- A timeout advances the shared round and can retain partially played cards.
-- Only two completed cards for the same ordinal authorize an opponent replay.
create or replace function private.links_hole_paired(c private.delayed_children, ordinal int)
returns boolean language plpgsql stable set search_path='' as $$
declare s jsonb:=c.state;
begin
 if s is null and c.terminal then
  select private.links_saved_state(c,dm,hm) into strict s
  from private.hill_matches hm join private.delayed_matches dm on dm.id=hm.session_id
  where hm.dealer_id=c.id;
 end if;
 return (select count(distinct a->>'actor')=2
  from jsonb_array_elements(s->'attempts') a
  where a->'round'=to_jsonb(ordinal) and a#>'{board,card,done}'='true'
   and (s->'players') ? (a->>'actor'));
end $$;
revoke all on function private.links_hole_paired(private.delayed_children,int) from public,anon,authenticated,service_role;

-- Project the same per-viewer receipts into match home and completed records.
-- Pending counts can indicate progress but never contribute strokes.
create or replace function private.links_review_card(c private.delayed_children, who uuid)
returns jsonb language sql stable set search_path='' as $$
 with cards as (
  select a->>'actor' player, (a->>'round')::int hole, (a->>'score')::int strokes, a->'at' played,
   case when a->>'actor'=who::text then true else exists(
    select from private.delayed_current_review_events e join private.delayed_review_seen v
     on v.event_id=e.id and v.viewer=who
    where e.child_id=c.id and e.kind='attempt' and e.actor::text=a->>'actor' and e.round=(a->>'round')::int
     and private.delayed_take_two_review_allowed(row(e.*)::private.delayed_review_events,who)
   ) end visible
  from jsonb_array_elements(c.state->'attempts') a where a#>'{board,card,done}'='true'
 ), players as (
  select p.id, count(hole) completed,
   count(hole) filter(where not visible and (not c.terminal or private.links_hole_paired(c,hole))) pending,
   coalesce(sum(strokes) filter(where visible),0) total
  from jsonb_array_elements_text(c.state->'players') p(id) left join cards on cards.player=p.id group by p.id
 )
 select jsonb_build_object('scores',jsonb_object_agg(id,total),'completedRounds',jsonb_object_agg(id,completed),
  'pendingResults',jsonb_object_agg(id,pending),
  'holeResults',(select coalesce(jsonb_agg(jsonb_build_object('actor',player,'hole',hole,'score',strokes,'at',played)
    order by hole,player),'[]') from cards where visible))
 from players
$$;
revoke all on function private.links_review_card(private.delayed_children,uuid) from public,anon,authenticated,service_role;

-- Extend the existing review owners without replacing unrelated games or grants.
create or replace function pg_temp.links_review_patch(target regprocedure,anchor text,replacement text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(target),chr(13),'');
begin
 if strpos(src,replacement)>0 then return; end if;
 if cardinality(string_to_array(src,anchor))<>2 then raise exception 'Links: unexpected definition % (%)',target,anchor; end if;
 execute replace(src,anchor,replacement);
end $$;

select pg_temp.links_review_patch('private.delayed_take_two_review_allowed(private.delayed_review_events,uuid)',
 $a$SELECT CASE WHEN private.delayed_sealed(c) THEN e.actor=who$a$,
 $b$SELECT CASE WHEN c.game_type='hill-country' AND c.config->>'version'='ptown-golf/1'
   AND e.kind='attempt' AND e.actor<>who THEN private.links_hole_paired(c,e.round)
  WHEN private.delayed_sealed(c) THEN e.actor=who$b$);

select pg_temp.links_review_patch('public.delayed_home(uuid)',
 $a$'result',CASE WHEN viewed THEN item->'result' ELSE NULL END));$a$,
 $b$'result',CASE WHEN viewed THEN item->'result' ELSE NULL END)
  || CASE WHEN c.game_type='hill-country' AND c.config->>'version'='ptown-golf/1' AND c.state IS NOT NULL
     THEN private.links_review_card(c,who) ELSE '{}'::jsonb END);$b$);

-- Only change the local record used to render history. A settled forfeit
-- still reports the actual winner and payout, never a sealed hole or trace.
select pg_temp.links_review_patch('public.delayed_match_record(uuid,uuid)',
 $a$scores:=CASE$a$,
 $b$IF c.game_type='hill-country' AND c.config->>'version'='ptown-golf/1' THEN
    c.state:=c.state||jsonb_build_object('totals',item->'scores','attempts',
     (SELECT coalesce(jsonb_agg(a),'[]') FROM jsonb_array_elements(c.state->'attempts') a
      WHERE a->>'actor'=who::text OR EXISTS(
       SELECT FROM jsonb_array_elements(item->'holeResults') shown
        WHERE shown->'actor'=a->'actor' AND shown->'hole'=a->'round')));
   END IF;
   scores:=CASE$b$);
