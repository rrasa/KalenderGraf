'use strict';
function adminDayGraph(result, profile, week, day){
  const {items,g,labels,sum}=dayConflictGraph(result,profile,week,day);
  const colors=items.map(x=>x.unslotted?'#d0d4db':'hsl('+(x.start/30*37%360)+' 85% 80%)');
  return picture(labels,g.edges,colors)+table(['#','Kegiatan','Waktu','Derajat'],items.map((e,i)=>[i+1,labels[i],eventWhen(e),g.degree[i]]))+
    '<p class="ok">Lemma Jabat Tangan: Σ derajat = '+sum+' = 2 × '+g.edges.length+' sisi.</p>';
}
function outcome(result,id){
  const e=result.placed.find(x=>!x.locked&&x.id===id);
  if(e)return (e.preferred?'Terpasang':'Alternatif')+' · '+DAYS[e.day]+' '+eventWhen(e);
  return 'Ditolak';
}
function weeklyReport(data,week,result,owner){
  const flexible=data.flex.filter(t=>t.week===week),placed=result.placed.filter(e=>!e.locked);
  const days=DAYS.map((name,day)=>'<section class="report-day"><h3>'+name+' · '+esc(niceDate(shift(week,day)))+'</h3>'+adminDayGraph(result,data.profile,week,day)+'</section>').join('');
  return '<article id="weeklyReport"><h2>Laporan penjadwalan mingguan</h2><p>'+esc(owner)+' · '+esc(week)+' s.d. '+esc(shift(week,6))+'</p><p><strong>'+placed.length+' fleksibel terpasang · '+result.rejected.length+' ditolak</strong> · '+placed.filter(e=>!e.preferred).length+' menggunakan waktu alternatif.</p>'+
    table(['Kegiatan fleksibel','Hasil'],flexible.map(t=>[t.name,outcome(result,t.id)]))+
    (result.rejected.length?'<h3>Alasan penolakan</h3>'+result.rejected.map(x=>'<p><strong>'+esc(x.task.name)+'</strong> · '+esc(x.message)+'</p>'+list(x.reasons)).join(''):'')+
    '<p class="notice">Graf harian mencakup blok terpasang dan satu kandidat uji per penolakan. Nomor pada simpul merujuk ke baris tabel. Tugas tanpa kandidat waktu dicatat dengan derajat nol.</p>'+days+'</article>';
}
function caseEvidence(c,result,data,week){
  if(!c.best)return '<p>'+esc(c.message)+'</p>';
  const slot=c.best;
  const entries=result.placed.filter(e=>e.day===slot.day).map(e=>({e,why:relation(slot,e,result.net,data.profile)})).sort((a,b)=>a.e.start-b.e.start);
  return '<h3>Agenda '+DAYS[slot.day]+' · '+esc(niceDate(shift(week,slot.day)))+'</h3><p class="notice">Kandidat uji: <b>'+esc(c.task.name)+'</b> · '+eventWhen(slot)+' · '+esc(slot.loc)+'</p>'+
    table(['Waktu','Kegiatan terpasang','Lokasi','Hubungan dengan kandidat'],entries.map(({e,why})=>[eventWhen(e),e.name,e.loc,why||'Tidak berkonflik']))+
    '<details class="graph-disclosure"><summary>Graf konflik hari ini</summary>'+adminDayGraph(result,data.profile,week,slot.day)+'</details>';
}
function simulationDialog(data,week,baseline,c){
  const opts=[['','Tanpa perubahan'],...data.edges.map(([a,b,t],i)=>[String(i),a+' – '+b+' ('+t+' menit)'])];
  dialog('<h2>Simulasi sebelum–sesudah</h2><p><b>'+esc(c.task.name)+'</b> · '+esc(c.task.loc)+'</p><p class="notice">Perubahan diterapkan pada salinan. Seluruh kegiatan minggu ini dihitung ulang.</p><form id="scenario">'+
    field('Deadline simulasi',input('deadline','datetime-local',c.task.deadline,'required'))+field('Ruas yang ingin diubah',select('edge',opts,''))+
    '<label id="minuteLabel" hidden>Waktu tempuh langsung (menit)<input name="minutes" type="number" min="0.01" step="any"></label>'+
    '<p class="error" id="scenarioError" role="alert"></p><button class="primary">Hitung perbandingan</button></form><section id="comparison" aria-live="polite"></section>');
  const f=$('scenario'),edge=f.elements.edge,minutes=f.elements.minutes;
  edge.onchange=()=>{const active=edge.value!=='';$('minuteLabel').hidden=!active;minutes.required=active;minutes.value=active?data.edges[Number(edge.value)][2]:''};
  f.oninput=()=>{$('comparison').innerHTML=''};
  form('scenario',values=>{
    const copy=structuredClone(data),task=copy.flex.find(t=>t.id===c.task.id);
    task.deadline=values.deadline;
    if(values.edge!=='')copy.edges[Number(values.edge)][2]=Number(values.minutes);
    validate(copy);
    const next=plan(copy,week),mandatory=next.placed.filter(e=>e.locked),bad=graph(mandatory,next.net,copy.profile).edges;
    if(bad.length){$('comparison').innerHTML='<h3>Skenario tidak layak</h3><p>Kegiatan wajib menjadi konflik.</p>'+list(bad.map(([a,b,why])=>DAYS[mandatory[a].day]+' · '+mandatory[a].name+' / '+mandatory[b].name+' — '+why));return}
    const rows=copy.flex.filter(t=>t.week===week).map(t=>[t.name,outcome(baseline,t.id),outcome(next,t.id)]);
    const failed=next.rejected.find(x=>x.task.id===task.id);
    $('comparison').innerHTML='<h3>Hasil simulasi</h3><p class="notice">'+esc(task.name)+' · '+esc(outcome(baseline,task.id))+' → '+esc(outcome(next,task.id))+'</p>'+
      table(['Kegiatan','Sebelum','Sesudah'],rows)+(failed?'<h3>Penghalang sesudah perubahan</h3><p>'+esc(failed.message)+'</p>'+list(failed.reasons):'')+
      '<p>'+next.placed.filter(e=>!e.locked).length+' fleksibel terpasang · '+next.rejected.length+' ditolak pada skenario.</p>';
  },'scenarioError');
}
function mountAdminTools(data,week,baseline,owner){
  const root=$('adminTools');
  root.innerHTML='<nav aria-label="Alat admin"><button id="aSummary">Ringkasan</button><button id="aConflicts">Pusat konflik</button><button id="aReport">Laporan mingguan</button></nav><div id="toolContent"></div>';
  const content=$('toolContent'), ids=['aSummary','aConflicts','aReport'];
  function show(mode){
    ids.forEach(id=>$(id).setAttribute('aria-pressed',String(id===mode)));
    $('adminSummary').hidden=mode!=='aSummary';content.innerHTML='';
    if(mode==='aConflicts'){
      content.innerHTML='<h3>Pusat konflik</h3>'+field('Filter penyebab',select('cause',[['all','Semua penyebab'],['time','Bentrok jam'],['travel','Waktu tempuh / lokasi'],['window','Tanpa blok sebelum deadline']],'all'))+'<div id="rejectedCases"></div>';
      const filter=content.querySelector('[name=cause]');
      function cases(){
        const matches=baseline.rejected.map((c,i)=>({c,i})).filter(({c})=>filter.value==='all'||c.causes.includes(filter.value));
        $('rejectedCases').innerHTML=matches.length?matches.map(({c,i})=>'<article class="admin-case"><h3>'+esc(c.task.name)+'</h3><p>'+c.task.duration+' menit · '+esc(c.task.loc)+' · deadline '+esc(c.task.deadline.replace('T',' '))+'</p><details><summary>Alasan penolakan</summary><p>'+esc(c.message)+'</p>'+list(c.reasons)+'</details><div class="actions"><button data-evidence="'+i+'">Lihat penghalang</button><button class="primary" data-sim="'+i+'">Coba perubahan</button></div></article>').join(''):'<p class="ok">Tidak ada kegiatan ditolak untuk pilihan ini.</p>';
        for(const b of $('rejectedCases').querySelectorAll('[data-evidence]'))b.onclick=()=>{const c=baseline.rejected[Number(b.dataset.evidence)];dialog('<h2>'+esc(c.task.name)+'</h2>'+caseEvidence(c,baseline,data,week))};
        for(const b of $('rejectedCases').querySelectorAll('[data-sim]'))b.onclick=()=>simulationDialog(data,week,baseline,baseline.rejected[Number(b.dataset.sim)]);
      }
      filter.onchange=cases;cases();
    }else if(mode==='aReport'){
      content.innerHTML=button('printWeekly','Cetak / simpan PDF',true)+weeklyReport(data,week,baseline,owner);
      $('printWeekly').onclick=()=>window.print();
    }
  }
  for(const id of ids)$(id).onclick=()=>show(id);
  show('aSummary');
}
