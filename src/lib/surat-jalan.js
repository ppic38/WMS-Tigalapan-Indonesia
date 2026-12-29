// Surat jalan (item yang tidak berasal dari Mini ERP). Format mengikuti unduhan "Penerimaan Warehouse":
// data resi di bagian atas, lalu tabel item per koli.
const SAMPLE_RESI='CONTOH-001';
const text=v=>String(v??'').trim();
const key=v=>text(v).toUpperCase().replace(/\s+/g,' ');
export const suratJalanFields=['No Resi','Ekspedisi','Tanggal Kirim','No MRP','Vendor Produksi','No Koli','No Invoice Vendor'];
export const suratJalanColumns=['No Koli','Warna','Item (MOKA)','Lengan','Size','Jenis','Qty (pcs)','HPP / item','Nilai HPP','Catatan','Kategori','Jenis Lengan dan Ukuran'];

// Mengembalikan null bila matriks bukan format surat jalan (mis. file daftar isi resi satu tabel).
export function parseSuratJalan(matrix,items){
 const cells=matrix.map(row=>Array.from(row,text));
 const head=cells.findIndex(row=>row.some(v=>key(v)==='NO KOLI')&&row.some(v=>key(v)==='QTY (PCS)'));
 if(head<0)return null;
 const meta=Object.fromEntries(cells.slice(0,head).filter(row=>row[0]).map(row=>[key(row[0]),row[1]||'']));
 const info=(...names)=>names.map(n=>meta[key(n)]).find(Boolean)||'';
 const externalResiNo=info('No Resi','No Surat Jalan'),vendorName=info('Vendor Produksi','Vendor'),expedition=info('Ekspedisi');
 const missing=[['No Resi',externalResiNo],['Vendor Produksi',vendorName],['Ekspedisi',expedition]].filter(([,v])=>!v).map(([n])=>n);
 if(missing.length)throw Error('Isi dulu bagian atas surat jalan: '+missing.join(', '));
 if(key(externalResiNo)===SAMPLE_RESI)throw Error('Ganti data contoh dengan data surat jalan Anda, lalu unggah lagi.');
 const column=name=>cells[head].findIndex(v=>key(v)===key(name));
 const at={koli:column('No Koli'),sku:column('SKU'),item:column('Item (MOKA)'),kind:column('Jenis'),qty:column('Qty (pcs)'),hpp:column('HPP / item')};
 // Nama yang dipakai lebih dari satu SKU tidak ditebak; isi SKU-nya pada kolom Item (MOKA).
 const byName=new Map();for(const i of items){const n=key(i.itemName);byName.set(n,byName.has(n)?'':i.sku)}for(const i of items)byName.set(key(i.sku),i.sku);
 const lines=new Map();let rejectSkipped=0;
 for(let index=head+1;index<cells.length;index++){
  const row=cells[index],get=i=>i<0?'':row[i]||'';
  if(key(row[0])==='TOTAL')break;
  const name=get(at.sku)||get(at.item),amount=get(at.qty);
  if(!name&&!amount)continue;
  if(key(get(at.kind))==='REJECT'){rejectSkipped++;continue}
  const vendorKoliNo=get(at.koli),sku=byName.get(key(name))||name,cost=get(at.hpp).replace(',','.');
  const hpp=cost===''?null:Number(cost),count=Number(amount),mergeable=/^\d+$/.test(amount)&&(hpp===null||Number.isFinite(hpp)&&hpp>=0);
  // Item yang sama dalam satu koli digabung: qty dijumlah, HPP rata-rata tertimbang.
  const id=mergeable?key(vendorKoliNo)+'|'+key(sku):'row-'+index,found=lines.get(id);
  if(found){found.value=found.value===null||hpp===null?null:found.value+hpp*count;found.qty+=count}
  else lines.set(id,{vendorKoliNo,sku,qty:mergeable?count:amount,value:hpp===null?null:hpp*count,raw:cost,mergeable,_row:matrix[index].excelRow||index+1});
 }
 const list=[...lines.values()],totalKoli=new Set(list.map(l=>key(l.vendorKoliNo))).size;
 const rows=list.map(l=>({vendorName,shippingDate:info('Tanggal Kirim'),externalResiNo,expedition,totalKoli,vendorKoliNo:l.vendorKoliNo,poNumber:info('No MRP'),mrpNo:info('No MRP'),sku:l.sku,qty:l.qty,
  'hpp/item':!l.mergeable?l.raw:l.value===null||!l.qty?'':String(Math.round(l.value/l.qty*100)/100),_row:l._row}));
 rows.rejectSkipped=rejectSkipped;
 return rows;
}

