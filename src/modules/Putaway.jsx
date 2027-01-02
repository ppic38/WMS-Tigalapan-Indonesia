import React,{useState,useRef,useEffect} from 'react';
import {Box} from 'lucide-react';
import {Button,PageHead,Panel,Field,Select,Notice,num,ScanInput,ScanToggle,useScanHidden,Empty,Table,sizeLabel} from '../ui.jsx';
import {putawayFromCart,startCartPutaway,selectCartItem} from '../lib/phase1.js';
import {readyPutawayCarts,cartNumber,closedCartQueue} from '../lib/carts.js';
import WorkControl from '../WorkControl.jsx';
import RackPicker from './RackPicker.jsx';
import {activeWork,startWork} from '../lib/productivity.js';
import {findItem,norm} from '../lib/data.js';
import {activePutawayLocation,isNewSku,openRacks,locationCapacity,putawayBlockReason,rackRequest,rackChoices,requestPutawayRack} from '../lib/locations.js';
const name=p=>p?.itemName?`${p.itemName}${p.size!=null?` / ${sizeLabel(p.size)}`:''}`:'';
export default function Putaway({s,act,user}){
 const [cartNo,setCartNo]=useState(''),[runId,setRunId]=useState(''),[item,setItem]=useState(null),[last,setLast]=useState(null),[busy,setBusy]=useState(false),lock=useRef(false);
 const skuHidden=useScanHidden('SKU putaway'),rackHidden=useScanHidden('Lokasi tujuan putaway');
 const queue=closedCartQueue(s),carts=readyPutawayCarts(s),cart=carts.find(c=>c.cartNo===cartNo),work=activeWork(s,user),ready=work?.process==='PUTAWAY'&&work.reference==='STAGING',activeRun=s.cartRuns?.find(r=>r.status==='ACTIVE'&&r.userId===user);
 useEffect(()=>{if(cartNo&&!cart){setCartNo('');setRunId('');setItem(null)}},[s,cartNo]);
 useEffect(()=>{if(ready)document.getElementById(item?'putaway-qty':cartNo?'putaway-sku':'putaway-cart')?.focus()},[ready,cartNo,item?.requestId]);
 async function chooseCart(value){if(lock.current)return false;const code=cartNumber(value);lock.current=true;setBusy(true);try{const next=await act(d=>{startWork(d,'PUTAWAY','STAGING',user);startCartPutaway(d,code,user)},'Kereta siap diproses; pencatatan waktu dimulai');if(!next)return false;setCartNo(code);setRunId(next.cartRuns.find(r=>r.cartNo===code&&r.status==='ACTIVE').id);setItem(null);return true}finally{lock.current=false;setBusy(false)}}
 function chooseItem(code){if(lock.current)return false;if(!ready)throw Error('Klik Mulai kerja sebelum scan SKU');setItem({...selectCartItem(s,cartNo,code),runId,qty:'',rack:''});return true}
 async function saveLocation(code){if(lock.current)return false;if(!item)throw Error('Scan SKU terlebih dahulu');lock.current=true;setBusy(true);const {rack,...f}={...item,to:norm(code)};try{const next=await act(d=>putawayFromCart(d,f,user),'Putaway tersimpan; stok, kereta, produktivitas, dan laporan diperbarui');if(!next)return false;const finished=!readyPutawayCarts(next).some(c=>c.cartNo===cartNo);setLast({...f,finished});setItem(null);if(finished){setCartNo('');setRunId('')}return true}finally{lock.current=false;setBusy(false)}}
 const newSku=Boolean(item)&&isNewSku(findItem(s,item.sku)),racks=newSku?openRacks(s):[];
 const destination=!item?null:!newSku?activePutawayLocation(s,item.sku):item.rack?{...locationCapacity(s,item.rack),kind:'Rak pilihan (SKU baru)'}:null;
 // SKU punya lokasi tetapi semuanya tidak bisa dipakai: ajukan rak lain ke SPV.
 const blocked=Boolean(item)&&!newSku&&!destination,request=blocked?rackRequest(s,item.sku):null,waiting=request?.status==='PENDING_SPV';
 const askRack=()=>act(d=>requestPutawayRack(d,{sku:item.sku,rack:item.rack,cartNo,qty:item.expectedQty},user),'Pengajuan rak dikirim ke SPV');
 const maxQty=item?Math.min(item.expectedQty,destination?.free??item.expectedQty):0;
 const product=item?findItem(s,item.sku):null;
 return <div className="receiving-page putaway-page"><PageHead title="Putaway" description="Pilih kereta → SKU & qty → lokasi tujuan. Scan lokasi langsung menyimpan."/>
 <div className="receiving-layout checking-layout">
 <Panel className="koli-list">
 <div className="scan-field"><Field label="Nomor kereta" hint={queue.length?undefined:'Tidak ada kereta yang siap putaway. Close kereta dulu di Receiving → Staging In.'}><Select id="putaway-cart" value={cart?cartNo:''} disabled={busy||!queue.length} onChange={e=>{if(e.target.value)chooseCart(e.target.value);else{setItem(null);setCartNo('');setRunId('')}}}><option value="">Pilih kereta</option>{queue.map(c=>{const owner=s.cartRuns?.find(r=>r.cartNo===c.cartNo&&r.status==='ACTIVE'),other=owner&&owner.userId!==user,held=Boolean(activeRun&&activeRun.cartNo!==c.cartNo);return <option key={c.cartNo} value={c.cartNo} disabled={!c.ready||other||held}>{c.cartNo} · {c.skuCount} SKU · {num(c.qty)} pcs{!c.ready?' · menunggu cek / persetujuan':other?' · dipakai operator lain':owner?' · lanjutkan':held?' · selesaikan kereta aktif dulu':''}</option>})}</Select></Field>{cart&&<ScanToggle label="SKU putaway"/>}</div>
 {cart?<><ScanInput external key={cartNo} id="putaway-sku" label="SKU putaway" placeholder="Scan / input SKU" disabled={!ready||busy} nextInputId="putaway-qty" onScan={chooseItem}/>
 <div className="koli-cap"><span>Isi kereta</span><span>{cart.items.length} SKU · {num(cart.qty)} pcs</span></div>
 <div className="list-scroll">{cart.items.map(r=>{const p=findItem(s,r.sku),on=item?.sku===r.sku;return <button type="button" key={r.key} aria-pressed={on} disabled={!ready||busy} className={`koli-card ${on?'selected':''}`} onClick={()=>chooseItem(r.sku)}><Box size={20}/><span className="koli-card-body"><span><strong>{name(p)||r.sku}</strong><em>{num(r.qty)} pcs</em></span><span><small className="mono">{r.sku}</small>{isNewSku(p)?<b className="koli-tag wait">SKU baru</b>:<small className="mono">{p?.primaryLocation}</small>}</span></span></button>})}</div></>:<p className="muted putaway-hint">Isi kereta tampil di sini setelah dipilih.</p>}
 </Panel>
 <Panel className="check-work">
 <WorkControl s={s} act={act} user={user} process="PUTAWAY" reference="STAGING" disabled={!carts.length} title={item?name(product)||item.sku:cart?cartNo:'Putaway'} subtitle={item?`${item.sku} · ${num(item.expectedQty)} pcs di kereta`:undefined}/>
 <div className="form-pad">
 {!item&&<Empty title={!cart?'Pilih kereta untuk mulai':!ready?'Lanjutkan kerja untuk memilih SKU':'Pilih atau scan SKU'} description={!cart?'Nomor kereta ada di sebelah kiri.':'Daftar SKU ada di sebelah kiri.'}/>}
 {item&&<div className="putaway-entry">
  <div className="putaway-fields">
   <Field label={`Qty putaway (pcs) · maksimal ${num(maxQty)}`}><div className="qty-max"><input id="putaway-qty" type="number" min="1" max={maxQty} step="1" value={item.qty} disabled={!ready||busy} onChange={e=>setItem({...item,qty:e.target.value})} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();document.getElementById('putaway-location')?.focus()}}}/><Button type="button" variant="secondary" disabled={!ready||busy} onClick={()=>setItem({...item,qty:String(maxQty)})}>Max</Button></div></Field>
   <div className="scan-field">{blocked&&!waiting?<RackPicker key={item.requestId} racks={rackChoices(s,item.sku)} value={item.rack} disabled={!ready||busy} onChange={rack=>setItem(current=>current&&{...current,rack})} hint="Perlu persetujuan SPV. Disimpan sebagai reserve."/>:newSku?<RackPicker key={item.requestId} racks={racks} value={item.rack} disabled={!ready||busy} onChange={rack=>setItem(current=>current&&{...current,rack})}/>:<PutawayDestination destination={destination}/>}<ScanToggle label="Lokasi tujuan putaway"/></div>
  </div>
  {blocked&&<Notice tone={waiting?'blue':'amber'}>{waiting?`Menunggu persetujuan SPV untuk rak ${request.rack}. SKU lain di kereta ini tetap bisa diproses.`:<>{putawayBlockReason(s,item.sku)}{request?.status==='REJECTED'&&` Pengajuan rak ${request.rack} ditolak: ${request.history.at(-1)?.reason||''}`} Pilih rak lain lalu ajukan ke SPV.</>}</Notice>}
  {blocked&&!waiting&&<Button className="putaway-save" disabled={!ready||busy||!item.rack} onClick={askRack}>Ajukan ke SPV</Button>}
  {!rackHidden&&<div><p className="putaway-scan-label">Scan barcode rak</p>
   <div className="putaway-scan"><ScanInput external key={item.requestId} id="putaway-location" label="Lokasi tujuan putaway" placeholder={newSku?'Scan barcode rak, langsung tersimpan':destination?`Scan rak ${destination.code}, langsung tersimpan`:'Lokasi belum tersedia'} allowPhoto disabled={!ready||busy||(!destination&&!newSku)} nextInputId="putaway-sku" onScan={saveLocation}/></div></div>}
  {destination&&<Button className="putaway-save" disabled={!ready||busy} onClick={()=>saveLocation(destination.code)}>Simpan ke {destination.code}</Button>}
 </div>}
 {last&&<Notice tone="green">Tersimpan: {last.sku} · {num(last.qty)} pcs · {last.cartNo} → {last.to}.{last.finished&&' Semua item selesai. Kereta kosong dan dapat dipakai kembali di Receiving.'}</Notice>}
 </div></Panel></div>
 <h2 className="intake-section history">Riwayat</h2>
 <PutawayHistory s={s}/></div>;
}

