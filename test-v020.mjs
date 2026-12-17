import assert from "node:assert/strict";
import {CATALIA,SCENE,CLOCK,npcKey,clock,catalia,makeNpc,period,plan,validateSchedule,missingLocations,describe,destination} from "./logic-v020.mjs";
import {syncScene} from "./engine-v020.mjs";
let count=0;const test=async(name,fn)=>{await fn();count++;console.log("✓",name)};
const anchors={bar:{x:1,y:2},kitchen:{x:3,y:4},hall:{x:5,y:6}};
const initial=catalia("tavern","Taverna",anchors);
let cat={...initial,mode:"auto",locations:initial.locations.map(l=>l.sceneId?l:{...l,sceneId:l.id==="storage"?"deposit":l.id==="plaza"?"plaza":"house",sceneName:l.id==="storage"?"Depósito":l.id==="plaza"?"Praça Central":"Casa da Catalia"})};
const scenes={
 tavern:{id:"tavern",name:"Taverna",bindings:{[CATALIA]:{tokenId:"cat-t",anchors}}},
 deposit:{id:"deposit",name:"Depósito",bindings:{[CATALIA]:{tokenId:"cat-d",anchors:{storage:{x:10,y:11}}}}},
 plaza:{id:"plaza",name:"Praça Central",bindings:{[CATALIA]:{tokenId:"cat-p",anchors:{plaza:{x:20,y:21}}}}},
 house:{id:"house",name:"Casa",bindings:{[CATALIA]:{tokenId:"cat-h",anchors:{"home-bed":{x:30,y:31},"home-rest":{x:40,y:41}}}}}
};
await test("OwlClock real identificado pelo campo calibrado",()=>{assert.equal(clock({[CLOCK]:{time:"09:07"}}),547);assert.equal(clock({}),null);assert.equal(clock({[CLOCK]:{time:"25:00"}}),null)});
await test("Migração preserva três locais do térreo e deixa nova rotina em rascunho",()=>{assert.equal(initial.mode,"draft");assert.equal(initial.locations.filter(l=>l.sceneId==="tavern").length,3);assert.deepEqual(missingLocations(initial).map(l=>l.id).sort(),["home-bed","home-rest","plaza","storage"])});
await test("Agenda completa cobre 1440 minutos",()=>{for(let t=0;t<1440;t++)assert.ok(period(cat,t));assert.equal(validateSchedule(cat.schedule,cat.locations),null)});
await test("Limites e transições das nove atividades",()=>{for(const [t,id] of [[0,"home-bed"],[299,"home-bed"],[300,"kitchen"],[420,"bar"],[600,"plaza"],[660,"storage"],[720,"hall"],[900,"home-rest"],[1020,"bar"],[1320,"home-bed"],[1439,"home-bed"]])assert.equal(period(cat,t).location,id)});
await test("Período atravessa meia-noite sem início explícito às 00h",()=>{const n={...cat,schedule:[{start:420,location:"bar"},{start:1320,location:"home-bed"}]};assert.equal(period(n,0).location,"home-bed");assert.equal(period(n,419).location,"home-bed")});
await test("Horários repetidos, inválidos e locais desconhecidos são rejeitados",()=>{assert.ok(validateSchedule([{start:10,location:null},{start:10,location:null}],[]));assert.ok(validateSchedule([{start:1440,location:null}],[]));assert.ok(validateSchedule([{start:10,location:"wrong"}],[]))});
await test("Apenas a cena de destino revela Catalia em todos os minutos",()=>{for(let t=0;t<1440;t++){const p=Object.values(scenes).map(s=>plan(cat,s,t));assert.equal(p.filter(x=>x.visible===true).length,1);assert.equal(p.filter(x=>x.visible===false).length,3)}});
await test("Compras realmente colocam Catalia na praça",()=>{assert.equal(plan(cat,scenes.tavern,630).visible,false);assert.deepEqual(plan(cat,scenes.plaza,630).position,{x:20,y:21});assert.ok(describe(cat,630).includes("Praça Central"))});
await test("Dois locais na mesma cena de moradia",()=>{assert.deepEqual(plan(cat,scenes.house,60).position,{x:30,y:31});assert.deepEqual(plan(cat,scenes.house,960).position,{x:40,y:41})});
await test("Pausa mantém localização em outros horários",()=>{const n={...cat,mode:"hold",hold:"plaza"};assert.equal(destination(n,1200).place.id,"plaza");assert.equal(plan(n,scenes.plaza,1200).visible,true);assert.equal(plan(n,scenes.tavern,1200).visible,false)});
await test("Ausência temporária oculta em todas as cenas",()=>{const n={...cat,mode:"absent"};for(const s of Object.values(scenes))assert.equal(plan(n,s,480).visible,false)});
await test("Rascunho não altera o token e relógio inválido não movimenta",()=>{assert.equal(plan({...cat,mode:"draft"},scenes.tavern,480).status,"draft");assert.equal(plan(cat,scenes.tavern,null).status,"clock-error")});
await test("Local sem posição válida oculta por segurança",()=>{const scene={...scenes.plaza,bindings:{[CATALIA]:{tokenId:"cat-p",anchors:{}}}};const p=plan(cat,scene,630);assert.equal(p.visible,false);assert.equal(p.warning,"missing-anchor")});
await test("Ausência programada também funciona para NPCs novos",()=>{const n={...makeNpc("new","Rey"),mode:"auto"},s={id:"tavern",bindings:{new:{tokenId:"rey",anchors:{}}}};assert.equal(plan(n,s,480).visible,false)});
function mock(s,t,n=[cat],role="GM"){
 const items=Object.values(s.bindings).map(b=>({id:b.tokenId,layer:"CHARACTER",position:{x:0,y:0},visible:true,metadata:{hp:30}}));
 items.push({id:"unrelated",layer:"CHARACTER",position:{x:100,y:100},visible:true});
 let writes=0;const meta={ [CLOCK]:{time:String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0")},...Object.fromEntries(n.map(x=>[npcKey(x.id),x]))};
 return {items,meta,get writes(){return writes},OBR:{player:{getRole:async()=>role},room:{getMetadata:async()=>structuredClone(meta)},scene:{isReady:async()=>true,getMetadata:async()=>({[SCENE]:structuredClone(s)}),items:{getItems:async ids=>items.filter(i=>ids.includes(i.id)),updateItems:async(ids,fn)=>{writes++;fn(items.filter(i=>ids.includes(i.id)))}}}}}
}
await test("Integração: movimento só altera token vinculado e preserva ficha",async()=>{const m=mock(scenes.tavern,480);const c=new Map();await syncScene(m.OBR,c);assert.deepEqual(m.items[0].position,anchors.bar);assert.equal(m.items[0].metadata.hp,30);assert.deepEqual(m.items[1].position,{x:100,y:100});assert.equal(m.writes,1);m.items[0].position={x:50,y:50};await syncScene(m.OBR,c);assert.equal(m.writes,1);assert.deepEqual(m.items[0].position,{x:50,y:50});await syncScene(m.OBR,c,true);assert.deepEqual(m.items[0].position,anchors.bar)});
await test("Ao mudar horário e entrar na praça, Catalia fica visível no destino",async()=>{const m=mock(scenes.tavern,630);await syncScene(m.OBR);assert.equal(m.items[0].visible,false);const plaza=mock(scenes.plaza,630);await syncScene(plaza.OBR);assert.equal(plaza.items[0].visible,true);assert.deepEqual(plaza.items[0].position,{x:20,y:21})});
await test("Dois NPCs podem ter rotinas simultâneas sem interferir",async()=>{const other={...makeNpc("rey","Rey"),mode:"auto",locations:[{id:"stall",label:"Banca",sceneId:"tavern",sceneName:"Taverna"}],schedule:[{start:0,location:"stall"}]};const s={...scenes.tavern,bindings:{...scenes.tavern.bindings,rey:{tokenId:"rey-t",anchors:{stall:{x:90,y:91}}}}};const m=mock(s,480,[cat,other]);await syncScene(m.OBR);assert.deepEqual(m.items[0].position,anchors.bar);assert.deepEqual(m.items[1].position,{x:90,y:91});assert.equal(m.writes,1)});
await test("Jogadores não executam alterações",async()=>{const m=mock(scenes.tavern,480,[cat],"PLAYER");await syncScene(m.OBR);assert.equal(m.writes,0)});
await test("Vínculo duplicado é bloqueado para evitar movimentar token errado",async()=>{const n={...makeNpc("other","Outro"),mode:"absent"},s={...scenes.tavern,bindings:{...scenes.tavern.bindings,other:{tokenId:"cat-t",anchors:{}}}};const m=mock(s,480,[cat,n]);await syncScene(m.OBR);assert.equal(m.writes,0)});
console.log(count+" testes aprovados");
