import OBR from "https://esm.sh/@owlbear-rodeo/sdk@3.1.0";
import {LEGACY,SCENE,CATALIA,npcKey,newId,clock,npcs,makeNpc,catalia,fmt,parseTime,validateSchedule,period,destination,missingLocations,describe,goodPos} from "./logic-v030.mjs";
import {syncScene} from "./engine-v030.mjs";
import {supabase,session,context,readRoom} from "./cloud-v030.mjs";
import {canonical,migrationStatus} from "./store-v030.mjs";
const $=id=>document.getElementById(id);
const msg=t=>$("status").textContent=t;
let selected="",working=false,editorRows=[],loadedRevision=null,displayedRoom=null;
const getScene=async()=> (await OBR.scene.getMetadata())[SCENE]||null;
const saveScene=async s=>{
 await getRoom();
 await OBR.scene.setMetadata({[SCENE]:s});
 if(canonical(await getScene())!==canonical(s))throw Error("Vínculo da cena não confirmado. Reveja a cena e tente novamente.");
};
const getRoom=async()=> readRoom(OBR);
async function getNpc(){const n=(await getRoom())[npcKey(selected)];if(!n)throw Error("Escolha um NPC.");if(loadedRevision!==n.revision)throw Error("NPC alterado em outro dispositivo. Toque em Atualizar dados e confira antes de editar.");return n}
const saveNpc=async(n,create=false)=>{
 const c=await context(OBR);if(!c.enabled())throw Error("Ative a versão da nuvem primeiro.");
 return c.store.save(n,create);
};
const runSync=()=>syncScene(OBR,new Map(),true,getRoom);
const needDraft=n=>{if(n.mode!=="draft")throw Error("Entre em Modo configuração antes de editar.")};
const requireScene=s=>{if(!s?.id)throw Error("Registre a cena atual primeiro.");return s};
const mk=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
function options(el,items,placeholder,keep=""){el.replaceChildren();if(placeholder!==null)el.add(new Option(placeholder,""));for(const it of items)el.add(new Option(it.label,it.value));if([...el.options].some(o=>o.value===keep))el.value=keep}
function restoreSelected(v){selected=v;try{sessionStorage.setItem("eldoria-v030-npc",v)}catch{}}
function setList(room){
 const all=npcs(room);
 if(!all.some(n=>n.id===selected))restoreSelected(all.find(n=>n.id===CATALIA)?.id||all[0]?.id||"");
 options($("npc-list"),all.map(n=>({label:n.name,value:n.id})),"Escolha um NPC",selected);
 return all;
}
function locationsNow(room){
 const t=clock(room),all=npcs(room);
 $("clock").textContent=fmt(t);$("clock-info").textContent=t===null?"Horário indisponível":"OwlClock vinculado";
 $("locations-now").replaceChildren(...all.map(n=>mk("li",n.name+": "+describe(n,t))));
 if(!selected)return;
 const n=room[npcKey(selected)];if(!n)return;
 $("npc-where").textContent=describe(n,t);
 $("npc-mode").textContent=({draft:"Modo configuração (sem automação)",auto:"Automação ativa",hold:"Rotina suspensa neste local",absent:"Ausência temporária"})[n.mode]||n.mode;
}
function readRows(){return [...$("schedule-rows").querySelectorAll(".row-card")].map(e=>({start:parseTime(e.querySelector('input[type="time"]').value),location:e.querySelector("select").value||null,note:e.querySelector(".note").value.trim().slice(0,80)}))}
function drawRows(n,rows){
 $("schedule-rows").replaceChildren();
 rows.forEach((r,index)=>{
  const card=mk("div",undefined,"row-card"),line=mk("div",undefined,"inline"),time=mk("input"),loc=mk("select"),del=mk("button","×","compact danger"),note=mk("input",undefined,"note");
  time.type="time";time.value=fmt(r.start)==="—"?"":fmt(r.start);time.setAttribute("aria-label","Horário");
  options(loc,n.locations.map(l=>({value:l.id,label:l.label})),"Ausente",r.location||"");
  loc.setAttribute("aria-label","Local");
  del.setAttribute("aria-label","Remover horário");del.onclick=()=>{const next=readRows();next.splice(index,1);drawRows(n,next)};
  note.placeholder="Atividade (opcional)";note.value=r.note||"";note.maxLength=80;
  for(const el of [time,loc,del,note])el.disabled=n.mode!=="draft";
  line.append(time,loc,del);card.append(line,note);$("schedule-rows").append(card);
 });
}
async function refresh(full=true){
 if(!await OBR.scene.isReady()){$("panel").hidden=true;msg("Abra uma cena.");return}
 $("panel").hidden=false;
 const room=await getRoom(),scene=await getScene(),all=setList(room);displayedRoom=room;
 locationsNow(room);
 $("scene-info").textContent=scene?.id?"Registrada: "+scene.name:"Cena ainda não registrada.";
 if(full)$("scene-name").value=scene?.name||"";
 $("import-legacy").disabled=all.some(n=>n.id===CATALIA);
 const n=room[npcKey(selected)];loadedRevision=n?.revision??null;
 $("npc-panel").hidden=!n;
 if(!n)return;
 $("npc-title").textContent=n.name;
 const b=scene?.bindings?.[n.id],draft=n.mode==="draft";
 $("binding-info").textContent=b?.tokenId?"Token vinculado · "+b.tokenId.slice(0,8):"Nenhum token vinculado nesta cena.";
 const missing=missingLocations(n);
 $("missing").textContent=missing.length?"Locais pendentes: "+missing.map(l=>l.label).join(", "):"Locais da rotina cadastrados.";
 $("auto").disabled=!!validateSchedule(n.schedule,n.locations)||missing.length>0||clock(room)===null||n.mode==="auto";
 $("hold").disabled=n.mode!=="auto";
 $("absent").disabled=n.mode==="draft"||n.mode==="absent";
 $("draft").disabled=draft;
 $("apply").disabled=draft;
 for(const id of ["refresh-tokens","bind-token","save-anchor","show-token","create-place","save-schedule","add-row"])$(id).disabled=!draft;
 $("bind-token").disabled=!draft||!scene?.id;
 $("show-token").disabled=!draft||!b?.tokenId;
 $("save-anchor").disabled=!draft||!b?.tokenId;
 $("create-place").disabled=!draft;
 if(full){
  options($("token-list"),[],"Toque em Listar personagens","");
  const old=$("place-list").value;
  options($("place-list"),n.locations.filter(l=>!l.sceneId||l.sceneId===scene?.id).map(l=>({value:l.id,label:l.label+(l.sceneId?" ✓":"")})),"Escolha um local",old);
  $("local-catalog").replaceChildren(...n.locations.map(l=>{const row=mk("div",undefined,"local");row.append(mk("span",l.label),mk("span",l.sceneName||"Pendente",l.sceneId?"ok":"pending"));return row}));
  drawRows(n,n.schedule);
 }
}
function bind(id,fn,full=true){$(id).onclick=async()=>{if(working)return;working=true;try{await fn();await refresh(full)}catch(e){msg("Atenção: "+(e?.message||String(e)))}finally{working=false}}}
async function listCharacters(){
 const all=(await OBR.scene.items.getItems()).filter(i=>i.layer==="CHARACTER");
 options($("token-list"),all.map(i=>({value:i.id,label:(i.text?.plainText?.trim?.()||i.name||"Token sem nome")+" · "+i.id.slice(0,8)})),"Escolha um token","");
 msg(all.length?"Escolha o token e confirme.":"Nenhum personagem nesta cena.");
}
async function setup(){
 if(await OBR.player.getRole()!=="GM"){msg("Somente o mestre pode configurar.");return}
 try{selected=sessionStorage.getItem("eldoria-v030-npc")||""}catch{}
 $("npc-list").onchange=()=>{restoreSelected($("npc-list").value);refresh().catch(e=>msg(String(e)))};
 bind("register-scene",async()=>{
  const name=$("scene-name").value.trim();if(!name)throw Error("Informe um nome para a cena.");
  const old=await getScene(),s=old?{...old,name}:{id:newId(),name,bindings:{}};
  await saveScene(s);
  if(old&&old.name!==name){
   const room=await getRoom(),update={};
   for(const n of npcs(room)){
    if(n.locations.some(l=>l.sceneId===s.id))update[npcKey(n.id)]={...n,locations:n.locations.map(l=>l.sceneId===s.id?{...l,sceneName:name}:l)};
   }
   for(const n of Object.values(update))await saveNpc(n);
  }
  msg("Cena registrada.");
 });
 bind("import-legacy",async()=>{
  const rm=await getRoom();if(rm[npcKey(CATALIA)])throw Error("Catalia já foi importada.");
  const m=await OBR.scene.getMetadata(),old=m[LEGACY];
  if(!old?.tokenId)throw Error("Abra o térreo da taverna que contém a Catalia da versão 0.1.");
  const token=(await OBR.scene.items.getItems([old.tokenId])).find(i=>i.id===old.tokenId&&i.layer==="CHARACTER");
  if(!token)throw Error("Token original não encontrado nesta cena.");
  const scene=m[SCENE]||{id:newId(),name:$("scene-name").value.trim()||"A Princesa e o Andarilho — térreo",bindings:{}};
  if(Object.entries(scene.bindings||{}).some(([id,b])=>id!==CATALIA&&b.tokenId===token.id))throw Error("Token já vinculado a outro NPC nesta cena.");
  const anchors=Object.fromEntries(["bar","kitchen","hall"].filter(k=>goodPos(old.anchors?.[k])).map(k=>[k,old.anchors[k]]));
  const n=catalia(scene.id,scene.name,anchors);
  await saveScene({...scene,bindings:{...scene.bindings,[CATALIA]:{tokenId:token.id,anchors}}});
  await saveNpc(n,true);restoreSelected(CATALIA);
  msg("Catalia importada. Posições antigas preservadas. Cadastre os locais pendentes antes de ativar.");
 });
 bind("create-npc",async()=>{
  const name=$("new-npc").value.trim();if(!name)throw Error("Informe o nome.");
  const room=await getRoom();
  if(npcs(room).some(n=>n.name.toLocaleLowerCase("pt-BR")===name.toLocaleLowerCase("pt-BR")))throw Error("Já existe um NPC com esse nome.");
  const n=makeNpc(newId(),name);await saveNpc(n,true);restoreSelected(n.id);$("new-npc").value="";msg("NPC cadastrado. Agora adicione seus locais.");
 });
 bind("refresh-tokens",async()=>{needDraft(await getNpc());await listCharacters()},false);
 bind("bind-token",async()=>{
  const n=await getNpc();needDraft(n);const s=requireScene(await getScene()),id=$("token-list").value;if(!id)throw Error("Escolha um token.");
  const token=(await OBR.scene.items.getItems([id])).find(i=>i.id===id&&i.layer==="CHARACTER");if(!token)throw Error("Token não encontrado.");
  if(Object.entries(s.bindings||{}).some(([nid,b])=>nid!==n.id&&b.tokenId===id))throw Error("Esse token pertence a outro NPC cadastrado.");
  const old=s.bindings?.[n.id];
  await saveScene({...s,bindings:{...s.bindings,[n.id]:{tokenId:id,anchors:old?.anchors||{}}}});
  msg(old&&old.tokenId!==id?"Token substituído. O token antigo deixou de ser controlado; retire-o manualmente se necessário.":"Token vinculado nesta cena.");
 });
 bind("show-token",async()=>{
  const n=await getNpc();needDraft(n);const s=requireScene(await getScene());const id=s.bindings?.[n.id]?.tokenId;if(!id)throw Error("Vincule o token.");
  const found=(await OBR.scene.items.getItems([id])).some(i=>i.id===id&&i.layer==="CHARACTER");if(!found)throw Error("Token não encontrado.");
  await OBR.scene.items.updateItems([id],draft=>{for(const i of draft)if(i.id===id&&i.layer==="CHARACTER")i.visible=true});msg("Token visível; agora mova-o para cadastrar posições.");
 });
 bind("create-place",async()=>{
  const n=await getNpc();needDraft(n);const label=$("new-place").value.trim();if(!label)throw Error("Informe o nome do local.");
  if(n.locations.length>=48)throw Error("Limite de 48 locais por NPC.");
  if(n.locations.some(l=>l.label.toLocaleLowerCase("pt-BR")===label.toLocaleLowerCase("pt-BR")))throw Error("Já existe um local com esse nome.");
  await saveNpc({...n,locations:[...n.locations,{id:newId(),label,sceneId:null,sceneName:null}]});$("new-place").value="";msg("Local cadastrado, falta salvar sua posição.");
 });
 bind("save-anchor",async()=>{
  const n=await getNpc();needDraft(n);const s=requireScene(await getScene()),placeId=$("place-list").value,p=n.locations.find(l=>l.id===placeId);
  if(!p)throw Error("Escolha um local.");
  if(p.sceneId&&p.sceneId!==s.id)throw Error("O local já pertence a outra cena.");
  const b=s.bindings?.[n.id];if(!b?.tokenId)throw Error("Vincule o token nesta cena.");
  const token=(await OBR.scene.items.getItems([b.tokenId])).find(i=>i.id===b.tokenId&&i.layer==="CHARACTER");if(!goodPos(token?.position))throw Error("Token não encontrado.");
  await saveScene({...s,bindings:{...s.bindings,[n.id]:{...b,anchors:{...b.anchors,[p.id]:{x:token.position.x,y:token.position.y}}}}});
  await saveNpc({...n,locations:n.locations.map(l=>l.id===p.id?{...l,sceneId:s.id,sceneName:s.name}:l)});
  msg("Posição de "+p.label+" salva.");
 });
 $("add-row").onclick=async()=>{try{const n=await getNpc();needDraft(n);const rows=readRows();if(rows.length>=48)throw Error("Limite de 48 períodos.");drawRows(n,[...rows,{start:null,location:null,note:""}])}catch(e){msg(e.message)}};
 bind("save-schedule",async()=>{
  const n=await getNpc();needDraft(n);const rows=readRows(),err=validateSchedule(rows,n.locations);if(err)throw Error(err);
  await saveNpc({...n,schedule:rows.sort((a,b)=>a.start-b.start)});msg("Horários salvos.");
 });
 bind("auto",async()=>{
  const n=await getNpc(),err=validateSchedule(n.schedule,n.locations);if(err)throw Error(err);
  const missing=missingLocations(n);if(missing.length)throw Error("Cadastre todos os locais pendentes.");
  if(clock(await getRoom())===null)throw Error("O relógio não está disponível.");
  await saveNpc({...n,mode:"auto",hold:null});msg("Rotina ativa.");await runSync();
 });
 bind("hold",async()=>{
  const n=await getNpc();if(n.mode!=="auto")throw Error("Ative a rotina primeiro.");
  const d=destination(n,clock(await getRoom()));if(d.status==="clock-error")throw Error("Relógio indisponível.");
  if(d.place&&!d.place.sceneId)throw Error("O local atual não está cadastrado.");
  await saveNpc({...n,mode:d.place?"hold":"absent",hold:d.place?.id||null});msg("Rotina suspensa no local atual. Use Ativar rotina para retomar.");await runSync();
 });
 bind("absent",async()=>{const n=await getNpc();if(n.mode==="draft")throw Error("Conclua a configuração primeiro.");await saveNpc({...n,mode:"absent",hold:null});msg("Ausência temporária: oculto nas cenas cadastradas.");await runSync()});
 bind("draft",async()=>{const n=await getNpc();await saveNpc({...n,mode:"draft",hold:null});msg("Modo configuração. Para exibir o token, toque em Mostrar token para configurar.")});
 bind("apply",async()=>{await runSync();msg("Rotinas reaplicadas à cena atual.")},false);
 OBR.room.onMetadataChange(meta=>{if(displayedRoom&&!$("panel").hidden)locationsNow({...displayedRoom,"dev.vijexa.owlclock/time":meta["dev.vijexa.owlclock/time"]})});
 OBR.scene.onReadyChange(ready=>{if(ready&&!$("panel").hidden)refresh().catch(e=>msg(String(e)));else if(ready)checkConnection().catch(e=>msg(e.message));else $("panel").hidden=true});
 initConnection();
 await checkConnection();
}
async function checkConnection(){
 $("panel").hidden=true;
 const s=await session();
 $("login-form").hidden=!!s;
 $("cloud-controls").hidden=!s;
 if(!s){msg("Entre com o usuário criado em Authentication do Supabase.");return}
 const c=await context(OBR);
 const raw=await OBR.room.getMetadata(),records=await c.store.read();
 const info=migrationStatus(raw,records);
 $("cloud-count").textContent=info.cloud+" NPCs na nuvem · "+info.legacy+" na versão anterior";
 $("cloud-detail").textContent=info.ready?"Todos os IDs da versão anterior estão disponíveis na nuvem.":info.missing.length+" NPCs aguardam cópia.";
 if(info.different.length)$("cloud-detail").textContent+=" "+info.different.length+" registro(s) têm diferenças; dados da nuvem preservados.";
 const active=info.ready&&c.enabled();
 $("migrate").hidden=info.ready;
 $("activate-cloud").hidden=!info.ready||active;
 $("pause-cloud").hidden=!active;
 $("refresh-data").hidden=!active;
 $("cloud-mode").textContent=active?"Automação da nuvem ativa neste navegador.":"Automação da nuvem desativada neste navegador.";
 msg(active?"Conectado ao Supabase. Rotinas prontas.":info.ready?"Migração disponível. Antes de ativar, desative a extensão antiga 0.2.0.":"Copie os cadastros antigos. Nada será excluído do Owlbear.");
 if(active){await refresh();$("cloud-box").open=false}
 else $("cloud-box").open=true;
}
function connectionAction(id,fn){
 $(id).onclick=async()=>{if(working)return;working=true;try{await fn()}catch(e){msg("Atenção: "+(e?.message||String(e)))}finally{working=false}};
}
function initConnection(){
 $("cloud-box").hidden=false;
 $("login-form").onsubmit=async e=>{
  e.preventDefault();if(working)return;working=true;
  try{
   const email=$("auth-email").value.trim(),password=$("auth-password").value;
   if(!email||!password)throw Error("Informe e-mail e senha.");
   const {error}=await supabase.auth.signInWithPassword({email,password});
   $("auth-password").value="";
   if(error)throw Error(error.message);
   await checkConnection();
  }catch(e){msg("Atenção: "+e.message)}finally{working=false}
 };
 connectionAction("migrate",async()=>{
  const c=await context(OBR);const raw=await OBR.room.getMetadata();
  if(c.enabled())throw Error("Pause a automação antes de migrar.");
  msg("Copiando e conferindo NPCs…");
  const r=await c.store.migrate(raw);
  await checkConnection();msg(r.copied+" NPCs copiados e conferidos. Total na nuvem: "+r.cloud+". Nenhum registro antigo foi apagado.");
 });
 connectionAction("activate-cloud",async()=>{
  const c=await context(OBR),raw=await OBR.room.getMetadata(),records=await c.store.read();
  if(!migrationStatus(raw,records).ready)throw Error("Migração incompleta.");
  if(!$("confirm-old-off").checked)throw Error("Confirme que desativou a extensão 0.2.0.");
  c.setEnabled(true);await checkConnection();await runSync();
  msg("Automação na nuvem ativada. Cadastre NPCs normalmente.");
 });
 connectionAction("pause-cloud",async()=>{const c=await context(OBR);c.setEnabled(false);await checkConnection();msg("Automação da nuvem pausada neste navegador.")});
 connectionAction("refresh-data",async()=>{await checkConnection();msg("Dados atualizados da nuvem.")});
 connectionAction("check-cloud",async()=>{await checkConnection()});
 connectionAction("logout",async()=>{
  const c=await context(OBR);c.setEnabled(false);
  const {error}=await supabase.auth.signOut({scope:"local"});if(error)throw Error(error.message);
  await checkConnection();
 });
}
OBR.onReady(()=>setup().catch(e=>msg("Erro: "+(e?.message||String(e)))));
