import React,{useState} from 'react';
import {Button,Field,Select,ScanInput,ScanToggle,num} from '../ui.jsx';
import {cartState,cartSelectable} from '../lib/cart-master.js';

// Pilih kereta dari Master data, dipakai Receiving dan Picking.
// scanLabel menambahkan baris scan/foto barcode; tetap satu tombol "Gunakan kereta".
export default function CartSelect({s,user,mode,disabled,onPick,scanLabel}){
 const [value,setValue]=useState(''),[code,setCode]=useState(''),carts=s.cartMasters||[],target=code.trim()||(value&&cartSelectable(s,value,mode,user)?value:'');
 const pick=async next=>{const ok=await onPick(next);if(ok){setValue('');setCode('')}return ok};
 const submit=<Button type="submit" disabled={disabled||!target}>Gunakan kereta</Button>;
 return <form className={`cart-select ${scanLabel?'with-scan':''}`} onSubmit={e=>{e.preventDefault();if(target)pick(target)}}>
  {scanLabel?<div className="scan-field"><Field label="Nomor kereta"><Select aria-label="Nomor kereta" value={value} onChange={e=>{setValue(e.target.value);setCode('')}}><option value="">{carts.length?'Pilih dari daftar kereta':'Belum ada kereta di Master data'}</option>{carts.map(c=><option key={c.cartNo} value={c.cartNo} disabled={!cartSelectable(s,c.cartNo,mode,user)}>{c.cartNo} · {num(c.capacity)} pcs · {cartState(s,c.cartNo).label}</option>)}</Select></Field><ScanToggle label={scanLabel}/></div>:<Field label="Nomor kereta"><Select aria-label="Nomor kereta" value={value} onChange={e=>{setValue(e.target.value);setCode('')}}><option value="">{carts.length?'Pilih dari daftar kereta':'Belum ada kereta di Master data'}</option>{carts.map(c=><option key={c.cartNo} value={c.cartNo} disabled={!cartSelectable(s,c.cartNo,mode,user)}>{c.cartNo} · {num(c.capacity)} pcs · {cartState(s,c.cartNo).label}</option>)}</Select></Field>}
  {scanLabel?<><div className="cart-scan"><ScanInput external label={scanLabel} placeholder="Atau scan / input nomor kereta" allowPhoto value={code} onHide={hidden=>hidden&&setCode('')} onChange={v=>{setCode(v);setValue('')}} onScan={pick}/></div>{submit}</>:submit}
 </form>;
}
