'use strict';
function createWebpack(root, log=console.error){
 const factories=new Map(), exportsMap=new Map(), listeners=new Set(), patches=new Set();
 let req, installed=false;
 const own=(o,k)=>{try{return Object.getOwnPropertyDescriptor(o,k)?.value;}catch{return undefined;}};
 function refresh(){if(req?.c)for(const [id,m] of Object.entries(req.c))exportsMap.set(id,m.exports);for(const fn of [...listeners])fn();}
 function capture(chunk){for(const [id,f] of Object.entries(chunk?.[1]||{}))factories.set(id,f);}
 function install(){if(installed)return;const chunks=root.webpackChunkdiscord_app ||= [];for(const c of chunks)capture(c);
 let downstream=chunks.push;
 const wrap=fn=>function(...items){for(const c of items)capture(c);const result=Reflect.apply(fn,this,items);refresh();return result;};
 let wrapped=wrap(downstream);
 Object.defineProperty(chunks,'push',{configurable:true,get:()=>wrapped,set(fn){downstream=fn;wrapped=wrap(fn);}});
 installed=true;
 chunks.push([[ 'xelphryn-'+Math.random().toString(36).slice(2) ],{},r=>{req=r;refresh();}]);
 }
 function candidates(){refreshCache();const out=[];for(const v of exportsMap.values()){if(v==null)continue;out.push(v);if(typeof v==='object'||typeof v==='function'){try{for(const k of Object.keys(v)){const x=own(v,k);if(x!=null)out.push(x);}}catch{}}}return out;}
 function refreshCache(){if(req?.c)for(const [id,m] of Object.entries(req.c))exportsMap.set(id,m.exports);}
 function find(filter){return candidates().find(v=>{try{return filter(v);}catch{return false;}});}
 function findByProps(...props){return find(v=>props.every(p=>own(v,p)!==undefined));}
 function findByCode(...snippets){refreshCache();for(const [id,f] of factories){if(typeof f==='function'&&snippets.every(s=>Function.prototype.toString.call(f).includes(s))&&exportsMap.has(id))return exportsMap.get(id);}}
 function findStore(name){return find(v=>{const get=v?.getName;return v?._dispatchToken!=null&&typeof get==='function'&&get.call(v)===name;});}
 function waitForModule(filter,timeout=5000){return new Promise((resolve,reject)=>{let timer,poll;const cleanup=()=>{clearTimeout(timer);clearInterval(poll);listeners.delete(check);};function check(){const v=find(filter);if(v!==undefined){cleanup();resolve(v);}}listeners.add(check);timer=setTimeout(()=>{cleanup();reject(Error('Module timeout'));},timeout);poll=setInterval(check,100);check();});}
 function patch(kind,target,key,callback){const original=target[key];if(typeof original!=='function')throw Error('Not a method');let active=true;function undo(){active=false;if(target[key]===wrapper)target[key]=original;patches.delete(undo);}
 function wrapper(...args){if(!active)return Reflect.apply(original,this,args);const self=this;let called=false,result,originalError;const next=(...a)=>{if(called){if(originalError)throw originalError;return result;}called=true;try{return result=Reflect.apply(original,self,a.length?a:args);}catch(e){originalError=e;throw e;}};
 if(kind==='before'){try{callback(self,args);}catch(e){undo();log(e);}return next();}
 if(kind==='after'){const value=next();try{const replacement=callback(self,args,value);return replacement===undefined?value:replacement;}catch(e){undo();log(e);return value;}}
 try{return callback(self,args,next);}catch(e){if(originalError)throw originalError;undo();log(e);return next();}}
 target[key]=wrapper;patches.add(undo);return undo;}
 return {install,findByProps,findByCode,findStore,waitForModule,patchBefore:(...a)=>patch('before',...a),patchAfter:(...a)=>patch('after',...a),patchInstead:(...a)=>patch('instead',...a),unpatchAll(){for(const undo of [...patches].reverse())undo();}};
}
module.exports={createWebpack};
