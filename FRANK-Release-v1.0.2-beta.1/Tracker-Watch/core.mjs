/* Konzeption und Entwicklung: Linus Terbeck */
export const FILE_ORIGIN = "file:///*";
export const LEADS = [0, 1, 3, 7, 14];
export const STALE_MS = 14 * 86400000;
export const MAX_PREFIX = 2 * 1024 * 1024;
export const DEFAULT_PREFS = Object.freeze({enabled:true,leadDays:3,warnings:[{days:3,color:"#e79532"}],dueEnabled:true,dueColor:"#b64138"});
export class WatchError extends Error {
  constructor(code,message){super(message);this.name="WatchError";this.code=code;}
}
const invalid=message=>{throw new WatchError("invalid",message);};
export const validColor=value=>typeof value==="string" && /^#[0-9a-f]{6}$/i.test(value);
export function preferences(input={}) {
  if(!input||typeof input!=="object")input={};
  const legacy=Number.isInteger(input.leadDays)&&input.leadDays>=0&&input.leadDays<=365?input.leadDays:3;
  const warnings=Array.isArray(input.warnings)?input.warnings:legacy?[{days:legacy,color:"#e79532"}]:[];
  const clean=[];
  for(const w of warnings)if(w&&Number.isInteger(w.days)&&w.days>=1&&w.days<=365&&validColor(w.color)&&!clean.some(x=>x.days===w.days))clean.push({days:w.days,color:w.color.toLowerCase()});
  clean.sort((a,b)=>b.days-a.days);
  return {enabled:typeof input.enabled==="boolean"?input.enabled:true,leadDays:Math.max(0,...clean.map(w=>w.days)),warnings:clean,
    dueEnabled:typeof input.dueEnabled==="boolean"?input.dueEnabled:true,dueColor:validColor(input.dueColor)?input.dueColor.toLowerCase():"#b64138"};
}
export function validatePreferences(input) {
  if(!input||typeof input.enabled!=="boolean")invalid("Bitte den Benachrichtigungszustand angeben.");
  if(!Array.isArray(input.warnings)){
    if(!Number.isInteger(input.leadDays)||input.leadDays<0||input.leadDays>365)invalid("Die Vorwarnzeit ist ungültig.");
    return preferences(input);
  }
  if(input.warnings.length>32||typeof input.dueEnabled!=="boolean"||!validColor(input.dueColor))invalid("Die Erinnerungseinstellungen sind ungültig.");
  const days=new Set();
  for(const w of input.warnings){
    if(!w||!Number.isInteger(w.days)||w.days<1||w.days>365||!validColor(w.color))invalid("Warnzeitpunkte benötigen 1 bis 365 Tage und eine gültige Farbe.");
    if(days.has(w.days))invalid(`Die Warnstufe ${w.days} Tage vorher ist doppelt eingetragen.`);
    days.add(w.days);
  }
  return preferences(input);
}
export const legacyPosterId=(id,title,expiresOn)=>"legacy:"+JSON.stringify([id,title,expiresOn]);
export const posterIdentity=row=>row.posterId||legacyPosterId(row.id,row.title,row.expiresOn);

export function normalizeFileURL(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 16384 || /[\x00-\x1f\x7f]/.test(value)) {
    invalid("Bitte den vollständigen Dateipfad angeben.");
  }
  let path = value.trim();
  if (path.startsWith('"') && path.endsWith('"')) path = path.slice(1, -1);
  let candidate;
  if (/^[a-z]:[\\/]/i.test(path)) {
    candidate = "file:///" + path[0].toUpperCase() + ":/" + path.slice(3).split(/[\\/]/).map(encodeURIComponent).join("/");
  } else if (/^\\\\[^\\]+\\[^\\]+/.test(path)) {
    const parts = path.slice(2).split("\\"), server = parts.shift();
    if (!/^[a-z0-9_.-]+$/i.test(server)) invalid("Der Servername im Dateipfad ist ungültig.");
    candidate = "file://" + server + "/" + parts.map(encodeURIComponent).join("/");
  } else if (/^file:\/\//i.test(path)) {
    candidate = path;
  } else {
    invalid("Erlaubt sind vollständige Windows-Dateipfade oder file://-Adressen.");
  }
  let url;
  try { url = new URL(candidate); } catch { invalid("Der Dateipfad ist ungültig."); }
  if (url.protocol !== "file:" || url.username || url.password || url.port || url.search || url.hash ||
      !/\.html?$/i.test(url.pathname) || url.pathname.split("/").filter(Boolean).length < 2) {
    invalid("Bitte eine HTML-Datei als lokalen Pfad oder auf einem Netzlaufwerk angeben. Webadressen sind nicht erlaubt.");
  }
  return url.href;
}

