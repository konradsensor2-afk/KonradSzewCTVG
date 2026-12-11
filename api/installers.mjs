import { handleUpload } from '@vercel/blob/client';
import { list } from '@vercel/blob';
const BASE='https://asuczudczefjjrubjxzh.supabase.co';
const KEY='sb_publishable_qb0NHn3POt1PHyFkCdxOkA_J8zOPK85';
const prefix='installers/';
const maxBytes=2*1024*1024*1024;
async function isAdmin(req){
 const auth=req.headers.authorization;
 if(typeof auth!=='string'||!auth.startsWith('Bearer '))return false;
 const headers={apikey:KEY,Authorization:auth};
 const u=await fetch(BASE+'/auth/v1/user',{headers});
 if(!u.ok)return false;
 const user=await u.json();
 if(typeof user.id!=='string'||!user.id)return false;
 let aal;try{aal=JSON.parse(Buffer.from(auth.slice(7).split('.')[1],'base64url').toString('utf8')).aal}catch{return false;}
 // The access token was validated by Supabase Auth above.
 if(aal!=='aal2'&&Array.isArray(user.factors)&&user.factors.some(f=>f.status==='verified'))return false;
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
   const cursor=typeof req.query.cursor==='string'?req.query.cursor:undefined;
   const page=await list({prefix,limit:100,...(cursor?{cursor}:{})});
   return res.status(200).json({blobs:page.blobs.map(({pathname,size,uploadedAt})=>({pathname,size,uploadedAt})),cursor:page.cursor,hasMore:page.hasMore});
  }
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'Niedozwolona metoda'});}
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(body?.type==='blob.generate-client-token'&&!await isAdmin(req))return res.status(403).json({error:'Brak uprawnień administratora'});
  const data=await handleUpload({body,request:req,
   onBeforeGenerateToken:async(pathname)=>{
    if(!/^installers\/[a-z0-9][a-z0-9-]{0,63}\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}\.(exe|apk)$/i.test(pathname)||pathname.includes('..'))throw new Error('Nieprawidłowa ścieżka EXE/APK');
    return {allowedContentTypes:['application/octet-stream','application/x-msdownload','application/vnd.microsoft.portable-executable','application/vnd.android.package-archive'],maximumSizeInBytes:maxBytes,addRandomSuffix:true,allowOverwrite:false};
   },
   onUploadCompleted:async()=>{}
  });
  return res.status(200).json(data);
 }catch(e){console.error('Installer API failed',e?.name);return res.status(400).json({error:'Operacja magazynu nie powiodła się'});}
}
