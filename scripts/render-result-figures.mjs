// SPDX-License-Identifier: MPL-2.0
// 「操作した後」の図を作り、結果を言う台詞に付ける：npm run figures:results [-- 単元ID ...]
//
// 定義は scripts/result-figures.mjs。実際の Plus Editor で、練習用スプライトを変更して動かし、
// 変更後のブロックと、その時の変数・リスト・スプライトから描く。結果は手で書かない。
// 先に npm i --no-save playwright が要る。PLUS_EDITOR_URL と CHROMIUM で使うものを変えられる。
// expect は台詞が言う結果。実際の値と違えば、図を作らずに止まる。
// 台本には初回だけ figure と assets を書き込む。以後は図（SVG）だけを更新する。
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {unzipSync,zipSync,strToU8,strFromU8} from 'fflate';
import {Catalog,localizeResult,readUnit} from '@kubohiroya/turbowarp-plus-guides-template/src/i18n.mjs';
import {results} from './result-figures.mjs';
import {render} from './block-svg.mjs';
import {stageSvg,text,esc} from './stage-svg.mjs';
const {chromium}=await import('playwright').catch(()=>createRequire(import.meta.url)('playwright'));
const editor=process.env.PLUS_EDITOR_URL||'https://kubohiroya.github.io/turbowarp-plus-editor/editor.html';
const only=new Set(process.argv.slice(2).filter(a=>!a.startsWith('--'))),round=n=>Math.round(n*10)/10;
const course=JSON.parse(await fs.readFile('story/course.json','utf8'));
// --locale=en は、訳した作品（docs/en/work）を動かして story/locales/en に図だけを書く。台本は変えない。
const locale=process.argv.find(a=>a.startsWith('--locale='))?.slice(9),work=locale?`docs/${locale}/work`:'docs/work';

