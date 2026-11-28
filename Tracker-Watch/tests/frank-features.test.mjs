/* Tests am ausgelieferten Produktcode. Browser- und DOM-APIs sind Adapter. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preferences,validatePreferences,validateReader,rowsFor,pendingNotices,deadlineSummary,noticeKey,pruneSeen,posterIdentity,snoozeKey,exportSettings,importSettings} from '../core.mjs';
import {setup} from './watch-harness.mjs';
import {data,row,documentFor} from './fixtures.mjs';
const today='2026-11-19';
const prefs=validatePreferences({enabled:true,warnings:[{days:14,color:'#f0c419'},{days:7,color:'#39834e'},{days:3,color:'#e79532'}],dueEnabled:true,dueColor:'#b64138'});
const snapshot=(cases=[row()])=>validateReader(data(cases));
const saved=(cases=[row()],extra={})=>({config:{sourceURL:'file:///Z:/Marketing/Plan.html',datasetId:'dataset-a'},snapshot:snapshot(cases),preferences:prefs,sync:{lastSuccessAt:new Date(2026,10,19,10).getTime()},seen:{},...extra});
const mark=(pending,seen={})=>Object.fromEntries([...Object.entries(seen),...pending.flatMap(n=>n.coveredKeys.map(k=>[k,1]))]);
test('Mehrere Warnfarben: kürzeste erreichte Stufe, Stichtag rot und gleiche Klassifizierung im Badge',()=>{
 const cases=[row({id:'14',expiresOn:'2026-11-29'}),row({id:'7',expiresOn:'2026-11-24'}),row({id:'3',expiresOn:'2026-11-21'}),row({id:'0',expiresOn:today}),row({id:'later',expiresOn:'2027-01-01'}),row({id:'none',expiresOn:''})];
 const s=snapshot(cases),rows=rowsFor(s,today,prefs),colors=Object.fromEntries(rows.map(r=>[r.id,r.color]));
 assert.deepEqual(colors,{'0':'#b64138','3':'#e79532','7':'#39834e','14':'#f0c419',later:'#315eaf',none:'#315eaf'});
 assert.equal(deadlineSummary(s,prefs,today).total,4);assert.equal(rows.filter(r=>r.stageId).length,4);assert.equal(deadlineSummary(s,prefs,today).color,'#b64138');
});
test('Urlaubsrückkehr: nur letzte fällige Warnstufe pro Aushang; ältere Stufen sind danach abgegolten',()=>{
 const s=snapshot([row({expiresOn:'2026-11-20'})]);let n=pendingNotices(s,prefs,{},today);
 assert.equal(n.length,1);assert.equal(n[0].stageId,'before:3');assert.equal(n[0].coveredKeys.length,3);let seen=mark(n);
 assert.equal(pendingNotices(s,prefs,seen,today).length,0);
 assert.equal(pendingNotices(s,{...prefs,warnings:prefs.warnings.filter(w=>w.days===14)},seen,today).length,0);
 n=pendingNotices(s,prefs,seen,'2026-11-23');assert.equal(n.length,1);assert.equal(n[0].stageId,'overdue');seen=mark(n,seen);
 assert.equal(pendingNotices(s,prefs,seen,'2026-12-10').length,0);
});
test('Ohne Stichtagsoption wird eine verpasste Vorwarnung auch nach Ablauf einmal nachgeholt',()=>{
 const p={...prefs,dueEnabled:false},s=snapshot([row({expiresOn:'2026-11-15'})]),n=pendingNotices(s,p,{},today);
 assert.equal(n.length,1);assert.equal(n[0].stageId,'before:3');assert.equal(n[0].phase,'overdue');
 assert.equal(pendingNotices(s,p,mark(n),'2026-11-21').length,0);
 assert.equal(pendingNotices(s,{...p,warnings:[]},{},today).length,0);
});
test('Pause vor Fristbeginn: Datum steuert nur Meldungen, Liste und Badge bleiben vollständig',async t=>{
 const r=row({posterId:'hang-1',expiresOn:'2026-11-20'}),h=await setup(t,saved([r]));
 const result=await h.message({type:'SET_SNOOZE',id:r.id,posterId:r.posterId,until:'2026-11-25'});
 assert.equal(result.ok,true);assert.equal(h.calls.notices.length,0);assert.equal(result.status.rows[0].paused,true);assert.equal(h.badge().text,'1');
 h.setClock(new Date(2026,10,25,10).getTime());await h.mod.evaluate();assert.equal(h.calls.notices.length,1);assert.match(h.calls.notices[0].options.message,/ist fällig/);
 await h.mod.evaluate();assert.equal(h.calls.notices.length,1);assert.equal((await h.message({type:'GET_STATUS'})).status.rows[0].paused,false);
});
test('Manuelles Fortsetzen nach einer bereits gesendeten Meldung erinnert genau einmal erneut',async t=>{
 const r=row({posterId:'hang-1'}),h=await setup(t,saved([r]));await h.mod.evaluate();assert.equal(h.calls.notices.length,1);
 await h.message({type:'SET_SNOOZE',id:r.id,posterId:r.posterId,until:'2026-11-25'});assert.equal(h.calls.notices.length,1);
 await h.message({type:'RESUME_SNOOZE',id:r.id,posterId:r.posterId});assert.equal(h.calls.notices.length,2);
 await h.mod.evaluate();assert.equal(h.calls.notices.length,2);assert.equal(h.calls.fetch.length,0);
});
test('Gleicher Titel und gleiche Frist beim echten Plakatwechsel: alte Pause und Gesendet-Merker enden',async t=>{
 const r=row({posterId:'hang-1'}),h=await setup(t,saved([r]));await h.mod.evaluate();
 await h.message({type:'SET_SNOOZE',id:r.id,posterId:r.posterId,until:'2027-01-01'});
 h.setSupply(()=>new Response(documentFor(data([{...r,posterId:'hang-2'}]))));const result=await h.message({type:'SYNC_NOW'});
 assert.equal(result.ok,true);assert.equal(result.status.rows[0].paused,false);assert.deepEqual(h.state().snoozes,{});assert.equal(h.calls.notices.length,2);
 await assert.rejects(h.message({type:'SET_SNOOZE',id:r.id,posterId:r.posterId,until:'2027-01-01'}),/inzwischen geändert/);
});
test('Legacy-Gesendet-Merker und Legacy-Einstellungen migrieren ohne erneute Meldung',()=>{
 const r=row(),s=snapshot([r]),key=JSON.stringify([s.datasetId,r.id,r.title,r.expiresOn,'upcoming']);
 const seen=pruneSeen({[key]:123},s,{enabled:true,leadDays:3});assert.equal(Object.keys(seen).length,1);
 assert.equal(pendingNotices(s,{enabled:true,leadDays:3},seen,today).length,0);
 assert.equal(preferences(null).leadDays,3);assert.equal(preferences({enabled:false,leadDays:7}).warnings[0].days,7);
});
test('TXT-Einstellungen sind lesbar und enthalten standardmäßig weder Pfad noch Aushänge oder Pausen',()=>{
 const text=exportSettings(prefs);assert.match(text,/Vorwarnung: 3 Tage vorher/);assert.match(text,/Farbe: Orange \(#e79532\)/);assert.doesNotMatch(text,/dataset|posterId|Dateipfad|snooze|Mario/i);
 assert.deepEqual(importSettings(text).preferences,prefs);assert.equal(importSettings(text).sourceURL,'');
 const withPath=exportSettings(prefs,'\\\\server\\marketing\\Plan.html');assert.equal(importSettings(withPath).sourceURL,'file://server/marketing/Plan.html');
});
test('TXT-Validierung weist doppelte Warnstufen, ungültige Farben und Webadressen zurück',()=>{
 const text=exportSettings(prefs);
 for(const broken of [text+'Unbekannt: ja\n',text.replace('3 Tage vorher','7 Tage vorher'),text.replace('#e79532','#xxxxxx'),text.replace('3 Tage vorher','0 Tage vorher'),text+'Dateipfad: https://example.com/Plan.html\n',text.replace('Format: 1','Format: 700')])assert.throws(()=>importSettings(broken));
});
test('Einstellungen importieren ohne Pfad erhält Quelle, Datenbestand und persönliche Pausen ohne Dateizugriff',async t=>{
 const r=row({posterId:'hang-1'}),h=await setup(t,saved([r]));await h.message({type:'SET_SNOOZE',id:r.id,posterId:r.posterId,until:'2027-01-01'});const before=h.state();
 const result=await h.message({type:'IMPORT_SETTINGS',preferences:{...prefs,enabled:false},useSource:false,sourceURL:'https://ignored.invalid'});
 assert.equal(result.ok,true);assert.equal(result.status.busy,false);assert.equal(h.calls.fetch.length,0);
 assert.deepEqual(h.state().config,before.config);assert.deepEqual(h.state().snapshot,before.snapshot);assert.deepEqual(h.state().snoozes,before.snoozes);assert.equal(h.badge().text,'');
});
test('Einstellungsimport mit fehlerhafter Ersatzdatei ist atomar und erhält den gesamten bisherigen Stand',async t=>{
 const h=await setup(t,saved());const before=h.state();h.setSupply(()=>new Response('<html>falsch</html>'));
 await assert.rejects(h.message({type:'IMPORT_SETTINGS',preferences:{...prefs,enabled:false},useSource:true,sourceURL:'file:///Z:/Falsche.html'}));
 assert.deepEqual(h.state(),before);assert.equal(h.badge().text,'1');
});
test('Einstellungsimport mit gültigem gewähltem Pfad übernimmt genau diesen Stand',async t=>{
 const h=await setup(t,saved());h.setSupply(()=>new Response(documentFor(data([row({title:'Neu',expiresOn:'2027-01-01'})]))));
 const result=await h.message({type:'IMPORT_SETTINGS',preferences:prefs,useSource:true,sourceURL:'file:///Z:/Neu.html'});
 assert.equal(result.ok,true);assert.equal(result.status.busy,false);assert.equal(result.status.rows[0].title,'Neu');assert.equal(h.state().config.sourceURL,'file:///Z:/Neu.html');assert.equal(h.badge().text,'');
});
test('Großes Erweiterungsfenster öffnet per Icon und wird wiederverwendet; kein Popup und keine neue Berechtigung',async t=>{
 const h=await setup(t,saved());h.api.action.onClicked.emit();await new Promise(r=>setImmediate(r));await h.mod.openDetails();
 assert.equal(h.calls.windows.length,1);assert.equal(h.calls.focused.length,1);assert.equal(h.calls.windows[0].width,1170);assert.equal(h.calls.windows[0].height,900);assert.equal(h.calls.fetch.length,0);
 const manifest=JSON.parse(await readFile(new URL('../manifest.json',import.meta.url),'utf8'));assert.equal(manifest.action.default_popup,undefined);assert.deepEqual(manifest.permissions,['storage','alarms','notifications']);assert.deepEqual(manifest.optional_host_permissions,['file:///*']);assert.equal(manifest.name,'F.R.A.N.K.');
});
const source=process.env.POSTER_TRACKER_HTML,require=createRequire(import.meta.url),harness=source?require('./poster-harness.cjs'):null;
const trackerTest=(name,fn)=>test(name,{skip:!source},fn);
const clone=x=>JSON.parse(JSON.stringify(x));
function tracker(){const h=harness.environment();h.api.setData(harness.state());return h;}
trackerTest('Aushangkennung: Korrektur behält sie, tatsächlicher Wechsel bei gleichem Titel und Datum ersetzt sie',()=>{
 const h=tracker(),p=h.api.data.areas[0].pins[0],first=p.current.id;assert.ok(first);
 h.api.correctPoster(p,p.name,p.current.title,p.current.expiresOn);assert.equal(p.current.id,first);
 h.api.replacePoster(p,p.current.title,p.current.expiresOn,'2026-11-19');assert.notEqual(p.current.id,first);assert.equal(p.history[0].id,first);assert.equal(p.history.length,1);
 const once=h.api.validateState(clone(h.api.data));assert.equal(once.areas[0].pins[0].current.id,p.current.id);
});
trackerTest('Karte setzt nur eine Referenz; Reader zählt Aushänge weiterhin genau einmal',async()=>{
 const h=tracker(),before=h.api.readerData(h.api.data).cases.length;h.api.switchArea('__frank_overview__');assert.equal(h.api.overviewActive,true);
 h.api.createPin({x:.2,y:.3});h.nodes.get('existingPin').value='p1';await h.nodes.get('placeExistingButton').click();
 assert.equal(h.api.allPins().length,2);assert.equal(h.api.readerData(h.api.data).cases.length,before);assert.equal(h.api.overviewData().placements.length,1);assert.equal(h.api.overviewArea().pins[0].id,'p1');
 h.api.overviewArea().pins[0].x=.7;assert.equal(h.api.data.areas[0].pins[0].x,.5);assert.equal(h.api.overviewData().placements[0].x,.7);
 const read=h.api.validateState(clone(h.api.data));assert.equal(read.overview.placements[0].x,.7);
});
trackerTest('Kartenmenü bearbeitet denselben Aushang vor Ort oder öffnet seinen Gebäudeplan',async()=>{
 const h=tracker();h.api.overviewData(true).image=h.api.data.areas[0].image;h.api.overviewData(true).placements=[{pinId:'p1',x:.2,y:.3}];h.api.switchArea('__frank_overview__');
 h.api.showMapPinMenu('p1',h.nodes.get('planCanvas').children.find(n=>n.dataset.pin==='p1'));
 const menu=h.nodes.get('contextMenu');assert.deepEqual(menu.children.map(n=>n.textContent),['Hier bearbeiten','Im Gebäudeplan öffnen']);
 await menu.children[0].click();assert.equal(h.api.overviewActive,true);assert.equal(h.api.pinContext.pinId,'p1');assert.equal(h.nodes.get('pinForm').hidden,false);
 h.nodes.get('pinTitle').value='Auf der Karte korrigiert';h.api.applyPinAction('update');assert.equal(h.api.data.areas[0].pins[0].current.title,'Auf der Karte korrigiert');assert.equal(h.api.overviewArea().pins[0].current.title,'Auf der Karte korrigiert');
 h.api.cancelPinEditor();h.api.showMapPinMenu('p1',h.nodes.get('planCanvas').children.find(n=>n.dataset.pin==='p1'));await menu.children[1].click();assert.equal(h.api.overviewActive,false);assert.equal(h.api.data.activeAreaId,'a');assert.equal(h.api.pinContext.pinId,'p1');
});
trackerTest('Kartenmarkierung entfernen löscht weder Schaukasten noch Historie',async()=>{
 const h=tracker();h.api.data.areas[0].pins[0].history=[{title:'Alt',expiresOn:'2020-01-01',changedOn:'2020-01-02'}];h.api.overviewData(true).placements=[{pinId:'p1',x:.2,y:.3}];h.api.switchArea('__frank_overview__');h.api.setEditing(true);
 h.api.showMapPinMenu('p1',h.nodes.get('planCanvas'));await h.nodes.get('contextMenu').children[2].click();assert.equal(h.api.overviewData().placements.length,0);assert.equal(h.api.allPins().length,2);assert.equal(h.api.data.areas[0].pins[0].history.length,1);
});
trackerTest('Karte druckt referenzierte Pins; Zoom kann weit über 600 Prozent und danach eingepasst werden',()=>{
 const h=tracker();h.api.overviewData(true).image=h.api.data.areas[0].image;h.api.overviewData(true).placements=[{pinId:'p1',x:.2,y:.3}];h.api.switchArea('__frank_overview__');
 h.api.zoomTo(6,false);for(let i=0;i<10;i++)h.api.zoomStep(1);assert.ok(h.api.planView().zoom>50);assert.equal(h.nodes.get('zoomIn').disabled,false);
 h.api.preparePlanPrint();assert.equal((h.nodes.get('planPrintSheet').innerHTML.match(/data-print-pin=/g)||[]).length,1);assert.match(h.nodes.get('printPageStyle').textContent,/A4/);
 h.api.zoomTo(1,true);assert.equal(h.api.planView().zoom,1);
});
trackerTest('Import fehlerhafter Kartenreferenzen wird vor Bestätigung und Mutation abgebrochen',async()=>{
 const h=tracker(),before=JSON.stringify(h.api.data),bad=harness.state();bad.overview={name:'Karte',image:'',imageWidth:1000,imageHeight:700,placements:[{pinId:'p1',x:.5,y:.5},{pinId:'p1',x:.3,y:.3}]};
 await h.api.importDataFromFile({name:'Alt.html',text:async()=>harness.asHTML(bad)});assert.equal(JSON.stringify(h.api.data),before);assert.match(h.nodes.get('saveErrorText').textContent,/Datenkonflikt/);
 bad.overview.placements=[{pinId:'unbekannt',x:.5,y:.5}];assert.throws(()=>h.api.validateState(bad),/Datenkonflikt/);
});
trackerTest('Altbestand bleibt aktiv; gleiche historische Titel und Fristüberschreitungen werden nicht als Wechsel gedeutet',()=>{
 const h=tracker(),s=harness.state(),p=s.areas[0].pins[0];p.current.expiresOn='2020-01-01';p.history=[{title:'Wiederholung',expiresOn:'2030-01-01',changedOn:'2020-01-01'},{title:'Wiederholung',expiresOn:'2030-01-01',changedOn:'2020-03-01'}];
 const imported=h.api.validateState(s);assert.equal(imported.areas[0].pins[0].current.title,'Mario Barth');assert.equal(imported.areas[0].pins[0].history.length,2);assert.equal(imported.areas[0].pins[0].current.expiresOn,'2020-01-01');
 const repeated=h.api.validateState(imported);assert.equal(repeated.areas[0].pins[0].history.length,2);assert.equal(repeated.areas[0].pins[0].current.id,imported.areas[0].pins[0].current.id);
});
trackerTest('Doppelte Schaukasten-ID und mehrere aktive Plakate liefern Konflikt mit Nummer und Titeln',()=>{
 const h=tracker();let s=harness.state();s.areas[1].pins.push({...clone(s.areas[0].pins[0]),current:{title:'Anderes Plakat',expiresOn:'2027-01-01'}});
 assert.throws(()=>h.api.validateState(s),error=>/Datenkonflikt/.test(error.message)&&/Schaukasten 01/.test(error.message)&&/Mario Barth/.test(error.message)&&/Anderes Plakat/.test(error.message));
 s=harness.state();s.areas[0].pins[0].current=[{title:'Mario Barth',expiresOn:today},{title:'Dieter Nuhr',expiresOn:today}];
 assert.throws(()=>h.api.validateState(s),error=>/gleichzeitig aktive/.test(error.message)&&/Dieter Nuhr/.test(error.message));
});
