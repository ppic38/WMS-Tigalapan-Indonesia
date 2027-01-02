import {isSellableCode} from '../lib/data.js';
import React,{useState,useEffect,useMemo,useRef} from 'react';
import {Download,Boxes,Columns3,Search,X} from 'lucide-react';
import {Button,PageHead,Panel,Table,Select,Badge,num,Stat,sizeLabel} from '../ui.jsx';
import {effectiveMenus} from '../lib/access.js';
import LoadStock from '../LoadStock.jsx';
import {download,csv} from '../lib/files.js';

const STORAGE='wms-inventory-hidden-columns';
function loadHidden(){try{const v=JSON.parse(localStorage.getItem(STORAGE));return Array.isArray(v)?v:[]}catch{return []}}

// Cari sambil mengetik: daftar item yang cocok muncul di bawah kotak cari.
function ItemSearch({options,onSearch}){
 const [open,setOpen]=useState(false),[value,setValue]=useState(''),timer=useRef();
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const words=value.toLowerCase().split(/\s+/).filter(Boolean);
 const matches=useMemo(()=>options.filter(o=>words.every(w=>o.text.includes(w))),[options,value]),shown=matches.slice(0,30);
 const type=next=>{setValue(next);clearTimeout(timer.current);timer.current=setTimeout(()=>onSearch(next),450)};
 const commit=next=>{setValue(next);clearTimeout(timer.current);onSearch(next);setOpen(false)};
 return <div className="item-search" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
  <div className="item-search-box"><Search size={18}/><input aria-label="Cari item" autoComplete="off" value={value} placeholder="Cari kategori, nama item, SKU, atau lokasi…" onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)} onChange={e=>{type(e.target.value);setOpen(true)}} onKeyDown={e=>{if(e.key==='Enter')commit(value);if(e.key==='Escape')setOpen(false)}}/>{value&&<button type="button" aria-label="Hapus pencarian" onClick={()=>commit('')}><X size={16}/></button>}</div>
  {open&&<div className="item-search-menu" tabIndex={-1}>
   <p>{words.length?`${num(matches.length)} item cocok`:`${num(options.length)} item · ketik untuk menyaring`}</p>
   {shown.map(o=><button type="button" key={o.sku} onClick={()=>commit(o.sku)}><span><b>{o.name}</b><small>{o.sku} · {o.category}</small></span><em>{num(o.stock)} pcs</em></button>)}
   {matches.length>shown.length&&<p>Ketik lebih lengkap untuk melihat {num(matches.length-shown.length)} item lainnya.</p>}
  </div>}
 </div>;
}

