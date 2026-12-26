import { handleUpload } from '@vercel/blob/client';
import { list } from '@vercel/blob';
import { usingR2, listFiles, signedGet, signedPut, removeFile } from './_storage.mjs';
// CCTVG Studio → Instalatory. Magazyn: Cloudflare R2 (gdy skonfigurowany), inaczej Vercel Blob.
const BASE='https://asuczudczefjjrubjxzh.supabase.co';
const KEY='sb_publishable_qb0NHn3POt1PHyFkCdxOkA_J8zOPK85';
const prefix='installers/';
const maxBytes=2*1024*1024*1024;
const pathRe=/^installers\/[a-z0-9][a-z0-9-]{0,63}\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}\.(exe|apk)$/i;
async function isAdmin(req){
 const auth=req.headers.authorization;
 if(typeof auth!=='string'||!auth.startsWith('Bearer '))return false;
 const headers={apikey:KEY,Authorization:auth};
 const u=await fetch(BASE+'/auth/v1/user',{headers});
 if(!u.ok)return false;
 const user=await u.json();
 if(typeof user.id!=='string'||!user.id)return false;
 const a=await fetch(BASE+'/rest/v1/cctvg_cms_admins?select=user_id&user_id=eq.'+encodeURIComponent(user.id),{headers});
 if(!a.ok)return false;
 const rows=await a.json();
 return Array.isArray(rows)&&rows.some(row=>row.user_id===user.id);
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 try{
  if(req.method==='GET'){
   if(!await isAdmin(req))return res.status(403).json({error:'Brak uprawnień administratora'});
   if(usingR2){
    const files=(await listFiles(prefix)).sort((a,b)=>new Date(b.uploadedAt)-new Date(a.uploadedAt));
    return res.status(200).json({storage:'r2',blobs:files,total_mb:+(files.reduce((s,f)=>s+f.size,0)/1048576).toFixed(1),hasMore:false});
   }
   const cursor=typeof req.query.cursor==='string'?req.query.cursor:undefined;
   const page=await list({prefix,limit:100,...(cursor?{cursor}:{})});
   return res.status(200).json({storage:'blob',blobs:page.blobs.map(({pathname,size,uploadedAt})=>({pathname,size,uploadedAt})),cursor:page.cursor,hasMore:page.hasMore});
  }
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'Niedozwolona metoda'});}
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(body?.action==='r2-presign'||body?.action==='r2-delete'||body?.action==='r2-download'){
   if(!usingR2)return res.status(409).json({error:'Magazyn R2 nie jest skonfigurowany'});
   if(!await isAdmin(req))return res.status(403).json({error:'Brak uprawnień administratora'});
   const pathname=String(body.pathname||'');
   if(!pathRe.test(pathname)||pathname.includes('..'))return res.status(400).json({error:'Nieprawidłowa ścieżka EXE/APK'});
   if(body.action==='r2-presign'&&['sokol-cctvg','sokol-gforce','sokol-oc'].includes(pathname.split('/')[1]))return res.status(400).json({error:'Wybierz szyfrowany kanał SOKOŁA w sekcji Upgrader.'});
   if(body.action==='r2-delete'){await removeFile(pathname);return res.status(200).json({ok:true});}
   if(body.action==='r2-download')return res.status(200).json({url:await signedGet(pathname,300)});
   if(!Number.isInteger(body.size)||body.size<4||body.size>maxBytes)return res.status(400).json({error:'Plik musi mieć do 2 GiB'});
   return res.status(200).json({url:await signedPut(pathname,3600)});
  }
  if(body?.type==='blob.generate-client-token'&&!await isAdmin(req))return res.status(403).json({error:'Brak uprawnień administratora'});
  const data=await handleUpload({body,request:req,
   onBeforeGenerateToken:async(pathname)=>{
    if(!pathRe.test(pathname)||pathname.includes('..'))throw new Error('Nieprawidłowa ścieżka EXE/APK');
    if(['sokol-cctvg','sokol-gforce','sokol-oc'].includes(pathname.split('/')[1]))throw new Error('Wybierz szyfrowany kanał SOKOŁA w sekcji Upgrader.');
    return {allowedContentTypes:['application/octet-stream','application/x-msdownload','application/vnd.microsoft.portable-executable','application/vnd.android.package-archive'],maximumSizeInBytes:maxBytes,addRandomSuffix:true,allowOverwrite:false};
   },
   onUploadCompleted:async()=>{}
  });
  return res.status(200).json(data);
 }catch(e){console.error('Installer API failed',String(e?.message||e?.name).slice(0,120));return res.status(400).json({error:'Operacja magazynu nie powiodła się'});}
}

