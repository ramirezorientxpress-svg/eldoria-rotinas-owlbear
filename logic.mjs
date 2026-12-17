export const KEY = "br.eldoria.npc-routines/v1";
export const ROUTINE = [
  {start:0,end:300,place:null,name:"Descanso noturno"},
  {start:300,end:420,place:"kitchen",name:"Preparação na cozinha"},
  {start:420,end:600,place:"bar",name:"Atendimento no balcão"},
  {start:600,end:720,place:null,name:"Administração, compras e fornecedores"},
  {start:720,end:900,place:"hall",name:"Atendimento no salão"},
  {start:900,end:1020,place:null,name:"Família e descanso"},
  {start:1020,end:1320,place:"bar",name:"Atendimento no balcão"},
  {start:1320,end:1440,place:null,name:"Descanso noturno"}
];
const valid = n => Number.isInteger(n)&&n>=0&&n<1440;
export const formatTime = n => valid(n) ? String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0") : "—";
export function parseTime(s) {
 const m=typeof s==="string"&&s.match(/^\s*(\d{1,2}):(\d{2})\s*$/);
 return m&&+m[1]<24&&+m[2]<60 ? +m[1]*60+ +m[2] : null;
}
export function blockAt(t) {
 return valid(t)?ROUTINE.find(b=>t>=b.start&&t<b.end):undefined;
}
export function plan(cfg,t,force=false) {
 if(!cfg?.tokenId||!cfg.enabled)return {status:"paused"};
 const b=blockAt(t); if(!b)return {status:"bad-clock"};
 if(!force&&cfg.lastBlock===b.start)return {status:"unchanged"};
 if(!b.place)return {status:"apply", block:b, visible:false};
 const p=cfg.anchors?.[b.place];
 if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return {status:"missing-anchor",block:b};
 return {status:"apply",block:b,visible:true,position:{x:p.x,y:p.y}};
}
const own=(o,k)=>o!=null&&Object.prototype.hasOwnProperty.call(o,k);
function at(o,p){for(const k of p){if(!own(o,k))return undefined;o=o[k]}return o}
const mod=(n,m)=>((n%m)+m)%m;
export function readClock(meta,m) {
 if(!m||!Array.isArray(m.path))return null;
 const v=at(meta,m.path);
 let t=null;
 switch(m.kind){
 case "text":t=parseTime(v);break;
 case "minutes":if(Number.isInteger(v))t=mod(v,1440);break;
 case "seconds":if(Number.isFinite(v))t=Math.floor(mod(v,86400)/60);break;
 case "ms":if(Number.isFinite(v))t=Math.floor(mod(v,86400000)/60000);break;
 case "hhmm":if(Number.isInteger(v)&&v>=0&&v<2400&&v%100<60)t=Math.floor(v/100)*60+v%100;break;
 case "pair":{const mm=at(meta,m.minutePath||[]);if(Number.isInteger(v)&&v>=0&&v<24&&Number.isInteger(mm)&&mm>=0&&mm<60)t=v*60+mm;break;}
 }
 return valid(t)?t:null;
}
export function snapshot(meta) {
 const out=[];
 function walk(obj,path,depth){
  if(depth>6||out.length>=150||!obj||typeof obj!=="object"||Array.isArray(obj))return;
  for(const [k,v] of Object.entries(obj)){
   if(out.length>=150)break;
   if(!path.length&&k===KEY)continue;
   const p=[...path,k];
   if(typeof v==="number"&&Number.isFinite(v)||typeof v==="string"&&parseTime(v)!==null)out.push({path:p,value:v});
   else if(v&&typeof v==="object")walk(v,p,depth+1);
  }
 }
 // Clock-related namespaces are scanned first, followed by other metadata.
 const entries=Object.entries(meta||{}).sort(([a],[b])=>Number(/owlclock|vijexa|clock|time/i.test(b))-Number(/owlclock|vijexa|clock|time/i.test(a)));
 walk(Object.fromEntries(entries),[],0);
 return out;
}
const pathKey=p=>JSON.stringify(p);
export function detect(a,b,ta,tb) {
 const aMap=new Map(a.map(v=>[pathKey(v.path),v.value]));
 const bMap=new Map(b.map(v=>[pathKey(v.path),v.value]));
 const result=[];
 const add=(kind,path,minutePath)=>{
  const m={kind,path,...(minutePath?{minutePath}:{})};
  const obj=(entries)=>{const o=Object.create(null);for(const k of [path,minutePath].filter(Boolean)){let q=o;for(const key of k.slice(0,-1)){q[key]??=Object.create(null);q=q[key]}q[k.at(-1)]=entries.get(pathKey(k))}return o};
  if(readClock(obj(aMap),m)===ta&&readClock(obj(bMap),m)===tb)result.push(m);
 };
 for(const {path,value} of b){
  const prev=aMap.get(pathKey(path));if(prev===undefined||prev===value)continue;
  if(typeof prev!=="number"||typeof value!=="number"){add("text",path);continue}
  for(const kind of ["minutes","seconds","ms","hhmm"])add(kind,path);
  if(/^(h|hour|hours)$/i.test(path.at(-1))){
   for(const x of b)if(pathKey(x.path.slice(0,-1))===pathKey(path.slice(0,-1))&&/^(m|min|minute|minutes)$/i.test(x.path.at(-1)))add("pair",path,x.path);
  }
 }
 return result.sort((a,b)=>score(b)-score(a));
}
function score(m){return /owlclock|vijexa/i.test(m.path.join("/"))?3:/clock|time|hour|minute/i.test(m.path.join("/"))?2:0}
