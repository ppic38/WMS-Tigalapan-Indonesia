import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,migrateState} from '../src/lib/data.js';
import {openCheckingCart} from '../src/lib/carts.js';
import {cartState,cartSelectable,saveCartMaster,deleteCartMaster} from '../src/lib/cart-master.js';

const state=()=>migrateState(seed());

test('master kereta berisi minimal lima dan yang dihapus tidak muncul lagi',()=>{
 const s=state();assert.ok(s.cartMasters.length>=5);
 const before=s.cartMasters.length;deleteCartMaster(s,s.cartMasters[0].cartNo);
 assert.equal(migrateState(s).cartMasters.length,before-1);
});

test('kereta yang sedang diisi tidak bisa dipakai proses lain atau dihapus',()=>{
 const s=state(),user=s.workers.find(w=>w.active).id,cartNo=s.cartMasters[0].cartNo;
 openCheckingCart(s,cartNo,user);
 assert.equal(cartState(s,cartNo).label,'Diisi Receiving');
 assert.ok(cartSelectable(s,cartNo,'checking',user));
 assert.ok(!cartSelectable(s,cartNo,'picking',user));
 assert.ok(!cartSelectable(s,cartNo,'checking','OPERATOR-LAIN'));
 assert.throws(()=>deleteCartMaster(s,cartNo),/sedang digunakan/);
 assert.throws(()=>saveCartMaster(s,{cartNo,capacity:100,editing:true}),/tidak dapat diubah/);
 assert.throws(()=>saveCartMaster(s,{cartNo,capacity:100}),/sudah ada/);
});
