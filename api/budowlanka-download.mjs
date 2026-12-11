import {list,issueSignedToken,presignUrl} from '@vercel/blob';
const licenseUrl='https://kssagkxicloqifejauvf.supabase.co/functions/v1/cctvg-download-v1';
const prefix='installers/cctvg-budowlanka/1.0.0/';
const expectedSize=165178909;
async function candidate(){
 const result=await list({prefix,limit:100});
 if(result.hasMore)return null;
 const matches=result.blobs.filter(x=>x.size===expectedSize&&/^installers\/cctvg-budowlanka\/1\.0\.0\/[a-zA-Z0-9._-]+\.exe$/i.test(x.pathname)&&!x.pathname.includes('..')&&/^[a-z0-9-]+\.private\.blob\.vercel-storage\.com$/i.test(new URL(x.url).hostname));
 return matches.length===1?matches[0]:null;
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 let stage='request';
 try{
  if(req.method==='GET'){
   const item=await candidate();
   return res.status(200).json({ready:!!item});
  }
  if(req.method!=='POST')return res.status(405).json({ok:false,error:'Niedozwolona metoda'});
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(body?.product!=='cctvg-budowlanka'||typeof body.key!=='string'||body.key.length<8||body.key.length>160)return res.status(400).json({ok:false,error:'Wpisz poprawny CD KEY'});
  stage='find-installer';
  const item=await candidate();
  stage='license-verification';
  const response=await fetch(licenseUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({product:body.product,key:body.key,...(item?{mode:'blob-verify'}:{})}),signal:AbortSignal.timeout(10000)});
  const data=await response.json();
  if(!response.ok||data.ok!==true)return res.status(response.ok?403:response.status).json({ok:false,error:data.error||'Brak aktywnej licencji'});
  if(!item){if(typeof data.url!=='string')throw Error('Missing storage URL');return res.status(200).json({ok:true,url:data.url,expires_in:900});}
  if(data.blob_verified!==true)return res.status(403).json({ok:false,error:'Nie potwierdzono licencji'});
  const validUntil=Date.now()+900000;
  stage='issue-token';
  const token=await issueSignedToken({pathname:item.pathname,operations:['get'],validUntil:validUntil+60000});
  stage='sign-url';
  const {presignedUrl}=await presignUrl(token,{pathname:item.pathname,operation:'get',access:'private',validUntil});
  stage='validate-signed-url';
  const u=new URL(presignedUrl);
  if(u.protocol!=='https:'||!/^[a-z0-9-]+\.private\.blob\.vercel-storage\.com$/i.test(u.hostname)||!u.searchParams.has('vercel-blob-signature'))throw Error('Unexpected signed URL');
  return res.status(200).json({ok:true,url:u.href,expires_in:900});
 }catch(e){console.error('Budowlanka download failure',stage,e?.name);return res.status(503).json({ok:false,ready:false,error:'Instalator chwilowo niedostępny'});}
}
