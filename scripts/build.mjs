import {cp,mkdir,rm,readdir} from 'node:fs/promises';
import {build} from 'esbuild';
await rm('dist',{recursive:true,force:true});await mkdir('dist');
for(const f of await readdir('.',{withFileTypes:true})){
 if(f.isFile()&&f.name.endsWith('.html'))await cp(f.name,'dist/'+f.name);
 if(f.isDirectory()&&['assets','demos','gallery','programy','rekrutacja','spawacz','stolarz','upgrader'].includes(f.name))await cp(f.name,'dist/'+f.name,{recursive:true});
}
await build({entryPoints:['src/installer-panel.js'],outfile:'dist/installer-panel.js',bundle:true,format:'esm',platform:'browser',minify:true,target:'es2022'});
