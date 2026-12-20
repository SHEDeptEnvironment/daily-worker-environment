const $=i=>document.getElementById(i),LS=localStorage,API=(window.CONFIG||{}).API_URL;
const ymd=d=>d.toLocaleDateString('sv'),today=()=>ymd(new Date());
const dn=d=>new Date(d+'T12:00').toLocaleDateString('id-ID',{weekday:'long'}),fm=d=>d?new Date(d+'T12:00').toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'}):'-';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const S={tasks:[],attendance:[],members:[],groups:[],types:[],settings:[],v:''};
let page='dashboard';
const NAV=[['dashboard','Dashboard','M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],['input','Input pekerjaan','M12 5v14M5 12h14'],['schedule','Jadwal','M3 5h18v16H3zM3 10h18M8 3v4M16 3v4'],['attendance','Kehadiran','M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z'],['reports','Laporan','M6 3h9l4 4v14H6zM9 12h7M9 16h7'],['settings','Pengaturan','M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0']];
$('nav').innerHTML=NAV.map(n=>`<button data-p="${n[0]}"><svg viewBox="0 0 24 24"><path d="${n[2]}"/></svg>${n[1]}</button>`).join('');
$('nav').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.p)};
function go(p){page=p;document.querySelectorAll('.page').forEach(x=>x.classList.toggle('on',x.id==='p-'+p));document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.p===p));$('title').textContent=NAV.find(n=>n[0]===p)[1];render()}
function toast(m,e){const d=document.createElement('div');d.className='toast'+(e?' e':'');d.textContent=m;$('toasts').appendChild(d);setTimeout(()=>d.remove(),3600)}
function sync(s,t){const p=$('sync');p.className='pill '+s;p.querySelector('span').textContent=({ok:'Tersinkron '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}),busy:'Menyimpan…',err:'Gagal terhubung'})[s]}
// ---- API ----
async function req(url,opt){if(!API||API.startsWith('PASTE'))throw Error('API_URL belum diisi di config.js');const j=await(await fetch(url,opt)).json();if(j.error)throw Error(j.error);return j}
const get=a=>req(API+'?action='+a+'&code='+encodeURIComponent(LS.dw_code||''));
const call=p=>req(API,{method:'POST',body:JSON.stringify({...p,code:LS.dw_code})});
async function load(quiet){
  try{sync('busy');const j=await get('all'),old=S.v;Object.assign(S,j);sync('ok');
    if(quiet&&old&&old!==j.v)toast('Data diperbarui oleh pengguna lain');render();return true}
  catch(e){sync('err');$('lerr').textContent=e.message;return false}}
async function put(sheet,row){const k=Object.keys(row)[0],a=S[sheet],i=a.findIndex(x=>x[k]===row[k]);i<0?a.push(row):a[i]=row;render();sync('busy');
  try{S.v=(await call({action:'save',sheet,row})).v;sync('ok')}catch(e){toast(e.message,1);load()}}
async function del(sheet,k,val){S[sheet]=S[sheet].filter(x=>x[k]!==val);render();sync('busy');
  try{S.v=(await call({action:'del',sheet,key:val})).v;sync('ok')}catch(e){toast(e.message,1);load()}}
setInterval(async()=>{if(document.hidden||!LS.dw_user)return;try{const j=await get('ping');if(j.v!==S.v)load(1)}catch(e){sync('err')}},8000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&LS.dw_user)load(1)});
// ---- Login ----
async function doCode(){LS.dw_code=$('lcode').value.trim();$('lerr').textContent='';if(await load())showName()}
function showName(){$('step1').classList.add('hidden');$('step2').classList.remove('hidden');$('lname').innerHTML=S.members.map(m=>`<option>${esc(m.name)}</option>`).join('')}
function doName(){LS.dw_user=$('lname').value;enter()}
function logout(){delete LS.dw_user;$('login').classList.remove('hidden');showName()}
function enter(){$('login').classList.add('hidden');const u=LS.dw_user;$('uname').textContent=u;$('udot').textContent=u.split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase();render()}
const me=()=>LS.dw_user||'';const stamp=()=>({by:me(),at:new Date().toISOString()});
// ---- Helpers ----
const TC={Selesai:'ok','Dalam proses':'wip',Hadir:'ok',Izin:'inf',Sakit:'wip','Tidak hadir':'bad'};
const tag=s=>`<span class="tag ${TC[s]||''}">${esc(s)}</span>`;
const inst=()=>(S.settings.find(x=>x.key==='instansi')||{}).value||'Office Work Management';
function opts(id,items,ph){const el=$(id),v=el.value;el.innerHTML=(ph!=null?`<option value="">${ph}</option>`:'')+items.map(x=>`<option>${esc(x)}</option>`).join('');el.value=v}
const names=k=>S[k].map(x=>x.name);
const by=x=>x.by?`${esc(x.by)}<small>${new Date(x.at).toLocaleString('id-ID',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</small>`:'-';
// ---- Render ----
function render(){if(!LS.dw_user)return;
  $('inst').textContent=inst();$('today').textContent=new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  opts('tpic',names('members'),'Pilih PIC');opts('tgroup',names('groups'),'Pilih kelompok');opts('ttype',names('types'),'Pilih jenis');opts('fpic',names('members'),'Semua PIC');opts('amem',names('members'),'Pilih anggota');opts('rmem',names('members'),'Semua anggota');opts('mgrp',names('groups'),'Tanpa kelompok');
  ({dashboard:rDash,input:rTasks,schedule:rSched,attendance:rAtt,reports:rRep,settings:rSet})[page]()}
