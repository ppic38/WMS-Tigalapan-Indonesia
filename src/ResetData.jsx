import React,{useState} from 'react';
import {Trash2} from 'lucide-react';
import {Button,Modal,Notice} from './ui.jsx';
import {resetDeviceData} from './lib/data.js';
import {clearAttachments} from './lib/attachments.js';

// Menghapus transaksi di browser ini; master data dipertahankan. Mini ERP tidak diubah.
export default function ResetData({notify}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 async function reset(){
  setBusy(true);
  try{
   await resetDeviceData();await clearAttachments();
   sessionStorage.clear();sessionStorage.setItem('wms38-account','USER-ADMIN');
   location.hash='';location.reload();
  }catch(e){setBusy(false);notify(e.message||'Data belum terhapus. Coba lagi.','error')}
 }
 return <><button type="button" className="text-button reset-data" onClick={()=>setOpen(true)}><Trash2 size={14}/> Reset data</button>
 {open&&<Modal title="Reset data di browser ini?" onClose={()=>{if(!busy)setOpen(false)}}>
 <Notice>Data transaksi di browser ini dihapus: penerimaan, pengecekan, kereta, putaway, alokasi, riwayat, serta lampiran foto dan video. Stok kembali ke stok awal. <b>Tidak bisa dikembalikan.</b></Notice>
 <p className="muted"><b>Master data tetap ada</b> (item, mapping rak, lokasi, toko). Data di Mini ERP tidak berubah, dan resi yang belum diterima akan ditarik lagi. Perangkat lain tidak ikut terhapus.</p>
 <div className="modal-actions"><Button variant="secondary" disabled={busy} onClick={()=>setOpen(false)}>Batal</Button><Button icon={Trash2} className="danger-solid" disabled={busy} onClick={reset}>{busy?'Menghapus…':'Ya, reset data'}</Button></div>
 </Modal>}</>;
}
