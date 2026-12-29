import React,{useState} from 'react';
import {Video,Trash2} from 'lucide-react';
import {Button,Modal,Field,Select,Notice} from '../ui.jsx';
import {addFoundItem,addKoliEvidence,removeKoliEvidence} from '../lib/phase1.js';
import {saveAttachment} from '../lib/attachments.js';
import {AttachmentButton} from './SuratJalanUpload.jsx';
import {norm} from '../lib/data.js';

const MAX_MB=50;
async function storeVideo(file){
 if(!file.type.startsWith('video/'))throw Error('Bukti harus berupa file video.');
 if(file.size>MAX_MB*1024*1024)throw Error(`Video maksimal ${MAX_MB} MB. Rekam lebih singkat atau turunkan resolusinya.`);
 return saveAttachment(file);
}
export const evidenceFor=(koli,sku,po)=>(koli?.evidence||[]).filter(e=>e.sku===sku&&e.poNumber===po);

export function EvidenceList({items,notify,onRemove}){
 return items.map(e=><div className="evidence-item" key={e.id}><AttachmentButton attachment={e} notify={notify} label={e.name}/>{onRemove&&<button type="button" className="text-button evidence-remove" aria-label={`Hapus video ${e.name}`} onClick={()=>onRemove(e)}><Trash2 size={15}/></button>}</div>);
}

export function EvidenceCell({koli,line,act,user,editable,notify}){
 const [busy,setBusy]=useState(false),items=evidenceFor(koli,line.sku,line.poNumber);
 async function upload(input){
  const file=input.files?.[0];input.value='';if(!file)return;setBusy(true);
  try{const video=await storeVideo(file);await act(d=>addKoliEvidence(d,koli.koliNo,line.sku,line.poNumber,video,user),`Bukti video ${line.sku} tersimpan`)}
  catch(e){notify(e.message,'error')}finally{setBusy(false)}
 }
 const remove=e=>{if(window.confirm(`Hapus video ${e.name}?`))act(d=>removeKoliEvidence(d,koli.koliNo,e.id,user),'Video dihapus')};
 return <div className="evidence-cell"><EvidenceList items={items} notify={notify} onRemove={editable?remove:null}/>
  {editable&&line.discrepancy&&<label className={`btn secondary evidence-upload ${busy?'disabled':''}`}><Video size={16}/>{busy?'Menyimpan…':items.length?'Tambah video':'Unggah video'}<input type="file" accept="video/*" disabled={busy} aria-label={`Unggah video ${line.sku}`} onChange={e=>upload(e.target)}/></label>}

 </div>;
}

export function FoundItemModal({s,koli,act,user,cartNo,notify,onClose}){
 const pos=[...new Set(koli.expectedItems.map(l=>l.poNumber))];
 const [sku,setSku]=useState(''),[po,setPo]=useState(pos[0]||''),[amount,setAmount]=useState(1),[condition,setCondition]=useState('GOOD'),[file,setFile]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const item=s.items.find(i=>i.sku===norm(sku)),listed=koli.expectedItems.some(l=>l.sku===norm(sku)&&l.poNumber===po);
 async function save(e){
  e.preventDefault();setError('');setBusy(true);
  try{
   if(!file)throw Error('Unggah video bukti item temuan.');
   if(!item)throw Error('SKU tidak dikenal dalam Master SKU.');
   const video=await storeVideo(file);
   if(await act(d=>addFoundItem(d,koli.koliNo,{sku,poNumber:po,qty:amount,condition,video},user,cartNo),`Item temuan ${norm(sku)} dicatat`))onClose();
  }catch(e){setError(e.message);notify(e.message,'error')}finally{setBusy(false)}
 }
 return <Modal title="Tambah item temuan" subtitle={`Barang di luar daftar koli ${koli.vendorKoliNo||koli.koliNo}`} onClose={onClose}><form className="form-pad found-form" onSubmit={save}>
  <Field label="SKU" value={sku} required autoComplete="off" list="found-sku-list" placeholder="Contoh A08-106A415" onChange={e=>setSku(e.target.value)}/>
  <datalist id="found-sku-list">{s.items.filter(i=>i.active).map(i=><option key={i.sku} value={i.sku}>{i.itemName}</option>)}</datalist>
  {item&&<p className="muted">{item.itemName}</p>}
  {listed&&<Notice>SKU ini ada di daftar koli. Isi jumlahnya langsung di tabel.</Notice>}
  {pos.length>1&&<Field label="PO / referensi"><Select value={po} onChange={e=>setPo(e.target.value)}>{pos.map(p=><option key={p}>{p}</option>)}</Select></Field>}
  <Field label="Qty ditemukan" type="number" min="1" step="1" required value={amount} onChange={e=>setAmount(e.target.value)}/>
  <Field label="Kondisi"><Select value={condition} onChange={e=>setCondition(e.target.value)}><option value="GOOD">Baik</option><option value="DAMAGED">Rusak</option><option value="REJECT">Reject</option></Select></Field>
  <Field label={`Video bukti (wajib, maks. ${MAX_MB} MB)`}><input type="file" accept="video/*" required onChange={e=>setFile(e.target.files?.[0]||null)}/></Field>
  {error&&<Notice tone="red">{error}</Notice>}
  <div className="modal-actions"><Button variant="secondary" type="button" disabled={busy} onClick={onClose}>Batal</Button><Button type="submit" disabled={busy||listed}>{busy?'Menyimpan…':'Simpan item'}</Button></div>
 </form></Modal>;
}
