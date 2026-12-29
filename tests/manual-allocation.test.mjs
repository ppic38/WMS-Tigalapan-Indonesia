import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,migrateState,available} from '../src/lib/data.js';
import {prepareTestingState} from '../src/lib/testing-data.js';
import {parseSoq,saveManualAllocation,addStore,soqDate} from '../src/lib/manual-allocation.js';

const state=()=>{const s=migrateState(prepareTestingState(undefined,seed));s.stock.push({sku:s.items[0].sku,locationCode:s.locations.find(l=>/^[A-P]/.test(l.locationCode)).locationCode,qty:50});return s};
const head=['Tanggal SOQ','Category','Items Name','SOQ','KET'];

test('file SOQ dicocokkan lewat nama item dan dibatasi stok',()=>{
 const s=state(),item=s.items.find(i=>available(s,i.sku)>5);item.itemName='ITEM UNIK';
 const stock=available(s,item.sku);
 const {period,lines}=parseSoq([head,['46385','X',' item unik ',String(stock+10),'REGULAR'],['46385','X','TIDAK ADA','3','REGULAR']],s);
 assert.equal(soqDate('46385'),period);assert.equal(period,'2026-12-29');
 assert.equal(lines[0].sku,item.sku);assert.equal(lines[0].qty,stock);
 assert.match(lines[1].error,/Master data/);
});

test('konfirmasi mereservasi stok dan membuat picking list',()=>{
 const s=state(),item=s.items.find(i=>available(s,i.sku)>5);item.itemName='ITEM UNIK';
 const stock=available(s,item.sku),storeId=addStore(s,'LLO-01 MAMU PALOPO');
 const sheet=parseSoq([head,['29-12-2026','X','ITEM UNIK','5','REGULAR']],s);
 const id=saveManualAllocation(s,{storeId,...sheet,filename:'soq.xlsx'},'USER-ADMIN');
 assert.equal(available(s,item.sku),stock-5);
 assert.equal(s.picks.find(p=>p.allocationNo===id).lines[0].qty,5);
 assert.throws(()=>saveManualAllocation(s,{storeId,period:'',lines:[{...sheet.lines[0],qty:stock}],filename:'x'},'USER-ADMIN'),/stok tersedia/);
});

test('cabang tidak boleh ganda',()=>{const s=state();addStore(s,'Cabang Baru');assert.throws(()=>addStore(s,'cabang  baru'),/sudah ada/)});

test('Operator Inbound boleh membuka Alokasi cabang',async()=>{
 const {canAccess,initializeSettings}=await import('../src/lib/access.js');
 const s=state(),account=s.appUsers.find(u=>u.roleId==='INBOUND');assert.ok(canAccess(s,account.id,'allocation'));
 const old=state();delete old.inboundAllocation;const role=old.roles.find(r=>r.id==='INBOUND');role.menus=role.menus.filter(m=>m!=='allocation');
 initializeSettings(old);assert.ok(old.roles.find(r=>r.id==='INBOUND').menus.includes('allocation'));
});

test('cabang tanpa dokumen bisa dihapus, yang punya dokumen ditolak',async()=>{
 const {deleteStore}=await import('../src/lib/manual-allocation.js');
 const s=state(),id=addStore(s,'Cabang Hapus');s.demand[`${id}_X`]={dad:1};
 deleteStore(s,id);assert.ok(!s.stores.some(st=>st.storeId===id));assert.equal(s.demand[`${id}_X`],undefined);
 const used=s.stores[0].storeId;s.allocations.push({lines:[{storeId:used}]});
 assert.throws(()=>deleteStore(s,used),/tidak bisa dihapus/);
});

test('tambah item per item digabung dan dibatasi stok',async()=>{
 const {addSoqLine}=await import('../src/lib/manual-allocation.js');
 const s=state(),item=s.items.find(i=>available(s,i.sku)>5),stock=available(s,item.sku);
 let lines=addSoqLine(s,[],item.sku,2);lines=addSoqLine(s,lines,item.sku,3);
 assert.equal(lines.length,1);assert.equal(lines[0].qty,5);assert.equal(lines[0].soq,5);
 assert.throws(()=>addSoqLine(s,lines,item.sku,stock),/Stok tersedia/);
 assert.throws(()=>addSoqLine(s,lines,item.sku,0),/lebih dari 0/);
});
