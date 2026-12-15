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
s = s.replace('.toast{', '.demoBar{background:#111827;color:#fff;text-align:center;padding:9px 12px;font-size:14px;position:sticky;top:0;z-index:20}.demoBar a{color:#fdba74;font-weight:800;margin-left:8px}\n.demo-ro input:not([type=checkbox]):not([type=color]),.demo-ro textarea{background:#f3f4f6!important;cursor:not-allowed}\n.toast{', 1)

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
(async()=>{USER={id:'demo',email:'demo@firma-przyklad.pl',name:'Użytkownik demo',avatar:''};S=demoData();
 $('userName').textContent=USER.name;$('logoutBtn').textContent='Kup pełną wersję';$('logoutBtn').onclick=()=>open('https://konradszewcctvg.org/program.html?p=cctvg1','_blank','noopener');
 $('loginView').hidden=true;$('licView').hidden=true;$('appView').hidden=false;lastAuto=Date.now();render();statusBar();lockInputs(document.body);
 setTimeout(()=>toast('👋 Witaj w wersji demo – klikaj śmiało po zakładkach!'),600)})();
"""
s = s[:start] + demo_js + s[end:]
for name in ['rekrutacja/demo.html', 'demos/Modul_Rekrutacja_DEMO.html']:
    (root / name).write_text(s, encoding='utf-8')
print('demo ok', len(s))
