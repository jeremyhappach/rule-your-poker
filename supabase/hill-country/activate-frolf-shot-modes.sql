-- Held for the combined course and editor release. Only new rounds opt in.
update private.links_admission set four_throws=true,frolf_shot_modes=true
where singleton and touch_shots and shaped_flight
returning four_throws, frolf_shot_modes;
