/* Konzeption und Entwicklung: Linus Terbeck */
import {FILE_ORIGIN,normalizeFileURL,formatDate,preferences,validatePreferences,posterIdentity,localISO,exportSettings,importSettings} from "./core.mjs";
import {saveSourceHandle,getSourceHandle} from "./source-store.mjs";
const $=id=>document.getElementById(id);
let status=null,first=true,applying=false,refreshPending=false,prefsPending=false,prefsDirty=false,requestSerial=0,snoozing=null,imported=null,openingTracker=false,savingTrackerPath=false,pathHandleKey=null;
const send=message=>chrome.runtime.sendMessage(message);
function showError(message=""){$('error').textContent=message;$('error').hidden=!message;}
function timestamp(value){return value?new Intl.DateTimeFormat("de-DE",{dateStyle:"short",timeStyle:"short"}).format(new Date(value)):"";}
function child(tag,text,className=""){const el=document.createElement(tag);el.textContent=text;if(className)el.className=className;return el;}
function warningRow(w){
 const line=document.createElement("div");line.className="warning-row";
 const label=child("label","");const days=document.createElement("input");days.type="number";days.min="1";days.max="365";days.step="1";days.required=true;days.value=String(w.days);days.setAttribute("aria-label","Tage vor dem Stichtag");
 label.append(days,child("span","Tage vorher"));
 const color=document.createElement("input");color.type="color";color.value=w.color;color.setAttribute("aria-label",`Zeilenfarbe für ${w.days} Tage vorher`);
 const remove=child("button","Entfernen","quiet remove-warning");remove.type="button";remove.setAttribute("aria-label",`Warnzeitpunkt ${w.days} Tage entfernen`);
 remove.addEventListener("click",()=>{line.remove();dirtyPreferences();});
 days.addEventListener("input",dirtyPreferences);color.addEventListener("input",dirtyPreferences);
 line.append(label,color,remove);$('warning-rows').append(line);
}
function dirtyPreferences(){prefsDirty=true;$('preferences-status').textContent="Änderungen noch nicht übernommen.";}
function renderPreferences(p){
 $('enabled').checked=p.enabled;$('due-enabled').checked=p.dueEnabled;$('due-color').value=p.dueColor;$('warning-rows').replaceChildren();
 for(const w of p.warnings)warningRow(w);
}
function readPreferences(){
 const warnings=Array.from($('warning-rows').children).map(line=>({days:Number(line.querySelector('input[type="number"]').value),color:line.querySelector('input[type="color"]').value}));
 return validatePreferences({enabled:$('enabled').checked,warnings,dueEnabled:$('due-enabled').checked,dueColor:$('due-color').value});
}
function render(view){
 status=view;
 if(!prefsPending&&!prefsDirty)renderPreferences(preferences(view.preferences));
 const hasSource=!!view.config.sourceURL||view.config.kind==="handle";
 $('open-tracker').disabled=!hasSource||view.busy||applying||openingTracker||savingTrackerPath;$('open-tracker').textContent=openingTracker?"Öffnet …":"Tracker öffnen";
 const handleSource=view.config.kind==="handle";
 $('tracker-path-form').hidden=!handleSource;
 if(pathHandleKey!==(handleSource?view.config.handleKey:null)){pathHandleKey=handleSource?view.config.handleKey:null;$('tracker-path').value=view.config.openURL||"";$('tracker-path-status').textContent="";}
 $('save-tracker-path').disabled=view.busy||applying||savingTrackerPath;
 $('open-file-permission').hidden=!hasSource||!!view.trackerAccessAllowed;
 $('open-file-settings').textContent=view.fileURLAllowed?"Prüfzugriff erlauben":"Browserfreigabe einrichten";
 $('refresh').disabled=!hasSource||view.busy||applying||refreshPending;$('refresh').textContent=view.busy||refreshPending?"Liest …":"Aktualisieren";
 $('source-summary').textContent=hasSource?"Verbundene Datei":"Datei festlegen";
 if(first){$('source-details').open=!hasSource||!!view.draftSource;$('source').value=view.draftSource||view.config.sourceURL||"";first=false;}
 $('apply').disabled=applying||view.busy;$('choose-file').disabled=applying||view.busy;$('grant-file').hidden=view.config.kind!=="handle"||view.fileAllowed;$('grant-file').disabled=applying||view.busy;
 $('selected-file').hidden=!hasSource;$('selected-file').textContent=hasSource?`Verbunden: ${view.config.kind==="handle"?view.config.fileName:view.config.sourceURL}`:"";
 const badge=view.badge;$('reminder-summary').textContent=!view.preferences.enabled?"Erinnerungen ausgeschaltet":!badge?.total?"Keine relevanten Fristen":`${badge.total} relevante ${badge.total===1?"Frist":"Fristen"} · ${badge.overdue} überfällig · ${badge.upcoming} bevorstehend`;
 const tbody=$('rows');tbody.replaceChildren();
 for(const row of view.rows){
  const tr=document.createElement("tr");tr.className="current"+(row.days!==null&&row.days<=0?" overdue":row.stageId?" soon":"");tr.style.setProperty("--row-color",row.color||"#315eaf");
  const date=child("td",row.expiresOn?formatDate(row.expiresOn):"Ohne Frist","date");date.append(child("span",row.status,"row-status"));
  const title=child("td",row.title),area=child("td",row.areaName),place=child("td",`${String(row.number).padStart(2,"0")} · ${row.name}`),pause=child("td","");
  for(const cell of [date,title,area,place])cell.title=cell.textContent;
  if(row.paused)pause.append(child("span",`Pausiert bis ${formatDate(row.pauseUntil)}`,"pause-note"));
  const actions=child("div","","row-actions"),button=child("button",row.paused?"Pause ändern":"Pausieren");button.type="button";button.setAttribute("aria-label",`${row.paused?"Pause ändern für":"Erinnerung pausieren für"} ${row.title} – ${row.areaName}, Schaukasten ${row.number}`);button.addEventListener("click",()=>openSnooze(row));actions.append(button);
  if(row.paused){const resume=child("button","Fortsetzen");resume.type="button";resume.setAttribute("aria-label",`Erinnerung fortsetzen für ${row.title}, Schaukasten ${row.number}`);resume.addEventListener("click",()=>void resumeSnooze(row));actions.append(resume);}
  pause.append(actions);tr.append(date,title,area,place,pause);tbody.append(tr);
 }
 $('empty').hidden=!!view.rows.length;$('empty').textContent=view.hasSnapshot?"Keine aktuellen Plakate eingetragen.":"Bitte die gespeicherte Tracker-Datei festlegen.";
 $('last-sync').textContent=view.sync.lastSuccessAt?`Letzter Abgleich: ${timestamp(view.sync.lastSuccessAt)}`:"Noch kein gültiger Datenstand eingelesen.";
 const detail=$('sync-detail');detail.className=view.stale?"stale":"";let info="";
 if(view.busy)info="Datei wird eingelesen. Der angezeigte Stand bleibt verfügbar.";else if(view.stale)info="Synchronisierung überfällig · der letzte gültige Stand bleibt aktiv.";else if(view.sync.lastErrorCode==="unreachable"&&view.hasSnapshot)info="Datei derzeit nicht erreichbar · letzter Stand aktiv.";else if(view.sync.lastError)info=view.sync.lastError;
 detail.textContent=info;detail.hidden=!info;
 let permission="";if(view.preferences.enabled&&view.notificationLevel!=="granted")permission="Benachrichtigungen sind im Browser blockiert. Die Übersicht bleibt verfügbar.";
 if(hasSource&&!view.fileAllowed)permission+=(permission?" ":"")+(view.config.kind==="handle"?"Dateizugriff fehlt. Bitte unter „Verbundene Datei“ den Zugriff erneut erlauben. Der letzte Stand bleibt aktiv.":"Dateizugriff fehlt. Bitte unter „Verbundene Datei“ den Zugriff auf Datei-URLs erlauben. Der letzte Stand bleibt aktiv.");
 $('permission').textContent=permission;$('permission').hidden=!permission;
}
async function update(){const id=++requestSerial;try{const result=await send({type:"GET_STATUS"});if(id===requestSerial&&result?.ok)render(result.status);else if(!result?.ok)showError(result?.error||"Der gespeicherte Stand konnte nicht geladen werden.");}catch{showError("F.R.A.N.K. ist gerade nicht erreichbar. Bitte die Übersicht erneut öffnen.");}}
async function savePreferences(p,preserveDraft=false){
 const keepDraft=preserveDraft&&prefsDirty;
 prefsPending=true;showError();
 try{const result=await send({type:"SET_PREFS",preferences:p});prefsPending=false;if(!result?.ok)throw new Error(result?.error||"Die Einstellung konnte nicht gespeichert werden.");prefsDirty=keepDraft;render(result.status);$('enabled').checked=result.status.preferences.enabled;$('preferences-status').textContent=keepDraft?"Benachrichtigungszustand gespeichert. Weitere Änderungen noch nicht übernommen.":"Gespeichert.";}
 catch(error){prefsPending=false;showError(error.message||"Die Einstellung konnte nicht gespeichert werden.");await update();}
}
$('preferences-form').addEventListener("submit",event=>{event.preventDefault();try{void savePreferences(readPreferences());}catch(error){showError(error.message);}});
$('enabled').addEventListener("change",async()=>{if(status)await savePreferences({...status.preferences,enabled:$('enabled').checked},true);});
$('due-enabled').addEventListener("change",dirtyPreferences);$('due-color').addEventListener("input",dirtyPreferences);
$('add-warning').addEventListener("click",()=>{
 const used=new Set(Array.from($('warning-rows').children).map(line=>Number(line.querySelector('input[type="number"]').value)));
 if(used.size>=32){showError("Es sind bereits 32 Warnzeitpunkte eingetragen.");return;}
 let next=[7,14,1,3,30].find(n=>!used.has(n));if(!next)next=Array.from({length:365},(_,i)=>i+1).find(n=>!used.has(n));
 warningRow({days:next,color:"#e79532"});dirtyPreferences();$('warning-rows').lastElementChild.querySelector('input[type="number"]').focus();
});
function dateAfter(days){const date=new Date();date.setDate(date.getDate()+days);return localISO(date);}
function openSnooze(row){snoozing=row;$('snooze-poster').textContent=`${row.title} · ${row.areaName} · Schaukasten ${row.number}`;$('snooze-date').min=dateAfter(1);$('snooze-date').value=row.paused?row.pauseUntil:dateAfter(1);$('snooze-choice').value=row.paused?"custom":"1";$('snooze-custom').hidden=!row.paused;$('snooze-error').hidden=true;$('snooze-dialog').showModal();$('snooze-choice').focus();}
$('snooze-choice').addEventListener("change",()=>{const custom=$('snooze-choice').value==="custom";$('snooze-custom').hidden=!custom;if(!custom)$('snooze-date').value=dateAfter(Number($('snooze-choice').value));else $('snooze-date').focus();});
$('cancel-snooze').addEventListener("click",()=>{$('snooze-dialog').close();snoozing=null;});
$('snooze-form').addEventListener("submit",async event=>{event.preventDefault();if(!snoozing)return;try{const result=await send({type:"SET_SNOOZE",id:snoozing.id,posterId:posterIdentity(snoozing),until:$('snooze-date').value});if(!result?.ok)throw new Error(result?.error||"Die Pause konnte nicht gespeichert werden.");$('snooze-dialog').close();snoozing=null;render(result.status);}catch(error){$('snooze-error').textContent=error.message;$('snooze-error').hidden=false;}});
async function resumeSnooze(row){showError();try{const result=await send({type:"RESUME_SNOOZE",id:row.id,posterId:posterIdentity(row)});if(!result?.ok)throw new Error(result?.error||"Die Pause konnte nicht beendet werden.");render(result.status);}catch(error){showError(error.message);}}
$('refresh').addEventListener("click",async()=>{
  refreshPending=true;showError();if(status) render(status);
  try {
    const result=await send({type:"SYNC_NOW"});refreshPending=false;
    if(result?.status) render(result.status);
    if(!result?.ok && result?.status?.sync?.lastErrorCode!=="unreachable") showError(result?.error || "Die Datei konnte nicht eingelesen werden.");
  } catch {refreshPending=false;showError("Die Datei konnte nicht eingelesen werden.");await update();}
});
$('open-tracker').addEventListener("click",async()=>{
 if(!status)return;showError();openingTracker=true;render(status);
 try{
   const result=await send({type:"OPEN_TRACKER"});
   if(!result?.ok){
     showError(result?.error||"Der Tracker konnte nicht geöffnet werden.");
     if(result?.needsPath||result?.needsFileAccess){$('source-details').open=true;$(result.needsPath?"tracker-path":"open-file-settings").focus();}
   }
 }catch{showError("Der Tracker konnte nicht geöffnet werden. Bitte den Dateipfad und die Browserfreigabe prüfen.");}
 finally{openingTracker=false;if(status)render(status);}
});
$('tracker-path-form').addEventListener("submit",async event=>{
 event.preventDefault();if(status?.config.kind!=="handle")return;showError();
 let value;try{value=normalizeFileURL($('tracker-path').value);}catch(error){showError(error.message);return;}
 const handleKey=status.config.handleKey;savingTrackerPath=true;render(status);
 try{
   const result=await send({type:"SET_TRACKER_PATH",value,handleKey});
   if(!result?.ok)throw new Error(result?.error||"Der Öffnungspfad konnte nicht gespeichert werden.");
   render(result.status);$('tracker-path').value=value;$('tracker-path-status').textContent="Öffnungspfad gespeichert.";
   if(result.status.trackerAccessAllowed)$('source-details').open=false;
 }catch(error){showError(error.message||"Der Öffnungspfad konnte nicht gespeichert werden.");}
 finally{savingTrackerPath=false;if(status)render(status);}
});
$('open-file-settings').addEventListener("click",async()=>{
 showError();
 try{
   if(!status?.fileURLAllowed){
     const scheme=/Edg\//.test(navigator.userAgent)?"edge":"chrome";
     await chrome.tabs.create({url:`${scheme}://extensions/?id=${chrome.runtime.id}`,active:true});
     return;
   }
   // Ask for the already-declared optional file permission only in this click.
   const granting=chrome.permissions.request({origins:[FILE_ORIGIN]});
   if(!await granting)throw new Error("Der Prüfzugriff wurde nicht erlaubt. Der Tracker wird nicht geöffnet; deine Erinnerungen bleiben aktiv.");
   await update();
 }catch(error){showError(error.message||"Bitte den Dateizugriff erlauben und in den Erweiterungsdetails „Zugriff auf Datei-URLs zulassen“ einschalten.");}
});
$('source-form').addEventListener("submit",async event=>{
  event.preventDefault();showError();
  let value;
  try {value=normalizeFileURL($('source').value);} catch(error) {showError(error.message);return;}
  // Request optional host access directly in this user gesture, before any await.
  const granting=chrome.permissions.request({origins:[FILE_ORIGIN]});
  applying=true;if(status) render(status);
  try {
    await send({type:"SAVE_DRAFT",value:$('source').value});
    if(!await granting) throw new Error("Bitte den Dateizugriff erlauben und in den Erweiterungsdetails „Zugriff auf Datei-URLs zulassen“ aktivieren.");
    const result=await send({type:"SET_SOURCE",value});applying=false;
    if(result?.status) render(result.status);
    if(!result?.ok) showError(result?.error || "Die Datei konnte nicht übernommen werden.");
    else {$('source').value=value;$('source-details').open=false;}
  } catch(error) {applying=false;showError(error.message || "Die Datei konnte nicht übernommen werden.");await update();}
});
$('choose-file').addEventListener("click",async()=>{
  showError();
  if(typeof window.showOpenFilePicker!=="function") {showError("Die Dateiauswahl ist in diesem Browser nicht verfügbar. Bitte den Dateipfad verwenden.");return;}
  try {
    // Native picker must be opened directly from this click, before any await.
    const choosing=window.showOpenFilePicker({id:"tracker-watch-source",multiple:false,types:[{description:"Poster Tracker · HTML",accept:{"text/html":[".html",".htm"]}}]});
    applying=true;if(status)render(status);
    const [handle]=await choosing;
    const key=await saveSourceHandle(handle);
    const result=await send({type:"SET_HANDLE_SOURCE",key});applying=false;
    if(result?.status)render(result.status);
    if(result?.ok){$('source-details').open=!result.status.config.openURL||!result.status.trackerAccessAllowed;if(!result.status.config.openURL)$('tracker-path').focus();}
    else showError(result?.error || "Die Datei konnte nicht übernommen werden.");
  } catch(error) {
    applying=false;
    if(error.name!=="AbortError")showError(error.message || "Die Datei konnte nicht ausgewählt werden.");
    await update();
  }
});
$('grant-file').addEventListener("click",async()=>{
  if(status?.config.kind!=="handle")return;
  showError();applying=true;render(status);
  try {
    const handle=await getSourceHandle(status.config.handleKey);
    if(await handle.requestPermission({mode:"read"})!=="granted")throw new Error("Der Zugriff auf die gewählte Datei wurde nicht erlaubt. Der letzte gültige Stand bleibt aktiv.");
    const result=await send({type:"SYNC_NOW"});applying=false;
    if(result?.status)render(result.status);
    if(!result?.ok)showError(result?.error || "Die Datei konnte nicht eingelesen werden.");
  }catch(error){applying=false;showError(error.message || "Der Dateizugriff konnte nicht erneuert werden.");await update();}
});
$('file-settings').addEventListener("click",async()=>{
  try {
    await send({type:"SAVE_DRAFT",value:$('source').value});
    const scheme=/Edg\//.test(navigator.userAgent)?"edge":"chrome";
    await chrome.tabs.create({url:`${scheme}://extensions/?id=${chrome.runtime.id}`,active:true});
  } catch {showError("Bitte die Erweiterungsdetails im Browser öffnen und „Zugriff auf Datei-URLs zulassen“ einschalten.");}
});
const shareableSource=()=>status?.config.kind==="handle"?status.config.openURL||"":status?.config.sourceURL||"";
$('export-settings').addEventListener("click",()=>{
 if(!status)return;const canShare=!!shareableSource();$('export-path').checked=false;$('export-path').disabled=!canShare;
 $('export-path-hint').textContent=canShare?"Optional, zum Beispiel bei einem gemeinsamen Netzlaufwerk. Ohne Auswahl behält jeder seine eigene Datei.":"Der Browser gibt bei der Dateiauswahl keinen vollständigen Pfad heraus. Die Empfänger wählen ihre Datei selbst aus.";$('export-dialog').showModal();
});
$('cancel-export').addEventListener("click",()=>$('export-dialog').close());
$('confirm-export').addEventListener("click",()=>{try{
 const text=exportSettings(status.preferences,$('export-path').checked?shareableSource():"");const blob=new Blob([text],{type:"text/plain;charset=utf-8"}),url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download="FRANK-Einstellungen.txt";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$('export-dialog').close();
}catch(error){showError(error.message);$('export-dialog').close();}});
$('import-settings').addEventListener("click",()=>{$('settings-file').value="";$('settings-file').click();});
$('settings-file').addEventListener("change",async()=>{const file=$('settings-file').files?.[0];if(!file)return;showError();try{
 if(file.size>131072)throw new Error("Bitte eine Einstellungs-TXT bis 128 KB wählen.");imported=importSettings(await file.text());
 const p=imported.preferences;$('import-description').textContent=`${p.warnings.length} ${p.warnings.length===1?"Warnzeitpunkt":"Warnzeitpunkte"} · Benachrichtigungen ${p.enabled?"eingeschaltet":"ausgeschaltet"} · ab Stichtag ${p.dueEnabled?"eingeschaltet":"ausgeschaltet"}`;
 $('import-path').checked=false;$('import-path-label').hidden=!imported.sourceURL;$('import-path-hint').textContent=imported.sourceURL||"Die TXT enthält keinen Dateipfad.";$('import-dialog').showModal();
}catch(error){imported=null;showError(error.message||"Die Einstellungen konnten nicht eingelesen werden.");}});
$('cancel-import').addEventListener("click",()=>{imported=null;$('import-dialog').close();});
$('confirm-import').addEventListener("click",async()=>{
 if(!imported)return;showError();const useSource=!!imported.sourceURL&&$('import-path').checked;
 // Optional file-origin access is requested in this explicit gesture only.
 const granting=useSource?chrome.permissions.request({origins:[FILE_ORIGIN]}):Promise.resolve(true);
 $('confirm-import').disabled=true;
 try{if(!await granting)throw new Error("Der Dateizugriff wurde nicht erlaubt. Es wurden keine Einstellungen übernommen.");const result=await send({type:"IMPORT_SETTINGS",preferences:imported.preferences,sourceURL:imported.sourceURL,useSource});if(!result?.ok)throw new Error(result?.error||"Die Einstellungen konnten nicht übernommen werden.");prefsDirty=false;imported=null;$('import-dialog').close();$('source').value=result.status.config.sourceURL||'';render(result.status);$('preferences-status').textContent="Einstellungen eingelesen.";}catch(error){showError(error.message);$('import-dialog').close();}finally{$('confirm-import').disabled=false;}
});
chrome.runtime.onMessage.addListener((message,sender)=>{if(sender.id===chrome.runtime.id&&message?.type==="STATE_CHANGED")void update();});
window.addEventListener("focus",()=>void update());
void update();
