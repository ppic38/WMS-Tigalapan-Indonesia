import {norm,now,newId,isSellableCode,locationFields} from './data.js';

// Import lokasi dan stok dari file WOS: sheet MASTER_BIN dan STOK_BIN. Dibaca di browser, tidak dikirim ke mana pun.
export const SHEETS=['MASTER_BIN','STOK_BIN'];

async function zipEntries(buffer){
 const bytes=new Uint8Array(buffer),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let eocd=bytes.length-22;while(eocd>=Math.max(0,bytes.length-65557)&&dv.getUint32(eocd,true)!==0x06054b50)eocd--;
 if(eocd<0)throw Error('Format Excel tidak valid');
 let pos=dv.getUint32(eocd+16,true);const entries=new Map();
 for(let i=0;i<dv.getUint16(eocd+10,true);i++){
  const method=dv.getUint16(pos+10,true),size=dv.getUint32(pos+20,true),len=dv.getUint16(pos+28,true),skip=dv.getUint16(pos+30,true)+dv.getUint16(pos+32,true),offset=dv.getUint32(pos+42,true);
  entries.set(new TextDecoder().decode(bytes.subarray(pos+46,pos+46+len)),{method,size,offset});pos+=46+len+skip;
 }
 return async name=>{
  const e=entries.get(name);if(!e)return '';
  const start=e.offset+30+dv.getUint16(e.offset+26,true)+dv.getUint16(e.offset+28,true);
  let data=bytes.slice(start,start+e.size);
  if(e.method===8)data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  else if(e.method!==0)throw Error('Kompresi Excel belum didukung');
  return new TextDecoder().decode(data);
 };
}
const unescapeXML=v=>v.includes('&')?v.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(_,e)=>e[0]==='#'?String.fromCodePoint(e[1]==='x'?parseInt(e.slice(2),16):Number(e.slice(1))):{amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[e.toLowerCase()]):v;
const textOf=xml=>{let out='';for(const m of xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g))out+=m[1];return unescapeXML(out)};

