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
  try{sync('busy');const j=await get('all'),old=S.v;Object.assign(S,j);brand();sync('ok');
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
function enter(){loadNews();$('login').classList.add('hidden');const u=LS.dw_user;$('uname').textContent=u;$('udot').textContent=u.split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase();$('tname').textContent=u;$('tdot').textContent=$('udot').textContent;render()}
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
  brand();$('today').textContent=new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  opts('tpic',names('members'),'Pilih PIC');opts('tgroup',names('groups'),'Pilih kelompok');opts('ttype',names('types'),'Pilih jenis');opts('fpic',names('members'),'Semua PIC');opts('amem',names('members'),'Pilih anggota');opts('rmem',names('members'),'Semua anggota');opts('mgrp',names('groups'),'Tanpa kelompok');
  ({dashboard:rDash,input:rTasks,schedule:rSched,attendance:rAtt,reports:rRep,settings:rSet})[page]()}
function rDash(){const d=today(),ts=S.tasks.filter(t=>t.date===d),done=ts.filter(t=>t.status==='Selesai').length,at=S.attendance.filter(a=>a.date===d),p=ts.length?Math.round(done/ts.length*100):0;
  $('hd').textContent=new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long'});$('hg').textContent='Halo, '+me().split(' ')[0]+'.';
  $('ring').innerHTML=`<div class="ring"><svg viewBox="0 0 112 112"><circle cx="56" cy="56" r="48" fill="none" stroke="#ffffff40" stroke-width="10"/><circle cx="56" cy="56" r="48" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-dasharray="${301.6*p/100} 301.6"/></svg><b>${p}%</b></div>`;
  $('stats').innerHTML=[['Total anggota',S.members.length,'#12844a'],['Tugas hari ini',ts.length,'#1c4fa3'],['Tugas selesai',done,'#13683a'],['Hadir hari ini',at.filter(a=>a.status==='Hadir').length,'#b45f06']].map((s,i)=>`<div class="stat"><i class="ic">${['👥','📋','✓','◷'][i]}</i><strong>${s[1]}</strong><span>${s[0]}</span></div>`).join('');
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
// ---- Tema, logo, grafik ----
const LEAF='<svg viewBox="0 0 64 64"><path fill="#fff" d="M47 14C27 14 15 27 16.5 44c.3 3 1.5 5 3 6.5 3.5 1.5 7 1.5 10 .8C43 48.5 50 34 47 14Z"/></svg>';
function theme(t){document.documentElement.dataset.theme=t;LS.dw_theme=t;$('theme').textContent=t==='dark'?'☀ Mode terang':'☾ Mode gelap';if(LS.dw_user)render()}
function toggleTheme(){theme(document.documentElement.dataset.theme==='dark'?'light':'dark')}
function brand(){const g=k=>(S.settings.find(x=>x.key===k)||{}).value;let n=g('instansi'),l=g('logo');
  if(S.settings.length){try{LS.dw_brand=JSON.stringify({n,l})}catch(e){}}else{try{({n,l}=JSON.parse(LS.dw_brand||'{}'))}catch(e){}}
  n=n||'Daily Worker';document.title=n+' | Daily Worker';$('bname').textContent=n;$('eyebrow').textContent=n;$('ltitle').textContent=n;
  {const fv=document.querySelector('link[rel=icon]');if(fv&&l)fv.href=l}document.querySelectorAll('.logo').forEach(e=>{if(l)e.innerHTML='<img alt="Logo" src="'+esc(l)+'">';else if(!e.querySelector('svg'))e.innerHTML=LEAF})}
function upLogo(i){const f=i.files[0];if(!f)return;const im=new Image();im.onload=()=>{const c=document.createElement('canvas'),s=Math.min(1,96/Math.max(im.width,im.height));c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);let u=c.toDataURL('image/png');if(u.length>45000)u=c.toDataURL('image/jpeg',.8);if(u.length>45000)return toast('Logo terlalu kompleks. Pakai gambar yang lebih sederhana.',1);put('settings',{key:'logo',value:u});toast('Logo disimpan.')};im.src=URL.createObjectURL(f);i.value=''}
function rmLogo(){put('settings',{key:'logo',value:''});toast('Logo dihapus.')}
function chart(id,labels,series,lg){const c=$(id),w=c.getBoundingClientRect().width||300,h=220,d=devicePixelRatio||1;c.width=w*d;c.height=h*d;c.style.height=h+'px';
  const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);const cs=getComputedStyle(document.documentElement),mut=cs.getPropertyValue('--mut'),ln=cs.getPropertyValue('--line');
  const tot=labels.map((_,i)=>series.reduce((s,a)=>s+a.v[i],0)),mx=Math.max(4,...tot),p={l:30,r:8,t:10,b:26},ch=h-p.t-p.b,st=(w-p.l-p.r)/Math.max(labels.length,1),bw=Math.min(36,st*.62);
  x.font='11px Inter,sans-serif';x.strokeStyle=ln;x.fillStyle=mut;x.textAlign='right';
  for(let k=0;k<=4;k++){const y=p.t+ch-ch*k/4;x.beginPath();x.moveTo(p.l,y);x.lineTo(w-p.r,y);x.stroke();x.fillText(Math.round(mx*k/4),p.l-6,y+4)}
  x.textAlign='center';labels.forEach((l,i)=>{const cx=p.l+st*(i+.5);let y=p.t+ch;series.forEach(a=>{const bh=a.v[i]/mx*ch;if(!bh)return;x.fillStyle=a.c;x.beginPath();x.roundRect(cx-bw/2,y-bh,bw,bh,4);x.fill();y-=bh});x.fillStyle=mut;x.fillText(l,cx,h-8)});
  if(!tot.some(Boolean))x.fillText('Belum ada data untuk ditampilkan',w/2,h/2);
  $(lg).innerHTML=series.map(a=>`<span><i style="background:${a.c}"></i>${a.n}</span>`).join('')}
