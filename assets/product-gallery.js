(()=>{"use strict";
const BASE="https://asuczudczefjjrubjxzh.supabase.co",KEY="sb_publishable_qb0NHn3POt1PHyFkCdxOkA_J8zOPK85";
const captions=["Panel główny","Główne funkcje","Szczegóły programu"];
const STATIC={
 "ditroid":[["ditroid-1.jpg","Pulpit kierownika"],["ditroid-2.jpg","Awarie i naprawy"],["ditroid-3.jpg","Szczegóły zgłoszenia"],["ditroid-4.jpg","Brygady i zmiany"],["ditroid-5.jpg","Przekazanie zmiany"],["ditroid-6.jpg","Maszyny"],["ditroid-7.jpg","Magazyn części"],["ditroid-8.jpg","Konserwacja i przeglądy"],["ditroid-9.jpg","Telefon – ekran startowy",1],["ditroid-10.jpg","Telefon – zgłoszenie awarii",1]],
 "modul-dla-firmy":[["modul-dla-firmy-1.jpg","Pulpit kierownika – awizacje, auta i zdarzenia"],["modul-dla-firmy-2.jpg","Panel ochrony – ruch na terenie zakładu"],["modul-dla-firmy-3.jpg","Magazyn – wysyłki i dokumenty"]],
 "cctvg1":[["cctvg1-1.jpg","Panel rekrutacji – kandydaci i CV"],["cctvg1-2.jpg","Harmonogram rozmów"],["cctvg1-3.jpg","Raporty rekrutacyjne"]],
 "cctvg-budowlanka":[["cctvg-budowlanka-1.jpg","Panel główny – projekty i podsumowanie kosztów"],["cctvg-budowlanka-2.jpg","Projekt i pomiary pomieszczeń"],["cctvg-budowlanka-3.jpg","Kosztorys dla klienta"]],
 "flota":[["flota-1.jpg","Pulpit floty – pojazdy, zlecenia, kierowcy"],["flota-2.jpg","Wystawianie zleceń na giełdy"],["flota-3.jpg","Kalkulator frachtu"]],
 "spedytor-hub":[["spedytor-hub-1.jpg","Tablica ładunków – wszystkie giełdy w jednym oknie"],["spedytor-hub-2.jpg","Kalkulator opłacalności przewozu"]]
};
function node(t,c,txt){const e=document.createElement(t);if(c)e.className=c;if(txt)e.textContent=txt;return e}
function show(list,start){const d=node("dialog","gallery-modal"),bar=node("div","gallery-bar"),prev=node("button","","‹ Poprzednie"),next=node("button","","Następne ›"),b=node("button","","Zamknij"),i=node("img"),p=node("p");let at=start;const go=n=>{at=(n+list.length)%list.length;i.src=list[at].src;i.alt=list[at].caption;p.textContent=list[at].caption+" ("+(at+1)+"/"+list.length+")"};[prev,next,b].forEach(x=>x.type="button");prev.onclick=()=>go(at-1);next.onclick=()=>go(at+1);b.onclick=()=>d.close();d.addEventListener("keydown",e=>{if(e.key==="ArrowLeft")go(at-1);if(e.key==="ArrowRight")go(at+1)});d.addEventListener("close",()=>d.remove(),{once:true});if(list.length>1)bar.append(prev,next);bar.append(b);go(start);d.append(bar,i,p);document.body.append(d);d.showModal();b.focus()}
const valid=r=>r&&typeof r.jpeg_base64==="string"&&r.jpeg_base64.length<=700000&&/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(r.jpeg_base64);
async function render(host){
  if(host.dataset.galleryReady)return;host.dataset.galleryReady="1";
  const slug=host.dataset.productGallery;if(!/^[a-z0-9][a-z0-9-]{0,63}$/.test(slug))return;
  let rows=[];
  try{const r=await fetch(BASE+"/rest/v1/cctvg_product_gallery?select=slot,caption,jpeg_base64&slug=eq."+encodeURIComponent(slug)+"&order=slot",{headers:{apikey:KEY},cache:"no-store"});if(r.ok){const j=await r.json();if(Array.isArray(j))rows=j.filter(valid)}}catch{}
  let shots=rows.map(r=>({src:"data:image/jpeg;base64,"+r.jpeg_base64,caption:r.caption}));
  if(!shots.length&&STATIC[slug])shots=STATIC[slug].map(([f,c,tall])=>({src:"/assets/shop-photos/"+f,caption:c,wide:!tall}));
  if(!shots.length){host.hidden=true;return}
  const d=node("details","product-gallery"),s=node("summary","","📷 Zdjęcia programu · "+shots.length),g=node("div","gallery-slots");
  d.open=slug!=="ditroid";
  if(slug==="ditroid"){
    const updateSummary=()=>{s.textContent=(d.open?"Zwiń zdjęcia":"Rozwiń zdjęcia")+" · "+shots.length;};
    updateSummary();d.addEventListener("toggle",updateSummary);
  }
  const list=shots.map((r,n)=>({src:r.src,caption:r.caption||captions[n]||("Zdjęcie "+(n+1))}));
  shots.forEach((r,n)=>{const src=r.src,cap=list[n].caption,f=node("figure",r.wide?"gallery-shot wide":"gallery-shot"),b=node("button"),im=node("img");b.type="button";b.setAttribute("aria-label","Powiększ: "+cap);im.src=src;im.alt=cap;im.loading="lazy";b.append(im);b.onclick=()=>show(list,n);f.append(b,node("figcaption","",cap));g.append(f)});
  d.append(s,g,node("p","gallery-source",host.dataset.galleryNote||"Kliknij zdjęcie, aby powiększyć."));host.append(d);
}
function scan(){document.querySelectorAll("[data-product-gallery]").forEach(render)}
scan();new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});
})();
