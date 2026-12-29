import React,{useEffect,useState} from 'react';
import {Download,Check,ArrowRight,FileSpreadsheet,Paperclip,AlertCircle} from 'lucide-react';
import {Button,Panel,Table,Modal,num} from '../ui.jsx';
import {validatePackingList,importPackingList,formatShippingDate} from '../lib/phase1.js';
import {parseSuratJalan,suratJalanTemplate} from '../lib/surat-jalan.js';
import {saveAttachment,readAttachment} from '../lib/attachments.js';
import {readUpload,download} from '../lib/files.js';

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const sizeLabel=bytes=>bytes<1048576?`${Math.max(1,Math.round(bytes/1024))} KB`:`${(bytes/1048576).toFixed(1)} MB`;
const ATTACHMENT_LIMIT=10*1024*1024;

function useObjectURL(blob){
 const [url,setURL]=useState('');
 useEffect(()=>{if(!blob){setURL('');return}const next=URL.createObjectURL(blob);setURL(next);return ()=>URL.revokeObjectURL(next)},[blob]);
 return url;
}

function UploadCard({title,hint,accept,icon:Icon,file,onFile}){
 const status=file?.status||'empty';
 return <label className={'upload-card '+status}>
  <span className="upload-card-icon">{status==='done'?<Check size={24}/>:status==='error'?<AlertCircle size={24}/>:<Icon size={24}/>}</span>
  <strong>{title}</strong>
  <span className="upload-card-name">{file?file.name:hint}</span>
  {status==='loading'&&<span className="upload-progress" role="progressbar" aria-label={`Mengunggah ${title}`}><i/></span>}
  <span className="upload-card-state" aria-live="polite">{status==='loading'?'Mengunggah…':status==='done'?`Berhasil diunggah · ${sizeLabel(file.size)}`:status==='error'?file.message:'Klik untuk pilih file'}</span>
  <input aria-label={title} type="file" accept={accept} disabled={status==='loading'} onChange={e=>{onFile(e.target.files[0]);e.target.value=''}}/>
 </label>;
}