export function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y,m,d] = value.split("-").map(Number);
  return y >= 1 && m >= 1 && m <= 12 && d >= 1 && d <=
    [31, y%4===0 && (y%100!==0 || y%400===0) ? 29:28,31,30,31,30,31,31,30,31,30,31][m-1];
}
export function localISO(now = new Date()) {
  return `${String(now.getFullYear()).padStart(4,"0")}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
}
function dayOrdinal(iso) {
  const [y,m,d] = iso.split("-").map(Number), p = y-1;
  return 365*p + Math.floor(p/4)-Math.floor(p/100)+Math.floor(p/400) +
    [0,31,59,90,120,151,181,212,243,273,304,334][m-1] + d +
    (m>2 && y%4===0 && (y%100!==0 || y%400===0) ? 1 : 0);
}
export const daysBetween = (expiry, today) => dayOrdinal(expiry)-dayOrdinal(today);
export const formatDate = iso => iso ? `${iso.slice(8,10)}.${iso.slice(5,7)}.${iso.slice(0,4)}` : "Ohne Frist";
export function nextDateCheck(now = new Date()) {
  const next = new Date(now); next.setDate(next.getDate()+1); next.setHours(0,1,0,0); return next.getTime();
}

const text = (value, label, empty = false) => {
  if (typeof value !== "string" || value.length > 10000 || (!empty && !value.trim())) invalid(`${label} fehlt oder ist ungültig.`);
  return value;
};
export function validateReader(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) invalid("Der Datenabschnitt für Tracker Watch ist ungültig.");
  if (input.datasetId === "") invalid("Bitte die Datei zunächst im Poster Tracker speichern und danach erneut einlesen.");
  const datasetId = text(input.datasetId, "Die Datenbestands-ID");
  if (!Number.isFinite(input.updatedAt) || input.updatedAt < 0 || !Array.isArray(input.cases) || input.cases.length > 10000) {
    invalid("Der Datenabschnitt für Tracker Watch ist unvollständig oder zu groß.");
  }
  const ids = new Set(), cases = [];
  for (const row of input.cases) {
    if (!row || typeof row !== "object" || Array.isArray(row)) invalid("Ein Schaukasten ist ungültig.");
    const id = text(row.id, "Die Schaukasten-ID");
    if (ids.has(id)) invalid(`Datenkonflikt: Schaukasten ${row.number || id} kommt mit derselben ID mehrfach vor. Der bisherige Stand bleibt erhalten.`);
    ids.add(id);
    if (!Number.isSafeInteger(row.number) || row.number < 1) invalid("Eine Schaukastennummer ist ungültig.");
    const name = text(row.name, "Der Schaukastenname"), areaId = text(row.areaId, "Die Bereichs-ID"),
      areaName = text(row.areaName, "Der Bereichsname"), title = text(row.title, "Der Plakattitel", true),
      expiresOn = row.expiresOn;
    if (typeof expiresOn !== "string" || (expiresOn && !validDate(expiresOn)) || (!title.trim() && expiresOn)) {
      invalid(`Die Frist für Schaukasten ${row.number} ist ungültig.`);
    }
    if(row.posterId!==undefined && (typeof row.posterId!=="string" || !row.posterId.trim() || row.posterId.length>50000))invalid(`Die Aushangkennung für Schaukasten ${row.number} ist ungültig.`);
    if (title.trim()) cases.push({ id, number: row.number, name, areaId, areaName, title, expiresOn, ...(row.posterId!==undefined?{posterId:row.posterId}:{}) });
  }
  // Whitelist only the stable public reader fields. No history, images or program version.
  return { datasetId, cases };
}

function attributes(tag) {
  const attrs = Object.create(null);
  const re = /([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  re.lastIndex = tag.search(/\s/);
  if (re.lastIndex < 0) return attrs;
  let match;
  while ((match = re.exec(tag))) {
    const key = match[1].toLowerCase();
    if (!(key in attrs)) attrs[key] = match[2] ?? match[3] ?? match[4] ?? "";
  }
  return attrs;
}
function tagEnd(buffer, start) {
  let quote = "";
  for (let i=start+1; i<buffer.length; i++) {
    const c=buffer[i];
    if (quote) { if(c===quote) quote=""; }
    else if (c==='"' || c==="'") quote=c;
    else if (c===">") return i;
  }
  return -1;
}

// A bounded streaming scanner, not an HTML renderer. It never evaluates source HTML.
// Comments and raw-text elements cannot impersonate a header or the reader block.
export function createReaderParser() {
  let buffer="", cursor=0, inHead=false, headClosed=false, signature=false, raw="", reader=false, bodyStart=0, result=null;
  return {
    push(chunk, final=false) {
      if (result) return result;
      buffer += chunk;
      if(buffer.length>MAX_PREFIX) invalid("Der lesbare Datenabschnitt fehlt am Dateianfang oder ist zu groß.");
      while(cursor<buffer.length) {
        if(raw) {
          const re = new RegExp(`</${raw}(?=[\\s/>])`, "ig"); re.lastIndex=cursor;
          const closing=re.exec(buffer);
          if(!closing) { if(!reader) cursor=Math.max(cursor, buffer.length-raw.length-4); break; }
          const end=tagEnd(buffer,closing.index); if(end<0) {cursor=closing.index;break;}
          if(reader) {
            if(!signature) invalid("Die Poster-Tracker-Kennung im HTML-Header fehlt.");
            let parsed;
            try { parsed=JSON.parse(buffer.slice(bodyStart,closing.index)); }
            catch { invalid("Der Datenabschnitt für Tracker Watch enthält kein gültiges JSON."); }
            result=validateReader(parsed); return result;
          }
          raw=""; cursor=end+1; continue;
        }
        const start=buffer.indexOf("<",cursor);
        if(start<0) {cursor=buffer.length;break;}
        if(buffer.startsWith("<!--", start)) {
          const end=buffer.indexOf("-->",start+4); if(end<0) {cursor=start;break;}
          cursor=end+3; continue;
        }
        // A partial comment/tag must be retained until the next stream chunk.
        if(buffer.slice(start).length<4 && "<!--".startsWith(buffer.slice(start))) {cursor=start;break;}
        const end=tagEnd(buffer,start); if(end<0) {cursor=start;break;}
        const tag=buffer.slice(start+1,end), name=/^\s*(\/?)\s*([a-z][\w:-]*)/i.exec(tag);
        cursor=end+1; if(!name) continue;
        const closing=!!name[1], kind=name[2].toLowerCase();
        if(kind==="head") {if(closing){inHead=false;headClosed=true;}else if(!headClosed)inHead=true;}
        if(kind==="body" && !closing) {inHead=false;headClosed=true;}
        if(closing) continue;
        const attrs=attributes(tag);
        if(kind==="meta" && inHead && attrs.name==="poster-tracker-signature" && attrs.content==="poster-tracker") signature=true;
        if(["script","style","textarea","title","xmp","iframe","noscript"].includes(kind)) {
          raw=kind; reader=kind==="script" && attrs.id==="poster-tracker-reader";
          if(reader && attrs.type?.toLowerCase()!=="application/json") invalid("Der Datenabschnitt für Tracker Watch hat einen ungültigen Typ.");
          bodyStart=cursor;
        }
      }
      if(final) invalid(signature ? "Der gespeicherte Datenabschnitt für Tracker Watch fehlt oder ist unvollständig." : "Diese Datei enthält keine Poster-Tracker-Kennung im HTML-Header.");
      return null;
    }
  };
}

export async function readSnapshot(response,signal=null) {
  if ((!response.ok && response.status!==0) || !response.body) throw new WatchError("unreachable", "Die Datei ist gerade nicht erreichbar. Der letzte gültige Stand bleibt aktiv.");
  const reader=response.body.getReader(), decoder=new TextDecoder("utf-8",{fatal:true}), parser=createReaderParser();
  const aborted=()=>{void reader.cancel().catch(()=>{});};
  signal?.addEventListener("abort",aborted,{once:true});
  try {
    while(true) {
      if(signal?.aborted)throw new WatchError("unreachable","Die Datei ist gerade nicht erreichbar. Der letzte gültige Stand bleibt aktiv.");
      const {value,done}=await reader.read();
      if(signal?.aborted)throw new WatchError("unreachable","Die Datei ist gerade nicht erreichbar. Der letzte gültige Stand bleibt aktiv.");
      if(done) return parser.push(decoder.decode(),true);
      // Stop decoding as soon as the stable reader section is complete.
      for(let start=0;start<value.length;start+=32768) {
        const result=parser.push(decoder.decode(value.subarray(start,start+32768),{stream:true}));
        if(result) return result;
      }
    }
  } finally {signal?.removeEventListener("abort",aborted);try { await reader.cancel(); } catch {} reader.releaseLock(); }
}

export function stageFor(row,prefs=DEFAULT_PREFS) {
  const p=preferences(prefs),days=row.days;
  if(days===null)return null;
  if(days<=0&&p.dueEnabled)return {phase:"overdue",id:"overdue",days:0,color:p.dueColor};
  const w=p.warnings.filter(w=>days<=w.days).sort((a,b)=>a.days-b.days)[0];
  return w?{phase:days<=0?"overdue":"upcoming",id:`before:${w.days}`,days:w.days,color:w.color}:null;
}
export const snoozeKey=(datasetId,row)=>JSON.stringify([datasetId,row.id,posterIdentity(row)]);
export function pruneSnoozes(snoozes,snapshot) {
  const keep=new Set((snapshot?.cases||[]).map(row=>snoozeKey(snapshot.datasetId,row)));
  return Object.fromEntries(Object.entries(snoozes||{}).filter(([key,value])=>keep.has(key)&&value&&validDate(value.until)&&typeof value.token==="string"));
}
export function rowsFor(snapshot,today=localISO(),prefs=DEFAULT_PREFS,snoozes={}) {
  return (snapshot?.cases||[]).map(row=>{
    const days=row.expiresOn?daysBetween(row.expiresOn,today):null;
    const status=days===null?"Ohne Frist":days===0?"Ab heute fällig":days<0?"Überfällig":days===1?"In 1 Tag":`In ${days} Tagen`;
    const stage=stageFor({days},prefs),pause=snoozes[snoozeKey(snapshot.datasetId,row)];
    return {...row,days,status,color:days!==null&&days<=0?preferences(prefs).dueColor:stage?.color||"#315eaf",stageId:stage?.id||null,
      pauseUntil:pause?.until||"",paused:!!pause&&pause.until>today};
  }).sort((a,b)=>(a.days??Infinity)-(b.days??Infinity)||a.number-b.number||a.id.localeCompare(b.id));
}
export const noticeKey=(datasetId,row,phase)=>JSON.stringify([datasetId,row.id,row.title,row.expiresOn,phase,posterIdentity(row)]);
export function pruneSeen(seen,snapshot,prefs=DEFAULT_PREFS) {
  const result={},rows=new Map((snapshot?.cases||[]).map(row=>[row.id,row])),p=preferences(prefs);
  for(const [key,value]of Object.entries(seen||{})){
    try{
      const parts=JSON.parse(key),row=rows.get(parts[1]);
      if(!row||parts[0]!==snapshot.datasetId||parts[2]!==row.title||parts[3]!==row.expiresOn||parts.length>6||parts.length<5)continue;
      if(parts.length===6&&parts[5]!==posterIdentity(row))continue;
      const phase=parts[4]==="upcoming"?`before:${p.leadDays}`:parts[4];
      if(typeof phase!=="string"||!(/^(overdue|before:[0-9]+)(@.*)?$/).test(phase))continue;
      result[noticeKey(snapshot.datasetId,row,phase)]=value;
    }catch{}
  }
  return result;
}
export function pendingNotices(snapshot,prefs,seen={},today=localISO(),snoozes={}) {
  const p=preferences(prefs);if(!p.enabled)return [];
  const normalized=pruneSeen(seen,snapshot,p);
  return rowsFor(snapshot,today,p,snoozes).flatMap(row=>{
    const stage=stageFor(row,p);if(!stage||row.paused)return [];
    const pause=snoozes[snoozeKey(snapshot.datasetId,row)],suffix=pause?`@${pause.token}`:"";
    const key=noticeKey(snapshot.datasetId,row,stage.id+suffix);
    if(normalized[key])return [];
    const crossed=p.warnings.filter(w=>row.days<=w.days).map(w=>`before:${w.days}`);
    if(row.days<=0&&p.dueEnabled)crossed.push("overdue");
    const coveredKeys=[...new Set(crossed.flatMap(phase=>[noticeKey(snapshot.datasetId,row,phase),noticeKey(snapshot.datasetId,row,phase+suffix)]))];
    return [{key,phase:stage.phase,stageId:stage.id,days:row.days,id:row.id,coveredKeys}];
  });
}
export function deadlineSummary(snapshot,prefs,today=localISO()) {
  const p=preferences(prefs),relevant=p.enabled?rowsFor(snapshot,today,p).filter(row=>stageFor(row,p)):[];
  const overdue=relevant.filter(row=>row.days<=0).length,total=relevant.length;
  return {total,overdue,upcoming:total-overdue,text:total?String(total):"",color:overdue?"#b64138":"#e79532"};
}
export function noticeMessage(pending) {
  const total=pending.length,old=pending.filter(p=>p.phase==="overdue").length;
  if(!total)return "";
  const subject=total===1?"Ein Poster":total===2?"Zwei Poster":`${total} Poster`;
  if(old===total)return `${subject} ${total===1?"ist":"sind"} fällig.`;
  if(!old)return `${subject} ${total===1?"wird":"werden"} bald fällig.`;
  return `${subject}: ${old} ${old===1?"ist":"sind"} fällig, ${total-old} ${total-old===1?"wird":"werden"} bald fällig.`;
}
export const stale=(sync,now=Date.now())=>!!sync?.lastSuccessAt&&now-sync.lastSuccessAt>=STALE_MS;

const COLORS={"#e79532":"Orange","#b64138":"Rot","#f0c419":"Gelb","#315eaf":"Blau","#39834e":"Grün"};
export function exportSettings(input,sourceURL="") {
  const p=validatePreferences(input),lines=["F.R.A.N.K. – Erinnerungseinstellungen","Format: 1",`Benachrichtigungen: ${p.enabled?"Ein":"Aus"}`];
  for(const w of p.warnings)lines.push(`Vorwarnung: ${w.days} Tage vorher`,`Farbe: ${COLORS[w.color]||"Benutzerdefiniert"} (${w.color})`);
  lines.push(`Ab Stichtag erinnern: ${p.dueEnabled?"Ja":"Nein"}`,`Farbe am Stichtag: ${COLORS[p.dueColor]||"Benutzerdefiniert"} (${p.dueColor})`);
  if(sourceURL)lines.push(`Dateipfad: ${normalizeFileURL(sourceURL)}`);
  return lines.join("\r\n")+"\r\n";
}
export function importSettings(text) {
  if(typeof text!=="string"||text.length>131072)invalid("Bitte eine Einstellungs-TXT bis 128 KB wählen.");
  const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(lines.shift()!=="F.R.A.N.K. – Erinnerungseinstellungen")invalid("Diese TXT enthält keine F.R.A.N.K.-Einstellungen.");
  const input={warnings:[]},fields=new Set();let sourceURL="",awaitColor=null;
  const color=value=>{const m=/\((#[0-9a-f]{6})\)$/i.exec(value);if(!m)invalid("Eine Farbe in der Einstellungsdatei ist ungültig.");return m[1].toLowerCase();};
  for(const line of lines){
    const index=line.indexOf(":");if(index<0)invalid("Die Einstellungsdatei enthält eine unbekannte Zeile.");
    const key=line.slice(0,index).trim(),value=line.slice(index+1).trim();
    if(awaitColor!==null&&key!=="Farbe")invalid("Zu einem Warnzeitpunkt fehlt die Farbe.");
    if(!["Vorwarnung","Farbe"].includes(key)){if(fields.has(key))invalid(`„${key}“ ist doppelt eingetragen.`);fields.add(key);}
    switch(key){
      case "Format":if(value!=="1")invalid("Das Einstellungsformat wird nicht unterstützt.");break;
      case "Benachrichtigungen":if(!["Ein","Aus"].includes(value))invalid("Der Benachrichtigungszustand ist ungültig.");input.enabled=value==="Ein";break;
      case "Vorwarnung":{const m=/^(\d{1,3}) Tage vorher$/.exec(value);if(!m)invalid("Ein Warnzeitpunkt ist ungültig.");input.warnings.push({days:Number(m[1]),color:""});awaitColor=input.warnings.length-1;break;}
      case "Farbe":if(awaitColor===null)invalid("Eine Farbe hat keinen Warnzeitpunkt.");input.warnings[awaitColor].color=color(value);awaitColor=null;break;
      case "Ab Stichtag erinnern":if(!["Ja","Nein"].includes(value))invalid("Die Stichtagsoption ist ungültig.");input.dueEnabled=value==="Ja";break;
      case "Farbe am Stichtag":input.dueColor=color(value);break;
      case "Dateipfad":sourceURL=normalizeFileURL(value);break;
      default:invalid(`Unbekannte Einstellung „${key}“.`);
    }
  }
  if(awaitColor!==null||!fields.has("Format"))invalid("Die Einstellungsdatei ist unvollständig.");
  return {preferences:validatePreferences(input),sourceURL};
}
