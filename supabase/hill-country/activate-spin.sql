-- New rounds only, after the production client and server support terrain/4.
do $activate$
begin
  update private.links_admission set ball_spin=true
  where singleton and terrain_flight and wind_elevation;
  if not found or private.links_new_flight()#>>'{flight,version}' is distinct from 'terrain/4'
  then raise exception 'Links spin admission failed'; end if;
end $activate$;
select ball_spin,private.links_new_flight()#>>'{flight,version}' as version
from private.links_admission where singleton;
