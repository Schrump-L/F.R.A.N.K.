/* Konzeption und Entwicklung: Linus Terbeck */
import {WatchError} from "./core.mjs";
const DATABASE="tracker-watch-selected-file", STORE="handles";
function openDatabase() {
  return new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB) {reject(new WatchError("permission","Die Dateiauswahl kann hier nicht dauerhaft gespeichert werden. Bitte den Dateipfad verwenden."));return;}
    const request=indexedDB.open(DATABASE,1);
    let blocked=false;
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE);};
    request.onsuccess=()=>{if(blocked)request.result.close();else resolve(request.result);};
    request.onerror=()=>reject(new WatchError("permission","Der gespeicherte Dateizugriff konnte nicht geladen werden."));
    request.onblocked=()=>{blocked=true;reject(new WatchError("permission","Der Dateispeicher ist gerade blockiert. Bitte die Erweiterungsübersicht erneut öffnen."));};
  });
}
async function operate(mode,key,value) {
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    let result;
    const tx=db.transaction(STORE,mode==="get"?"readonly":"readwrite"),store=tx.objectStore(STORE);
    const req=mode==="get"?store.get(key):mode==="delete"?store.delete(key):store.put(value,key);
    req.onsuccess=()=>{result=req.result;};
    tx.oncomplete=()=>{db.close();resolve(result);};
    tx.onerror=tx.onabort=()=>{db.close();reject(new WatchError("permission","Der Dateizugriff konnte nicht gespeichert werden."));};
  });
}
export function validHandleKey(key) {return typeof key==="string" && /^[a-zA-Z0-9-]{1,80}$/.test(key);}
export async function getSourceHandle(key) {
  if(!validHandleKey(key))throw new WatchError("invalid","Der gespeicherte Dateiverweis ist ungültig.");
  const handle=await operate("get",key);
  if(!handle || handle.kind!=="file" || typeof handle.getFile!=="function")throw new WatchError("permission","Die Dateiauswahl ist nicht mehr verfügbar. Bitte die Datei erneut auswählen.");
  return handle;
}
export async function saveSourceHandle(handle) {
  if(!handle || handle.kind!=="file" || typeof handle.getFile!=="function")throw new WatchError("invalid","Bitte eine einzelne HTML-Datei auswählen.");
  const key=crypto.randomUUID();await operate("put",key,handle);return key;
}
export async function deleteSourceHandle(key) {if(validHandleKey(key))await operate("delete",key);}
