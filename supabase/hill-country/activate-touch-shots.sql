-- Only after both server and browser support terrain/7 and bag/2.
begin;
set local lock_timeout='1500ms';
update private.links_admission set touch_shots=true where singleton;
commit;
