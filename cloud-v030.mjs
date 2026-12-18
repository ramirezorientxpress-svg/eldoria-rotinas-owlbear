import {createClient} from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {makeStore,combineRoom,migrationStatus} from "./store-v030.mjs";
export const supabase=createClient("https://tuyigrsxvwcskahzczbv.supabase.co","sb_publishable_2JFGcYHs2029yC8AEFqZKg_N6tKKQHi",{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:"eldoria-v030-auth"}});
export async function session(){
 const {data,error}=await supabase.auth.getSession();
 if(error)throw Error(error.message);
 return data.session;
}
export async function context(OBR){
 const s=await session();
 if(!s)throw Error("Entre na conta de mestre do Supabase.");
 if(await OBR.player.getRole()!=="GM")throw Error("Somente o mestre pode usar as rotinas.");
 const roomId=await OBR.room.id;
 if(typeof roomId!=="string"||!roomId)throw Error("Não foi possível identificar a sala.");
 const uid=s.user.id,key="eldoria-v030-active:"+uid+":"+roomId;
 return {s,roomId,uid,store:makeStore(supabase,roomId,uid),enabled:()=>localStorage.getItem(key)==="yes",setEnabled:v=>{if(v)localStorage.setItem(key,"yes");else localStorage.removeItem(key)}};
}
export async function readRoom(OBR,requireEnabled=true){
 const c=await context(OBR);
 if(requireEnabled&&!c.enabled())throw Error("Automação da nuvem ainda não ativada neste navegador.");
 const raw=await OBR.room.getMetadata(),records=await c.store.read();
 if(requireEnabled&&(!c.enabled()||!migrationStatus(raw,records).ready))throw Error("Migração pendente ou automação desativada.");
 return combineRoom(raw,records);
}
