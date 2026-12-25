/* CCTVG Studio – Upgrader: wysyłanie aktualizacji do klientów i podgląd komputerów (odpowiednik programu na Windows) */
(()=>{
 "use strict";
 const API='https://kssagkxicloqifejauvf.supabase.co/functions/v1/cctvg-upgrader-www-v1';
 // Foldery magazynu, w których /api/download szuka instalatora (jak w api/download.mjs).
 const ALIASY={'cctvg':['cctvg','cctvg-igi'],'cctvg-budowlanka':['cctvg-budowlanka','budowlanka'],'cctvg-hydraulik-windows':['cctvg-hydraulik-windows','cctvg-hydraulik-pro','cctvg-hydraulikpro']};
 const ZNAK='CCTVG-UPGRADER-PACZKA-1!',MAX_PACZKA=600*1048576;
 const $=id=>document.getElementById('upg-'+id);
 const el=(t,p={},k=[])=>{const e=document.createElement(t);Object.assign(e,p);for(const x of k)e.append(x);return e;};
 const enc=new TextEncoder();
 let dane=null,sklep={},pliki=[],magazyn='',wybrany='',filtr='',zajety=false,laduje=false,termin=0;
 const auth=()=>{if(typeof token!=='string'||!token)throw Error('Zaloguj się jako administrator');return {Authorization:'Bearer '+token};};
 const status=(t,typ='')=>{const s=$('status');s.textContent=t;s.className='upg-status '+typ;};
 async function json(u,o={}){const r=await fetch(u,{cache:'no-store',...o});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Błąd '+r.status);return d;}
 const wyslij=(u,b)=>json(u,{method:'POST',headers:{...auth(),'Content-Type':'application/json'},body:JSON.stringify(b)});
 const cz=v=>{const c=String(v||'').split('.').map(x=>parseInt(x,10)||0);while(c.length<4)c.push(0);return c;};
 const por=(a,b)=>{const x=cz(a),y=cz(b);for(let i=0;i<4;i++)if(x[i]!==y[i])return x[i]<y[i]?-1:1;return 0;};
 const kiedy=t=>{const s=(Date.now()-new Date(t))/1000;return s<150?'teraz':s<3600?Math.round(s/60)+' min temu':s<86400?Math.round(s/3600)+' godz. temu':new Date(t).toLocaleDateString('pl-PL');};
 const nazwa=k=>(dane?.programy.find(p=>p.kod===k)||{}).nazwa||(k==='program-testowy'?'Program testowy':k);
 const wer=k=>sklep[k]?.ready?sklep[k].version:'';
 const komputery=()=>(dane?.instalacje||[]).filter(i=>i.stan!=='odinstalowany');
 const plikiProgramu=k=>{const f=ALIASY[k]||[k];return pliki.filter(p=>f.includes(p.pathname.split('/')[1])).sort((a,b)=>new Date(b.uploadedAt)-new Date(a.uploadedAt));};
 function stan(i){const v=wer(i.kod);
  if(v&&por(i.wersja,v)>=0)return ['ok','Aktualny'];
  if(!v)return ['','Brak instalatora w sklepie'];
  if(i.stan==='blad')return ['zle','Błąd: '+(i.opis||'aktualizacja się nie udała')];
  if(i.stan==='odlozona')return ['cz','Odłożył na później'];
  if(i.stan==='pokazana')return ['cz','Czeka na kliknięcie'];
  return ['cz','Jeszcze nie widział'];}

 function rysuj(){
  if(!dane)return;
  const K=komputery(),box=$('programy');box.replaceChildren();
  if(!dane.programy.some(p=>p.kod===wybrany))wybrany=dane.programy[0]?.kod||'';
  for(const p of dane.programy){
   const s=sklep[p.kod],m=K.filter(i=>i.kod===p.kod),a=m.filter(i=>s?.ready&&por(i.wersja,s.version)>=0).length;
   const b=el('button',{type:'button',className:'upg-prog'},[el('b',{textContent:p.nazwa}),
    el('span',{textContent:!s?'Sprawdzam sklep…':s.ready?'W sklepie: '+s.version+' · '+String(s.size_mb).replace('.',',')+' MB':s.store_unavailable?'Magazyn chwilowo niedostępny':s.blad?'Brak danych ze sklepu':'Brak instalatora w sklepie'}),
    el('span',{className:m.length?(a===m.length?'upg-ok':'upg-cz'):'',textContent:m.length?'Zaktualizowane: '+a+' z '+m.length:'Jeszcze nikt z Upgraderem'})]);
   b.setAttribute('aria-pressed',String(p.kod===wybrany));
   b.onclick=()=>{if(zajety)return;wybrany=p.kod;filtr=p.kod;rysuj();};
   box.append(b);
  }
  $('cel').textContent=nazwa(wybrany);
  const v=wer(wybrany);$('teraz').textContent=v?'Teraz w sklepie jest wersja '+v+'. Nowa musi być wyższa.':'W sklepie nie ma jeszcze instalatora tego programu. Zacznij np. od 1.0.0.';
  const h=$('historia');h.replaceChildren();
  const P=plikiProgramu(wybrany);
  P.forEach((p,n)=>{const w=p.pathname.split('/')[2],z=dane.nowosci?.[wybrany]?.[w]||[];
   const r=el('div',{className:'upg-wer'},[el('div',{},[el('b',{textContent:w+(n===0?' · u klientów teraz':'')}),el('div',{className:'hint',textContent:new Date(p.uploadedAt).toLocaleString('pl-PL')+' · '+(p.size/1048576).toFixed(1).replace('.',',')+' MB'+(z.length?' · '+z.join('; '):'')})])]);
   if(n===0&&magazyn==='r2'){const b=el('button',{type:'button',className:'secondary',textContent:'Wycofaj'});b.onclick=()=>wycofaj(p,P[1],b);r.append(b);}
   h.append(r);});
  if(!P.length)h.append(el('p',{className:'hint',textContent:'Brak wysłanych wersji.'}));
  const sel=$('filtr');const stare=filtr;sel.replaceChildren(el('option',{value:'',textContent:'Wszystkie programy'}),...[...new Set([...dane.programy.map(p=>p.kod),...K.map(i=>i.kod)])].map(k=>el('option',{value:k,textContent:nazwa(k)})));sel.value=stare;
  const t=$('komputery');t.replaceChildren();const L=K.filter(i=>!filtr||i.kod===filtr);
  for(const i of L){const s=stan(i);const td=(l,x,c='')=>{const e=el('td',{textContent:x,className:c});e.dataset.l=l;return e;};
   t.append(el('tr',{},[td('Komputer',i.komputer||'bez nazwy','upg-nazwa'),td('Program',nazwa(i.kod)),td('Ma wersję',i.wersja),td('W sklepie',wer(i.kod)||'—'),td('Ostatnio online',kiedy(i.ostatni)),td('Stan',s[1],s[0]?'upg-'+s[0]:'')]));}
  if(!L.length){const e=el('td',{colSpan:6,className:'hint',textContent:filtr?'Żaden komputer z tym programem nie zgłosił się jeszcze przez Upgradera.':'Nikt jeszcze nie zainstalował programu z Upgraderem.'});t.append(el('tr',{},[e]));}
 }

 async function laduj(){
  if(laduje)return;laduje=true;
  try{
   const h=auth();
   const [d,m]=await Promise.all([json(API,{headers:h}),json('/api/installers',{headers:h}).catch(e=>({blad:e.message}))]);
   dane=d;if(m.blobs){pliki=m.blobs;magazyn=m.storage;}rysuj();
   await Promise.all(d.programy.map(async p=>{try{sklep[p.kod]=await json('/api/download?product='+encodeURIComponent(p.kod));}catch{sklep[p.kod]={blad:true};}}));
   rysuj();$('czas').textContent='Zaktualizowano '+new Date().toLocaleTimeString('pl-PL')+(m.blad?' · Nie wczytano historii plików: '+m.blad:'');
  }catch(e){$('czas').textContent=e.message;}finally{laduje=false;}
 }

 async function typ(plik){
  const b=new Uint8Array(await plik.slice(0,4000000).arrayBuffer());
  if(b[0]!==77||b[1]!==90)throw Error('To nie jest instalator Windows (.exe).');
  const s=new TextDecoder('latin1').decode(b);
  return s.includes('Inno Setup')?'inno':s.includes('Nullsoft')?'nsis':'exe';
 }
 const maUpgradera=async plik=>new TextDecoder('latin1').decode(await plik.slice(-24).arrayBuffer())===ZNAK;
 // Układ paczki jak w programie na Windows: Upgrader + instalator + opis JSON + stopka 44 bajty.
 async function dolacz(plik,rodzaj,kod,wersja){
  const r=await fetch('/upgrader/CCTVG-Upgrader-Setup.exe',{cache:'no-cache'});if(!r.ok)throw Error('Nie można pobrać Upgradera ze strony ('+r.status+')');
  const u=new Uint8Array(await r.arrayBuffer());if(u[0]!==77||u[1]!==90)throw Error('Plik Upgradera na stronie jest uszkodzony.');
  const tresc=await plik.arrayBuffer();
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',tresc)),x=>x.toString(16).padStart(2,'0')).join('');
  const czysta=plik.name.replace(/[^a-zA-Z0-9._-]/g,'-').slice(-100);
  const o=enc.encode(JSON.stringify({kod,nazwa:nazwa(kod),wersja,typ:rodzaj,plik:czysta,sha256:sha}));
  const st=new Uint8Array(44),w=new DataView(st.buffer);w.setBigInt64(0,BigInt(u.length),true);w.setBigInt64(8,BigInt(tresc.byteLength),true);w.setInt32(16,o.length,true);st.set(enc.encode(ZNAK),20);
  return new Blob([u,tresc,o,st],{type:'application/octet-stream'});
 }
 const wgraj=(url,plik)=>new Promise((ok,zle)=>{const x=new XMLHttpRequest();x.open('PUT',url);
  x.upload.onprogress=e=>{if(e.lengthComputable){const p=e.loaded/e.total*100;$('pasek').value=p;status('Wysyłam plik: '+Math.round(p)+'%');}};
  x.onload=()=>x.status>=200&&x.status<300?ok():zle(Error('Magazyn odrzucił plik ('+x.status+')'));x.onerror=()=>zle(Error('Przerwane połączenie z magazynem'));x.send(plik);});

 async function publikuj(e){
  e.preventDefault();if(zajety)return;
  const plik=$('plik').files?.[0],wersja=$('wersja').value.trim(),kod=wybrany;
  const zmiany=$('zmiany').value.split('\n').map(x=>x.replace(/^[-•*]\s*/,'').trim()).filter(Boolean).slice(0,20);
  if(!kod)return status('Najpierw wybierz program.','upg-zle');
  if(!plik)return status('Najpierw wybierz instalator .exe.','upg-zle');
  if(!/^\d{1,6}(\.\d{1,6}){1,3}$/.test(wersja))return status('Wpisz numer wersji cyframi, np. 1.0.1.','upg-zle');
  zajety=true;$('wyslij').disabled=true;
  try{
   status('Sprawdzam plik i sklep…');auth();
   const teraz=await json('/api/download?product='+encodeURIComponent(kod));sklep[kod]=teraz;
   if(teraz.store_unavailable)throw Error('Magazyn plików jest chwilowo niedostępny.');
   if(teraz.ready&&por(wersja,teraz.version)<=0)throw Error('W sklepie jest już '+teraz.version+'. Wpisz wyższy numer, inaczej Upgrader u klienta nic nie zauważy.');
   if(magazyn!=='r2')throw Error('Magazyn plików nie odpowiada. Odśwież stronę i spróbuj ponownie.');
   if(plik.size<262144)throw Error('Plik jest za mały jak na instalator. Upgrader pomija pliki poniżej 0,25 MB.');
   if(plik.size>2147483648)throw Error('Plik może mieć najwyżej 2 GB.');
   const rodzaj=await typ(plik),gotowy=await maUpgradera(plik);let doWyslania=plik,dopisek='';
   if($('dolacz').checked&&!gotowy){
    if(plik.size>MAX_PACZKA)throw Error('Do tak dużego pliku (ponad 600 MB) nie dołożę Upgradera w przeglądarce. Odznacz tę opcję albo zbuduj plik w programie na Windows.');
    status('Dokładam Upgradera do instalatora…');doWyslania=await dolacz(plik,rodzaj,kod,wersja);dopisek=' z dołożonym Upgraderem';
   }
   const n=komputery().filter(i=>i.kod===kod).length;
   if(!confirm('Wysłać '+nazwa(kod)+' '+wersja+' do klientów?\n\nKomputery z Upgraderem: '+n+'. Każdy klient dostanie powiadomienie i sam kliknie „Zainstaluj”. Ten sam plik będzie też do pobrania w sklepie.')){status('Nic nie wysłano.');return;}
   await wyslij(API,{action:'nowosci',kod,wersja,zmiany});
   $('pasek').hidden=false;$('pasek').value=0;status('Łączę z magazynem…');
   const los=Array.from(crypto.getRandomValues(new Uint8Array(9)),b=>'abcdefghijklmnopqrstuvwxyz0123456789'[b%36]).join('');
   const baza=plik.name.replace(/\.exe$/i,'').replace(/[^a-zA-Z0-9._-]/g,'-').replace(/\.{2,}/g,'.').slice(0,90);
   const d=await wyslij('/api/installers',{action:'r2-presign',pathname:'installers/'+kod+'/'+wersja+'/setup-'+baza+'-'+los+'.exe',size:doWyslania.size});
   await wgraj(d.url,doWyslania);
   const po=await json('/api/download?product='+encodeURIComponent(kod));sklep[kod]=po;
   if(!po.ready||po.version!==wersja)throw Error('Plik został wgrany, ale sklep pokazuje wersję '+(po.version||'brak')+'. Kliknij Odśwież.');
   $('form').reset();$('plik-opis').textContent='Nie wybrano pliku';
   status('Wysłane: '+nazwa(kod)+' '+wersja+dopisek+'. Klienci dostaną powiadomienie, gdy ich Upgrader sprawdzi sklep.'+(rodzaj==='exe'&&!gotowy?' Uwaga: nie rozpoznałem rodzaju instalatora, więc przy aktualizacji klient może zobaczyć jego okno.':''),'upg-ok');
   await laduj();
  }catch(err){status('Nie wysłano: '+err.message,'upg-zle');}
  finally{zajety=false;$('wyslij').disabled=false;$('pasek').hidden=true;}
 }

 async function wycofaj(p,poprz,b){
  const w=p.pathname.split('/')[2];
  if(zajety||!confirm('Wycofać wersję '+w+' ('+nazwa(wybrany)+')?\n\nPlik zostanie usunięty na stałe. '+(poprz?'W sklepie wróci wersja '+poprz.pathname.split('/')[2]+'.':'W sklepie nie zostanie żaden instalator tego programu.')+' Kto już zaktualizował, zostaje przy '+w+'.'))return;
  zajety=true;b.disabled=true;
  try{await wyslij('/api/installers',{action:'r2-delete',pathname:p.pathname});status('Wycofano wersję '+w+'.','upg-ok');}
  catch(e){status('Nie wycofano: '+e.message,'upg-zle');b.disabled=false;}
  finally{zajety=false;await laduj();}
 }
 async function nowyProgram(e){
  e.preventDefault();const b=$('nowy-dodaj');b.disabled=true;
  try{const kod=$('nowy-kod').value.trim();await wyslij(API,{action:'program',kod,nazwa:$('nowy-nazwa').value.trim()});
   $('nowy').reset();$('nowy').closest('details').open=false;wybrany=kod;filtr='';status('Dodano program. Teraz wybierz jego instalator i wpisz wersję.','upg-ok');await laduj();}
  catch(err){status('Nie dodano programu: '+err.message,'upg-zle');}finally{b.disabled=false;}
 }
 function init(){
  if(!$('form'))return;const panel=document.getElementById('panel'),sekcja=document.getElementById('upgrader-section');
  $('form').onsubmit=publikuj;$('nowy').onsubmit=nowyProgram;$('odswiez').onclick=laduj;$('filtr').onchange=e=>{filtr=e.target.value;rysuj();};
  const opis=()=>{const f=$('plik').files?.[0];$('plik-opis').textContent=f?f.name+' · '+(f.size/1048576).toFixed(1).replace('.',',')+' MB':'Nie wybrano pliku';
   const m=f&&f.name.match(/(\d+(?:\.\d+){1,3})(?=[^\d]|$)/);if(m&&!$('wersja').value)$('wersja').value=m[1];status('');};
  $('plik').onchange=opis;
  const s=$('strefa');['dragover','dragenter'].forEach(n=>s.addEventListener(n,e=>{e.preventDefault();s.classList.add('nad');}));['dragleave','drop'].forEach(n=>s.addEventListener(n,()=>s.classList.remove('nad')));
  s.addEventListener('drop',e=>{e.preventDefault();if(zajety||!e.dataTransfer.files.length)return;$('plik').files=e.dataTransfer.files;opis();});
  $('nowy-nazwa').oninput=e=>{$('nowy-kod').value=('cctvg-'+e.target.value.toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/cctvg/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')).slice(0,64).replace(/-+$/,'');};
  window.addEventListener('beforeunload',e=>{if(zajety)e.preventDefault();});
  const zmiana=()=>{clearInterval(termin);if(panel.hidden){dane=null;sklep={};pliki=[];for(const k of ['programy','historia','komputery'])$(k).replaceChildren();return;}laduj();termin=setInterval(()=>{if(!document.hidden&&!zajety&&sekcja.getClientRects().length)laduj();},60000);};
  new MutationObserver(zmiana).observe(panel,{attributes:true,attributeFilter:['hidden']});if(!panel.hidden)zmiana();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
