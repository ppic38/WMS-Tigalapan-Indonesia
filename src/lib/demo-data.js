import {newId,now,docNo,move,available} from './data.js';
import {activePutawayLocation} from './locations.js';
import {startWork,finishWork} from './productivity.js';
import {openCheckingCart,closeCheckingCart} from './carts.js';
import {importPackingList,receiveKoli,confirmKoliIntake,checkKoliItem,finishKoliCheck,startCartPutaway,selectCartItem,putawayFromCart,shipWithWork} from './phase1.js';
import {saveManualAllocation} from './manual-allocation.js';
import {createCapacityBatches,scanPickingCart,claimPickBatch,pickCartBatchItem,releasePickingCart,openPackingKoli,packingKoliCode,packCartIntoKoli,sealPackingKoli} from './outbound.js';

// Data contoh untuk melihat tampilan tiap halaman. Memakai fungsi proses yang asli dan item dari Master data.
const WORKER='DATA-CONTOH';
const ITEM_COUNT=6;

const freeCart=(s,cartNo)=>!s.checkingCarts?.some(c=>c.cartNo===cartNo&&c.status!=='FINISHED')&&!s.cartRuns?.some(c=>c.cartNo===cartNo&&c.status==='ACTIVE')&&!s.pickingCartRuns?.some(c=>c.cartNo===cartNo&&c.status!=='FINISHED');
function freeCarts(s,count){
 const carts=s.cartMasters.map(c=>c.cartNo).filter(c=>freeCart(s,c));
 for(let n=901;carts.length<count;n++){const cartNo=`KRT-${n}`;if(s.cartMasters.some(c=>c.cartNo===cartNo))continue;s.cartMasters.push({cartNo,capacity:280});carts.push(cartNo)}
 return carts;
}