// Penulis .xlsx minimal (zip tanpa kompresi) untuk template kosong.
const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
const crc32=bytes=>{let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0};
function zip(files){
 const encoder=new TextEncoder(),out=[],central=[];let offset=0;
 const record=(size,values)=>{const b=new Uint8Array(size),v=new DataView(b.buffer);for(const [at,n,width] of values)width===2?v.setUint16(at,n,true):v.setUint32(at,n,true);return b};
 for(const [name,content] of Object.entries(files)){
  const n=encoder.encode(name),data=encoder.encode(content),crc=crc32(data);
  const local=record(30,[[0,0x04034b50],[4,20,2],[14,crc],[18,data.length],[22,data.length],[26,n.length,2]]);
  central.push(record(46,[[0,0x02014b50],[4,20,2],[6,20,2],[16,crc],[20,data.length],[24,data.length],[28,n.length,2],[42,offset]]),n);
  out.push(local,n,data);offset+=local.length+n.length+data.length;
 }
 const size=central.reduce((a,b)=>a+b.length,0),count=Object.keys(files).length;
 out.push(...central,record(22,[[0,0x06054b50],[8,count,2],[10,count,2],[12,size],[16,offset]]));
 const all=new Uint8Array(out.reduce((a,b)=>a+b.length,0));let at=0;for(const part of out){all.set(part,at);at+=part.length}
 return all;
}
const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const cell=(ref,value,style)=>`<c r="${ref}" s="${style}" t="inlineStr"><is><t>${esc(value)}</t></is></c>`;
// Template kosong satu lembar: baris judul kolom saja.
export function sheetTemplate(name,columns,widths){
 const ns='http://schemas.openxmlformats.org',main=ns+'/spreadsheetml/2006/main',rel=ns+'/officeDocument/2006/relationships',head='<?xml version="1.0" encoding="UTF-8"?>';
 const sheet=String(name).replace(/[\\/?*[\]:]/g,' ').slice(0,31);
 return zip({
  '[Content_Types].xml':`${head}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
  '_rels/.rels':`${head}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  'xl/workbook.xml':`${head}<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="${esc(sheet)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  'xl/_rels/workbook.xml.rels':`${head}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
  'xl/styles.xml':`${head}<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`,
  'xl/worksheets/sheet1.xml':`${head}<worksheet xmlns="${main}"><cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${columns.map((c,i)=>cell(String.fromCharCode(65+i)+'1',c,1)).join('')}</row></sheetData></worksheet>`
 });
}
export function suratJalanTemplate(items=[]){
 const letters='ABCDEFGHIJKL',blanks=50,first=13;
 // Contoh isian; No Resi "CONTOH-001" ditolak saat diunggah sebelum diganti.
 const names=items.map(i=>i.itemName),examples=items.filter(i=>names.indexOf(i.itemName)===names.lastIndexOf(i.itemName)).slice(0,2);
 const itemName=i=>examples[i]?.itemName||examples[i]?.sku||items[i]?.sku||'';
 const header=[SAMPLE_RESI,'Nama ekspedisi',new Date().toISOString().slice(0,10).split('-').reverse().join('-'),'W01 COMBED 24S','Nama vendor','Koli 1, 2',''];
 const sample=[['Koli 1','',itemName(0),'','','Finish Good','120','25000'],['Koli 2','',itemName(1),'','','Finish Good','80','25000']];
 const rows=[`<row r="1" ht="26" customHeight="1">${cell('A1','Surat Jalan — Penerimaan Warehouse',1)}</row>`,
  `<row r="2" ht="30" customHeight="1">${cell('A2','Isi data di bagian atas, lalu satu baris per item per koli. Item (MOKA) harus sama dengan nama di Master SKU. Tanggal: DD-MM-YYYY.',2)}</row>`,
  ...suratJalanFields.map((label,i)=>`<row r="${i+4}">${cell('A'+(i+4),label,3)}${cell('B'+(i+4),header[i],4)}<c r="C${i+4}" s="4"/><c r="D${i+4}" s="4"/><c r="E${i+4}" s="4"/></row>`),
  `<row r="12" ht="28" customHeight="1">${suratJalanColumns.map((label,i)=>cell(letters[i]+'12',label,5)).join('')}</row>`,
  ...Array.from({length:blanks},(_,i)=>{const r=first+i;return `<row r="${r}">${[...letters].map(l=>l==='I'?`<c r="I${r}" s="4"><f>IF(G${r}*H${r}=0,"",G${r}*H${r})</f></c>`:(()=>{const value=sample[i]?.[letters.indexOf(l)];return value?(l==='G'||l==='H'?`<c r="${l}${r}" s="4"><v>${value}</v></c>`:cell(l+r,value,4)):`<c r="${l}${r}" s="4"/>`})()).join('')}</row>`})];
 const widths=[20,26,32,12,10,14,14,18,20,22,16,24];
 const merges=['A1:L1','A2:L2',...suratJalanFields.map((_,i)=>`B${i+4}:E${i+4}`)];
 const ns='http://schemas.openxmlformats.org',main=ns+'/spreadsheetml/2006/main',rel=ns+'/officeDocument/2006/relationships';
 const font=(extra,color,size)=>`<font>${extra}<sz val="${size}"/><color rgb="${color}"/><name val="Calibri"/></font>`;
 const fill=color=>`<fill><patternFill patternType="solid"><fgColor rgb="${color}"/></patternFill></fill>`;
 const xf=(f,fl,b)=>`<xf numFmtId="0" fontId="${f}" fillId="${fl}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`;
 const side=n=>`<${n} style="thin"><color rgb="FFD3D8DF"/></${n}>`;
 return zip({
  '[Content_Types].xml':`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
  '_rels/.rels':`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  'xl/workbook.xml':`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Rincian Item" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  'xl/_rels/workbook.xml.rels':`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
  'xl/styles.xml':`<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="${main}"><fonts count="5">${font('','FF1A1A1F',10)}${font('<b/>','FF1A1A1F',15)}${font('<i/>','FF6B7280',9)}${font('<b/>','FF1A1A1F',10)}${font('<b/>','FFFFFFFF',10)}</fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('FFF0F3F6')}${fill('FF2563EB')}</fills><borders count="2"><border/><border>${['left','right','top','bottom'].map(side).join('')}</border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">${xf(0,0,0)}${xf(1,0,0)}${xf(2,0,0)}${xf(3,2,1)}${xf(0,0,1)}${xf(4,3,1)}</cellXfs></styleSheet>`,
  'xl/worksheets/sheet1.xml':`<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="${main}"><cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells></worksheet>`
 });
}
