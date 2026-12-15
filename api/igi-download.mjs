import {list,issueSignedToken,presignUrl} from '@vercel/blob';
// Pobieranie instalatora CCTVG I.G.I z prywatnego magazynu Vercel Blob.
// Klucz CD KEY sprawdza Supabase (cctvg-download-v1, tryb blob-verify), dopiero potem powstaje podpisany link na 15 min.
// Wydawany jest najnowszy plik EXE wgrany w CCTVG Studio jako produkt "cctvg" (installers/cctvg/<wersja>/...).
const licenseUrl='https://kssagkxicloqifejauvf.supabase.co/functions/v1/cctvg-download-v1';
const product='cctvg';
const prefixes=['installers/cctvg/','installers/cctvg-igi/'];
const pathRe=/^installers\/cctvg(-igi)?\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}\.exe$/i;
const hostRe=/^[a-z0-9-]+\.private\.blob\.vercel-storage\.com$/i;
// Dokładny rozmiar IGICAD.EXE (wersja 2, SHA-256 73733dbc…57e2) — znajdzie plik także, gdy w Studio wybrano inny produkt.
const knownSizes=[154455581];
const anyRe=/^installers\/[a-z0-9][a-z0-9-]{0,63}\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}\.exe$/i;
async function listAll(pfx){
 let cursor,all=[];
 for(let i=0;i<10;i++){
  const page=await list({prefix:pfx,limit:1000,...(cursor?{cursor}:{})});
  all.push(...page.blobs);
  if(!page.hasMore)break;cursor=page.cursor;
 }
 return all.filter(x=>!x.pathname.includes('..')&&hostRe.test(new URL(x.url).hostname));
}
const byNewest=(a,b)=>new Date(b.uploadedAt)-new Date(a.uploadedAt);
async function newest(){
 const own=(await Promise.all(prefixes.map(listAll))).flat().filter(x=>pathRe.test(x.pathname)&&x.size>1024).sort(byNewest);
 if(own[0])return own[0];
 const other=(await listAll('installers/')).filter(x=>anyRe.test(x.pathname)&&knownSizes.includes(x.size)).sort(byNewest);
 return other[0]||null;
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 let stage='request';
 try{
  if(req.method==='GET'){
   const item=await newest();
   // Magazyn zawieszony (np. limit planu) = pobieranie niemożliwe → sprzedaż wstrzymana.
   if(item){try{const vu=Date.now()+120000;const t=await issueSignedToken({pathname:item.pathname,operations:['get'],validUntil:vu+60000});const {presignedUrl}=await presignUrl(t,{pathname:item.pathname,operation:'get',access:'private',validUntil:vu});const r=await fetch(presignedUrl,{headers:{Range:'bytes=0-1'},signal:AbortSignal.timeout(8000)});if(r.status!==200&&r.status!==206)throw Error('HTTP '+r.status);await r.arrayBuffer();}catch(e){console.error('Blob store unavailable',String(e?.message||e?.name).slice(0,120));return res.status(200).json({ready:false,store_unavailable:true});}}
   return res.status(200).json({ready:!!item,...(item?{folder:item.pathname.split('/')[1],version:item.pathname.split('/')[2],size_mb:+(item.size/1048576).toFixed(2),uploaded_at:item.uploadedAt}:{})});
  }
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({ok:false,error:'Niedozwolona metoda'});}
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(typeof body?.key!=='string'||body.key.length<8||body.key.length>160)return res.status(400).json({ok:false,error:'Wpisz poprawny CD KEY'});
  stage='find-installer';
  const item=await newest();
  if(!item)return res.status(503).json({ok:false,error:'Instalator I.G.I nie został jeszcze wgrany. Skontaktuj się z CCTVG: 731 263 588.'});
  stage='license-verification';
  const response=await fetch(licenseUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({product,key:body.key,mode:'blob-verify'}),signal:AbortSignal.timeout(10000)});
  const data=await response.json();
  if(!response.ok||data.ok!==true||data.blob_verified!==true)return res.status(response.ok?403:response.status).json({ok:false,error:data.error||'Brak aktywnej licencji'});
  const validUntil=Date.now()+900000;
  stage='issue-token';
  const token=await issueSignedToken({pathname:item.pathname,operations:['get'],validUntil:validUntil+60000});
  stage='sign-url';
  const {presignedUrl}=await presignUrl(token,{pathname:item.pathname,operation:'get',access:'private',validUntil});
  const u=new URL(presignedUrl);
  if(u.protocol!=='https:'||!hostRe.test(u.hostname)||!u.searchParams.has('vercel-blob-signature'))throw Error('Unexpected signed URL');
  return res.status(200).json({ok:true,url:u.href,expires_in:900});
 }catch(e){console.error('IGI download failure',stage,e?.name);return res.status(503).json({ok:false,error:'Instalator chwilowo niedostępny'});}
}
