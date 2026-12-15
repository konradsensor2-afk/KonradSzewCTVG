import {status,signedFor} from './download.mjs';
// Pobieranie instalatora CCTVG I.G.I – nakładka na uniwersalne /api/download (produkt "cctvg").
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 try{
  if(req.method==='GET')return res.status(200).json(await status('cctvg'));
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({ok:false,error:'Niedozwolona metoda'});}
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(typeof body?.key!=='string'||body.key.length<8||body.key.length>160)return res.status(400).json({ok:false,error:'Wpisz poprawny CD KEY'});
  const r=await signedFor('cctvg',body.key);
  return res.status(r.code).json(r.body);
 }catch(e){console.error('IGI download failure',String(e?.message||e?.name).slice(0,120));return res.status(503).json({ok:false,error:'Instalator chwilowo niedostępny'});}
}
