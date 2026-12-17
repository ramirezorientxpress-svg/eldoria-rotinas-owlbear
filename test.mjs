import assert from "node:assert/strict";
import {KEY,ROUTINE,blockAt,parseTime,formatTime,plan,snapshot,detect,readClock} from "./logic.mjs";
import {apply} from "./engine.mjs";
let count=0;const test=async(name,f)=>{await f();count++;console.log("✓",name)};
const cfg={tokenId:"catalia",enabled:true,anchors:{bar:{x:100,y:200},kitchen:{x:40,y:50},hall:{x:300,y:400}}};
await test("Todos os minutos têm exatamente um período",()=>{for(let i=0;i<1440;i++)assert.equal(ROUTINE.filter(b=>b.start<=i&&i<b.end).length,1)});
await test("Limites da rotina",()=>{for(const [t,p] of [[0,null],[299,null],[300,"kitchen"],[419,"kitchen"],[420,"bar"],[599,"bar"],[600,null],[719,null],[720,"hall"],[899,"hall"],[900,null],[1019,null],[1020,"bar"],[1319,"bar"],[1320,null],[1439,null]])assert.equal(blockAt(t).place,p)});
await test("Validação de horários",()=>{assert.equal(parseTime("09:07"),547);assert.equal(parseTime("24:00"),null);assert.equal(parseTime("09:60"),null);assert.equal(formatTime(480),"08:00");assert.equal(formatTime(null),"—")});
for(const [kind,a,b] of [["minutes",480,547],["seconds",28800,32820],["ms",28800000,32820000],["hhmm",800,907],["text","08:00","09:07"]]){
 await test("Calibração "+kind,()=>{const A={owlclock:{time:a}},B={owlclock:{time:b}},c=detect(snapshot(A),snapshot(B),480,547);const m=c.find(x=>x.kind===kind);assert.ok(m);assert.equal(readClock(B,m),547)})
}
await test("Calibração horas e minutos",()=>{const a={owlclock:{hours:8,minutes:0}},b={owlclock:{hours:9,minutes:7}};const m=detect(snapshot(a),snapshot(b),480,547).find(x=>x.kind==="pair");assert.ok(m);assert.equal(readClock(b,m),547)});
await test("Ignora metadados próprios",()=>assert.deepEqual(snapshot({[KEY]:{time:480}}),[]));
await test("Sem vínculo não aplica",()=>assert.equal(plan(null,480).status,"paused"));
await test("Pausa preserva posição",()=>assert.equal(plan({...cfg,enabled:false},480).status,"paused"));
await test("Não repete movimento dentro do mesmo período",()=>assert.equal(plan({...cfg,lastBlock:420},510).status,"unchanged"));
await test("Muda entre cozinha, balcão e salão",()=>{assert.deepEqual(plan(cfg,360).position,{x:40,y:50});assert.deepEqual(plan(cfg,480).position,{x:100,y:200});assert.deepEqual(plan(cfg,780).position,{x:300,y:400})});
await test("Ausência oculta token",()=>assert.equal(plan(cfg,960).visible,false));
await test("Sem âncora não movimenta",()=>assert.equal(plan({...cfg,anchors:{}},480).status,"missing-anchor"));
function mock(role="GM",sc=cfg,clock=480){let meta={[KEY]:structuredClone(sc)},items=[{id:"catalia",layer:"CHARACTER",visible:true,position:{x:0,y:0},name:"Catalia",metadata:{hp:30}},{id:"other",layer:"CHARACTER",visible:true,position:{x:5,y:6}}],writes=0;return {items,get writes(){return writes},get meta(){return meta},OBR:{player:{getRole:async()=>role},room:{getMetadata:async()=>({[KEY]:{mapping:{kind:"minutes",path:["time"]}},time:clock})},scene:{isReady:async()=>true,getMetadata:async()=>structuredClone(meta),setMetadata:async v=>Object.assign(meta,v),items:{getItems:async ids=>items.filter(i=>ids.includes(i.id)),updateItems:async(ids,f)=>{writes++;f(items.filter(i=>ids.includes(i.id)))}}}}}}
await test("Integração simulada: só o token cadastrado muda",async()=>{const m=mock();assert.equal((await apply(m.OBR)).status,"apply");assert.deepEqual(m.items[0].position,cfg.anchors.bar);assert.deepEqual(m.items[1].position,{x:5,y:6});assert.equal(m.items[0].metadata.hp,30);assert.equal(m.meta[KEY].lastBlock,420);assert.equal((await apply(m.OBR)).status,"unchanged");assert.equal(m.writes,1)});
await test("Jogador não pode mover",async()=>{const m=mock("PLAYER");assert.equal((await apply(m.OBR)).status,"unavailable");assert.equal(m.writes,0)});
await test("Token ausente não gera escrita",async()=>{const m=mock("GM",{...cfg,tokenId:"missing"});assert.equal((await apply(m.OBR)).status,"missing-token");assert.equal(m.writes,0)});
await test("Ausência do NPC não altera a posição",async()=>{const m=mock("GM",cfg,960);await apply(m.OBR);assert.equal(m.items[0].visible,false);assert.deepEqual(m.items[0].position,{x:0,y:0})});
console.log(count+" testes passaram.");
