import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {fakeIndexedDB} from "./idb-harness.mjs";
import {deadlineSummary,rowsFor,validateReader,preferences} from "../core.mjs";
import {data,row} from "./fixtures.mjs";
import {getSourceHandle} from "../source-store.mjs";
let sequence=0;
class Element {
 constructor(tag="div"){this.tagName=tag;this.children=[];this.listeners=new Map();this.value="";this.hidden=false;this.disabled=false;this.open=false;this.checked=false;this.className="";this.ownText="";this.attrs={};this.style={setProperty:(key,value)=>{this.style[key]=value}};}
 set textContent(value){this.ownText=String(value);this.children=[];}
 get textContent(){return this.ownText+this.children.map(x=>x.textContent).join("");}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
 replaceChildren(...nodes){this.children=[];this.ownText="";this.append(...nodes);}
 get lastElementChild(){return this.children.at(-1)}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 querySelectorAll(selector){const result=[];for(const node of this.children){if(selector===`input[type="${node.type}"]`||selector===node.tagName||selector.startsWith('.')&&node.className.split(' ').includes(selector.slice(1)))result.push(node);result.push(...node.querySelectorAll(selector));}return result;}
 setAttribute(key,value){this.attrs[key]=String(value);}
 getAttribute(key){return this.attrs[key];}
 focus(){this.focused=true;}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
 showModal(){this.open=true;}close(){this.open=false;}
 click(){return this.fire('click');}
 addEventListener(type,fn){this.listeners.set(type,fn);}
 async fire(type){await this.listeners.get(type)?.({preventDefault(){}});}
}
async function page(t,cases) {
 const originals={document:globalThis.document,window:globalThis.window,chrome:globalThis.chrome,indexedDB:globalThis.indexedDB};
 const source=await readFile(new URL("../popup.html",import.meta.url),"utf8"),elements=new Map();
 for(const [,tag,attrs,id]of source.matchAll(/<(\w+)\b([^>]*\bid="([^"]+)"[^>]*)>/g)){const el=new Element(tag);el.hidden=/\bhidden\b/.test(attrs);el.checked=/\bchecked\b/.test(attrs);elements.set(id,el);}
 const snapshot=validateReader(data(cases)),prefs={enabled:true,leadDays:3};
 let view={config:{},preferences:prefs,sync:{},hasSnapshot:true,rows:rowsFor(snapshot,"2026-11-19"),stale:false,busy:false,draftSource:"",fileAllowed:true,notificationLevel:"granted",badge:deadlineSummary(snapshot,prefs,"2026-11-19")};
 const calls=[],messages=[],state={selection:null},listeners=[];
 globalThis.document={getElementById:id=>elements.get(id),body:new Element("body"),createElement:tag=>new Element(tag),createTextNode:value=>{const el=new Element();el.textContent=value;return el;}};
 globalThis.indexedDB=fakeIndexedDB();
 globalThis.window={addEventListener:()=>{},showOpenFilePicker:async()=>{calls.push("picker");if(state.selection instanceof Error)throw state.selection;return [state.selection];}};
 globalThis.chrome={runtime:{id:"test",onMessage:{addListener:fn=>listeners.push(fn)},sendMessage:async msg=>{
   calls.push(msg.type);messages.push(structuredClone(msg));
   if(msg.type==="SET_PREFS"){view.preferences=preferences(msg.preferences);view.rows=rowsFor(snapshot,"2026-11-19",view.preferences);view.badge=deadlineSummary(snapshot,msg.preferences,"2026-11-19");}
   if(msg.type==="SET_HANDLE_SOURCE") {const handle=await getSourceHandle(msg.key);view.config={kind:"handle",handleKey:msg.key,fileName:handle.name};}
   if(msg.type==="SYNC_NOW")view.fileAllowed=true;
   return {ok:true,status:structuredClone(view)};
  }},permissions:{request:async()=>{calls.push("host-permission");return true;}},tabs:{create:async()=>{}}};
 await import(`../popup.js?ui=${++sequence}`);await new Promise(resolve=>setImmediate(resolve));
 t.after(()=>{Object.assign(globalThis,originals);});
 return {elements,calls,messages,state,setView:value=>{view={...view,...value};},refresh:async()=>{listeners[0]({type:"STATE_CHANGED"},{id:"test"});await new Promise(resolve=>setImmediate(resolve));}};
}
test("Fenster zeigt dieselbe relevante Gesamtsumme und Dringlichkeit wie der Zähler",async t=>{
 const cases=[...Array.from({length:3},(_,i)=>row({id:`soon-${i}`,expiresOn:"2026-11-22"})),...Array.from({length:2},(_,i)=>row({id:`old-${i}`,expiresOn:"2026-11-18"})),row({id:"later",expiresOn:"2027-01-01"})];
 const p=await page(t,cases),$=id=>p.elements.get(id);
 assert.equal($("error").hidden,true);
 assert.equal($("reminder-summary").textContent,"5 relevante Fristen · 2 überfällig · 3 bevorstehend");
 assert.equal($("rows").children.filter(x=>x.className.includes("overdue")).length,2);
 assert.equal($("rows").children.filter(x=>x.className.includes("soon")).length,3);
 assert.equal($("rows").children.length,6);
 for(const tr of $("rows").children){assert.equal(tr.children.length,5);assert.equal(tr.children[2].textContent,cases[0].areaName);assert.equal(tr.children[1].title,tr.children[1].textContent);assert.ok(tr.children[4].querySelector('button'));assert.match(tr.style['--row-color'],/^#[0-9a-f]{6}$/);}
 assert.match($("rows").children[0].children[0].textContent,/Überfällig/);
 assert.equal($("rows").children.filter(x=>x.className==="current").length,1);
 $("enabled").checked=false;await $("enabled").fire("change");assert.equal($("reminder-summary").textContent,"Erinnerungen ausgeschaltet");
});
test("Dateiauswahl im Popup nutzt den nativen Dialog, behält den Handle und fordert keine breite Hostfreigabe an",async t=>{
 const p=await page(t,[row()]),$=id=>p.elements.get(id);
 p.state.selection={kind:"file",name:"Meine Datei.html",getFile:async()=>{}};
 await $("choose-file").fire("click");
 assert.ok(p.calls.indexOf("picker")<p.calls.indexOf("SET_HANDLE_SOURCE"));
 assert.equal(p.calls.includes("host-permission"),false);assert.equal($("selected-file").textContent,"Verbunden: Meine Datei.html");
 assert.equal($("source-details").open,false);assert.equal($("refresh").disabled,false);
 const aborted=new Error("aborted");aborted.name="AbortError";p.state.selection=aborted;
 await $("choose-file").fire("click");assert.equal($("error").hidden,true);
 assert.equal($("selected-file").textContent,"Verbunden: Meine Datei.html");
});
test("Popup erneuert eine entzogene Dateifreigabe nur durch ausdrücklichen Klick und nur lesend",async t=>{
 const p=await page(t,[row()]),$=id=>p.elements.get(id);let descriptor;
 p.state.selection={kind:"file",name:"Meine Datei.html",getFile:async()=>{},requestPermission:async value=>{descriptor=value;return "granted";}};
 await $("choose-file").fire("click");
 p.setView({fileAllowed:false});await p.refresh();assert.equal($("grant-file").hidden,false);
 await $("grant-file").fire("click");assert.deepEqual(descriptor,{mode:"read"});assert.ok(p.calls.includes("SYNC_NOW"));
 assert.equal(p.calls.includes("host-permission"),false);
});
test("Popup fängt einen vom Browser gesperrten nativen Dateidialog verständlich ab",async t=>{
 const p=await page(t,[row()]),$=id=>p.elements.get(id);
 globalThis.window.showOpenFilePicker=()=>{throw new DOMException("Die Dateiauswahl wurde vom Browser gesperrt.","SecurityError");};
 await $("choose-file").fire("click");
 assert.equal($("error").hidden,false);assert.match($("error").textContent,/gesperrt/);
 assert.equal($("choose-file").disabled,false);assert.equal(p.calls.includes("SET_HANDLE_SOURCE"),false);
});

test("Warnzeilen lassen sich ergänzen; doppelte Fristen werden vor dem Speichern erklärt",async t=>{
 const p=await page(t,[row()]),$=id=>p.elements.get(id);
 assert.equal($("warning-rows").children.length,1);assert.equal($("warning-rows").children[0].querySelector('input[type="number"]').value,"3");
 await $("add-warning").fire('click');assert.equal($("warning-rows").children.length,2);
 $("warning-rows").children[1].querySelector('input[type="number"]').value="3";
 await $("preferences-form").fire('submit');assert.match($("error").textContent,/doppelt/);assert.equal(p.calls.includes('SET_PREFS'),false);
 $("warning-rows").children[1].querySelector('input[type="number"]').value="7";
 await $("preferences-form").fire('submit');await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(p.messages.find(x=>x.type==='SET_PREFS').preferences.warnings.map(x=>x.days),[7,3]);
});
test("Pause ist pro Plakat datiert und kann auch im Voraus gesetzt werden",async t=>{
 const p=await page(t,[row({expiresOn:"2027-01-01"})]),$=id=>p.elements.get(id);
 await $("rows").children[0].children[4].querySelector('button').fire('click');assert.equal($("snooze-dialog").open,true);
 $("snooze-choice").value='custom';await $("snooze-choice").fire('change');assert.equal($("snooze-custom").hidden,false);
 $("snooze-date").value='2027-01-02';await $("snooze-form").fire('submit');
 const msg=p.messages.find(x=>x.type==='SET_SNOOZE');assert.equal(msg.id,row().id);assert.ok(msg.posterId);assert.equal(msg.until,'2027-01-02');assert.equal($("snooze-dialog").open,false);
});
test("TXT-Import fragt die Pfadübernahme ab und lässt sie standardmäßig aus",async t=>{
 const p=await page(t,[row()]),$=id=>p.elements.get(id);
 $("settings-file").files=[{size:300,text:async()=>`F.R.A.N.K. – Erinnerungseinstellungen\nFormat: 1\nBenachrichtigungen: Ein\nVorwarnung: 7 Tage vorher\nFarbe: Orange (#e79532)\nAb Stichtag erinnern: Ja\nFarbe am Stichtag: Rot (#b64138)\nDateipfad: Z:\\Gemeinsam\\Plan.html`}];
 await $("settings-file").fire('change');assert.equal($("import-dialog").open,true);assert.equal($("import-path").checked,false);
 await $("confirm-import").fire('click');const msg=p.messages.find(x=>x.type==='IMPORT_SETTINGS');assert.equal(msg.useSource,false);assert.equal(msg.preferences.warnings[0].days,7);assert.equal(p.calls.includes('host-permission'),false);
});
