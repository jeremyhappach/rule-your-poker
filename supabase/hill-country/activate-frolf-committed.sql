-- Run only after verifying the production service and client.
do $activate$
begin
 update private.links_admission set committed_throws=true
 where singleton and roller_flight and frolf_shot_modes and four_throws and lower_bradley_910;
 if not found or private.frolf_profile('{}',false)->>'discFlight' is distinct from 'bag/8'
 then raise exception 'Frolf activation failed';end if;
end $activate$;
select private.frolf_profile('{}',false) as new_round,
 private.frolf_profile('{"difficulty":"medium","discFlight":"bag/7"}',true) as saved_round;
