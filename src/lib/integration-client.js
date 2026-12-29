// Panggilan ke konektor server dan penarikan resi otomatis saat Receiving dibuka.
import {planResiImport,applyResiSnapshot,mrpUpdates,applyMrpNumbers,planMasterSkuSync,applyMasterSkuSync} from './integration.js';
export async function integrationApi(path,body){
 const r=await fetch('/api/integrations/'+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 if(r.status===401){location.assign('/login');throw Error('Sesi berakhir. Masuk kembali.')}
 const json=await r.json();if(!r.ok)throw Error(json.error||'Koneksi belum berhasil.');return json;
}
// null = konektor belum diaktifkan (tidak ada yang perlu ditampilkan).
export async function pullResi({s,act,user,api=integrationApi}){
 const config=await api('status');if(!config.enabled||!config.miniErp)return null;
 let state=s;
 if(config.masterSku){
  const snapshot=await api('master-sku'),plan=planMasterSkuSync(state,snapshot);
  if(plan.added.length||plan.updated.length){const next=await act(d=>{applyMasterSkuSync(d,snapshot,user)});if(!next)throw Error('Gagal menerapkan Master SKU dari Mini ERP.');state=next}
 }
 const snapshot=await api('resi'),plan=planResiImport(state,snapshot);
 if(plan.rows.length){const ok=await act(d=>applyResiSnapshot(d,snapshot,user),`${plan.groups.length} resi baru dari Mini ERP`);if(!ok)throw Error('Gagal menyimpan resi dari Mini ERP.')}
 else if(mrpUpdates(state,snapshot).length){const ok=await act(d=>{applyMrpNumbers(d,snapshot)});if(!ok)throw Error('Gagal menyimpan No MRP dari Mini ERP.')}
 return {imported:plan.groups.length,rejected:plan.rejected,errors:plan.errors};
}
