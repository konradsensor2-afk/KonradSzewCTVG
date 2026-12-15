import {list,issueSignedToken,presignUrl} from '@vercel/blob';
// Uniwersalne pobieranie instalatora dowolnego programu CCTVG z prywatnego magazynu Vercel Blob.
// Instalatory wgrywa się w CCTVG Studio → Instalatory jako installers/<produkt>/<wersja>/plik.exe|apk.
// GET  /api/download?product=<slug>        → {ready, version, size_mb, uploaded_at}
// POST /api/download {product, key}        → po weryfikacji CD KEY w Supabase: podpisany link na 15 minut
const licenseUrl='https://kssagkxicloqifejauvf.supabase.co/functions/v1/cctvg-download-v1';
// Dodatkowe foldery, w których mógł zostać wgrany instalator danego programu.
const aliases={'cctvg':['cctvg','cctvg-igi'],'cctvg-budowlanka':['cctvg-budowlanka','budowlanka'],'cctvg-hydraulik-windows':['cctvg-hydraulik-windows','cctvg-hydraulik-pro']};
const slugRe=/^[a-z0-9][a-z0-9-]{0,63}$/;
const hostRe=/^[a-z0-9-]+\.private\.blob\.vercel-storage\.com$/i;
const folders=slug=>aliases[slug]??[slug];
async function listAll(prefix){
 let cursor,all=[];
 for(let i=0;i<10;i++){const page=await list({prefix,limit:1000,...(cursor?{cursor}:{})});all.push(...page.blobs);if(!page.hasMore)break;cursor=page.cursor;}
 return all;
}
async function newest(slug){
 const re=new RegExp('^installers/('+folders(slug).join('|')+')/[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}/[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}\\.(exe|apk)$','i');
 const all=(await Promise.all(folders(slug).map(f=>listAll('installers/'+f+'/')))).flat();
 const ok=all.filter(x=>re.test(x.pathname)&&!x.pathname.includes('..')&&x.size>1024&&hostRe.test(new URL(x.url).hostname));
 ok.sort((a,b)=>new Date(b.uploadedAt)-new Date(a.uploadedAt));
 return ok[0]||null;
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 let stage='request';
 try{
  if(req.method==='GET'){
   const slug=String(req.query.product||'');
   if(!slugRe.test(slug))return res.status(400).json({ready:false,error:'Nieprawidłowy program'});
   const item=await newest(slug);
   // Magazyn zawieszony (np. limit planu) = pobieranie niemożliwe → sprzedaż wstrzymana.
   if(item){try{const vu=Date.now()+120000;const t=await issueSignedToken({pathname:item.pathname,operations:['get'],validUntil:vu+60000});const {presignedUrl}=await presignUrl(t,{pathname:item.pathname,operation:'get',access:'private',validUntil:vu});const r=await fetch(presignedUrl,{headers:{Range:'bytes=0-1'},signal:AbortSignal.timeout(8000)});if(r.status!==200&&r.status!==206)throw Error('HTTP '+r.status);await r.arrayBuffer();}catch(e){console.error('Blob store unavailable',String(e?.message||e?.name).slice(0,120));return res.status(200).json({ready:false,store_unavailable:true});}}
   return res.status(200).json({ready:!!item,...(item?{version:item.pathname.split('/')[2],size_mb:+(item.size/1048576).toFixed(2),uploaded_at:item.uploadedAt,file:item.pathname.endsWith('.apk')?'apk':'exe'}:{})});
  }
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({ok:false,error:'Niedozwolona metoda'});}
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  const slug=String(body?.product||'');
  if(!slugRe.test(slug))return res.status(400).json({ok:false,error:'Nieprawidłowy program'});
  if(typeof body?.key!=='string'||body.key.length<8||body.key.length>160)return res.status(400).json({ok:false,error:'Wpisz poprawny CD KEY'});
  stage='find-installer';
  const item=await newest(slug);
  if(!item)return res.status(503).json({ok:false,error:'Instalator tego programu nie został jeszcze wgrany. Skontaktuj się z CCTVG: 731 263 588.'});
  stage='license-verification';
  const response=await fetch(licenseUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({product:slug,key:body.key,mode:'blob-verify'}),signal:AbortSignal.timeout(10000)});
  const data=await response.json();
  if(!response.ok||data.ok!==true||data.blob_verified!==true)return res.status(response.ok?403:response.status).json({ok:false,error:data.error||'Brak aktywnej licencji'});
  const validUntil=Date.now()+900000;
  stage='sign';
  const token=await issueSignedToken({pathname:item.pathname,operations:['get'],validUntil:validUntil+60000});
  const {presignedUrl}=await presignUrl(token,{pathname:item.pathname,operation:'get',access:'private',validUntil});
  const u=new URL(presignedUrl);
  if(u.protocol!=='https:'||!hostRe.test(u.hostname)||!u.searchParams.has('vercel-blob-signature'))throw Error('Unexpected signed URL');
  return res.status(200).json({ok:true,url:u.href,expires_in:900});
 }catch(e){console.error('Download failure',stage,e?.name);return res.status(503).json({ok:false,error:'Instalator chwilowo niedostępny'});}
}