function rDash(){const d=today(),ts=S.tasks.filter(t=>t.date===d),done=ts.filter(t=>t.status==='Selesai').length,at=S.attendance.filter(a=>a.date===d),p=ts.length?Math.round(done/ts.length*100):0;
  $('hd').textContent=new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long'});$('hg').textContent='Halo, '+me().split(' ')[0]+'.';
  $('ring').innerHTML=`<div class="ring"><svg width="112" height="112"><circle cx="56" cy="56" r="48" fill="none" stroke="#ffffff30" stroke-width="10"/><circle cx="56" cy="56" r="48" fill="none" stroke="#6ee7a0" stroke-width="10" stroke-linecap="round" stroke-dasharray="${301.6*p/100} 301.6"/></svg><b>${p}%</b></div>`;
  $('stats').innerHTML=[['Total anggota',S.members.length,'#12844a'],['Tugas hari ini',ts.length,'#1c4fa3'],['Tugas selesai',done,'#13683a'],['Hadir hari ini',at.filter(a=>a.status==='Hadir').length,'#b45f06']].map(s=>`<div class="stat" style="--c:${s[2]}"><strong>${s[1]}</strong><span>${s[0]}</span></div>`).join('');
  $('dt').innerHTML=ts.map(t=>`<div class="item"><div><b>${esc(t.desc)}</b><small>${esc(t.pic)} · ${esc(t.time)}</small></div>${tag(t.status)}</div>`).join('')||'<div class="empty">Belum ada pekerjaan hari ini. Tambahkan di menu Input pekerjaan.</div>';
  $('da').innerHTML=['Hadir','Izin','Sakit','Tidak hadir'].map(s=>`<div class="item">${tag(s)}<b>${at.filter(a=>a.status===s).length}</b></div>`).join('');
  const f=[...S.tasks.map(t=>({at:t.at,by:t.by,tx:`${t.pic}: ${t.desc}`})),...S.attendance.map(a=>({at:a.at,by:a.by,tx:`Kehadiran ${a.member}: ${a.status}`}))].filter(x=>x.at).sort((a,b)=>b.at.localeCompare(a.at)).slice(0,6);
  $('feed').innerHTML=f.map(x=>`<div class="item"><div>${esc(x.tx)}<small>oleh ${esc(x.by)} · ${new Date(x.at).toLocaleString('id-ID',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</small></div></div>`).join('')||'<div class="empty">Belum ada aktivitas.</div>'}
function rTasks(){const d=$('fdate').value,p=$('fpic').value,s=$('fstat').value;
  const r=S.tasks.filter(t=>(!d||t.date===d)&&(!p||t.pic===p)&&(!s||t.status===s)).sort((a,b)=>b.date.localeCompare(a.date)||b.at?.localeCompare(a.at));
  $('ttb').innerHTML=r.map(t=>`<tr><td>${fm(t.date)}<small>${dn(t.date)}</small></td><td><b>${esc(t.pic)}</b></td><td>${esc(t.desc)}<small>${esc(t.type||'-')}${t.result?' · '+esc(t.result):''}</small></td><td>${esc(t.time)}</td><td>${tag(t.status)}</td><td>${by(t)}</td><td style="white-space:nowrap"><button class="btn ghost sm" onclick="editTask('${t.id}')">Edit</button> <button class="btn red sm" onclick="delTask('${t.id}')">Hapus</button></td></tr>`).join('')||'<tr><td colspan="7" class="empty">Belum ada pekerjaan yang cocok.</td></tr>'}
