import React,{useState,useDeferredValue,useMemo} from 'react';
import {Download,Upload,Check,Plus,ArrowRight,Trash2} from 'lucide-react';
import {Button,Panel,Table,Field,Select,Modal,Notice,num} from '../ui.jsx';
import {parseSoq,saveManualAllocation,addStore,addSoqLine,SOQ_COLUMNS} from '../lib/manual-allocation.js';
import {sheetTemplate} from '../lib/surat-jalan.js';
import {readUpload,download} from '../lib/files.js';
import {available} from '../lib/data.js';

// Popup tambah item: cari, pilih, lalu isi jumlah.
function AddItem({s,onAdd,onClose}){
 const [text,setText]=useState(''),[sku,setSku]=useState(''),[qty,setQty]=useState(''),[error,setError]=useState('');
 const query=useDeferredValue(text).trim().toUpperCase();
 const options=useMemo(()=>{const words=query.split(/\s+/).filter(Boolean),stocked=new Set(s.stock.filter(r=>r.qty>0).map(r=>r.sku)),ready=[],empty=[];for(const i of s.items){if(!i.active)continue;const hay=`${i.itemName} ${i.sku}`.toUpperCase();if(!words.every(w=>hay.includes(w)))continue;const list=stocked.has(i.sku)?ready:empty;if(list.length<30)list.push(i)}return [...ready,...empty].slice(0,30)},[s.items,s.stock,query]);
 const item=s.items.find(i=>i.sku===sku),stock=item?available(s,sku):0;
 function submit(event){event.preventDefault();try{onAdd(sku,qty)}catch(e){setError(e.message)}}
 return <Modal title="Tambah item" onClose={onClose}><form onSubmit={submit}>
  <Field label="Cari item" value={text} autoFocus placeholder="Ketik nama item atau SKU" onChange={e=>setText(e.target.value)}/>
  <div className="rack-options add-item-options">{options.map(i=><button type="button" key={i.sku} className={i.sku===sku?'selected':''} aria-pressed={i.sku===sku} onClick={()=>{setSku(i.sku);setError('')}}><strong>{i.itemName}</strong><span>{i.sku} · stok {num(available(s,i.sku))}</span></button>)}{!options.length&&<p>Item tidak ditemukan</p>}</div>
  {item&&<p className="add-item-picked">Dipilih: <strong>{item.itemName}</strong> · stok DC {num(stock)} pcs</p>}
  <Field label="Jumlah (pcs)" type="number" min="1" max={stock||undefined} step="1" required value={qty} onChange={e=>{setQty(e.target.value);setError('')}}/>
  {error&&<Notice tone="red">{error}</Notice>}
  <div className="modal-actions"><Button variant="secondary" type="button" onClick={onClose}>Batal</Button><Button type="submit" icon={Plus} disabled={!item}>Tambahkan</Button></div>
 </form></Modal>;
}

