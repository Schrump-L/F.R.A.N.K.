import test from "node:test";
import assert from "node:assert/strict";
import {data,row,documentFor} from "./fixtures.mjs";
import {validateReader,STALE_MS,noticeKey} from "../core.mjs";

const localTime=(day=19)=>new Date(2026,10,day,10,0,0).getTime();
const SOURCE="file:///Z:/Marketing/Poster%20Tracker.html";
let sequence=0;
const event=()=>({listeners:[],addListener(fn){this.listeners.push(fn);},emit(...args){for(const fn of this.listeners)fn(...args);}});
async function setup(t,initial={}) {
 const originalChrome=globalThis.chrome,originalFetch=globalThis.fetch,originalNow=Date.now;
 let clock=localTime(), store=structuredClone(initial), supply=()=>new Response(documentFor(data()));
 const calls={fetch:[],notices:[],cleared:[],tabs:[],popups:0,windows:[],focused:[]};const notices=new Map(), alarms=new Map(), badge={text:"",background:null,foreground:null};
 let fileAllowed=true, hostAllowed=true, notificationAllowed=true, notificationFails=false, popupFails=false;
 const windows=new Map(),session={};
 const api={
  runtime:{id:"test-id",getURL:path=>`chrome-extension://test-id/${path}`,lastError:null,onMessage:event(),onStartup:event(),onInstalled:event(),sendMessage:async()=>{}},
  storage:{session:{get:async()=>({...session}),set:async patch=>Object.assign(session,patch)},local:{get:async()=>structuredClone(store),set:async patch=>{Object.assign(store,structuredClone(patch));},setAccessLevel:async()=>{}}},
  extension:{isAllowedFileSchemeAccess:callback=>callback(fileAllowed)},
  permissions:{contains:async()=>hostAllowed,onRemoved:event()},
  notifications:{getPermissionLevel:async()=>notificationAllowed?"granted":"denied",
   create:async(id,options)=>{if(notificationFails)throw new Error("notification unavailable");calls.notices.push({id,options:structuredClone(options)});notices.set(id,options);return id;},
   clear:async id=>{calls.cleared.push(id);return notices.delete(id);},onClicked:event(),onButtonClicked:event()},
  alarms:{get:async name=>alarms.get(name),create:async(name,options)=>{alarms.set(name,{name,scheduledTime:options.when});},clear:async name=>alarms.delete(name),onAlarm:event()},
  windows:{create:async options=>{const w={id:1+windows.size,tabs:[{url:options.url}]};windows.set(w.id,w);calls.windows.push(options);return w;},get:async id=>{if(!windows.has(id))throw Error("closed");return windows.get(id);},update:async(id,options)=>{calls.focused.push({id,options});}},
  action:{onClicked:event(),setBadgeText:async value=>{badge.text=value.text;},setBadgeBackgroundColor:async value=>{badge.background=value.color;},setBadgeTextColor:async value=>{badge.foreground=value.color;},openPopup:async()=>{calls.popups++;if(popupFails)throw new Error("no active window");}},
  tabs:{create:async options=>{calls.tabs.push(options);}}
 };
 globalThis.chrome=api;Date.now=()=>clock;
 globalThis.fetch=async(url,options)=>{calls.fetch.push({url,options});return supply(url,options);};
 const boot=async()=>{
  for(const group of [api.runtime,api.permissions,api.notifications,api.alarms,api.action])for(const value of Object.values(group))if(value?.listeners)value.listeners.length=0;
  const mod=await import(`../background.js?test=${++sequence}`);await mod.serial(async()=>{});return mod;
 };
 let mod=await boot();
 t.after(async()=>{await mod.serial(async()=>{});globalThis.chrome=originalChrome;globalThis.fetch=originalFetch;Date.now=originalNow;});
 const sender={id:api.runtime.id,url:api.runtime.getURL("popup.html")};
 return {api,calls,notices,alarms,sender,badge:()=>structuredClone(badge),get mod(){return mod;},state:()=>structuredClone(store),
  setClock:value=>{clock=value;},patch:value=>Object.assign(store,structuredClone(value)),
  setSupply:fn=>{supply=fn;},permissions:({file=true,host=true,notifications=true,failNotice=false,failPopup=false}={})=>{
   fileAllowed=file;hostAllowed=host;notificationAllowed=notifications;notificationFails=failNotice;popupFails=failPopup;
  },flush:async()=>{await mod.serial(async()=>{});},reboot:async()=>{mod=await boot();},
  message:message=>mod.handleMessage(message,sender)};
}
const saved=(cases=[row()],extra={})=>({config:{sourceURL:SOURCE,datasetId:"dataset-a"},snapshot:validateReader(data(cases)),
 preferences:{enabled:true,leadDays:3},sync:{lastSuccessAt:localTime()},seen:{},...extra});

