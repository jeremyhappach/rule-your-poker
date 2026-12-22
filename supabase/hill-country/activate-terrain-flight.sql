-- Run after production serves the matching Links reducer. Existing cards
-- and previously accepted offers keep their original configuration.
update private.links_admission set terrain_flight=true where singleton
returning terrain_flight;
