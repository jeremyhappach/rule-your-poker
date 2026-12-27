-- Run only after both production bundles support the new revision.
-- Set bradley_open_fairways=false to revert only new rounds to park/1998-1.
update private.links_admission set bradley_open_fairways=true
where singleton and classic_bradley
returning classic_bradley,bradley_open_fairways,open_woods,fixed_putts,adjustable_loft;
