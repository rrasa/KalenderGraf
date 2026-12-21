'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(id,label,primary=false)=>'<button type="button" id="'+id+'" class="'+(primary?'primary':'')+'">'+esc(label)+'</button>';
const options=(pairs,selected)=>pairs.map(pair=>{const [v,n]=Array.isArray(pair)?pair:[pair,pair];return '<option value="'+esc(v)+'" '+(v===selected?'selected':'')+'>'+esc(n)+'</option>'}).join('');
const field=(label,control)=>'<label>'+esc(label)+control+'</label>';
const input=(name,type,value,attrs='')=>'<input name="'+name+'" type="'+type+'" value="'+esc(value??'')+'" '+attrs+'>';
const select=(name,pairs,value)=>'<select name="'+name+'">'+options(pairs,value)+'</select>';
const card=(title,html)=>'<section class="card"><div class="bar"><h2>'+esc(title)+'</h2></div><div class="body">'+html+'</div></section>';
const table=(heads,rows)=>'<div class="scroll"><table><thead><tr>'+heads.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const check=(name,value,label,on=false,disabled=false)=>'<label class="check"><input type="checkbox" name="'+name+'" value="'+esc(value)+'" '+(on?'checked ':'')+(disabled?'disabled':'')+'>'+esc(label)+'</label>';
const list=xs=>'<ul>'+xs.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
const err='<p class="error" id="error" role="alert"></p>';
const click=(id,fn)=>{if($(id))$(id).onclick=fn};
const key=u=>'kalendergraf.account.'+u;
let user=sessionStorage.getItem('kg.session'),record=null,d=null,w=monday(),step=1,tab='calendar',graphTab='conflict',focusDay=0,routePair=null,current=null,editing=null,register=false,flash='';
function ensure(ok,message){if(!ok)throw Error(message)}
function save(){record.data=d;localStorage.setItem(key(user),JSON.stringify(record))}
function banner(msg){flash=msg;render()}
function readAcc(u){return JSON.parse(localStorage.getItem(key(u))||'null')}
if(user){record=readAcc(user);if(record){d=record.data;step=record.step||1}else user=null}
function form(id,fn,errId='error'){const f=$(id);if(!f)return;f.onsubmit=async e=>{e.preventDefault();const box=$(errId);if(box)box.textContent='';try{await fn(Object.fromEntries(new FormData(f)),new FormData(f),f)}catch(e){if(box)box.textContent=e.message;else alert(e.message)}}}
function dialog(html){$('dialogBody').innerHTML=html;const heading=$('dialogBody').querySelector('h2');if(heading){heading.id='dialogTitle';$('dialog').setAttribute('aria-labelledby','dialogTitle')}$('dialog').showModal()}
click('close',()=>$('dialog').close());
const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&iso(new Date(s+'T12:00:00'))===s;
const timeOK=s=>typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const textOK=s=>typeof s==='string'&&s.trim().length>0&&s.length<=100;
function validate(v){
 ensure(v&&v.version===1&&typeof v.complete==='boolean','Format atau versi data tidak sesuai.');
 ensure(Array.isArray(v.locations)&&v.locations.length&&v.locations.every(textOK)&&new Set(v.locations).size===v.locations.length,'Lokasi harus unik dan berisi nama.');
 ensure(Array.isArray(v.categories)&&v.categories.every(c=>CATS.includes(c))&&typeof v.other==='string'&&(!v.categories.includes('Lainnya')||textOK(v.other)),'Kategori tidak valid.');
 const p=v.profile;ensure(p&&[p.wake,p.bed,p.meal,p.mealEnd].every(t=>timeOK(t)&&mins(t)%30===0),'Gunakan jam profil kelipatan 30 menit.');
 ensure(p.wake<p.bed&&p.meal>=p.wake&&p.mealEnd>p.meal&&p.mealEnd<=p.bed,'Jam makan harus berada di dalam batas bangun dan tidur.');
 ensure(Number.isInteger(p.prep)&&p.prep>=0&&p.prep<=1440&&Number.isInteger(p.limit)&&p.limit>0&&p.limit<=1440,'Periksa waktu transisi dan batas kerja.');
 const loc=x=>v.locations.includes(x);ensure(loc(p.home)&&loc(p.mealLoc),'Pilih lokasi tidur dan makan dari daftar lokasi.');
 const pairs=new Set();ensure(Array.isArray(v.edges),'Data ruas tidak valid.');
 for(const e of v.edges){ensure(Array.isArray(e)&&e.length===3&&loc(e[0])&&loc(e[1])&&e[0]!==e[1]&&Number.isFinite(e[2])&&e[2]>0,'Setiap ruas perlu dua lokasi berbeda dan menit positif.');const pair=JSON.stringify(e.slice(0,2).sort());ensure(!pairs.has(pair),'Ruas ganda: '+e[0]+' / '+e[1]);pairs.add(pair)}
 ensure(Array.isArray(v.fixed)&&Array.isArray(v.flex),'Daftar kegiatan tidak valid.');
 const ids=new Set();for(const e of [...v.fixed,...v.flex]){ensure(e&&textOK(e.id)&&!ids.has(e.id)&&textOK(e.name)&&loc(e.loc),'Periksa ID, nama dan lokasi kegiatan.');ids.add(e.id)}
 for(const f of v.fixed){ensure(CATS.includes(f.category)&&['weekly','date'].includes(f.repeat)&&Number.isInteger(f.day)&&f.day>=0&&f.day<=6&&dateOK(f.date)&&timeOK(f.start)&&timeOK(f.end)&&f.end>f.start&&mins(f.start)+round(mins(f.end)-mins(f.start))<=1440,'Detail kegiatan wajib tidak valid.')}
 for(const f of v.flex){ensure(Number.isInteger(f.duration)&&f.duration>=30&&f.duration%30===0&&[0,1,2].includes(f.priority)&&Array.isArray(f.prefs)&&f.prefs.length&&f.prefs.every(x=>Object.hasOwn(WINDOWS,x))&&dateOK(f.week)&&monday(f.week)===f.week&&typeof f.deadline==='string'&&f.deadline.length===16&&f.deadline[10]==='T'&&dateOK(f.deadline.slice(0,10))&&timeOK(f.deadline.slice(11)),'Periksa durasi, deadline, prioritas, minggu, atau waktu harapan.')}
 return v;
}
async function hashPassword(salt,password){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+password));return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')}
const DEMO_USER='admin@demo', DEMO_SALT='kg-presentation-v1', DEMO_HASH='039df30d756ac1105735c8fdfddcf421e21fdff8fa3c3f4659dce392c0f01c7f';
const STUDENT_DEMO='mahasiswa@demo', STUDENT_PASSWORD='JadwalBiru2026!';
function demoWeek(data){return data.flex.find(t=>t.week===monday())?.week||data.flex[0]?.week||monday()}
if(user===STUDENT_DEMO&&d)w=demoWeek(d);
const isAdmin=()=>user==='admin'||user===DEMO_USER;
let adminHome=true, adminEntry=false, inspectUser=null, adminWeek=monday();
function auth(){
 $('account').textContent='Matematika Diskrit';
 $('main').innerHTML='<div class="auth"><section class="poster"><div><h1>Kalender<br>kegiatanmu.</h1><p>Kegiatan wajib tetap di jamnya. Kalender mencarikan waktu untuk kegiatan fleksibel sesuai deadline, prioritas, dan jarak antarlokasi.</p></div><svg viewBox="0 0 320 100" aria-hidden="true"><path d="M30 74L120 20L214 76L292 25M120 20L292 25" fill="none" stroke="white" stroke-width="4"/>'+[[30,74],[120,20],[214,76],[292,25]].map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="13" fill="'+(i%2?'#ffdf76':'#c4f5ff')+'" stroke="#121c39" stroke-width="3"/>').join('')+'</svg></section>'+card(adminEntry?(register?'Siapkan admin lokal':'Masuk sebagai admin'):(register?'Daftar akun lokal':'Masuk ke kalender'),'<p class="notice">Akun dan kegiatan tersimpan di browser ini. Admin lokal dapat meninjau jadwal akun di browser yang sama.</p><form id="auth">'+field('Username',input('username','text',adminEntry?'admin':'',(adminEntry?'readonly ':'')+'required minlength="1" maxlength="40" autocomplete="username"'))+field('Password',input('password','password','','required autocomplete="'+(register?'new-password':'current-password')+'"'))+err+'<div class="actions"><button class="primary">'+(register?'Buat akun':'Masuk')+'</button>'+(adminEntry?button('switch','Kembali ke akun pengguna'):button('switch',register?'Sudah punya akun':'Daftar akun')+button('adminEntry','Admin lokal'))+'</div></form>'+(!register&&!adminEntry?'<hr><p>Lihat contoh mahasiswa yang kuliah dan kerja paruh waktu.</p>'+button('studentDemo','Buka kalender demo mahasiswa'):'')+((adminEntry||!register)?button('adminDemo','Masuk admin demo',true):'') )+'</div>';
 click('switch',()=>{register=adminEntry?false:!register;adminEntry=false;auth()});
 click('adminDemo',()=>{
   adminEntry=false;register=false;auth();
   const f=$('auth');f.elements.username.value=DEMO_USER;f.elements.password.value='GrafBiru2026!';f.requestSubmit();
 });
 click('studentDemo',()=>{const f=$('auth');f.elements.username.value=STUDENT_DEMO;f.elements.password.value=STUDENT_PASSWORD;f.requestSubmit()});
 click('adminEntry',()=>{adminEntry=true;register=!readAcc('admin');auth();$('auth').elements.password.focus()});
 form('auth',async f=>{const u=f.username.trim().toLowerCase();ensure(u===DEMO_USER||u===STUDENT_DEMO||/^[a-z0-9._-]{1,40}$/.test(u),'Username memakai huruf, angka, titik, garis bawah, atau tanda hubung.');let r=readAcc(u);
 if(u===DEMO_USER){
   ensure(!register,'Gunakan tombol Masuk untuk akun demo.');
   ensure(await hashPassword(DEMO_SALT,f.password)===DEMO_HASH,'Username atau password salah.');
   if(!r){r={salt:DEMO_SALT,hash:DEMO_HASH,data:example(monday()),step:0};localStorage.setItem(key(u),JSON.stringify(r))}
 }else if(u===STUDENT_DEMO){
   ensure(!register,'Gunakan tombol Masuk untuk akun demo.');
   const salt=r?.salt||uid(),expected=r?.hash||await hashPassword(salt,STUDENT_PASSWORD);
   ensure(await hashPassword(salt,f.password)===expected,'Username atau password salah.');
   if(!r){r={salt,hash:expected,data:example(monday()),step:0};localStorage.setItem(key(u),JSON.stringify(r))}
 }else if(register){ensure(!r,'Username sudah dipakai di browser ini.');const salt=uid();r={salt,hash:await hashPassword(salt,f.password),data:fresh(),step:1};ensure(!readAcc(u),'Username sudah dipakai.');localStorage.setItem(key(u),JSON.stringify(r))}
 else ensure(r&&await hashPassword(r.salt,f.password)===r.hash,'Username atau password salah.');
 adminEntry=false;adminHome=true;inspectUser=null;adminWeek=monday();user=u;record=r;d=r.data;step=r.step??1;tab='calendar';w=u===STUDENT_DEMO?demoWeek(d):monday();focusDay=0;agendaDay=0;editing=null;register=false;sessionStorage.setItem('kg.session',u);render()});
}
const catName=c=>c==='Lainnya'?(d.other||c):c;
function head(){return '<div class="head"><div><small>MATEMATIKA DISKRIT</small><h1>'+(d.complete&&step===0?'Kalender mingguan':'Pengaturan kegiatan')+'</h1></div><details class="account-actions"><summary>Menu akun</summary><div class="row">'+(isAdmin()?button('toAdmin','Panel admin'):'')+button('sample','Muat contoh')+button('export','Ekspor JSON')+button('import','Impor JSON')+button('logout','Keluar')+'<input hidden type="file" id="file" accept="application/json,.json"></div></details></div><p class="hint">Akun lokal · data hanya tersedia di browser ini.</p>'+(flash?'<p class="notice" role="status">'+esc(flash)+'</p>':'')}
function common(){
 click('logout',logout);click('toAdmin',()=>{adminHome=true;render()});
 click('sample',()=>{if(!confirm('Ganti data akun ini dengan contoh mahasiswa pada minggu terpilih?'))return;d=example(w);step=0;record.step=0;tab='calendar';editing=null;routePair=null;save();banner('Contoh dimuat. Periksa hasil penempatan dan kegiatan ditolak.')});
 click('export',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({app:'KalenderGraf',data:d},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='kalender-'+user+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
 click('import',()=>$('file').click());$('file').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;const imported=JSON.parse(await f.text());ensure(imported.app==='KalenderGraf','Bukan ekspor KalenderGraf.');const incoming=validate(imported.data);if(!confirm('Ganti profil dan kegiatan akun ini dengan isi JSON?'))return;d=incoming;step=d.complete&&!fixedWarnings(d,w).length?0:1;record.step=step;editing=null;routePair=null;w=d.flex[0]?.week||monday();save();banner('Data JSON berhasil diimpor.')}catch(ex){alert('Impor gagal. '+ex.message)}};
}
function go(n){step=n;record.step=n;editing=null;save();flash='';render()}
function setup(){
 const titles=['Kewajiban','Profil & lokasi','Kegiatan wajib'];
 let h='<nav aria-label="Langkah pengaturan">'+titles.map((t,i)=>'<button data-step="'+(i+1)+'" aria-pressed="'+(step===i+1)+'" '+(i+1>step?'disabled':'')+'>'+(i+1)+' · '+t+'</button>').join('')+'</nav>';
 if(step===1)h+=card('1 · Pilih kewajiban','<form id="cats"><div class="checks">'+CATS.map(c=>check('cat',c,c,d.categories.includes(c))).join('')+'</div>'+field('Nama kategori lainnya',input('other','text',d.other,'maxlength="100"'))+'<div class="checks">'+check('auto','sleep','Tidur · terkunci',true,true)+check('auto','meal','Makan / istirahat · terkunci',true,true)+'</div>'+err+'<button class="primary">Lanjut ke profil</button></form>');
 if(step===2){const p=d.profile;h+=card('2 · Profil dan lokasi','<form id="profile"><div class="fields">'+[['Bangun','wake'],['Tidur','bed'],['Mulai makan / istirahat','meal'],['Selesai makan / istirahat','mealEnd']].map(([l,k])=>field(l,input(k,'time',p[k],'required step="1800"'))).join('')+field('Transisi / siap-siap (menit)',input('prep','number',p.prep,'min="0" max="1440" required'))+field('Maksimum nonstop (menit)',input('limit','number',p.limit,'min="1" max="1440" required'))+'</div><div class="grid">'+field('Lokasi rutin · satu per baris','<textarea name="locations" required>'+esc(d.locations.join('\n'))+'</textarea>')+field('Ruas langsung · asal, tujuan, menit','<textarea name="edges" placeholder="Kos, Kampus, 20">'+esc(d.edges.map(e=>e.join(', ')).join('\n'))+'</textarea>')+'</div><div class="fields">'+field('Lokasi tidur',select('home',d.locations,p.home))+field('Lokasi makan / istirahat',select('mealLoc',d.locations,p.mealLoc))+'</div><p class="hint">Cukup masukkan satu arah per ruas. Jalur melalui lokasi lain dihitung otomatis.</p>'+err+'<div class="actions"><button name="action" value="matrix">Hitung tabel tempuh</button><button class="primary">Lanjut ke kegiatan wajib</button></div></form>')+card('Waktu tempuh terpendek',matrix(d,distances(d)))}
 if(step===3){const warnings=fixedWarnings(d,w);h+=card('3 · Kegiatan wajib','<p>Jam mulai tetap terkunci. Durasi yang bukan kelipatan 30 menit dibulatkan ke atas untuk pemeriksaan konflik. Tidur dan makan mengikuti profil harian.</p>'+fixedForm()+fixedList()+(warnings.length?'<div class="warn"><b>Perbaiki konflik sebelum melanjutkan</b>'+list(warnings)+'</div>':'<p class="ok">Tidak ada konflik pada kegiatan wajib.</p>')+'<div class="actions">'+button('finish','Buka kalender',true)+'</div>')}
 return h;
}
function matrix(data,net){return (net.dist.some(row=>row.includes(Infinity))?'<p class="warn">Graf lokasi tidak terhubung. Perjalanan antarkomponen tidak tersedia.</p>':'')+table(['Menit',...data.locations],net.dist.map((row,i)=>[data.locations[i],...row.map(v=>isFinite(v)?v:'∞')]))}
function fixedForm(){
 if(!d.categories.length)return '<p class="notice">Hanya tidur dan makan / istirahat yang terjadwal.</p>';
 const f=d.fixed.find(e=>e.id===editing)||{category:d.categories[0],name:'',day:0,start:'09:00',end:'10:00',loc:d.locations[0],repeat:'weekly',date:w};
 return '<form id="fixed"><div class="fields">'+field('Kategori',select('category',d.categories.map(c=>[c,catName(c)]),f.category))+field('Nama kegiatan',input('name','text',f.name,'maxlength="100" required'))+field('Lokasi',select('loc',d.locations,f.loc))+field('Pengulangan',select('repeat',[['weekly','Mingguan'],['date','Tanggal tertentu']],f.repeat))+field('Hari',select('day',DAYS.map((n,i)=>[i,n]),f.day))+field('Tanggal',input('date','date',f.date,'required'))+field('Mulai',input('start','time',f.start,'required'))+field('Selesai',input('end','time',f.end,'required'))+'</div>'+err+'<div class="actions"><button>'+(editing?'Simpan perubahan':'Tambah kegiatan wajib')+'</button>'+(editing?button('cancelEdit','Batal edit'):'')+'</div></form>';
}
function fixedList(){return d.fixed.filter(f=>d.categories.includes(f.category)).map(f=>'<div class="listitem"><div><b>'+esc(f.name)+'</b><small>'+esc((f.repeat==='weekly'?DAYS[f.day]:f.date)+' · '+f.start+'–'+f.end+' · '+f.loc)+'</small></div><div class="row"><button data-edit="'+esc(f.id)+'">Edit</button><button data-del="'+esc(f.id)+'">Hapus</button></div></div>').join('')}
function bindSetup(){
 document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>go(+b.dataset.step));
 form('cats',(f,fd)=>{const categories=fd.getAll('cat'),other=f.other.trim();ensure(!categories.includes('Lainnya')||textOK(other),'Isi nama kategori lainnya.');Object.assign(d,{categories,other});go(2)});
 if($('profile')){const f=$('profile'),locs=()=>f.elements.locations.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 f.elements.locations.oninput=()=>{for(const n of ['home','mealLoc']){const el=f.elements[n];el.innerHTML=options(locs(),el.value)}};
 f.onsubmit=e=>{e.preventDefault();try{const fields=Object.fromEntries(new FormData(f)),rows=fields.edges.trim()?fields.edges.trim().split(/\r?\n/):[];
 const edges=rows.map(row=>{const parts=row.split(',').map(x=>x.trim());ensure(parts.length===3,'Format ruas: asal, tujuan, menit.');return [parts[0],parts[1],Number(parts[2])]});
 const next={...d,locations:locs(),edges,profile:{wake:fields.wake,bed:fields.bed,meal:fields.meal,mealEnd:fields.mealEnd,home:fields.home,mealLoc:fields.mealLoc,prep:+fields.prep,limit:+fields.limit}};validate(next);d=next;go(e.submitter?.value==='matrix'?2:3)}catch(ex){$('error').textContent=ex.message}}}
 if($('fixed')){const f=$('fixed');const toggle=()=>{for(const [n,show] of [['day',f.repeat.value==='weekly'],['date',f.repeat.value==='date']])f.elements[n].closest('label').hidden=!show};f.repeat.onchange=toggle;toggle()}
 form('fixed',f=>{const item={...f,name:f.name.trim(),day:+f.day,id:editing||uid()};const next={...d,fixed:[...d.fixed.filter(e=>e.id!==item.id),item]};validate(next);d=next;editing=null;save();render()});
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{editing=b.dataset.edit;render();$('fixed').elements.name.focus()});
 document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{d.fixed=d.fixed.filter(e=>e.id!==b.dataset.del);editing=null;save();render()});click('cancelEdit',()=>{editing=null;render()});
 if($('finish')){$('finish').disabled=!!fixedWarnings(d,w).length;click('finish',()=>{d.complete=true;go(0)})}
}