export default function ManualAllocation({s,act,notify,user,navigate}){
 const [storeId,setStoreId]=useState(''),[sheet,setSheet]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[modal,setModal]=useState(null),[name,setName]=useState(''),[done,setDone]=useState('');
 const stores=s.stores.filter(st=>st.active&&!st.isDC),store=stores.find(st=>st.storeId===storeId);
 const lines=sheet?.lines||[],valid=lines.filter(l=>!l.error),total=valid.reduce((n,l)=>n+(Number(l.qty)||0),0),soq=valid.reduce((n,l)=>n+l.soq,0),over=valid.filter(l=>Number(l.qty)>l.stock).length,short=valid.filter(l=>l.soq>l.stock).length,errors=lines.length-valid.length;
 const reset=()=>{setSheet(null);setError('');setDone('')};
 function template(){const d=new Date(),today=[String(d.getDate()).padStart(2,'0'),String(d.getMonth()+1).padStart(2,'0'),d.getFullYear()];download(`SOQ ${store.storeName} ${today[2]}.${today[1]}.${today[0]}.xlsx`,sheetTemplate(`SOQ ${store.storeName}`,SOQ_COLUMNS,[18,30,42,12,24]),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
 async function upload(event){const file=event.target.files[0];event.target.value='';if(!file)return;reset();setBusy(true);try{const parsed=await readUpload(file,rows=>parseSoq(rows,s));setSheet({...parsed,filename:file.name})}catch(e){setError(e.message)}finally{setBusy(false)}}
 const addItem=(sku,qty)=>{const next=addSoqLine(s,lines,sku,qty);setSheet(current=>({period:'',filename:'',...current,lines:next}));setDone('');setModal(null)};
 const removeLine=id=>setSheet(current=>({...current,lines:current.lines.filter(x=>x.id!==id)}));
 async function confirm(){setBusy(true);let id;const ok=await act(d=>{id=saveManualAllocation(d,{storeId,period:sheet.period,lines,filename:sheet.filename},user)},'Alokasi dikonfirmasi; stok direservasi dan picking list dibuat.');setBusy(false);setModal(null);if(ok){setSheet(null);setDone(id)}}
 async function createStore(event){event.preventDefault();let id;const ok=await act(d=>{id=addStore(d,name)},'Cabang ditambahkan');if(ok){setStoreId(id);setName('');setModal(null);reset()}}
 return <>
  <Panel className="manual-allocation"><div className="manual-steps">
   <Field label="1. Cabang tujuan"><div className="manual-store"><Select aria-label="Cabang tujuan" value={storeId} onChange={e=>{setStoreId(e.target.value);reset()}}><option value="">Pilih cabang</option>{stores.map(st=><option key={st.storeId} value={st.storeId}>{st.storeName}</option>)}</Select><Button variant="secondary" icon={Plus} onClick={()=>setModal('store')}>Cabang baru</Button></div></Field>
   <div className="manual-step"><span>2. Template</span><Button variant="secondary" icon={Download} disabled={!store} onClick={template}>Download template</Button></div>
   <div className="manual-step"><span>3. Upload SOQ</span><label className={`btn primary manual-upload ${!store||busy?'disabled':''}`}><Upload size={16}/>{busy?'Memproses…':'Pilih file Excel'}<input type="file" accept=".xlsx,.csv" disabled={!store||busy} onChange={upload}/></label></div>
  </div></Panel>
  {error&&<Notice tone="red">{error}</Notice>}
  {done&&<Notice tone="green">Tersimpan sebagai {done} untuk {store?.storeName}. <button type="button" className="text-button" onClick={()=>navigate('picking')}>Buka picking <ArrowRight size={14}/></button></Notice>}
  {store&&!sheet&&<div className="manual-add"><Button variant="secondary" icon={Plus} onClick={()=>setModal('item')}>Tambah item tanpa file</Button></div>}
  {sheet&&<>
   <div className="allocation-summary"><div><span>Item di daftar</span><strong>{num(lines.length)}</strong></div><div><span>Total SOQ</span><strong>{num(soq)}<small> pcs</small></strong></div><div><span>Akan dialokasikan</span><strong className="green-text">{num(total)}<small> pcs</small></strong></div><div><span>Stok kurang</span><strong className="amber-text">{num(short)}<small> item</small></strong></div></div>
   {errors>0&&<Notice>{num(errors)} baris tidak bisa dialokasikan. Lihat kolom Keterangan.</Notice>}
   <Panel title={`SOQ ${store?.storeName}`} subtitle={sheet.filename?`${sheet.filename}${sheet.period?' · '+sheet.period.split('-').reverse().join('-'):''}`:'Diisi per item'} action={<Button variant="secondary" icon={Plus} onClick={()=>setModal('item')}>Tambah item</Button>}>
    <Table pageSize={20} headers={['Category','Items Name','SKU',{label:'SOQ',type:'number'},{label:'Stok DC',type:'number'},{label:'Alokasi',type:'number'},'Keterangan','Aksi']} empty={!lines.length}>{lines.map(l=><tr key={l.id}><td>{l.category||'—'}</td><td><strong>{l.itemName}</strong></td><td className="mono">{l.sku||'—'}</td><td data-filter-value={l.soq}>{num(l.soq)}</td><td data-filter-value={l.stock}>{num(l.stock)}</td><td data-filter-value={Number(l.qty)||0}><input className="qty-input" type="number" min="0" max={l.stock} step="1" aria-label={`Alokasi ${l.sku}`} disabled={Boolean(l.error)} value={l.qty} onChange={e=>setSheet(current=>({...current,lines:current.lines.map(x=>x.id===l.id?{...x,qty:e.target.value}:x)}))}/></td><td className={l.error||Number(l.qty)>l.stock?'error-text':''}>{l.error||(Number(l.qty)>l.stock?'Melebihi stok':l.soq>l.stock?'Stok kurang':l.ket||'—')}</td><td><Button variant="ghost" className="row-delete" icon={Trash2} aria-label={`Hapus ${l.itemName}`} onClick={()=>removeLine(l.id)}>Hapus</Button></td></tr>)}</Table>
    <div className="panel-footer"><strong>{num(total)} pcs untuk {store?.storeName}</strong><Button icon={Check} disabled={busy||!total||over>0} onClick={()=>setModal('confirm')}>Konfirmasi alokasi</Button></div>
   </Panel>
  </>}
  {modal==='item'&&<AddItem s={s} onAdd={addItem} onClose={()=>setModal(null)}/>}
  {modal==='store'&&<Modal title="Cabang baru" onClose={()=>setModal(null)}><form onSubmit={createStore}><Field label="Nama cabang" value={name} required maxLength={60} placeholder="Contoh LLO-01 MAMU PALOPO" onChange={e=>setName(e.target.value)}/><div className="modal-actions"><Button variant="secondary" type="button" onClick={()=>setModal(null)}>Batal</Button><Button type="submit">Simpan cabang</Button></div></form></Modal>}
  {modal==='confirm'&&<Modal title="Konfirmasi alokasi" onClose={()=>setModal(null)}><p><strong>{num(total)} pcs</strong> akan direservasi untuk <strong>{store?.storeName}</strong>, lalu picking list dibuat.</p><div className="modal-actions"><Button variant="secondary" disabled={busy} onClick={()=>setModal(null)}>Kembali</Button><Button disabled={busy} onClick={confirm}>Konfirmasi & reservasi</Button></div></Modal>}
 </>;
}
