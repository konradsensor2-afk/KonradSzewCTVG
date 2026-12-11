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
form.onsubmit=async e=>{
 e.preventDefault();if(busy)return;
 const file=el('installer-file').files[0];
 const product=el('installer-product').value.trim(),version=el('installer-version').value.trim();
 if(!file||!file.name.toLowerCase().endsWith('.exe')||file.size<2||file.size>2*1024**3){status.textContent='Wybierz EXE o rozmiarze do 2 GiB.';return;}
 const magic=new Uint8Array(await file.slice(0,2).arrayBuffer());
 if(magic[0]!==77||magic[1]!==90){status.textContent='Plik nie ma nagłówka MZ instalatora Windows.';return;}
 const name=file.name.replace(/[^a-zA-Z0-9._-]/g,'-').replace(/^[^a-zA-Z0-9]+/,'').slice(0,100).replace(/\.exe$/i,'')+'.exe';
 busy=true;submit.disabled=true;bar.hidden=false;bar.value=0;status.textContent='Przesyłanie do prywatnego magazynu…';
 try{
  await upload('installers/'+product+'/'+version+'/'+name,file,{access:'private',handleUploadUrl:'/api/installers',headers:auth(),multipart:file.size>5*1024**2,contentType:'application/octet-stream',onUploadProgress:p=>{bar.value=p.percentage;status.textContent='Przesyłanie: '+Math.round(p.percentage)+'%';}});
  bar.value=100;status.textContent='Instalator wgrany. Sprzedaż nie została zmieniona.';el('installer-file').value='';
  await refresh();
 }catch(e){status.textContent='Błąd: '+e.message;}finally{submit.disabled=false;busy=false;}
};
new MutationObserver(()=>{if(!el('panel').hidden){refresh().catch(e=>status.textContent=e.message);}else{list.replaceChildren();more.hidden=true;cursor=undefined;status.textContent='';}}).observe(el('panel'),{attributes:true,attributeFilter:['hidden']});