export default function SuratJalanUpload({s,act,notify,user,onImported}){
 const [sheet,setSheet]=useState(null),[attachment,setAttachment]=useState(null),[busy,setBusy]=useState(false),[saved,setSaved]=useState(null);
 const thumbnail=useObjectURL(attachment?.status==='done'&&attachment.blob.type.startsWith('image/')?attachment.blob:null);
 const preview=sheet?.status==='done'?sheet.result:null,valid=preview&&preview.rows.length&&!preview.errors.length,ready=valid&&attachment?.status==='done';
 async function sheetChosen(file){
  if(!file)return;const base={name:file.name,size:file.size};setSaved(null);setSheet({...base,status:'loading'});
  try{
   const [input]=await Promise.all([readUpload(file,rows=>parseSuratJalan(rows,s.items)),wait(900)]);
   setSheet({...base,status:'done',input,result:{...validatePackingList(s,input),rejectSkipped:input.rejectSkipped||0}});
  }catch(e){setSheet({...base,status:'error',message:e.message})}
 }
 async function attachmentChosen(file){
  if(!file)return;const base={name:file.name,size:file.size};setSaved(null);
  if(!(file.type.startsWith('image/')||file.type==='application/pdf'))return setAttachment({...base,status:'error',message:'Gunakan foto atau PDF'});
  if(file.size>ATTACHMENT_LIMIT)return setAttachment({...base,status:'error',message:'Maksimal 10 MB'});
  setAttachment({...base,status:'loading'});await wait(900);setAttachment({...base,status:'done',blob:file});
 }
 async function save(){
  setBusy(true);
  try{
   const meta=await saveAttachment(attachment.blob);let ids;
   const ok=await act(d=>{ids=importPackingList(d,sheet.input,sheet.name,user);for(const p of d.packingLists)if(ids.includes(p.receiptId))p.attachment=meta});
   if(ok){setSaved({id:ids[0],resi:preview.rows[0].externalResiNo});setSheet(null);setAttachment(null)}
  }catch(e){notify(e.message,'error')}finally{setBusy(false)}
 }
 const template=()=>download('template-surat-jalan.xlsx',suratJalanTemplate(s.items),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
 const first=preview?.rows[0],unique=key=>new Set(preview.rows.map(r=>r[key])).size;
 const facts=first?[['No Resi',preview.groups.length>1?`${preview.groups.length} resi`:first.externalResiNo],['Vendor',first.vendorName],['Ekspedisi',first.expedition],['Tanggal kirim',formatShippingDate(first.shippingDate)||'-'],['Koli',num(unique('vendorKoliNo'))],['SKU',num(unique('sku'))],['Total pcs',num(preview.rows.reduce((n,r)=>n+(Number(r.qty)||0),0))]]:[];
 if(saved)return <Panel><div className="upload-success" role="status"><span><Check size={34}/></span><h3>Berhasil diunggah</h3><p>Surat jalan {saved.resi} beserta lampirannya sudah tersimpan.</p><div className="head-actions"><Button variant="secondary" onClick={()=>setSaved(null)}>Unggah lagi</Button><Button icon={ArrowRight} onClick={()=>onImported(saved.id)}>Lanjut Unloading</Button></div></div></Panel>;
 return <Panel title="Unggah surat jalan" subtitle="Untuk barang di luar Mini ERP" action={<Button icon={Download} variant="ghost" onClick={template}>Unduh template</Button>}>
  <div className="form-pad">
   <div className="upload-cards">
    <UploadCard title="Surat jalan (Excel)" hint=".xlsx atau .csv" accept=".xlsx,.csv,.tsv" icon={FileSpreadsheet} file={sheet} onFile={sheetChosen}/>
    <UploadCard title="Lampiran resi" hint="Foto atau PDF, maks. 10 MB" accept="image/*,application/pdf" icon={Paperclip} file={attachment} onFile={attachmentChosen}/>
   </div>
   {preview&&<div className="upload-preview">
    <dl>{facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {thumbnail&&<img src={thumbnail} alt="Pratinjau lampiran resi"/>}
    {!!preview.errors.length&&<p className="error-text">{preview.rows.filter(r=>r.errors.length).length} baris perlu diperbaiki. {preview.errors[0]}</p>}
    {!!preview.rejectSkipped&&<p className="muted">{preview.rejectSkipped} baris Reject dilewati.</p>}
    <details className="operational-details" open={!!preview.errors.length}><summary>Lihat rincian item</summary>
     <Table pageSize={10} headers={['Koli','SKU',{label:'Qty',type:'number'},'Validasi']} empty={!preview.rows.length}>{preview.rows.map((r,i)=><tr key={i}><td>{r.vendorKoliNo}</td><td className="mono">{r.sku}</td><td>{r.qty}</td><td>{r.errors.length?<span className="error-text">{r.errors.join('; ')}</span>:'Valid'}</td></tr>)}</Table>
    </details>
   </div>}
   <div className="upload-actions"><span className="muted">{ready?'Siap disimpan':'Kedua file wajib diunggah'}</span><Button icon={Check} disabled={!ready||busy} onClick={save}>{busy?'Menyimpan…':'Simpan surat jalan'}</Button></div>
  </div>
 </Panel>;
}

export function AttachmentButton({attachment,notify,label='Lihat lampiran'}){
 const [blob,setBlob]=useState(null),url=useObjectURL(blob);
 const show=async()=>{try{const file=await readAttachment(attachment.id);if(!file)throw Error('Lampiran tidak ada di perangkat ini.');setBlob(file)}catch(e){notify(e.message,'error')}};
 return <><Button variant="ghost" icon={Paperclip} onClick={show}>{label}</Button>
  {url&&<Modal wide title={attachment.name} onClose={()=>setBlob(null)}><div className="form-pad attachment-view">{attachment.type.startsWith('video/')?<video src={url} controls playsInline/>:attachment.type.startsWith('image/')?<img src={url} alt={attachment.name}/>:<iframe src={url} title={attachment.name}/>}<a href={url} download={attachment.name}>Unduh lampiran</a></div></Modal>}</>;
}
