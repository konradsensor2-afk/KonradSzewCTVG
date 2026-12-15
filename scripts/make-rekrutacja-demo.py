# Tworzy wersję DEMO Modułu Rekrutacja z pełnej wersji (rekrutacja/index.html).
# Demo: dane przykładowe, tylko klikanie – bez wpisywania, zapisu, logowania, poczty, chmury i pobierania.
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'rekrutacja' / 'index.html').read_text(encoding='utf-8')

s = src
s = s.replace('<title>CCTVG Moduł Rekrutacja</title>', '<title>CCTVG Moduł Rekrutacja – DEMO</title><meta name="robots" content="noindex">')
s = s.replace('<link rel="manifest" href="/rekrutacja/manifest.webmanifest">', '')
s = s.replace('href="/rekrutacja/icon.svg"', 'href="https://konradszewcctvg.org/rekrutacja/icon.svg"')
s = re.sub(r"if\('serviceWorker' in navigator\)navigator\.serviceWorker\.register\([^\n]*\n", "", s)
s = s.replace('<div id="appView" hidden>', '<div id="appView" hidden><div class="demoBar">🎬 <b>WERSJA DEMO</b> – dane przykładowe, możesz tylko oglądać i klikać. <a href="https://konradszewcctvg.org/program.html?p=cctvg1" target="_blank" rel="noopener">Kup pełną wersję →</a></div>')
s = s.replace('.toast{', '.tourBtn{position:fixed;left:18px;bottom:18px;z-index:60;background:linear-gradient(110deg,#111827,#374151);color:#fff;border:0;border-radius:99px;padding:12px 18px;font-weight:800;box-shadow:0 8px 24px #0004;cursor:pointer}.tourBtn.on{background:linear-gradient(110deg,#b91c1c,#ea580c)}.tourBub{position:fixed;z-index:70;max-width:320px;background:#111827;color:#fff;border-radius:14px;padding:12px 14px;font-size:14px;line-height:1.4;box-shadow:0 12px 34px #0005;transition:top .35s,left .35s,opacity .3s;pointer-events:none}.tourBub b{color:#fdba74}.tourHi{outline:3px solid #f97316!important;outline-offset:3px;border-radius:12px;animation:tp 1.1s ease-in-out infinite}@keyframes tp{50%{outline-color:#fde68a}}.mailPop{position:fixed;right:18px;top:60px;z-index:65;background:#fff;border:1px solid #e5e7eb;border-left:6px solid #16a34a;border-radius:14px;box-shadow:0 14px 40px #0003;padding:12px 16px;width:330px;transform:translateX(420px);transition:transform .45s cubic-bezier(.2,.9,.3,1.2);font-size:14px}.mailPop.in{transform:none}.bars i{transition:width 1.1s ease}.demoBar{background:#111827;color:#fff;text-align:center;padding:9px 12px;font-size:14px;position:sticky;top:0;z-index:20}.demoBar a{color:#fdba74;font-weight:800;margin-left:8px}\n.demo-ro input:not([type=checkbox]):not([type=color]),.demo-ro textarea{background:#f3f4f6!important;cursor:not-allowed}\n.toast{', 1)

