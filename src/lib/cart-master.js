import {cartNumber,cartBalance} from './carts.js';

// Keadaan kereta menurut proses yang sedang memakainya.
export function cartState(s,cartNo){
 const picking=s.pickingCartRuns?.find(c=>c.cartNo===cartNo&&c.status!=='FINISHED');
 if(picking)return {kind:'picking',ownerId:picking.ownerId,open:picking.status==='OPEN',label:picking.status==='OPEN'?'Dipakai Picking':'Menunggu packing'};
 const checking=s.checkingCarts?.find(c=>c.cartNo===cartNo&&c.status!=='FINISHED');
 if(checking?.status==='OPEN')return {kind:'checking',ownerId:checking.userId,open:true,label:'Diisi Receiving'};
 if(checking||s.cartRuns?.some(c=>c.cartNo===cartNo&&c.status==='ACTIVE')||cartBalance(s,cartNo).qty>0)return {kind:'putaway',label:'Menunggu putaway'};
 return {kind:'free',label:'Tersedia'};
}
// Kereta bisa dipilih bila kosong, atau sedang dipegang operator ini pada proses yang sama.
export function cartSelectable(s,cartNo,mode,user){
 const state=cartState(s,cartNo);
 return state.kind==='free'||(state.kind===mode&&state.open&&(!state.ownerId||state.ownerId===user));
}
export function saveCartMaster(s,{cartNo,capacity,editing}){
 const code=cartNumber(cartNo),limit=Number(capacity),found=s.cartMasters.find(c=>c.cartNo===code);
 if(!Number.isSafeInteger(limit)||limit<1)throw Error('Kapasitas minimal 1 pcs');
 if(found&&!editing)throw Error('Nomor kereta sudah ada');
 if(found&&found.capacity!==limit&&cartState(s,code).kind!=='free')throw Error('Kapasitas tidak dapat diubah saat kereta digunakan');
 if(found)found.capacity=limit;else s.cartMasters.push({cartNo:code,capacity:limit});
}
export function deleteCartMaster(s,cartNo){
 const state=cartState(s,cartNo);
 if(state.kind!=='free')throw Error(`${cartNo} sedang digunakan (${state.label}), tidak bisa dihapus`);
 s.cartMasters=s.cartMasters.filter(c=>c.cartNo!==cartNo);
}
