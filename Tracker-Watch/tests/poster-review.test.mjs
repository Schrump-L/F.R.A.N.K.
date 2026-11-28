import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";

const enabled=!!process.env.POSTER_TRACKER_HTML;
const check=(name,fn)=>test(name,{skip:!enabled?"POSTER_TRACKER_HTML muss auf die aktuelle HTML zeigen":false},fn);
const require=createRequire(import.meta.url);
const harness=enabled?require("./poster-harness.cjs"):null;
async function boot(options={}) {const env=harness.environment(options);await env.flush();return env;}
function assertStopped(env) {
 assert.equal(env.api,undefined);
 assert.equal(env.nodes.get("startupError").hidden,false);
 assert.equal(env.nodes.get("appMain").hidden,true);
 assert.equal(env.nodes.get("appFooter").hidden,true);
 for(const id of ["saveButton","saveOptionsButton","helpButton"])assert.equal(env.nodes.get(id).disabled,true);
 assert.equal(env.storage.size,0);assert.equal(env.downloads.length,0);assert.equal(env.timers.size,0);
}

check("Startschutz: Unbekanntes Datenformat zeigt Erklärung und bleibt ohne Schreibzugriff",async()=>{
 const state=harness.state();state.schema=999;
 const env=await boot({embeddedText:JSON.stringify(state)});assertStopped(env);
 assert.match(env.nodes.get("startupErrorText").textContent,/Unbekanntes Datenformat/);
});
check("Startschutz: Beschädigtes JSON wird verständlich abgefangen",async()=>{
 const env=await boot({embeddedText:'{"schema":2,broken'});assertStopped(env);
 assert.match(env.nodes.get("startupErrorText").textContent,/beschädigte JSON-Daten/);
});
check("Startschutz: Fehlender eingebetteter Datenbestand wird abgefangen",async()=>{
 const env=await boot({embeddedText:null});assertStopped(env);
 assert.match(env.nodes.get("startupErrorText").textContent,/Datenbestand fehlt/);
});
check("Startschutz: Datenkonflikte erscheinen auch beim direkten Öffnen verständlich",async()=>{
 const state=harness.state();state.areas[0].pins.push({...state.areas[0].pins[0]});
 const env=await boot({embeddedText:JSON.stringify(state)});assertStopped(env);
 assert.match(env.nodes.get("startupErrorText").textContent,/Datenkonflikt.*Schaukasten/);
});
check("Startschutz: Gültige Daten starten weiter normal und behalten ihre ID",async()=>{
 const state=harness.state(),env=await boot({embeddedText:JSON.stringify(state)});
 assert.equal(env.api.data.id,state.id);assert.equal(env.nodes.get("startupError").hidden,true);
 assert.equal(env.nodes.get("appMain").hidden,false);assert.equal(env.nodes.get("appFooter").hidden,false);
});
check("Wechseldatum: Zukünftige tatsächliche Buchung verändert weder Aushang noch Historie",async()=>{
 const env=await boot(),a=env.api;a.setData(harness.state());
 a.openPin("a","p1");env.nodes.get("pinTitle").value="Noch nicht tatsächlich gewechselt";
 env.nodes.get("pinExpiryDate").value="2027-12-31";env.nodes.get("pinChangedOn").value="2027-12-30";
 const before=JSON.stringify(a.data);
 await env.nodes.get("changePosterButton").click();
 assert.equal(JSON.stringify(a.data),before);assert.ok(a.pinContext);
 assert.match(env.nodes.get("pinChangedOn")._custom,/Zukunft/);
 assert.equal(env.nodes.get("pinChangedOn").max,"2026-11-19");
 assert.equal(env.confirmations.length,0);
});
check("Wechseldatum: Schutz wirkt auch unterhalb der Oberfläche und vor jeder Mutation",async()=>{
 const env=await boot(),a=env.api,p=harness.state().areas[0].pins[0],before=JSON.stringify(p);
 assert.throws(()=>a.replacePoster(p,"Neu","2028-01-01","2027-12-31"),/Zukunft/);
 assert.equal(JSON.stringify(p),before);
});
check("Wechseldatum: Heute und rückwirkende Buchungen bleiben möglich, Fristen dürfen zukünftig sein",async()=>{
 const env=await boot(),a=env.api;
 for(const day of ["2026-11-19","2026-10-01"]){
  const p=harness.state().areas[0].pins[0];
  a.replacePoster(p,"Neues Plakat","2027-12-31",day);
  assert.equal(p.history.length,1);assert.equal(p.history[0].changedOn,day);assert.equal(p.current.expiresOn,"2027-12-31");
 }
});
check("Historie: Aktuelle Standortnamen sind in Ansicht und CSV ausdrücklich gekennzeichnet",async()=>{
 const env=await boot(),a=env.api,state=harness.state();
 state.areas[0].pins[0].history=[{title:"Damals",expiresOn:"2026-09-01",changedOn:"2026-09-02"}];
 a.setData(state);
 a.openPin("a","p1");env.nodes.get("pinName").value="Neuer Schaukastenname";await env.nodes.get("pinForm").emit("submit");
 a.openArea("a");env.nodes.get("areaName").value="Neuer Bereichsname";await env.nodes.get("areaForm").emit("submit");
 const before=JSON.stringify(a.data.areas[0].pins[0].history);a.setHistory(true);
 assert.equal(env.nodes.get("historyLocationNote").hidden,false);
 assert.match(env.nodes.get("historyLocationNote").textContent,/aktueller Datenstand/);
 const csv=a.buildHistoryCSV(a.data),header=csv.split("\r\n")[0];
 assert.match(header,/Schaukastenname \(aktueller Datenstand\)/);assert.match(header,/Gebäudebereich \(aktueller Datenstand\)/);
 assert.match(csv,/Neuer Schaukastenname/);assert.match(csv,/Neuer Bereichsname/);assert.match(csv,/02\.09\.2026/);
 assert.equal(JSON.stringify(a.data.areas[0].pins[0].history),before);
 a.setHistory(false);assert.equal(env.nodes.get("historyLocationNote").hidden,true);
});
