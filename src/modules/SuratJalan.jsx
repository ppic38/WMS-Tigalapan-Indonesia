import React from 'react';
import {PageHead} from '../ui.jsx';
import SuratJalanUpload from './SuratJalanUpload.jsx';

export const INTAKE_PICK='wms38-intake-resi';
export default function SuratJalan({s,act,notify,user,navigate}){
 const openIntake=id=>{sessionStorage.setItem(INTAKE_PICK,id);navigate('receiving')};
 return <div className="receiving-page"><PageHead title="Surat jalan" description="Unggah surat jalan dan lampiran resi untuk barang di luar Mini ERP."/><SuratJalanUpload s={s} act={act} notify={notify} user={user} onImported={openIntake}/></div>;
}
