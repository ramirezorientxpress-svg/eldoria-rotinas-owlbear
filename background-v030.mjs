import OBR from "https://esm.sh/@owlbear-rodeo/sdk@3.1.0";
import {syncScene} from "./engine-v030.mjs";
import {context,session,readRoom} from "./cloud-v030.mjs";
const cache=new Map();let busy=false,pending=false,lastOwner=null;
async function run(){
 if(busy){pending=true;return}busy=true;
 try{
  if(await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady())return;
  if(!await session()){cache.clear();lastOwner=null;return}
  const c=await context(OBR);
  if(!c.enabled()){cache.clear();lastOwner=null;return}
  if(lastOwner!==c.uid){cache.clear();lastOwner=c.uid}
  await syncScene(OBR,cache,false,()=>readRoom(OBR));
 }catch(e){console.warn("Eldória 0.3: automação em espera",e.message)}
 finally{busy=false;if(pending){pending=false;void run()}}
}
OBR.onReady(()=>{
 OBR.room.onMetadataChange(()=>void run());
 OBR.scene.onMetadataChange(()=>void run());
 OBR.scene.onReadyChange(ready=>{cache.clear();if(ready)void run()});
 window.addEventListener("storage",()=>void run());
 setInterval(()=>void run(),15000);
 void run();
});
