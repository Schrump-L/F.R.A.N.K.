/* Browser-API-Testadapter; keine echte Browserinstallation. */
import {data,documentFor} from "./fixtures.mjs";
const localTime=(day=19)=>new Date(2026,10,day,10,0,0).getTime();
const SOURCE="file:///Z:/Marketing/Poster%20Tracker.html";
let sequence=0;
const event=()=>({listeners:[],addListener(fn){this.listeners.push(fn);},emit(...args){for(const fn of this.listeners)fn(...args);}});
export async function setup(t,initial={}) {
 const originalChrome=globalThis.chrome,originalFetch=globalThis.fetch,originalNow=Date.now;
 let clock=localTime(), store=structuredClone(initial), supply=()=>new Response(documentFor(data()));
 const calls={fetch:[],notices:[],cleared:[],tabs:[],popups:0,windows:[],focused:[]};const notices=new Map(), alarms=new Map(), badge={text:"",background:null,foreground:null};
 let fileAllowed=true, hostAllowed=true, notificationAllowed=true, notificationFails=false, popupFails=false;
 const windows=new Map(),session={};
 const api={
  runtime:{id:"test-id",getURL:path=>`chrome-extension://test-id/${path}`,lastError:null,onMessage:event(),onStartup:event(),onInstalled:event(),sendMessage:async()=>{}},
  storage:{session:{get:async()=>({...session}),set:async patch=>Object.assign(session,patch)},local:{get:async()=>structuredClone(store),set:async patch=>{Object.assign(store,structuredClone(patch));},setAccessLevel:async()=>{}}},
  extension:{isAllowedFileSchemeAccess:callback=>callback(fileAllowed)},
  permissions:{contains:async()=>hostAllowed,onRemoved:event()},
  notifications:{getPermissionLevel:async()=>notificationAllowed?"granted":"denied",
   create:async(id,options)=>{if(notificationFails)throw new Error("notification unavailable");calls.notices.push({id,options:structuredClone(options)});notices.set(id,options);return id;},
   clear:async id=>{calls.cleared.push(id);return notices.delete(id);},onClicked:event(),onButtonClicked:event()},
  alarms:{get:async name=>alarms.get(name),create:async(name,options)=>{alarms.set(name,{name,scheduledTime:options.when});},clear:async name=>alarms.delete(name),onAlarm:event()},
  windows:{create:async options=>{const w={id:1+windows.size,tabs:[{url:options.url}]};windows.set(w.id,w);calls.windows.push(options);return w;},get:async id=>{if(!windows.has(id))throw Error("closed");return windows.get(id);},update:async(id,options)=>{calls.focused.push({id,options});}},
  action:{onClicked:event(),setBadgeText:async value=>{badge.text=value.text;},setBadgeBackgroundColor:async value=>{badge.background=value.color;},setBadgeTextColor:async value=>{badge.foreground=value.color;},openPopup:async()=>{calls.popups++;if(popupFails)throw new Error("no active window");}},
  tabs:{create:async options=>{calls.tabs.push(options);}}
 };
 globalThis.chrome=api;Date.now=()=>clock;
 globalThis.fetch=async(url,options)=>{calls.fetch.push({url,options});return supply(url,options);};
 const boot=async()=>{
  for(const group of [api.runtime,api.permissions,api.notifications,api.alarms,api.action])for(const value of Object.values(group))if(value?.listeners)value.listeners.length=0;
  const mod=await import(`../background.js?test=${++sequence}`);await mod.serial(async()=>{});return mod;
 };
 let mod=await boot();
 t.after(async()=>{await mod.serial(async()=>{});globalThis.chrome=originalChrome;globalThis.fetch=originalFetch;Date.now=originalNow;});
 const sender={id:api.runtime.id,url:api.runtime.getURL("popup.html")};
 return {api,calls,notices,alarms,sender,badge:()=>structuredClone(badge),get mod(){return mod;},state:()=>structuredClone(store),
  setClock:value=>{clock=value;},patch:value=>Object.assign(store,structuredClone(value)),
  setSupply:fn=>{supply=fn;},permissions:({file=true,host=true,notifications=true,failNotice=false,failPopup=false}={})=>{
   fileAllowed=file;hostAllowed=host;notificationAllowed=notifications;notificationFails=failNotice;popupFails=failPopup;
  },flush:async()=>{await mod.serial(async()=>{});},reboot:async()=>{mod=await boot();},
  message:message=>mod.handleMessage(message,sender)};
}
