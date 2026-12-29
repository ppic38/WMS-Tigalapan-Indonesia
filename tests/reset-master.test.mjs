import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,keepMasterData,migrateState} from '../src/lib/data.js';
import {prepareTestingState} from '../src/lib/testing-data.js';
import {parseItemLibrary,applyInitialStock} from '../src/lib/stock-init.js';

const fresh=()=>migrateState(prepareTestingState(undefined,seed));
const row=(sku,stock)=>({Category:'COMBED 24S','SKU':sku,'Items Name (Do Not Edit)':'ITEM '+sku,'Brand Name':'Tigalapan','In Stock':String(stock)});

test('reset mempertahankan master dan mengembalikan stok awal',()=>{
 const old=fresh();
 applyInitialStock(old,parseItemLibrary([row('A36-106B03',700),row('A36-106B04',0)]),'item.csv','USER-ADMIN');
 old.stock=[];old.movements.push({type:'PUTAWAY'});
 old.items.find(i=>i.sku==='A36-106B04').primaryLocation=old.locations[0].locationCode;
 const next=keepMasterData(fresh(),old);
 assert.deepEqual(next.items,old.items);assert.deepEqual(next.locations,old.locations);
 assert.equal(next.stock.reduce((n,r)=>n+r.qty,0),700);
 assert.equal(next.movements.filter(m=>m.type==='PUTAWAY').length,0);assert.equal(next.kolis.length,0);
});

test('reset tanpa stok awal tetap menyimpan perubahan master',()=>{
 const old=fresh();old.items[1].itemName='Nama diubah di Master';old.items.shift();
 const next=keepMasterData(fresh(),old);
 assert.equal(next.items[0].itemName,'Nama diubah di Master');assert.equal(next.items.length,old.items.length);
 assert.ok(next.stock.every(r=>next.items.some(i=>i.sku===r.sku)));
 assert.ok(next.kolis.every(k=>k.expectedItems.every(l=>next.items.some(i=>i.sku===l.sku))));
});