export function fillDemo(s){
 const items=s.items.filter(i=>{if(i.active===false||!i.primaryLocation)return false;const to=activePutawayLocation(s,i.sku);return to&&(to.free==null||to.free>=100)}).slice(0,ITEM_COUNT);
 if(items.length<5)throw Error('Data contoh perlu minimal 5 item di Master data yang punya lokasi rak dengan ruang kosong');
 const stores=s.stores.filter(st=>st.active&&!st.isDC).slice(0,4);
 if(stores.length<4)throw Error('Data contoh perlu minimal 4 cabang aktif di Master data');
 const queued=s.queue.length,od=structuredClone(s.od);
 s.workers.push({id:WORKER,name:'Data contoh',teamId:s.teams[0].id,active:true});
 const [cartIn,cartOut,cartHold]=freeCarts(s,3),stamp=newId().slice(0,4).toUpperCase();

 // Resi contoh: koli berisi daftar [item, qty].
 const resi=(no,kolis)=>{
  const head={packingListNo:`PL-CONTOH-${no}`,vendorName:'Vendor Contoh',externalResiNo:`CONTOH-${stamp}-${no}`,expedition:'Ekspedisi Contoh',totalKoli:kolis.length};
  return importPackingList(s,kolis.flatMap((rows,k)=>rows.map(([item,qty])=>({...head,vendorKoliNo:`${stamp}-${no}-${k+1}`,poNumber:`PO-CONTOH-${no}`,sku:item.sku,qty}))),'data-contoh.csv',WORKER)[0];
 };
 const kolisOf=id=>s.kolis.filter(k=>k.internalResiNo===id).sort((a,b)=>a.koliNo.localeCompare(b.koliNo));
 const receive=id=>{startWork(s,'RECEIVING',id,WORKER);for(const k of kolisOf(id))receiveKoli(s,id,k.koliNo,WORKER);confirmKoliIntake(s,id,WORKER);finishWork(s,'RECEIVING',id)};
 const check=(k,cartNo,rows,reasons={})=>{
  openCheckingCart(s,cartNo,WORKER);startWork(s,'CHECKING',k.koliNo,WORKER);
  for(const [item,qty,po] of rows)checkKoliItem(s,k.koliNo,item.sku,po,qty,'GOOD',WORKER);
  finishKoliCheck(s,k.koliNo,reasons,WORKER);
 };

 // 1. Resi yang belum diterima (Penerimaan koli).
 resi(1,[[[items[0],20],[items[1],20]],[[items[2],20]]]);
 // 2. Resi sudah diterima, koli menunggu pengecekan isi.
 receive(resi(2,[[[items[3],24],[items[4],24]],[[items[0],12]]]));
 // 3. Selisih penerimaan: muncul di Persetujuan SPV.
 const short=resi(3,[[[items[4],10]]]);receive(short);
 check(kolisOf(short)[0],cartIn,[],{[`${items[4].sku}|PO-CONTOH-3`]:'SHORT_SHIPMENT'});
 closeCheckingCart(s,cartIn,WORKER);
 // 4. Sudah dicek: sebagian disimpan (riwayat Putaway), sisanya menunggu di kereta.
 const done=resi(4,[items.slice(0,3).map(i=>[i,40]),items.slice(3).map(i=>[i,40])]);receive(done);
 kolisOf(done).forEach((k,n)=>check(k,cartIn,(n?items.slice(3):items.slice(0,3)).map(i=>[i,40,'PO-CONTOH-4'])));
 closeCheckingCart(s,cartIn,WORKER);
 startWork(s,'PUTAWAY','STAGING',WORKER);
 const runId=startCartPutaway(s,cartIn,WORKER);
 for(const item of items.slice(0,3)){const row=selectCartItem(s,cartIn,item.sku);putawayFromCart(s,{...row,cartNo:cartIn,runId,qty:row.qty,to:activePutawayLocation(s,item.sku).code},WORKER)}
 finishWork(s,'PUTAWAY','STAGING');
 // Kereta dilepas agar operator lain bisa memprosesnya.
 s.cartRuns.find(r=>r.id===runId).status='FINISHED';

 // 5. Alokasi ke empat cabang: dikirim, siap kirim, siap packing, siap picking.
 const stocked=items.filter(i=>available(s,i.sku)>=20).slice(0,2);
 if(!stocked.length)throw Error('Stok contoh tidak cukup untuk alokasi');
 const picksFor=store=>{
  const allocationNo=saveManualAllocation(s,{storeId:store.storeId,filename:'data-contoh',lines:stocked.map(i=>({sku:i.sku,soq:5,qty:5,stock:available(s,i.sku)}))},WORKER);
  return s.picks.filter(p=>p.allocationNo===allocationNo).map(p=>p.id);
 };
 const batchFor=store=>{
  const pickIds=picksFor(store);
  return createCapacityBatches(s,{pickIds,capacity:280,startLocation:stocked[0].primaryLocation},WORKER);
 };
 const pickAll=(ids,cartNo)=>{
  scanPickingCart(s,cartNo,WORKER);
  for(const id of ids){claimPickBatch(s,id,WORKER);const batch=s.pickBatches.find(b=>b.id===id);
   for(const t of batch.tasks)pickCartBatchItem(s,id,t.id,{sku:t.sku,location:t.location,qty:t.qty,cartNo,requestId:newId()},WORKER);}
  releasePickingCart(s,WORKER);
 };
 const pack=(store,cartNo,no)=>{
  let koliNo;for(let n=no;;n++){koliNo=packingKoliCode(store.storeId,String(n));if(!s.packingKolis.some(k=>k.koliNo===koliNo))break}
  openPackingKoli(s,koliNo,store.storeId,WORKER);
  for(const item of stocked)packCartIntoKoli(s,{koliNo,cartNo,sku:item.sku,qty:5,requestId:newId()},WORKER);
  return sealPackingKoli(s,koliNo,WORKER);
 };
 pickAll(batchFor(stores[0]),cartOut);const shipped=pack(stores[0],cartOut,1);
 startWork(s,'SHIPPING','DISPATCH',WORKER);shipWithWork(s,shipped,WORKER);finishWork(s,'SHIPPING','DISPATCH');
 pickAll(batchFor(stores[1]),cartOut);pack(stores[1],cartOut,1);
 pickAll(batchFor(stores[2]),cartHold);
 batchFor(stores[3]);

 // 6. Kontrol gudang: satu cycle count dan satu retur.
 s.counts.push({id:docNo(s,'CC'),sku:stocked[0].sku,locationCode:stocked[0].primaryLocation,status:'PRIORITY',reason:'Data contoh',createdAt:now()});
 const returnBin=s.locations.find(l=>l.locationCode[0]==='R')?.locationCode;
 if(returnBin){const id=docNo(s,'RT');s.returns.unshift({id,sku:stocked[0].sku,storeId:stores[0].storeId,qty:1,returnReason:'DF-JHT',notes:'Data contoh',status:'NON_SELLABLE',createdAt:now()});move(s,stocked[0].sku,1,null,returnBin,'RETURN',id,WORKER)}

 // Data contoh tidak boleh ikut terkirim ke Mini ERP / Moka.
 s.queue.length=queued;s.od=od;
 s.workers=s.workers.filter(w=>w.id!==WORKER);
 s.demoFill=true;
}
