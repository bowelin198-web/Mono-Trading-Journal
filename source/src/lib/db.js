let connection
function db() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const req = indexedDB.open("mono-journal-private-v1",1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore("profiles")
      req.result.createObjectStore("images")
    }
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
  })
  return connection
}
export async function read(store, key) {
  const database = await db()
  return new Promise((resolve, reject) => {
    const table = database.transaction(store).objectStore(store)
    const request = key == null ? table.count() : table.get(key)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// All crypto finishes before the transaction begins. A stale tab cannot overwrite a newer revision.
export async function commit(id, expected, record, inserts=[], removals=[], replace=false) {
  const database = await db()
  return new Promise((resolve,reject) => {
    const tx = database.transaction(["profiles","images"],"readwrite")
    let conflict=false
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject(conflict ? new Error("其他页面已修改记录，请刷新并重新登录") :
      tx.error?.name==="QuotaExceededError" ? new Error("本机存储空间不足，请导出备份并释放空间") : tx.error || Error("保存失败"))
    const profiles=tx.objectStore("profiles"), images=tx.objectStore("images")
    const check=profiles.get(id)
    check.onsuccess=()=>{
      if (check.result?.version!==expected) {conflict=true; tx.abort(); return}
      if(replace) images.delete(IDBKeyRange.bound(id+":", id+":\uffff"))
      else for(const name of removals) images.delete(id+":"+name)
      for(const [name, bytes] of inserts) images.put(bytes,id+":"+name)
      profiles.put(record,id)
    }
  })
}
