import test from "node:test";
import assert from "node:assert/strict";
import {fakeIndexedDB} from "./idb-harness.mjs";
import {setup} from "./watch-harness.mjs";
import {data,row,documentFor} from "./fixtures.mjs";
import {saveSourceHandle,getSourceHandle} from "../source-store.mjs";

async function scenario(t) {
 const oldIDB=globalThis.indexedDB;globalThis.indexedDB=fakeIndexedDB();
 t.after(()=>{globalThis.indexedDB=oldIDB;});
 const h=await setup(t),state={content:documentFor(data()),permission:"granted",available:true,reads:0};
 const handle={kind:"file",name:"Gewählte Datei.html",queryPermission:async descriptor=>{assert.equal(descriptor.mode,"read");return state.permission;},
  getFile:async()=>{state.reads++;if(!state.available)throw new Error("offline");return {name:handle.name,stream:()=>new Blob([state.content]).stream()};}};
 const select=async(hnd=handle)=>h.message({type:"SET_HANDLE_SOURCE",key:await saveSourceHandle(hnd)});
 return {h,state,handle,select};
}
test("Dateiauswahl: Nur lesender Handle wird dauerhaft referenziert, kein Pfadabruf und keine neue Hostfreigabe",async t=>{
 const {h,state,select}=await scenario(t);h.permissions({file:false,host:false});
 const result=await select();assert.equal(result.ok,true,result.error);assert.equal(state.reads,1);
 assert.equal(h.state().config.kind,"handle");assert.equal(h.state().config.fileName,"Gewählte Datei.html");
 assert.equal(h.state().config.sourceURL,undefined);assert.equal(h.calls.fetch.length,0);
 assert.equal(h.badge().text,"1");assert.equal(result.status.fileAllowed,true);
 await h.message({type:"GET_STATUS"});assert.equal(state.reads,1);
});
test("Gespeicherte Dateiauswahl wird nach Worker-/Browserstart ohne neues Auswahlfenster gelesen",async t=>{
 const {h,state,select}=await scenario(t);await select();const key=h.state().config.handleKey;
 state.content=documentFor(data([row({title:"Geänderter Aushang",expiresOn:"2026-11-18"})]));
 await h.reboot();assert.equal(state.reads,1);h.api.runtime.onStartup.emit();await h.flush();
 assert.equal(state.reads,2);assert.equal(h.state().config.handleKey,key);
 assert.equal(h.state().snapshot.cases[0].title,"Geänderter Aushang");assert.equal(h.badge().background,"#b64138");
 assert.equal(h.calls.fetch.length,0);
});
test("Unerreichbarer oder beschädigter ausgewählter Dateistand erhält Cache und Badge",async t=>{
 const {h,state,select}=await scenario(t);await select();state.available=false;
 let result=await h.message({type:"SYNC_NOW"});assert.equal(result.ok,false);assert.equal(h.badge().text,"1");
 assert.equal(h.state().snapshot.cases[0].title,"Mario Barth");
 state.available=true;state.content="broken";result=await h.message({type:"SYNC_NOW"});assert.equal(result.ok,false);assert.equal(h.badge().text,"1");
 state.content=documentFor(data([]));await h.message({type:"SYNC_NOW"});assert.equal(h.badge().text,"");
});
test("Entzogene Lesefreigabe fordert keinen Zugriff im Hintergrund an und erhält den Stand",async t=>{
 const {h,state,select}=await scenario(t);await select();state.permission="prompt";
 const result=await h.message({type:"SYNC_NOW"});assert.equal(result.ok,false);assert.equal(h.state().sync.lastErrorCode,"permission");
 assert.equal(state.reads,1);assert.equal(result.status.fileAllowed,false);assert.equal(h.badge().text,"1");
 state.permission="granted";await h.message({type:"SYNC_NOW"});assert.equal(state.reads,2);
});
test("Ungültige Ersatzdatei übernimmt weder Quelle noch Handle und lässt das bisherige Badge bestehen",async t=>{
 const {h,select}=await scenario(t);await select();const old=h.state().config;
 const bad={kind:"file",name:"falsch.html",queryPermission:async()=>"granted",getFile:async()=>({name:"falsch.html",stream:()=>new Blob(["broken"]).stream()})};
 const key=await saveSourceHandle(bad),result=await h.message({type:"SET_HANDLE_SOURCE",key});
 assert.equal(result.ok,false);assert.deepEqual(h.state().config,old);assert.equal(h.badge().text,"1");
 await assert.rejects(getSourceHandle(key),/nicht mehr verfügbar/);
});
test("Dateidatenbestand ist beim automatischen Abgleich gepinnt; bewusste neue Auswahl darf ihn wechseln",async t=>{
 const {h,state,select}=await scenario(t);await select();state.content=documentFor(data([row()],{datasetId:"other"}));
 assert.equal((await h.message({type:"SYNC_NOW"})).ok,false);assert.equal(h.state().config.datasetId,"dataset-a");
 assert.equal((await select()).ok,true);assert.equal(h.state().config.datasetId,"other");
});
test("Bisherige Pfadquelle bleibt bis zur gültigen Dateiauswahl erhalten und ist als Rückfallweg nutzbar",async t=>{
 const {h,select}=await scenario(t);
 assert.equal((await h.message({type:"SET_SOURCE",value:"Z:\\Marketing\\Poster Tracker.html"})).ok,true);
 const path=h.state().config.sourceURL;await select();const key=h.state().config.handleKey;
 assert.equal(h.state().config.kind,"handle");
 assert.equal((await h.message({type:"SET_SOURCE",value:path})).ok,true);assert.equal(h.state().config.kind,undefined);
 await assert.rejects(getSourceHandle(key));
});