const dateTime=v=>{if(!v)return '—';const d=new Date(v),p=n=>String(n).padStart(2,'0');return p(d.getDate())+'-'+p(d.getMonth()+1)+'-'+d.getFullYear()+' '+p(d.getHours())+':'+p(d.getMinutes())};
function PutawayHistory({s}){
 const rows=s.movements.filter(m=>m.type==='PUTAWAY').sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
 return <Panel title="Riwayat putaway" subtitle={`${num(rows.length)} penyimpanan · ${num(rows.reduce((n,m)=>n+m.qty,0))} pcs`}>
  <Table pageSize={10} headers={['Waktu','No dokumen','Kereta','SKU / produk',{label:'Qty (pcs)',type:'number'},'Lokasi tujuan','Operator']} empty={!rows.length}>{rows.map(m=>{const product=findItem(s,m.sku);return <tr key={m.movementId}><td>{dateTime(m.createdAt)}</td><td className="mono">{m.refDoc}</td><td>{m.cartNo||'—'}</td><td><strong>{product?name(product):m.sku}</strong><small className="cell-sub mono">{m.sku}</small></td><td>{num(m.qty)}</td><td className="mono strong">{m.toLocation}</td><td>{s.workers.find(w=>w.id===m.userId)?.name||m.userId||'—'}</td></tr>})}</Table>
 </Panel>;
}

export function PutawayDestination({destination}){
 return <section className="putaway-guidance" aria-label="Lokasi putaway aktif">
  <span>Lokasi {destination?.kind||'Utama/Reserve'}</span>
  <div><strong>{destination?.code||'—'}</strong><small>sisa ruang <b>{destination?.free==null?'—':num(destination.free)}</b></small></div>
 </section>;
}
