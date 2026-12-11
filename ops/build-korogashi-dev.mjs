// Overlay the isolated iPhone acceptance site. Never deploy this output to Pages.
import {readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const dest=resolve(process.argv[2]||'.');
const dev='kczisspagwqzdvaeemir', prod='ekgislctkribtztazvsd';
const config=await readFile(join(dest,'supabase/config.js'),'utf8');
if(!config.includes('https://'+dev+'.supabase.co')||config.includes(prod)) throw Error('Expected CPL-DEV destination');
for(const file of ['index.html','research.html','research.js','research.css','suitability-summary.js','korogashi.html','korogashi.js','korogashi.css']){
  let s=(await readFile(join(root,file),'utf8')).replaceAll(prod,dev)
    .replaceAll('正式環境','開発環境').replaceAll(/cpl-app-icon-(edge|paddock-180)-2026101[56].png/g,'cpl-app-icon-180.png')
    .replace('<title>','<title>DEV ｜ ').replace('>CPL</','>CPL DEV</')
    .replace('Googleでログイン','Googleでログイン（DEV）')
    .replaceAll('20260929-1','dev-k1');
  if(s.includes(prod))throw Error(file);
  await writeFile(join(dest,file),s);
}
