export const LEGACY="br.eldoria.npc-routines/v1";
export const PREFIX="br.eldoria.npc-routines/v2/npc/";
export const SCENE="br.eldoria.npc-routines/v2/scene";
export const CLOCK="dev.vijexa.owlclock/time";
export const CATALIA="catalia-cobronia";
export const npcKey=id=>PREFIX+id;
export const newId=()=>crypto.randomUUID();
export const parseTime=s=>{const m=typeof s==="string"&&s.match(/^\s*(\d{1,2}):(\d{2})\s*$/);return m&&+m[1]<24&&+m[2]<60?+m[1]*60+ +m[2]:null};
export const fmt=t=>Number.isInteger(t)&&t>=0&&t<1440?String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0"):"—";
export function clock(meta){return parseTime(meta?.[CLOCK]?.time)}
export function npcs(meta){return Object.entries(meta||{}).filter(([k,v])=>k.startsWith(PREFIX)&&v?.id&&k===npcKey(v.id)).map(([,v])=>v).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"))}
export function makeNpc(id,name){return {id,name,mode:"draft",locations:[],schedule:[{start:0,location:null,note:"Ausente"}],revision:0,hold:null}}
export function catalia(sceneId,sceneName,anchors={}){
 const labels=[["bar","Balcão"],["kitchen","Cozinha"],["hall","Salão"],["storage","Depósito"],["plaza","Praça Central"],["home-rest","Casa — convivência"],["home-bed","Casa — quarto"]];
 const locations=labels.map(([id,label])=>({id,label,sceneId:anchors[id]?sceneId:null,sceneName:anchors[id]?sceneName:null}));
 const schedule=[
 {start:0,location:"home-bed",note:"Dormindo"},
 {start:300,location:"kitchen",note:"Preparação dos alimentos"},
 {start:420,location:"bar",note:"Atendimento"},
 {start:600,location:"plaza",note:"Compras e negociações"},
 {start:660,location:"storage",note:"Controle de estoque"},
 {start:720,location:"hall",note:"Atendimento no salão"},
 {start:900,location:"home-rest",note:"Família e descanso"},
 {start:1020,location:"bar",note:"Atendimento"},
 {start:1320,location:"home-bed",note:"Descanso noturno"}
 ];
 return {...makeNpc(CATALIA,"Catalia Cobronia"),locations,schedule};
}
export function validateSchedule(rows,locations){
 if(!Array.isArray(rows)||!rows.length)return "Inclua pelo menos um horário.";
 if(rows.length>48)return "Limite de 48 períodos por NPC.";
 const seen=new Set(),known=new Set(locations.map(l=>l.id));
 for(const r of rows){
  if(!Number.isInteger(r.start)||r.start<0||r.start>=1440)return "Existe um horário inválido.";
  if(seen.has(r.start))return "Há dois períodos começando no mesmo horário.";
  if(r.location!==null&&!known.has(r.location))return "Existe um local inválido.";
  seen.add(r.start);
 }
 return null;
}
export function period(n,t){
 if(!Number.isInteger(t)||t<0||t>=1440||validateSchedule(n.schedule,n.locations))return null;
 const s=[...n.schedule].sort((a,b)=>a.start-b.start);
 return s.findLast(r=>r.start<=t)??s.at(-1);
}
export function destination(n,t){
 if(n.mode==="draft")return {status:"draft",period:null,place:null};
 if(n.mode==="absent")return {status:"absent",period:null,place:null};
 if(n.mode==="hold"){
  const place=n.locations.find(l=>l.id===n.hold)??null;
  return {status:place?"hold":"absent",period:null,place};
 }
 if(n.mode!=="auto")return {status:"draft",period:null,place:null};
 const p=period(n,t);
 if(!p)return {status:"clock-error",period:null,place:null};
 return {status:p.location?"auto":"absent",period:p,place:n.locations.find(l=>l.id===p.location)??null};
}
export function missingLocations(n){
 const ids=new Set(n.schedule.map(r=>r.location).filter(Boolean));
 return n.locations.filter(l=>ids.has(l.id)&&!l.sceneId);
}
export const goodPos=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
export function plan(n,scene,t){
 const binding=scene.bindings?.[n.id];
 if(!binding?.tokenId)return {status:"unbound"};
 const d=destination(n,t);
 if(d.status==="draft"||d.status==="clock-error")return {status:d.status};
 const p=d.place;
 if(!p||p.sceneId!==scene.id)return {status:"apply",id:binding.tokenId,visible:false,signature:JSON.stringify([n.mode,n.revision,d.period?.start??null,p?.id??null,"hidden",binding.tokenId])};
 const pos=binding.anchors?.[p.id];
 // A missing local position never moves the token to an incorrect place.
 if(!goodPos(pos))return {status:"apply",id:binding.tokenId,visible:false,signature:JSON.stringify([n.mode,n.revision,p.id,"missing",binding.tokenId]),warning:"missing-anchor"};
 return {status:"apply",id:binding.tokenId,visible:true,position:{x:pos.x,y:pos.y},signature:JSON.stringify([n.mode,n.revision,d.period?.start??null,p.id,pos.x,pos.y,binding.tokenId])};
}
export function describe(n,t){
 if(n.mode==="draft")return "Em configuração";
 const d=destination(n,t);
 if(d.status==="clock-error")return "Relógio indisponível";
 if(!d.place)return "Ausente · "+(d.period?.note||"fora das cenas cadastradas");
 return d.place.label+" · "+(d.place.sceneName||"Cena não cadastrada")+(d.status==="hold"?" · rotina suspensa":"")+(d.period?.note?" · "+d.period.note:"");
}
