import React,{useState} from 'react';
import {PackagePlus,Download} from 'lucide-react';
import {Button,Modal,Notice,num} from './ui.jsx';
import {replaceDeviceData} from './lib/data.js';
import {parseCSV,download,csv} from './lib/files.js';
import {parseItemLibrary,planRacks,applyInitialStock,LIBRARY_COLUMNS} from './lib/stock-init.js';
import {clearAttachments} from './lib/attachments.js';

// Muat stok awal dari file Item Library. File hanya dibaca di browser ini, tidak dikirim ke mana pun.
export default function LoadStock({user,notify}){
 const [open,setOpen]=useState(false),[file,setFile]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const close=()=>{if(busy)return;setOpen(false);setFile(null);setError('')};
 async function read(picked){
  if(!picked)return;setBusy(true);setError('');setFile(null);
  try{
   if(picked.size>12*1024*1024)throw Error('Ukuran file maksimal 12 MB');
   const library=parseItemLibrary(parseCSV(await picked.text())),plan=planRacks(library.items);
   setFile({name:picked.name,library,plan});
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function load(){
  setBusy(true);setError('');
  try{await replaceDeviceData(s=>applyInitialStock(s,file.library,file.name,user));await clearAttachments();location.reload()}
  catch(e){setError(e.message);setBusy(false);notify?.(e.message,'error')}
 }
 const withStock=file?file.plan.mapping.size:0,pcs=file?file.plan.stock.reduce((n,r)=>n+r.qty,0):0;
 return <><Button icon={PackagePlus} variant="secondary" onClick={()=>setOpen(true)}>Muat stok awal</Button>
  {open&&<Modal title="Muat stok awal" subtitle="File CSV Item Library" onClose={close}>
   <p>Kolom yang dipakai: <b>{LIBRARY_COLUMNS.join(', ')}</b>. Kolom lain diabaikan.</p>
   <input type="file" accept=".csv,text/csv" aria-label="Pilih file Item Library" disabled={busy} onChange={e=>read(e.target.files[0])}/>
   {busy&&<p>Memproses…</p>}
   {error&&<Notice tone="red">{error}</Notice>}
   {file&&<>
    <dl className="load-summary"><div><dt>Item di master</dt><dd>{num(file.library.items.length)}</dd></div><div><dt>SKU berstok</dt><dd>{num(withStock)}</dd></div><div><dt>Total stok</dt><dd>{num(pcs)} pcs</dd></div><div><dt>Rak dipakai + cadangan</dt><dd>{num(file.plan.racks.length)}</dd></div><div><dt>Baris dilewati / disesuaikan</dt><dd>{num(file.library.skipped.length)}</dd></div></dl>
    {!!file.library.skipped.length&&<button type="button" className="text-button" onClick={()=>download('stok-awal-dilewati.csv',csv(file.library.skipped))}><Download size={15}/>Unduh daftar yang dilewati</button>}
    <Notice tone="amber">Semua data di browser ini (item, stok, resi, kereta, riwayat) akan diganti. Tidak bisa dibatalkan.</Notice>
    <div className="modal-actions"><Button variant="secondary" disabled={busy} onClick={close}>Batal</Button><Button disabled={busy} onClick={load}>Ganti data dan muat stok</Button></div>
   </>}
  </Modal>}
 </>;
}
