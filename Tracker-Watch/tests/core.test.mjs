import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {
 normalizeFileURL,validateReader,createReaderParser,readSnapshot,validDate,
 localISO,nextDateCheck,daysBetween,rowsFor,noticeKey,pendingNotices,pruneSeen,
 noticeMessage,preferences,stale,STALE_MS,MAX_PREFIX
} from "../core.mjs";
import {row,data,documentFor} from "./fixtures.mjs";
const prefs={enabled:true,leadDays:3};
const parse=html=>createReaderParser().push(html,true);

test("Windows, UNC und Datei-URLs werden auf eine feste HTML-Datei normalisiert",()=>{
 assert.equal(normalizeFileURL('"Z:\\Marketing\\Plan #1 ä.html"'),"file:///Z:/Marketing/Plan%20%231%20%C3%A4.html");
 assert.equal(normalizeFileURL("c:/OneDrive - Firma/Poster Tracker.html"),"file:///C:/OneDrive%20-%20Firma/Poster%20Tracker.html");
 assert.equal(normalizeFileURL("\\\\server01\\marketing\\Poster Tracker.html"),"file://server01/marketing/Poster%20Tracker.html");
 assert.equal(normalizeFileURL("file:///Z:/Plan%20A.html"),"file:///Z:/Plan%20A.html");
 for(const path of ["https://example.com/a.html","http://example.com/a.html","javascript:alert(1)","data:text/html,a","relative.html","C:plan.html","file:///Z:/x.html?q=1","file:///Z:/x.html#x","file:///Z:/x.exe","file://user:pass@server/a.html","file:///Z:/x\n.html"]) assert.throws(()=>normalizeFileURL(path),undefined,path);
});
test("Die versionsfreie Kennung und der stabile Datenabschnitt genügen auch für V700",()=>{
 const html=documentFor(data([row({title:"<img src=x onerror=alert(1)>"})]));
 const result=parse(html);assert.equal(result.datasetId,"dataset-a");
 assert.equal(result.cases[0].title,"<img src=x onerror=alert(1)>");
 assert.equal(result.schema,undefined);assert.equal(result.updatedAt,undefined);
});
test("HTML-Kommentare, Scripttexte und Attribute täuschen keine echte Kopfkennung vor",()=>{
 const marker='<meta name="poster-tracker-signature" content="poster-tracker">';
 const good=documentFor(data());
 for(const fake of [`<!--${marker}-->`,`<script>const x='${marker}';</script>`,`<style>/*${marker}*/</style>`,`<title>${marker}</title>`,`<div title='${marker}'></div>`]) assert.throws(()=>parse(good.replace(marker,fake)),/Kennung/);
 assert.throws(()=>parse(good.replace(marker,"").replace("<body>",`<body>${marker}`)),/Kennung/);
 assert.deepEqual(parse(good.replace(marker,`<!-- <head><meta name="wrong"> -->${marker}`)),validateReader(data()));
});
test("Beliebige Stream-Grenzen einschließlich UTF-8 und schließender Tags",async()=>{
 const bytes=new TextEncoder().encode(documentFor(data([row({title:"Ärzte 🎵"})])));
 let position=0,cancelled=false;
 const stream=new ReadableStream({pull(controller){if(position===bytes.length)controller.close();else controller.enqueue(bytes.slice(position,++position));},cancel(){cancelled=true;}},{highWaterMark:0});
 const result=await readSnapshot(new Response(stream));
 assert.equal(result.cases[0].title,"Ärzte 🎵");assert.equal(cancelled,true);
});
test("Der Stream endet nach den Nutzdaten vor einem großen Bild-Datenblock",async()=>{
 const html=documentFor(data()).split('<script id="app-state"')[0];let pulled=0,cancelled=false;
 const stream=new ReadableStream({pull(controller){pulled++;if(pulled===1)controller.enqueue(new TextEncoder().encode(html));else throw new Error("Grafik darf nicht gelesen werden");},cancel(){cancelled=true;}},{highWaterMark:0});
 assert.equal((await readSnapshot(new Response(stream))).cases.length,1);
 assert.equal(pulled,1);assert.equal(cancelled,true);
 // Even a single large chunk must stop decoding before irrelevant data.
 assert.equal((await readSnapshot(new Response(html+"x".repeat(MAX_PREFIX*2)))).cases.length,1);
});
test("Fehlende, unvollständige oder widersprüchliche Nutzdaten verwerfen den neuen Stand",()=>{
 const good=documentFor(data());
 for(const html of ["",good.replace('poster-tracker-signature','wrong'),good.replace('poster-tracker-reader','other'),good.replace('"datasetId"','broken'),good.slice(0,good.indexOf('</script>')),good.replace('type="application/json"','type="text/javascript"')]) assert.throws(()=>parse(html));
 const invalids=[data([],{datasetId:""}),data([],{updatedAt:-1}),data([row({expiresOn:"2026-02-30"})]),data([row(),row()]),data([row({id:""})]),data([row({title:[],expiresOn:""})]),data([row({title:"",expiresOn:"2026-01-01"})]),data([row({number:0})])];
 for(const input of invalids) assert.throws(()=>validateReader(input));
 assert.throws(()=>parse("<head>"+"x".repeat(MAX_PREFIX)),/zu groß/);
});
test("Leere Plätze entfallen, gleiche Titel und Orte mit eigener ID bleiben erhalten",()=>{
 const input=data([row(),row({id:"case-08",number:8}),row({id:"empty",number:9,title:"",expiresOn:""})]);
 assert.equal(validateReader(input).cases.length,2);
 assert.equal(validateReader(data([])).cases.length,0);
 assert.equal(validateReader(data([row({expiresOn:"2020-01-01"})])).cases.length,1);
 assert.equal(validateReader(data([row({expiresOn:""})])).cases.length,1);
 const output=validateReader({...input,history:[{title:"secret"}],image:"data:image/secret"});
 assert.equal(output.image,undefined);assert.equal(output.history,undefined);
});
test("Kalendertage, Schaltjahre und erstes Ablaufdatum entsprechen der Hauptdatei",()=>{
 assert.equal(validDate("2000-02-29"),true);assert.equal(validDate("1900-02-29"),false);
 assert.equal(validDate("0000-01-01"),false);assert.equal(validDate("0001-01-01"),true);
 assert.equal(daysBetween("2026-03-30","2026-03-28"),2);
 assert.equal(daysBetween("2026-10-26","2026-10-24"),2);
 const rows=rowsFor(validateReader(data([row({expiresOn:"2026-11-19"})])),"2026-11-19");
 assert.equal(rows[0].days,0);assert.match(rows[0].status,/Ab heute fällig/);
});
test("Tageswechsel und Sommerzeit sind in mehreren lokalen Zeitzonen stabil",()=>{
 const moduleURL=new URL("../core.mjs",import.meta.url).href;
 for(const zone of ["Europe/Berlin","America/New_York","Pacific/Honolulu","Asia/Tokyo"]){
  const program=`import {localISO,nextDateCheck,daysBetween} from ${JSON.stringify(moduleURL)};import assert from 'node:assert/strict';const d=new Date(2026,2,29,23,59);assert.equal(localISO(d),'2026-03-29');assert.equal(localISO(new Date(nextDateCheck(d))),'2026-03-30');assert.equal(new Date(nextDateCheck(d)).getHours(),0);assert.equal(daysBetween('2026-03-30',localISO(d)),1);`;
  const result=spawnSync(process.execPath,["--input-type=module","-e",program],{env:{...process.env,TZ:zone},encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
 }
 assert.equal(localISO(new Date(2026,10,19,0,1)),"2026-11-19");
 assert.equal(new Date(nextDateCheck(new Date(2026,10,19,10))).getMinutes(),1);
});
test("Übersicht zeigt Überfälliges zuerst und undatierte Aushänge zuletzt",()=>{
 const cases=[row({id:"none",expiresOn:""}),row({id:"future",expiresOn:"2026-11-22"}),row({id:"today",expiresOn:"2026-11-19"}),row({id:"old",expiresOn:"2026-11-01"})];
 assert.deepEqual(rowsFor(validateReader(data(cases)),"2026-11-19").map(x=>x.id),["old","today","future","none"]);
});
test("Einmal vorwarnen, nach Fristüberschreitung genau einmal erneut",()=>{
 const snapshot=validateReader(data()),seen={};
 let pending=pendingNotices(snapshot,prefs,seen,"2026-11-19");assert.equal(pending.length,1);assert.equal(pending[0].phase,"upcoming");
 seen[pending[0].key]=123;
 assert.equal(pendingNotices(snapshot,prefs,seen,"2026-11-20").length,0);
 pending=pendingNotices(snapshot,prefs,seen,"2026-11-22");assert.equal(pending.length,1);assert.equal(pending[0].phase,"overdue");
 seen[pending[0].key]=124;
 assert.equal(pendingNotices(snapshot,prefs,seen,"2026-12-01").length,0);
 assert.equal(pendingNotices(snapshot,{enabled:false,leadDays:14},{},"2026-12-01").length,0);
 assert.equal(pendingNotices(snapshot,{enabled:true,leadDays:0},{},"2026-11-21").length,0);
});
test("Plakatwechsel, Leerung und Entfernung schließen die bisherige Erinnerung ab",()=>{
 const old=validateReader(data()), key=noticeKey(old.datasetId,old.cases[0],"upcoming"),seen={[key]:123};
 const replaced=validateReader(data([row({title:"Dieter Nuhr",expiresOn:"2026-12-20"})]));
 assert.deepEqual(pruneSeen(seen,replaced),{});
 assert.equal(pendingNotices(replaced,prefs,{},"2026-11-22").length,0);
 assert.deepEqual(pruneSeen(seen,validateReader(data([]))),{});
 // Once a distinct intermediate state was read, re-hanging an old title is allowed.
 assert.equal(pendingNotices(old,prefs,pruneSeen(seen,replaced),"2026-11-19").length,1);
 const duplicateTitle=validateReader(data([row(),row({id:"case-08",number:8})]));
 assert.equal(pendingNotices(duplicateTitle,prefs,seen,"2026-11-19").length,1);
 assert.equal(pendingNotices(old,{enabled:true,leadDays:14},seen,"2026-11-19").length,0);
});
test("Gebündelte Benachrichtigungen verraten keine Titel oder Standorte",()=>{
 let pending=pendingNotices(validateReader(data()),prefs,{},"2026-11-19");
 assert.equal(noticeMessage(pending),"Ein Poster wird bald fällig.");
 const snapshot=validateReader(data([row(),row({id:"b",expiresOn:"2026-11-22"}),row({id:"c",expiresOn:"2026-11-18"})]));
 pending=pendingNotices(snapshot,prefs,{},"2026-11-19");
 assert.equal(noticeMessage(pending),"3 Poster: 1 ist fällig, 2 werden bald fällig.");
 assert.equal(/Mario|Westfalenhalle|2026|Rahmen/.test(noticeMessage(pending)),false);
 assert.equal(noticeMessage([{phase:"upcoming",days:1},{phase:"upcoming",days:3}]),"Zwei Poster werden bald fällig.");
});
test("Alterswarnung bezieht sich auf erfolgreichen Abgleich, nicht Dateibearbeitung",()=>{
 const at=1795089600000;
 assert.equal(stale({lastSuccessAt:at},at+STALE_MS-1),false);
 assert.equal(stale({lastSuccessAt:at},at+STALE_MS),true);
 assert.equal(stale({lastAttemptAt:at},at+STALE_MS*2),false);
 assert.equal(preferences().leadDays,3);assert.deepEqual(preferences().warnings,[{days:3,color:"#e79532"}]);assert.equal(preferences().dueEnabled,true);
});
test("Abbruchsignal beendet einen laufenden Dateistream ohne einen leeren Stand zu akzeptieren",async()=>{
 const controller=new AbortController();let cancelled=false;
 const body=new ReadableStream({pull(){},cancel(){cancelled=true;}},{highWaterMark:0});
 const pending=readSnapshot(new Response(body),controller.signal);controller.abort();
 await assert.rejects(pending,error=>error.code==="unreachable");assert.equal(cancelled,true);
});
