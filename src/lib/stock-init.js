import {norm,now,newId} from './data.js';

// Stok awal dari ekspor "Item Library". Hanya kolom ini yang dibaca.
export const LIBRARY_COLUMNS=['Category','SKU','Items Name (Do Not Edit)','Brand Name','In Stock'];
const CAPACITY=500,BULK_CAPACITY=5000,BULK_FROM=2000,ZONES='ABCDEFGHIJKLMNO';

export function parseItemLibrary(rows){
 if(!rows.length)throw Error('File kosong');
 const missing=LIBRARY_COLUMNS.filter(c=>!(c in rows[0]));
 if(missing.length)throw Error('Kolom tidak ditemukan di file: '+missing.join(', '));
 const items=[],skipped=[],seen=new Set();
 for(const r of rows){
  const sku=norm(r.SKU),itemName=String(r['Items Name (Do Not Edit)']||'').trim(),category=String(r.Category||'').trim(),brand=String(r['Brand Name']||'').trim();
  const raw=String(r['In Stock']||'0').trim(),qty=Number(raw);
  const skip=reason=>skipped.push({kategori:category,sku,namaItem:itemName,qty:raw,alasan:reason});
  if(!sku){if(qty)skip(/REJECT/i.test(category)?'Reject tanpa SKU':'Tanpa SKU');continue}
  if(seen.has(sku)){skip('SKU ganda');continue}
  seen.add(sku);
  const valid=Number.isSafeInteger(qty)&&qty>=0;
  if(!valid)skip('Stok minus atau bukan angka bulat, dimuat sebagai 0');
  items.push({sku,itemName:itemName||sku,category,brand,qty:valid?qty:0});
 }
 if(!items.length)throw Error('Tidak ada baris ber-SKU di file');
 return {items,skipped};
}

const rackCode=(zone,i)=>`${zone}${String(Math.floor(i/20)+1).padStart(2,'0')}-${Math.floor(i%20/5)+1}-${String(i%5+1).padStart(2,'0')}`;

// Sekategori berdekatan; kategori dengan stok terbanyak mendapat rak paling depan (zona A).
export function planRacks(items){
 const total=new Map();for(const i of items)total.set(i.category,(total.get(i.category)||0)+i.qty);
 const ordered=items.filter(i=>i.qty>0).sort((a,b)=>total.get(b.category)-total.get(a.category)||a.category.localeCompare(b.category)||a.sku.localeCompare(b.sku));
 const racks=[],stock=[],mapping=new Map();let bulk=0,normal=0,current=null;
 const open=isBulk=>{
  const index=isBulk?bulk++:normal++;
  if(!isBulk&&index>=ZONES.length*200||isBulk&&index>=200)throw Error('Stok melebihi jumlah rak yang tersedia');
  const rack={code:isBulk?rackCode('P',index):rackCode(ZONES[Math.floor(index/200)],index%200),capacity:isBulk?BULK_CAPACITY:CAPACITY,used:0};
  racks.push(rack);return rack;
 };
 for(const item of ordered){
  const isBulk=item.qty>BULK_FROM,size=isBulk?BULK_CAPACITY:CAPACITY,codes=[];let left=item.qty;
  while(left>0){
   let rack=isBulk?null:current;
   if(!rack||rack.used+Math.min(left,size)>rack.capacity){rack=open(isBulk);if(!isBulk)current=rack}
   const put=Math.min(left,rack.capacity-rack.used);
   rack.used+=put;left-=put;codes.push(rack.code);stock.push({sku:item.sku,locationCode:rack.code,qty:put});
  }
  mapping.set(item.sku,codes);
 }
 // Rak kosong cadangan 10% untuk barang baru.
 for(let spare=Math.ceil(normal*.1);spare>0&&normal<ZONES.length*200;spare--)open(false);
 return {racks,stock,mapping};
}

export function applyInitialStock(s,library,filename,user){
 const plan=planRacks(library.items);
 const location=(code,capacity)=>({locationCode:code,zone:code[0],rack:code.slice(1,3),level:code[4],bin:code.slice(6),allocatable:/^[A-P]/.test(code),capacity,active:true});
 s.items=library.items.map(({qty,...i})=>{const codes=plan.mapping.get(i.sku)||[];return {...i,color:'',sleeve:'',note:'',active:true,abcClass:'',source:'LIBRARY',primaryLocation:codes[0]||'',reserveLocations:codes.slice(1)}});
 s.locations=[...plan.racks.map(r=>location(r.code,r.capacity)),...s.locations.filter(l=>!/^[A-P]/.test(l.locationCode))];
 s.stock=plan.stock;
 // Data contoh yang merujuk SKU lama dikosongkan.
 s.receipts=[];s.kolis=[];s.demand={};s.classification={};s.oh={};s.od={};
 s.stockInit={id:newId(),filename,at:now(),by:user,items:s.items.length,pcs:s.stock.reduce((n,r)=>n+r.qty,0),racks:plan.racks.length,stock:structuredClone(plan.stock)};
 return s.stockInit;
}
