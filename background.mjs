import OBR from "https://esm.sh/@owlbear-rodeo/sdk@3.1.0";
import {apply} from "./engine.mjs";
let busy=false, pending=false;
async function run(){
 if(busy){pending=true;return}
 busy=true;
 try{await apply(OBR)}catch(e){console.warn("Eldória: rotina não aplicada",e)}
 finally{busy=false;if(pending){pending=false;void run()}}
}
OBR.onReady(()=>{
 OBR.room.onMetadataChange(()=>void run());
 OBR.scene.onReadyChange(ready=>{if(ready)void run()});
 OBR.scene.onMetadataChange(()=>void run());
 void run();
});
