import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSuratJalan,suratJalanTemplate,suratJalanColumns} from '../src/lib/surat-jalan.js';
import {validatePackingList} from '../src/lib/phase1.js';
import {seed} from '../src/lib/data.js';

test('Surat jalan: nama item dicocokkan ke SKU, baris digabung, Reject dan Total dilewati',()=>{
 const s=seed(),[a,b,c]=s.items;a.itemName='PUTIH 24S PDK XL';b.itemName=c.itemName='NAMA GANDA';
 const line=(koli,name,kind,qty,hpp)=>[koli,'',name,'','',kind,qty,hpp];
 const rows=parseSuratJalan([['Surat Jalan'],['No Resi','SJ-1'],['Ekspedisi','E'],['Tanggal Kirim','26/12/2026'],['No MRP','W47'],['Vendor Produksi','V'],suratJalanColumns,
  line('Koli 9',a.itemName,'Finish Good','10','100.123'),line('Koli 9',a.itemName,'Rework','30','200'),line('Koli 9',b.itemName,'Reject','5',''),line('Koli 10',b.sku,'Finish Good','4',''),['','','','','','','',''],['Total','','','','','','49']],s.items);
 assert.equal(rows.length,2);assert.equal(rows.rejectSkipped,1);
 assert.deepEqual([rows[0].sku,rows[0].qty,rows[0]['hpp/item'],rows[0].totalKoli],[a.sku,40,'175.03',2]);
 assert.deepEqual(validatePackingList(s,rows).errors,[]);
 assert.equal(parseSuratJalan([['No Resi','1'],['Ekspedisi','E'],['Vendor Produksi','V'],suratJalanColumns,line('1','NAMA GANDA','','1','')],s.items)[0].sku,'NAMA GANDA');
});
test('Surat jalan: data atas wajib; format tabel lama tidak dianggap surat jalan',()=>{
 assert.throws(()=>parseSuratJalan([['No Resi',''],suratJalanColumns],[]),/No Resi/);
 assert.equal(parseSuratJalan([['vendorName','sku','qty']],[]),null);
});
test('Template surat jalan berupa file xlsx berisi contoh; contoh ditolak bila belum diganti',()=>{const s=seed(),bytes=suratJalanTemplate(s.items);assert(new TextDecoder().decode(bytes).includes('CONTOH-001'));
 assert.throws(()=>parseSuratJalan([['No Resi','CONTOH-001'],['Ekspedisi','E'],['Vendor Produksi','V'],suratJalanColumns],s.items),/contoh/);assert.equal(new TextDecoder().decode(bytes.slice(0,2)),'PK');assert(bytes.length>3000)});
