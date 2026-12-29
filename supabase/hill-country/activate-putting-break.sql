-- Enable only when production can resume all previous flight versions.
do $activate$
begin
  update private.links_admission set putting_break=true
  where singleton and terrain_flight and wind_elevation and ball_spin;
  if not found or private.links_new_flight()#>>'{flight,version}' is distinct from 'terrain/5'
  then raise exception 'Links putting admission failed'; end if;
end $activate$;
select putting_break,private.links_new_flight()#>>'{flight,version}' as version
from private.links_admission where singleton;
