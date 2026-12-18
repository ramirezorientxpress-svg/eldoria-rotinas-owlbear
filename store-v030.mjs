import {PREFIX,npcKey,npcs} from "./logic-v030.mjs";
const columns="npc_id,revision,data";
export const canonical=value=>JSON.stringify(value,(_,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const fail=(e)=>{if(e)throw Error(e.message||String(e))};
export function checkedRecord(row){
 const n=row?.data;
 if(!n?.id||n.id!==row.npc_id||!Number.isInteger(n.revision)||n.revision!==row.revision||!Array.isArray(n.locations)||!Array.isArray(n.schedule)||typeof n.name!=="string")throw Error("Registro inválido no Supabase; automação interrompida.");
 return n;
}
export function combineRoom(raw,records){
 return {...Object.fromEntries(Object.entries(raw||{}).filter(([k])=>!k.startsWith(PREFIX))),...Object.fromEntries(records.map(n=>[npcKey(n.id),n]))};
}
export function migrationStatus(raw,records){
 const old=npcs(raw),known=new Map(records.map(n=>[n.id,n]));
 const missing=old.filter(n=>!known.has(n.id));
 const different=old.filter(n=>known.has(n.id)&&canonical(known.get(n.id))!==canonical(n));
 return {legacy:old.length,cloud:records.length,missing,different,ready:missing.length===0};
}
export function makeStore(client,roomId,userId){
 if(typeof roomId!=="string"||!roomId||!userId)throw Error("Sala ou usuário indisponível.");
 const table=()=>client.from("eldoria_npcs");
 const scope=q=>q.eq("owner_id",userId).eq("room_id",roomId);
 const row=n=>({owner_id:userId,room_id:roomId,npc_id:n.id,revision:n.revision,data:n,updated_at:new Date().toISOString()});
 async function read(){
  const records=[];const batch=500;
  for(let offset=0;;offset+=batch){
   const {data,error}=await scope(table().select(columns)).order("npc_id").range(offset,offset+batch-1);fail(error);
   if(!Array.isArray(data))throw Error("Resposta inválida do banco.");
   records.push(...data.map(checkedRecord));if(data.length<batch)return records;
  }
 }
 async function save(n,create=false){
  const next={...n,revision:(n.revision||0)+1};
  const q=create?table().insert(row(next)):scope(table().update({revision:next.revision,data:next,updated_at:new Date().toISOString()})).eq("npc_id",n.id).eq("revision",n.revision);
  const {data,error}=await q.select(columns);fail(error);
  if(!Array.isArray(data)||data.length!==1||canonical(checkedRecord(data[0]))!==canonical(next))throw Error("Gravação não confirmada ou NPC alterado em outro dispositivo. Atualize o painel antes de tentar novamente.");
  return next;
 }
 async function migrate(raw){
  const before=await read(), {missing}=migrationStatus(raw,before);
  if(missing.length){
   for(let i=0;i<missing.length;i+=100){
    const {error}=await table().upsert(missing.slice(i,i+100).map(row),{onConflict:"owner_id,room_id,npc_id",ignoreDuplicates:true});fail(error);
   }
  }
  const after=await read(),known=new Map(after.map(n=>[n.id,n]));
  if(missing.some(n=>!known.has(n.id)||canonical(known.get(n.id))!==canonical(n)))throw Error("Migração não conferida: os registros originais foram preservados. Não ative a automação.");
  const result=migrationStatus(raw,after);
  if(!result.ready)throw Error("Ainda existem NPCs não copiados.");
  return {...result,copied:missing.length};
 }
 return {read,save,migrate};
}
