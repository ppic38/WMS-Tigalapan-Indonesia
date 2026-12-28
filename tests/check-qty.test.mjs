import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../src/lib/data.js';
import {importPackingList,receiveKoli,confirmKoliIntake,beginKoliCart,setKoliCheckQty,parseShippingDate,formatShippingDate} from '../src/lib/phase1.js';
import {receiptLines} from '../src/lib/actions.js';
import {startWork} from '../src/lib/productivity.js';

test('Qty cek koli bisa diisi manual, dikoreksi, dan produktivitas mengikuti',()=>{
 const s=seed(),user='OP-IN-01',sku=s.items[0].sku;
 const rc=importPackingList(s,[{vendorName:'V',externalResiNo:'MANUAL',expedition:'Uji',totalKoli:1,vendorKoliNo:'K1',poNumber:'PO-1',sku,qty:10}],'t.csv',user)[0];
 const k=s.kolis.find(k=>k.internalResiNo===rc);
 startWork(s,'RECEIVING',rc,user);receiveKoli(s,rc,k.koliNo,user);confirmKoliIntake(s,rc,user);beginKoliCart(s,k.koliNo,'KRT-09',user);
 const line=()=>receiptLines(k)[0],set=(n,kind='GOOD')=>setKoliCheckQty(s,k.koliNo,sku,'PO-1',n,kind,user,'KRT-09');
 const counted=()=>s.workEvents.filter(e=>e.process==='CHECKING').reduce((n,e)=>n+e.qty,0);
 set(12);assert.equal(line().received,12);
 set(8);assert.equal(line().received,8);assert.equal(counted(),8);
 set(2,'BAD');assert.equal(line().received,10);assert.equal(line().bad,2);
 set(0,'BAD');set(0);assert.equal(line().received,0);assert.equal(k.scannedItems.length,0);assert.equal(counted(),0);
 assert.throws(()=>set(-1));
});

test('shippingDate memakai DD-MM-YYYY, disimpan ISO, dan tanggal mustahil ditolak',()=>{
 for(const v of ['28-12-2026','28/12/2026','2026-12-28','46384'])assert.equal(parseShippingDate(v),'2026-12-28',v);
 for(const v of ['31-02-2026','12-28-2026','28-12/2026','besok'])assert.equal(parseShippingDate(v),null,v);
 assert.equal(formatShippingDate('2026-12-28'),'28-12-2026');
});
