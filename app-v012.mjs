import OBR from "https://esm.sh/@owlbear-rodeo/sdk@3.1.0";
import {KEY,ROUTINE,formatTime,parseTime,snapshot,detect,readClock,blockAt} from "./logic.mjs";
import {apply} from "./engine.mjs";
const $=id=>document.getElementById(id);
const msg=t=>$("status").textContent=t;
let candidates=[], working=false;
function report(p){
 const messages={apply:"Rotina aplicada: "+(p.block?.name||""),paused:"Ative a rotina primeiro.",unchanged:"Já está no período correto.", "bad-clock":"Não foi possível ler o relógio.", "missing-anchor":"Cadastre a posição deste período.", "missing-token":"Token não encontrado na cena.", unavailable:"Cena indisponível.",changed:"Configuração alterada; tente novamente."};
 msg(messages[p.status]||p.status);
}
async function getScene(){return (await OBR.scene.getMetadata())[KEY]||{enabled:false,anchors:{}}}
async function roomData(){return (await OBR.room.getMetadata())[KEY]||{}}
async function saveScene(c){await OBR.scene.setMetadata({[KEY]:c})}
async function refresh(){
 if(!await OBR.scene.isReady()){msg("Abra a cena da taverna.");$("panel").hidden=true;return}
 $("panel").hidden=false;
 const meta=await OBR.room.getMetadata(), r=meta[KEY]||{},c=await getScene(),t=readClock(meta,r.mapping);
 $("clock").textContent=formatTime(t);
 $("source").textContent=r.mapping?(t===null?"Campo vinculado, mas leitura indisponível.":"OwlClock vinculado."):"OwlClock ainda não vinculado.";
 $("token").textContent=c.tokenId?"Token da Catalia vinculado.":"Nenhum token vinculado.";
 $("enable").textContent=c.enabled?"Pausar rotina":"Ativar rotina";
 for(const k of ["bar","kitchen","hall"])$(k).textContent=c.anchors?.[k]?"✓":"○";
 $("activity").textContent=(c.enabled?"Automação ativa · ":"Automação pausada · ")+(blockAt(t)?.name||"horário não disponível");
 $("enable").disabled=!c.tokenId||(!c.enabled&&(!c.anchors?.bar||!c.anchors?.kitchen||!c.anchors?.hall||(!r.mapping)));
 for(const b of document.querySelectorAll("[data-anchor]"))b.disabled=!!c.enabled||!c.tokenId;
 $("register").disabled=!!c.enabled;
 $("apply").disabled=!c.enabled;
 $("manualApply").disabled=!c.tokenId;
}
function bind(id,fn){$(id).onclick=async()=>{if(working)return;working=true;try{await fn();await refresh()}catch(e){msg("Erro: "+(e?.message||String(e)))}finally{working=false}}}
function displayCandidates(){const sel=$("mapping");sel.replaceChildren(new Option("Escolha o campo",""));candidates.forEach((m,i)=>sel.add(new Option(m.path.join(" / ")+" · "+m.kind,i)));$("saveMapping").disabled=!candidates.length}
OBR.onReady(async()=>{
 try{
 if(await OBR.player.getRole()!=="GM"){msg("Somente o mestre pode configurar as rotinas.");return}
 $("routine").replaceChildren(...ROUTINE.map(b=>{const li=document.createElement("li");li.textContent=formatTime(b.start)+"–"+(b.end===1440?"00:00":formatTime(b.end))+" · "+b.name;return li}));
 bind("a",async()=>{const all=await OBR.room.getMetadata(),r=all[KEY]||{};await OBR.room.setMetadata({[KEY]:{...r,a:snapshot(all),candidates:[]}});candidates=[];displayCandidates();msg("08:00 registrado. Ajuste o OwlClock para 09:07 e volte.")});
 bind("b",async()=>{const all=await OBR.room.getMetadata(),r=all[KEY]||{};if(!r.a){msg("Registre 08:00 primeiro.");return}candidates=detect(r.a,snapshot(all),480,547);await OBR.room.setMetadata({[KEY]:{candidates,...(r.mapping?{mapping:r.mapping}:{})}});displayCandidates();msg(candidates.length?"Escolha o campo que pertence ao OwlClock.":"Não encontrei um relógio compatível. Confira os horários ou use o teste manual.")});
 bind("saveMapping",async()=>{const m=candidates[Number($("mapping").value)];if($("mapping").value===""||!m){msg("Selecione um campo.");return}const all=await OBR.room.getMetadata();if(readClock(all,m)!==547){msg("O OwlClock deve estar em 09:07 para confirmar.");return}await OBR.room.setMetadata({[KEY]:{mapping:m}});candidates=[];displayCandidates();msg("Campo de relógio associado. Confira se o horário exibido acompanha o OwlClock.")});
 // Seletor independente da seleção do mapa (compatível com toque).
 $("register").textContent="Escolher token na cena";
 const picker=document.createElement("div");
 picker.hidden=true;
 const label=document.createElement("label");
 label.htmlFor="token-picker";
 label.textContent="Escolha o token da Catalia";
 const tokenPicker=document.createElement("select");
 tokenPicker.id="token-picker";
 const confirm=document.createElement("button");
 confirm.id="confirm-token";
 confirm.textContent="Confirmar token da Catalia";
 picker.append(label,tokenPicker,confirm);
 $("register").after(picker);
 bind("register",async()=>{
  const old=await getScene();
  if(old.enabled){msg("Pause antes de vincular.");return}
  const items=(await OBR.scene.items.getItems()).filter(i=>i.layer==="CHARACTER");
  tokenPicker.replaceChildren(new Option("Selecione um token",""));
  for(const i of items){
   const visibleName=i.text?.plainText?.trim?.()||i.name||"Token sem nome";
   const pos=i.position;
   tokenPicker.add(new Option(visibleName+" · "+i.id.slice(0,8)+(pos?" · ("+Math.round(pos.x)+", "+Math.round(pos.y)+")":""),i.id));
  }
  picker.hidden=false;
  confirm.disabled=!items.length;
  msg(items.length?"Escolha a Catalia na lista e confirme.":"Nenhum token da camada Caracteres foi encontrado na cena.");
 });
 bind("confirm-token",async()=>{
  const id=tokenPicker.value;
  if(!id){msg("Escolha um token na lista primeiro.");return}
  const old=await getScene();
  if(old.enabled){msg("Pause antes de vincular.");return}
  const item=(await OBR.scene.items.getItems([id])).find(i=>i.id===id&&i.layer==="CHARACTER");
  if(!item){msg("O token escolhido não está mais na cena. Abra a lista novamente.");return}
  if(old.tokenId&&old.tokenId!==id){msg("Já existe um token vinculado nesta cena. Não alterei a configuração.");return}
  await saveScene({...old,tokenId:id,enabled:false,lastBlock:null});
  picker.hidden=true;
  msg("Token vinculado. Cadastre as três posições.");
 });
 for(const b of document.querySelectorAll("[data-anchor]"))b.onclick=async()=>{if(working)return;working=true;try{const c=await getScene();if(c.enabled){msg("Pause primeiro.");return}const item=(await OBR.scene.items.getItems([c.tokenId]))[0];if(!item||item.layer!=="CHARACTER"){msg("Token não encontrado.");return}await saveScene({...c,anchors:{...c.anchors,[b.dataset.anchor]:{x:item.position.x,y:item.position.y}},lastBlock:null});msg("Posição salva.");await refresh()}catch(e){msg(String(e))}finally{working=false}};
 bind("enable",async()=>{const c=await getScene();if(c.enabled){await saveScene({...c,enabled:false});msg("Rotina pausada.");return}const m=await OBR.room.getMetadata();if(readClock(m,m[KEY]?.mapping)===null||!c.tokenId||!["bar","kitchen","hall"].every(k=>c.anchors?.[k])){msg("Vincule o relógio e cadastre as três posições.");return}await saveScene({...c,enabled:true,lastBlock:null});report(await apply(OBR,{force:true}))});
 bind("apply",async()=>report(await apply(OBR,{force:true})));
 bind("manualApply",async()=>{const t=parseTime($("manual").value),c=await getScene();if(t===null||!c.tokenId){msg("Informe uma hora e vincule o token.");return}if(c.enabled){msg("Pause a automação antes do teste manual.");return}const b=blockAt(t),p=b.place?c.anchors?.[b.place]:null;if(b.place&&!p){msg("Cadastre a posição necessária.");return}const items=await OBR.scene.items.getItems([c.tokenId]);if(!items.some(i=>i.id===c.tokenId&&i.layer==="CHARACTER")){msg("Token não encontrado.");return}await OBR.scene.items.updateItems([c.tokenId],draft=>{for(const i of draft)if(i.id===c.tokenId&&i.layer==="CHARACTER"){i.visible=!!b.place;if(p)i.position={...p}}});msg("Teste manual: "+b.name)});
 bind("restore",async()=>{const c=await getScene();await saveScene({...c,enabled:false,lastBlock:null});if(c.tokenId)await OBR.scene.items.updateItems([c.tokenId],draft=>{for(const i of draft)if(i.id===c.tokenId&&i.layer==="CHARACTER")i.visible=true});msg("Rotina pausada. Token visível.")});
 const r=await roomData();candidates=r.candidates||[];displayCandidates();
 let timer;const update=()=>{clearTimeout(timer);timer=setTimeout(()=>refresh().catch(e=>msg(String(e))),100)};
 OBR.room.onMetadataChange(update);OBR.scene.onMetadataChange(update);OBR.scene.onReadyChange(update);
 await refresh();msg("Pronto. Comece pela calibração ou pelo cadastro do token.");
 }catch(e){msg("Erro ao conectar: "+String(e))}
});
