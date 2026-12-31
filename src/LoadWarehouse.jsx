import React,{useState} from 'react';
import {Warehouse,Download} from 'lucide-react';
import {Button,Modal,Notice,num} from './ui.jsx';
import {replaceDeviceData,keepMasterData} from './lib/data.js';
import {download,csv} from './lib/files.js';
import {readWosWorkbook,planWarehouse,applyWarehouse,SHEETS} from './lib/warehouse-import.js';
import {clearAttachments} from './lib/attachments.js';

export default function LoadWarehouse({s,user,notify}){
 const [open,setOpen]=useState(false),[file,setFile]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const close=()=>{if(busy)return;setOpen(false);setFile(null);setError('')};
 async function read(picked){
  if(!picked)return;setBusy(true);setError('');setFile(null);
  try{
   if(picked.size>60*1024*1024)throw Error('Ukuran file maksimal 60 MB');
   setFile({name:picked.name,plan:planWarehouse(await readWosWorkbook(await picked.arrayBuffer()),s.items)});
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function load(){
  setBusy(true);setError('');
  try{await replaceDeviceData((fresh,old)=>{keepMasterData(fresh,old);applyWarehouse(fresh,file.plan,file.name,user)});await clearAttachments();location.reload()}
  catch(e){setError(e.message);setBusy(false);notify?.(e.message,'error')}
 }
 const plan=file?.plan;
 return <><Button icon={Warehouse} variant="secondary" onClick={()=>setOpen(true)}>Import lokasi & stok</Button>
  {open&&<Modal title="Import lokasi & stok gudang" subtitle="File Excel WOS" onClose={close}>
   <p>Sheet yang dibaca: <b>{SHEETS.join(' dan ')}</b>. Sheet lain diabaikan.</p>
   <input type="file" accept=".xlsx" aria-label="Pilih file Excel WOS" disabled={busy} onChange={e=>read(e.target.files[0])}/>
   {busy&&<p>Memproses… file besar bisa memakan waktu beberapa detik.</p>}
   {error&&<Notice tone="red">{error}</Notice>}
   {plan&&<>
    <dl className="load-summary"><div><dt>Lokasi</dt><dd>{num(plan.locations.length)}</dd></div><div><dt>SKU berstok di rak</dt><dd>{num(plan.mapping.size)}</dd></div><div><dt>Total stok</dt><dd>{num(plan.pcs)} pcs</dd></div><div><dt>Baris dilewati</dt><dd>{num(plan.skipped.length)}</dd></div></dl>
    {!!plan.skipped.length&&<button type="button" className="text-button" onClick={()=>download('lokasi-stok-dilewati.csv',csv(plan.skipped))}><Download size={15}/>Unduh daftar yang dilewati</button>}
    <Notice tone="amber">Lokasi, stok, dan pemetaan rak SKU akan diganti. Resi, koli, kereta, dan riwayat transaksi di browser ini dikosongkan. Tidak bisa dibatalkan.</Notice>
    <div className="modal-actions"><Button variant="secondary" disabled={busy} onClick={close}>Batal</Button><Button disabled={busy} onClick={load}>Ganti lokasi dan stok</Button></div>
   </>}
  </Modal>}
 </>;
}
