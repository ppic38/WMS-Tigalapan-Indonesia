import React,{useEffect,useRef,useState} from 'react';
import {Upload,Download,Printer,Check,ArrowRight,Box,ScanLine,FileSpreadsheet,Plus,ChevronDown} from 'lucide-react';
import {Button,PageHead,Panel,Table,Field,Select,Modal,Notice,Product,Badge,num,ScanInput,Empty,SearchBox,sizeLabel,brandName} from '../ui.jsx';
import CartSelect from './CartSelect.jsx';
import {receiptLines} from '../lib/actions.js';
import {receiveKoli,confirmKoliIntake,beginKoliCart,checkKoliItem,setKoliCheckQty,finishKoliCheck} from '../lib/phase1.js';
import {checkingQueue,activeCheckingCart,openCheckingCart,closeCheckingCart,cartBalance} from '../lib/carts.js';
import {receivingQueues} from '../lib/receiving-queues.js';
import {pullResi} from '../lib/integration-client.js';
import IntakeKoliTable from './IntakeKoliTable.jsx';
import {AttachmentButton} from './SuratJalanUpload.jsx';
import {INTAKE_PICK} from './SuratJalan.jsx';
import {activeWork} from '../lib/productivity.js';
import {findItem,norm} from '../lib/data.js';
import {printLabels} from '../lib/files.js';
import WorkControl from '../WorkControl.jsx';
import {EvidenceCell,EvidenceList,FoundItemModal,evidenceFor} from './KoliEvidence.jsx';
import TestingPack from './TestingPack.jsx';
import {OperationalDetails} from '../OperationalUI.jsx';
const reasons={SHORT_SHIPMENT:'Barang kurang',OVER_SHIPMENT:'Barang lebih',WRONG_ITEM:'Barang tidak sesuai',DAMAGED_IN_TRANSIT:'Rusak dalam perjalanan',UNEXPECTED_ITEM:'Item di luar daftar koli'};
export default function Receiving({s,act,notify,user,navigate}){
 const queues=receivingQueues(s),work=activeWork(s,user),[testing,setTesting]=useState(false),[pull,setPull]=useState(null),pulled=useRef(false);
 useEffect(()=>{if(pulled.current)return;pulled.current=true;pullResi({s,act,user}).then(setPull).catch(e=>setPull({error:e.message,rejected:[],errors:[]}))},[]);
 const [stage,setStage]=useState(()=>globalThis.sessionStorage?.getItem(INTAKE_PICK)?'intake':work?.process==='CHECKING'&&queues.checking.some(k=>k.koliNo===work.reference)?'check':queues.intakes.length?'intake':queues.checking.length||s.checkingCarts?.some(c=>c.status==='OPEN'&&(c.userId===user||!c.userId))?'check':'intake'),[selection,setSelected]=useState(()=>work?.process==='RECEIVING'?work.reference:globalThis.sessionStorage?.getItem(INTAKE_PICK)||'');
 useEffect(()=>{sessionStorage.removeItem(INTAKE_PICK)},[]);
 const selected=queues.intakes.some(r=>r.internalResiNo===selection)?selection:'';
 const r=queues.intakes.find(r=>r.internalResiNo===selected),ks=s.kolis.filter(k=>k.internalResiNo===selected),pending=queues.pendingKolis.filter(k=>k.internalResiNo===selected),arrived=ks.filter(k=>k.arrivedAt).length,ready=work?.process==='RECEIVING'&&work.reference===selected;
 // Penanda warna di daftar resi; yang sudah dikerjakan dinaikkan ke atas supaya tidak terlupa.
 const resiList=queues.intakes.map(r=>({r,state:intakeState(s,r.internalResiNo)})).sort((a,b)=>(a.state?.order??9)-(b.state?.order??9)),marked=Object.values(intakeStates).map(x=>({...x,n:resiList.filter(i=>i.state===x).length})).filter(x=>x.n);
 const attachment=s.packingLists?.find(p=>p.receiptId===selected)?.attachment;
 return <div className="receiving-page"><PageHead title="Penerimaan vendor" description="Resi → terima seluruh koli → periksa SKU dan jumlah."><Button variant="secondary" onClick={()=>navigate('reports')}>Buka laporan</Button>{s.testing&&<Button variant="secondary" onClick={()=>setTesting(true)}>Data & panduan testing</Button>}</PageHead>{pull?.error&&<Notice tone="red">Resi Mini ERP belum bisa ditarik: {pull.error}</Notice>}{pull&&(pull.rejected.length>0||pull.errors.length>0)&&<details className="operational-details resi-rejected"><summary>{pull.rejected.length+pull.errors.length} resi Mini ERP perlu diperbaiki sebelum bisa masuk</summary><div>{pull.errors.map(e=><p key={e}>{e}</p>)}{pull.rejected.map(x=><p key={x.expedition+x.externalResiNo}><b>{x.externalResiNo}</b> · {x.reasons.join('; ')}</p>)}</div></details>}{testing&&<Modal wide title="Data & panduan testing" onClose={()=>setTesting(false)}><TestingPack s={s} act={act}/></Modal>}<div className="phase-steps">{[['intake','1','Penerimaan koli (Unloading)'],['check','2','Pengecekan isi koli (Staging In)']].map(([key,step,label])=><button key={key} className={stage===key?'active':''} onClick={()=>setStage(key)}><b>{step}</b>{label}{queues[key==='intake'?'intakes':'checking'].length>0&&<em className="step-badge">{queues[key==='intake'?'intakes':'checking'].length}</em>}</button>)}</div>
 {stage==='check'?<Checking s={s} act={act} user={user} navigate={navigate} notify={notify}/>:<>
 <h2 className="intake-section">Penerimaan saat ini</h2>
 {queues.intakes.length>0&&<Panel><div className="form-pad"><Field label="Nomor resi / kiriman" hint={marked.length?marked.map(x=>`${x.dot} ${x.n} ${x.label.toLowerCase()}`).join('   '):undefined}><Select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Pilih nomor resi</option>{resiList.map(({r,state})=><option key={r.internalResiNo} value={r.internalResiNo} style={state&&{color:state.color,fontWeight:700}}>{state?`${state.dot} `:''}{r.externalResiNo||r.internalResiNo} · {r.vendorName} · {r.expedition}{state?` — ${state.label}`:''}</option>)}</Select></Field>{r&&<div className="receipt-summary"><span><b>{r.vendorName}</b> · {r.expedition}</span><span>{arrived} / {r.expectedKoli} koli diterima</span>{attachment&&<AttachmentButton key={r.internalResiNo} attachment={attachment} notify={notify}/>}<Badge status={r.status}/></div>}</div></Panel>}
 {!r&&queues.intakes.length>0?<Panel className="intake-empty"><Table headers={['Koli vendor','No PO','Urutan','Line SKU','Qty daftar isi resi','Status','Aksi']} empty emptyText="Silakan pilih nomor resi terlebih dahulu">{[]}</Table></Panel>:!r?<Panel className="intake-empty"><Empty title="Tidak ada koli untuk diterima" description="Resi baru dari Mini ERP atau surat jalan akan tampil di sini." action={queues.checking.length?<Button onClick={()=>setStage('check')}>Buka pengecekan isi koli</Button>:<Button variant="secondary" onClick={()=>navigate('surat-jalan')}>Unggah surat jalan</Button>}/></Panel>:<Panel className="intake-work">
 <IntakeKoliTable s={s} act={act} user={user} receiptId={selected} kolis={ks} ready={ready} toolbar={picker=><>
  <WorkControl s={s} act={act} user={user} process="RECEIVING" reference={selected} title={`Resi ${r.externalResiNo||r.internalResiNo}`} extra={<><Button variant="secondary" icon={Printer} disabled={!pending.length} onClick={()=>printLabels(pending.map(k=>({code:k.koliNo,label:`${k.vendorKoliNo} · ${k.position} · ${r.externalResiNo||r.internalResiNo}`})))}>Cetak label</Button>{picker}</>}/>
  {pending.length?ready&&<div className="scan-section"><ScanInput key={selected} label="Kode koli vendor" placeholder="Scan / input nomor koli" allowPhoto submitLabel="Terima koli" onScan={code=>act(d=>receiveKoli(d,selected,code,user),'Koli fisik tercatat; riwayat tersedia di Laporan')}/></div>:<Notice tone="green">Seluruh koli fisik telah diterima. Konfirmasi jumlah untuk membuka pengecekan isi koli.</Notice>}
 </>}/>
 <div className="panel-footer"><strong>{arrived} / {r.expectedKoli} koli diterima</strong><Button icon={Check} disabled={!ready||arrived!==r.expectedKoli||!ks.length} onClick={async()=>{const ok=await act(d=>confirmKoliIntake(d,selected,user),'Penerimaan selesai; lanjut pengecekan isi koli.');if(ok)setStage('check')}}>Konfirmasi penerimaan koli</Button></div></Panel>}<h2 className="intake-section history">Riwayat</h2><IntakeHistory s={s} notify={notify}/></>}

 </div>;
}
const intakeStates={PAUSED:{order:0,dot:'🟠',label:'Dijeda',color:'#b45309'},UNFINISHED:{order:1,dot:'🔴',label:'Belum selesai',color:'#b91c1c'},RUNNING:{order:2,dot:'🟢',label:'Berjalan',color:'#137a43'}};
// null = resi belum pernah dikerjakan.
export function intakeState(s,id){
 const sessions=(s.workSessions||[]).filter(w=>w.process==='RECEIVING'&&w.reference===id);
 if(sessions.some(w=>w.status==='RUNNING'))return intakeStates.RUNNING;
 if(sessions.some(w=>w.status!=='CLOSED'))return intakeStates.PAUSED;
 return sessions.length||s.kolis.some(k=>k.internalResiNo===id&&k.arrivedAt)?intakeStates.UNFINISHED:null;
}
// Nama item di atas, kode SKU di bawahnya.
function ItemName({sku,item}){return <div className="product"><span className="swatch" style={{background:item?.hex||'#e3e8ee'}}></span><div><strong>{item?.itemName||sku}{item?.size!=null&&` / ${sizeLabel(item.size)}`}</strong><span className="mono">{sku}</span></div></div>}
ItemName.filterValue=({sku,item})=>[item?.itemName,sku].filter(Boolean).join(' ');
const poLabel=k=>k.mrpNo?`PO ${k.mrpNo}`:k.koliNo;
const dateTime=v=>{if(!v)return '—';const d=new Date(v),p=n=>String(n).padStart(2,'0');return p(d.getDate())+'-'+p(d.getMonth()+1)+'-'+d.getFullYear()+' '+p(d.getHours())+':'+p(d.getMinutes())};
// Satu baris per resi yang kolinya sudah (sebagian) diterima.
function IntakeHistory({s,notify}){
 const [detail,setDetail]=useState(null);
 const worker=id=>s.workers.find(w=>w.id===id)?.name||'—';
 const rows=s.receipts.filter(r=>r.receivedAt||r.intakeConfirmedAt).map(r=>{const ks=s.kolis.filter(k=>k.internalResiNo===r.internalResiNo),arrived=ks.filter(k=>k.arrivedAt),last=arrived.reduce((a,k)=>!a||k.arrivedAt>a.arrivedAt?k:a,null);
  return {r,po:[...new Set(ks.map(k=>k.mrpNo).filter(Boolean))].join(', ')||'—',arrived:arrived.length,pcs:arrived.reduce((n,k)=>n+k.expectedItems.reduce((m,l)=>m+l.qtyExpected,0),0),at:r.intakeConfirmedAt||last?.arrivedAt||r.receivedAt,by:s.workers.find(w=>w.id===(r.intakeConfirmedBy||last?.arrivedBy))?.name||'—',attachment:s.packingLists?.find(p=>p.receiptId===r.internalResiNo)?.attachment}}).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
 return <Panel title="Riwayat penerimaan koli" subtitle={rows.length+' resi'}>
  <Table pageSize={10} headers={['No Resi','No PO','Vendor','Ekspedisi',{label:'Koli',type:'number'},{label:'Qty (pcs)',type:'number'},'Waktu terima','Penerima','Status','Lampiran','Rincian']} empty={!rows.length}>{rows.map(({r,po,arrived,pcs,at,by,attachment})=><tr key={r.internalResiNo}><td className="mono strong">{r.externalResiNo||r.internalResiNo}</td><td>{po}</td><td>{r.vendorName}</td><td>{r.expedition}</td><td>{arrived} / {r.expectedKoli}</td><td>{num(pcs)}</td><td>{dateTime(at)}</td><td>{by}</td><td><Badge status={r.status}/></td><td>{attachment?<AttachmentButton attachment={attachment} notify={notify}/>:'—'}</td><td><Button variant="secondary" onClick={()=>setDetail(r)}>Lihat</Button></td></tr>)}</Table>
  {detail&&<Modal wide title={`Detail resi ${detail.externalResiNo||detail.internalResiNo}`} subtitle={`${detail.vendorName} · ${detail.expedition}`} onClose={()=>setDetail(null)}><Table pageSize={10} headers={['Koli','No PO','SKU / produk',{label:'Qty (pcs)',type:'number'},'Waktu terima','Penerima']}>{s.kolis.filter(k=>k.internalResiNo===detail.internalResiNo).flatMap(k=>k.expectedItems.map((l,i)=><tr key={`${k.koliNo}|${i}`}><td><b className="mono">{k.vendorKoliNo||k.koliNo}</b></td><td>{k.mrpNo||'—'}</td><td><Product sku={l.sku} item={findItem(s,l.sku)}/></td><td>{num(l.qtyExpected)}</td><td>{k.arrivedAt?dateTime(k.arrivedAt):'Belum diterima'}</td><td>{k.arrivedAt?worker(k.arrivedBy):'—'}</td></tr>))}</Table></Modal>}
 </Panel>;
}
export function Checking({s,act,user,navigate,notify}){
 const queue=checkingQueue(s),work=activeWork(s,user);
 const [selected,setSelected]=useState(()=>work?.process==='CHECKING'&&queue.some(k=>k.koliNo===work.reference)?work.reference:''),[search,setSearch]=useState('');
 const k=queue.find(k=>k.koliNo===selected),receipts=new Map(s.receipts.map(r=>[r.internalResiNo,r]));
 const visible=queue.filter(k=>norm([k.koliNo,k.vendorKoliNo,k.mrpNo,k.internalResiNo,receipts.get(k.internalResiNo)?.externalResiNo,receipts.get(k.internalResiNo)?.vendorName].join(' ')).includes(norm(search)));
 return <>
 <h2 className="intake-section">Pengecekan saat ini</h2>
 <CheckingCartControl s={s} act={act} user={user}/>
 <div className="receiving-layout checking-layout"><OperationalDetails key={selected||'pilih'} title={k?`Ganti koli · ${k.vendorKoliNo||k.koliNo}`:'Pilih koli menunggu'} className={!k?'required-choice':''}><Panel className="koli-list">
 <div className="koli-search"><SearchBox value={search} onChange={setSearch} placeholder="Cari koli, resi, PO, atau vendor…"/></div>
 <div className="koli-cap"><span>Menunggu dicek</span><span>{visible.length} koli</span></div>
 <div className="list-scroll">{visible.map(k=>{const r=receipts.get(k.internalResiNo),session=s.workSessions.find(w=>w.process==='CHECKING'&&w.reference===k.koliNo&&w.status!=='CLOSED'),locked=Boolean(session&&session.userId!==user),[tone,label]=session&&session.status!=='RUNNING'?['pause','Dijeda']:session||k.status==='CHECKING'?['run','Diperiksa']:['wait','Menunggu'];
  return <button disabled={locked} type="button" aria-pressed={selected===k.koliNo} key={k.koliNo} className={`koli-card ${selected===k.koliNo?'selected':''}`} onClick={()=>setSelected(k.koliNo)}><Box size={20}/><span className="koli-card-body"><span><strong>{k.vendorKoliNo||k.koliNo}</strong><em>{k.expectedItems.length} SKU</em></span><small className="koli-resi">Resi {r?.externalResiNo||k.internalResiNo}</small><span><small>{poLabel(k)} · {r?.vendorName}</small><b className={`koli-tag ${tone}`}>{label}</b></span>{locked&&<small>Operator: {session.userName}</small>}</span></button>})}
 {!visible.length&&<Empty title={search?'Nomor koli tidak ditemukan':'Tidak ada koli menunggu pengecekan'} description={search?'Cari nomor koli, resi, PO, atau vendor.':'Koli yang sudah diterima lengkap akan tampil di sini.'}/>}</div>
 </Panel></OperationalDetails>
 {k?<KoliCheck key={`${k.koliNo}|${user}`} s={s} k={k} receipt={receipts.get(k.internalResiNo)} act={act} user={user} notify={notify} onFinished={()=>setSelected('')}/>:<Panel><Empty title="Pilih koli yang menunggu" description="Setelah memilih koli, masukkan nomor kereta lalu scan SKU dan qty."/></Panel>}
 </div>
 <h2 className="intake-section history">Riwayat</h2><CheckHistory s={s} notify={notify}/></>;
}
const gap=n=>n>0?'+'+num(n):num(n);
function CheckLines({s,koli,notify,columnPicker}){
 return <Table columnPicker={columnPicker} headers={['SKU / produk',{label:'Qty resi',type:'number'},{label:'Diterima',type:'number'},{label:'Rusak',type:'number'},{label:'Selisih',type:'number'},'Alasan','Bukti video']}>{koli.closedLines.map(l=>{const videos=evidenceFor(koli,l.sku,l.poNumber);return <tr key={l.sku+l.poNumber}><td><Product sku={l.sku} item={findItem(s,l.sku)}/></td><td>{l.expected}</td><td>{l.received}</td><td>{l.bad}</td><td className={l.variance?'error-text':''}>{gap(l.variance)}</td><td>{reasons[l.reason]||'—'}</td><td>{videos.length?<EvidenceList items={videos} notify={notify}/>:'—'}</td></tr>})}</Table>;
}
// Riwayat cek dikelompokkan per resi: kartu resi, daftar koli, lalu rincian item.
function CheckByResi({s,notify,rows}){
 const [resi,setResi]=useState(''),[koliNo,setKoliNo]=useState('');
 const groups=[...new Set(rows.map(row=>row.k.internalResiNo))].map(id=>{const done=rows.filter(row=>row.k.internalResiNo===id),all=s.kolis.filter(k=>k.internalResiNo===id),total=key=>done.reduce((n,{k})=>n+k.closedLines.reduce((m,l)=>m+l[key],0),0);return {id,r:done[0].r,done,all,received:total('received'),expected:total('expected'),variance:total('variance'),bad:total('bad')}});
 if(!groups.length)return <Empty title="Belum ada data"/>;
 return <div className="resi-history">{groups.map(g=>{const open=resi===g.id;return <article key={g.id} className={open?'open':''}>
  <button type="button" className="resi-card" aria-expanded={open} onClick={()=>{setResi(open?'':g.id);setKoliNo('')}}>
   <span className="resi-name"><strong>Resi {g.r?.externalResiNo||g.id}</strong><small>{g.r?.vendorName||'—'} · {[...new Set(g.all.map(k=>k.mrpNo).filter(Boolean))].map(no=>'PO '+no).join(', ')||'Tanpa PO'}</small></span>
   <span><small>Total koli</small><strong>{num(g.all.length)}</strong></span>
   <span><small>Sudah dicek</small><strong>{num(g.done.length)} / {num(g.all.length)}</strong></span>
   <span><small>Diterima / resi</small><strong>{num(g.received)} / {num(g.expected)}</strong></span>
   <span><small>Selisih</small><strong className={g.variance?'error-text':''}>{gap(g.variance)}{g.bad>0&&` · rusak ${num(g.bad)}`}</strong></span>
   <ChevronDown size={18}/>
  </button>
  {open&&<ul className="resi-kolis">{g.all.map(k=>{const row=g.done.find(d=>d.k.koliNo===k.koliNo),shown=row&&koliNo===k.koliNo,sum=key=>k.closedLines.reduce((n,l)=>n+l[key],0);return <li key={k.koliNo}>
   <button type="button" disabled={!row} aria-expanded={!!shown} onClick={()=>setKoliNo(shown?'':k.koliNo)}><Box size={17}/><b className="mono">{k.vendorKoliNo||k.koliNo}</b>{row?<><span>{num(sum('received'))} / {num(sum('expected'))} pcs</span><span className={sum('variance')?'error-text':''}>Selisih {gap(sum('variance'))}</span><span>{dateTime(k.closedAt)} · {row.by}</span><Badge status={k.status}/><ChevronDown size={16}/></>:<span>Belum selesai dicek</span>}</button>
   {shown&&<div className="resi-lines"><CheckLines s={s} koli={k} notify={notify} columnPicker={false}/></div>}
  </li>})}</ul>}
 </article>})}</div>;
}
// Satu baris per koli yang pengecekan isinya sudah diselesaikan.
function CheckHistory({s,notify}){
 const [detail,setDetail]=useState(null),[view,setView]=useState('koli'),sum=(k,key)=>k.closedLines.reduce((n,l)=>n+l[key],0);
 const rows=s.kolis.filter(k=>k.closedAt&&k.closedLines).map(k=>({k,r:s.receipts.find(r=>r.internalResiNo===k.internalResiNo),by:s.workSessions.findLast(w=>w.process==='CHECKING'&&w.reference===k.koliNo)?.userName||'—',videos:k.evidence?.length||0})).sort((a,b)=>String(b.k.closedAt).localeCompare(String(a.k.closedAt)));
 return <Panel title="Riwayat pengecekan isi koli" subtitle={rows.length+' koli'} action={<div className="view-switch" role="group" aria-label="Tampilan riwayat">{[['koli','Per koli'],['resi','Per resi']].map(([id,label])=><button key={id} type="button" aria-pressed={view===id} onClick={()=>setView(id)}>{label}</button>)}</div>}>
  {view==='resi'?<CheckByResi s={s} notify={notify} rows={rows}/>:<Table pageSize={10} headers={['Koli','No PO','Resi / vendor',{label:'Diterima / resi',type:'number'},{label:'Selisih',type:'number'},'Waktu cek','Status','Rincian']} empty={!rows.length}>{rows.map(({k,r,by,videos})=><tr key={k.koliNo}><td><b className="mono">{k.vendorKoliNo||k.koliNo}</b></td><td>{k.mrpNo||'—'}</td><td>{r?.externalResiNo||k.internalResiNo}<small className="cell-sub">{r?.vendorName}</small></td><td>{num(sum(k,'received'))} / {num(sum(k,'expected'))}</td><td className={sum(k,'variance')?'error-text':''}>{gap(sum(k,'variance'))}{sum(k,'bad')>0&&<small className="cell-sub">rusak {num(sum(k,'bad'))}</small>}</td><td>{dateTime(k.closedAt)}<small className="cell-sub">{by}</small></td><td><Badge status={k.status}/></td><td><Button variant="secondary" onClick={()=>setDetail(k)}>{videos?`Lihat (${videos} video)`:'Lihat'}</Button></td></tr>)}</Table>}
  {detail&&<Modal wide title={`Hasil cek koli ${detail.vendorKoliNo||detail.koliNo}`} subtitle={`${poLabel(detail)} · ${dateTime(detail.closedAt)}`} onClose={()=>setDetail(null)}><CheckLines s={s} koli={detail} notify={notify}/></Modal>}
 </Panel>;
}
export function CheckingCartControl({s,act,user}){
 const [busy,setBusy]=useState(false),cart=activeCheckingCart(s,user),balance=cart?cartBalance(s,cart.cartNo):null;
 const unclaimed=(s.checkingCarts||[]).filter(c=>c.status==='OPEN'&&!c.userId);
 async function open(value){setBusy(true);try{const ok=await act(d=>openCheckingCart(d,value,user),'Kereta aktif untuk pengecekan beberapa koli');return ok}finally{setBusy(false)}}
 async function close(code){setBusy(true);try{await act(d=>closeCheckingCart(d,code,user),'Kereta di-close. Kereta berisi barang tampil di Putaway; Anda dapat menggunakan kereta baru')}finally{setBusy(false)}}
 return <Panel title="Kereta pengisian" subtitle="Input sekali, gunakan untuk beberapa koli. Close kereta saat akan mengganti kereta atau menyerahkannya ke Putaway."><div className="checking-cart">
 {cart?<div className="active-cart"><Box size={24}/><div><span>Kereta aktif · Open</span><strong>{cart.cartNo}</strong><small>{balance.koliCount} koli · {balance.skuCount} SKU baik · {num(balance.qty)} pcs</small></div><Button icon={Check} disabled={busy} onClick={()=>close(cart.cartNo)}>Close kereta</Button></div>:<CartSelect s={s} user={user} mode="checking" disabled={busy} onPick={open}/>}
 {!!unclaimed.length&&<><Notice>Kereta dari pengecekan sebelumnya tetap tersimpan. Lanjutkan pengisian atau close untuk menyerahkan ke Putaway.</Notice><Table headers={['Nomor kereta',{label:'Qty baik',type:'number'},'Status','Aksi']}>{unclaimed.map(c=><tr key={c.id}><td>{c.cartNo}</td><td>{cartBalance(s,c.cartNo).qty}</td><td>Open</td><td><Button variant="ghost" disabled={busy||!!cart} onClick={()=>open(c.cartNo)}>Lanjutkan pengisian</Button><Button variant="secondary" disabled={busy} onClick={()=>close(c.cartNo)}>Close kereta</Button></td></tr>)}</Table></>}
 </div></Panel>;
}
function KoliCheck({s,k,receipt,act,user,notify,onFinished}){
 const [found,setFound]=useState(false);
 const [po,setPo]=useState(''),[amount,setAmount]=useState(1),[condition,setCondition]=useState('GOOD'),[modal,setModal]=useState(false),[reason,setReason]=useState({});
 const [busy,setBusy]=useState(false),[pending,setPending]=useState(0),[lastScan,setLastScan]=useState(null);
 const cart=activeCheckingCart(s,user),cartNo=cart?.cartNo||'',cartMatches=!!cart;
 const lines=receiptLines(k),work=activeWork(s,user),ready=work?.process==='CHECKING'&&work.reference===k.koliNo;
 const editable=ready&&cartMatches;
 async function setQty(l,kind,input,value){const before=kind==='GOOD'?l.received-l.bad:l.bad,next=value===''?0:Number(value);if(next===before)return;setPending(n=>n+1);try{const ok=await act(d=>setKoliCheckQty(d,k.koliNo,l.sku,l.poNumber,value===''?0:value,kind,user,cartNo),`Qty ${l.sku} tersimpan`);if(!ok&&input)input.value=before||''}finally{setPending(n=>n-1)}}
 const qtyInput=(l,kind,label)=>{const value=kind==='GOOD'?l.received-l.bad:l.bad;return <input key={value} className="qty-input" type="number" inputMode="numeric" min="0" step="1" placeholder="0" aria-label={`${label} ${l.sku}`} defaultValue={value||''} disabled={!editable} onFocus={e=>e.target.select()} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}}} onBlur={e=>setQty(l,kind,e.target,e.target.value)}/>};
 async function scan(code){setPending(n=>n+1);try{const next=await act(d=>checkKoliItem(d,k.koliNo,code,po,amount,condition,user,cartNo),`SKU dan qty tercatat ke kereta ${cartNo}`);if(next)setLastScan({sku:norm(code),qty:amount});return next}finally{setPending(n=>n-1)}}
 return <Panel className="check-work">
 <WorkControl s={s} act={act} user={user} process="CHECKING" reference={k.koliNo} disabled={!cartMatches&&!k.scannedItems.length} title={`Cek isi · ${k.vendorKoliNo||k.koliNo}`} subtitle={`${poLabel(k)} · ${receipt?.vendorName||''} · ${receipt?.externalResiNo||k.internalResiNo}`} idle={cartMatches?'Belum dimulai':'Isi nomor kereta dulu'}/>
 {editable&&<div className="check-guide"><p>Hitung barang lalu <b>ketik jumlahnya</b> di kolom Qty Aktual (tekan Enter). Jumlahnya pas? Klik <b>Sesuai</b>.</p></div>}
 <Table mobileColumns={[0,1,2,3,4,5,6]} pageSize={50} headers={['SKU / produk','Brand',{label:'Qty resi',type:'number'},{label:'Qty Aktual',type:'number'},{label:'Rusak / reject',type:'number'},{label:'Selisih',type:'number'},'Status / bukti video']} empty={!lines.length}>{lines.map(l=><tr key={`${l.sku}|${l.poNumber}`}><td><ItemName sku={l.sku} item={findItem(s,l.sku)}/></td><td>{brandName(findItem(s,l.sku))}</td><td>{l.expected}</td><td><div className="qty-cell">{qtyInput(l,'GOOD','Qty aktual')}<Button variant="ghost" disabled={!editable||l.received>=l.expected} onClick={()=>setQty(l,'GOOD',null,l.expected-l.bad)}>Sesuai</Button></div></td><td>{qtyInput(l,'BAD','Qty rusak')}</td><td className={l.variance?'error-text':''}>{l.variance}</td><td><Badge status={l.discrepancy?'DISCREPANCY':'APPROVED'}>{l.discrepancy?'Perlu diperiksa':'Sesuai'}</Badge><EvidenceCell koli={k} line={l} act={act} user={user} editable={editable} notify={notify}/></td></tr>)}</Table>
 <div className="found-bar"><span>Ada barang di luar daftar koli?</span><Button variant="secondary" icon={Plus} disabled={!editable} onClick={()=>setFound(true)}>Tambah item temuan</Button></div>
 {found&&editable&&<FoundItemModal s={s} koli={k} act={act} user={user} cartNo={cartNo} notify={notify} onClose={()=>setFound(false)}/>}
 {editable&&<details className="operational-details check-scan"><summary>Scan barcode</summary><div><div className="scan-section"><div className="scan-options"><Field label="PO / referensi"><Select value={po} onChange={e=>setPo(e.target.value)}><option value="">Otomatis sesuai SKU</option>{[...new Set(k.expectedItems.map(l=>l.poNumber))].map(po=><option key={po}>{po}</option>)}</Select></Field><Field label="Qty per scan" type="number" min="1" step="1" value={amount} onChange={e=>setAmount(e.target.value)}/><Field label="Kondisi"><Select value={condition} onChange={e=>setCondition(e.target.value)}><option value="GOOD">Baik</option><option value="DAMAGED">Rusak</option><option value="REJECT">Reject</option></Select></Field></div><ScanInput collapsible={false} id="checking-sku" key={`${k.koliNo}|${cartNo}`} label="SKU pengecekan koli" placeholder={`Scan / input SKU ke ${cartNo}`} allowPhoto submitLabel="Simpan scan" onScan={scan}/></div>
 {lastScan&&<div className="operation-last-scan" role="status">Tercatat: <strong>{lastScan.sku}</strong> · {num(lastScan.qty)} pcs · {cartNo}</div>}</div></details>}
 <div className="panel-footer check-finish"><span>{num(lines.reduce((n,l)=>n+l.received,0))} / {num(lines.reduce((n,l)=>n+l.expected,0))} pcs</span><Button icon={Check} disabled={!ready||pending>0||busy||!lines.length} onClick={()=>{setReason({});setModal(true)}}>Selesaikan cek koli</Button></div>
 {modal&&<Modal wide title="Selesaikan pengecekan isi koli" onClose={()=>setModal(false)}><p className="muted">{lines.some(l=>l.discrepancy)?'Pilih alasan selisih untuk diajukan.':`Semua sesuai · ${[k.mrpNo&&`MRP ${k.mrpNo}`,receipt?.vendorName].filter(Boolean).join(' · ')}`}</p>{lines.filter(l=>l.discrepancy).map(l=>{const item=findItem(s,l.sku);return <div className="discrepancy-row" key={`${l.sku}|${l.poNumber}`}><div><strong>{item?.itemName?`${item.itemName}${item.size!=null?` / ${sizeLabel(item.size)}`:''}`:l.sku}</strong><span>MRP {k.mrpNo||l.poNumber||'—'} · {receipt?.vendorName||'—'}</span><span>{l.received} / {l.expected} pcs{l.bad?` · rusak ${l.bad}`:''}</span></div><Select aria-label={`Alasan ${l.sku} ${l.poNumber}`} value={reason[`${l.sku}|${l.poNumber}`]||''} onChange={e=>setReason({...reason,[`${l.sku}|${l.poNumber}`]:e.target.value})}><option value="">Pilih alasan</option>{Object.entries(reasons).map(([key,label])=><option key={key} value={key}>{label}</option>)}</Select></div>})}<div className="modal-actions"><Button variant="secondary" disabled={busy} onClick={()=>setModal(false)}>Kembali</Button><Button disabled={busy||pending>0} onClick={async()=>{setBusy(true);try{const ok=await act(d=>finishKoliCheck(d,k.koliNo,reason,user),'Pengecekan koli selesai. Kereta tetap aktif untuk koli berikutnya; Close kereta saat siap Putaway');if(ok){setModal(false);onFinished()}}finally{setBusy(false)}}}>Konfirmasi selesai</Button></div></Modal>}
 </Panel>;
}
