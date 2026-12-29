import React,{useState} from 'react';
import {Plus,Pencil,Trash2} from 'lucide-react';
import {Button,Panel,Table,Field,Modal,num} from '../ui.jsx';
import {cartState,saveCartMaster,deleteCartMaster} from '../lib/cart-master.js';

export default function CartMaster({s,act}){
 const [form,setForm]=useState(null),[removing,setRemoving]=useState(null),carts=s.cartMasters||[];
 async function save(event){event.preventDefault();if(await act(d=>saveCartMaster(d,form),'Kereta disimpan'))setForm(null)}
 return <>
  <Panel title="Kereta gudang" subtitle="Daftar ini dipakai untuk pengecekan koli dan picking." action={<Button icon={Plus} onClick={()=>setForm({cartNo:'',capacity:280})}>Tambah kereta</Button>}>
   <Table headers={['Nomor kereta',{label:'Kapasitas (pcs)',type:'number'},'Status','Aksi']} empty={!carts.length}>{carts.map(c=><tr key={c.cartNo}><td className="mono strong">{c.cartNo}</td><td data-filter-value={c.capacity}>{num(c.capacity)}</td><td>{cartState(s,c.cartNo).label}</td><td><Button variant="ghost" icon={Pencil} onClick={()=>setForm({...c,editing:true})}>Edit</Button><Button variant="ghost" icon={Trash2} className="row-delete" onClick={()=>setRemoving(c)}>Hapus</Button></td></tr>)}</Table>
  </Panel>
  {form&&<Modal title={form.editing?'Edit kereta':'Tambah kereta'} onClose={()=>setForm(null)}><form onSubmit={save}><Field label="Nomor kereta" value={form.cartNo} required maxLength={40} disabled={form.editing} placeholder="Contoh KRT-006" onChange={e=>setForm({...form,cartNo:e.target.value.toUpperCase()})}/><Field label="Kapasitas (pcs)" type="number" min="1" step="1" required value={form.capacity} onChange={e=>setForm({...form,capacity:e.target.value})}/><div className="modal-actions"><Button variant="secondary" type="button" onClick={()=>setForm(null)}>Batal</Button><Button type="submit">Simpan</Button></div></form></Modal>}
  {removing&&<Modal title="Hapus kereta?" onClose={()=>setRemoving(null)}><p><strong>{removing.cartNo}</strong> akan dihapus dari daftar kereta.</p><div className="modal-actions"><Button variant="secondary" onClick={()=>setRemoving(null)}>Batal</Button><Button icon={Trash2} className="danger-solid" onClick={async()=>{await act(d=>deleteCartMaster(d,removing.cartNo),'Kereta dihapus');setRemoving(null)}}>Hapus kereta</Button></div></Modal>}
 </>;
}
