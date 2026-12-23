-- Run after production serves park/2. Only new Bradley admissions opt in.
update private.links_admission set open_woods=true where singleton
returning open_woods, private.frolf_new_woods('0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530');
