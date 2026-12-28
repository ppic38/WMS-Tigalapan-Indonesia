import React,{useEffect,useRef,useState} from 'react';
import {ChevronDown,LogOut,UserRound} from 'lucide-react';

export default function ProfileMenu({initials,name,roleName,busy}){
 const [open,setOpen]=useState(false),root=useRef(null),trigger=useRef(null);
 useEffect(()=>{
  if(!open)return;
  const outside=e=>{if(!root.current?.contains(e.target))setOpen(false)};
  const key=e=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}};
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key)};
 },[open]);
 return <div className="profile-menu" ref={root}>
  <button ref={trigger} type="button" className="profile-trigger" aria-haspopup="menu" aria-expanded={open} aria-controls="profile-dropdown" onClick={()=>setOpen(v=>!v)}>
   <span className="avatar top-avatar">{initials}</span>
   <span className="top-user"><strong>{name}</strong><small>{roleName}</small></span>
   <ChevronDown size={16} className="profile-caret"/>
  </button>
  {open&&<div id="profile-dropdown" className="profile-dropdown" role="menu">
   <div className="profile-dropdown-head"><strong>{name}</strong><small>{roleName}</small></div>
   <a role="menuitem" href="#profile" onClick={()=>setOpen(false)}><UserRound size={17}/>Profil saya</a>
   <form action="/logout" method="post"><button role="menuitem" type="submit" className="logout" disabled={busy}><LogOut size={17}/>Keluar</button></form>
  </div>}
 </div>;
}
