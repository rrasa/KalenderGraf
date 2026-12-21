'use strict';
const DAYS=['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'];
const CATS=['Kuliah/Sekolah','Pekerjaan','Organisasi/Komunitas','Ibadah/Keluarga','Les/Kursus','Olahraga/Hobi terjadwal','Lainnya'];
const WINDOWS={Pagi:[300,660],Siang:[660,900],Sore:[900,1080],Malam:[1080,1380]};
const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5));
const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const round=m=>Math.ceil(m/30)*30;
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
function shift(s,n){const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return iso(d)}
function monday(s=iso(new Date())){return shift(s,-((new Date(s+'T12:00:00').getDay()+6)%7))}
const uid=()=>crypto.randomUUID();
function fresh(){return {version:1,complete:false,categories:[],other:'',profile:{wake:'07:00',bed:'22:00',prep:0,limit:120,meal:'12:00',mealEnd:'12:30',mealLoc:'Rumah',home:'Rumah'},locations:['Rumah'],edges:[],fixed:[],flex:[]}}
function example(w){
 const d=fresh();d.complete=true;d.categories=CATS.slice(0,2);d.locations=['Kos','Kampus','Kafe','Perpustakaan'];Object.assign(d.profile,{home:'Kos',mealLoc:'Kampus'});
 d.edges=[['Kos','Kampus',20],['Kampus','Kafe',15],['Kampus','Perpustakaan',10],['Kos','Kafe',50]];
 const rows=[['Kelas daring',0,'07:00','08:00','Kos',0],['Matematika Diskrit',0,'09:30','11:30','Kampus',0],['Shift barista',0,'15:00','18:00','Kafe',1],['Praktikum',1,'09:00','11:00','Kampus',0],['Shift sore',2,'15:00','18:00','Kafe',1],['Basis Data',3,'09:00','11:00','Kampus',0],['Seminar kampus',4,'13:00','14:30','Kampus',0],['Shift akhir pekan',5,'14:00','17:00','Kafe',1]];
 d.fixed=rows.map(([name,day,start,end,loc,c])=>({id:uid(),name,day,start,end,loc,category:CATS[c],repeat:'weekly',date:w}));
 const tasks=[['Kuis sebelum kelas',60,'08:00',0,0,['Pagi'],'Kos'],['Antar dokumen ke kafe',30,'08:30',0,0,['Pagi'],'Kafe'],['Baca referensi',60,'17:00',1,1,['Siang'],'Perpustakaan'],['Latihan presentasi',90,'15:00',0,1,['Malam'],'Kampus'],['Susun laporan',120,'18:00',4,2,['Sore'],'Kampus']];
 d.flex=tasks.map(([name,duration,time,day,priority,prefs,loc])=>({id:uid(),name,duration,deadline:shift(w,day)+'T'+time,priority,prefs,loc,week:w}));return d;
}
function distances(d){
 const names=d.locations,n=names.length,dist=names.map((_,i)=>names.map((_,j)=>i===j?0:Infinity)),next=dist.map((row,i)=>row.map((_,j)=>i===j?i:-1));
 for(const [a,b,t] of d.edges){const i=names.indexOf(a),j=names.indexOf(b);dist[i][j]=dist[j][i]=t;next[i][j]=j;next[j][i]=i}
 for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(dist[i][k]+dist[k][j]<dist[i][j]){dist[i][j]=dist[i][k]+dist[k][j];next[i][j]=next[i][k]}
 return {dist,next,get:(a,b)=>dist[names.indexOf(a)][names.indexOf(b)]};
}
function locked(d,w){
 const all=[],p=d.profile;for(let day=0;day<7;day++){
  const date=shift(w,day);
  function add(name,start,end,loc,category,id){if(end>start)all.push({name,start,end,day,date,loc,category,id:id+'@'+date,locked:true})}
  add('Tidur',0,mins(p.wake),p.home,'Tidur','sleep-am');add('Tidur',mins(p.bed),1440,p.home,'Tidur','sleep-pm');
  add('Makan / istirahat',mins(p.meal),mins(p.mealEnd),p.mealLoc,'Istirahat','meal');
  for(const f of d.fixed)if(d.categories.includes(f.category)&&(f.repeat==='weekly'?f.day===day:f.date===date))add(f.name,mins(f.start),mins(f.start)+round(mins(f.end)-mins(f.start)),f.loc,f.category,f.id);
 }return all;
}
function relation(a,b,net,p){
 if(a.day!==b.day)return null;
 if(a.start<b.end&&b.start<a.end)return 'bentrok jam';
 const gap=a.end<=b.start?b.start-a.end:a.start-b.end,travel=net.get(a.loc,b.loc);
 if(!isFinite(travel))return 'lokasi tidak terhubung';
 const needed=round(travel+p.prep);
 return gap<needed?'kurang waktu tempuh/transisi ('+gap+' dari '+needed+' menit)':null;
}
function graph(items,net,p){
 const edges=[],degree=items.map(()=>0);
 for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){const why=relation(items[i],items[j],net,p);if(why){edges.push([i,j,why]);degree[i]++;degree[j]++}}
 return {edges,degree};
}
function fixedWarnings(d,w){
 const net=distances(d),messages=new Set();
 const weeks=new Set([w,...d.fixed.filter(f=>f.repeat==='date').map(f=>monday(f.date))]);
 for(const week of weeks){const items=locked(d,week);for(const [i,j,r] of graph(items,net,d.profile).edges)messages.add(items[i].date+' · '+items[i].name+' / '+items[j].name+' — '+r)}
 return [...messages];
}
function candidates(task,d,w){
 const slots=[],p=d.profile;
 for(let day=0;day<7;day++){const date=shift(w,day);for(let start=mins(p.wake);start+round(task.duration)<=mins(p.bed);start+=30){
  const end=start+round(task.duration);if(date+'T'+clock(end)>task.deadline)continue;
  let preferred=true;for(let t=start;t<end;t+=30)if(!task.prefs.some(w=>t>=WINDOWS[w][0]&&t+30<=WINDOWS[w][1]))preferred=false;
  slots.push({...task,day,date,start,end,preferred,category:'Fleksibel'});
 }}return slots;
}
function plan(d,w){
 const net=distances(d),p=d.profile,placed=locked(d,w),rejected=[],trips=[],warnings=[];
 const blockers=(slot,events)=>events.map(other=>({other,why:relation(slot,other,net,p)})).filter(x=>x.why);
 const tasks=d.flex.filter(t=>t.week===w).map(t=>{const choices=candidates(t,d,w);return {t,choices,count:choices.filter(c=>!blockers(c,placed).length).length}});
 tasks.sort((a,b)=>a.t.priority-b.t.priority||a.t.deadline.localeCompare(b.t.deadline)||a.count-b.count);
 for(const {t,choices} of tasks){
  let chosen=null,best=null,score=Infinity;const reasons=new Set(),causes=new Set();
  for(const c of [...choices.filter(x=>x.preferred),...choices.filter(x=>!x.preferred)]){
   const conflicts=blockers(c,placed);if(!conflicts.length){chosen=c;break}
   const cost=conflicts.length+1000*Number(conflicts.some(x=>x.why==='bentrok jam'));
   if(cost<score){score=cost;best=c}
   for(const {other,why} of conflicts){reasons.add(DAYS[c.day]+' · '+other.name+' — '+why);causes.add(why==='bentrok jam'?'time':'travel')}
  }
  if(chosen)placed.push(chosen);else rejected.push({task:t,best,reasons:[...reasons],causes:best?[...causes]:['window'],message:best?'Semua kandidat terhalang.':'Tidak ada blok utuh dalam batas harian sebelum deadline.'});
 }
 for(let day=0;day<7;day++){
  const events=placed.filter(e=>e.day===day).sort((a,b)=>a.start-b.start);
  let total=0,end=-1,flag=false;
  for(let i=0;i<events.length;i++){const e=events[i],prev=events[i-1];
   const gap=prev?round(net.get(prev.loc,e.loc)+p.prep):0;
   if(prev&&gap>0&&isFinite(gap)&&e.start-prev.end>=gap)trips.push({day,start:e.start-gap,end:e.start,name:prev.loc+' → '+e.loc,loc:'Perjalanan / transisi',category:'Transisi'});
   if(['Tidur','Istirahat'].includes(e.category)){total=0;flag=false;end=-1;continue}
   if(end!==e.start){total=0;flag=false}total+=e.end-e.start;end=e.end;
   if(total>p.limit&&!flag){warnings.push(DAYS[day]+' · batas '+p.limit+' menit terlampaui saat '+e.name+' ('+total+' menit nonstop).');flag=true}
  }
 }
 return {net,placed,rejected,trips,warnings};
}

