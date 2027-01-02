/* Ochrona dem CCTVG (Konrad Szewc | KonradszewcCTVG). Dołączana automatycznie przez scripts/build.mjs.
   Demo służy do testów: bez druku, PDF i plików, a dane testowe kasują się po podanym czasie. */
(cfg=>{
'use strict';
const ile=cfg.godziny>=48?Math.round(cfg.godziny/24)+' dniach':cfg.godziny+' godzinach';
let box,timer;
function info(t,ms=6000){
 if(!box){const h=document.createElement('div');h.id='cctvg-demo-info';h.style.cssText='position:fixed;left:0;right:0;bottom:18px;z-index:2147483647;pointer-events:none;display:flex;justify-content:center;padding:0 12px';
  const s=h.attachShadow({mode:'open'});s.innerHTML='<style>div{pointer-events:auto;max-width:560px;background:#10251d;color:#fff;font:600 15px/1.45 "Segoe UI",Arial,sans-serif;padding:13px 18px;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.45);border:1px solid #3c8f63;cursor:pointer}div[hidden]{display:none}</style><div role="status" hidden></div>';
  box=s.querySelector('div');box.onclick=()=>{box.hidden=true};document.documentElement.append(h);}
 box.textContent=t;box.hidden=false;clearTimeout(timer);timer=setTimeout(()=>{box.hidden=true},ms);
}
const stop=()=>info('🔒 Wersja demo do testów. Druk, PDF i pobieranie plików działają w pełnej wersji. Zapytaj: 731 263 588');
// Dane testowe: odliczanie od pierwszego uruchomienia, potem czysty start (tylko klucze tego dema)
const start='cctvg_demo_start:'+cfg.id,okres=cfg.godziny*36e5;
function wyczysc(){for(const k of Object.keys(localStorage))if(cfg.ls.some(p=>k.startsWith(p)))localStorage.removeItem(k);for(const n of cfg.idb)indexedDB.deleteDatabase(n);}
if(cfg.ls.length||cfg.idb.length)try{
 let t=Number(localStorage.getItem(start));const teraz=Date.now();
 if(!(t>0)||t>teraz){t=teraz;localStorage.setItem(start,t);}
 else if(teraz-t>=okres){wyczysc();t=teraz;localStorage.setItem(start,t);}
 const reszta=t+okres-teraz;if(reszta<2e9)setTimeout(()=>location.reload(),reszta+1000);
}catch(e){console.warn('Demo: brak pamięci przeglądarki.',e.name);}
// Atrapa okna wydruku, żeby program nie zgłaszał błędu
const okno=()=>{const d={write(){},writeln(){},open(){return d},close(){},title:'',addEventListener(){}};return{document:d,focus(){},blur(){},print(){},close(){},addEventListener(){},postMessage(){},location:{},closed:false,opener:null};};
const plik=a=>a.hasAttribute('download')||/^(blob|data):/i.test(a.getAttribute('href')||'');
const css='@media print{html:not(#a):not(#b):not(#c),html:not(#a):not(#b):not(#c) body{background:#fff!important;height:auto!important;overflow:visible!important;visibility:visible!important;display:block!important}html:not(#a):not(#b):not(#c) body>*,html:not(#a):not(#b):not(#c)>div{display:none!important}html:not(#a):not(#b):not(#c) body::before{content:"Wersja demo CCTVG do testów. Drukowanie działa w pełnej wersji: konradszewcctvg.org, tel. 731 263 588"!important;display:block!important;visibility:visible!important;position:static!important;opacity:1!important;color:#111!important;background:none!important;font:600 16px Arial!important;padding:20px!important}html:not(#a):not(#b):not(#c) body::after{content:none!important}}';
function chron(w){
 try{if(w.__cctvgDemo)return;Object.defineProperty(w,'__cctvgDemo',{value:1});}catch{return;}
 Object.defineProperty(w,'print',{value:stop,writable:false,configurable:false});
 const otworz=w.open;
 w.open=function(u){const s=String(u??'');if(!s||/^(about:blank|blob:|data:)/i.test(s)){stop();return okno();}return otworz.apply(w,arguments);};
 const P=w.HTMLAnchorElement.prototype,klik=w.HTMLElement.prototype.click;
 P.click=function(){if(plik(this))return stop();return klik.call(this);};
 w.addEventListener('click',e=>{const a=e.composedPath().find(x=>x&&x.tagName==='A');if(a&&plik(a)){e.preventDefault();e.stopImmediatePropagation();stop();}},true);
 if(w.showSaveFilePicker)w.showSaveFilePicker=()=>{stop();return Promise.reject(new w.DOMException('Wersja demo','AbortError'));};
 const styl=()=>{const s=w.document.createElement('style');s.textContent=css;w.document.documentElement.append(s);};
 if(w.document.documentElement)styl();else w.addEventListener('DOMContentLoaded',styl);
}
chron(window);
// Programy osadzone w ramkach (np. RENGER)
document.addEventListener('load',e=>{if(e.target&&e.target.tagName==='IFRAME')try{chron(e.target.contentWindow);}catch{}},true);
addEventListener('DOMContentLoaded',()=>{try{if(sessionStorage.getItem(start))return;sessionStorage.setItem(start,1);}catch{}
 setTimeout(()=>info('Wersja demo do testów. Druk i pliki są wyłączone'+(cfg.ls.length||cfg.idb.length?', a wpisane dane kasują się po '+ile:'')+'. Nie prowadź w niej prawdziwych zleceń.',9000),1200);});
})(__CFG__);
