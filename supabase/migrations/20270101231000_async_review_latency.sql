set local lock_timeout='1200ms';

-- Pair one course's finished holes once per read. Ordinals remain JSON numbers.
-- Load archived cards exactly as the single-event replay gate does.
create or replace function private.links_paired_holes(c private.delayed_children)
returns jsonb[] language plpgsql stable set search_path='' as $$
declare s jsonb:=c.state; players jsonb;
begin
 if s is null and c.terminal then
  select private.links_saved_state(c,dm,hm) into strict s
  from private.hill_matches hm join private.delayed_matches dm on dm.id=hm.session_id
  where hm.dealer_id=c.id;
 end if;
 -- Reading players from a large toasted shot history inside the loop would
 -- decompress that history again for every card.
 players:=s->'players';
 return array(
  select a->'round' from jsonb_array_elements(s->'attempts') a
  where a#>'{board,card,done}'='true' and players ? (a->>'actor')
   and a->'round' is not null
  group by a->'round' having count(distinct a->>'actor')=2
 );
end $$;
revoke all on function private.links_paired_holes(private.delayed_children)
 from public,anon,authenticated,service_role;

create or replace function private.links_hole_paired(c private.delayed_children, ordinal int)
returns boolean language sql stable set search_path='' as $$
 select coalesce(to_jsonb(ordinal)=any(private.links_paired_holes(c)),false)
$$;

-- Home only calls this for a recognized Links/Frolf card. Both the count and
-- visibility use current (correction-aware) events and the viewer's own receipt.
create or replace function private.links_review_card(c private.delayed_children, who uuid)
returns jsonb language sql stable set search_path='' as $$
 with pairs as materialized (
  select private.links_paired_holes(c) holes, private.delayed_ordered_reviews(c) ordered
 ), reviews as materialized (
  select e.actor,e.round,e.kind,v.event_id is not null seen
  from private.delayed_current_review_events e cross join pairs p
  left join private.delayed_review_seen v on v.event_id=e.id and v.viewer=who
  where e.child_id=c.id and (c.terminal and e.kind='child'
   or e.kind='attempt' and e.actor<>who and to_jsonb(e.round)=any(p.holes))
 ), cards as materialized (
  select a->>'actor' player, (a->>'round')::int hole, (a->>'score')::int strokes, a->'at' played,
   a->>'actor'=who::text or exists(
    select from reviews e where e.seen and e.kind='attempt'
     and e.actor::text=a->>'actor' and e.round=(a->>'round')::int
   ) visible
  from jsonb_array_elements(c.state->'attempts') a where a#>'{board,card,done}'='true'
 ), players as (
  select p.id, count(hole) completed,
   count(hole) filter(where not visible and (not c.terminal or to_jsonb(hole)=any(pair.holes))) pending,
   coalesce(sum(strokes) filter(where visible),0) total
  from jsonb_array_elements_text(c.state->'players') p(id) cross join pairs pair
  left join cards on cards.player=p.id group by p.id
 )
 select jsonb_build_object('scores',jsonb_object_agg(id,total),'completedRounds',jsonb_object_agg(id,completed),
  'pendingResults',jsonb_object_agg(id,pending),
  'reviewCount',(select count(*) from reviews cross join pairs where not seen and (kind='child' or ordered)),
  'holeResults',(select coalesce(jsonb_agg(jsonb_build_object('actor',player,'hole',hole,'score',strokes,'at',played)
    order by hole,player),'[]') from cards where visible))
 from players
$$;

