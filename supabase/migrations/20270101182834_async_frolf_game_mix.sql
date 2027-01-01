-- Shared hill-country transport stays intact. Only the compact cards omit
-- the frozen config, so give Bradley rounds a display key there on read.
set local lock_timeout = '1500ms';

do $migration$
declare
  target regprocedure;
  src text;
  anchor text;
  replacement text;
begin
  for target, anchor, replacement in values
    ('public.delayed_lobby()'::regprocedure,
     $old$) ORDER BY c.ordinal),'[]'::jsonb) lineup$old$,
     $new$) || CASE WHEN c.game_type='hill-country' AND private.frolf_async_round(c.config)
      THEN jsonb_build_object('displayGame','frolf') ELSE '{}'::jsonb END
      ORDER BY c.ordinal),'[]'::jsonb) lineup$new$),
    ('public.delayed_archive_page(uuid,timestamptz,uuid)'::regprocedure,
     $old$'game',game_type) ORDER BY ordinal)$old$,
     $new$'game',game_type)
     || CASE WHEN game_type='hill-country' AND private.frolf_async_round(config)
      THEN jsonb_build_object('displayGame','frolf') ELSE '{}'::jsonb END
      ORDER BY ordinal)$new$)
  loop
    -- Keep the installed viewer filters, redactions, cursors and privileges.
    src := pg_get_functiondef(target);
    if strpos(src, replacement)>0 then continue; end if;
    if cardinality(string_to_array(src, anchor))<>2 then
      raise exception 'Unexpected Async lineup projection in %', target;
    end if;
    execute replace(src, anchor, replacement);
  end loop;
end
$migration$;
