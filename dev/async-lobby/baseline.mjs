import {readFileSync} from 'node:fs';
// The existing Tri Fast test clone has the deployed match reader but predates
// several projection definitions. Supply those from the pinned repository.
function between(file,start,end){
 const sql=readFileSync('supabase/migrations/'+file+'.sql','utf8').replaceAll('\r','');
 const a=sql.indexOf(start),b=sql.indexOf(end,a+start.length);
 if(a<0||b<0)throw Error('Missing baseline '+file);
 return sql.slice(a,b);
}
export const baseline=[
 'alter table public.platform_notifications add column if not exists registration_user_id uuid;',
 between('20261124164546_async_completed_results_latest_turn','CREATE OR REPLACE FUNCTION private.delayed_words_reveal_state','CREATE OR REPLACE FUNCTION public.delayed_load'),
 between('20261201235035_async_regular_results_and_bonus_flow','CREATE OR REPLACE FUNCTION private.delayed_regular_rounds','REVOKE ALL ON FUNCTION private.delayed_regular_rounds'),
 between('20261107034130_async_turn_notification_opponents','CREATE OR REPLACE FUNCTION private.async_opponent_name','REVOKE ALL'),
 between('20261107172637_async_bell_pending_invitation_delete','CREATE OR REPLACE FUNCTION public.platform_notification_center','-- Only proven sender cancellations'),
 between('20261129194502_async_actionable_match_badges','CREATE OR REPLACE FUNCTION private.async_match_attention','-- Baseline current results'),
 between('20261127225944_async_simultaneous_sealed_rounds','CREATE OR REPLACE FUNCTION public.delayed_home_before_reviews','CREATE OR REPLACE FUNCTION public.delayed_home(p_match'),
 readFileSync('supabase/migrations/20261130182328_async_lobby_attention_reconciliation.sql','utf8')
].join('\n');