-- Replace only the measured predicates and projections. Keep existing grants,
-- viewer authorization, snapshots, redaction and non-course review rules.
do $patch$
declare p record; src text;
begin
 for p in select * from (values
  ('private.async_match_attention(uuid,uuid)'::regprocedure,
   $a$AND private.delayed_reviews_complete(m.id,who)
     AND NOT EXISTS(SELECT FROM private.delayed_current_finale_seen seen WHERE seen.match_id=m.id AND seen.viewer=who)$a$,
   $b$AND CASE WHEN NOT EXISTS(SELECT FROM private.delayed_current_finale_seen seen WHERE seen.match_id=m.id AND seen.viewer=who)
      THEN private.delayed_reviews_complete(m.id,who) ELSE false END$b$),
  ('private.async_match_attention(uuid,uuid)'::regprocedure,
   $a$WHERE e.match_id=m.id AND (c.terminal AND e.kind='child'
      OR private.delayed_ordered_reviews(c) AND e.kind='attempt' AND e.actor<>who)
     AND CASE WHEN NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=e.id AND seen.viewer=who)
      THEN private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who)$a$,
   $b$WHERE e.match_id=m.id AND (c.terminal AND e.kind='child' OR e.kind='attempt' AND e.actor<>who)
     AND CASE WHEN NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=e.id AND seen.viewer=who)
      THEN (e.kind='child' OR private.delayed_ordered_reviews(c))
       AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who)$b$),
  ('private.delayed_reviews_complete(uuid,uuid)'::regprocedure,
   $a$AND (e.kind='child' OR e.kind='attempt' AND e.actor<>who AND EXISTS(SELECT FROM private.delayed_children c WHERE c.id=e.child_id AND private.delayed_ordered_reviews(c)) AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who))
  AND NOT EXISTS(SELECT FROM private.delayed_review_seen s WHERE s.event_id=e.id AND s.viewer=who)$a$,
   $b$AND CASE WHEN NOT EXISTS(SELECT FROM private.delayed_review_seen s WHERE s.event_id=e.id AND s.viewer=who)
   THEN (e.kind='child' OR e.kind='attempt' AND e.actor<>who AND EXISTS(SELECT FROM private.delayed_children c WHERE c.id=e.child_id AND private.delayed_ordered_reviews(c)) AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who))
   ELSE false END$b$),
  ('public.delayed_home(uuid)'::regprocedure,
   $a$f uuid;viewed boolean;$a$, $b$f uuid;viewed boolean;course_card jsonb;$b$),
  ('public.delayed_home(uuid)'::regprocedure,
   $a$item:=item||jsonb_build_object('reviewCount',(SELECT count(*) FROM private.delayed_current_review_events e
  WHERE e.child_id=c.id AND (c.terminal AND e.kind='child' OR private.delayed_ordered_reviews(c) AND e.kind='attempt' AND e.actor<>who)
   AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who)
   AND NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=e.id AND seen.viewer=who)));$a$,
   $b$IF c.game_type='hill-country' AND (c.config->>'version'='ptown-golf/1' OR private.frolf_async_round(c.config)) AND c.state IS NOT NULL THEN
  course_card:=private.links_review_card(c,who);
 ELSE
  course_card:='{}';
  item:=item||jsonb_build_object('reviewCount',(SELECT count(*) FROM private.delayed_current_review_events e
   WHERE e.child_id=c.id AND (c.terminal AND e.kind='child' OR private.delayed_ordered_reviews(c) AND e.kind='attempt' AND e.actor<>who)
    AND CASE WHEN NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=e.id AND seen.viewer=who)
     THEN private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who) ELSE false END));
 END IF;$b$),
  ('public.delayed_home(uuid)'::regprocedure,
   $a$|| CASE WHEN c.game_type='hill-country' AND (c.config->>'version'='ptown-golf/1' OR private.frolf_async_round(c.config)) AND c.state IS NOT NULL
     THEN private.links_review_card(c,who) ELSE '{}'::jsonb END);$a$,
   $b$|| course_card);$b$),
  ('public.delayed_reviews(uuid)'::regprocedure,
   $a$who uuid:=auth.uid();answer jsonb;$a$, $b$who uuid:=auth.uid();answer jsonb;paired jsonb[];$b$),
  ('public.delayed_reviews(uuid)'::regprocedure,
   $a$SELECT coalesce(jsonb_agg(jsonb_build_object('id',e.id$a$,
   $b$IF c.game_type='hill-country' AND (c.config->>'version'='ptown-golf/1' OR private.frolf_async_round(c.config)) THEN
  paired:=private.links_paired_holes(c);
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',e.id$b$),
  ('public.delayed_reviews(uuid)'::regprocedure,
   $a$AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who);$a$,
   $b$AND CASE WHEN paired IS NOT NULL AND e.kind='attempt' AND e.actor<>who
  THEN to_jsonb(e.round)=ANY(paired)
  ELSE private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who) END;$b$)
 ) as changes(target,before_sql,after_sql)
 loop
  src:=replace(pg_get_functiondef(p.target),chr(13),'');
  if strpos(src,p.after_sql)>0 then continue; end if;
  if cardinality(string_to_array(src,p.before_sql))<>2 then
   raise exception 'Unexpected Async review definition: % (%)',p.target,p.before_sql;
  end if;
  execute replace(src,p.before_sql,p.after_sql);
 end loop;
end $patch$;
