const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
function atomic(file,data){const tmp=file+'.'+crypto.randomUUID()+'.tmp';try{fs.writeFileSync(tmp,data,{flag:'wx',mode:0o600});fs.renameSync(tmp,file);}finally{fs.rmSync(tmp,{force:true});}}
function patch(resources){
 const original=path.join(resources,'app.asar'),backup=original+'.xelphryn.bak',manifest=backup+'.sha256',app=path.join(resources,'app');
 if(fs.existsSync(app))throw Error('Existing app directory; refusing overwrite');
 const digest=hash(original);
 if(fs.existsSync(backup)||fs.existsSync(manifest)){if(!fs.existsSync(backup)||!fs.existsSync(manifest)||hash(backup)!==digest||fs.readFileSync(manifest,'utf8')!==digest)throw Error('Backup mismatch');}
 else {atomic(backup,fs.readFileSync(original));atomic(manifest,digest);}
 if(hash(backup)!==digest)throw Error('Backup verification failed');
 const stage=fs.mkdtempSync(path.join(resources,'.xelphryn-'));
 try{fs.writeFileSync(path.join(stage,'package.json'),JSON.stringify({name:'xelphryn-bootstrap',main:'index.cjs'}));for(const name of ['bootstrap','preload','webpack','theme','runtime'])fs.copyFileSync(path.join(__dirname,name+'.cjs'),path.join(stage,name+'.cjs'));fs.writeFileSync(path.join(stage,'index.cjs'),"require('./bootstrap.cjs');\n");fs.writeFileSync(path.join(stage,'xelphryn.json'),JSON.stringify(Object.fromEntries(fs.readdirSync(stage).map(name=>[name,hash(path.join(stage,name))]))));fs.renameSync(stage,app);}finally{fs.rmSync(stage,{recursive:true,force:true});}
 return digest;
}
function unpatch(resources){const original=path.join(resources,'app.asar'),backup=original+'.xelphryn.bak',app=path.join(resources,'app');const digest=fs.readFileSync(backup+'.sha256','utf8');if(hash(backup)!==digest||hash(original)!==digest)throw Error('Integrity mismatch');const receipt=JSON.parse(fs.readFileSync(path.join(app,'xelphryn.json'),'utf8'));const names=['bootstrap.cjs','index.cjs','package.json','preload.cjs','runtime.cjs','theme.cjs','webpack.cjs'];if(fs.readdirSync(app).sort().join(',')!==[...names,'xelphryn.json'].sort().join(',')||names.some(n=>hash(path.join(app,n))!==receipt[n])||JSON.parse(fs.readFileSync(path.join(app,'package.json'))).name!=='xelphryn-bootstrap')throw Error('Unknown or modified app directory');fs.rmSync(app,{recursive:true});return digest;}
module.exports={patch,unpatch};
if(require.main===module){const [flag,dir]=process.argv.slice(2);if(!dir||!['--patch','--unpatch'].includes(flag))throw Error('Usage: patcher.cjs --patch|--unpatch resources');console.log((flag==='--patch'?patch:unpatch)(dir));}
