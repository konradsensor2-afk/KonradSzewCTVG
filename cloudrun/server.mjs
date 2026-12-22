import http from 'node:http';
import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {pipeline} from 'node:stream/promises';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist=path.resolve(root,'dist');
const api=path.resolve(root,'api');
const rawHandlers=new Set(['cctvg-sandbox-signature']);
const maxBody=4*1024*1024;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2','.mp4':'video/mp4','.pdf':'application/pdf','.zip':'application/zip','.wasm':'application/wasm','.txt':'text/plain; charset=utf-8'};
const handlers=new Map();
for(const name of await fs.readdir(api)){
  if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]*\.mjs$/.test(name))continue;
  const mod=await import(pathToFileURL(path.join(api,name)).href);
  if(typeof mod.default==='function')handlers.set(name.slice(0,-4),mod.default);
}
function response(res,status,payload){
  if(res.headersSent){res.end();return;}
  res.statusCode=status;
  res.setHeader('content-type','application/json; charset=utf-8');
  res.setHeader('cache-control','no-store');
  res.end(JSON.stringify(payload));
}
function queryParams(params){
  const q=Object.create(null);
  for(const [k,v] of params)q[k]=Object.hasOwn(q,k)?[].concat(q[k],v):v;
  return q;
}
async function requestBody(req){
  const chunks=[];let total=0;
  for await(const chunk of req){
    total+=chunk.length;
    if(total>maxBody)throw Object.assign(new Error('Body too large'),{status:413});
    chunks.push(chunk);
  }
  const raw=Buffer.concat(chunks).toString('utf8');
  if(!raw)return undefined;
  if((req.headers['content-type']||'').includes('application/json')){
    try{return JSON.parse(raw);}catch{throw Object.assign(new Error('Invalid JSON'),{status:400});}
  }
  return raw;
}
async function fileFor(name){
  const segments=name.split('/').filter(Boolean);
  if(segments.some(s=>s==='.'||s==='..'||s.startsWith('.')||s.includes('\\')||s.includes('\0')))return null;
  let file=path.resolve(dist,...segments);
  if(file!==dist&&!file.startsWith(dist+path.sep))return null;
  let st=await fs.stat(file).catch(()=>null);
  if(st?.isDirectory()){file=path.join(file,'index.html');st=await fs.stat(file).catch(()=>null);}
  if(!st&& !path.extname(file)){file+='.html';st=await fs.stat(file).catch(()=>null);}
  if(!st?.isFile())return null;
  const real=await fs.realpath(file);
  if(!real.startsWith(dist+path.sep))return null;
  return {file:real,size:st.size};
}
const server=http.createServer(async(req,res)=>{
  res.setHeader('x-content-type-options','nosniff');
  try{
    const url=new URL(req.url,'http://localhost');
    let pathname;
    try{pathname=decodeURIComponent(url.pathname);}catch{return response(res,400,{error:'Invalid URL'});}
    if(pathname==='/healthz')return response(res,200,{status:'ok'});
    if(pathname.startsWith('/api/')){
      const route=pathname.slice(5);
      const handler=handlers.get(route);
      if(!handler)return response(res,404,{error:'API not found'});
      res.setHeader('cache-control','no-store');
      req.query=queryParams(url.searchParams);
      res.status=code=>{res.statusCode=code;return res;};
      res.json=data=>{res.setHeader('content-type','application/json; charset=utf-8');res.end(JSON.stringify(data));return res;};
      if(!rawHandlers.has(route))req.body=await requestBody(req);
      await handler(req,res);
      if(!res.writableEnded){if(!res.headersSent)response(res,500,{error:'API returned no response'});else res.end();}
      return;
    }
    if(!['GET','HEAD'].includes(req.method))return response(res,405,{error:'Method not allowed'});
    const result=await fileFor(pathname);
    if(!result)return response(res,404,{error:'Not found'});
    const ext=path.extname(result.file).toLowerCase();
    res.statusCode=200;
    res.setHeader('content-type',mime[ext]||'application/octet-stream');
    res.setHeader('content-length',result.size);
    res.setHeader('cache-control',ext==='.html'?'no-cache':'public, max-age=300');
    if(req.method==='HEAD')return res.end();
    await pipeline(createReadStream(result.file),res);
  }catch(e){
    console.error('Request failed',e?.status||500,e?.name||'Error');
    if(!res.headersSent)response(res,e?.status===413?413:e?.status===400?400:500,{error:e?.status===413?'Body too large':e?.status===400?'Invalid request':'Internal server error'});
    else if(!res.writableEnded)res.destroy();
  }
});
server.requestTimeout=60000;
server.headersTimeout=15000;
const port=Number(process.env.PORT||8080);
server.listen(port,'0.0.0.0',()=>console.log('CCTVG Cloud Run listening on '+port+' ('+handlers.size+' API handlers)'));
process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
