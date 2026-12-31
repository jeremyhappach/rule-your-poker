-- After verifying the matching service and production client.
do $enable$
begin
 update private.links_admission set roller_flight=true
 where singleton and frolf_shot_modes and lower_bradley_910 and four_throws and shaped_flight and touch_shots;
 if not found then raise exception 'Frolf version mismatch';end if;
 update private.arcade_rulesets set enabled=true where id='bowling/3' and game='bowling';
 if not found then raise exception 'Bowling version mismatch';end if;
end $enable$;
