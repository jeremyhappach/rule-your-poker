-- Run after deploying both clients and the server. Existing cards keep their profile.
update private.links_admission set four_throws=true where singleton and touch_shots
returning four_throws;
