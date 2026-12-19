(()=>{"use strict";
const BASE="https://asuczudczefjjrubjxzh.supabase.co",KEY="sb_publishable_qb0NHn3POt1PHyFkCdxOkA_J8zOPK85";
const captions=["Panel główny","Główne funkcje","Szczegóły programu"];
const STATIC={
 "modul-dla-firmy":[["modul-dla-firmy-1.jpg","Pulpit kierownika – awizacje, auta i zdarzenia"],["modul-dla-firmy-2.jpg","Panel ochrony – ruch na terenie zakładu"],["modul-dla-firmy-3.jpg","Magazyn – wysyłki i dokumenty"]],
 "renger-ochrona":[["renger-ochrona-1.jpg","Pulpit zmiany – awizacje, tablice, patrole i dziennik"],["renger-ochrona-2.jpg","Awizacja – dane odwiedzających, karta ochrony, akceptacja"],["renger-ochrona-3.jpg","Kontrola tablic – wynik z telefonu RengerNFCpatrol"]],
 "cctvg1":[["cctvg1-1.jpg","Panel rekrutacji – kandydaci i CV"],["cctvg1-2.jpg","Harmonogram rozmów"],["cctvg1-3.jpg","Raporty rekrutacyjne"]],
 "cctvg-budowlanka":[["cctvg-budowlanka-1.jpg","Panel główny – projekty i podsumowanie kosztów"],["cctvg-budowlanka-2.jpg","Projekt i pomiary pomieszczeń"],["cctvg-budowlanka-3.jpg","Kosztorys dla klienta"]],
 "flota":[["flota-1.jpg","Pulpit floty – pojazdy, zlecenia, kierowcy"],["flota-2.jpg","Wystawianie zleceń na giełdy"],["flota-3.jpg","Kalkulator frachtu"]],
 "spedytor-hub":[["spedytor-hub-1.jpg","Tablica ładunków – wszystkie giełdy w jednym oknie"],["spedytor-hub-2.jpg","Kalkulator opłacalności przewozu"]]
};
function node(t,c,txt){const e=document.createElement(t);if(c)e.className=c;if(txt)e.textContent=txt;return e}
function show(img,caption){const d=node("dialog","gallery-modal"),b=node("button","","Zamknij"),i=node("img"),p=node("p","",caption);b.type="button";i.src=img;i.alt=caption;b.onclick=()=>d.close();d.addEventListener("close",()=>d.remove(),{once:true});d.append(b,i,p);document.body.append(d);d.showModal();b.focus()}
const valid=r=>r&&typeof r.jpeg_base64==="string"&&r.jpeg_base64.length<=700000&&/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(r.jpeg_base64);
async function render(host){
  if(host.dataset.galleryReady)return;host.dataset.galleryReady="1";
  const slug=host.dataset.productGallery;if(!/^[a-z0-9][a-z0-9-]{0,63}$/.test(slug))return;
  let rows=[];
  try{const r=await fetch(BASE+"/rest/v1/cctvg_product_gallery?select=slot,caption,jpeg_base64&slug=eq."+encodeURIComponent(slug)+"&order=slot",{headers:{apikey:KEY},cache:"no-store"});if(r.ok){const j=await r.json();if(Array.isArray(j))rows=j.filter(valid)}}catch{}
  let shots=rows.map(r=>({src:"data:image/jpeg;base64,"+r.jpeg_base64,caption:r.caption}));
  if(!shots.length&&STATIC[slug])shots=STATIC[slug].map(([f,c])=>({src:"/assets/shop-photos/"+f,caption:c,wide:1}));
  if(!shots.length){host.hidden=true;return}
  const d=node("details","product-gallery"),s=node("summary","","📷 Zdjęcia programu · "+shots.length),g=node("div","gallery-slots");
  d.open=true;
  shots.forEach((r,n)=>{const src=r.src,cap=r.caption||captions[n]||("Zdjęcie "+(n+1)),f=node("figure",r.wide?"gallery-shot wide":"gallery-shot"),b=node("button"),im=node("img");b.type="button";b.setAttribute("aria-label","Powiększ: "+cap);im.src=src;im.alt=cap;im.loading="lazy";b.append(im);b.onclick=()=>show(src,cap);f.append(b,node("figcaption","",cap));g.append(f)});
  d.append(s,g,node("p","gallery-source","Kliknij zdjęcie, aby powiększyć."));host.append(d);
}
function scan(){document.querySelectorAll("[data-product-gallery]").forEach(render)}
scan();new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});
})();
