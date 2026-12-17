import {KEY,plan,readClock} from "./logic.mjs";
export async function apply(OBR, {force=false,manualTime=null}={}) {
 if(await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady())return {status:"unavailable"};
 const room=await OBR.room.getMetadata();
 const cfg=(await OBR.scene.getMetadata())[KEY];
 const t=manualTime??readClock(room,room[KEY]?.mapping);
 const p=plan(cfg,t,force);
 if(p.status!=="apply")return p;
 const items=await OBR.scene.items.getItems([cfg.tokenId]);
 const item=items.find(i=>i.id===cfg.tokenId&&i.layer==="CHARACTER");
 if(!item)return {status:"missing-token"};
 // Before writing, check that configuration has not changed while reading.
 const latest=(await OBR.scene.getMetadata())[KEY];
 if(JSON.stringify(cfg)!==JSON.stringify(latest))return {status:"changed"};
 await OBR.scene.items.updateItems([cfg.tokenId],draft=>{
  for(const i of draft)if(i.id===cfg.tokenId&&i.layer==="CHARACTER"){
   i.visible=p.visible;
   if(p.position)i.position={...p.position};
  }
 });
 const after=(await OBR.scene.getMetadata())[KEY];
 if(JSON.stringify(cfg)===JSON.stringify(after))await OBR.scene.setMetadata({[KEY]:{...cfg,lastBlock:p.block.start}});
 return p;
}