test("Worker-Start und Statusanzeige lesen keine Datei; Browserstart liest asynchron genau einmal",async t=>{
 const h=await setup(t,saved());assert.equal(h.calls.fetch.length,0);
 let resolveFile;h.setSupply(()=>new Promise(resolve=>{resolveFile=resolve;}));
 h.api.runtime.onStartup.emit();
 // Allow the queued startup to reach the deferred file fetch.
 for(let i=0;i<20 && !resolveFile;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.ok(resolveFile);const status=await h.message({type:"GET_STATUS"});
 assert.equal(status.status.busy,true);assert.equal(status.status.rows[0].title,"Mario Barth");assert.equal(h.calls.fetch.length,1);
 resolveFile(new Response(documentFor(data())));await h.flush();
 assert.equal((await h.message({type:"GET_STATUS"})).status.busy,false);
 assert.equal(h.calls.fetch.length,1);
 h.api.alarms.onAlarm.emit({name:h.mod.ALARM});await h.flush();assert.equal(h.calls.fetch.length,1);
 h.setSupply(()=>new Response(documentFor(data())));
 await h.message({type:"SYNC_NOW"});assert.equal(h.calls.fetch.length,2);
});
test("Ersteinrichtung speichert Quelle, Datenbestand und persönliche Einstellung",async t=>{
 const h=await setup(t,{preferences:{enabled:false,leadDays:7}});
 const result=await h.message({type:"SET_SOURCE",value:"Z:\\Marketing\\Poster Tracker.html"});
 assert.equal(result.ok,true);const state=h.state();
 assert.equal(state.config.sourceURL,SOURCE);assert.equal(state.config.datasetId,"dataset-a");
 assert.deepEqual(state.preferences,{enabled:false,leadDays:7});assert.ok(state.sync.lastSuccessAt);
 assert.equal(h.calls.notices.length,0);assert.equal(h.calls.fetch[0].options.method,"GET");
 assert.equal(h.calls.fetch[0].options.credentials,"omit");assert.equal(h.calls.fetch[0].options.redirect,"error");
 assert.equal(state.snapshot.updatedAt,undefined);assert.equal(state.snapshot.history,undefined);
});
test("Einmal vorwarnen, offline weiterarbeiten und nach Worker-Neustart nicht erneut vorwarnen",async t=>{
 const h=await setup(t,saved());await h.mod.evaluate();assert.equal(h.calls.notices.length,1);
 h.setSupply(()=>{throw new Error("share unavailable");});
 h.api.runtime.onStartup.emit();await h.flush();assert.equal(h.calls.notices.length,1);
 assert.equal(h.state().snapshot.cases[0].title,"Mario Barth");
 assert.equal(h.state().sync.lastSuccessAt,localTime());assert.equal(h.state().sync.lastErrorCode,"unreachable");
 await h.reboot();h.api.runtime.onStartup.emit();await h.flush();assert.equal(h.calls.notices.length,1);
 h.setClock(localTime(22));await h.mod.evaluate();assert.equal(h.calls.notices.length,2);
 assert.equal(h.calls.notices[1].options.message,"Ein Poster ist fällig.");
 h.setClock(localTime(30));await h.mod.evaluate();assert.equal(h.calls.notices.length,2);
});
test("Zwei-Wochen-Hinweis nur einmal je Ausfallphase, Cache bleibt danach aktiv",async t=>{
 const h=await setup(t,saved([row({expiresOn:"2026-12-05"})],{preferences:{enabled:true,leadDays:0}}));
 h.setClock(localTime()+STALE_MS-1);await h.mod.evaluate();assert.equal(h.calls.notices.length,0);
 h.setClock(localTime()+STALE_MS);await h.mod.evaluate();
 assert.equal(h.calls.notices.filter(n=>n.id===h.mod.SYNC_NOTICE).length,1);assert.equal(h.state().staleWarned,true);
 await h.reboot();await h.mod.evaluate();assert.equal(h.calls.notices.filter(n=>n.id===h.mod.SYNC_NOTICE).length,1);
 h.setClock(new Date(2026,11,5,10).getTime());await h.mod.evaluate();
 assert.match(h.calls.notices.at(-1).options.message,/Ein Poster ist fällig/);assert.match(h.calls.notices.at(-1).options.message,/Älterer Datenstand/);
 h.setSupply(()=>new Response(documentFor(data([row({expiresOn:"2026-12-05"})],{updatedAt:0}))));
 assert.equal((await h.mod.synchronize()).ok,true);assert.equal(h.state().staleWarned,false);
 const success=h.state().sync.lastSuccessAt;assert.equal(success,Date.now());
 h.setClock(success+STALE_MS);await h.mod.evaluate();assert.equal(h.calls.notices.filter(n=>n.id===h.mod.SYNC_NOTICE).length,2);
});
test("Ungültiger neuer Stand und anderer Datenbestand ersetzen den Cache nicht",async t=>{
 const h=await setup(t,saved());const original=h.state();
 for(const input of [data([row(),row()]),data([row()],{datasetId:"dataset-other"}),data([row({expiresOn:"2026-02-30"})])]) {
  h.setSupply(()=>new Response(documentFor(input)));
  assert.equal((await h.mod.synchronize()).ok,false);
  assert.deepEqual(h.state().snapshot,original.snapshot);assert.deepEqual(h.state().config,original.config);
  assert.equal(h.state().sync.lastSuccessAt,original.sync.lastSuccessAt);
 }
 // An explicitly chosen replacement may establish a different dataset.
 h.setSupply(()=>new Response(documentFor(data([row()],{datasetId:"dataset-other"}))));
 assert.equal((await h.message({type:"SET_SOURCE",value:SOURCE})).ok,true);
 assert.equal(h.state().config.datasetId,"dataset-other");
});
test("Eine fehlerhafte Ersatzdatei verändert weder Quelle, Cache noch deren Abgleichstatus",async t=>{
 const h=await setup(t,saved());const before=h.state();h.setSupply(()=>new Response("not a tracker"));
 const result=await h.message({type:"SET_SOURCE",value:"Z:\\Anderer Ordner\\falsch.html"});
 assert.equal(result.ok,false);assert.deepEqual(h.state(),before);
});
test("Ein normaler Plakatwechsel verwirft alte Schlüssel und sichtbare alte Hinweise",async t=>{
 const h=await setup(t,saved());await h.mod.evaluate();assert.ok(h.notices.has(h.mod.POSTER_NOTICE));
 h.setSupply(()=>new Response(documentFor(data([row({title:"Neues Poster",expiresOn:"2026-12-20"})]))));
 await h.message({type:"SYNC_NOW"});
 assert.equal(h.notices.has(h.mod.POSTER_NOTICE),false);assert.deepEqual(h.state().seen,{});
 h.setClock(localTime(22));await h.mod.evaluate();assert.equal(h.calls.notices.length,1);
 assert.equal(h.state().snapshot.cases[0].title,"Neues Poster");
});
test("Deaktivieren wirkt auch während eines langsamen Abgleichs sofort",async t=>{
 const h=await setup(t,saved());let resolveFile;
 h.setSupply(()=>new Promise(resolve=>{resolveFile=resolve;}));
 h.api.runtime.onStartup.emit();
 for(let i=0;i<20 && !resolveFile;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.ok(resolveFile);
 const off=await h.message({type:"SET_PREFS",preferences:{enabled:false,leadDays:3}});
 assert.equal(off.status.preferences.enabled,false);assert.equal(off.status.busy,true);
 resolveFile(new Response(documentFor(data())));await h.flush();
 assert.equal(h.calls.notices.length,0);assert.equal(h.state().preferences.enabled,false);
 assert.equal(h.alarms.size,0);
 await h.message({type:"SET_PREFS",preferences:{enabled:true,leadDays:3}});await h.flush();
 assert.equal(h.calls.notices.length,1);assert.equal(h.alarms.size,1);
});
test("Aus blendet alle Hinweise aus, Datenabgleich beim Browserstart bleibt erhalten",async t=>{
 const h=await setup(t,saved([row()],{preferences:{enabled:false,leadDays:7}}));
 h.setClock(localTime()+STALE_MS*2);h.api.runtime.onStartup.emit();await h.flush();
 assert.equal(h.calls.fetch.length,1);assert.equal(h.calls.notices.length,0);assert.equal(h.alarms.size,0);
 assert.equal(h.state().snapshot.cases[0].title,"Mario Barth");
});
test("Blockierte Benachrichtigungen und API-Fehler setzen keinen Gesendet-Merker",async t=>{
 const h=await setup(t,saved());h.permissions({notifications:false});await h.mod.evaluate();
 assert.equal(h.calls.notices.length,0);assert.deepEqual(h.state().seen,{});
 h.permissions({failNotice:true});await h.mod.evaluate();assert.deepEqual(h.state().seen,{});
 h.permissions();await h.mod.evaluate();assert.equal(h.calls.notices.length,1);
 assert.ok(Object.keys(h.state().seen).length);
 const options=h.calls.notices[0].options;
 assert.equal(options.silent,true);assert.equal(options.requireInteraction,false);
 assert.deepEqual(options.buttons,[{title:"Benachrichtigungen deaktivieren"}]);
});
test("Fehlende Dateiberechtigung führt zu keinem Leseversuch und erhält den Cache",async t=>{
 const h=await setup(t,saved());h.permissions({file:false});
 assert.equal((await h.mod.synchronize()).ok,false);assert.equal(h.calls.fetch.length,0);
 assert.equal(h.state().sync.lastErrorCode,"permission");assert.ok(h.state().snapshot);
});
test("Benachrichtigung öffnet Übersicht; Deaktivieren-Button schaltet persönliche Hinweise aus",async t=>{
 const h=await setup(t,saved());h.api.notifications.onClicked.emit(h.mod.POSTER_NOTICE);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(h.calls.windows.length,1);assert.equal(h.calls.windows[0].width,1170);
 h.permissions({failPopup:true});h.api.notifications.onClicked.emit(h.mod.SYNC_NOTICE);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(h.calls.focused.length,1);assert.equal(h.calls.windows.length,1);
 h.api.notifications.onButtonClicked.emit(h.mod.POSTER_NOTICE,0);
 await new Promise(resolve=>setImmediate(resolve));await h.flush();assert.equal(h.state().preferences.enabled,false);
});
test("Aufrufe anderer Seiten und nachträglich manipulierte Webadressen werden abgewehrt",async t=>{
 const h=await setup(t,saved());
 for(const sender of [{id:"other",url:h.sender.url},{id:h.sender.id,url:"https://example.com"},{id:h.sender.id,url:h.sender.url+".evil"}]) {
  await assert.rejects(h.mod.handleMessage({type:"SYNC_NOW"},sender),/Nicht erlaubter/);
 }
 await assert.rejects(h.message({type:"SET_SOURCE",value:"https://example.com/plan.html"}));
 h.patch({config:{sourceURL:"https://example.com/plan.html",datasetId:"dataset-a"}});
 assert.equal((await h.mod.synchronize()).ok,false);assert.equal(h.calls.fetch.length,0);
 assert.equal(h.state().snapshot.cases.length,1);
});
test("Gleicher Titel an zwei IDs erzeugt zwei Aushänge; abgelaufene bleiben aktiv",async t=>{
 const cases=[row({expiresOn:"2026-10-01"}),row({id:"case-08",number:8,expiresOn:"2026-10-01"})];
 const h=await setup(t,saved(cases));h.setSupply(()=>new Response(documentFor(data(cases))));
 await h.message({type:"SYNC_NOW"});assert.equal(h.state().snapshot.cases.length,2);
 assert.equal(h.calls.notices[0].options.message,"Zwei Poster sind fällig.");
 assert.ok(h.state().seen[noticeKey("dataset-a",cases[0],"overdue")]);
 assert.ok(h.state().seen[noticeKey("dataset-a",cases[1],"overdue")]);
});
