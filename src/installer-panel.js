import { upload } from '@vercel/blob/client';
const el=id=>document.getElementById(id);
const form=el('installer-form'),status=el('installer-status'),bar=el('installer-progress'),submit=el('installer-submit'),list=el('installer-list'),more=el('installer-more');
let cursor, busy=false;
function auth(){if(typeof token!=='string'||!token)throw Error('Zaloguj się jako administrator');return {Authorization:'Bearer '+token};}
async function refresh(append=false){
 const headers=auth();
 const u='/api/installers'+(append&&cursor?'?cursor='+encodeURIComponent(cursor):'');
 const response=await fetch(u,{headers,cache:'no-store'});
 if(!response.ok)throw Error('Nie można odczytać magazynu ('+response.status+')');
 const data=await response.json();
 if(!append)list.replaceChildren();
 for(const item of data.blobs){
  const row=document.createElement('article');
  const h=document.createElement('strong');h.textContent=item.pathname;
  const p=document.createElement('p');p.textContent=(item.size/1048576).toFixed(2)+' MB · '+new Date(item.uploadedAt).toLocaleString('pl-PL');
  row.append(h,p);list.append(row);
 }
 if(!list.children.length)list.textContent='Brak instalatorów.';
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
 const ext=file.name.toLowerCase().split('.').pop();if(!['exe','apk'].includes(ext)||file.size<4||file.size>2*1024**3){status.textContent='Wybierz prawidłowy plik EXE lub APK do 2 GiB.';return;}
 if(!/^[a-z0-9][a-z0-9-]{0,63}$/.test(product)||! /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}$/.test(version)||version.includes('..')){status.textContent='Sprawdź produkt i wersję. Przykład: cctvg-budowlanka, 1.0.0.';return;}
 const name='setup-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'-').replace(/\.{2,}/g,'.').slice(0,100).replace(/\.(exe|apk)$/i,'')+'.'+ext;
 busy=true;submit.disabled=true;bar.hidden=false;bar.value=0;status.textContent='Sprawdzanie pliku…';
 try{
  auth();
  const magic=new Uint8Array(await file.slice(0,4).arrayBuffer());
  if(ext==='exe'&&(magic[0]!==77||magic[1]!==90))throw Error('Brak nagłówka MZ instalatora Windows.');if(ext==='apk'&&(magic[0]!==80||magic[1]!==75||magic[2]!==3||magic[3]!==4))throw Error('Brak nagłówka ZIP pakietu APK.');
  status.textContent='Łączenie z prywatnym magazynem…';
  await upload('installers/'+product+'/'+version+'/'+name,file,{access:'private',handleUploadUrl:'/api/installers',headers:auth(),multipart:file.size>5*1024**2,contentType:'application/octet-stream',onUploadProgress:p=>{bar.value=p.percentage;status.textContent='Przesyłanie: '+Math.round(p.percentage)+'%';}});
  bar.value=100;status.textContent='Instalator wgrany. Sprzedaż nie została zmieniona.';el('installer-file').value='';el('installer-selected').textContent='Wybierz kolejny plik EXE lub APK.';
  try{await refresh()}catch(e){status.textContent='Instalator wgrany, ale nie odświeżono listy: '+e.message;}
 }catch(e){status.textContent='Nie udało się przesłać: '+(e?.message||String(e));}finally{submit.disabled=false;busy=false;}
};
new MutationObserver(()=>{if(!el('panel').hidden){refresh().catch(e=>status.textContent=e.message);}else{list.replaceChildren();more.hidden=true;cursor=undefined;status.textContent='';}}).observe(el('panel'),{attributes:true,attributeFilter:['hidden']});
