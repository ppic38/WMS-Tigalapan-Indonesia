import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../src/lib/data.js';
import {importPackingList,receiveKoli,confirmKoliIntake,beginKoliCart,setKoliCheckQty,addFoundItem,addKoliEvidence,finishKoliCheck} from '../src/lib/phase1.js';
import {receiptLines} from '../src/lib/actions.js';
import {startWork} from '../src/lib/productivity.js';

test('Selisih dan item temuan menyimpan bukti video per SKU',()=>{
 const s=seed(),user='OP-IN-01',[a,b]=s.items.map(i=>i.sku),video=id=>({id,name:id+'.mp4',type:'video/mp4',size:10});
 const rc=importPackingList(s,[{vendorName:'V',externalResiNo:'EV',expedition:'Uji',totalKoli:1,vendorKoliNo:'K1',poNumber:'PO',sku:a,qty:20}],'t.csv',user)[0],k=s.kolis.find(k=>k.internalResiNo===rc);
 startWork(s,'RECEIVING',rc,user);receiveKoli(s,rc,k.koliNo,user);confirmKoliIntake(s,rc,user);
 const cart=beginKoliCart(s,k.koliNo,'KRT-1',user);
 setKoliCheckQty(s,k.koliNo,a,'PO',15,'GOOD',user,cart);addKoliEvidence(s,k.koliNo,a,'PO',video('selisih'),user);
 assert.throws(()=>addFoundItem(s,k.koliNo,{sku:b,poNumber:'PO',qty:2,condition:'GOOD'},user,cart),/video/);
 assert.throws(()=>addFoundItem(s,k.koliNo,{sku:a,poNumber:'PO',qty:1,condition:'GOOD',video:video('x')},user,cart),/daftar koli/);
 addFoundItem(s,k.koliNo,{sku:b,poNumber:'PO',qty:2,condition:'GOOD',video:video('temuan')},user,cart);
 assert.deepEqual(receiptLines(k).map(l=>[l.sku,l.variance,l.unexpected]),[[a,-5,false],[b,2,true]]);
 setKoliCheckQty(s,k.koliNo,b,'PO',0,'GOOD',user,cart);assert.deepEqual(k.evidence.map(e=>e.id),['selisih']);
 finishKoliCheck(s,k.koliNo,{[`${a}|PO`]:'SHORT_SHIPMENT'},user);assert.equal(k.status,'DISCREPANCY');assert.equal(k.evidence.length,1);
});

import {initializeSettings,canAccess} from '../src/lib/access.js';
test('Akses Surat jalan mengikuti akses Receiving pada data lama',()=>{
 const s=seed(),role=s.roles.find(r=>r.id==='INBOUND'),user=s.appUsers.find(u=>u.roleId==='INBOUND');
 role.menus=role.menus.filter(m=>m!=='surat-jalan');delete s.suratJalanMenu;initializeSettings(s);
 assert.equal(canAccess(s,user.id,'surat-jalan'),true);
 role.menus=role.menus.filter(m=>m!=='surat-jalan');initializeSettings(s);assert.equal(canAccess(s,user.id,'surat-jalan'),false);
});
