/* CCTVG Studio – kod z telefonu. Wymóg włącza się dopiero po wpisaniu poprawnego kodu, więc nie można odciąć sobie dostępu. */
(()=>{
 "use strict";
 const $=id=>document.getElementById('mfa2-'+id),panel=document.getElementById('panel');
 let wybrany='',zajety=false;
 const info=(t,zle)=>{$('info').textContent=t;$('info').className='upg-status '+(zle?'mfa2-zle':'');};
 const rpc=(f,b={})=>request('/rest/v1/rpc/'+f,'POST',b);
 const pokaz=(id,x)=>{$(id).hidden=!x;};
 const blad=e=>e.status===429?'Za dużo prób. Odczekaj kilka minut.':e.status===422||e.status===400?'Kod się nie zgadza. Wpisz aktualny kod z telefonu.':e.message;
 async function stan(){
  if(panel.hidden||!token)return;
  try{
   const [s,u]=await Promise.all([rpc('cctvg_mfa_stan_v1'),authRequest(token,'/user')]);
   const mam=(u.factors||[]).filter(f=>f.status==='verified'&&f.factor_type==='totp');
   $('stan').textContent=s.wymagane?'Włączone. Przy każdym logowaniu na konto '+u.email+' panel prosi o kod z telefonu.':'Wyłączone. Na konto '+u.email+' wystarczy samo hasło albo Google.';
   $('stan').className=s.wymagane?'mfa2-ok':'mfa2-uw';
   pokaz('wlacz',!s.wymagane);pokaz('wylacz',s.wymagane);pokaz('kod-form',false);pokaz('nowy',false);
   $('inne').textContent=(s.inne_bez_kodu||[]).length?'Bez kodu nadal wchodzi się na: '+s.inne_bez_kodu.join(', ')+'. Zaloguj się na to konto i włącz kod także tam.':'';
   $('wlacz').onclick=()=>start(mam,u);
  }catch(e){$('stan').textContent='Nie udało się sprawdzić zabezpieczenia: '+e.message;}
 }
 async function start(mam,u){
  if(zajety)return;zajety=true;info('');
  try{
   if(mam.length){
    wybrany=mam[0].id;const s=$('wybor');s.replaceChildren(...mam.map(f=>{const o=document.createElement('option');o.value=f.id;o.textContent=f.friendly_name||'Aplikacja z kodami';return o;}));
    s.onchange=()=>{wybrany=s.value;};pokaz('wybor-pole',mam.length>1);pokaz('nowy',false);
    $('opis').textContent='Masz już kody w aplikacji na telefonie, pod nazwą „'+(mam[0].friendly_name||'CCTVG')+'”. Otwórz ją i wpisz aktualny kod.';
   }else{
    for(const f of (u.factors||[]).filter(f=>f.status!=='verified'))await authRequest(token,'/factors/'+encodeURIComponent(f.id),'DELETE');
    const f=await authRequest(token,'/factors','POST',{factor_type:'totp',issuer:'CCTVG Studio',friendly_name:'CCTVG Studio '+new Date().toISOString().slice(0,16)});
    if(!f.id||!f.totp)throw Error('Serwer nie wydał kodu QR.');
    wybrany=f.id;const q=f.totp.qr_code||'',svg=q.slice(Math.max(0,q.indexOf('<svg')));
    $('qr').src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);$('sekret').textContent=f.totp.secret;$('link').href=/^otpauth:\/\//.test(f.totp.uri||'')?f.totp.uri:'#';
    pokaz('wybor-pole',false);pokaz('nowy',true);$('opis').textContent='Zeskanuj kod QR w aplikacji Google Authenticator, a potem wpisz 6 cyfr, które pokaże.';
   }
   pokaz('wlacz',false);pokaz('kod-form',true);$('kod').value='';$('kod').focus();
  }catch(e){info('Nie udało się: '+blad(e),true);}finally{zajety=false;}
 }
 $('kod-form').onsubmit=async e=>{
  e.preventDefault();if(zajety)return;zajety=true;$('zapisz').disabled=true;info('Sprawdzam kod…');
  try{
   const p='/factors/'+encodeURIComponent(wybrany),c=await authRequest(token,p+'/challenge','POST',{});
   const r=await authRequest(token,p+'/verify','POST',{challenge_id:c.id,code:$('kod').value.trim()});
   if(!r.access_token||assurance(r.access_token)!=='aal2')throw Error('Serwer nie potwierdził kodu.');
   token=r.access_token;
   if(await rpc('cctvg_mfa_ustaw_v1',{p_wlacz:true})!==true)throw Error('Kod jest dobry, ale nie zapisano wymogu.');
   $('sekret').textContent='';$('qr').removeAttribute('src');$('link').removeAttribute('href');await stan();info('Gotowe. Od teraz panel prosi o kod z telefonu. Nie usuwaj tej pozycji z aplikacji.');
  }catch(err){info(blad(err),true);}finally{$('kod').value='';$('zapisz').disabled=false;zajety=false;}
 };
 $('anuluj').onclick=()=>{info('');stan();};
 $('wylacz').onclick=async()=>{
  if(zajety||!confirm('Wyłączyć kod z telefonu dla tego konta?\n\nZnowu wystarczy samo hasło albo Google.'))return;zajety=true;
  try{if(await rpc('cctvg_mfa_ustaw_v1',{p_wlacz:false})!==true)throw Error('Zaloguj się ponownie z kodem i spróbuj jeszcze raz.');await stan();info('Kod z telefonu wyłączony.');}
  catch(e){info(e.message,true);}finally{zajety=false;}
 };
 new MutationObserver(()=>{info('');if(panel.hidden){pokaz('kod-form',false);$('sekret').textContent='';$('qr').removeAttribute('src');$('inne').textContent='';}else stan();}).observe(panel,{attributes:true,attributeFilter:['hidden']});
 if(!panel.hidden)stan();
})();