export default function Inventory({s,accountId,user,notify}){
 const canLoad=Boolean(accountId)&&[...effectiveMenus(s,accountId)].includes('master');
 const [tab,setTab]=useState('sku'),[search,setSearch]=useState(''),[zone,setZone]=useState('ALL'),[hidden,setHidden]=useState(loadHidden),[picker,setPicker]=useState(false);
 const toggle=id=>setHidden(current=>{const next=current.includes(id)?current.filter(v=>v!==id):[...current,id];try{localStorage.setItem(STORAGE,JSON.stringify(next))}catch{}return next});
 const category=i=>(i&&(s.codeMaster?.category?.[i.category]||i.category))||'—';
 const itemName=i=>i?.itemName?`${i.itemName}${i.size!=null&&i.size!==''?` / ${sizeLabel(i.size)}`:''}`:'—';
 const {rows,locationRows,options}=useMemo(()=>{
  // Dijumlah sekali jalan: master bisa berisi ribuan SKU.
  const stockBy=new Map(),bucket=sku=>{let v=stockBy.get(sku);if(!v)stockBy.set(sku,v={physical:0,reserved:0,staging:0,held:0});return v};
  for(const r of s.stock){const z=r.locationCode[0],v=bucket(r.sku);if(isSellableCode(r.locationCode))v.physical+=r.qty;if(z==='S')v.staging+=r.qty;if(z==='Q'||z==='R')v.held+=r.qty}
  for(const a of s.allocations)if(['CONFIRMED','PENDING_SPV','PENDING_MANAGER'].includes(a.status))for(const l of a.lines)bucket(l.sku).reserved+=l.allocatedQty-(l.shippedQty||0);
  const rows=s.items.map(i=>{const v=stockBy.get(i.sku),name=itemName(i),cat=category(i);return {sku:i.sku,category:cat,name,physical:v?.physical||0,reserved:v?.reserved||0,available:Math.max(0,(v?.physical||0)-(v?.reserved||0)),staging:v?.staging||0,held:v?.held||0,text:`${i.sku} ${name} ${cat}`.toLowerCase()}});
  const bySku=new Map(rows.map(r=>[r.sku,r]));
  const locationRows=s.stock.map(r=>{const i=bySku.get(r.sku),name=i?.name||'—',cat=i?.category||'—';return {...r,category:cat,name,text:`${r.sku} ${name} ${cat} ${r.locationCode}`.toLowerCase()}});
  const options=rows.map(r=>({sku:r.sku,name:r.name,category:r.category,stock:r.available,text:r.text})).sort((a,b)=>b.stock-a.stock||a.sku.localeCompare(b.sku));
  return {rows,locationRows,options};
 },[s]);
 const {items,locations}=useMemo(()=>{
  const words=search.toLowerCase().split(/\s+/).filter(Boolean),match=r=>words.every(w=>r.text.includes(w));
  return {items:tab==='sku'?rows.filter(match):[],locations:tab==='location'?locationRows.filter(r=>(zone==='ALL'||r.locationCode[0]===zone)&&match(r)):[]};
 },[rows,locationRows,search,zone,tab]);
 const totals={available:rows.reduce((n,r)=>n+r.available,0),reserved:rows.reduce((n,r)=>n+r.reserved,0),blocked:s.stock.filter(r=>/^[SQR]/.test(r.locationCode)).reduce((n,r)=>n+r.qty,0)};
 const numberColumn=(header,key)=>({id:key,header:{label:header,type:'number'},cell:r=><td className={`number ${key==='available'?'strong':''}`} data-filter-value={r[key]}>{num(r[key])}</td>});
 const identity=[
  {id:'category',header:'Kategori produk',cell:r=><td>{r.category}</td>},
  {id:'name',header:'Nama item',cell:r=><td className="strong">{r.name}</td>},
  {id:'sku',header:'SKU',fixed:true,cell:r=><td className="mono strong">{r.sku}</td>}
 ];
 const sellable=r=>isSellableCode(r.locationCode);
 const columns=tab==='sku'?[...identity,numberColumn('Fisik zona A–P','physical'),numberColumn('Reservasi','reserved'),numberColumn('Tersedia DC','available'),numberColumn('Staging','staging'),numberColumn('Karantina / retur','held'),
  {id:'status',header:'Status',cell:r=><td><Badge status={r.available>0?'CONFIRMED':'DISCREPANCY'}>{r.available>0?'Tersedia':'Kosong'}</Badge></td>}
 ]:[{id:'location',header:'Lokasi',fixed:true,cell:r=><td className="mono strong">{r.locationCode}</td>},...identity,
  {id:'zone',header:'Zona',cell:r=><td><span className="zone-pill">{r.locationCode.match(/^[A-Z]+/)?.[0]}</span></td>},
  {id:'qty',header:{label:'Jumlah',type:'number'},cell:r=><td className="number" data-filter-value={r.qty}>{num(r.qty)} pcs</td>},
  {id:'allocation',header:'Alokasi',cell:r=><td><Badge status={sellable(r)?'CONFIRMED':'PENDING'}>{sellable(r)?'Sellable':'Non-allocatable'}</Badge></td>}
 ];
 const visible=columns.filter(c=>c.fixed||!hidden.includes(c.id)),data=tab==='sku'?items:locations,label=c=>typeof c.header==='string'?c.header:c.header.label;
 const exportStock=()=>download('persediaan.csv',csv(tab==='sku'?items.map(r=>({kategori:r.category,namaItem:r.name,sku:r.sku,physicalGeneral:r.physical,reserved:r.reserved,availableDC:r.available})):locations.map(r=>({locationCode:r.locationCode,kategori:r.category,namaItem:r.name,sku:r.sku,qty:r.qty}))));
 return <div className="receiving-page inventory-page">
  <PageHead title="Persediaan gudang" description="Lihat stok DC dan stok per lokasi, termasuk stok yang direservasi.">{canLoad&&<LoadStock user={user} notify={notify}/>}<Button icon={Download} variant="secondary" onClick={exportStock}>Ekspor stok</Button></PageHead>
  <div className="stats three"><Stat label="Stok tersedia" icon={Boxes} value={totals.available} accent/><Stat label="Reservasi alokasi" icon={Boxes} value={totals.reserved}/><Stat label="Staging, karantina & retur" icon={Boxes} value={totals.blocked}/></div>
  <div className="tabs">{[['sku','Stok DC'],['location','Stok per lokasi']].map(([id,name])=><button type="button" key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{name}</button>)}</div>
  <Panel>
   <div className="toolbar inventory-toolbar"><ItemSearch options={options} onSearch={setSearch}/>{tab==='location'&&<Select aria-label="Filter zona" value={zone} onChange={e=>setZone(e.target.value)}><option value="ALL">Semua zona fisik</option>{[...new Set(s.locations.filter(l=>l.zone!=='V').map(l=>l.zone))].map(z=><option key={z}>{z}</option>)}</Select>}
    <div className="column-picker"><Button variant="secondary" icon={Columns3} aria-expanded={picker} onClick={()=>setPicker(v=>!v)}>Kolom</Button>{picker&&<div className="column-picker-menu" role="group" aria-label="Tampilkan kolom">{columns.filter(c=>!c.fixed).map(c=><label key={c.id}><input type="checkbox" checked={!hidden.includes(c.id)} onChange={()=>toggle(c.id)}/><span>{label(c)}</span></label>)}</div>}</div>
   </div>
   <Table key={tab} columnPicker={false} resetKey={`${search}|${zone}`} headers={visible.map(c=>c.header)} empty={!data.length}>{data.map(r=><tr key={tab==='sku'?r.sku:`${r.sku}-${r.locationCode}`}>{visible.map(c=>React.cloneElement(c.cell(r),{key:c.id}))}</tr>)}</Table>
  </Panel>
 </div>;
}
