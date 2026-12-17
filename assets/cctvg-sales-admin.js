/* CCTVG Studio – Sprzedaż, zysk i kwartalny limit działalności nierejestrowanej */
(()=>{
 const API='https://kssagkxicloqifejauvf.supabase.co/functions/v1/cctvg-sales-stats-v1';
 const $=id=>document.getElementById(id);
 const pln=v=>Number(v||0).toLocaleString('pl-PL',{style:'currency',currency:'PLN'});
 const statusText={ok:'Bezpiecznie',uwaga:'Uwaga – zbliżasz się do progu',stop:'STOP – osiągnięty bezpieczny próg',przekroczony:'LIMIT PRZEKROCZONY – 7 dni na wpis do CEIDG'};
 const el=(tag,props={},kids=[])=>{const e=document.createElement(tag);Object.assign(e,props);for(const k of kids)e.append(k);return e;};
 let busy=false;
 function auth(){if(typeof token!=='string'||!token)throw Error('Zaloguj się jako administrator');return {Authorization:'Bearer '+token};}
 async function call(method,body,query=''){
  const r=await fetch(API+query,{method,headers:{...auth(),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||('Błąd '+r.status));return d;
 }
 function quarterCard(Q,current){
  const pct=Math.min(Q.revenue/90,100);
  const card=el('article',{className:'sales-q sales-'+Q.status+(current?' sales-current':'')});
  card.append(
   el('div',{className:'sales-q-head'},[el('strong',{textContent:'Kwartał '+Q.quarter+(current?' (bieżący)':'')}),el('span',{className:'sales-badge',textContent:statusText[Q.status]})]),
   el('div',{className:'sales-big',textContent:pln(Q.revenue)}),
   el('div',{className:'sales-sub',textContent:'przychód liczony do limitu • '+pct.toFixed(1)+'% z '+pln(9000)}),
   (()=>{const bar=el('div',{className:'sales-bar'});const fill=el('div',{className:'sales-fill'});fill.style.width=pct+'%';const mark=el('div',{className:'sales-mark',title:'Bezpieczny próg'});mark.style.left=(100)+'%';bar.append(fill,mark);return bar;})(),
   el('dl',{className:'sales-dl'},[
    ...[['Rezerwa PIT 12%',pln(Math.round(Math.round(Q.revenue*100)*12/100)/100)],['Pozostało do blokady',pln(Q.left_to_safe)],['Po prowizjach i zwrotach',pln(Q.profit)],['Prowizje Stripe',pln(Q.fees)],['Zwroty',pln(Q.refunds)],['Sprzedaż poza Stripe',pln(Q.manual)],['Liczba sprzedaży',String(Q.count)],['Do limitu ustawowego',pln(Q.left_to_limit)]]
     .flatMap(([a,b])=>[el('dt',{textContent:a}),el('dd',{textContent:b})])
   ])
  );
  return card;
 }
 function render(d){
  if(d.stripe_error)throw Error('Stripe niedostępny. Bieżące kwoty niepotwierdzone.');
  let live=$('sales-journal');if(!live){live=el('div',{id:'sales-journal'});$('sales-status').after(live)}
  const rows=d.journal||[],stamp=Date.parse(d.synced_at),fresh=Number.isFinite(stamp)&&Date.now()-stamp<660000;
  const btn=el('button',{type:'button',textContent:'Pobierz rejestr Stripe CSV · '+d.year});
  btn.onclick=()=>{
   const all=[['Data PL','ID Stripe','Typ','Waluta','Kwota','Prowizja'],...rows.map(r=>[r.sold_on,r.tx_id,r.kind,r.currency,(r.amount_minor/100).toFixed(2).replace('.',','),(r.fee_minor/100).toFixed(2).replace('.',',')])];
   const u=URL.createObjectURL(new Blob(['\ufeff'+all.map(row=>row.join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
   const a=el('a',{href:u,download:'CCTVG-Stripe-'+d.year+'.csv'});a.click();setTimeout(()=>URL.revokeObjectURL(u),1500)
  };
  const msg=el('p',{textContent:(fresh?'Automatyczny zapis aktywny':'Sprawdź synchronizację')+' · Supabase '+(stamp?new Date(stamp).toLocaleString('pl-PL'):'—')+' · operacje w roku: '+rows.length});
  msg.style.color=fresh?'#7bffab':'#ffbb77';
  live.replaceChildren(msg,el('div',{className:'toolbar'},[btn,el('a',{href:'/ewidencja-live.html',textContent:'Ewidencja PRO ↗',target:'_blank',rel:'noopener'})]),el('p',{className:'hint',textContent:'Nowe zamówienia powyżej dostępnej kwoty są blokowane. Otwarte płatności i odnowienia mogą nadal wpłynąć. Zwroty są wykazane osobno. Limit obejmuje PLN i wpisy ręczne.'}));
  const box=$('sales-quarters');box.replaceChildren();
  const order=d.current_quarter?[d.current_quarter,...[1,2,3,4].filter(n=>n!==d.current_quarter)]:[1,2,3,4];
  for(const n of order)box.append(quarterCard(d.quarters[n-1],n===d.current_quarter));
  const year=d.quarters.reduce((a,Q)=>({rev:a.rev+Q.revenue,profit:a.profit+Q.profit,fees:a.fees+Q.fees,count:a.count+Q.count}),{rev:0,profit:0,fees:0,count:0});
  $('sales-year-summary').textContent='Rok '+d.year+': przychód '+pln(year.rev)+' • po prowizjach i zwrotach '+pln(year.profit)+' • prowizje '+pln(year.fees)+' • sprzedaży: '+year.count+' • limit kwartalny '+pln(d.limit)+', próg sklepu 9 000 zł. Rezerwa 12% od sprzedaży brutto jest szacunkiem. Ostateczny PIT zależy od dochodu i formy opodatkowania.';
  const max=Math.max(1,...d.months);const chart=$('sales-months');chart.replaceChildren();
  ['Sty','Lut','Mar','Kwi','Maj','Cze','Lip','Sie','Wrz','Paź','Lis','Gru'].forEach((m,i)=>{const col=el('div',{className:'sales-col',title:m+': '+pln(d.months[i])});const b=el('div',{className:'sales-colbar'});b.style.height=Math.round(d.months[i]/max*100)+'%';col.append(b,el('small',{textContent:m}));chart.append(col);});
  const rec=$('sales-recent');rec.replaceChildren();
  if(!d.recent.length)rec.append(el('p',{className:'hint',textContent:'Brak płatności Stripe w tym roku.'}));
  for(const t of d.recent)rec.append(el('div',{className:'sales-row'},[el('span',{textContent:t.date}),el('span',{textContent:t.type+(t.description?' – '+t.description:'')}),el('b',{textContent:pln(t.amount)}),el('small',{textContent:'prowizja '+pln(t.fee)+' • na konto '+pln(t.net)})]));
  const man=$('sales-manual-list');man.replaceChildren();
  if(!d.manual.length)man.append(el('p',{className:'hint',textContent:'Brak wpisów.'}));
  for(const m of d.manual){const del=el('button',{type:'button',className:'secondary',textContent:'Usuń'});del.onclick=async()=>{if(!confirm('Usunąć wpis '+m.sold_on+' '+pln(m.amount)+'?'))return;try{await call('POST',{action:'delete',id:m.id});load();}catch(e){$('sales-status').textContent=e.message;}};
   man.append(el('div',{className:'sales-row'},[el('span',{textContent:m.sold_on}),el('span',{textContent:m.note||'—'}),el('b',{textContent:pln(m.amount)}),del]));}
  $('sales-status').textContent=d.stripe_error?('Uwaga: dane Stripe niedostępne – '+d.stripe_error+'. Pokazuję tylko sprzedaż wpisaną ręcznie.'):'Zaktualizowano '+new Date().toLocaleTimeString('pl-PL')+'.';
 }
 async function load(){
  if(busy)return;busy=true;$('sales-status').textContent='Liczenie sprzedaży…';
  try{render(await call('GET',null,'?year='+encodeURIComponent($('sales-year').value)));}catch(e){$('sales-status').textContent=e.message;}finally{busy=false;}
 }
 function init(){
  if(!$('sales-section'))return;
  const y=new Date().getFullYear();const sel=$('sales-year');for(let v=Math.max(2026,y);v>=2026;v--)sel.append(el('option',{value:String(v),textContent:String(v)}));
  sel.onchange=load;$('sales-refresh').onclick=load;
  $('sales-date').value=new Date().toISOString().slice(0,10);
  $('sales-form').onsubmit=async e=>{e.preventDefault();const btn=$('sales-add');btn.disabled=true;
   try{await call('POST',{action:'add',sold_on:$('sales-date').value,amount:String($('sales-amount').value).replace(',','.'),note:$('sales-note').value});$('sales-amount').value='';$('sales-note').value='';await load();}
   catch(err){$('sales-status').textContent=err.message;}finally{btn.disabled=false;}};
  new MutationObserver(()=>{if(!$('panel').hidden)load();}).observe($('panel'),{attributes:true,attributeFilter:['hidden']});
  if(!$('panel').hidden)load();
  setInterval(()=>{if(!document.hidden&&!$('panel').hidden&&$('sales-section').getClientRects().length)load()},15000);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
