// Store large multi-year snapshots in the browser. Existing small reports still open from localStorage.
let database
function openDB(){
  if(!database)database=new Promise((resolve,reject)=>{
    const req=indexedDB.open('alcircle-audience-reports',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('snapshots')
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
    req.onblocked=()=>reject(Error('Report database is busy.'))
  })
  return database
}
async function transact(key,value,read=false){
  const db=await openDB()
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('snapshots',read?'readonly':'readwrite'),store=tx.objectStore('snapshots')
    const request=read?store.get(key):value==null?store.delete(key):store.put(value,key)
    tx.oncomplete=()=>resolve(request.result)
    tx.onabort=tx.onerror=()=>reject(tx.error)
  })
}
export async function readReport(key){
  let old
  try{old=JSON.parse(localStorage.getItem(key))}catch{}
  try{
    const current=await transact(key,null,true)
    return current&&(current.savedAt||0)>=(old?.savedAt||0)?current:old
  }catch{return old}
}
let queue=Promise.resolve()
export function saveReport(key,snapshot){
  const record=snapshot&&{...snapshot,savedAt:Date.now()}
  queue=queue.catch(()=>{}).then(async()=>{
    try{
      await transact(key,record)
      try{localStorage.removeItem(key)}catch{}
    }catch(e){
      if(!record){localStorage.removeItem(key);if(database&&await database.catch(()=>null))throw e}
      else localStorage.setItem(key,JSON.stringify(record))
    }
  })
  return queue
}
