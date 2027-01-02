import React,{useState} from 'react';
import {FlaskConical} from 'lucide-react';
import {Button,Modal,Notice} from './ui.jsx';
import {addDemoData,removeDemoData} from './lib/data.js';
import {fillDemo} from './lib/demo-data.js';

// Isi / hapus data contoh. Hapus mengembalikan data persis seperti sebelum diisi.
export default function DemoData({filled,notify}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 async function run(){
  setBusy(true);
  try{await (filled?removeDemoData():addDemoData(fillDemo));location.reload()}
  catch(e){setBusy(false);setOpen(false);notify(e.message||'Data contoh gagal diproses. Coba lagi.','error')}
 }
 return <><button type="button" className="text-button demo-data" onClick={()=>setOpen(true)}><FlaskConical size={14}/> {filled?'Hapus data contoh':'Isi data contoh'}</button>
 {open&&<Modal title={filled?'Hapus data contoh?':'Isi data contoh?'} onClose={()=>{if(!busy)setOpen(false)}}>
 <Notice>{filled?<>Data kembali seperti <b>sebelum data contoh diisi</b>. Semua yang Anda kerjakan setelahnya ikut terhapus.</>:<>Menambahkan resi, koli, putaway, alokasi, picking, packing, dan pengiriman contoh dari item Master data. Tidak dikirim ke Mini ERP.</>}</Notice>
 <div className="modal-actions"><Button variant="secondary" disabled={busy} onClick={()=>setOpen(false)}>Batal</Button><Button disabled={busy} onClick={run}>{busy?'Memproses…':filled?'Ya, hapus':'Ya, isi'}</Button></div>
 </Modal>}</>;
}
