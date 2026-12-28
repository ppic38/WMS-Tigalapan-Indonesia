import React from 'react';
import {PageHead,Panel} from '../ui.jsx';

export default function Profile({account,accountRole,approvalRole,worker,menuCount}){
 const rows=[['Nama',account?.name],['Username',account?.username],['Email',account?.email],['Peran',accountRole?.name],['Peran persetujuan',approvalRole],['Operator gudang',worker?.name],['Status',account?.active===false?'Nonaktif':'Aktif'],['Menu yang dapat diakses',menuCount!=null?`${menuCount} menu`:null]];
 return <>
  <PageHead eyebrow="AKUN" title="Profil saya" description="Informasi akun yang sedang dipakai di WMS."/>
  <Panel title="Informasi akun" subtitle="Data akun diatur oleh administrator di User Management.">
   <dl className="profile-grid">{rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||'—'}</dd></div>)}</dl>
  </Panel>
 </>;
}
