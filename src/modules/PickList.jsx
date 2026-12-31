import React,{useState} from 'react';
import {Search,ChevronDown} from 'lucide-react';

const plain=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');

// Pilihan dengan pencarian, supaya operator tidak perlu mengetik kode lengkap.
// options: [{value,title,sub,meta,disabled}]
export default function PickList({label,placeholder,options,value,onChange,disabled}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');
 const selected=options.find(o=>o.value===value),words=query.split(/\s+/).map(plain).filter(Boolean);
 // Ukuran (M, L, XL, ...) harus sama persis supaya "L" tidak ikut mencocokkan BLACK atau XL.
 const list=options.filter(o=>{const raw=`${o.title} ${o.sub||''}`,text=plain(raw),tokens=raw.split(/[\s/·]+/).map(plain);return words.every(w=>/^(XS|S|M|L|\d?XL)$/.test(w)?tokens.includes(w):text.includes(w))});
 const pick=o=>{if(!o||o.disabled)return;onChange(o.value);setQuery('');setOpen(false)};
 return <div className="field rack-picker pick-list" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)){setOpen(false);setQuery('')}}}>
  <span>{label}</span>
  <div className="rack-search"><Search size={17}/><input aria-label={label} autoComplete="off" disabled={disabled} value={open?query:selected?`${selected.title}${selected.sub?` · ${selected.sub}`:''}`:''} placeholder={placeholder} onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)} onChange={e=>{setQuery(e.target.value);setOpen(true)}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();pick(list.find(o=>!o.disabled))}if(e.key==='Escape'){setOpen(false);setQuery('')}}}/><ChevronDown size={17}/></div>
  {open&&!disabled&&<div className="rack-menu" tabIndex={-1}><div className="rack-options">{list.map(o=><button type="button" key={o.value} disabled={o.disabled} className={o.value===value?'selected':''} onClick={()=>pick(o)}><span className="pick-main"><b>{o.title}</b>{o.sub&&<small>{o.sub}</small>}</span>{o.meta&&<span>{o.meta}</span>}</button>)}{!list.length&&<p>Tidak ditemukan.</p>}</div></div>}
 </div>;
}
