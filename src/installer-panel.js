import { upload } from '@vercel/blob/client';
const el=id=>document.getElementById(id);
const form=el('installer-form'),status=el('installer-status'),bar=el('installer-progress'),submit=el('installer-submit'),list=el('installer-list'),more=el('installer-more');
let cursor, busy=false, storage='blob';
function auth(){if(typeof token!=='string'||!token)throw Error('Zaloguj się jako administrator');return {Authorization:'Bearer '+token};}
async function refresh(append=false){
 const headers=auth();
 const u='/api/installers'+(append&&cursor?'?cursor='+encodeURIComponent(cursor):'');
 const response=await fetch(u,{headers,cache:'no-store'});
 if(!response.ok)throw Error('Nie można odczytać magazynu ('+response.status+')');
 const data=await response.json();
 storage=data.storage||'blob';
 if(!append)list.replaceChildren();
 if(!append&&storage==='r2'){const info=document.createElement('p');info.className='hint';info.textContent='Magazyn: Cloudflare R2 · zajęte '+data.total_mb+' MB z 10 240 MB darmowych.';list.append(info);}
 for(const item of data.blobs){
  const row=document.createElement('article');
  const h=document.createElement('strong');h.textContent=item.pathname;
  const p=document.createElement('p');p.textContent=(item.size/1048576).toFixed(2)+' MB · '+new Date(item.uploadedAt).toLocaleString('pl-PL');
  row.append(h,p);
  if(storage==='r2'){const get=document.createElement('button');get.type='button';get.className='secondary';get.textContent='Pobierz';
   get.onclick=async()=>{get.disabled=true;status.textContent='Przygotowuję plik…';
    try{const r=await fetch('/api/installers',{method:'POST',headers:{...auth(),'Content-Type':'application/json'},body:JSON.stringify({action:'r2-download',pathname:item.pathname})});const d=await r.json().catch(()=>({}));if(!r.ok||!d.url)throw Error(d.error||'Błąd '+r.status);
     const a=document.createElement('a');a.href=d.url;a.rel='noopener noreferrer';a.click();status.textContent='Pobieranie rozpoczęte. Plik będzie w folderze Pobrane.';}
    catch(e){status.textContent='Nie pobrano: '+e.message;}finally{get.disabled=false;}};
   row.append(get);
   const del=document.createElement('button');del.type='button';del.className='secondary';del.textContent='Usuń';
   del.onclick=async()=>{if(!confirm('Usunąć na stałe plik '+item.pathname+'?'))return;del.disabled=true;
    try{const r=await fetch('/api/installers',{method:'POST',headers:{...auth(),'Content-Type':'application/json'},body:JSON.stringify({action:'r2-delete',pathname:item.pathname})});if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Błąd '+r.status);await refresh();}
    catch(e){status.textContent='Nie usunięto: '+e.message;del.disabled=false;}};
   row.append(del);}
  list.append(row);
 }
 if(!data.blobs.length&&!append)list.append(document.createTextNode('Brak instalatorów.'));
 cursor=data.cursor;more.hidden=!data.hasMore;
}
el('installer-refresh').onclick=()=>refresh().catch(e=>status.textContent=e.message);
more.onclick=()=>refresh(true).catch(e=>status.textContent=e.message);
el('installer-file').addEventListener('change',()=>{const f=el('installer-file').files?.[0];el('installer-selected').textContent=f?f.name+' · '+(f.size/1048576).toFixed(2)+' MB':'Nie wybrano pliku';status.textContent='';});
form.onsubmit=async e=>{
 e.preventDefault();if(busy)return;
 const file=el('installer-file').files?.[0];
 const product=el('installer-product').value.trim().toLowerCase(),version=el('installer-version').value.trim();
 if(!file){status.textContent='Najpierw wybierz plik z telefonu lub komputera.';el('installer-file').focus();return;}
 const declaredExt=file.name.toLowerCase().endsWith('.apk')?'apk':file.name.toLowerCase().endsWith('.exe')?'exe':null;if(file.size<4||file.size>2*1024**3){status.textContent='Wybierz prawidłowy plik EXE lub APK do 2 GiB.';return;}
 if(!/^[a-z0-9][a-z0-9-]{0,63}$/.test(product)||! /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}$/.test(version)||version.includes('..')){status.textContent='Sprawdź produkt i wersję. Przykład: cctvg-budowlanka, 1.0.0.';return;}

 busy=true;submit.disabled=true;bar.hidden=false;bar.value=0;status.textContent='Sprawdzanie pliku…';
 try{
  auth();
  const magic=new Uint8Array(await file.slice(0,4).arrayBuffer());
  const mz=magic[0]===77&&magic[1]===90,zip=magic[0]===80&&magic[1]===75&&magic[2]===3&&magic[3]===4;
  let ext=declaredExt;
  if(!ext&&mz)ext='exe';
  if(ext==='exe'){
   if(!mz||file.size<64)throw Error('Nieprawidłowy nagłówek instalatora Windows.');
   const dos=new DataView(await file.slice(0,64).arrayBuffer()),off=dos.getUint32(60,true);
   if(off<64||off>file.size-4)throw Error('Nieprawidłowy nagłówek PE.');
   const pe=new Uint8Array(await file.slice(off,off+4).arrayBuffer());
   if(pe[0]!==80||pe[1]!==69||pe[2]!==0||pe[3]!==0)throw Error('Nieprawidłowy nagłówek PE.');
  }else if(ext==='apk'){if(!zip)throw Error('Brak nagłówka ZIP pakietu APK.');}
  else throw Error('Wybierz instalator Windows EXE lub plik z rozszerzeniem APK.');
 const name='setup-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'-').replace(/\.{2,}/g,'.').slice(0,100).replace(/\.(exe|apk)$/i,'')+'.'+ext;

  status.textContent='Łączenie z prywatnym magazynem…';
  if(storage==='r2'){
   const rnd=Array.from(crypto.getRandomValues(new Uint8Array(9)),b=>'abcdefghijklmnopqrstuvwxyz0123456789'[b%36]).join('');
   const pathname='installers/'+product+'/'+version+'/'+name.replace(/\.(exe|apk)$/i,'')+'-'+rnd+'.'+ext;
   const r=await fetch('/api/installers',{method:'POST',headers:{...auth(),'Content-Type':'application/json'},body:JSON.stringify({action:'r2-presign',pathname,size:file.size})});
   const d=await r.json().catch(()=>({}));if(!r.ok||!d.url)throw Error(d.error||'Brak zgody na wgranie ('+r.status+')');
   await new Promise((resolve,reject)=>{const x=new XMLHttpRequest();x.open('PUT',d.url);
    x.upload.onprogress=ev=>{if(ev.lengthComputable){const pc=ev.loaded/ev.total*100;bar.value=pc;status.textContent='Przesyłanie: '+Math.round(pc)+'%';}};
    x.onload=()=>x.status>=200&&x.status<300?resolve():reject(Error('Magazyn R2 odrzucił plik ('+x.status+'). Sprawdź ustawienia CORS bucketa.'));
    x.onerror=()=>reject(Error('Brak połączenia z magazynem R2. Sprawdź ustawienia CORS bucketa.'));x.send(file);});
  }else{
   await upload('installers/'+product+'/'+version+'/'+name,file,{access:'private',handleUploadUrl:'/api/installers',headers:auth(),multipart:file.size>5*1024**2,contentType:'application/octet-stream',onUploadProgress:p=>{bar.value=p.percentage;status.textContent='Przesyłanie: '+Math.round(p.percentage)+'%';}});
  }
  bar.value=100;status.textContent='Instalator wgrany. Sprzedaż nie została zmieniona.';el('installer-file').value='';el('installer-selected').textContent='Wybierz kolejny plik EXE lub APK.';
  try{await refresh()}catch(e){status.textContent='Instalator wgrany, ale nie odświeżono listy: '+e.message;}
 }catch(e){status.textContent='Nie udało się przesłać: '+(e?.message||String(e));}finally{submit.disabled=false;busy=false;}
};
new MutationObserver(()=>{if(!el('panel').hidden){refresh().catch(e=>status.textContent=e.message);}else{list.replaceChildren();more.hidden=true;cursor=undefined;status.textContent='';}}).observe(el('panel'),{attributes:true,attributeFilter:['hidden']});
