import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdtemp,readFile,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {setup} from "./watch-harness.mjs";
import {readSnapshot} from "../core.mjs";

const source=process.env.POSTER_TRACKER_HTML;
const integration=(name,fn)=>test(name,{skip:!source?"POSTER_TRACKER_HTML muss auf die Original-HTML zeigen":false},fn);
const require=createRequire(import.meta.url);
let harness;
if(source) harness=require("./poster-harness.cjs");
const clone=value=>JSON.parse(JSON.stringify(value));

async function pair(t) {
 const folder=await mkdtemp(join(tmpdir(),"tracker-pair-")), file=join(folder,"Freier Dateiname.html");
 const original=await readFile(source,"utf8");await writeFile(file,original);
 t.after(()=>rm(folder,{recursive:true,force:true}));
 const poster=harness.environment();await poster.flush();
 const handle=harness.fileHandle(original,"Freier Dateiname.html");
 const originalWritable=handle.createWritable.bind(handle);
 handle.createWritable=async()=>{
  const stream=await originalWritable(),close=stream.close.bind(stream);
  stream.close=async()=>{await close();await writeFile(file,handle.text);};return stream;
 };
 poster.window.showSaveFilePicker=async()=>handle;
 const watch=await setup(t),url=pathToFileURL(file).href;
 watch.setSupply(async requested=>{assert.equal(requested,url);return new Response(await readFile(file));});
 const state=harness.state();state.id="integration-dataset";state.updatedAt=0;
 state.areas[0].pins[0].current={title:"Mario Barth",expiresOn:"2026-11-22"};
 state.areas[0].pins[1].current={title:"Dieter Nuhr",expiresOn:"2026-12-20"};
 poster.api.setData(state);
 const save=async()=>{await poster.nodes.get("saveButton").click();await poster.flush();return handle.text;};
 const sync=async()=>{const result=await watch.message({type:"SYNC_NOW"});assert.equal(result.ok,true,result.error);return result.status;};
 const connect=async()=>{const result=await watch.message({type:"SET_SOURCE",value:url});assert.equal(result.ok,true,result.error);return result.status;};
 return {poster,watch,handle,file,url,save,sync,connect,state,$:id=>poster.nodes.get(id)};
}

