import React,{useState} from 'react';
import {Button,Field,Select,num} from '../ui.jsx';
import {cartState,cartSelectable} from '../lib/cart-master.js';

// Pilih kereta dari Master data, dipakai Receiving dan Picking.
export default function CartSelect({s,user,mode,disabled,onPick}){
 const [value,setValue]=useState(''),carts=s.cartMasters||[],ready=value&&cartSelectable(s,value,mode,user);
 return <form className="cart-select" onSubmit={async e=>{e.preventDefault();if(ready&&await onPick(value))setValue('')}}>
  <Field label="Nomor kereta"><Select aria-label="Nomor kereta" value={value} onChange={e=>setValue(e.target.value)}><option value="">{carts.length?'Pilih dari daftar kereta':'Belum ada kereta di Master data'}</option>{carts.map(c=><option key={c.cartNo} value={c.cartNo} disabled={!cartSelectable(s,c.cartNo,mode,user)}>{c.cartNo} · {num(c.capacity)} pcs · {cartState(s,c.cartNo).label}</option>)}</Select></Field>
  <Button type="submit" disabled={disabled||!ready}>Gunakan kereta</Button>
 </form>;
}
