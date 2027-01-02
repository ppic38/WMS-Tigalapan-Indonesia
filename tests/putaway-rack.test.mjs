import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from './mapped-fixture.mjs';
import {approve} from '../src/lib/actions.js';
import {requestPutawayRack,rackRequest,rackChoices,activePutawayLocation,putawayBlockReason} from '../src/lib/locations.js';
function full(){const s=seed(),item=s.items[0];item.primaryLocation='A01-1-01';item.reserveLocations=[];s.approvals=[];
 s.locations.find(l=>l.locationCode==='A01-1-01').putawayBlocked=true;return {s,sku:item.sku,item}}
test('Rak pilihan operator baru dipakai setelah disetujui SPV, tanpa tahap Manager',()=>{
 const {s,sku,item}=full();assert.equal(activePutawayLocation(s,sku),null);assert.match(putawayBlockReason(s,sku),/A01-1-01 ditandai penuh, belum ada reserve/);
 const rack=rackChoices(s,sku)[0].code;requestPutawayRack(s,{sku,rack},'OP-IN-01');
 assert.deepEqual(item.reserveLocations,[]);assert.throws(()=>requestPutawayRack(s,{sku,rack},'OP-IN-01'),/menunggu SPV/);
 const id=rackRequest(s,sku).id;assert.throws(()=>approve(s,id,'MANAGER',true,'ok','M'),/peran/);
 approve(s,id,'SPV',true,'Silakan','SPV');
 assert.equal(rackRequest(s,sku).status,'APPROVED');assert.deepEqual(item.reserveLocations,[rack]);assert.equal(item.primaryLocation,'A01-1-01');assert.equal(activePutawayLocation(s,sku).code,rack);
});
test('Pengajuan ditolak tidak mengubah lokasi dan bisa diajukan lagi',()=>{
 const {s,sku,item}=full(),rack=rackChoices(s,sku)[0].code;requestPutawayRack(s,{sku,rack},'OP-IN-01');
 approve(s,rackRequest(s,sku).id,'SPV',false,'Terlalu jauh','SPV');
 assert.equal(rackRequest(s,sku).status,'REJECTED');assert.deepEqual(item.reserveLocations,[]);
 requestPutawayRack(s,{sku,rack},'OP-IN-01');assert.equal(rackRequest(s,sku).status,'PENDING_SPV');
});