const palette=['99,148,246','245,162,91','145,132,225','87,192,169','224,138,177','134,190,91','197,165,108','145,151,170','245,206,83','133,181,250'];
const tint=c=>'rgba('+palette[[...CATS,'Tidur','Istirahat','Fleksibel'].indexOf(c)] +',.52)';
const niceDate=s=>new Date(s+'T12:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short'});
let previewRejected=true,chosenView=null,agendaDay=0;
const narrowCalendar=matchMedia('(max-width:900px)');
function calendarKind(e){
 if(e.trial)return 'trial';
 if(e.category==='Transisi')return 'travel';
 return e.locked?'fixed':'auto';
}
const calendarLabels={fixed:'Wajib · jam tetap',auto:'Fleksibel · otomatis',trial:'Kandidat ditolak',travel:'Transisi'};
function eventStatus(x){
 if(x.trial)return 'Kandidat ditolak';
 if(x.category==='Transisi')return 'Transisi';
 if(x.locked)return 'Wajib · terkunci';
 return 'Fleksibel · otomatis · '+(x.preferred?'sesuai harapan':'waktu alternatif');
}
function overlapGroups(all,day){
 const entries=all.map((event,index)=>({event,index})).filter(x=>x.event.day===day)
   .sort((a,b)=>a.event.start-b.event.start||Number(!!a.event.trial)-Number(!!b.event.trial));
 const groups=[];
 for(const entry of entries){
   let group=groups.at(-1);
   if(!group||entry.event.start>=group.end){group={end:entry.event.end,entries:[]};groups.push(group)}
   group.end=Math.max(group.end,entry.event.end);group.entries.push(entry);
 }
 return groups;
}
function agenda(all){
 const groups=overlapGroups(all,agendaDay);
 const cards=groups.map(group=>{
   const overlapping=group.entries.length>1;
   const events=group.entries.map(({event:e,index})=>{
     const tone=e.category==='Transisi'?'#e5e8ef':tint(e.category);
     let reason='';
     if(e.trial){
       const blockers=current.placed.map(y=>({name:y.name,why:relation(e,y,current.net,d.profile)})).filter(item=>item.why);
       if(blockers.length){
         const first=blockers.find(item=>item.why==='bentrok jam')||blockers[0];
         reason='<span class="agenda-reason">'+esc(first.name+' · '+first.why)+(blockers.length>1?' · +'+(blockers.length-1)+' lainnya':'')+'</span>';
       }
     }
     return '<button type="button" data-event="'+index+'" class="agenda-event '+calendarKind(e)+'" style="--event-color:'+tone+'"><span class="agenda-time">'+clock(e.start)+'–'+clock(e.end)+'</span><strong>'+esc(e.name)+'</strong><span class="agenda-loc">'+esc(e.category==='Transisi'?'Perjalanan antarblok':e.loc)+(calendarKind(e)==='auto'?(e.preferred?' · sesuai harapan':' · waktu alternatif'):'')+'</span><small class="kind-label">'+calendarLabels[calendarKind(e)]+'</small>'+reason+'</button>';
   }).join('');
   return overlapping?'<section class="clash"><h3>Bentrok waktu · '+group.entries.length+' blok</h3>'+events+'</section>':events;
 }).join('');
 return '<div class="agenda"><label class="agenda-picker">Hari agenda'+select('agendaDay',DAYS.map((name,i)=>[i,name+' · '+niceDate(shift(w,i))]),agendaDay)+'</label><div class="agenda-body">'+(cards||'<p>Tidak ada kegiatan pada hari ini.</p>')+'</div></div>';
}
narrowCalendar.addEventListener('change',()=>{if(user&&!step&&tab==='calendar'&&chosenView===null)render()});

