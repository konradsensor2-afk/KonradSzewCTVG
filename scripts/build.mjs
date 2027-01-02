import {cp,mkdir,rm,readdir,readFile,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
await rm('dist',{recursive:true,force:true});await mkdir('dist');
for(const f of await readdir('.',{withFileTypes:true})){
 if(f.isFile()&&f.name.endsWith('.html'))await cp(f.name,'dist/'+f.name);
 if(f.isDirectory()&&['assets','demos','gallery','programy','rekrutacja','spawacz','stolarz','upgrader'].includes(f.name))await cp(f.name,'dist/'+f.name,{recursive:true});
}
await build({entryPoints:['src/installer-panel.js'],outfile:'dist/installer-panel.js',bundle:true,format:'esm',platform:'browser',minify:true,target:'es2022'});
// Dema: wspólna ochrona (bez druku i plików, dane testowe czasowe). Nowe pliki w demos/ dostają ją same.
const guard=(await readFile('scripts/demo-guard.js','utf8')).replace(/<\/(script)/gi,'<\\/$1');
const dane={ // klucze pamięci danego dema; nie obejmują pełnych programów ani panelu
 'demos/CCTVG_Budowlanka_DEMO.html':{ls:['demo-cctvg-kb-pro','demo-kb-tabs']},
 'demos/CCTVG_Hydraulik_PRO_DEMO.html':{ls:['cctvgHydroDemo'],idb:['cctvgHydroDemo_pliki']},
 'demos/Menedzer_Stron_DEMO.html':{ls:['demo_skn_']},
 'demos/SK_nexilis_DEMO.html':{ls:['demo_skn_']},
 'demos/Panel_czujek_SSP.html':{ls:['czujki-v3']},
 'demos/Renger_Ochrona_Patrol_DEMO.html':{ls:['cctvg_renger_ochrona_patrol_demo_']},
 'demos/RENGER_WERSJA_TESTOWA.html':{idb:['renger-wersja-testowa'],godziny:168},
 'demos/ditroid/index.html':{ls:['ditroid.'],idb:['ditroid']},
 'stolarz/demo.html':{ls:['st3d_'],idb:['stolarz3d']},
};
const pliki=(await readdir('demos',{recursive:true})).map(f=>'demos/'+f.replaceAll('\\','/')).filter(f=>f.endsWith('.html'));
// spawacz/demo.html ma własną blokadę druku i podgląd arkusza
for(const f of [...pliki,'rekrutacja/demo.html','stolarz/demo.html']){
 const html=await readFile('dist/'+f,'utf8');
 if(/http-equiv="refresh"/i.test(html.slice(0,1500)))continue;
 const cfg={id:f,ls:[],idb:[],godziny:24,...dane[f]};
 const kod='<script>'+guard.replace('__CFG__',()=>JSON.stringify(cfg))+'</script>';
 const m=/<meta\s+charset[^>]*>/i.exec(html.slice(0,2000))||/<head[^>]*>/i.exec(html.slice(0,2000));
 if(!m)throw Error('Demo bez <head>: '+f);
 const i=m.index+m[0].length;
 await writeFile('dist/'+f,html.slice(0,i)+kod+html.slice(i));
}
for(const f of Object.keys(dane))if(![...pliki,'stolarz/demo.html'].includes(f))throw Error('Brak dema z listy: '+f);
