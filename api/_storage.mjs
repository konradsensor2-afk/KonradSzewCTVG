// Magazyn instalatorów CCTVG: Cloudflare R2 (gdy ustawione R2_* w Vercelu), w przeciwnym razie Vercel Blob.
// Jednolite API: listFiles(prefix) → [{pathname,size,uploadedAt}], signedGet(pathname,seconds), signedPut(pathname,seconds), probe(pathname).
import {AwsClient} from 'aws4fetch';
import {list,issueSignedToken,presignUrl} from '@vercel/blob';

const R2={endpoint:(process.env.R2_ENDPOINT||'').replace(/\/+$/,''),bucket:process.env.R2_BUCKET||'',id:process.env.R2_ACCESS_KEY_ID||'',secret:process.env.R2_SECRET_ACCESS_KEY||''};
export const usingR2=/^https:\/\/[a-z0-9]+\.(eu\.)?r2\.cloudflarestorage\.com$/i.test(R2.endpoint)&&/^[a-z0-9][a-z0-9-]{1,62}$/.test(R2.bucket)&&!!R2.id&&!!R2.secret;
const aws=usingR2?new AwsClient({accessKeyId:R2.id,secretAccessKey:R2.secret,service:'s3',region:'auto'}):null;
const objUrl=p=>R2.endpoint+'/'+R2.bucket+'/'+p.split('/').map(encodeURIComponent).join('/');
const xml=(s,tag)=>[...s.matchAll(new RegExp('<'+tag+'>([\\s\\S]*?)</'+tag+'>','g'))].map(m=>m[1]);
const unxml=s=>s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'");

export async function listFiles(prefix){
 if(usingR2){
  const out=[];let token='';
  for(let i=0;i<20;i++){
   const u=new URL(R2.endpoint+'/'+R2.bucket);u.searchParams.set('list-type','2');u.searchParams.set('prefix',prefix);u.searchParams.set('max-keys','1000');if(token)u.searchParams.set('continuation-token',token);
   const r=await aws.fetch(u.toString(),{signal:AbortSignal.timeout(10000)});
   if(!r.ok)throw Error('R2 list '+r.status);
   const body=await r.text();
   for(const c of xml(body,'Contents'))out.push({pathname:unxml(xml(c,'Key')[0]||''),size:Number(xml(c,'Size')[0]||0),uploadedAt:xml(c,'LastModified')[0]||''});
   if(xml(body,'IsTruncated')[0]!=='true')break;token=unxml(xml(body,'NextContinuationToken')[0]||'');if(!token)break;
  }
  return out;
 }
 const out=[];let cursor;
 for(let i=0;i<10;i++){const page=await list({prefix,limit:1000,...(cursor?{cursor}:{})});out.push(...page.blobs.map(b=>({pathname:b.pathname,size:b.size,uploadedAt:b.uploadedAt})));if(!page.hasMore)break;cursor=page.cursor;}
 return out;
}

async function presign(pathname,method,seconds,headers={}){
 const u=new URL(objUrl(pathname));u.searchParams.set('X-Amz-Expires',String(seconds));
 const s=await aws.sign(u.toString(),{method,headers,aws:{signQuery:true}});
 return s.url;
}

export async function signedGet(pathname,seconds=900){
 if(usingR2)return presign(pathname,'GET',seconds);
 const validUntil=Date.now()+seconds*1000;
 const token=await issueSignedToken({pathname,operations:['get'],validUntil:validUntil+60000});
 const {presignedUrl}=await presignUrl(token,{pathname,operation:'get',access:'private',validUntil});
 return presignedUrl;
}

export async function signedPut(pathname,seconds=3600){
 if(!usingR2)throw Error('R2 nie jest skonfigurowany');
 return presign(pathname,'PUT',seconds);
}

export async function removeFile(pathname){
 if(!usingR2)throw Error('R2 nie jest skonfigurowany');
 const r=await aws.fetch(objUrl(pathname),{method:'DELETE',signal:AbortSignal.timeout(10000)});
 if(!r.ok&&r.status!==204&&r.status!==404)throw Error('R2 delete '+r.status);
}

// Rzeczywisty odczyt pierwszych bajtów – wykrywa zablokowany/niedostępny magazyn.
export async function probe(pathname){
 const url=await signedGet(pathname,120);
 const r=await fetch(url,{headers:{Range:'bytes=0-1'},signal:AbortSignal.timeout(8000)});
 if(r.status!==200&&r.status!==206)throw Error('HTTP '+r.status);
 await r.arrayBuffer();
}

export const allowedDownloadHost=h=>/^[a-z0-9-]+\.private\.blob\.vercel-storage\.com$/i.test(h)||/^[a-z0-9]+\.(eu\.)?r2\.cloudflarestorage\.com$/i.test(h);


// Private objects used only by the encrypted team-update service.
export async function readPrivateR2(pathname){
 if(!usingR2)throw Error('R2 nie jest skonfigurowany');
 return aws.fetch(objUrl(pathname),{method:'GET',signal:AbortSignal.timeout(90000)});
}
export async function writePrivateR2(pathname,body,condition={}){
 if(!usingR2)throw Error('R2 nie jest skonfigurowany');
 return aws.fetch(objUrl(pathname),{
  method:'PUT',headers:{'Content-Type':'application/octet-stream',...condition},body,
  signal:AbortSignal.timeout(90000)
 });
}
