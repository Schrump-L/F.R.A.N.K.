/* Konzeption und Entwicklung: Linus Terbeck */
import {
  FILE_ORIGIN, LEADS, preferences, normalizeFileURL, WatchError, readSnapshot,
  rowsFor, pendingNotices, noticeMessage, pruneSeen, stale, STALE_MS, nextDateCheck, deadlineSummary, localISO, validatePreferences, validDate, snoozeKey, pruneSnoozes, posterIdentity
} from "./core.mjs";
import {getSourceHandle,deleteSourceHandle,validHandleKey} from "./source-store.mjs";

export const ALARM = "tracker-watch-local-check";
export const POSTER_NOTICE = "tracker-watch-posters";
export const SYNC_NOTICE = "tracker-watch-sync";
let queue=Promise.resolve(), badgeQueue=Promise.resolve(), busy=0, preferenceEpoch=0;
const KEYS=["config","preferences","snapshot","sync","seen","staleWarned","activeNoticeKeys","draftSource","snoozes","detailsWindowId"];
export function serial(task) {
  const result=queue.then(task,task); queue=result.catch(()=>{}); return result;
}
async function load() {
  const saved=await chrome.storage.local.get(KEYS);
  return {...saved, preferences:preferences(saved.preferences), seen:pruneSeen(saved.seen,saved.snapshot,preferences(saved.preferences)), snoozes:pruneSnoozes(saved.snoozes,saved.snapshot), sync:saved.sync || {}, config:saved.config || {}};
}
function changed() { void chrome.runtime.sendMessage({type:"STATE_CHANGED"}).catch(()=>{}); }
export function fileSchemeAllowed() {
  return new Promise(resolve=>{
    try { chrome.extension.isAllowedFileSchemeAccess(allowed=>resolve(!chrome.runtime.lastError && !!allowed)); }
    catch {resolve(false);}
  });
}
async function fileAccess(config={}) {
  if(config.kind==="handle") {
    try {return await (await getSourceHandle(config.handleKey)).queryPermission({mode:"read"})==="granted";}catch{return false;}
  }
  const [scheme,host]=await Promise.all([fileSchemeAllowed(),chrome.permissions.contains({origins:[FILE_ORIGIN]}).catch(()=>false)]);
  return scheme && host;
}
const notificationLevel=()=>chrome.notifications.getPermissionLevel().catch(()=>"denied");
async function clearNotices() {
  await Promise.all([chrome.notifications.clear(POSTER_NOTICE),chrome.notifications.clear(SYNC_NOTICE)]);
}
async function readSelected(config) {
  if(config.kind==="handle") {
    const handle=await getSourceHandle(config.handleKey);
    config.signal?.throwIfAborted();
    if(await handle.queryPermission({mode:"read"})!=="granted")throw new WatchError("permission","Der gespeicherte Dateizugriff muss erneut erlaubt werden. Bitte „Datei ändern“ öffnen.");
    const file=await handle.getFile();
    config.signal?.throwIfAborted();
    if(!/\.html?$/i.test(file.name))throw new WatchError("invalid","Bitte eine Poster-Tracker-HTML-Datei auswählen.");
    return readSnapshot({ok:true,status:200,body:file.stream()},config.signal);
  }
  // This is the only fetch in the extension. Revalidate even persisted configuration.
  const selected=normalizeFileURL(config.sourceURL);
  if(!await fileAccess()) throw new WatchError("permission", "Bitte in den Erweiterungsdetails „Zugriff auf Datei-URLs zulassen“ aktivieren und den Dateizugriff erlauben.");
  const response=await fetch(selected,{method:"GET",cache:"no-store",credentials:"omit",redirect:"error",signal:config.signal});
  return readSnapshot(response,config.signal);
}
async function readWithTimeout(config) {
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),8000);
  try {
    return await Promise.race([readSelected({...config,signal:controller.signal}),new Promise((_,reject)=>{
      controller.signal.addEventListener("abort",()=>reject(new WatchError("unreachable","Die Datei ist gerade nicht erreichbar. Der letzte gültige Stand bleibt aktiv.")),{once:true});
    })]);
  } catch(error) {
    if(error instanceof WatchError) throw error;
    throw new WatchError("unreachable","Die Datei ist gerade nicht erreichbar. Der letzte gültige Stand bleibt aktiv.");
  } finally {clearTimeout(timer);}
}