const _d=rDash,_a=rAtt;
rDash=function(){_d();ticker();const dd=[...Array(7)].map((_,i)=>{const t=new Date();t.setDate(t.getDate()-6+i);return ymd(t)}),n=s=>dd.map(k=>S.tasks.filter(t=>t.date===k&&t.status===s).length);
  chart('cTask',dd.map(k=>k.slice(8)+'/'+k.slice(5,7)),[{n:'Selesai',c:'#15803d',v:n('Selesai')},{n:'Dalam proses',c:'#4ade80',v:n('Dalam proses')},{n:'Belum dikerjakan',c:'#b6c9bd',v:n('Belum dikerjakan')}],'lgT')};
rAtt=function(){_a();const m=$('amonth').value||today().slice(0,7),ds=[...new Set(S.attendance.filter(a=>a.date.startsWith(m)).map(a=>a.date))].sort(),n=s=>ds.map(k=>S.attendance.filter(a=>a.date===k&&a.status===s).length);
  chart('cAtt',ds.map(k=>k.slice(8)),[{n:'Hadir',c:'#15803d',v:n('Hadir')},{n:'Izin',c:'#4ade80',v:n('Izin')},{n:'Sakit',c:'#a7f3d0',v:n('Sakit')},{n:'Tidak hadir',c:'#b6c9bd',v:n('Tidak hadir')}],'lgA')};
