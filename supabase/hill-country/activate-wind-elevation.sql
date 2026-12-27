-- Only after production can read both flight versions.
update private.links_admission set wind_elevation=true
where singleton and terrain_flight
returning wind_elevation,terrain_flight;
