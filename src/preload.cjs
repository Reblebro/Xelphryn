'use strict';
// This wrapper requires a Node-capable preload. Never relax sandbox settings.
const prefix='--xelphryn-original-preload=';
const arg=process.argv.find(a=>a.startsWith(prefix));
if(arg){try{require(decodeURIComponent(arg.slice(prefix.length)));}catch(e){console.error('[Xelphryn] Original preload failed',e);throw e;}}
const {webFrame}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const dir=path.join(process.platform==='win32'?(process.env.APPDATA||os.homedir()):path.join(os.homedir(),'.config'),'xelphryn','themes');
const sources=['webpack','theme','runtime'].map(name=>fs.readFileSync(path.join(__dirname,name+'.cjs'),'utf8'));
const bundle='(()=>{if(window.Xelphryn)return;const modules={};'+sources.map((source,i)=>'{const module={exports:{}};'+source+';modules['+i+']=module.exports;}').join('')+'const webpack=modules[0].createWebpack(window);webpack.install();window.Xelphryn=Object.freeze({webpack,runtime:new modules[2].Runtime(),updateTheme:css=>modules[1].updateTheme(document,css)});})()';
function css(){let total='';for(const name of fs.readdirSync(dir).sort()){if(!name.endsWith('.css'))continue;const file=path.join(dir,name);const stat=fs.lstatSync(file);if(!stat.isFile()||stat.size>262144)continue;total+=fs.readFileSync(file,'utf8')+'\n';if(total.length>1048576)throw Error('Theme limit');}return total;}
async function reload(){try{await webFrame.executeJavaScript('window.Xelphryn?.updateTheme('+JSON.stringify(css())+')');}catch(e){console.error('[Xelphryn] Theme',e);}}
let watcher,timer;
async function start(){try{await webFrame.executeJavaScript(bundle);fs.mkdirSync(dir,{recursive:true,mode:0o700});watcher=fs.watch(dir,()=>{clearTimeout(timer);timer=setTimeout(reload,75);});await reload();}catch(e){console.error('[Xelphryn] Startup',e);}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
window.addEventListener('unload',()=>{watcher?.close();clearTimeout(timer);},{once:true});
