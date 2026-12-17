import OBR from "https://esm.sh/@owlbear-rodeo/sdk@3.1.0";
import {syncScene} from "./engine-v020.mjs";
const cache=new Map();let busy=false,pending=false;
async function run(){
 if(busy){pending=true;return}busy=true;
 try{await syncScene(OBR,cache)}catch(e){console.warn("Eldória 0.2",e)}
 finally{busy=false;if(pending){pending=false;void run()}}
}
OBR.onReady(()=>{
 OBR.room.onMetadataChange(()=>void run());
 OBR.scene.onMetadataChange(()=>void run());
 OBR.scene.onReadyChange(ready=>{cache.clear();if(ready)void run()});
 void run();
});
