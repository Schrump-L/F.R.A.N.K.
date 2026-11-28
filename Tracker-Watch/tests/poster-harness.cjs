/* Testadapter: Originalskript im Node-VM; DOM und Dateidialoge sind simuliert. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(process.env.POSTER_TRACKER_HTML,'utf8');
const script=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].at(-1)[1];
new vm.Script(script);
const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'poster-dom-fixture.json')));
const passed=[];let api;
class FixedDate extends Date{constructor(...args){super(...(args.length?args:['2026-11-19T11:30:00Z']))}static now(){return new Date('2026-11-19T11:30:00Z').getTime()}}
function environment(options={}){
 const nodes=new Map(),timers=new Map(),events=new Map(),storage=new Map(),downloads=[],confirmations=[];let tick=1,confirmValue=true;
 const doc={activeElement:null,hidden:false,documentElement:{outerHTML:html.replace(/^<!doctype[^>]*>\s*/i,'')},addEventListener:(n,cb)=>{if(!events.has(n))events.set(n,[]);events.get(n).push(cb)}};
 class Element{
  constructor(tag,attrs={}){this.tagName=tag.toUpperCase();this.attrs=attrs;this.id=attrs.id||'';this.value=attrs.value||'';this.hidden='hidden'in attrs;this.open=false;this.disabled='disabled'in attrs;this.required='required'in attrs;this.checked=false;this.style={};this.children=[];this.dataset={};this.handlers=new Map();this.textContent='';this.className=attrs.class||'';this.min=attrs.min||'';this.max=attrs.max||'';this.type=attrs.type||'';this._custom='';this._html='';this.scrollLeft=0;this.scrollTop=0;this.clientWidth=900;this.clientHeight=320;this.offsetWidth=390;this.offsetHeight=270;
   for(const [key,value]of Object.entries(attrs))if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=value;
   this.classList={add:c=>{this.className+=' '+c},remove:c=>{this.className=this.className.split(/\s+/).filter(x=>x!==c).join(' ')},toggle:(c,on)=>{const set=new Set(this.className.split(/\s+/));if(on)set.add(c);else set.delete(c);this.className=[...set].join(' ')}};
  }
  set innerHTML(text){this._html=text;this.children=[];for(const m of text.matchAll(/<([a-z]+)\b([^>]*\b(?:id|data-[a-z-]+)="[^"]*"[^>]*)>/g)){const a={};for(const x of m[2].matchAll(/([\w-]+)="([^"]*)"/g))a[x[1]]=x[2];const n=new Element(m[1],a);n.parent=this;this.children.push(n);if(n.id)nodes.set(n.id,n)}}
  get innerHTML(){return this._html}
  setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=String(v)}
  addEventListener(name,cb){if(!this.handlers.has(name))this.handlers.set(name,[]);this.handlers.get(name).push(cb)}
  async emit(name,extra={}){const event={target:this,currentTarget:this,button:0,clientX:0,clientY:0,pointerId:1,preventDefault(){this.prevented=true},stopPropagation(){this.stopped=true},...extra};for(const cb of this.handlers.get(name)||[])await cb.call(this,event);return event}
  click(){if(this.disabled)return;return this.emit('click',{detail:0})}
  querySelectorAll(selector){return this.children.filter(n=>matches(n,selector))}
  querySelector(selector){return this.querySelectorAll(selector)[0]||null}
  replaceChildren(...items){this.children=[];for(const n of items)this.appendChild(n)}
  append(...items){for(const n of items)this.appendChild(n)}
  appendChild(n){n.parent=this;this.children.push(n);return n}
  closest(selector){for(let n=this;n;n=n.parent)if(matches(n,selector))return n;return null}
  focus(){doc.activeElement=this}select(){}scrollIntoView(){}remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this)}
  setCustomValidity(text){this._custom=text}
  get validity(){let good=!this._custom&&(!this.required||!!this.value.trim());if(this.type==='date'&&this.value)good=good&&api.validDate(this.value)&&(!this.min||this.value>=this.min)&&(!this.max||this.value<=this.max);if(this.type==='number')good=good&&Number(this.value)>=Number(this.min)&&Number(this.value)<=Number(this.max);return {valid:good}}
  reportValidity(){return this.validity.valid}
  showModal(){this.open=true}close(){this.open=false;this.emit('close')}

  get scrollWidth(){return this.id==='planViewport'?Math.max(this.clientWidth||900,(parseFloat(nodes.get('planStage')?.style.width)||0)+28):this.clientWidth||900}
  get scrollHeight(){return this.id==='planViewport'?Math.max(this.clientHeight||320,(parseFloat(nodes.get('planStage')?.style.height)||0)+28):this.clientHeight||320}
  get scrollLeft(){return Math.min(this._sx||0,Math.max(0,this.scrollWidth-(this.clientWidth||900)))}
  set scrollLeft(v){this._sx=Math.max(0,Number(v)||0)}
  get scrollTop(){return Math.min(this._sy||0,Math.max(0,this.scrollHeight-(this.clientHeight||320)))}
  set scrollTop(v){this._sy=Math.max(0,Number(v)||0)}
  getBoundingClientRect(){
   let left=parseFloat(this.style.left)||20,top=parseFloat(this.style.top)||80,width=parseFloat(this.style.width)||this.offsetWidth,height=parseFloat(this.style.height)||this.offsetHeight;
   if(this.id==='planViewport'){left=100;top=100;width=this.clientWidth;height=this.clientHeight}
   if(this.id==='planStage'){const v=nodes.get('planViewport'),r=v.getBoundingClientRect();left=r.left+14-v.scrollLeft;top=r.top+14-v.scrollTop}
   if(this.id==='planCanvas'){const r=nodes.get('planStage').getBoundingClientRect();left=r.left+(parseFloat(this.style.left)||0);top=r.top+(parseFloat(this.style.top)||0)}
   return {left,top,width,height,right:left+width,bottom:top+height};
  }
  setPointerCapture(id){if(!this.captures)this.captures=new Set();this.captures.add(id)}
  hasPointerCapture(id){return !!this.captures?.has(id)}
  releasePointerCapture(id){this.captures?.delete(id)}

 }
 function matches(n,s){if(s.includes(','))return s.split(',').some(x=>matches(n,x));if(s.startsWith('#'))return n.id===s.slice(1);if(s==='button:not(.pin)')return n.tagName==='BUTTON'&&!n.className.split(' ').includes('pin');if(s.startsWith('.'))return n.className.split(/\s+/).includes(s.slice(1));if(s.startsWith('[')){const key=s.slice(1,-1);return key.startsWith('data-')?key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())in n.dataset:key in n.attrs}if(s.startsWith('dialog'))return n.tagName==='DIALOG'&&(!s.includes('[open]')||n.open)&&(!s.includes(':not(#saveDialog)')||n.id!=='saveDialog');return n.tagName===s.toUpperCase()}
 for(const row of fixture){const n=new Element(row.tag,row.attrs);n.textContent=row.text;nodes.set(n.id,n)}
 for(const row of fixture)if(row.parent)nodes.get(row.attrs.id).parent=nodes.get(row.parent);
 if(Object.hasOwn(options,"embeddedText")){if(options.embeddedText===null)nodes.delete("app-state");else nodes.get("app-state").textContent=options.embeddedText;}
 doc.getElementById=id=>nodes.get(id)||null;doc.querySelectorAll=s=>[...nodes.values()].filter(n=>matches(n,s));doc.querySelector=s=>doc.querySelectorAll(s)[0]||null;doc.createElement=tag=>new Element(tag);doc.body=new Element('body');
 const win={isSecureContext:true,innerWidth:1200,innerHeight:800,addEventListener:(n,cb)=>{if(!events.has(n))events.set(n,[]);events.get(n).push(cb)},matchMedia:()=>({matches:false}),showSaveFilePicker:async()=>{throw Error('No picker configured')},showOpenFilePicker:async()=>{throw Error('No picker configured')},print:()=>{win.printCalls++;for(const cb of events.get('beforeprint')||[])cb();win.printed=nodes.get('planPrintSheet').innerHTML;for(const cb of events.get('afterprint')||[])cb()},printCalls:0};

 class Parser{parseFromString(text){const updates=new Map();return {
  getElementById:id=>({set textContent(v){updates.set(id,v)}}),
  documentElement:{get outerHTML(){let result=text;for(const [id,value]of updates){const start=result.indexOf('<script id="'+id+'"'),content=result.indexOf('>',start)+1,end=result.indexOf('</script>',content);if(start<0||end<0)throw Error('Missing script '+id);result=result.slice(0,content)+value+result.slice(end)}return result.replace('<!doctype html>','')}}
 }}}

 const sandbox={console,Date:FixedDate,Math,Number,String,Boolean,Array,Object,Set,Map,JSON,RegExp,Intl,Promise,Uint8Array,TextEncoder,crypto:webcrypto,Blob,DOMParser:Parser,document:doc,window:win,location:{href:'file:///Poster%20Tracker.html'},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},setTimeout:(cb,ms)=>{const id=tick++;timers.set(id,{cb,ms});return id},clearTimeout:id=>timers.delete(id),setInterval:()=>1,requestAnimationFrame:cb=>queueMicrotask(cb),ResizeObserver:class{constructor(cb){this.cb=cb}observe(){}},URL:{createObjectURL:blob=>{downloads.push(blob);return 'blob:test'},revokeObjectURL(){}},Image:class{set src(value){queueMicrotask(()=>{if(value)this.onload();else this.onerror()})}},confirm:message=>{confirmations.push(message);return confirmValue}};
 sandbox.getComputedStyle=()=>({paddingLeft:'14',paddingRight:'14',paddingTop:'14',paddingBottom:'14'});
 const context=vm.createContext(sandbox);
 const exposed=[
 'globalThis.__api={',
 'get data(){return data},get pinContext(){return pinContext},get revision(){return data.revision},get saving(){return savingFile},get fileRevision(){return fileRevision},get saveError(){return saveError},',
 'setData(s){clearTimeout(autoSaveTimer);cancelMapGesture();planViews.clear();data=validateState(s);fileRevision=data.revision;editing=false;pinContext=null;selectedPinId=null;saveHandle=null;knownFile=null;saveError="";showHistory=false;overviewScope=null;overviewActive=false;loadingTarget=false;protectedImportSource=null;render()},',
 'setToday(t){TODAY=t},setEditing(v){editing=v;render()},setHistory(v){showHistory=v;renderOverviewTable();renderSchedule()},',
 'setTarget(h,stamp,revision){saveHandle=h;knownFile=stamp;fileRevision=revision;loadingTarget=false;saveError="";renderSaveState()},',
 'get overviewActive(){return overviewActive},overviewData,overviewArea,viewPin,editorInView,choosePlacement,showMapPinMenu,zoomStep,mapPointerDown,mapPointerMove,mapPointerEnd,mapWheel,mapZoomAt,mapSetScroll,panPlan,cancelMapGesture,readerData,removeCase,removeArea,openArea,activeAreas,storedPins,allPins,isActivePin,validDate,addDays,dayDiff,formatDate,validateState,readStateFromText,createPin,openPin,applyPinAction,cancelPinEditor,commitPinEditor,closePinEditor,editorDirty,correctPoster,replacePoster,pinStatus,remindersFor,scheduleEntries,overviewEntries,buildHistoryCSV,csvCell,',
 'beginPinEdit,renderPinEditor,renderPlan,render,renderSaveState,saveFile,importDataFromFile,openExistingFile,exportFile,exportHistory,buildSnapshot,textHash,fileStamp,fileHasChanged,persist,scheduleAutoSave,refreshDay,switchArea,planView,zoomTo,fitPlan,preparePlanPrint,printPlan,toggleHelp,constrainHelp',
 '};'].join('\n');
 vm.runInContext(script.replace(/\}\)\(\);\s*$/,exposed+'\n})();'),context);api=context.__api;
 return {api,nodes,window:win,storage,downloads,timers,context,events,confirmations,setConfirm:v=>{confirmValue=v},async flush(){for(let i=0;i<4;i++)await new Promise(r=>setImmediate(r));const limit=Date.now()+3000;while(api?.saving&&Date.now()<limit)await new Promise(r=>setTimeout(r,2));if(api?.saving)throw Error("Save test timed out")},async runTimers(ms){for(const [id,t]of [...timers])if(t.ms===ms){timers.delete(id);await t.cb()}await this.flush()}};
}
const clone=o=>JSON.parse(JSON.stringify(o));
const poster=(title,expiresOn='')=>({title,expiresOn});
const pin=(id,number,title,date='')=>({id,number,name:'Standort',x:.5,y:.5,current:title?poster(title,date):null,history:[]});
function state(){return {schema:2,id:'test-state',revision:0,updatedAt:0,nextNumber:3,demo:false,settings:{leadDays:3,autoSave:false},activeAreaId:'a',areas:[{id:'a',name:'Foyer',image:'data:image/png;base64,aGVsbG8=',imageWidth:1200,imageHeight:740,pins:[pin('p1',1,'Mario Barth','2027-07-14'),pin('p2',2,'Dieter Nuhr','2027-07-20')]},{id:'b',name:'Nord',image:'',imageWidth:800,imageHeight:1200,pins:[]}]}}
function fileHandle(initial,name='Poster Tracker.html'){
 let text=initial,modified=1,writes=0,permission='granted',fail=false;
 const h={kind:'file',name,async queryPermission(){return permission},async requestPermission(){return permission},async getFile(){return {name,lastModified:modified,size:Buffer.byteLength(text),text:async()=>text}},async isSameEntry(other){return other===h},async createWritable(){if(fail)throw Error('Schreibfehler');let pending='';return {async write(value){pending=value},async close(){text=pending;modified++;writes++},async abort(){}}},get text(){return text},get writes(){return writes},external(value,sameStamp=false){text=value;if(!sameStamp)modified++},setPermission(value){permission=value},setFail(value){fail=value}};return h;
}
const asHTML=s=>'<html><script id="app-state" type="application/json">'+JSON.stringify(s).replace(/</g,'\\u003c')+'</script><script>globalThis.importExecuted=true</script></html>';

module.exports={environment,fileHandle,state,asHTML};
