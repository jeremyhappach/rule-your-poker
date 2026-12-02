/** Server-only page admission cookie; it carries no client-supplied access flags. */
export async function syncPageSession(token:string|null){
 const response=await fetch('/api/account-access',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({op:token?'page-session':'page-logout'})});
 if(!response.ok)throw Error('Your page session could not be checked. Please retry.');
}
