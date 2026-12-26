import {createCipheriv,createDecipheriv,createHmac,createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {usingR2,readPrivateR2,writePrivateR2,signedPut,signedGet,removeFile,allowedDownloadHost} from './_storage.mjs';

const BASE='https://asuczudczefjjrubjxzh.supabase.co';
const KEY='sb_publishable_qb0NHn3POt1PHyFkCdxOkA_J8zOPK85';
const ROOT='sokol-team-updates/';
const INDEX=ROOT+'index.private.json';
const TEAM=new Set(['sokol-cctvg','sokol-gforce','sokol-oc']);
const FILE=/^[a-f0-9]{24}\.bin$/;
const VER=/^\d{1,6}(\.\d{1,6}){1,3}$/;
const MAX=90*1024*1024;
const MIN=262144;
const EMPTY=Buffer.from('Bm5rRn8qZ1tQvc5CbRwiFnlz5slV0JA5+z0n0TLORelyHFwWZBaPtl4sgSwQ/am89dXI3+J1SgnLNJIvVGZoLA==','base64');
const RAW='https://raw.githubusercontent.com/konradsensor2-afk/aktualizacje/main/';
const sha=b=>createHash('sha256').update(b).digest('hex');
const hmac=(k,b)=>createHmac('sha256',k).update(b).digest();
export function compareVersions(a,b){
 const x=a.split('.').map(Number),y=b.split('.').map(Number);
 for(let i=0;i<4;i++){const c=(x[i]||0)-(y[i]||0);if(c)return Math.sign(c);}
 return 0;
}
export function encryptTeam(key,b){
 const iv=randomBytes(16),c=createCipheriv('aes-256-cbc',key.subarray(0,32),iv);
 const body=Buffer.concat([iv,c.update(b),c.final()]);
 return Buffer.concat([body,hmac(key.subarray(32),body)]);
}
export function decryptTeam(key,b){
 if(b.length<64||(b.length-48)%16!==0)throw Error('Nieprawidłowa paczka');
 const body=b.subarray(0,-32),tag=b.subarray(-32);
 if(!timingSafeEqual(hmac(key.subarray(32),body),tag))throw Error('Nieprawidłowy HMAC paczki');
 const d=createDecipheriv('aes-256-cbc',key.subarray(0,32),body.subarray(0,16));
 return Buffer.concat([d.update(body.subarray(16)),d.final()]);
}
export function isExe(b){
 if(b.length<MIN||b[0]!==77||b[1]!==90)return false;
 const n=b.readUInt32LE(60);
 return n>=64&&n<=b.length-4&&b.readUInt32LE(n)===0x4550;
}
const publicRecord=({program,wersja,plik,bajty,sha256,data})=>({program,wersja,plik,bajty,sha256,data});
const publicIndex=(state)=>({
 manifest:{name:'lista.bin',sha256:sha(Buffer.from(state.manifest,'base64')),size:Buffer.from(state.manifest,'base64').length},
 files:state.releases.map(x=>({name:x.plik,sha256:x.cipherSha,size:x.cipherBytes}))
});
const emptyState=()=>({releases:[],manifest:EMPTY.toString('base64')});
function teamKey(){
 const k=Buffer.from(process.env.SOKOL_TEAM_UPDATE_KEY||'','base64');
 if(k.length!==64)throw Error('Kanał SOKOŁA nie jest skonfigurowany.');
 return k;
}
async function isAdmin(req){
 const auth=req.headers.authorization;
 if(typeof auth!=='string'||!auth.startsWith('Bearer ')||auth.length>8192)return false;
 const headers={apikey:KEY,Authorization:auth},signal=AbortSignal.timeout(8000);
 const u=await fetch(BASE+'/auth/v1/user',{headers,signal});
 if(!u.ok)return false;
 const user=await u.json();
 if(typeof user.id!=='string'||!user.id)return false;
 const a=await fetch(BASE+'/rest/v1/cctvg_cms_admins?select=user_id&user_id=eq.'+encodeURIComponent(user.id),{headers,signal:AbortSignal.timeout(8000)});
 if(!a.ok)return false;
 const rows=await a.json();
 return Array.isArray(rows)&&rows.some(row=>row.user_id===user.id);
}
async function boundedRead(r,max){
 if(!r.ok)throw Error('Magazyn HTTP '+r.status);
 const length=Number(r.headers.get('content-length')||0);
 if(length>max)throw Error('Paczka przekracza limit');
 const reader=r.body.getReader(),parts=[];let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max)throw Error('Paczka przekracza limit');parts.push(Buffer.from(value));}}
 finally{try{await reader.cancel();}catch{}}
 return Buffer.concat(parts,n);
}
async function stateRead(key){
 const r=await readPrivateR2(INDEX);
 if(r.status===404){await r.body?.cancel();return {s:emptyState(),etag:null};}
 const etag=r.headers.get('etag');
 if(!etag)throw Error('Brak identyfikatora wersji magazynu');
 const s=JSON.parse((await boundedRead(r,1048576)).toString('utf8'));
 if(!Array.isArray(s.releases)||s.releases.length>6||typeof s.manifest!=='string')throw Error('Uszkodzony katalog aktualizacji');
 const decoded=JSON.parse(decryptTeam(key,Buffer.from(s.manifest,'base64')).toString('utf8'));
 if(JSON.stringify(decoded)!==JSON.stringify(s.releases.map(publicRecord)))throw Error('Niespójny katalog aktualizacji');
 for(const x of s.releases){if(!TEAM.has(x.program)||!VER.test(x.wersja)||!FILE.test(x.plik)||!/^[a-f0-9]{64}$/.test(x.cipherSha)||!Number.isSafeInteger(x.cipherBytes)||x.cipherBytes>MAX+64)throw Error('Uszkodzony wpis aktualizacji');}
 return {s,etag};
}
function validMeta(b){
 return TEAM.has(b.kod)&&typeof b.wersja==='string'&&VER.test(b.wersja)&&Number.isSafeInteger(b.size)&&b.size>=MIN&&b.size<=MAX;
}
const ticketKey=k=>hmac(k,Buffer.from('CCTVG/team-update/upload-ticket/v1'));
function makeTicket(k,body){
 const v=Buffer.from(JSON.stringify(body)).toString('base64url');
 return v+'.'+hmac(ticketKey(k),v).toString('base64url');
}
function readTicket(k,t){
 if(typeof t!=='string'||t.length>2048)throw Error('Nieprawidłowy identyfikator wysyłania');
 const [v,s,...rest]=t.split('.');
 if(!v||!s||rest.length)throw Error('Nieprawidłowy identyfikator wysyłania');
 const tag=Buffer.from(s,'base64url'),want=hmac(ticketKey(k),v);
 if(tag.length!==want.length||!timingSafeEqual(tag,want))throw Error('Nieprawidłowy identyfikator wysyłania');
 const b=JSON.parse(Buffer.from(v,'base64url').toString('utf8'));
 if(!validMeta(b)||!FILE.test(b.file)||!Number.isSafeInteger(b.exp)||b.exp<Date.now())throw Error('Wygasło wysyłanie. Wybierz plik ponownie.');
 return b;
}
const newFile=()=>randomBytes(12).toString('hex')+'.bin';
const latest=(s,kod)=>s.releases.filter(x=>x.program===kod).sort((a,b)=>compareVersions(b.wersja,a.wersja))[0];
function ensureNewer(s,kod,wersja){
 const old=latest(s,kod);
 if(old&&compareVersions(wersja,old.wersja)<=0)return 'Wydano już '+old.wersja+'. Podaj wyższą wersję.';
 return '';
}
async function mirrorStatus(s){
 try{
  const r=await fetch(RAW+'lista.bin',{headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(5000)});
  if(!r.ok)return false;
  return sha(await boundedRead(r,1048576))===publicIndex(s).manifest.sha256;
 }catch{return false;}
}
const error=(res,status,msg)=>res.status(status).json({error:msg});
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 try{
  if(req.method!=='GET'&&req.method!=='POST'){res.setHeader('Allow','GET, POST');return error(res,405,'Niedozwolona metoda');}
  const file=typeof req.query?.file==='string'?req.query.file:'';
  const pub=req.method==='GET'&&file!=='';
  if(!pub&&!await isAdmin(req))return error(res,403,'Brak uprawnień administratora');
  if(!usingR2)return error(res,503,'Magazyn R2 niedostępny');
  const k=teamKey();
  if(req.method==='GET'){
   const {s}=await stateRead(k);
   if(file==='mirror.json')return res.status(200).json(publicIndex(s));
   if(file==='lista.bin'){
    const b=Buffer.from(s.manifest,'base64');
    res.setHeader('Content-Type','application/octet-stream');
    return res.status(200).send(b);
   }
   if(file){
    if(!FILE.test(file)||!s.releases.some(x=>x.plik===file))return error(res,404,'Brak pliku');
    const url=new URL(await signedGet(ROOT+'released/'+file,600));
    if(url.protocol!=='https:'||!allowedDownloadHost(url.hostname))throw Error('Nieprawidłowy adres magazynu');
    res.setHeader('Location',url.href);
    return res.status(302).end();
   }
   return res.status(200).json({ready:true,releases:s.releases.map(({cipherSha,cipherBytes,...x})=>x),mirrored:await mirrorStatus(s),maxBytes:MAX});
  }
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
  if(b.action==='prepare'){
   if(!validMeta(b))return error(res,400,'Wybierz prawidłowy instalator EXE (0,25–90 MiB) i numer wersji.');
   const {s}=await stateRead(k),msg=ensureNewer(s,b.kod,b.wersja);
   if(msg)return error(res,409,msg);
   const p={kod:b.kod,wersja:b.wersja,size:b.size,file:newFile(),exp:Date.now()+25*60000};
   // Key stays in server storage and the authenticated publisher's memory. The upload is encrypted in the browser.
   const url=new URL(await signedPut(ROOT+'stage/'+p.file,1200));
   if(url.protocol!=='https:'||!allowedDownloadHost(url.hostname))throw Error('Nieprawidłowy adres magazynu');
   return res.status(200).json({url:url.href,token:makeTicket(k,p),key:k.toString('base64')});
  }
  if(b.action==='publish'){
   let p;try{p=readTicket(k,b.ticket);}catch(e){return error(res,400,e.message);}
   const expectedBytes=16+(Math.floor(p.size/16)+1)*16+32;
   let enc,raw;
   try{enc=await boundedRead(await readPrivateR2(ROOT+'stage/'+p.file),expectedBytes);raw=decryptTeam(k,enc);}
   catch{return error(res,400,'Nie można odczytać lub zweryfikować przesłanej paczki.');}
   if(enc.length!==expectedBytes||raw.length!==p.size||!isExe(raw))return error(res,400,'Paczka nie zawiera prawidłowego instalatora Windows.');
   const {s,etag}=await stateRead(k),msg=ensureNewer(s,p.kod,p.wersja);
   if(msg)return error(res,409,msg);
   const release={program:p.kod,wersja:p.wersja,plik:newFile(),bajty:raw.length,sha256:sha(raw),data:new Date().toISOString(),cipherSha:sha(enc),cipherBytes:enc.length,
    zmiany:(Array.isArray(b.zmiany)?b.zmiany:[]).slice(0,20).map(x=>String(x).trim().slice(0,300)).filter(Boolean)};
   const put=await writePrivateR2(ROOT+'released/'+release.plik,enc,{'If-None-Match':'*'});
   if(!put.ok)throw Error('Nie zapisano zaszyfrowanego instalatora');
   const releases=[...s.releases.filter(x=>x.program!==p.kod),...[...s.releases.filter(x=>x.program===p.kod),release].sort((a,b)=>compareVersions(b.wersja,a.wersja)).slice(0,2)];
   const manifest=encryptTeam(k,Buffer.from(JSON.stringify(releases.map(publicRecord)))).toString('base64');
   const idx=await writePrivateR2(INDEX,Buffer.from(JSON.stringify({releases,manifest})),etag?{'If-Match':etag}:{'If-None-Match':'*'});
   if(idx.status===412||idx.status===409)return error(res,409,'Inny administrator zmienił katalog. Odśwież i wyślij ponownie.');
   if(!idx.ok)throw Error('Nie zapisano katalogu aktualizacji');
   try{await removeFile(ROOT+'stage/'+p.file);}catch{}
   return res.status(200).json({ok:true,version:p.wersja,mirrorPending:true});
  }
  return error(res,400,'Nieznana operacja');
 }catch(e){console.error('Sokol team update:',String(e?.message||e).slice(0,160));return error(res,503,'Kanał aktualizacji SOKOŁA chwilowo niedostępny');}
}