$('tf').onsubmit=e=>{e.preventDefault();const id=$('tid').value,date=$('tdate').value,pic=$('tpic').value,time=$('ttime').value;
  if(S.tasks.some(t=>t.id!==id&&t.date===date&&t.pic===pic&&t.time===time))return toast('PIC ini sudah punya tugas di tanggal dan waktu yang sama.',1);
  put('tasks',{id:id||Date.now().toString(36)+Math.random().toString(36).slice(2,5),date,pic,group:$('tgroup').value,type:$('ttype').value,time,desc:$('tdesc').value.trim(),status:$('tstatus').value,result:$('tresult').value.trim(),...stamp()});resetTask();toast('Pekerjaan disimpan.')};
function resetTask(){$('tf').reset();$('tid').value='';$('tdate').value=today();$('tft').textContent='Tambah pekerjaan'}
function editTask(id){const t=S.tasks.find(x=>x.id===id);if(!t)return;$('tid').value=id;$('tdate').value=t.date;$('tpic').value=t.pic;$('tgroup').value=t.group;$('ttype').value=t.type;$('ttime').value=t.time;$('tdesc').value=t.desc;$('tstatus').value=t.status;$('tresult').value=t.result;$('tft').textContent='Edit pekerjaan';scrollTo({top:0,behavior:'smooth'})}
function delTask(id){if(confirm('Hapus pekerjaan ini? Perubahan terlihat oleh semua pengguna.'))del('tasks','id',id)}
function rSched(){const d=$('sdate').value||today(),r=S.tasks.filter(t=>t.date===d).sort((a,b)=>a.time.localeCompare(b.time));
  $('sd').innerHTML=r.map(t=>`<div class="item"><div><b>${esc(t.time)} · ${esc(t.desc)}</b><small>${esc(t.pic)} · ${esc(t.group||'-')}</small></div>${tag(t.status)}</div>`).join('')||'<div class="empty">Tidak ada jadwal pada tanggal ini.</div>';
  const s=new Date(d+'T12:00');s.setDate(s.getDate()-(s.getDay()+6)%7);let h='';
  for(let i=0;i<7;i++){const x=new Date(s);x.setDate(s.getDate()+i);const k=ymd(x);h+=`<div><h4>${x.toLocaleDateString('id-ID',{weekday:'short',day:'2-digit',month:'short'})}</h4>${S.tasks.filter(t=>t.date===k).map(t=>`<div class="t"><b>${esc(t.time)}</b><br>${esc(t.pic)}<br>${esc(t.desc)}</div>`).join('')||'<small class="muted">Kosong</small>'}</div>`}$('sw').innerHTML=h}
const NEED=['Izin','Sakit','Tidak hadir'];
function saveAtt(){const date=$('adate').value,member=$('amem').value,status=$('astat').value,note=$('anote').value.trim();
  if(!date||!member)return toast('Pilih tanggal dan anggota.',1);if(NEED.includes(status)&&!note)return toast('Isi keterangan untuk status ini.',1);
  put('attendance',{id:date+'|'+member,date,member,status,note,...stamp()});$('anote').value='';toast('Kehadiran disimpan.')}
function allPresent(){const date=$('adate').value;if(!date)return toast('Pilih tanggal.',1);S.members.forEach(m=>put('attendance',{id:date+'|'+m.name,date,member:m.name,status:'Hadir',note:'',...stamp()}));toast('Semua anggota ditandai hadir.')}
function editAtt(id){const a=S.attendance.find(x=>x.id===id);$('adate').value=a.date;$('amem').value=a.member;$('astat').value=a.status;$('anote').value=a.note;scrollTo({top:0,behavior:'smooth'})}
function rAtt(){const d=$('hdate').value,m=$('amonth').value||today().slice(0,7);
  $('atb').innerHTML=S.attendance.filter(a=>!d||a.date===d).sort((a,b)=>b.date.localeCompare(a.date)||a.member.localeCompare(b.member)).slice(0,300).map(a=>`<tr><td>${fm(a.date)}<small>${dn(a.date)}</small></td><td><b>${esc(a.member)}</b></td><td>${tag(a.status)}</td><td>${esc(a.note||'-')}</td><td>${by(a)}</td><td style="white-space:nowrap"><button class="btn ghost sm" onclick="editAtt('${esc(a.id)}')">Edit</button> <button class="btn red sm" onclick="if(confirm('Hapus catatan ini?'))del('attendance','id','${esc(a.id)}')">Hapus</button></td></tr>`).join('')||'<tr><td colspan="6" class="empty">Belum ada catatan kehadiran.</td></tr>';
  $('rtb').innerHTML=S.members.map(x=>{const a=S.attendance.filter(r=>r.member===x.name&&r.date.startsWith(m)),c=s=>a.filter(r=>r.status===s).length;return`<tr><td><b>${esc(x.name)}</b></td><td>${c('Hadir')}</td><td>${c('Izin')}</td><td>${c('Sakit')}</td><td>${c('Tidak hadir')}</td><td>${a.length}</td></tr>`}).join('')}
