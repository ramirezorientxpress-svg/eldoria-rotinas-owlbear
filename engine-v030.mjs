import {canonical} from "./store-v030.mjs";
import {SCENE,clock,npcs,plan} from "./logic-v030.mjs";
export async function syncScene(OBR,cache=new Map(),force=false,readRoom=()=>OBR.room.getMetadata()){
 if(await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady())return [];
 const scene=(await OBR.scene.getMetadata())[SCENE];
 if(!scene?.id)return [];
 const room=await readRoom(),t=clock(room),all=npcs(room);
 const results=[],writes=[];
 for(const n of all){
  const p=plan(n,scene,t);
  if(p.status!=="apply"){results.push({npc:n.id,status:p.status});continue}
  const k=scene.id+":"+n.id;
  if(!force&&cache.get(k)===p.signature)continue;
  writes.push({n,p,k});
 }
 // If a token was accidentally registered to two NPCs, do not write it.
 const tokenCounts=new Map();
 for(const b of Object.values(scene.bindings||{}))if(b.tokenId)tokenCounts.set(b.tokenId,(tokenCounts.get(b.tokenId)||0)+1);
 const eligible=writes.filter(w=>tokenCounts.get(w.p.id)===1);
 if(!eligible.length)return results;
 const ids=eligible.map(w=>w.p.id);
 const current=await OBR.scene.items.getItems(ids);
 const map=new Map(current.filter(i=>i.layer==="CHARACTER").map(i=>[i.id,i]));
 const present=eligible.filter(w=>map.has(w.p.id));
 // Recheck scene and configurations before a write, including actual clock.
 if(!await OBR.scene.isReady())return results;
 const latestScene=(await OBR.scene.getMetadata())[SCENE];
 if(canonical(scene)!==canonical(latestScene))return results;
 const latestRoom=await readRoom();
 if(clock(latestRoom)!==t||present.some(w=>canonical(latestRoom["br.eldoria.npc-routines/v2/npc/"+w.n.id])!==canonical(w.n)))return results;
 if(present.length){
  const plans=new Map(present.map(w=>[w.p.id,w.p]));
  await OBR.scene.items.updateItems([...plans.keys()],draft=>{
   for(const i of draft){
    const p=plans.get(i.id);
    if(!p||i.layer!=="CHARACTER")continue;
    i.visible=p.visible;
    if(p.position)i.position={...p.position};
   }
  });
  for(const w of present){cache.set(w.k,w.p.signature);results.push({npc:w.n.id,status:w.p.visible?"visible":"hidden",warning:w.p.warning})}
 }
 for(const w of eligible.filter(w=>!map.has(w.p.id)))results.push({npc:w.n.id,status:"missing-token"});
 return results;
}