// Only configured-file failures update its status. A bad replacement candidate never
// changes the active source, snapshot, successful-sync time or reminder bookkeeping.
export async function synchronize(candidate=null) {
  const state=await load();
  const source=candidate===null?state.config:typeof candidate==="string"?{sourceURL:normalizeFileURL(candidate)}:candidate;
  if(!source.sourceURL && source.kind!=="handle") return {ok:false,error:"Bitte zuerst die Poster-Tracker-Datei festlegen."};
  busy++; changed();
  const attemptAt=Date.now();
  if(candidate===null) await chrome.storage.local.set({sync:{...state.sync,lastAttemptAt:attemptAt}});
  try {
    const snapshot=await readWithTimeout(source);
    if(candidate===null && state.config.datasetId && snapshot.datasetId!==state.config.datasetId) {
      throw new WatchError("dataset","Die Datei enthält einen anderen Datenbestand. Bitte die Datei bei Bedarf bewusst erneut unter „Datei ändern“ übernehmen. Der letzte gültige Stand bleibt aktiv.");
    }
    const sameDataset=state.snapshot?.datasetId===snapshot.datasetId;
    const seen=pruneSeen(sameDataset ? state.seen : {},snapshot,state.preferences);
    await chrome.storage.local.set({config:{...source,datasetId:snapshot.datasetId},snapshot,seen,snoozes:pruneSnoozes(sameDataset?state.snoozes:{},snapshot),
      sync:{lastAttemptAt:attemptAt,lastSuccessAt:Date.now(),lastFailureAt:0,lastError:"",lastErrorCode:""},
      staleWarned:false, ...(candidate!==null ? {draftSource:""} : {})});
    await chrome.notifications.clear(SYNC_NOTICE);
    if(!sameDataset) {
      await chrome.notifications.clear(POSTER_NOTICE);
      await chrome.storage.local.set({activeNoticeKeys:[]});
    }
    return {ok:true};
  } catch(error) {
    const message=error instanceof WatchError ? error.message : "Die Datei konnte nicht eingelesen werden. Der letzte gültige Stand bleibt aktiv.";
    if(candidate===null) await chrome.storage.local.set({sync:{...state.sync,lastAttemptAt:attemptAt,lastFailureAt:Date.now(),
      lastError:message,lastErrorCode:error instanceof WatchError ? error.code : "unreachable"}});
    return {ok:false,error:message};
  } finally {busy--;await refreshBadge();changed();}
}

export function refreshBadge(now=Date.now()) {
  const next=badgeQueue.then(async()=>{
    const state=await load(),badge=deadlineSummary(state.snapshot,state.preferences,localISO(new Date(now)));
    if(badge.total) {
      await chrome.action.setBadgeBackgroundColor({color:badge.color});
      await chrome.action.setBadgeTextColor({color:badge.overdue?"#ffffff":"#172c46"});
    }
    await chrome.action.setBadgeText({text:badge.text});
  });
  // Badge API failure must never break cache sync or existing toast processing.
  badgeQueue=next.catch(()=>{});return badgeQueue;
}

async function sendNotice(id,message,epoch) {
  if(await notificationLevel()!=="granted") return false;
  const current=await load();
  if(!current.preferences.enabled || epoch!==preferenceEpoch) return false;
  try {
    await chrome.notifications.create(id,{
      type:"basic",iconUrl:chrome.runtime.getURL("icons/128.png"),title:"F.R.A.N.K.",message,
      silent:true,priority:0,requireInteraction:false,
      buttons:[{title:"Benachrichtigungen deaktivieren"}]
    });
    const latest=await load();
    if(!latest.preferences.enabled || epoch!==preferenceEpoch) {await chrome.notifications.clear(id);return false;}
    return true;
  } catch {return false;}
}

