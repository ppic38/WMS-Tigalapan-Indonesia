import React,{useState} from 'react';
import {Button,Panel,Table,Modal,Badge,num,time,brandName,sizeLabel} from '../ui.jsx';
import {findItem} from '../lib/data.js';

const sum=(rows,key)=>rows.reduce((n,r)=>n+(r[key]||0),0);
const list=values=>[...new Set(values.filter(Boolean))].join(', ')||'—';

// Koli yang sudah disegel: siapa PIC packing-nya dan apa isinya.
export default function PackingHistory({s}){
 const [openNo,setOpenNo]=useState('');
 const store=id=>s.stores.find(st=>st.storeId===id)?.storeName||id;
 const pic=k=>s.workers.find(w=>w.id===k.ownerId)?.name||(s.workSessions||[]).find(w=>w.userId===k.ownerId)?.userName||(k.ownerId==='DATA-CONTOH'?'Data contoh':k.ownerId||'—');
 const name=sku=>{const p=findItem(s,sku);return p?.itemName?`${p.itemName}${p.size!=null?` / ${sizeLabel(p.size)}`:''}`:sku};
 const rows=(s.packingKolis||[]).filter(k=>['SEALED','SHIPPED'].includes(k.status)).sort((a,b)=>String(b.sealedAt||'').localeCompare(String(a.sealedAt||'')));
 const open=rows.find(k=>k.koliNo===openNo);
 return <><h2 className="intake-section history">Riwayat</h2>
 <Panel title="Riwayat packing" subtitle={`${num(rows.length)} koli · ${num(rows.reduce((n,k)=>n+sum(k.lines,'qty'),0))} pcs`}>
  <Table headers={['Disegel','No koli','Store','Surat jalan','Kereta',{label:'Qty',type:'number'},'PIC','Status','Aksi']} empty={!rows.length} emptyText="Belum ada koli yang selesai dipacking.">{rows.map(k=><tr key={k.koliNo}><td>{time(k.sealedAt)}</td><td className="mono strong">{k.koliNo}</td><td>{store(k.storeId)}</td><td className="mono">{k.doNumber||'—'}</td><td className="mono">{list(k.lines.map(l=>l.cartNo))}</td><td>{num(sum(k.lines,'qty'))}</td><td>{pic(k)}</td><td><Badge status={k.status==='SHIPPED'?'SHIPPED':'FINISHED'}>{k.status==='SHIPPED'?'Terkirim':'Disegel'}</Badge></td><td><Button variant="ghost" onClick={()=>setOpenNo(k.koliNo)}>Lihat detail</Button></td></tr>)}</Table>
 </Panel>
 {open&&<Modal wide title={open.koliNo} subtitle={`${store(open.storeId)} · ${open.doNumber||'Belum ada surat jalan'}`} onClose={()=>setOpenNo('')}>
  <div className="formula-grid">{[['PIC',pic(open)],['Mulai',time(open.createdAt)],['Disegel',time(open.sealedAt)],['Total qty',`${num(sum(open.lines,'qty'))} pcs`]].map(([k,v])=><div key={k}><span>{k}</span><strong>{v}</strong></div>)}</div>
  <Table headers={['Nama item','SKU','Brand',{label:'Qty',type:'number'},'Lokasi asal','Batch','Kereta']}>{open.lines.map(l=><tr key={l.taskId}><td>{name(l.sku)}</td><td className="mono">{l.sku}</td><td>{brandName(findItem(s,l.sku))}</td><td>{num(l.qty)}</td><td className="mono">{l.location}</td><td className="mono">{l.batchId}</td><td className="mono">{l.cartNo}</td></tr>)}</Table>
 </Modal>}</>;
}
