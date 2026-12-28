import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../src/lib/data.js';
import {importPackingList,receiveKoli,undoReceiveKoli,confirmKoliIntake} from '../src/lib/phase1.js';
import {startWork} from '../src/lib/productivity.js';

test('Terima koli yang salah pencet bisa dibatalkan sebelum konfirmasi',()=>{
 const s=seed(),user='OP-IN-01',line=koli=>({vendorName:'V',externalResiNo:'UNDO',expedition:'Uji',totalKoli:2,vendorKoliNo:koli,poNumber:'PO',sku:s.items[0].sku,qty:5});
 const rc=importPackingList(s,[line('K1'),line('K2')],'t.csv',user)[0],[a,b]=s.kolis.filter(k=>k.internalResiNo===rc),receipt=s.receipts.find(r=>r.internalResiNo===rc);
 const counted=()=>s.workEvents.filter(e=>e.reference===rc).reduce((n,e)=>n+e.qty,0);
 startWork(s,'RECEIVING',rc,user);receiveKoli(s,rc,a.koliNo,user);receiveKoli(s,rc,b.koliNo,user);
 undoReceiveKoli(s,rc,a.koliNo,user);assert.equal(a.arrivedAt,null);assert.equal(counted(),1);assert.equal(receipt.status,'RECEIVING_KOLI');
 assert.throws(()=>undoReceiveKoli(s,rc,a.koliNo,user),/belum diterima/);assert.throws(()=>confirmKoliIntake(s,rc,user),/seluruh koli/);
 undoReceiveKoli(s,rc,b.koliNo,user);assert.equal(counted(),0);assert.equal(receipt.status,'AWAITING_KOLI');assert.equal(receipt.receivedAt,null);
 receiveKoli(s,rc,a.koliNo,user);receiveKoli(s,rc,b.koliNo,user);confirmKoliIntake(s,rc,user);
 assert.throws(()=>undoReceiveKoli(s,rc,a.koliNo,user),/dikonfirmasi/);
});
