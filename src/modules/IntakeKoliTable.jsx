import React,{useState} from 'react';
import {Check,Columns3,Undo2} from 'lucide-react';
import {Button,Table,Modal,Badge,num} from '../ui.jsx';
import {receiveKoli,undoReceiveKoli} from '../lib/phase1.js';
import {findItem} from '../lib/data.js';

const STORAGE='wms-intake-hidden-columns';
const pieces=k=>k.expectedItems.reduce((n,l)=>n+l.qtyExpected,0);
function loadHidden(){try{const v=JSON.parse(localStorage.getItem(STORAGE));return Array.isArray(v)?v:['label']}catch{return ['label']}}

// Daftar koli satu resi: kolom bisa dipilih, klik baris untuk isi koli, penerimaan bisa dibatalkan.
export default function IntakeKoliTable({s,act,user,receiptId,kolis,ready}){
 const [hidden,setHidden]=useState(loadHidden),[picker,setPicker]=useState(false),[detail,setDetail]=useState(null);
 const toggle=id=>setHidden(current=>{const next=current.includes(id)?current.filter(v=>v!==id):[...current,id];try{localStorage.setItem(STORAGE,JSON.stringify(next))}catch{}return next});
 const receive=k=>act(d=>receiveKoli(d,receiptId,k.koliNo,user),'Koli fisik tercatat; riwayat tersedia di Laporan');
 const undo=k=>{if(window.confirm(`Batalkan penerimaan koli ${k.vendorKoliNo}?`))act(d=>undoReceiveKoli(d,receiptId,k.koliNo,user),'Penerimaan koli dibatalkan')};
 const columns=[
  {id:'vendor',header:'Koli vendor',fixed:true,cell:k=><button type="button" className="text-button koli-open" title="Lihat isi koli" onClick={()=>setDetail(k)}>{k.vendorKoliNo}</button>},
  {id:'mrp',header:'No MRP',cell:k=>k.mrpNo||'—'},
  {id:'label',header:'Label WMS',cell:k=><span className="mono">{k.koliNo}</span>},
  {id:'position',header:'Urutan',cell:k=>k.position},
  {id:'lines',header:{label:'Line SKU',type:'number'},cell:k=>k.expectedItems.length},
  {id:'qty',header:{label:'Qty daftar isi resi',type:'number'},cell:pieces},
  {id:'status',header:'Status',cell:k=>k.arrivedAt?<Badge status="APPROVED">Diterima</Badge>:<Badge status="DRAFT">Menunggu</Badge>},
  {id:'action',header:'Aksi',fixed:true,cell:k=>k.arrivedAt?<Button variant="secondary" icon={Undo2} disabled={!ready} onClick={()=>undo(k)}>Batalkan</Button>:<Button icon={Check} disabled={!ready} onClick={()=>receive(k)}>Terima koli</Button>}
 ];
 const visible=columns.filter(c=>c.fixed||!hidden.includes(c.id)),name=c=>typeof c.header==='string'?c.header:c.header.label;
 return <>
  <div className="column-picker">
   <Button variant="secondary" icon={Columns3} aria-expanded={picker} onClick={()=>setPicker(v=>!v)}>Kolom</Button>
   {picker&&<div className="column-picker-menu" role="group" aria-label="Tampilkan kolom">{columns.filter(c=>!c.fixed).map(c=><label key={c.id}><input type="checkbox" checked={!hidden.includes(c.id)} onChange={()=>toggle(c.id)}/><span>{name(c)}</span></label>)}</div>}
  </div>
  <Table key={receiptId} mobileColumns={visible.map((_,i)=>i)} headers={visible.map(c=>c.header)}>{kolis.map(k=><tr key={k.koliNo} className="koli-row" onClick={e=>{if(!e.target.closest('button'))setDetail(k)}}>{visible.map(c=><td key={c.id}>{c.cell(k)}</td>)}</tr>)}</Table>
  {detail&&<Modal wide title={`Isi koli ${detail.vendorKoliNo}`} subtitle={`${detail.mrpNo?'MRP '+detail.mrpNo+' · ':''}${detail.koliNo} · ${detail.expectedItems.length} SKU · ${num(pieces(detail))} pcs`} onClose={()=>setDetail(null)}>
   <Table headers={['SKU','Nama item','PO / referensi',{label:'Qty',type:'number'}]}>{detail.expectedItems.map(l=><tr key={l.sku+l.poNumber}><td className="mono strong">{l.sku}</td><td>{findItem(s,l.sku)?.itemName||'—'}</td><td>{l.poNumber}</td><td>{num(l.qtyExpected)}</td></tr>)}</Table>
  </Modal>}
 </>;
}
