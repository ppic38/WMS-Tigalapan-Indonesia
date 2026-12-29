import test from 'node:test';
import assert from 'node:assert/strict';
import {assignNewSkuLocation,openRacks,validatePutawayLocation} from '../src/lib/locations.js';

const state=()=>({items:[{sku:'BARU',primaryLocation:'',reserveLocations:[]},{sku:'LAMA',primaryLocation:'A01-1-01',reserveLocations:[]}],
 locations:['A01-1-01','A01-1-02','A01-1-03'].map((locationCode,i)=>({locationCode,allocatable:true,putawayBlocked:i===2})),stock:[{locationCode:'A01-1-01',sku:'LAMA',qty:5}]});

test('rak terbuka: yang kosong dulu, rak penuh sementara tidak ikut',()=>{
 assert.deepEqual(openRacks(state()).map(r=>r.code),['A01-1-02','A01-1-01']);
});
test('SKU baru memakai rak pilihan sebagai lokasi utama',()=>{
 const s=state();assignNewSkuLocation(s,'baru','a01-1-02','u');
 assert.equal(s.items[0].primaryLocation,'A01-1-02');
 assert.equal(s.locationAudit.length,1);
 assert.doesNotThrow(()=>validatePutawayLocation(s,'BARU','A01-1-02',3));
});
test('SKU yang sudah dipetakan tidak berubah; rak tidak sah ditolak',()=>{
 const s=state();assignNewSkuLocation(s,'LAMA','A01-1-02','u');
 assert.equal(s.items[1].primaryLocation,'A01-1-01');
 assert.throws(()=>assignNewSkuLocation(s,'BARU','Z99-9-99','u'));
 assert.throws(()=>assignNewSkuLocation(s,'BARU','A01-1-03','u'));
});
