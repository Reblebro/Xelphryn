'use strict';
const Module=require('node:module'),path=require('node:path');
const electron=require('electron'),originalLoad=Module._load;
const Original=electron.BrowserWindow;
const Wrapped=new Proxy(Original,{construct(target,args,newTarget){const options=args[0],prefs=options?.webPreferences;
// Only known Node-capable preloads; preserve all existing security options.
if(prefs?.sandbox===false&&typeof prefs.preload==='string'&&path.isAbsolute(prefs.preload)){args=[{...options,webPreferences:{...prefs,preload:path.join(__dirname,'preload.cjs'),additionalArguments:[...(prefs.additionalArguments||[]),'--xelphryn-original-preload='+encodeURIComponent(prefs.preload)]}},...args.slice(1)];}
return Reflect.construct(target,args,newTarget===Wrapped?target:newTarget);}});
const facade=Object.create(electron);Object.defineProperty(facade,'BrowserWindow',{value:Wrapped});
Module._load=function(id,...args){return id==='electron'||id==='electron/main'?facade:Reflect.apply(originalLoad,this,[id,...args]);};
try{require('../app.asar');}catch(e){Module._load=originalLoad;throw e;}
