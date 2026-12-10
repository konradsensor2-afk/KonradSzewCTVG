import { createHmac,timingSafeEqual } from "node:crypto";
export default async function handler(req,res) {
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST")return res.status(405).json({verified:false});
 const secret=process.env.CCTVG_SANDBOX_WEBHOOK_V2_SECRET;
 if(!secret?.startsWith("whsec_"))return res.status(503).json({verified:false});
 try{
 const header=req.headers["stripe-signature"];
 if(typeof header!=="string"||header.length>4096)return res.status(403).json({verified:false});
 const parts=header.split(","),ts=parts.find(x=>x.startsWith("t="))?.slice(2)||"";
 if(!/^\d+$/.test(ts)||Math.abs(Date.now()/1000-Number(ts))>300)return res.status(403).json({verified:false});
 // The caller supplies raw text, never a reserialized JSON object.
 const chunks=[];let size=0;
 for await(const chunk of req){const b=Buffer.from(chunk);size+=b.length;if(size>1048576)return res.status(413).json({verified:false});chunks.push(b);}
 const raw=Buffer.concat(chunks);
 const expected=createHmac("sha256",secret).update(ts+".").update(raw).digest();
 const valid=parts.filter(x=>x.startsWith("v1=")).some(x=>{const hex=x.slice(3);return /^[a-f0-9]{64}$/i.test(hex)&&timingSafeEqual(expected,Buffer.from(hex,"hex"));});
 if(!valid)return res.status(403).json({verified:false});
 const event=JSON.parse(raw.toString("utf8"));
 if(event.livemode!==false)return res.status(403).json({verified:false});
 return res.status(200).json({verified:true});
 }catch{return res.status(403).json({verified:false});}
}
