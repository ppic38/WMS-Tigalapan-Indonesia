import test from 'node:test';
import assert from 'node:assert/strict';
import {planWarehouse,applyWarehouse} from '../src/lib/warehouse-import.js';
import {listedLocations} from '../src/lib/data.js';
import {activePutawayLocation} from '../src/lib/locations.js';
import {storageRacks} from '../src/lib/warehouse-layout.js';

const bin=(id,level,max)=>({id,zona:'Golden Zone',tipe_rak:'Rack',level,bin:id.split('.')[1],status:'Aktif',catatan:max?JSON.stringify({max}):''});
const row=(binCode,item,masuk,keluar=0)=>({bin:binCode,item,qty_masuk:String(masuk),qty_keluar:String(keluar)});
const items=[{sku:'S1',itemName:'Kaos Hitam'},{sku:'S2',itemName:'Kaos Putih'}];
const bins=[bin('A1.1','1',100),bin('A1.2','1'),bin('A1.L','2'),bin('LP1.1','',500),bin('Q1.1','1'),bin('CDC DC','')];
const stock=[row('A1.1','KAOS HITAM',50,10),row('LP1.1','Kaos Hitam',200),row('A1.2','Kaos Putih',5,9),row('Q1.1','Kaos Putih',7),row('A1.L','Tidak Dikenal',3)];

test('import WOS: saldo per rak, pemetaan, dan baris dilewati',()=>{
 const plan=planWarehouse({bins,stock},items);
 assert.equal(plan.pcs,247);
 assert.deepEqual(plan.mapping.get('S1'),['LP1.1','A1.1']);
 assert.equal(plan.mapping.has('S2'),false,'stok karantina tidak menjadi rak utama');
 assert.deepEqual(plan.skipped.map(r=>r.alasan).sort(),['Item tidak ada di Master SKU','Saldo minus']);
 const by=Object.fromEntries(plan.locations.map(l=>[l.locationCode,l]));
 assert.equal(by['A1.1'].capacity,100);assert.equal(by['A1.1'].allocatable,true);
 assert.equal(by['Q1.1'].allocatable,false);assert.equal(by['CDC DC'].allocatable,false);
});

test('import WOS: state memakai kode rak gudang',()=>{
 const s={items:structuredClone(items),locations:[{locationCode:'A01-1-01'},{locationCode:'S01-1-01'}],stock:[]};
 applyWarehouse(s,planWarehouse({bins,stock},s.items),'wos.xlsx','u');
 assert.ok(!s.locations.some(l=>l.locationCode==='A01-1-01'));
 assert.ok(s.locations.some(l=>l.locationCode==='S01-1-01'));
 assert.equal(s.items[0].primaryLocation,'LP1.1');
 assert.equal(activePutawayLocation(s,'S1').code,'LP1.1');
 const a1=storageRacks(s).find(r=>r.id==='A1');
 assert.deepEqual(a1.slots,{'A1.1':[0,0],'A1.2':[1,0],'A1.L':[0,1]});
});

test('lokasi bawaan yang kosong tidak ikut didaftar setelah import',()=>{
 const s={items:structuredClone(items),locations:[{locationCode:'S01-1-01'},{locationCode:'V01-1-01'}],stock:[]};
 applyWarehouse(s,planWarehouse({bins,stock},s.items),'wos.xlsx','u');
 assert.deepEqual(listedLocations(s).map(l=>l.locationCode),bins.map(b=>b.id));
 s.stock.push({sku:'S1',locationCode:'S01-1-01',qty:5});
 assert.ok(listedLocations(s).some(l=>l.locationCode==='S01-1-01'),'tampil lagi saat berisi');
});
