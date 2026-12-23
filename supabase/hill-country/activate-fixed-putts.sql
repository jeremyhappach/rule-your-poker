-- Only after production serves the fixed/2 simulation and meter.
update private.links_admission set fixed_putts=true where singleton
returning fixed_putts;
