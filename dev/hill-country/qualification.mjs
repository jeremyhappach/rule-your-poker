import {readFileSync,readdirSync} from 'node:fs'

// For the disposable local Backgammon template only. Hosted Golf is already installed.
export async function installLinks(sql){
 await sql(readFileSync(process.env.HILL_LOCAL_BASELINE,'utf8'))
 const path='supabase/migrations/'
 const install=file=>sql(readFileSync(path+file,'utf8').replaceAll('\r',''))
 // The local template predates the account lock's Kids Corner check.
 const accounts=readFileSync(path+'20261202221343_kid_account_access.sql','utf8').replaceAll('\r','')
 await sql(accounts.slice(accounts.indexOf('CREATE OR REPLACE FUNCTION private.require_account_enabled'),accounts.indexOf('CREATE OR REPLACE FUNCTION public.account_request_guard')))
 await install(readdirSync(path).find(f=>f.endsWith('_hill_country_multiplayer.sql')))
 await install('20261219193718_hill_country_admin_arcade.sql')
 await install('20261220190827_ptown_links_players.sql')
 await sql('set check_function_bodies=on')
}