/** 会話用の作品から、練習用スプライトと必要な変数だけを取り出す。 */
async function practice(id){
 const files=unzipSync(await fs.readFile(`${work}/${id}-4.0.sb3`)),project=JSON.parse(strFromU8(files['project.json']));
 const [stage,...sprites]=project.targets,sprite=sprites.find(t=>Object.keys(t.blocks).length);
 stage.blocks={};stage.comments={};stage.variables={};stage.lists={};sprite.comments={};sprite.layerOrder=1;
 const keep=new Set([stage,sprite].flatMap(t=>[...t.costumes,...t.sounds]).map(a=>a.md5ext));
 return {sprite,project:{targets:[stage,sprite],monitors:[],extensions:[],meta:{semver:'3.0.0',vm:'0.2.0',agent:'result figure'}},
  assets:Object.fromEntries(Object.entries(files).filter(([n])=>keep.has(n)))};
}
/** 変更に使う小さな道具。ブロックは practice.ts で付けた名前か、find で選んだIDで指す。 */
export function tools(sprite,say=v=>v){
 const blocks=sprite.blocks;let n=0;const marks=[];
 const id=(kind,name)=>Object.entries(sprite[kind]).find(([,v])=>v[0]===say(name))?.[0]??assert.fail('No '+name);
 const api={blocks,marks,say,mark:k=>(marks.push(k),k),
  find:(opcode,field,nth=0)=>Object.entries(blocks).filter(([,b])=>b.opcode===opcode&&(!field||Object.values(b.fields).some(f=>f[0]===say(field))))[nth]?.[0]??assert.fail(opcode+' '+field),
  set(k,input,value){const v=blocks[k].inputs[input][1];assert.ok(Array.isArray(v),k);v[1]=String(say(value));return api.mark(k)},
  read(k,input,name){blocks[k].inputs[input]=[3,[12,say(name),id('variables',name)],[10,'']];return api.mark(k)},
  make(opcode,inputs={},fields={}){const words=v=>Array.isArray(v)?v.map(words):say(v),k='new'+ ++n;blocks[k]={opcode,next:null,parent:null,inputs:Object.fromEntries(Object.entries(inputs).map(([i,v])=>[i,words(v)])),fields,shadow:false,topLevel:false};for(const i of Object.values(inputs))if(typeof i[1]==='string')blocks[i[1]].parent=k;return k},
  /** 上下のつながりから外す（中身は残る）。 */
  unhook(k){const b=blocks[k];if(b.parent){const p=blocks[b.parent];if(p.next===k)p.next=b.next;else for(const i of Object.values(p.inputs))if(i[1]===k)i[1]=b.next}if(b.next)blocks[b.next].parent=b.parent;b.next=b.parent=null;return k},
  remove(k){api.unhook(k);delete blocks[k]},
  after(at,k){const b=blocks[k];b.next=blocks[at].next;b.parent=at;if(b.next)blocks[b.next].parent=k;blocks[at].next=k;return k},
  last(k){while(blocks[k].next)k=blocks[k].next;return k},
  variable:name=>[say(name),id('variables',name)],
  rename(kind,from,to){const key=id(kind,from);to=say(to);sprite[kind][key][0]=to;const fix=v=>{if(Array.isArray(v)){if((v[0]===12||v[0]===13)&&v[2]===key)v[1]=to;v.forEach(fix)}};for(const b of Object.values(blocks)){for(const f of Object.values(b.fields))if(f[1]===key)f[0]=to;Object.values(b.inputs).forEach(fix)}},
 };
 return api;
}
const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
try{
 const page=await browser.newPage({viewport:{width:1700,height:1100},locale:locale??'ja'});let bytes;
 await page.route('https://result-figure.invalid/**',r=>r.fulfill({body:Buffer.from(bytes),headers:{'access-control-allow-origin':'*'}}));
 for(const [id,byAnchor] of Object.entries(results)){
  if(only.size&&!only.has(id))continue;
  const lesson=course.lessons.find(l=>l.id===id);assert.ok(lesson,id);
  const words=locale&&await readUnit(`story/locales/${locale}`,id),catalog=locale&&new Catalog(`${locale}/${id}`,words.common,words.strings,words.resultLabels);
  // 図のための書き換え（edit）は日本語の名前で書いてあるので、訳した作品の名前に直して探す。
  const say=v=>locale&&typeof v==='string'?catalog.text(v):v;
  for(const [anchor,source] of Object.entries(byAnchor)){
   const f=locale?await localizeResult('.',locale,id,anchor,source):source;
   const {project,sprite,assets}=await practice(id),t=tools(sprite,say);
   const parts=f.edit?.(t,project)??[];
   const show=[['variables','data_variable','VARIABLE'],['lists','data_listcontents','LIST']].flatMap(([kind])=>f.show.flatMap(n=>{const e=Object.entries(sprite[kind]).find(([,v])=>v[0]===n);return e?[{name:n,id:e[0]}]:[]}));
   assert.equal(show.length,f.show.length,id+' show');
   bytes=zipSync({...assets,'project.json':strToU8(JSON.stringify(project))});
   const url=new URL(editor);url.searchParams.set('lang',locale??'ja');url.searchParams.set('project_url','https://result-figure.invalid/project.sb3');
   await page.goto(url.href,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(n=>window.vm?.runtime.targets.some(t=>t.getName()===n)&&document.querySelector('.injectionDiv > svg.blocklySvg .blocklyBlockCanvas > .blocklyDraggable'),sprite.name,{timeout:180000});
   await page.waitForTimeout(1200);
   await page.evaluate(n=>{const x=vm.runtime.targets.find(t=>t.getName()===n);if(vm.editingTarget!==x)vm.setEditingTarget(x.id)},sprite.name);
   await page.waitForTimeout(1000);
   const drawn=[];let count=0;
   for(const part of parts){
    const root=part.script??part.block,mine=t.marks.filter(k=>{for(let b=k;b;b=sprite.blocks[b]?.parent)if(b===root)return true;return false});
    count+=mine.length;drawn.push(await page.evaluate(render,{parts:[part],highlight:mine}));
   }
   if(parts.length)assert.equal(count,t.marks.length,`${id} ${anchor}: highlights`);
   const shots=[];
   for(const [op,a] of f.do){
    if(op==='key'){await page.evaluate(k=>{vm.runtime.startHats('event_whenkeypressed',{KEY_OPTION:k})},a);await page.waitForTimeout(80)}
    else if(op==='wait')await page.waitForTimeout(a);
    else shots.push(await page.evaluate(({label,show,name,sprites})=>{
     const all=vm.runtime.targets,x=all.find(t=>t.getName()===name),tidy=v=>/^-?\d+\.\d{3,}$/.test(String(v))?Math.round(v*100)/100:v;
     return {label,backdrop:'',monitors:show.map(s=>{const v=x.variables[s.id].value;return {name:s.name,value:Array.isArray(v)?v.map(tidy):tidy(v)}}),
      sprites:sprites?all.filter(t=>!t.isStage&&t.visible).map(t=>{const c=t.getCostumes()[t.currentCostume];return {name:t.getName(),x:t.x,y:t.y,size:t.size,direction:t.direction,style:t.rotationStyle,center:[c.rotationCenterX,c.rotationCenterY],svg:c.asset.decodeText()}}):[]};
    },{label:a,show,name:sprite.name,sprites:f.stage===true}));
   }
   const final=Object.fromEntries(shots.at(-1).monitors.map(m=>[m.name,[m.value].flat().map(String)]));
   for(const [n,v] of Object.entries(f.expect))assert.deepEqual(final[n],[v].flat().map(String),`${id} ${anchor}: ${n}`);
   await page.evaluate(()=>vm.stopAll());
   let y=10,w=300,body='';
   for(const b of drawn){const k=Math.min(1,560/b.width);body+=`<g transform="translate(4,${round(y)}) scale(${round(k*100)/100})">${b.svg.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'').replace(/<rect width="\d+" height="\d+" fill="#f9f9f9"\/>/,'')}</g>`;y+=b.height*k+4;w=Math.max(w,b.width*k+8)}
   for(const s of shots){const r=stageSvg(s,locale?{length:'length',more:' (more below)'}:undefined);body+=`<g transform="translate(12,${round(y+4)})">${r.svg}</g>`;y+=r.height+12;w=Math.max(w,512)}
   w=Math.ceil(w);y=Math.ceil(y);
   const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${y}" viewBox="0 0 ${w} ${y}" role="img" aria-label="${esc(f.alt)}"><title>${esc(f.caption)}</title><rect width="${w}" height="${y}" fill="#f9f9f9"/>${body}</svg>\n`;
   assert.ok(!/url\(|<style|<script|data:|<image/.test(svg),id+' unsupported SVG content');
   const short=id.slice(course.id.length+1),file=`figures/results/${short}-${anchor}.svg`;
   const base=locale?`story/locales/${locale}/`:'story/lessons/';
   await fs.mkdir(base+'figures/results',{recursive:true});await fs.writeFile(base+file,svg);
   if(!locale)await attach('story/'+lesson.source,anchor,'result_'+short.replaceAll('-','_')+'_'+anchor.replaceAll('-','_'),file,f);
   console.log(id,anchor,w+'x'+y,JSON.stringify(shots.map(s=>[s.label,...s.monitors.map(m=>m.name+'='+m.value),s.sprites.length+'体:'+s.sprites.map(x=>Math.round(x.x)).join('/')])));
  }
 }
}finally{await browser.close()}

/** コメントや書き方を残すため、YAMLは行で書き換える。 */
async function attach(path,anchor,asset,file,f){
 let lines=(await fs.readFile(path,'utf8')).split('\n');
 const at=lines.findIndex(l=>l.trim()==='anchor: '+anchor);assert.ok(at>=0,path+' '+anchor);
 const pad=lines[at].match(/^ */)[0];
 let end=at;while(lines[end].startsWith(pad))end++;
 let begin=at;while(lines[begin-1].startsWith(pad))begin--;
 const own=lines.slice(begin,end),old=own.findIndex(l=>l===pad+'figure:');
 if(old>=0){
  let to=old+1;while(own[to]?.startsWith(pad+'  '))to++;
  const [gone]=own.splice(old,to-old).filter(l=>l.trim().startsWith('asset:')).map(l=>l.trim().slice(7));
  lines.splice(begin,end-begin,...own);
  // 置き換えた図の素材は、ほかで使っていなければ登録も外す。
  if(gone!==asset&&!lines.some(l=>l.trim()==='asset: '+gone)){
   const a=lines.indexOf('  '+gone+':');assert.ok(a>0,gone);let b=a+1;while(lines[b]?.startsWith('    '))b++;
   const svg=lines.slice(a,b).find(l=>l.trim().startsWith('file:')).trim().slice(6);
   lines.splice(a,b-a);await fs.rm('story/lessons/'+svg,{force:true});await forget(svg.replace('figures/blocks/',''));
  }
 }
 const here=lines.findIndex(l=>l===pad+'anchor: '+anchor);let wait=here;while(lines[wait]!==pad+'waitFor: advance')wait++;
 const q=s=>JSON.stringify(s);
 lines.splice(wait,0,pad+'figure:',pad+'  asset: '+asset,pad+'  alt: '+q(f.alt),pad+'  caption: '+q(f.caption));
 if(!lines.includes('  '+asset+':')){const a=lines.indexOf('assets:');assert.ok(a>0);lines.splice(a+1,0,'  '+asset+':','    kind: image','    file: '+file,'    delivery: embedded')}
 await fs.writeFile(path,lines.join('\n'));
}
/** 使わなくなった図の定義を block-figures.yml からも外す。 */
async function forget(name){
 const path='story/lessons/block-figures.yml',lines=(await fs.readFile(path,'utf8')).split('\n'),i=lines.findIndex(l=>l.trim()==='file: '+name);
 if(i<0)return;
 let a=i;while(!/^    - /.test(lines[a]))a--;let b=a+1;while(/^      /.test(lines[b]))b++;
 // 単元に一つだけなら、見出しの行も外す。
 if(/^  \S.*:$/.test(lines[a-1])&&!/^    - /.test(lines[b]??''))a--;
 lines.splice(a,b-a);await fs.writeFile(path,lines.join('\n'));
}