integration("Integration: Echte Speicherfunktion erzeugt Datei, die Tracker Watch vollständig liest",async t=>{
 const p=await pair(t);
 // This is the unmodified delivered template, not a fabricated reader fixture.
 const before=await p.watch.message({type:"SET_SOURCE",value:p.url});assert.equal(before.ok,false);assert.match(before.error,/zunächst.*speichern/);
 await p.save();assert.equal(p.handle.writes,1);
 const status=await p.connect();
 assert.equal(p.watch.state().config.datasetId,p.poster.api.data.id);
 assert.equal(status.rows.length,2);assert.deepEqual(status.rows.map(x=>x.title),["Mario Barth","Dieter Nuhr"]);
 assert.equal(status.rows[0].expiresOn,"2026-11-22");assert.equal(status.rows[0].name,"Standort");assert.equal(status.rows[0].areaName,"Foyer");
 assert.equal(p.watch.calls.notices[0].options.message,"Ein Poster wird bald fällig.");
 const saved=await readFile(p.file,"utf8");assert.match(saved,/<meta name="poster-tracker-signature" content="poster-tracker">/);
 assert.match(saved,/<!-- Konzeption und Entwicklung: Linus Terbeck -->/);
 assert.doesNotMatch(saved,/Erstellt für die Westfalenhallen Unternehmensgruppe GmbH/);
 assert.equal(p.poster.api.readStateFromText(saved).id,p.watch.state().snapshot.datasetId);
});
integration("Integration: Tippen, Abbrechen und Bestätigen ohne Dateispeicherung erreichen Watch nicht",async t=>{
 const p=await pair(t);await p.save();await p.connect();const old=await readFile(p.file,"utf8");
 p.poster.api.openPin("a","p1");p.$("pinTitle").value="Ungespeicherter Entwurf";await p.$("pinTitle").emit("input");
 await p.save();assert.equal(p.handle.writes,1);assert.equal(await readFile(p.file,"utf8"),old);
 await p.sync();assert.equal(p.watch.state().snapshot.cases[0].title,"Mario Barth");
 await p.$("cancelPinButton").click();await p.save();assert.equal(p.poster.api.data.areas[0].pins[0].current.title,"Mario Barth");
 p.poster.api.openPin("a","p1");p.$("pinTitle").value="Bestätigte Korrektur";await p.$("pinForm").emit("submit");
 await p.sync();assert.equal(p.watch.state().snapshot.cases[0].title,"Mario Barth");
 await p.save();await p.sync();assert.equal(p.watch.state().snapshot.cases[0].title,"Bestätigte Korrektur");
});
integration("Integration: Tatsächlicher Wechsel mit neuer Frist beendet die alte Überfälligkeitsmeldung",async t=>{
 const p=await pair(t);p.state.areas[0].pins[0].current.expiresOn="2026-11-18";p.poster.api.setData(p.state);
 await p.save();await p.connect();assert.match(p.watch.calls.notices[0].options.message,/ist fällig/);
 p.poster.api.openPin("a","p1");p.$("pinTitle").value="Neues Plakat";p.$("pinExpiryDate").value="2027-01-20";p.$("pinChangedOn").value="2026-11-19";
 await p.$("changePosterButton").click();await p.save();const status=await p.sync();
 const row=status.rows.find(x=>x.id==="p1");assert.equal(row.title,"Neues Plakat");assert.equal(row.expiresOn,"2027-01-20");assert.ok(row.days>3);
 assert.equal(p.poster.confirmations.length,0,"Neue Frist erzeugt keinen Hinweis auf eine unveränderte Frist.");
 assert.equal(p.watch.calls.notices.length,1);assert.equal(p.watch.notices.has(p.watch.mod.POSTER_NOTICE),false);
 const state=p.poster.api.readStateFromText(await readFile(p.file,"utf8"));
 assert.equal(state.areas[0].pins[0].history[0].title,"Mario Barth");assert.equal(state.areas[0].pins[0].history[0].changedOn,"2026-11-19");
 assert.ok(!JSON.stringify(p.watch.state().snapshot).includes("Mario Barth"));
 assert.deepEqual(p.watch.state().seen,{});
});
integration("Integration: Mehrere Tabs, gleiche Titel und identische Pinpositionen bleiben unabhängig",async t=>{
 const p=await pair(t);await p.save();await p.connect();
 assert.equal(p.poster.api.switchArea("b"),true);p.poster.api.createPin({x:.5,y:.5});
 p.$("pinName").value="Standort";p.$("pinTitle").value="Mario Barth";p.$("pinExpiryDate").value="2026-11-22";
 await p.$("pinForm").emit("submit");await p.save();const status=await p.sync();
 const same=status.rows.filter(x=>x.title==="Mario Barth");assert.equal(same.length,2);assert.notEqual(same[0].id,same[1].id);
 assert.deepEqual(same.map(x=>x.areaName).sort(),["Foyer","Nord"]);
 const notices=p.watch.calls.notices;assert.equal(notices.length,2);assert.equal(notices[1].options.message,"Ein Poster wird bald fällig.");
});
integration("Integration: Historie anzeigen, vergangene Fristen und leere neue Frist ändern aktive Daten korrekt",async t=>{
 const p=await pair(t);p.state.areas[0].pins[0].history=[{title:"Historisches Plakat",expiresOn:"2020-01-01",changedOn:"2020-01-02"}];p.poster.api.setData(p.state);
 await p.save();await p.connect();const before=clone(p.watch.state().snapshot);
 p.$("showHistory").checked=true;await p.$("showHistory").emit("change");await p.save();await p.sync();assert.deepEqual(p.watch.state().snapshot,before);
 p.poster.api.openPin("a","p1");p.$("pinTitle").value="Dauerplakat";p.$("pinExpiryDate").value="";p.$("pinChangedOn").value="2026-11-19";
 await p.$("changePosterButton").click();await p.save();const status=await p.sync();
 const row=status.rows.find(x=>x.id==="p1");assert.equal(row.expiresOn,"");assert.equal(row.days,null);assert.equal(row.title,"Dauerplakat");
 assert.ok(!JSON.stringify(p.watch.state().snapshot).includes("Historisches Plakat"));
});
integration("Integration: Automatisches Speichern und gelöschter Schaukasten werden übernommen",async t=>{
 const p=await pair(t);await p.save();await p.connect();
 p.$("autoSave").checked=true;await p.$("autoSave").emit("change");await p.poster.runTimers(450);
 p.poster.api.openPin("a","p1");p.$("pinTitle").value="Automatisch gespeichert";await p.$("pinForm").emit("submit");await p.poster.runTimers(450);
 await p.sync();assert.equal(p.watch.state().snapshot.cases[0].title,"Automatisch gespeichert");
 p.poster.api.setEditing(true);p.poster.api.openPin("a","p1");await p.$("deletePinButton").click();await p.poster.runTimers(450);
 await p.sync();assert.equal(p.watch.state().snapshot.cases.some(x=>x.id==="p1"),false);
 assert.equal(p.poster.api.readStateFromText(await readFile(p.file,"utf8")).areas[0].pins[0].removed,true);
});
integration("Integration: Automatik reicht nur bestätigte Eingaben durch und erhält Watch-Einstellungen",async t=>{
 const p=await pair(t);await p.save();await p.connect();
 await p.watch.message({type:"SET_PREFS",preferences:{enabled:false,leadDays:14}});await p.watch.flush();
 p.$("autoSave").checked=true;await p.$("autoSave").emit("change");await p.poster.runTimers(450);
 p.poster.api.openPin("a","p1");p.$("pinTitle").value="Automatisch gespeichert";p.$("pinExpiryDate").value="2027-01-15";
 await p.$("pinTitle").emit("input");await p.poster.runTimers(450);await p.sync();
 assert.equal(p.watch.state().snapshot.cases[0].title,"Mario Barth");
 await p.$("pinForm").emit("submit");await p.poster.runTimers(450);
 p.watch.api.runtime.onStartup.emit();await p.watch.flush();
 assert.equal(p.watch.state().snapshot.cases[0].title,"Automatisch gespeichert");
 assert.equal(p.watch.state().snapshot.cases[0].expiresOn,"2027-01-15");
 assert.equal(p.watch.state().preferences.enabled,false);assert.deepEqual(p.watch.state().preferences.warnings,[{days:14,color:"#e79532"}]);
 assert.equal(p.watch.calls.notices.length,1);
});
integration("Integration: Schreibfehler im Poster Tracker lassen den gespeicherten Aushang aktiv",async t=>{
 const p=await pair(t);await p.save();await p.connect();const old=await readFile(p.file,"utf8");
 p.poster.api.openPin("a","p1");p.$("pinTitle").value="Noch nicht auf Datenträger";p.$("pinExpiryDate").value="2027-02-01";
 await p.$("pinForm").emit("submit");p.handle.setFail(true);await p.save();
 assert.ok(p.poster.api.saveError);assert.equal(await readFile(p.file,"utf8"),old);
 await p.sync();assert.equal(p.watch.state().snapshot.cases[0].title,"Mario Barth");
 p.handle.setFail(false);await p.save();await p.sync();assert.equal(p.watch.state().snapshot.cases[0].title,"Noch nicht auf Datenträger");
});
async function cancelOldExpiry(t,newExpiry) {
 const p=await pair(t);p.state.areas[0].pins[0].current.expiresOn="2026-11-18";p.state.settings.autoSave=true;p.poster.api.setData(p.state);
 await p.save();await p.connect();const originalState=JSON.stringify(p.poster.api.data),originalFile=await readFile(p.file,"utf8"),originalWrites=p.handle.writes;
 p.poster.api.openPin("a","p1");p.$("pinTitle").value="Anderes Plakat";p.$("pinChangedOn").value="2026-11-19";
 p.poster.setConfirm(false);await p.$("changePosterButton").click();await p.poster.runTimers(450);
 assert.equal(p.poster.confirmations.length,1);assert.match(p.poster.confirmations[0],/Frist.*nicht geändert/);assert.match(p.poster.confirmations[0],/18\.11\.2026/);
 assert.match(p.poster.confirmations[0],/OK:.*übernehmen/);assert.match(p.poster.confirmations[0],/Abbrechen:.*Bearbeitung/);
 assert.equal(JSON.stringify(p.poster.api.data),originalState);assert.equal(await readFile(p.file,"utf8"),originalFile);assert.equal(p.handle.writes,originalWrites);
 assert.ok(p.poster.api.pinContext);assert.equal(p.$("pinTitle").value,"Anderes Plakat");assert.equal(p.$("pinExpiryDate").value,"2026-11-18");
 assert.equal(p.poster.context.document.activeElement.id,"pinExpiryDate");
 await p.sync();assert.equal(p.watch.state().snapshot.cases.find(x=>x.id==="p1").title,"Mario Barth");assert.equal(p.watch.calls.notices.length,1);
 // The user's explicit correction needs no second confirmation, including clearing.
 p.$("pinExpiryDate").value=newExpiry;await p.$("changePosterButton").click();await p.poster.runTimers(450);const status=await p.sync();
 assert.equal(p.poster.confirmations.length,1);const row=status.rows.find(x=>x.id==="p1");assert.equal(row.title,"Anderes Plakat");assert.equal(row.expiresOn,newExpiry);
 assert.equal(p.watch.calls.notices.length,1);assert.equal(p.watch.notices.has(p.watch.mod.POSTER_NOTICE),false);
 assert.equal(p.poster.api.data.areas[0].pins[0].history.length,1);assert.equal(p.poster.api.data.areas[0].pins[0].history[0].title,"Mario Barth");
}
integration("Integration: Alte Frist abbrechen, Datum bearbeiten und erst dann automatisch speichern",t=>cancelOldExpiry(t,"2027-01-20"));
integration("Integration: Alte Frist abbrechen und bewusst leeren erzeugt einen Aushang ohne Frist",t=>cancelOldExpiry(t,""));
integration("Integration: Alte überfällige Frist nach Hinweis bewusst übernehmen ist erlaubt",async t=>{
 const p=await pair(t);p.state.areas[0].pins[0].current.expiresOn="2026-11-18";p.poster.api.setData(p.state);
 await p.save();await p.connect();
 p.poster.api.openPin("a","p1");p.$("pinTitle").value="Anderes Plakat";p.$("pinChangedOn").value="2026-11-19";
 p.poster.setConfirm(true);
 await p.$("changePosterButton").click();await p.save();const status=await p.sync();
 assert.equal(p.poster.confirmations.length,1);assert.match(p.poster.confirmations[0],/18\.11\.2026/);
 const row=status.rows.find(x=>x.id==="p1");assert.equal(row.title,"Anderes Plakat");assert.equal(row.expiresOn,"2026-11-18");assert.ok(row.days<0);
 assert.equal(p.watch.calls.notices.length,2);
 assert.equal(p.poster.api.data.areas[0].pins[0].history.length,1);
});
integration("Integration: Auch eine noch zukünftige unveränderte Frist wird ausdrücklich bestätigt",async t=>{
 const p=await pair(t);await p.save();await p.connect();p.poster.api.openPin("a","p1");p.$("pinTitle").value="Neuer Titel";
 p.poster.setConfirm(true);await p.$("changePosterButton").click();await p.save();const status=await p.sync();
 assert.equal(p.poster.confirmations.length,1);assert.match(p.poster.confirmations[0],/22\.11\.2026/);
 const row=status.rows.find(x=>x.id==="p1");assert.equal(row.expiresOn,"2026-11-22");assert.equal(row.title,"Neuer Titel");
});
integration("Integration: Eine Titelkorrektur löst keinen Wechselhinweis und keine Archivierung aus",async t=>{
 const p=await pair(t);await p.save();await p.connect();p.poster.api.openPin("a","p1");p.$("pinTitle").value="Mario Barth korrigiert";
 p.poster.setConfirm(false);await p.$("pinForm").emit("submit");await p.save();const status=await p.sync();
 assert.equal(p.poster.confirmations.length,0);assert.equal(status.rows.find(x=>x.id==="p1").title,"Mario Barth korrigiert");
 assert.equal(p.poster.api.data.areas[0].pins[0].history.length,0);
});
integration("Integration: Bei bislang fehlender Frist gibt es keinen Hinweis auf ein unverändertes Datum",async t=>{
 const p=await pair(t);p.state.areas[0].pins[0].current.expiresOn="";p.poster.api.setData(p.state);await p.save();await p.connect();
 p.poster.api.openPin("a","p1");p.$("pinTitle").value="Weiter ohne Frist";p.poster.setConfirm(false);
 await p.$("changePosterButton").click();await p.save();const status=await p.sync();
 assert.equal(p.poster.confirmations.length,0);const row=status.rows.find(x=>x.id==="p1");assert.equal(row.title,"Weiter ohne Frist");assert.equal(row.days,null);
});
integration("Integration: Identischer neuer Aushang erhält beim Speichern eine neue Kennung und beendet die alte persönliche Pause",async t=>{
 const p=await pair(t);await p.save();await p.connect();const r=p.watch.state().snapshot.cases.find(x=>x.id==='p1');
 await p.watch.message({type:'SET_SNOOZE',id:r.id,posterId:r.posterId,until:'2027-01-01'});assert.equal((await p.watch.message({type:'GET_STATUS'})).status.rows.find(x=>x.id==='p1').paused,true);
 p.poster.api.openPin('a','p1');p.$('pinChangedOn').value='2026-11-19';await p.$('changePosterButton').click();await p.save();const status=await p.sync(),n=status.rows.find(x=>x.id==='p1');
 assert.equal(n.title,r.title);assert.equal(n.expiresOn,r.expiresOn);assert.notEqual(n.posterId,r.posterId);assert.equal(n.paused,false);assert.equal(p.watch.calls.notices.length,2);assert.equal(p.poster.api.data.areas[0].pins[0].history.length,1);
});
