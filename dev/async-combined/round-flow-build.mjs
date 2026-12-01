import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {createHash} from 'node:crypto';
const base=JSON.parse(read('dev/async-combined/round-flow-preimages.json','utf8'));
const bonus=read('dev/async-combined/round-flow-bonus-preimage.sql','utf8').replaceAll('\r\n','\n');
const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Missing anchor: '+a);return s.replace(a,b);};
const changedBonus=replace(bonus,'BEGIN',`DECLARE person text;qualified text[]:='{}';
BEGIN`);
const candidateBonus=replace(changedBonus," RETURN private.optional_bonus_winner",` -- Simultaneous Async freezes a sole qualifier's regular-round win. The
 -- existing terminal continuation records the bonus as noncompetitive.
 IF s->>'version'='delayed/sealed/1' AND game='tri-towers' THEN
  IF coalesce(cfg->>'version','') NOT IN('tri-towers/2','tri-towers/3','tri-towers/4','tri-towers/5') OR jsonb_array_length(s->'players')<>2 THEN RETURN NULL;END IF;
  FOR person IN SELECT jsonb_array_elements_text(s->'players') LOOP
   IF (SELECT array_agg(DISTINCT (a->>'round')::int ORDER BY (a->>'round')::int) FROM jsonb_array_elements(s->'attempts') a WHERE a->>'actor'=person) IS DISTINCT FROM ARRAY[1,2]
    OR s->'totals'->>person IS NULL OR (s->'totals'->>person)::bigint<0 THEN RETURN NULL;END IF;
   IF private.tri_towers_bonus_qualified_v2((s->'totals'->>person)::bigint,cfg) THEN qualified:=array_append(qualified,person);END IF;
  END LOOP;
  RETURN CASE WHEN cardinality(qualified)=1 THEN qualified[1] END;
 END IF;
 RETURN private.optional_bonus_winner`);
const home=replace(base.delayed_home,"IF private.delayed_ordered_reviews(c) THEN item:=item||jsonb_build_object('flowVersion','delayed/sealed/1');END IF;",`IF private.delayed_ordered_reviews(c) THEN item:=item||jsonb_build_object('flowVersion','delayed/sealed/1',
  'regularRounds',private.delayed_regular_rounds(c),
  'regularComplete',CASE WHEN c.game_type='five-alive' THEN coalesce((c.state#>>'{fiveAlive,current}')::int,0)>=3
   ELSE (c.state->>'round')::int>private.delayed_regular_rounds(c) END);END IF;`);
const guard=(name,source)=>`IF md5(pg_get_functiondef('${name}'::regprocedure)) IS DISTINCT FROM '${createHash('md5').update(source).digest('hex')}' THEN RAISE EXCEPTION 'async_round_flow:preimage_changed ${name}';END IF;`;
const sql=`-- Approved Async round flow. No historical data or ACK mutations.
DO $$ BEGIN
${guard('private.optional_bonus_async_actor(text,jsonb,jsonb)',bonus)}
${guard('public.delayed_home(uuid)',base.delayed_home)}
END $$;

CREATE OR REPLACE FUNCTION private.delayed_regular_rounds(c private.delayed_children) RETURNS integer LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE c.game_type WHEN 'tri-towers' THEN (c.config->>'stages')::int
 WHEN 'quintzee' THEN private.quintzee_required_rounds(0)
 WHEN 'boxdrop' THEN private.boxdrop_required_rounds(0)
 WHEN 'mega-card-golf' THEN (c.config#>>'{course,holes}')::int
 WHEN 'five-alive' THEN 3 WHEN 'take-two' THEN 3 WHEN 'crib-lab' THEN 3 WHEN 'chucky-showdown' THEN 3
 ELSE (c.config->>'rounds')::int END
$$;
REVOKE ALL ON FUNCTION private.delayed_regular_rounds(private.delayed_children) FROM PUBLIC,anon,authenticated,service_role;

${candidateBonus.trimEnd()};

${home.trimEnd()};
`;
write('supabase/delayed/round-flow.sql',sql);
console.log('Built guarded round-flow candidate');
