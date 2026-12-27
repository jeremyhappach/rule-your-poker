-- Only the Async parent selects the money mode. Live still requires a paid table.
-- Keep the installed rule checks, role grants, request receipts and settlement.
do $migration$
declare
  change record;
  body text;
begin
  for change in select * from (values
    ('public.delayed_capabilities()'::regprocedure,
     $src$'id','shootin-stick','stake',5,'realQualified',true,'realOnly',true,$src$,
     $dst$'id','shootin-stick','stake',5,'realQualified',true,'realOnly',false,$dst$),
    ('public.delayed_create(uuid,uuid,boolean,jsonb)'::regprocedure,
     $src$IF NOT p_real_money OR NOT (public.stick_capabilities(null)->>'enabled')::boolean$src$,
     $dst$IF NOT (public.stick_capabilities(null)->>'enabled')::boolean$dst$),
    ('public.delayed_respond(uuid,uuid,text,text)'::regprocedure,
     $src$IF NOT m.real_money OR NOT (public.stick_capabilities(null)->>'enabled')::boolean$src$,
     $dst$IF NOT (public.stick_capabilities(null)->>'enabled')::boolean$dst$),
    ('public.stick_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)'::regprocedure,
     $src$game_type='shootin-stick') and p_actor in(organizer,opponent) and real_money and status in('active','settled') for update$src$,
     $dst$game_type='shootin-stick') and p_actor in(organizer,opponent) and real_money is not null and status in('active','settled') for update$dst$)
  ) as patches(fn,previous,current_text) loop
    body:=pg_get_functiondef(change.fn);
    if cardinality(string_to_array(body,change.previous))=2 and strpos(body,change.current_text)=0 then
      execute replace(body,change.previous,change.current_text);
    elsif strpos(body,change.previous)>0 or cardinality(string_to_array(body,change.current_text))<>2 then
      raise exception 'Unexpected Async admission definition in %',change.fn;
    end if;
  end loop;
end $migration$;