start = s.rindex('(async()=>{db=await idb()')
end = s.index('</script></body></html>', start)
demo_js = r"""
/* ===== TRYB DEMO ===== */
const DEMO_MSG='🔒 To wersja demo – w pełnej wersji możesz to zrobić. Kup licencję na konradszewcctvg.org';
const demo=()=>{toast(DEMO_MSG);return false};
save=function(){};autoSave=async function(){lastAuto=Date.now();statusBar()};folderSync=async function(){};folderInit=async function(){dirHandle=null};
openDlg=function(){demo()};jobDel=demo;candDel=demo;intDel=demo;openFile=async function(){demo()};
setStatus=function(){demo();render()};mailFor=function(){show('emaile')};
mailPoll=async function(){};cloudSave=async function(){};cloudRestore=async function(){demo()};googleLogin=async function(){};
exportAll=async function(){demo()};exportCSV=function(){demo()};ics=function(){demo()};
jobPNG=async function(){demo()};allFormats=async function(){demo()};jobPage=function(){demo()};jobPrint=function(){demo()};
copyTxt=function(){demo()};toPortal=function(){demo()};
const _ust=ustawienia;ustawienia=function(){_ust();document.querySelectorAll('#v-ustawienia button,#v-ustawienia input[type=checkbox],#v-ustawienia input[type=file]').forEach(b=>{b.onclick=e=>{e.preventDefault();demo()};b.onchange=null;if(b.type==='checkbox')b.disabled=true;if(b.type==='file')b.disabled=true})};
const _em=emaile;emaile=function(){_em();['mGmail','mMail','mCopy','tSave','tNew'].forEach(id=>{const b=$(id);if(b)b.onclick=e=>{e.preventDefault();demo()}})};
const _js=jobStudio;jobStudio=function(id){_js(id);document.querySelectorAll('#stBody input[type=file]').forEach(i=>i.disabled=true);const c=document.querySelector('#stBody .bar button.btn:not(.g)');document.querySelectorAll('#stBody button').forEach(b=>{if(/Kopiuj|Pobierz|Strona HTML|Druk|Wszystkie formaty|Usuń logo/.test(b.textContent)){b.onclick=e=>{e.preventDefault();demo()}}})};
// blokada wpisywania: wszystkie pola tekstowe tylko do odczytu
function lockInputs(root){root.querySelectorAll('input:not([type=checkbox]):not([type=color]):not([type=file]),textarea').forEach(i=>{if(i.id==='licKey')return;i.readOnly=true;i.addEventListener('focus',()=>i.blur());i.title='Wersja demo – tylko podgląd'})}
document.body.classList.add('demo-ro');new MutationObserver(m=>m.forEach(x=>x.addedNodes.forEach(n=>n.nodeType===1&&lockInputs(n)))).observe(document.body,{childList:true,subtree:true});
document.addEventListener('keydown',e=>{const t=e.target;if((t.tagName==='INPUT'&&!['checkbox','color'].includes(t.type))||t.tagName==='TEXTAREA'){e.preventDefault();toast(DEMO_MSG)}},true);
document.addEventListener('paste',e=>{e.preventDefault();toast(DEMO_MSG)},true);
// przykładowe dane
function demoData(){const d=(n)=>new Date(Date.now()+n*864e5).toISOString().slice(0,10);const S0=blank();
 S0.firm='Firma Przykładowa Sp. z o.o.';S0.firmEmail='rekrutacja@firma-przyklad.pl';S0.firmPhone='500 600 700';S0.firmCity='Stalowa Wola';
 const J=(id,title,dept,place,salary,contract,count,status,design)=>{const t=tplFor(dept,title);return{id,title,dept,place,salary,contract,size:'1/1',exp:'Nie wymagamy',count,status,until:d(21),created:d(-10),desc:t.d.join('\n'),skills:t.r.join('\n'),offer:[contract==='Umowa o pracę'?'Umowę o pracę':contract].concat(OFFER).join('\n'),design,posted:[{p:'Facebook (grupy z pracą)',d:d(-8)},{p:'OLX Praca',d:d(-7)}]}};
 S0.jobs=[J('j1','Pracownik ochrony','Ochrona','Stalowa Wola','31 zł/h brutto','Umowa o pracę','3','aktywne',{layout:'nowoczesny'}),
  J('j2','Magazynier z UDT','Magazyn','Nisko','5200–6000 zł brutto','Umowa o pracę','2','aktywne',{layout:'plakat',c1:'#0f2a5c',c2:'#2563eb',bg:'#eff6ff',icon:'📦',head:'PRACA OD ZARAZ!'}),
  J('j3','Kierowca kat. C+E','Transport','Tarnobrzeg','9000 zł netto','B2B','1','zamknięte',{layout:'minimal',c1:'#065f46',c2:'#16a34a',bg:'#f0fdf4',icon:'🚚'})];
 const C=(id,name,email,phone,job,source,date,status,rating,notes,files)=>({id,name,email,phone,job,source,date,status,rating,notes,files:(files||[]).map((f,i)=>({id:id+'f'+i,name:f,size:120000})),history:[{d:new Date(date+'T09:00').toISOString(),t:'Dodano kandydata'}],fromMail:source==='E-mail'});
 S0.cands=[C('c1','Jan Kowalski','jan.kowalski@example.com','501 111 222','j1','E-mail',d(-6),'Rozmowa',4,'Doświadczenie 3 lata w ochronie obiektu.',['Jan_Kowalski_CV.pdf']),
  C('c2','Anna Nowak','anna.nowak@example.com','502 222 333','j1','OLX',d(-5),'Do rozpatrzenia',3,'',['CV_Anna_Nowak.pdf','List_motywacyjny.docx']),
  C('c3','Piotr Zieliński','piotr.z@example.com','503 333 444','j1','Facebook',d(-4),'Nowe',0,'',['Piotr_Zielinski_CV.pdf']),
  C('c4','Katarzyna Mazur','k.mazur@example.com','504 444 555','j2','Pracuj.pl',d(-9),'Zatrudniony',5,'Start od 1. dnia miesiąca. UDT aktualne.',['Mazur_CV.pdf']),
  C('c5','Marek Wiśniewski','marek.w@example.com','505 555 666','j2','E-mail',d(-3),'Oferta',4,'Czeka na decyzję do piątku.',['CV_Marek.pdf']),
  C('c6','Tomasz Lewandowski','t.lewandowski@example.com','506 666 777','j3','Indeed',d(-12),'Odrzucony',2,'Brak karty kierowcy.',['Lewandowski_CV.pdf']),
  C('c7','Magdalena Wójcik','m.wojcik@example.com','507 777 888','j1','E-mail',d(-1),'Nowe',0,'',['Magdalena_Wojcik_CV.pdf']),
  C('c8','Paweł Kamiński','p.kaminski@example.com','508 888 999','j2','Polecenie',d(-2),'Rozmowa',3,'Polecony przez pracownika.',['Kaminski_CV.pdf'])];
 S0.cands[6].unseen=true;S0.cands[2].unseen=true;
 S0.ints=[{id:'i1',cand:'c1',date:d(1),time:'09:00',place:'Biuro – ul. Przykładowa 1',dur:30,notes:''},{id:'i2',cand:'c8',date:d(2),time:'11:30',place:'Google Meet',dur:30,notes:''},{id:'i3',cand:'c5',date:d(-1),time:'10:00',place:'Biuro',dur:45,notes:'Dobre wrażenie.'},{id:'i4',cand:'c2',date:d(4),time:'13:00',place:'Biuro',dur:30,notes:''}];
 S0.sent=[{d:new Date(Date.now()-864e5).toISOString(),to:'jan.kowalski@example.com',s:'Zaproszenie na rozmowę – Pracownik ochrony',how:'gmail'}];
 S0.mail.on=true;S0.mail.last=Date.now()-60000;S0.cloud.on=true;S0.cloud.last=Date.now()-600000;return S0}

/* ===== POKAZ NA ŻYWO ===== */
let tourId=0;const tsleep=(ms,id)=>new Promise((ok,no)=>setTimeout(()=>tourId===id?ok():no('stop'),ms));
const tb=document.createElement('button');tb.className='tourBtn';tb.textContent='▶ Pokaz na żywo';document.body.append(tb);
const bub=document.createElement('div');bub.className='tourBub';bub.style.opacity=0;document.body.append(bub);
function hi(el,text){document.querySelectorAll('.tourHi').forEach(x=>x.classList.remove('tourHi'));if(!el){bub.style.opacity=0;return}el.classList.add('tourHi');el.scrollIntoView({block:'center',behavior:'smooth'});
 setTimeout(()=>{const r=el.getBoundingClientRect();bub.innerHTML=text;bub.style.opacity=1;const bw=Math.min(320,innerWidth-24);let L=r.left+r.width/2-bw/2;L=Math.max(12,Math.min(innerWidth-bw-12,L));let T=r.bottom+12;if(T+120>innerHeight)T=Math.max(12,r.top-bub.offsetHeight-12);bub.style.left=L+'px';bub.style.top=T+'px'},380)}
function mailPop(name,subj){const m=document.createElement('div');m.className='mailPop';m.innerHTML='<div style="font-size:12px;color:#16a34a;font-weight:800">✉ NOWA WIADOMOŚĆ · Gmail</div><b>'+esc(name)+'</b><div>'+esc(subj)+'</div><div style="font-size:12px;color:#6b7280;margin-top:4px">📎 CV.pdf · pobrano automatycznie</div>';document.body.append(m);requestAnimationFrame(()=>requestAnimationFrame(()=>m.classList.add('in')));setTimeout(()=>{m.classList.remove('in');setTimeout(()=>m.remove(),600)},4200)}
async function typeInto(el,text,id){el.value='';for(let i=0;i<text.length;i+=3){el.value=text.slice(0,i+3);el.scrollTop=el.scrollHeight;await tsleep(18,id)}}
const NEWC=[['Łukasz Nowicki','lukasz.nowicki@example.com','CV – Pracownik ochrony','j1'],['Ewa Dąbrowska','ewa.d@example.com','Aplikacja na stanowisko magazyniera','j2'],['Krzysztof Wróbel','k.wrobel@example.com','CV – Pracownik ochrony (weekendy)','j1']];
let tourN=0;
async function tour(){const id=++tourId;tb.classList.add('on');tb.textContent='⏸ Zatrzymaj pokaz';try{
 if(studio.open)studio.close();show('pulpit');await tsleep(500,id);
 hi(document.querySelector('#v-pulpit .grid'),'<b>Pulpit</b> – najważniejsze liczby rekrutacji w jednym miejscu.');await tsleep(3200,id);
 hi(document.getElementById('statusBar'),'Moduł <b>sam zapisuje dane co 30 s</b>, sprawdza pocztę co minutę i robi kopię w chmurze.');await tsleep(3300,id);
 // nowe CV z poczty
 const n=NEWC[tourN++%NEWC.length];hi(null);mailPop(n[0],n[2]);beep();await tsleep(1300,id);
 const c={id:'t'+Date.now(),name:n[0],email:n[1],phone:'',job:n[3],source:'E-mail',date:today(),status:'Nowe',rating:0,notes:'Temat: '+n[2],files:[{id:'tf'+Date.now(),name:n[0].replace(/ /g,'_')+'_CV.pdf',size:150000}],history:[{d:new Date().toISOString(),t:'CV z e-maila: '+n[2]}],fromMail:true,unseen:true};
 S.cands.push(c);S.mail.last=Date.now();toast('Nowe CV od '+n[0]);render();statusBar();
 hi(document.querySelector('#tabs [data-t=kandydaci]'),'<b>Nowe CV przyszło na Gmaila</b> – moduł sam dodał kandydata, plik CV i dał alert z dźwiękiem 🔔');await tsleep(3600,id);
 show('kandydaci');await tsleep(600,id);const row=[...document.querySelectorAll('#v-kandydaci tr')].find(r=>r.textContent.includes(n[0]));
 hi(row,'Kandydat już jest na liście – z e-mailem, stanowiskiem dopasowanym z tematu i plikiem CV.');await tsleep(3600,id);
 // zmiana statusu
 c.status='Do rozpatrzenia';c.rating=4;render();const row2=[...document.querySelectorAll('#v-kandydaci tr')].find(r=>r.textContent.includes(n[0]));
 hi(row2&&row2.querySelector('select'),'Jednym kliknięciem zmieniasz status i oceniasz kandydata ⭐⭐⭐⭐');await tsleep(3200,id);
 // rozmowa
 const dd=new Date(Date.now()+2*864e5).toISOString().slice(0,10);S.ints.push({id:'ti'+Date.now(),cand:c.id,date:dd,time:'10:30',place:'Biuro',dur:30,notes:''});c.status='Rozmowa';
 show('harmonogram');await tsleep(600,id);const ev=[...document.querySelectorAll('#v-harmonogram .ev')].find(e=>e.textContent.includes(n[0]));
 hi(ev||document.querySelector('#v-harmonogram .cal'),'Rozmowa zaplanowana – widać ją w kalendarzu i można dodać do Google / Outlook.');await tsleep(3400,id);
 // e-mail
 mailState={cand:c.id,tpl:'zaproszenie',int:''};show('emaile');await tsleep(500,id);const mb=$('mb');
 hi(mb,'Gotowy e-mail z zaproszeniem – imię, stanowisko i termin uzupełniają się same ✉');if(mb)await typeInto(mb,mb.value,id);await tsleep(2200,id);
 // kreator ogłoszeń
 hi(null);show('ogloszenia');await tsleep(500,id);jobStudio('j1');await tsleep(700,id);
 hi(document.getElementById('pv'),'<b>Kreator ogłoszeń</b> – gotowe grafiki na Facebooka i Instagram w kilka sekund 🎨');await tsleep(2500,id);
 const looks=[['plakat','granat','PRACA OD ZARAZ!'],['podzielony','zielony','SZUKAMY CIEBIE!'],['ramka','fiolet','DOŁĄCZ DO NAS'],['minimal','grafit','OFERTA PRACY'],['nowoczesny','czerwony','ZATRUDNIMY']];
 for(const [l,t,h] of looks){D.layout=l;const th=THEMES[t];D.c1=th[0];D.c2=th[1];D.bg=th[2];D.head=h;$('dLayout').value=l;$('dHead').value=h;$('dC1').value=D.c1;$('dC2').value=D.c2;$('dBg').value=D.bg;redraw();await tsleep(1500,id)}
 for(const f of ['kwadrat','story','post']){D.format=f;$('dFormat').value=f;redraw();await tsleep(1300,id)}
 const fb=$('fbTxt');hi(fb,'Tekst na Facebooka <b>z emoji i hashtagami</b> pisze się sam – 5 stylów do wyboru 😀');
 for(const st of ['energia','luz','krotki']){txtStyle=st;fbText();fb.scrollTop=0;await tsleep(1700,id)}
 studio.close();hi(null);
 // raporty
 show('raporty');await tsleep(100,id);document.querySelectorAll('#v-raporty .bars i').forEach(i=>{const w=i.style.width;i.style.width='0';requestAnimationFrame(()=>requestAnimationFrame(()=>i.style.width=w))});
 hi(document.querySelector('#v-raporty .grid.g2'),'<b>Raporty</b> – skąd przychodzą CV, ilu kandydatów na stanowisko, skuteczność rekrutacji 📊');await tsleep(3800,id);
 show('pulpit');await tsleep(400,id);hi(document.querySelector('.demoBar a'),'To wszystko działa w pełnej wersji – na Twoich danych, na Twoim komputerze. <b>Kup licencję</b> 👉');await tsleep(4500,id);
 hi(null);tb.classList.remove('on');tb.textContent='▶ Pokaz na żywo';tourId++;
 }catch(e){hi(null)}}
function stopTour(){tourId++;hi(null);tb.classList.remove('on');tb.textContent='▶ Pokaz na żywo'}
tb.onclick=()=>tb.classList.contains('on')?stopTour():tour();
addEventListener('pointerdown',e=>{if(tb.classList.contains('on')&&!e.target.closest('.tourBtn')&&e.isTrusted){stopTour();toast('Pokaz zatrzymany – klikaj samodzielnie. Wznowisz przyciskiem „▶ Pokaz na żywo”.')}},true);
let tourStarted=0;addEventListener('pointerdown',e=>{if(e.isTrusted&&!e.target.closest('.tourBtn'))tourStarted=1},true);
(async()=>{USER={id:'demo',email:'demo@firma-przyklad.pl',name:'Użytkownik demo',avatar:''};S=demoData();
 $('userName').textContent=USER.name;$('logoutBtn').textContent='Kup pełną wersję';$('logoutBtn').onclick=()=>open('https://konradszewcctvg.org/program.html?p=cctvg1','_blank','noopener');
 $('loginView').hidden=true;$('licView').hidden=true;$('appView').hidden=false;lastAuto=Date.now();render();statusBar();lockInputs(document.body);
 setTimeout(()=>toast('👋 Witaj w wersji demo – za chwilę pokaz na żywo…'),600);setTimeout(()=>{if(!tourStarted){tourStarted=1;tour()}},3500)})();
"""
s = s[:start] + demo_js + s[end:]
for name in ['rekrutacja/demo.html', 'demos/Modul_Rekrutacja_DEMO.html']:
    (root / name).write_text(s, encoding='utf-8')
print('demo ok', len(s))
