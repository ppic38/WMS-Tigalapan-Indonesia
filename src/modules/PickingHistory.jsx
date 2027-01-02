import React,{useState} from 'react';
import {Button,Panel,Table,Modal,Badge,num,time,brandName,sizeLabel} from '../ui.jsx';
import {findItem} from '../lib/data.js';

const sum=(rows,key)=>rows.reduce((n,r)=>n+(r[key]||0),0);

// Batch yang sudah selesai dipicking: siapa PIC-nya dan apa saja yang diambil.
export default function PickingHistory({s}){
 const [openId,setOpenId]=useState('');
 const store=id=>s.stores.find(st=>st.storeId===id)?.storeName||id;
 const pic=b=>s.workers.find(w=>w.id===b.assigneeId)?.name||(s.workSessions||[]).find(w=>w.userId===b.assigneeId)?.userName||(b.assigneeId==='DATA-CONTOH'?'Data contoh':b.assigneeId||'—');
 const name=sku=>{const p=findItem(s,sku);return p?.itemName?`${p.itemName}${p.size!=null?` / ${sizeLabel(p.size)}`:''}`:sku};
 const rows=s.pickBatches.filter(b=>b.version===2&&b.status==='FINISHED').sort((a,b)=>String(b.finishedAt||'').localeCompare(String(a.finishedAt||'')));
 const open=rows.find(b=>b.id===openId);
 return <><h2 className="intake-section history">Riwayat</h2>
 <Panel title="Riwayat picking" subtitle={`${num(rows.length)} batch selesai · ${num(rows.reduce((n,b)=>n+sum(b.tasks,'pickedQty'),0))} pcs`}>
  <Table headers={['Selesai','Batch','Store','Kereta',{label:'Qty diambil',type:'number'},'PIC','Aksi']} empty={!rows.length} emptyText="Belum ada batch yang selesai dipicking.">{rows.map(b=><tr key={b.id}><td>{time(b.finishedAt)}</td><td className="mono strong">{b.id}</td><td>{store(b.storeId)}</td><td className="mono">{b.cartNo}</td><td>{num(sum(b.tasks,'pickedQty'))}{sum(b.tasks,'shortQty')>0&&<small className="block error-text">Short {num(sum(b.tasks,'shortQty'))}</small>}</td><td>{pic(b)}</td><td><Button variant="ghost" onClick={()=>setOpenId(b.id)}>Lihat detail</Button></td></tr>)}</Table>
 </Panel>
 {open&&<Modal wide title={open.id} subtitle={`${store(open.storeId)} · Kereta ${open.cartNo}`} onClose={()=>setOpenId('')}>
  <div className="formula-grid">{[['PIC',pic(open)],['Mulai',time(open.startedAt)],['Selesai',time(open.finishedAt)],['Qty diambil',`${num(sum(open.tasks,'pickedQty'))} pcs`]].map(([k,v])=><div key={k}><span>{k}</span><strong>{v}</strong></div>)}</div>
  <Table headers={['Lokasi','Nama item','SKU','Brand',{label:'Diambil',type:'number'},'Status']}>{open.tasks.map(t=><tr key={t.id}><td className="mono">{t.location}</td><td>{name(t.sku)}</td><td className="mono">{t.sku}</td><td>{brandName(findItem(s,t.sku))}</td><td>{num(t.pickedQty)}</td><td><Badge status={t.status}/>{t.shortQty>0&&<small className="block error-text">Short {num(t.shortQty)} pcs{t.reason?` · ${t.reason}`:''}</small>}</td></tr>)}</Table>
 </Modal>}</>;
}
