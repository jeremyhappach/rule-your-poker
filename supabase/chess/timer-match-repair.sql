-- Run only after the matching Chess client has been published.
DO $repair$
DECLARE before_c private.delayed_children; after_c private.delayed_children; parent_i private.delayed_matches;
BEGIN
 IF EXISTS(SELECT FROM private.chess_timer_changes WHERE id='8bf26b0c-16d2-42bc-bda5-266d05b635d6') THEN RETURN;END IF;
 SELECT * INTO STRICT parent_i FROM private.delayed_matches WHERE id='5cfb9b92-e76a-4810-8046-6cbff712cb17' FOR UPDATE;
 SELECT * INTO STRICT before_c FROM private.delayed_children WHERE id='6c73f263-4a28-4105-8987-8e80c2ab8ea6' FOR UPDATE;
 IF parent_i.status<>'active' OR NOT parent_i.real_money OR before_c.revision<>128 OR before_c.terminal
 OR before_c.state->>'phase'<>'playing' OR jsonb_array_length(before_c.state->'moves')<>59
 OR before_c.actor<>'d7dc1928-3727-4351-b0ff-0e80c81c2953'
 OR NOT EXISTS(SELECT FROM private.delayed_corrections WHERE id='10eb86eb-5d8b-4c28-b1be-423ef1beca58' AND child_id=before_c.id)
 THEN RAISE EXCEPTION 'chess_timer:restored_match_changed';END IF;
 UPDATE private.delayed_children SET state=state||'{"timingPolicy":"play-timer-off/1"}',revision=revision+1 WHERE id=before_c.id RETURNING * INTO after_c;
 IF (before_c.state-ARRAY['timingPolicy','deadline','clockDuration']) IS DISTINCT FROM (after_c.state-ARRAY['timingPolicy','deadline','clockDuration'])
 OR before_c.config IS DISTINCT FROM after_c.config THEN RAISE EXCEPTION 'chess_timer:gameplay_changed';END IF;
 INSERT INTO private.chess_timer_changes(id,child_id,actor,reason,before_child,after_child)
 VALUES('8bf26b0c-16d2-42bc-bda5-266d05b635d6',before_c.id,'d7dc1928-3727-4351-b0ff-0e80c81c2953',
 'Jeremy approved disabling the play timer for his restored Chess match against mcru81 on December 7, 2026.',to_jsonb(before_c),to_jsonb(after_c));
 UPDATE private.delayed_matches SET revision=revision+1 WHERE id=parent_i.id;
 PERFORM private.delayed_notify(parent_i.id);
END $repair$;