const rrows=()=>{const f=$('rfrom').value,t=$('rto').value,m=$('rmem').value;return S.tasks.filter(x=>(!f||x.date>=f)&&(!t||x.date<=t)&&(!m||x.pic===m)).sort((a,b)=>a.date.localeCompare(b.date))};
function rRep(){const r=rrows(),c=s=>r.filter(t=>t.status===s).length;
  $('rstats').innerHTML=[['Total aktivitas',r.length],['Selesai',c('Selesai')],['Dalam proses',c('Dalam proses')],['Belum dikerjakan',c('Belum dikerjakan')]].map(s=>`<div class="stat"><strong>${s[1]}</strong><span>${s[0]}</span></div>`).join('');
  $('rptb').innerHTML=r.map((t,i)=>`<tr><td>${i+1}</td><td>${fm(t.date)}</td><td>${esc(t.pic)}</td><td>${esc(t.group||'-')}</td><td>${esc(t.type||'-')}</td><td>${esc(t.desc)}</td><td>${esc(t.time)}</td><td>${esc(t.status)}</td><td>${esc(t.result||'-')}</td></tr>`).join('')||'<tr><td colspan="9" class="empty">Tidak ada aktivitas pada rentang ini.</td></tr>'}
function dl(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function csv(){const h=['Tanggal','Hari','PIC','Kelompok','Jenis','Deskripsi','Waktu','Status','Hasil'];dl('Laporan_Daily_Worker.csv','\ufeff'+[h,...rrows().map(t=>[t.date,dn(t.date),t.pic,t.group,t.type,t.desc,t.time,t.status,t.result])].map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n'),'text/csv;charset=utf-8')}
const rm=(sheet,key,l)=>`<div class="item"><b>${esc(l)}</b><button class="btn red sm" onclick="if(confirm('Hapus dari daftar? Riwayat tetap ada.'))del('${sheet}','${key}','${esc(l).replace(/'/g,"\\'")}')">Hapus</button></div>`;
function rSet(){if(document.activeElement!==$('sinst'))$('sinst').value=inst();
  $('ml').innerHTML=S.members.map(m=>`<div class="item"><div><b>${esc(m.name)}</b><small>${esc(m.group||'Tanpa kelompok')}</small></div><button class="btn red sm" onclick="if(confirm('Hapus anggota dari daftar aktif?'))del('members','name','${esc(m.name).replace(/'/g,"\\'")}')">Hapus</button></div>`).join('');
  $('gl').innerHTML=S.groups.map(x=>rm('groups','name',x.name)).join('');$('yl').innerHTML=S.types.map(x=>rm('types','name',x.name)).join('')}
function saveInst(){put('settings',{key:'instansi',value:$('sinst').value.trim()});toast('Identitas disimpan.')}
function addMem(){const n=$('nmem').value.trim();if(!n)return;if(S.members.some(m=>m.name.toLowerCase()===n.toLowerCase()))return toast('Nama sudah terdaftar.',1);put('members',{name:n,group:$('mgrp').value});$('nmem').value=''}
function addSimple(s,i){const n=$(i).value.trim();if(!n)return;if(S[s].some(x=>x.name===n))return toast('Sudah ada.',1);put(s,{name:n});$(i).value=''}
function backup(){dl('Backup_DailyWorker_'+today()+'.json',JSON.stringify(S,null,1),'application/json')}
// ---- Start ----
['tdate','adate','sdate'].forEach(i=>$(i).value=today());$('fdate').value='';$('amonth').value=today().slice(0,7);$('rfrom').value=today().slice(0,8)+'01';$('rto').value=today();
go('dashboard');
(async()=>{if(LS.dw_code&&await load()){S.members.some(m=>m.name===LS.dw_user)?enter():(delete LS.dw_user,showName())}else $('login').classList.remove('hidden')})();
