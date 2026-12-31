import test from 'node:test';
import assert from 'node:assert/strict';
import {packingKoliCode} from '../src/lib/outbound.js';
import {dateKey} from '../src/lib/data.js';
test('No koli dua digit dilengkapi toko dan tanggal; selain angka ditolak',()=>{
 assert.equal(packingKoliCode('ST01','7'),'KO-ST01-'+dateKey()+'-07');
 assert.notEqual(packingKoliCode('ST01','07'),packingKoliCode('ST02','07'));
 for(const bad of ['','00','123','A1','1a'])assert.throws(()=>packingKoliCode('ST01',bad),/01 sampai 99/);
});
