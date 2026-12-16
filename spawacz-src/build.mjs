import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const tpl = readFileSync('src/template.html', 'utf8');
const icon = encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect x='3' y='3' width='58' height='58' rx='14' fill='#111' stroke='#fff' stroke-width='3'/><text x='32' y='42' font-family='Arial' font-weight='900' font-size='26' fill='#fff' text-anchor='middle'>SC</text></svg>`);
const LIC = `<div id="licView" hidden><div class="licBox"><div class="logoBig">SC</div><h2 style="margin:0 0 6px">CCTVG Spawacz CAD</h2><p class="muted">Wpisz klucz <b>CD KEY</b>, który przyszedł e-mailem po zakupie.</p><form id="licForm"><input id="licKey" required minlength="8" maxlength="160" autocomplete="off" placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX"><button class="btn" style="width:100%;padding:12px">Aktywuj</button></form><p id="licMsg" style="color:var(--acc);font-weight:700;min-height:18px"></p><p><a class="btn ghost" style="text-decoration:none;display:inline-block" href="https://konradszewcctvg.org/program.html?p=cctvg-spawacz" target="_blank" rel="noopener">Kup licencję – BLIK / karta</a> <a class="btn ghost" style="text-decoration:none;display:inline-block" href="https://konradszewcctvg.org/spawacz/demo.html" target="_blank" rel="noopener">Wypróbuj demo</a></p><p class="muted">Projekty zapisują się na Twoim komputerze. Internet jest potrzebny tylko do sprawdzenia klucza (do 72 h pracy bez sieci).</p></div></div>`;
mkdirSync('dist', { recursive: true });
for (const demo of [false, true]) {
  const r = await build({ entryPoints: [demo ? 'src/demo.js' : 'src/app.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', define: { __DEMO__: String(demo) }, legalComments: 'none' });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = tpl.replace('{{TITLE_SUFFIX}}', demo ? ' – DEMO' : '').replace('{{BRAND_SUFFIX}}', demo ? ' <small style="border:1px solid currentColor;border-radius:5px;padding:0 5px;font-size:10px">DEMO</small>' : '')
    .replace('{{ICON}}', icon).replace('{{LICENSE_HTML}}', demo ? '' : LIC).replace('{{EXTRA_CSS}}', demo ? readFileSync('src/demo.css', 'utf8') : '').replace('{{EXTRA_HTML}}', '')
    .replace('{{JS}}', () => js);
  writeFileSync(demo ? 'dist/demo.html' : 'dist/index.html', html);
  console.log(demo ? 'demo' : 'full', (html.length / 1024).toFixed(0) + ' KB');
}