// Baris pertama sheet menjadi nama kolom.
function sheetRows(xml,shared){
 const rows=[];let head=null;
 for(const row of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)){
  const cells={};
  for(const c of (row[1]||'').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
   const col=/\br="([A-Z]+)/.exec(c[1])?.[1],type=/\bt="(\w+)"/.exec(c[1])?.[1],body=c[2];
   if(!col||!body)continue;
   if(type==='inlineStr'){cells[col]=textOf(body);continue}
   const v=/<v>([^<]*)<\/v>/.exec(body)?.[1];
   if(v!=null)cells[col]=type==='s'?shared[Number(v)]??'':unescapeXML(v);
  }
  if(!head){head=Object.entries(cells);continue}
  if(Object.keys(cells).length)rows.push(Object.fromEntries(head.map(([col,name])=>[name.trim(),cells[col]??''])));
 }
 return rows;
}
export async function readWosWorkbook(buffer){
 const read=await zipEntries(buffer),workbook=await read('xl/workbook.xml'),rels=await read('xl/_rels/workbook.xml.rels');
 const target=new Map([...rels.matchAll(/<Relationship\b[^>]*>/g)].map(([tag])=>[/\bId="([^"]+)"/.exec(tag)?.[1],/\bTarget="([^"]+)"/.exec(tag)?.[1]]));
 const paths=new Map([...workbook.matchAll(/<sheet\b[^>]*>/g)].map(([tag])=>{const path=(target.get(/\br:id="([^"]+)"/.exec(tag)?.[1])||'').replace(/^\//,'');return [unescapeXML(/\bname="([^"]*)"/.exec(tag)?.[1]||''),path.startsWith('xl/')?path:'xl/'+path]}));
 const missing=SHEETS.filter(n=>!paths.has(n));if(missing.length)throw Error('Sheet tidak ditemukan: '+missing.join(', '));
 const shared=[...(await read('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>textOf(m[1]));
 const [bins,stock]=[sheetRows(await read(paths.get('MASTER_BIN')),shared),sheetRows(await read(paths.get('STOK_BIN')),shared)];
 return {bins,stock};
}

function binCapacity(note){try{const max=Number(JSON.parse(note).max);return Number.isSafeInteger(max)&&max>0?max:null}catch{return null}}

// items: isi Master SKU. Item pada STOK_BIN dicocokkan lewat nama item atau SKU.
export function planWarehouse({bins,stock},items){
 if(!items?.length)throw Error('Master SKU masih kosong. Muat Item Library terlebih dahulu.');
 const locations=[],known=new Set();
 for(const b of bins){
  const code=norm(b.id);if(!code||known.has(code))continue;known.add(code);
  locations.push({locationCode:code,...locationFields(code,b),area:String(b.zona||'').trim(),rackType:String(b.tipe_rak||'').trim(),allocatable:isSellableCode(code),capacity:binCapacity(b.catatan),active:norm(b.status)!=='NONAKTIF',putawayBlocked:false});
 }
 if(!locations.length)throw Error('Sheet MASTER_BIN tidak berisi lokasi');
 const bySku=new Map(items.map(i=>[norm(i.sku),i.sku])),byName=new Map(items.map(i=>[norm(i.itemName),i.sku]));
 const balance=new Map();
 for(const r of stock){
  const key=norm(r.bin)+'\t'+norm(r.item||r.sku);
  balance.set(key,(balance.get(key)||0)+(Number(r.qty_masuk)||0)-(Number(r.qty_keluar)||0));
 }
 const rows=new Map(),skipped=[];
 for(const [key,qty] of balance){
  if(!qty)continue;
  const [locationCode,name]=key.split('\t'),sku=byName.get(name)||bySku.get(name);
  const skip=alasan=>skipped.push({lokasi:locationCode,namaItem:name,qty,alasan});
  if(qty<0){skip('Saldo minus');continue}
  if(!known.has(locationCode)){skip('Lokasi tidak ada di MASTER_BIN');continue}
  if(!sku){skip('Item tidak ada di Master SKU');continue}
  if(!Number.isSafeInteger(qty)){skip('Saldo bukan angka bulat');continue}
  const id=sku+'\t'+locationCode,row=rows.get(id);
  if(row)row.qty+=qty;else rows.set(id,{sku,locationCode,qty});
 }
 const result=[...rows.values()],mapping=new Map();
 // Lokasi utama = rak jual dengan stok terbanyak; sisanya reserve.
 for(const r of [...result].sort((a,b)=>b.qty-a.qty||a.locationCode.localeCompare(b.locationCode,undefined,{numeric:true}))){
  if(!isSellableCode(r.locationCode))continue;
  if(!mapping.has(r.sku))mapping.set(r.sku,[]);mapping.get(r.sku).push(r.locationCode);
 }
 return {locations,stock:result,mapping,skipped,pcs:result.reduce((n,r)=>n+r.qty,0)};
}

// Lokasi bawaan aplikasi untuk staging, karantina, retur, dan reservasi tetap dipertahankan.
export function applyWarehouse(s,plan,filename,user){
 const codes=new Set(plan.locations.map(l=>l.locationCode));
 s.locations=[...structuredClone(plan.locations),...s.locations.filter(l=>/^[QRSV]\d{2}-/.test(l.locationCode)&&!codes.has(l.locationCode))];
 s.stock=structuredClone(plan.stock);
 for(const item of s.items){const list=plan.mapping.get(item.sku)||[];item.primaryLocation=list[0]||'';item.reserveLocations=list.slice(1)}
 s.receipts=[];s.kolis=[];delete s.warehouseLayout;
 s.stockInit={id:newId(),filename,at:now(),by:user,items:s.items.length,pcs:plan.pcs,racks:plan.locations.length,stock:structuredClone(plan.stock)};
 return s.stockInit;
}