addEventListener('resize',()=>{if(LS.dw_user&&(page==='dashboard'||page==='attendance'))render()});
async function loadNews(){try{S.auto=(await get('news')).news||[];LS.dw_news=JSON.stringify(S.auto)}catch(e){try{S.auto=JSON.parse(LS.dw_news||'[]')}catch(_){S.auto=[]}}if(page==='dashboard')ticker()}
setInterval(()=>{if(LS.dw_user&&!document.hidden)loadNews()},18e5);
function ticker(){const L=[...(S.news||[]).map(n=>({t:n.title,u:n.url,m:1})),...(S.auto||[]).map(n=>({t:n.t,u:n.u}))];
  const h=L.map(n=>`<a${n.u?` href="${esc(n.u)}" target="_blank" rel="noopener"`:''}>${n.m?'<b>Info tim</b>':''}${esc(n.t)}</a>`).join('');
  $('tk').innerHTML=L.length?`<div class="trk" style="animation-duration:${Math.max(40,L.length*8)}s">${h}${h}</div>`:'<span class="muted">Berita belum tersedia. Pastikan Apps Script sudah diperbarui, atau tambahkan info manual di Pengaturan.</span>'}
function addNews(){const t=$('ntit').value.trim();if(!t)return toast('Isi judul info.',1);let u=$('nurl').value.trim();if(u&&!/^https?:\/\//.test(u))u='https://'+u;put('news',{id:Date.now().toString(36),title:t,url:u,...stamp()});$('ntit').value=$('nurl').value='';toast('Info ditambahkan ke teks berjalan.')}
const _s=rSet;rSet=function(){_s();$('nl').innerHTML=(S.news||[]).map(n=>`<div class="item"><div><b>${esc(n.title)}</b><small>${esc(n.url||'Tanpa link')} · oleh ${esc(n.by)}</small></div><button class="btn red sm" onclick="del('news','id','${n.id}')">Hapus</button></div>`).join('')||'<div class="empty">Belum ada info manual.</div>'};
let ci=0,ct;
function slides(){return[...(S.news||[]).map(n=>({c:'Info tim',t:n.title,u:n.url,s:n.by?'Tim '+n.by:'',d:n.at})),...(S.auto||[]).map(n=>{const m=String(n.t).match(/^(.*) - ([^-]+)$/);return{c:n.c||'Lingkungan',t:m?m[1]:n.t,u:n.u,s:n.s||(m?m[2]:''),d:n.d}})].slice(0,14)}
ticker=function(){const L=slides(),el=$('nh');clearTimeout(ct);if(!L.length){el.innerHTML='<div class="nin"><span class="chip">Berita lingkungan</span><h2>Berita belum tersedia</h2><p>Perbarui Apps Script (lihat README) atau tambahkan info manual di Pengaturan.</p></div>';return}
  ci=(ci+L.length)%L.length;const n=L[ci],dt=n.d?new Date(n.d).toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'}):'';
  el.innerHTML=`<div class="nin"><span class="chip">${esc(n.c)}</span><h2>${n.u?`<a href="${esc(n.u)}" target="_blank" rel="noopener">${esc(n.t)}</a>`:esc(n.t)}</h2><p>${n.s?'Sumber: '+esc(n.s):''}${n.s&&dt?' · ':''}${dt}</p><div class="nfoot"><div class="dots">${L.map((_,i)=>`<button class="${i===ci?'on':''}" onclick="nslide(${i})" aria-label="Berita ${i+1}"></button>`).join('')}</div><span class="nd">${new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</span><button class="ar" onclick="nslide(ci-1)" aria-label="Sebelumnya">‹</button><button class="ar" onclick="nslide(ci+1)" aria-label="Berikutnya">›</button></div></div><i class="prog" style="animation-duration:9s"></i>`;
  ct=setTimeout(()=>{if(!document.hidden&&!el.matches(':hover'))ci++;if(page==='dashboard')ticker()},9000)};
function nslide(i){ci=i;ticker()}
// ---- Start ----
['tdate','adate','sdate'].forEach(i=>$(i).value=today());$('fdate').value='';$('amonth').value=today().slice(0,7);$('rfrom').value=today().slice(0,8)+'01';$('rto').value=today();
brand();theme(LS.dw_theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'));go('dashboard');
(async()=>{if(LS.dw_code&&await load()){S.members.some(m=>m.name===LS.dw_user)?enter():(delete LS.dw_user,showName())}else $('login').classList.remove('hidden')})();
