import test from "node:test";
import assert from "node:assert/strict";
import {deadlineSummary,validateReader,noticeKey} from "../core.mjs";
import {data,row,documentFor} from "./fixtures.mjs";
import {setup} from "./watch-harness.mjs";
const prefs={enabled:true,leadDays:3},now=new Date(2026,10,19,10).getTime();
const snapshot=cases=>validateReader(data(cases));
const saved=cases=>({config:{sourceURL:"file:///Z:/Marketing/Poster%20Tracker.html",datasetId:"dataset-a"},snapshot:snapshot(cases),preferences:prefs,sync:{lastSuccessAt:now},seen:{}});
const casesFor=(soon,old)=>[...Array.from({length:soon},(_,i)=>row({id:`soon-${i}`,number:i+1,expiresOn:"2026-11-22"})),...Array.from({length:old},(_,i)=>row({id:`old-${i}`,number:soon+i+1,expiresOn:"2026-11-18"}))];

for(const [name,rows,total,color] of [
 ["keine relevanten Fristen",[row({expiresOn:"2027-01-01"}),row({id:"no-date",expiresOn:""})],0,"#e79532"],
 ["drei bevorstehende Fristen",casesFor(3,0),3,"#e79532"],
 ["zwei überfällige Fristen",casesFor(0,2),2,"#b64138"],
 ["drei bevorstehende plus zwei überfällige Fristen",casesFor(3,2),5,"#b64138"]
])test(`Badge: ${name}`,()=>{
 const result=deadlineSummary(snapshot(rows),prefs,"2026-11-19");
 assert.equal(result.total,total);assert.equal(result.text,total?String(total):"");assert.equal(result.color,color);
 assert.equal(result.upcoming+result.overdue,total);
});
test("Badge zählt den Fristtag nur als überfällig und gleiche Titel an eigenen IDs separat",()=>{
 const result=deadlineSummary(snapshot([row({expiresOn:"2026-11-19"}),row({id:"another",expiresOn:"2026-11-19"})]),prefs,"2026-11-19");
 assert.equal(result.total,2);assert.equal(result.overdue,2);assert.equal(result.upcoming,0);
});
test("Badge bleibt nach bereits ausgegebenem Hinweis sichtbar und stimmt mit der Popup-Summe überein",async t=>{
 const h=await setup(t,saved(casesFor(3,2)));await h.mod.evaluate();
 assert.equal(Object.keys(h.state().seen).length,7);assert.equal(h.badge().text,"5");assert.equal(h.badge().background,"#b64138");
 const view=(await h.message({type:"GET_STATUS"})).status;
 assert.equal(view.badge.total,5);assert.equal(view.badge.overdue,2);assert.equal(view.badge.upcoming,3);
 assert.equal(view.rows.filter(x=>x.days!==null&&x.days<=prefs.leadDays).length,view.badge.total);
 await h.mod.evaluate();assert.equal(h.calls.notices.length,1);assert.equal(h.badge().text,"5");
});
test("Badge wird beim Worker-Start ohne Popup initialisiert und nach Neustart wiederhergestellt",async t=>{
 const h=await setup(t,saved(casesFor(3,0)));
 assert.equal(h.badge().text,"3");assert.equal(h.calls.fetch.length,0);
 await h.reboot();assert.equal(h.badge().text,"3");assert.equal(h.calls.fetch.length,0);
 h.api.runtime.onStartup.emit();await h.flush();assert.equal(h.calls.fetch.length,1);
 assert.equal(h.badge().text,"1");
});
test("Badge folgt Vorwarnzeit und Aus-Einstellung unmittelbar ohne neue Dateiabfrage",async t=>{
 const h=await setup(t,saved([row({expiresOn:"2026-11-25"})]));assert.equal(h.badge().text,"");
 await h.message({type:"SET_PREFS",preferences:{enabled:true,leadDays:7}});await h.flush();assert.equal(h.badge().text,"1");
 await h.message({type:"SET_PREFS",preferences:{enabled:false,leadDays:7}});await h.flush();assert.equal(h.badge().text,"");
 await h.message({type:"SET_PREFS",preferences:{enabled:true,leadDays:3}});await h.flush();assert.equal(h.badge().text,"");
 assert.equal(h.calls.fetch.length,0);
});
test("Manuelles Einlesen ändert das Badge und entfernt ein altes Badge bei null",async t=>{
 const h=await setup(t,saved(casesFor(2,1)));assert.equal(h.badge().text,"3");
 h.setSupply(()=>new Response(documentFor(data(casesFor(4,0)))));
 await h.message({type:"SYNC_NOW"});assert.equal(h.badge().text,"4");assert.equal(h.badge().background,"#e79532");
 h.setSupply(()=>new Response(documentFor(data([]))));await h.message({type:"SYNC_NOW"});assert.equal(h.badge().text,"");
 assert.equal(h.calls.fetch.length,2);
});
test("Unerreichbare oder widersprüchliche Datei erhält Badge und Cache",async t=>{
 const h=await setup(t,saved(casesFor(3,2)));
 for(const supply of [()=>{throw new Error("offline");},()=>new Response("broken"),()=>new Response(documentFor(data([row(),row()])))]){
  h.setSupply(supply);const result=await h.message({type:"SYNC_NOW"});assert.equal(result.ok,false);
  assert.equal(h.badge().text,"5");assert.equal(h.badge().background,"#b64138");assert.equal(result.status.badge.total,5);
 }
});
test("Vorhandener Tagesalarm aktualisiert nur den Cache-Zähler und führt keine Dateiabfrage aus",async t=>{
 const h=await setup(t,saved([row({expiresOn:"2026-11-23"})]));assert.equal(h.badge().text,"");
 h.setClock(new Date(2026,10,20,10).getTime());h.api.alarms.onAlarm.emit({name:h.mod.ALARM});await h.flush();
 assert.equal(h.badge().text,"1");assert.equal(h.badge().background,"#e79532");assert.equal(h.calls.fetch.length,0);
 h.setClock(new Date(2026,10,23,10).getTime());h.api.alarms.onAlarm.emit({name:h.mod.ALARM});await h.flush();assert.equal(h.badge().background,"#b64138");
});
test("Synchronisierungshinweis ist keine Frist und geht nicht in den Zähler ein",async t=>{
 const h=await setup(t,saved([row({expiresOn:""})]));h.setClock(now+15*86400000);await h.mod.evaluate();
 assert.equal(h.calls.notices[0].id,h.mod.SYNC_NOTICE);assert.equal(h.badge().text,"");
});
