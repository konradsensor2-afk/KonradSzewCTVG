import {listFiles,signedGet,probe,allowedDownloadHost,usingR2} from './_storage.mjs';
// Uniwersalne pobieranie instalatora dowolnego programu CCTVG (Cloudflare R2 lub Vercel Blob).
// Instalatory wgrywa się w CCTVG Studio → Instalatory jako installers/<produkt>/<wersja>/plik.exe|apk.
// GET  /api/download?product=<slug>        → {ready, version, size_mb, uploaded_at}
// POST /api/download {product, key}        → po weryfikacji CD KEY w Supabase: podpisany link na 15 minut
const licenseUrl='https://kssagkxicloqifejauvf.supabase.co/functions/v1/cctvg-download-v1';
// Dodatkowe foldery, w których mógł zostać wgrany instalator danego programu.
const aliases={'cctvg':['cctvg','cctvg-igi'],'cctvg-budowlanka':['cctvg-budowlanka','budowlanka'],'cctvg-hydraulik-windows':['cctvg-hydraulik-windows','cctvg-hydraulik-pro','cctvg-hydraulikpro']};
// Aplikacja na telefon wydawana na klucz wersji EXE (osobny folder, żeby nie mieszać wersji .exe i .apk).
const licencjaZ={'cctvg-budowlanka-android':'cctvg-budowlanka'};
// Plik APK wgrany przez pomyłkę do wersji Windows (lub odwrotnie) nie może zastąpić właściwego instalatora.
const typPliku={'cctvg-budowlanka':'exe','cctvg-budowlanka-android':'apk'};
const slugRe=/^[a-z0-9][a-z0-9-]{0,63}$/;
const folders=slug=>aliases[slug]??[slug];
export async function newest(slug){
 const re=new RegExp('^installers/('+folders(slug).join('|')+')/[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}/[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}\\.('+(typPliku[slug]??'exe|apk')+')$','i');
 const all=(await Promise.all(folders(slug).map(f=>listFiles('installers/'+f+'/')))).flat();
 const ok=all.filter(x=>re.test(x.pathname)&&!x.pathname.includes('..')&&x.size>1024);
 ok.sort((a,b)=>new Date(b.uploadedAt)-new Date(a.uploadedAt));
 return ok[0]||null;
}
export async function status(slug){
 const item=await newest(slug);
 if(!item)return {ready:false};
 try{await probe(item.pathname);}catch(e){console.error('Installer storage unavailable',String(e?.message||e?.name).slice(0,120));return {ready:false,store_unavailable:true};}
 return {ready:true,storage:usingR2?'r2':'blob',folder:item.pathname.split('/')[1],version:item.pathname.split('/')[2],size_mb:+(item.size/1048576).toFixed(2),uploaded_at:item.uploadedAt,file:item.pathname.toLowerCase().endsWith('.apk')?'apk':'exe'};
}
export async function signedFor(slug,key){
 const item=await newest(slug);
 if(!item)return {code:503,body:{ok:false,error:'Instalator tego programu nie został jeszcze wgrany. Skontaktuj się z CCTVG: 731 263 588.'}};
 const response=await fetch(licenseUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({product:licencjaZ[slug]??slug,key,mode:'blob-verify'}),signal:AbortSignal.timeout(10000)});
 const data=await response.json();
 if(!response.ok||data.ok!==true||data.blob_verified!==true)return {code:response.ok?403:response.status,body:{ok:false,error:data.error||'Brak aktywnej licencji'}};
 const url=new URL(await signedGet(item.pathname,900));
 if(url.protocol!=='https:'||!allowedDownloadHost(url.hostname))throw Error('Unexpected signed URL');
 return {code:200,body:{ok:true,url:url.href,expires_in:900}};
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 try{
  if(req.method==='GET'){
   const slug=String(req.query.product||'');
   if(!slugRe.test(slug))return res.status(400).json({ready:false,error:'Nieprawidłowy program'});
   return res.status(200).json(await status(slug));
  }
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({ok:false,error:'Niedozwolona metoda'});}
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  const slug=String(body?.product||'');
  if(!slugRe.test(slug))return res.status(400).json({ok:false,error:'Nieprawidłowy program'});
  if(typeof body?.key!=='string'||body.key.length<8||body.key.length>160)return res.status(400).json({ok:false,error:'Wpisz poprawny CD KEY'});
  const r=await signedFor(slug,body.key);
  return res.status(r.code).json(r.body);
 }catch(e){console.error('Download failure',String(e?.message||e?.name).slice(0,120));return res.status(503).json({ok:false,error:'Instalator chwilowo niedostępny'});}
}
