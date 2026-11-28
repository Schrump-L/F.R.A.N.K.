// Minimal asynchronous IDB test adapter. It does not prove native handle serialization.
export function fakeIndexedDB() {
  const databases=new Map();
  return {open(name) {
    const request={};
    queueMicrotask(()=>{
      const isNew=!databases.has(name);
      if(isNew)databases.set(name,new Map());
      const stores=databases.get(name);
      request.result={objectStoreNames:{contains:key=>stores.has(key)},createObjectStore:key=>stores.set(key,new Map()),close(){},
        transaction(storeName) {
          const tx={};tx.objectStore=()=>({
            get:key=>operation(()=>stores.get(storeName).get(key)),
            put:(value,key)=>operation(()=>stores.get(storeName).set(key,value)),
            delete:key=>operation(()=>stores.get(storeName).delete(key))
          });
          function operation(fn) {
            const req={};queueMicrotask(()=>{try{req.result=fn();req.onsuccess?.();queueMicrotask(()=>tx.oncomplete?.());}catch(error){req.error=error;req.onerror?.();tx.onerror?.();}});return req;
          }
          return tx;
        }
      };
      if(isNew)request.onupgradeneeded?.();request.onsuccess?.();
    });return request;
  }};
}