function weekbar(){return '<div class="bar"><div><small>MINGGU AKTIF</small><h2>'+esc(niceDate(w)+' – '+niceDate(shift(w,6))+' '+w.slice(0,4))+'</h2></div><div class="weeknav">'+button('prev','Minggu sebelumnya')+button('today','Minggu ini')+button('next','Minggu berikutnya')+'</div></div>'}
function flexForm(t=null){return '<h2>'+(t?'Edit kegiatan fleksibel':'Tambah kegiatan fleksibel')+'</h2><p>Jadwalkan satu blok utuh pada minggu '+niceDate(w)+'–'+niceDate(shift(w,6))+'.</p><form id="flexform">'+field('Nama',input('name','text',t?.name,'required maxlength="100"'))+'<div class="fields">'+field('Durasi (menit)',input('duration','number',t?.duration||60,'min="30" step="30" required'))+field('Deadline',input('deadline','datetime-local',t?.deadline||shift(w,6)+'T18:00','required'))+field('Prioritas',select('priority',[[0,'Tinggi'],[1,'Sedang'],[2,'Rendah']],t?.priority??1))+field('Lokasi',select('loc',d.locations,t?.loc))+'</div><fieldset><legend>Waktu harapan</legend>'+Object.entries(WINDOWS).map(([n,[a,b]])=>check('pref',n,n+' '+clock(a)+'–'+clock(b),(t?.prefs||['Pagi']).includes(n))).join('')+'</fieldset><p class="error" role="alert" id="flexError"></p><button class="primary">Simpan dan jadwalkan</button></form>'}
function editFlex(id){const old=d.flex.find(x=>x.id===id);dialog(flexForm(old));form('flexform',(f,fd)=>{const task={...f,name:f.name.trim(),duration:+f.duration,priority:+f.priority,prefs:fd.getAll('pref'),week:w,id:old?.id||uid()};const next={...d,flex:[...d.flex.filter(x=>x.id!==task.id),task]};validate(next);d=next;save();$('dialog').close();render()},'flexError')}
function manageFlex(){const tasks=d.flex.filter(t=>t.week===w);return card('Kegiatan fleksibel minggu ini',tasks.length?tasks.map(t=>'<div class="listitem"><div><b>'+esc(t.name)+'</b><small>'+esc(t.duration+' menit · '+t.loc+' · '+['tinggi','sedang','rendah'][t.priority]+' · deadline '+t.deadline.replace('T',' '))+'</small></div><div class="row"><button data-fe="'+esc(t.id)+'">Edit</button><button data-fd="'+esc(t.id)+'">Hapus</button></div></div>').join(''):'<p>Belum ada kegiatan fleksibel pada minggu ini.</p>')}
let eventIndex=[];
function calendarView(r){
 const all=[...r.placed,...r.trips,...(previewRejected?r.rejected.filter(x=>x.best).map(x=>({...x.best,trial:true})):[])];eventIndex=all;
 const view=chosenView||(narrowCalendar.matches?'agenda':'week');
 const counts=r.placed.filter(x=>!x.locked),legend=[...new Set(r.placed.map(e=>e.category))];
 const lanes=new Map();
 if(view==='week')for(let day=0;day<7;day++)for(const group of overlapGroups(all,day)){
   if(group.entries.length<2)continue;
   const ends=[],positions=[];
   for(const entry of group.entries){
     let col=ends.findIndex(end=>end<=entry.event.start);if(col<0)col=ends.length;
     ends[col]=entry.event.end;positions.push([entry.index,col]);
   }
   for(const [index,col] of positions)lanes.set(index,'left:calc('+100*col/ends.length+'% + 1px);right:auto;width:calc('+100/ends.length+'% - 2px);');
 }
 const cell=(e,i)=>'<button class="event '+calendarKind(e)+'" style="top:'+(e.start*.8)+'px;height:'+((e.end-e.start)*.8)+'px;'+(e.category==='Transisi'?'':'background:'+tint(e.category)+';')+(e.trial?'border:2px dashed #a52d42;z-index:1;':'')+(lanes.get(i)||'')+'" data-event="'+i+'" title="'+esc(calendarLabels[calendarKind(e)]+' · '+e.name+' · '+clock(e.start)+'–'+clock(e.end)+' · '+e.loc)+'"><strong>'+esc(({fixed:'Wajib',auto:'Auto',trial:'Uji',travel:'Transit'}[calendarKind(e)])+' · '+e.name)+'</strong><small>'+clock(e.start)+'–'+clock(e.end)+(e.preferred===false?' · alternatif':'')+'</small></button>';
 return '<div class="stats"><span><b>'+counts.length+'</b> fleksibel terpasang</span><span><b>'+counts.filter(x=>!x.preferred).length+'</b> alternatif</span><span><b>'+r.rejected.length+'</b> ditolak</span></div><section class="card">'+weekbar()+'<div class="bar">'+button('addFlex','+ Kegiatan fleksibel',true)+check('preview','yes','Tampilkan kandidat yang ditolak',previewRejected)+'</div><div class="viewpick" role="group" aria-label="Tampilan kalender"><button id="showAgenda" aria-pressed="'+(view==='agenda')+'">Agenda harian</button><button id="showWeek" aria-pressed="'+(view==='week')+'">Kisi mingguan</button></div>'+ '<div class="kind-key"><span class="fixed"><b>Wajib</b> · jam tetap</span><span class="auto"><b>Fleksibel</b> · dijadwalkan otomatis</span></div>'+(view==='agenda'?agenda(all):'<div class="calendar-scroll" tabindex="0" role="region" aria-label="Kalender mingguan; gulir untuk melihat semua jam dan hari"><div class="week"><div class="corner">Jam</div>'+DAYS.map((n,i)=>'<div class="dayhead">'+n+'<small>'+niceDate(shift(w,i))+'</small></div>').join('')+'<div class="timecol">'+Array.from({length:24},(_,i)=>'<span class="hour" style="top:'+i*48+'px">'+clock(i*60)+'</span>').join('')+'</div>'+DAYS.map((_,j)=>'<div class="daycol">'+all.map((e,i)=>e.day===j?cell(e,i):'').join('')+'</div>').join('')+'</div></div>')+'<div class="legend">'+legend.map(c=>'<span><i class="swatch" style="background:'+tint(c)+'"></i>'+esc(catName(c))+'</span>').join('')+'<span><i class="swatch" style="background:#babdc5"></i>Perjalanan / transisi</span></div></section>'+card('Keputusan penjadwal',counts.length?table(['Kegiatan','Penempatan','Keputusan'],counts.map(t=>[t.name,DAYS[t.day]+' '+clock(t.start)+'–'+clock(t.end),t.preferred?'Sesuai harapan':'Saran alternatif'])):'<p>Belum ada kegiatan fleksibel terpasang.</p>')+card('Kegiatan ditolak',r.rejected.length?r.rejected.map(x=>'<details open><summary>'+esc(x.task.name)+'</summary><p>'+esc(x.message)+'</p>'+(x.best?'<p>Kandidat pada graf: '+DAYS[x.best.day]+' '+clock(x.best.start)+'–'+clock(x.best.end)+'.</p>':'')+list(x.reasons)+'</details>').join(''):'<p>Tidak ada kegiatan ditolak.</p>')+(r.warnings.length?card('Peringatan kerja nonstop',list(r.warnings)):'')+manageFlex();
}
function picture(nodes,edges,colors,hot=[]){
 if(!nodes.length)return '<p>Tidak ada simpul untuk ditampilkan.</p>';
 const n=nodes.length,W=Math.max(570,n*51),H=Math.max(270,n*20),pos=nodes.map((_,i)=>[W/2+(W/2-58)*Math.cos(2*Math.PI*i/n-Math.PI/2),H/2+(H/2-45)*Math.sin(2*Math.PI*i/n-Math.PI/2)]);
 let lines='',dots='';for(const [a,b,label] of edges){const [x,y]=pos[a],[u,v]=pos[b],strong=hot.some((z,i)=>i&&((hot[i-1]===a&&z===b)||(hot[i-1]===b&&z===a)));
 lines+='<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+(strong?'#293fe5':'#67738b')+'" stroke-width="'+(strong?5:2)+'"/>'+(typeof label==='number'?'<text x="'+(x+u)/2+'" y="'+((y+v)/2-5)+'" stroke="#fff" stroke-width="4" paint-order="stroke">'+label+'</text>':'')}
 nodes.forEach((s,i)=>{const [x,y]=pos[i];dots+='<g><title>'+esc(s)+'</title><circle cx="'+x+'" cy="'+y+'" r="17" fill="'+colors[i]+'" stroke="#182144" stroke-width="2"/><text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" font-size="13">'+(i+1)+'</text><text x="'+x+'" y="'+(y+33)+'" text-anchor="middle" font-size="13" paint-order="stroke" stroke="white" stroke-width="4">'+esc(s.length>18?s.slice(0,16)+'…':s)+'</text></g>'});
 return '<div class="graphcanvas"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Graf dengan '+n+' simpul dan '+edges.length+' sisi">'+lines+dots+'</svg></div>';
}
function eventWhen(e){
 return e.unslotted?'Tanpa kandidat waktu':clock(e.start)+'–'+clock(e.end);
}
function eventKind(e){return e.unslotted?'Ditolak tanpa slot':eventStatus(e)}
function conflictReader(items,g){
 const byDegree=items.map((_,i)=>i).sort((a,b)=>g.degree[b]-g.degree[a]||(items[a].start??1440)-(items[b].start??1440));
 const neighbors=items.map(()=>[]);
 for(const [a,b,why] of g.edges){neighbors[a].push([b,why]);neighbors[b].push([a,why])}
 const cards=byDegree.map(i=>{
   const e=items[i];
   return '<details class="nodecard" data-node="'+i+'" data-degree="'+g.degree[i]+'"><summary><span class="node-count">'+g.degree[i]+' konflik</span><strong>'+esc(e.name)+'</strong><span class="node-meta">'+esc(eventWhen(e)+' · '+e.loc+' · '+eventKind(e))+'</span></summary><div class="neighbor-list"></div></details>';
 }).join('');
 const html='<section class="reader"><h3>Konflik per kegiatan</h3><div class="reader-tools">'+field('Cari nama kegiatan',input('nodeSearch','search','','placeholder="Nama kegiatan" autocomplete="off"'))+check('onlyEdges','yes','Hanya yang berkonflik')+'</div><p class="node-status" role="status">'+items.length+' kegiatan</p><div class="nodes">'+cards+'</div></section>';
 return {html,bind(){
   const search=document.querySelector('[name=nodeSearch]'),only=document.querySelector('[name=onlyEdges]'),nodes=[...document.querySelectorAll('.nodecard')];
   const filter=()=>{let count=0;const query=search.value.trim().toLocaleLowerCase('id');
     for(const card of nodes){const i=Number(card.dataset.node);card.hidden=!items[i].name.toLocaleLowerCase('id').includes(query)||(only.checked&&g.degree[i]===0);if(!card.hidden)count++}
     document.querySelector('.node-status').textContent=count?count+' dari '+items.length+' kegiatan':'Tidak ada kegiatan yang cocok.';
   };
   search.oninput=filter;only.onchange=filter;
   for(const card of nodes)card.ontoggle=()=>{
     const box=card.querySelector('.neighbor-list');
     if(!card.open||box.childElementCount)return;
     const i=Number(card.dataset.node);
     box.innerHTML=neighbors[i].length?'<ul>'+neighbors[i].map(([j,why])=>{
       const n=items[j];
       return '<li><strong>'+esc(n.name)+'</strong><span>'+esc(eventWhen(n)+' · '+n.loc+' · '+eventKind(n))+'</span><b>'+esc(why)+'</b></li>';
     }).join('')+'</ul>':'<p>'+(items[i].unslotted?'Belum ada kandidat waktu untuk memeriksa konflik.':'Tidak ada sisi konflik pada waktu ini.')+'</p>';
   };
 }};
}
let bindReader=null;
function graphDisclosure(title,html){
 return '<details class="graph-disclosure" '+(narrowCalendar.matches?'':'open')+'><summary>'+esc(title)+'</summary>'+html+'</details>';
}
function dayConflictGraph(r,profile,w,focusDay){
 const items=[...r.placed,...r.rejected.filter(x=>x.best).map(x=>({...x.best,trial:true}))].filter(e=>e.day===focusDay),g=graph(items,r.net,profile);
 // A task with no candidate has no time-dependent edges. List it once, on the deadline day within this week.
 for(const x of r.rejected.filter(x=>!x.best)){
   const date=x.task.deadline.slice(0,10),day=date<w?0:date>shift(w,6)?6:DAYS.findIndex((_,i)=>shift(w,i)===date);
   if(day===focusDay){items.push({...x.task,unslotted:true});g.degree.push(0)}
 }
 const labels=items.map(x=>(x.trial?'Uji · ':'')+x.name),sum=g.degree.reduce((a,b)=>a+b,0);
 return {items,g,labels,sum};
}
function graphs(r){
 bindReader=null;let body='';if(graphTab==='conflict'){
 const {items,g,labels,sum}=dayConflictGraph(r,d.profile,w,focusDay);
 const reader=conflictReader(items,g);bindReader=reader.bind;
 const drawing=picture(labels,g.edges,items.map(x=>x.unslotted?'#d0d4db':'hsl('+(x.start/30*37%360)+' 85% 80%)'));
 const degreeTable=table(['Simpul','Nama','Waktu','Derajat'],items.map((x,i)=>[i+1,labels[i],eventWhen(x),g.degree[i]]));
 body=card('Graf konflik per hari',field('Hari',select('graphDay',DAYS.map((n,i)=>[i,n]),focusDay))+
 '<p class="hint">Pilih kegiatan untuk membaca pasangannya dan penyebab konflik. Kegiatan ditolak memakai satu kandidat waktu uji.</p>'+
 button('jumpDiagram','Buka diagram')+reader.html+graphDisclosure('Diagram simpul dan sisi','<p>Warna simpul menunjukkan slot awal. Nomor simpul sesuai dengan tabel derajat.</p>'+drawing)+
 graphDisclosure('Tabel derajat dan Lemma Jabat Tangan',degreeTable+'<p class="ok">Lemma Jabat Tangan: Σ derajat = '+sum+' = 2 × '+g.edges.length+' sisi.</p>'));

 }else{
 const names=d.locations;if(!routePair||!routePair.every(x=>names.includes(x)))routePair=[names[0],names.at(-1)];
 const [a,b]=routePair.map(x=>names.indexOf(x)),path=[];if(r.net.next[a][b]>=0){path.push(a);while(path.at(-1)!==b)path.push(r.net.next[path.at(-1)][b])}
 const route=path.length?'<div class="route-summary"><h3>Rute terpendek · '+r.net.dist[a][b]+' menit</h3><ol>'+path.map((v,i)=>{
   const leg=i?d.edges.find(([x,y])=>(x===names[path[i-1]]&&y===names[v])||(y===names[path[i-1]]&&x===names[v])):null;
   return '<li><strong>'+esc(names[v])+'</strong><span>'+(i===0?(path.length===1?'Asal dan tujuan':'Asal'):'+'+leg[2]+' menit'+(i===path.length-1?' · Tujuan':''))+'</span></li>';
 }).join('')+'</ol></div>':'<p class="warn">Tidak ada jalur antara kedua lokasi.</p>';
 body=card('Graf lokasi dan jalur terpendek','<div class="fields">'+field('Lokasi asal',select('routeA',names,routePair[0]))+field('Lokasi tujuan',select('routeB',names,routePair[1]))+'</div>'+route+
 graphDisclosure('Diagram jaringan lokasi',picture(names,d.edges.map(([u,v,t])=>[names.indexOf(u),names.indexOf(v),t]),names.map((_,i)=>path.includes(i)?'#ffdf76':'#b9ceff'),path))+
 graphDisclosure('Tabel waktu tempuh (menit)',matrix(d,r.net)));

 }
 return '<section class="card">'+weekbar()+'</section><nav><button id="cg" aria-pressed="'+(graphTab==='conflict')+'">Graf konflik</button><button id="lg" aria-pressed="'+(graphTab==='location')+'">Graf lokasi</button></nav>'+body;
}
function dashboard(){
 current=plan(d,w);const networkNotice=current.net.dist.some(row=>row.includes(Infinity))?'<p class="warn">Graf lokasi tidak terhubung. Periksa ruas langsung di pengaturan.</p>':'';return networkNotice+'<nav><button id="calTab" aria-pressed="'+(tab==='calendar')+'">Kalender</button><button id="gTab" aria-pressed="'+(tab==='graph')+'">Lihat graf</button>'+button('settings','Edit pengaturan')+'</nav>'+(tab==='calendar'?calendarView(current):graphs(current));
}
function bindDashboard(){
 if(tab==='graph'&&bindReader)bindReader();
 click('jumpDiagram',()=>{const panel=document.querySelector('.graph-disclosure');panel.open=true;panel.querySelector('summary').focus({preventScroll:true});panel.scrollIntoView({block:'start'})});
 for(const [id,newTab] of [['calTab','calendar'],['gTab','graph']])click(id,()=>{tab=newTab;render()});
 click('settings',()=>go(1));for(const [id,week] of [['prev',shift(w,-7)],['next',shift(w,7)],['today',monday()]])click(id,()=>{w=week;render()});
 click('addFlex',()=>editFlex());document.querySelectorAll('[data-fe]').forEach(b=>b.onclick=()=>editFlex(b.dataset.fe));document.querySelectorAll('[data-fd]').forEach(b=>b.onclick=()=>{d.flex=d.flex.filter(x=>x.id!==b.dataset.fd);save();render()});
 for(const [id,view] of [['showWeek','week'],['showAgenda','agenda']])click(id,()=>{chosenView=view;render();$(id).focus({preventScroll:true})});
 const pick=document.querySelector('[name=agendaDay]');if(pick)pick.onchange=()=>{agendaDay=Number(pick.value);render();document.querySelector('[name=agendaDay]').focus({preventScroll:true})};
 document.querySelectorAll('[data-event]').forEach(b=>b.onclick=()=>{
   const x=eventIndex[Number(b.dataset.event)];
   const related=x.category==='Transisi'?[]:eventIndex.filter(y=>y!==x&&y.category!=='Transisi'&&(x.trial||!y.trial||previewRejected))
     .map(y=>({y,why:relation(x,y,current.net,d.profile)})).filter(item=>item.why);
   dialog('<h2>'+esc(x.name)+'</h2><p>'+esc(DAYS[x.day]+' · '+clock(x.start)+'–'+clock(x.end)+' · '+x.loc)+'</p><p class="notice">'+eventStatus(x)+'</p>'+(related.length?'<h3>Konflik pada waktu ini</h3>'+list(related.map(({y,why})=>y.name+(y.trial?' (kandidat)':'')+' · '+clock(y.start)+'–'+clock(y.end)+' · '+why)):''));
 });
 const preview=document.querySelector('[name=preview]');if(preview)preview.onchange=()=>{previewRejected=preview.checked;render();document.querySelector('[name=preview]').focus({preventScroll:true})};
 const sc=document.querySelector('.calendar-scroll');if(sc)sc.scrollTop=Math.max(0,mins(d.profile.wake)*.8-35);
 click('cg',()=>{graphTab='conflict';render()});click('lg',()=>{graphTab='location';render()});
 const gd=document.querySelector('[name=graphDay]');if(gd)gd.onchange=()=>{focusDay=+gd.value;render();document.querySelector('[name=graphDay]').focus({preventScroll:true})};
 for(const [i,n] of ['routeA','routeB'].entries()){const el=document.querySelector('[name='+n+']');if(el)el.onchange=()=>{routePair[i]=el.value;render()}}
}
function logout(){
 sessionStorage.removeItem('kg.session');user=null;record=null;d=null;editing=null;flash='';routePair=null;adminEntry=false;adminHome=true;inspectUser=null;register=false;auth();
}
function adminPanel(){
 const prefix='kalendergraf.account.';
 const presentation=user===DEMO_USER;
 const accounts=presentation?[DEMO_USER]:Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length)).filter(u=>u!==DEMO_USER).sort();
 const students=accounts.filter(u=>u!=='admin'&&u!==DEMO_USER);
 if(!inspectUser||(!accounts.includes(inspectUser)&&inspectUser!=='@contoh'))inspectUser=students[0]||'@contoh';
 const demo=inspectUser==='@contoh';
 const subject=demo?example(monday()):presentation?d:readAcc(inspectUser)?.data;
 const heading='<div class="head"><div><small>KALENDERGRAF · ADMIN LOKAL</small><h1>Panel admin</h1></div><div class="row">'+button('ownCalendar','Kalender saya')+button('logout','Keluar')+'</div></div>';
 const filters='<div class="admin-filters">'+field('Lihat jadwal',select('adminSubject',[['@contoh','Contoh mahasiswa'],...accounts.map(u=>[u,u==='admin'?'admin · kalender pribadi':u])],inspectUser))+field('Minggu yang memuat tanggal',input('adminDate','date',adminWeek,'required'))+'</div>';
 let adminResult=null;
 let detail='<p class="notice">Pengguna ini belum menyelesaikan pengaturan kalender.</p>';
 if(subject?.complete){
   const r=adminResult=plan(subject,adminWeek),tasks=r.placed.filter(e=>!e.locked);
   const fixed=r.placed.filter(e=>e.locked&&!['Tidur','Istirahat'].includes(e.category));
   const conflictWarnings=fixedWarnings(subject,adminWeek);
   const metrics='<div class="stats">'+[[fixed.length,'kegiatan wajib'],[tasks.length,'fleksibel terpasang'],[r.rejected.length,'ditolak']].map(([v,l])=>'<span><b>'+v+'</b> '+l+'</span>').join('')+'</div>';
   const rows=[...fixed,...tasks].sort((a,b)=>a.day-b.day||a.start-b.start).map(e=>'<li><div><small>'+DAYS[e.day]+' · '+eventWhen(e)+'</small><strong>'+esc(e.name)+'</strong><span>'+esc(e.loc)+' · '+esc(eventStatus(e))+'</span></div></li>').join('');
   detail=metrics+'<h3>Jadwal terpasang</h3>'+(rows?'<ul class="admin-events">'+rows+'</ul>':'<p>Belum ada kegiatan minggu ini.</p>')+'<h3>Kegiatan ditolak</h3>'+
     (r.rejected.length?r.rejected.map(x=>'<details><summary>'+esc(x.task.name)+'</summary><p>'+esc(x.message)+'</p>'+list(x.reasons)+'</details>').join(''):'<p>Tidak ada kegiatan ditolak.</p>')+
     '<h3>Peringatan</h3>'+([...r.warnings,...conflictWarnings].length?list([...r.warnings,...conflictWarnings]):'<p>Tidak ada peringatan.</p>');
 }
 $('account').textContent=presentation?'admin@demo · presentasi':'admin · akun lokal';
 $('main').innerHTML=heading+'<p class="notice">'+(presentation?'Mode presentasi · data contoh mahasiswa dan kalender demo.':'Pratinjau hanya-baca untuk akun yang tersimpan di browser ini.')+'</p>'+card('Pratinjau jadwal',filters+'<p class="hint">'+esc((demo?'Data contoh':inspectUser)+' · '+niceDate(adminWeek)+' – '+niceDate(shift(adminWeek,6)))+'</p>'+(adminResult?'<div id="adminTools"></div><div id="adminSummary">'+detail+'</div>':detail))+card((presentation?'Akun demo · ':'Akun lokal · ')+accounts.length,table(['Username','Peran','Pengaturan'],accounts.map(u=>[u,u==='admin'||u===DEMO_USER?'Admin':'Pengguna',readAcc(u)?.data?.complete?'Selesai':'Dalam proses'])));
 if(adminResult)mountAdminTools(subject,adminWeek,adminResult,demo?'Contoh mahasiswa':inspectUser);
 click('logout',logout);click('ownCalendar',()=>{adminHome=false;render()});
 const target=document.querySelector('[name=adminSubject]'),date=document.querySelector('[name=adminDate]');
 target.onchange=()=>{inspectUser=target.value;render();document.querySelector('[name=adminSubject]').focus()};
 date.onchange=()=>{if(dateOK(date.value)){adminWeek=monday(date.value);render();document.querySelector('[name=adminDate]').focus()}};
}
function render(){if(!user){auth();return}if(isAdmin()&&adminHome){adminPanel();return}if(!d.complete&&!step)step=1;$('account').textContent=user+' · akun lokal';$('main').innerHTML=head()+(step?setup():dashboard());common();if(step)bindSetup();else bindDashboard()}
if(d?.complete&&record.step===0)step=0;
render();