export async function evaluate(now=Date.now()) {
  await refreshBadge(now);
  const state=await load(), prefs=state.preferences;
  if(!prefs.enabled) {await clearNotices();return;}
  if(!state.snapshot) return;
  const today=new Date(now), epoch=preferenceEpoch;
  const iso=`${String(today.getFullYear()).padStart(4,"0")}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
  const eligible=pendingNotices(state.snapshot,prefs,{},iso,state.snoozes);
  const valid=new Set(eligible.map(item=>item.key));
  if((state.activeNoticeKeys || []).some(key=>!valid.has(key))) {
    await chrome.notifications.clear(POSTER_NOTICE);
    await chrome.storage.local.set({activeNoticeKeys:[]});
  }
  // Use the current local calendar day (including DST), not elapsed 24-hour periods.
  const pending=pendingNotices(state.snapshot,prefs,state.seen,iso,state.snoozes);
  if(pending.length) {
    let message=noticeMessage(pending);
    if(stale(state.sync,now)) message+="\nÄlterer Datenstand.";
    if(await sendNotice(POSTER_NOTICE,message,epoch)) {
      const seen={...state.seen}; for(const item of pending) for(const key of item.coveredKeys||[item.key]) seen[key]=now;
      await chrome.storage.local.set({seen,activeNoticeKeys:pending.map(item=>item.key)});
    }
  }
  if(stale(state.sync,now) && !state.staleWarned) {
    if(await sendNotice(SYNC_NOTICE,"Synchronisierung überfällig. Seit zwei Wochen wurde die Datei nicht erfolgreich eingelesen. Der letzte gültige Stand bleibt aktiv.",epoch)) {
      await chrome.storage.local.set({staleWarned:true});
    }
  }
}

export async function ensureAlarm(now=Date.now()) {
  const state=await load();
  if(!state.preferences.enabled || !state.snapshot) {await chrome.alarms.clear(ALARM);return;}
  let when=nextDateCheck(new Date(now));
  const threshold=(state.sync.lastSuccessAt || now)+STALE_MS;
  if(!state.staleWarned && threshold>now) when=Math.min(when,threshold);
  when=Math.max(now+60000,when);
  const existing=await chrome.alarms.get(ALARM);
  if(!existing || Math.abs(existing.scheduledTime-when)>1000) await chrome.alarms.create(ALARM,{when});
}

export async function statusView() {
  const state=await load();
  const today=localISO(new Date(Date.now()));
  const [trackerAccessAllowed,permission,fileURLAllowed]=await Promise.all([fileAccess(),notificationLevel(),fileSchemeAllowed()]);
  const fileAllowed=state.config.kind==="handle"?await fileAccess(state.config):trackerAccessAllowed;
  return {config:state.config,preferences:state.preferences,sync:state.sync,hasSnapshot:!!state.snapshot,
    rows:rowsFor(state.snapshot,today,state.preferences,state.snoozes),stale:stale(state.sync),busy:busy>0,draftSource:state.draftSource || "",
    fileAllowed,fileURLAllowed,trackerAccessAllowed,notificationLevel:permission,badge:deadlineSummary(state.snapshot,state.preferences,today)};
}
function trackerURL(config) {
  const url=normalizeFileURL(config.kind==="handle"?config.openURL:config.sourceURL);
  if(config.kind==="handle") {
    let name;
    try{name=decodeURIComponent(new URL(url).pathname.split("/").at(-1));}catch{throw new WatchError("invalid","Der Dateipfad ist ungültig.");}
    if(name.toLowerCase()!==config.fileName?.toLowerCase())throw new WatchError("invalid",`Bitte den Pfad der ausgewählten Datei „${config.fileName}“ angeben.`);
  }
  return url;
}
export async function openTracker() {
  const {config}=await load();
  if(!config.sourceURL&&config.kind!=="handle")throw new WatchError("invalid","Bitte zuerst die gespeicherte Tracker-Datei festlegen.");
  if(config.kind==="handle"&&!config.openURL)return {ok:false,needsPath:true,error:"Bitte den vollständigen Dateipfad einmal unter „Verbundene Datei“ ergänzen."};
  const url=trackerURL(config);
  if(!await fileAccess())return {ok:false,needsFileAccess:true,error:"Vor dem Öffnen muss die Zieldatei geprüft werden. Bitte unter „Verbundene Datei“ den Dateizugriff zum Öffnen einrichten. Die Erinnerungen bleiben aktiv."};
  if(typeof config.datasetId!=="string"||!config.datasetId.trim())throw new WatchError("dataset","Die verbundene Datenbestands-ID fehlt. Bitte die Tracker-Datei zunächst mit „Aktualisieren“ einlesen.");
  // Validate the actual navigation target, never just the cached source or handle.
  // This explicit-click read changes neither snapshot nor reminder bookkeeping.
  const target=await readWithTimeout({sourceURL:url});
  if(target.datasetId!==config.datasetId)throw new WatchError("dataset","Die Zieldatei enthält einen anderen Datenbestand als die verbundene Tracker-Datei. Sie wurde nicht geöffnet. Bitte den Öffnungspfad prüfen.");
  const latest=(await load()).config;
  if(["kind","sourceURL","openURL","handleKey","fileName","datasetId"].some(key=>latest[key]!==config[key]))throw new WatchError("dataset","Die verbundene Datei wurde während der Prüfung geändert. Bitte „Tracker öffnen“ erneut wählen.");
  // Open the checked original in a normal browser window, without granting it
  // extension privileges. Marker and ID are identity checks, not authentication.
  let window;
  try{window=await chrome.windows.getLastFocused({windowTypes:["normal"]});}catch{}
  try{
    if(window?.id!==undefined){
      await chrome.tabs.create({url,active:true,windowId:window.id});
      await chrome.windows.update(window.id,{focused:true}).catch(()=>{});
    }else await chrome.windows.create({url,type:"normal",focused:true});
  }catch{throw new WatchError("unreachable","Der Tracker konnte nicht geöffnet werden. Bitte den gespeicherten Pfad, das Laufwerk und die Browserfreigabe prüfen.");}
  return {ok:true};
}
export async function setPreferences(input) {
  const prefs=validatePreferences(input),state=await load();preferenceEpoch++;
  await chrome.storage.local.set({preferences:prefs,seen:state.seen});
  await refreshBadge();if(!prefs.enabled)await clearNotices();changed();
  void serial(async()=>{await evaluate();await ensureAlarm();changed();});
}
let opening=null;
export async function openDetails() {
  if(opening)return opening;
  opening=(async()=>{
    const {detailsWindowId}=await chrome.storage.session.get(["detailsWindowId"]);
    if(detailsWindowId&&chrome.windows){try{await chrome.windows.get(detailsWindowId);await chrome.windows.update(detailsWindowId,{focused:true});return;}catch{}}
    if(chrome.windows){try{const window=await chrome.windows.create({url:chrome.runtime.getURL("popup.html"),type:"popup",width:1170,height:900,focused:true});await chrome.storage.session.set({detailsWindowId:window.id});return;}catch{}}
    await chrome.tabs.create({url:chrome.runtime.getURL("popup.html"),active:true});
  })();
  try{await opening;}finally{opening=null;}
}
async function changeSnooze(message,resume=false) {
  return serial(async()=>{
    const state=await load(),row=state.snapshot?.cases.find(row=>row.id===message.id);
    if(!row||message.posterId!==posterIdentity(row))throw new WatchError("invalid","Dieser Aushang wurde inzwischen geändert. Bitte die Übersicht aktualisieren.");
    const today=localISO(new Date(Date.now()));
    if(!resume&&(!validDate(message.until)||message.until<=today))throw new WatchError("invalid","Bitte ein Enddatum ab morgen auswählen.");
    const snoozes={...state.snoozes,[snoozeKey(state.snapshot.datasetId,row)]:{until:resume?today:message.until,token:`${Date.now()}-${Math.random()}`}};
    await chrome.storage.local.set({snoozes});await evaluate();await ensureAlarm();changed();
    return {ok:true,status:await statusView()};
  });
}
async function importConfiguration(message) {
  const prefs=validatePreferences(message.preferences);
  const candidate=message.useSource?normalizeFileURL(message.sourceURL):null;
  return serial(async()=>{
    const state=await load(),importEpoch=preferenceEpoch;let patch={preferences:prefs,seen:state.seen};busy++;changed();
    try{
      if(candidate){
        const snapshot=await readWithTimeout({sourceURL:candidate}),same=state.snapshot?.datasetId===snapshot.datasetId;
        patch={...patch,config:{sourceURL:candidate,datasetId:snapshot.datasetId},snapshot,seen:pruneSeen(same?state.seen:{},snapshot,prefs),
          snoozes:pruneSnoozes(same?state.snoozes:{},snapshot),staleWarned:false,draftSource:"",activeNoticeKeys:[],
          sync:{lastAttemptAt:Date.now(),lastSuccessAt:Date.now(),lastFailureAt:0,lastError:"",lastErrorCode:""}};
      }
      if(importEpoch!==preferenceEpoch)throw new WatchError("invalid","Die persönlichen Einstellungen wurden inzwischen geändert. Der Import wurde nicht übernommen.");
      preferenceEpoch++;await chrome.storage.local.set(patch);
      if(candidate&&state.config.kind==="handle")await deleteSourceHandle(state.config.handleKey).catch(()=>{});
      if(candidate)await clearNotices();
      await evaluate();await ensureAlarm();
    }finally{busy--;await refreshBadge();changed();}
    return {ok:true,status:await statusView()};
  });
}
function trustedSender(sender) {
  return sender?.id===chrome.runtime.id && sender.url?.split(/[?#]/)[0]===chrome.runtime.getURL("popup.html");
}
export async function handleMessage(message,sender) {
  if(!trustedSender(sender)) throw new WatchError("sender","Nicht erlaubter Aufruf.");
  switch(message?.type) {
    case "GET_STATUS": return {ok:true,status:await statusView()};
    case "OPEN_TRACKER": return serial(()=>openTracker());
    case "SET_TRACKER_PATH": return serial(async()=>{
      const state=await load();
      if(state.config.kind!=="handle"||state.config.handleKey!==message.handleKey)throw new WatchError("invalid","Die ausgewählte Datei wurde inzwischen geändert. Bitte ihren Öffnungspfad erneut prüfen.");
      const config={...state.config,openURL:normalizeFileURL(message.value)};
      trackerURL(config);
      await chrome.storage.local.set({config});changed();
      return {ok:true,status:await statusView()};
    });
    case "SET_PREFS": await setPreferences(message.preferences);return {ok:true,status:await statusView()};
    case "SET_SNOOZE": return changeSnooze(message);
    case "RESUME_SNOOZE": return changeSnooze(message,true);
    case "IMPORT_SETTINGS": return importConfiguration(message);
    case "SAVE_DRAFT": {
      if(typeof message.value!=="string" || message.value.length>16384) throw new WatchError("invalid","Der Dateipfad ist ungültig.");
      await chrome.storage.local.set({draftSource:message.value});return {ok:true};
    }
    case "SYNC_NOW": return serial(async()=>{
      const result=await synchronize();await evaluate();await ensureAlarm();changed();return {...result,status:await statusView()};
    });
    case "SET_SOURCE": {
      const candidate=normalizeFileURL(message.value);
      return serial(async()=>{
        const old=await load();
        const result=await synchronize(candidate);
        if(result.ok) {
          if(old.config.kind==="handle")await deleteSourceHandle(old.config.handleKey).catch(()=>{});
          await evaluate();await ensureAlarm();
        }
        changed();return {...result,status:await statusView()};
      });
    }
    case "SET_HANDLE_SOURCE": {
      if(!validHandleKey(message.key))throw new WatchError("invalid","Die Dateiauswahl ist ungültig.");
      return serial(async()=>{
        const old=await load(),handle=await getSourceHandle(message.key);
        let openURL="";
        if(old.config.kind==="handle"&&old.config.openURL)try{
          if(await handle.isSameEntry(await getSourceHandle(old.config.handleKey)))openURL=trackerURL(old.config);
        }catch{}
        const result=await synchronize({kind:"handle",handleKey:message.key,fileName:handle.name,...(openURL?{openURL}:{})});
        if(result.ok) {
          if(old.config.kind==="handle" && old.config.handleKey!==message.key)await deleteSourceHandle(old.config.handleKey).catch(()=>{});
          await evaluate();await ensureAlarm();
        }else await deleteSourceHandle(message.key).catch(()=>{});
        changed();return {...result,status:await statusView()};
      });
    }
    default: throw new WatchError("invalid","Unbekannte Aktion.");
  }
}

chrome.action.onClicked?.addListener(()=>{void openDetails();});

// Listeners are registered synchronously so MV3 can wake this worker on demand.
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(!trustedSender(sender)) return false;
  void handleMessage(message,sender).then(respond).catch(error=>respond({ok:false,error:error instanceof WatchError ? error.message : "Die Aktion konnte nicht ausgeführt werden. Bitte erneut versuchen."}));
  return true;
});
chrome.runtime.onStartup.addListener(()=>{void serial(async()=>{await synchronize();await evaluate();await ensureAlarm();changed();});});
chrome.runtime.onInstalled.addListener(()=>{void serial(async()=>{await evaluate();await ensureAlarm();});});
chrome.alarms.onAlarm.addListener(alarm=>{
  if(alarm.name===ALARM) void serial(async()=>{await evaluate();await ensureAlarm();changed();});
});
chrome.notifications.onClicked.addListener(id=>{
  if([POSTER_NOTICE,SYNC_NOTICE].includes(id)) void openDetails();
});
chrome.notifications.onButtonClicked.addListener((id,index)=>{
  if(index===0 && [POSTER_NOTICE,SYNC_NOTICE].includes(id)) void (async()=>{
    const state=await load();await setPreferences({...state.preferences,enabled:false});
  })();
});
chrome.permissions.onRemoved.addListener(()=>{changed();});
// Recreate lost alarms after a worker/browser restart. This does not read the file.
void serial(async()=>{
  await chrome.storage.local.setAccessLevel({accessLevel:"TRUSTED_CONTEXTS"});
  await refreshBadge();
  await ensureAlarm();
});
