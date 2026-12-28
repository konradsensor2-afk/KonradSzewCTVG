const BASE='https://asuczudczefjjrubjxzh.supabase.co';
const KEY='sb_publishable_qb0NHn3POt1PHyFkCdxOkA_J8zOPK85';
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
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Niedozwolona metoda'});}
 try{
 if(!await isAdmin(req))return res.status(403).json({error:'Brak uprawnień administratora'});
 const token=process.env.CCTVG_GITHUB_TOKEN;
 if(!token)return res.status(503).json({error:'Brak konfiguracji GitHub'});
 const r=await fetch('https://api.github.com/repos/konradsensor2-afk/sokol/actions/runs?per_page=10',{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},redirect:'error'});
 if(!r.ok)return res.status(502).json({error:'GitHub odrzucił zapytanie',upstreamStatus:r.status});
 const data=await r.json();
 return res.status(200).json({mode:'read-only',buildSubmission:false,runs:(data.workflow_runs||[]).map(({id,name,status,conclusion,created_at,updated_at,html_url})=>({id,name,status,conclusion,created_at,updated_at,html_url}))});
 }catch{return res.status(502).json({error:'Nie udało się sprawdzić statusu'});}
}
