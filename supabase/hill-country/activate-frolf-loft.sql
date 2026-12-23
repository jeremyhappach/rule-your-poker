-- Run only once production serves the angle/1 simulator and controls.
update private.links_admission set adjustable_loft=true where singleton
returning adjustable_loft, private.frolf_new_loft();
