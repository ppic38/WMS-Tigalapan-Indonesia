import React,{useState} from 'react';
import {Search,ChevronDown} from 'lucide-react';
import {num} from '../ui.jsx';

const plain=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const info=r=>`${r.used?`terisi ${num(r.used)} pcs`:'kosong'}${r.free!=null?` · sisa ${num(r.free)} pcs`:''}`;

// Pilih rak dari Master lokasi: hasil tersaring saat mengetik, plus saringan isi dan zona.
export default function RackPicker({racks,value,onChange,disabled,hint='SKU baru: rak ini menjadi lokasi utamanya.'}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[fill,setFill]=useState('ALL'),[zone,setZone]=useState('');
 const zones=[...new Set(racks.map(r=>r.code.match(/^[A-Z]+/)[0]))].sort(),selected=racks.find(r=>r.code===value);
 const list=racks.filter(r=>plain(r.code).includes(plain(query))&&(fill==='ALL'||(fill==='EMPTY')===!r.used)&&(!zone||r.code.match(/^[A-Z]+/)[0]===zone));
 const pick=code=>{onChange(code);setQuery('');setOpen(false)};
 return <div className="field rack-picker" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)){setOpen(false);setQuery('')}}}>
 <span>Rak tujuan</span>
 <div className="rack-search"><Search size={17}/><input aria-label="Cari rak tujuan" autoComplete="off" disabled={disabled} value={open?query:selected?`${selected.code} · ${info(selected)}`:''} placeholder={racks.length?'Cari atau pilih rak':'Belum ada rak tersedia'} onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)} onChange={e=>{setQuery(e.target.value);setOpen(true)}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(list[0])pick(list[0].code)}if(e.key==='Escape'){setOpen(false);setQuery('')}}}/><ChevronDown size={17}/></div>
 {open&&!disabled&&<div className="rack-menu" tabIndex={-1}>
 <div className="rack-filters">{[['ALL','Semua'],['EMPTY','Kosong'],['USED','Terisi']].map(([id,label])=><button type="button" key={id} aria-pressed={fill===id} className={fill===id?'active':''} onClick={()=>setFill(id)}>{label}</button>)}{zones.length>1&&<select aria-label="Saring zona rak" value={zone} onChange={e=>setZone(e.target.value)}><option value="">Semua zona</option>{zones.map(z=><option key={z} value={z}>Zona {z}</option>)}</select>}<em>{num(list.length)} rak</em></div>
 <div className="rack-options">{list.map(r=><button type="button" key={r.code} className={r.code===value?'selected':''} onClick={()=>pick(r.code)}><b>{r.code}</b><span>{info(r)}</span></button>)}{!list.length&&<p>Rak tidak ditemukan.</p>}</div>
 </div>}
 <small>{hint}</small>
 </div>;
}
