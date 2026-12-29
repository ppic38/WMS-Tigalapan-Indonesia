import {available,findItem,audit,docNo,now,newId,resolveSku} from './data.js';
import {generatePicks} from './actions.js';

// Alokasi manual PPIC dari file SOQ per cabang.
export const SOQ_COLUMNS=['Tanggal SOQ','Category','Items Name','SOQ','KET'];
const key=v=>String(v??'').trim().replace(/\s+/g,' ').toUpperCase();

// Excel menyimpan tanggal sebagai nomor seri; teks DD-MM-YYYY juga diterima.
export function soqDate(value){
 const v=String(value??'').trim();
 if(/^\d{5}(\.\d+)?$/.test(v))return new Date(Date.UTC(1899,11,30)+Math.floor(Number(v))*86400000).toISOString().slice(0,10);
 const dmy=v.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);if(dmy)return `${dmy[3]}-${dmy[2].padStart(2,'0')}-${dmy[1].padStart(2,'0')}`;
 return /^\d{4}-\d{2}-\d{2}$/.test(v)?v:'';
}

export function parseSoq(matrix,s){
 const cells=matrix.map(row=>Array.from(row||[],v=>String(v??'').trim()));
 const head=cells.findIndex(row=>row.some(v=>key(v)==='ITEMS NAME')&&row.some(v=>key(v)==='SOQ'));
 if(head<0)throw Error('Format tidak dikenali. Kolom wajib: '+SOQ_COLUMNS.join(', '));
 const at=name=>cells[head].findIndex(v=>key(v)===key(name));
 const col={date:at('Tanggal SOQ'),category:at('Category'),name:at('Items Name'),sku:at('SKU'),soq:at('SOQ'),ket:at('KET')};
 const byName=new Map();for(const i of s.items){const n=key(i.itemName);byName.set(n,byName.has(n)?null:i)}
 const lines=new Map();let period='';
 for(let index=head+1;index<cells.length;index++){
  const row=cells[index],get=i=>i<0?'':row[i]||'';
  const itemName=get(col.name),sku=get(col.sku),raw=get(col.soq);
  if(!itemName&&!sku)continue;
  if(raw===''||raw==='0')continue;
  period||=soqDate(get(col.date));
  const item=sku?findItem(s,resolveSku(s,sku)):byName.get(key(itemName)),soq=Number(raw),line=matrix[index]?.excelRow||index+1;
  const error=!Number.isSafeInteger(soq)||soq<0?'SOQ harus bilangan bulat':item===null?'Nama item dipakai lebih dari satu SKU, tambahkan kolom SKU':!item?'Item tidak ada di Master data':'';
  const id=item?item.sku:'baris-'+line,found=lines.get(id);
  if(found&&!error){found.soq+=soq;continue}
  lines.set(id,{id,line,sku:item?.sku||sku,itemName:item?.itemName||itemName,category:get(col.category),soq:error?0:soq,ket:get(col.ket),error});
 }
 if(!lines.size)throw Error('Tidak ada baris dengan SOQ di file ini');
 return {period,lines:[...lines.values()].map(l=>{const stock=l.error?0:available(s,l.sku);return {...l,stock,qty:Math.min(l.soq,stock)}})};
}

// Tambah satu item dari popup; item yang sudah ada di daftar dijumlahkan.
export function addSoqLine(s,lines,sku,qty){
 const item=findItem(s,sku),n=Number(qty);
 if(!item)throw Error('Pilih item');
 if(!item.active)throw Error(`${item.sku}: item tidak aktif di Master data`);
 if(!Number.isSafeInteger(n)||n<=0)throw Error('Jumlah harus bilangan bulat lebih dari 0');
 const found=lines.find(l=>l.sku===item.sku&&!l.error),stock=available(s,item.sku),total=(Number(found?.qty)||0)+n;
 if(total>stock)throw Error(`Stok tersedia ${stock} pcs${found?`, sudah ada ${Number(found.qty)||0} pcs di daftar`:''}`);
 if(found)return lines.map(l=>l===found?{...l,qty:total,soq:Math.max(l.soq,total),stock}:l);
 return [...lines,{id:item.sku,sku:item.sku,itemName:item.itemName,category:item.category||'',soq:n,qty:n,ket:'TAMBAHAN',stock,error:''}];
}

export function saveManualAllocation(s,{storeId,period,lines,filename},user){
 const store=s.stores.find(st=>st.storeId===storeId&&st.active&&!st.isDC);
 if(!store)throw Error('Pilih cabang tujuan');
 const picked=lines.filter(l=>!l.error&&Number(l.qty)>0);
 if(!picked.length)throw Error('Tidak ada jumlah yang dapat dialokasikan');
 for(const l of picked){
  const n=Number(l.qty),stock=available(s,l.sku);
  if(!Number.isSafeInteger(n)||n<0)throw Error(`${l.sku}: jumlah alokasi harus bilangan bulat`);
  if(!findItem(s,l.sku)?.active)throw Error(`${l.sku}: item tidak aktif di Master data`);
  if(n>stock)throw Error(`${l.sku}: stok tersedia hanya ${stock} pcs`);
 }
 const id=docNo(s,'AL'),rows=picked.map(l=>({sku:l.sku,storeId,soq:l.soq,allocatedQty:Number(l.qty),needsManualReview:false,note:l.ket||''}));
 const doc={allocationNo:id,status:'CONFIRMED',method:'MANUAL',createdBy:user,createdAt:now(),period:period||now().slice(0,10),filename,lines:rows,availableSnapshot:Object.fromEntries(picked.map(l=>[l.sku,l.stock])),paramSnapshot:structuredClone(rows),id:newId()};
 s.allocations.unshift(doc);
 for(const r of rows)audit(s,{type:'RESERVE',sku:r.sku,qty:r.allocatedQty,fromLocation:'GENERAL',toLocation:'V01-1-01',refDoc:id,userId:user});
 generatePicks(s,doc);
 return id;
}

// Cabang yang sudah punya dokumen dipertahankan agar riwayatnya tetap terbaca.
export function deleteStore(s,storeId){
 const store=s.stores.find(st=>st.storeId===storeId);
 if(!store)throw Error('Cabang tidak ditemukan');
 const used=s.allocations.some(a=>a.lines.some(l=>l.storeId===storeId))||s.picks.some(p=>p.storeId===storeId)||(s.orders||[]).some(o=>o.storeId===storeId);
 if(used)throw Error(`${store.storeName} sudah punya dokumen alokasi atau pengiriman, tidak bisa dihapus`);
 s.stores=s.stores.filter(st=>st!==store);
 for(const map of [s.demand,s.classification,s.oh,s.od,s.safety])for(const k of Object.keys(map||{}))if(k.startsWith(storeId+'_'))delete map[k];
}

export function addStore(s,name){
 const storeName=String(name||'').trim();
 if(!storeName)throw Error('Nama cabang wajib diisi');
 if(s.stores.some(st=>key(st.storeName)===key(storeName)))throw Error('Cabang dengan nama ini sudah ada');
 let n=s.stores.length+1,storeId;do storeId='ST'+String(n++).padStart(2,'0');while(s.stores.some(st=>st.storeId===storeId));
 s.stores.push({storeId,storeName,active:true,isDC:false,mokaOutletId:'',orderCycleDays:7,leadTimeDays:3,priority:s.stores.length+1});
 return storeId;
}
