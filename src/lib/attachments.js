// Lampiran resi (foto/PDF) disimpan di database terpisah agar data utama WMS tetap ringan.
let dbPromise;
const open=()=>dbPromise??=new Promise((resolve,reject)=>{const r=indexedDB.open('wms38-attachments',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>{dbPromise=null;reject(r.error)}});
async function run(mode,fn){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction('files',mode),r=fn(tx.objectStore('files'));tx.oncomplete=()=>resolve(r.result);tx.onabort=tx.onerror=()=>reject(tx.error||Error('Lampiran gagal disimpan'))})}
export async function saveAttachment(file){
 const id=Date.now().toString(36)+Math.random().toString(36).slice(2,8);
 await run('readwrite',store=>store.put(file,id));
 return {id,name:file.name,type:file.type,size:file.size};
}
export const readAttachment=id=>run('readonly',store=>store.get(id));
export async function clearAttachments(){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').clear();tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(tx.error||Error('Lampiran belum terhapus'))})}
