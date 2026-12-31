// Reproducible offline packer. Only the named imports and exports in this game are supported.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const units=['merge','heroes','midnight','blocks','island','sea','effects','space','sound','festival','city','hud','main'];
const names=new Set();
const chunks=units.map(unit=>{
  const src=read('src/'+unit+'.js'),exports=[];
  const js=src.replace(/^import \* as THREE from 'three';?\s*$/gm,'')
    .replace(/^import \{([^}]+)\} from '\.\/([^']+)\.js';?\s*$/gm,(_,items,from)=>{
      if(!names.has(from))throw Error('Dependency order: '+from);
      return 'const {'+items+'} = mods.'+from+';';
    }).replace(/^export (function|class|const) (\w+)/gm,(_,type,name)=>{
      exports.push(name);return type+' '+name;
    });
  names.add(unit);
  return 'mods.'+unit+'=(()=>{\n'+js+'\nreturn {'+exports.join(',')+'};\n})();';
});
const js='(()=>{\n"use strict";\nconst mods={};\n'+chunks.join('\n')+'\n})();';
new vm.Script(js);
const credits=['THREE-LICENSE.txt','OFL.txt'].map(file=>read('vendor/'+file)).join('\n');
const three=read('vendor/three.min.js').replace(/^console.warn\([^\n]+\n/,'!\n');
new vm.Script(three);
const subst={GAME:js,THREE:'/*\n'+credits+'\n*/\n'+three,FONT:fs.readFileSync(path.join(__dirname,'vendor/Fredoka.ttf')).toString('base64')};
const html=read('src/shell.html').replace(/__(GAME|THREE|FONT)__/g,(_,key)=>subst[key]);
if((html.match(/<\/script>/ig)||[]).length!==2)throw Error('unexpected inline script terminator');
fs.writeFileSync(path.join(__dirname,'index.html'),html);
console.log('index.html',Buffer.byteLength(html),'bytes');
