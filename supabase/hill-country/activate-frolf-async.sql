-- Run only after the qualified Async service and client are live.
do $enable$
begin
 update private.links_admission set frolf_async=true
 where singleton and enabled and roller_flight and lower_bradley_910 and frolf_shot_modes;
 if not found then raise exception 'Frolf Async prerequisites missing';end if;
end $enable$;
