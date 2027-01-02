import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from './mapped-fixture.mjs';
import {applyMutation} from '../src/lib/data.js';
import {fillDemo} from '../src/lib/demo-data.js';
import {readyPutawayCarts} from '../src/lib/carts.js';
import {checkingQueue} from '../src/lib/carts.js';
test('Data contoh mengisi semua tahap tanpa mengirim antrean integrasi',()=>{
 const base=seed();for(const l of base.locations)l.capacity=null;for(const [n,i] of base.items.slice(0,8).entries())i.primaryLocation=['A01-1-01','A01-1-02','A01-2-01','A02-1-01'][n%4];
 const s=applyMutation(base,fillDemo);
 assert.equal(s.queue.length,base.queue.length);assert.equal(s.demoFill,true);
 assert(s.receipts.some(r=>r.status==='AWAITING_KOLI'));assert(checkingQueue(s).length);
 assert(readyPutawayCarts(s).length);assert(s.approvals.some(a=>a.type==='RECEIVING'));
 assert(s.pickBatches.some(b=>b.status==='READY'));assert(s.pickBatches.some(b=>b.status==='FINISHED'));
 assert(s.orders.some(o=>o.status==='SHIPPED'));assert(s.orders.some(o=>o.status==='READY'));
 assert(!s.workers.some(w=>w.id==='DATA-CONTOH'));assert(!s.workSessions.some(w=>w.status!=='CLOSED'));
});
