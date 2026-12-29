// Auth tokens are verified by the existing shared Supabase Auth service, not decoded as trusted claims.
const AUTH_URL='https://eybzbtyfafmqbkulyvog.supabase.co/auth/v1/user';
export interface AccountEnv{ENDZONE_ACCOUNT_KEY?:string;ENDZONE_AUTH_PUBLIC_KEY?:string}
export const accountEnabled=(env:AccountEnv)=>Boolean(env.ENDZONE_AUTH_PUBLIC_KEY&&/^[a-f0-9]{64}$/.test(env.ENDZONE_ACCOUNT_KEY??''));
export async function verifiedAccount(jwt:string,env:AccountEnv,fetcher:typeof fetch=fetch):Promise<string|null>{
 if(!accountEnabled(env)||jwt.length>8192||!/^[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+$/.test(jwt))return null;
 try{
  const response=await fetcher(AUTH_URL,{headers:{Authorization:'Bearer '+jwt,apikey:env.ENDZONE_AUTH_PUBLIC_KEY!},redirect:'manual',signal:AbortSignal.timeout(5000)});
  if(!response.ok)return null;
  const user=await response.json() as {id?:unknown;is_anonymous?:unknown;role?:unknown};
  return typeof user.id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(user.id)&&user.is_anonymous!==true&&user.role==='authenticated'?user.id.toLowerCase():null;
 }catch{return null;}
}
export async function accountCredential(userId:string,env:AccountEnv){
 if(!accountEnabled(env))throw Error('ACCOUNT_AUTH_DISABLED');
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.ENDZONE_ACCOUNT_KEY!),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const bytes=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode('endzone-preview-account-v1:'+userId));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
