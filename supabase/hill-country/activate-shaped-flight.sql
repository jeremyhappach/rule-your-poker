-- Only after the compatible production client and service are ready.
update private.links_admission set shaped_flight=true
where singleton and touch_shots
returning shaped_flight,four_throws;
