-- Only after the compatible server and client are published. Set false to
-- return new admissions to the prior course without touching saved games.
update private.links_admission set classic_bradley=true where singleton
returning classic_bradley,open_woods,fixed_putts,adjustable_loft;
