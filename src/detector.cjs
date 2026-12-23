const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
function detect({platform=process.platform,home=os.homedir(),local=process.env.LOCALAPPDATA,system='/usr/share',opt='/opt',snap='/snap'}={}) {
 const results=[];
 for(const [channel,name] of [['Stable','discord'],['PTB','discordptb'],['Canary','discordcanary']]) {
  const win=channel==='Stable'?'Discord':'Discord'+channel;
  const roots=platform==='win32'?(local?[path.join(local,win)]:[]):[path.join(home,'.config',name),path.join(system,name),path.join(opt,name),path.join(home,'.var/app/com.discordapp.'+win),path.join(home,'.local/share/flatpak/app/com.discordapp.'+win+'/current/active/files'),path.join(snap,name,'current/usr/share',name),path.join(home,'snap',name,'current')];
  for(const root of roots){
   let versions=[]; try{versions=fs.readdirSync(root).filter(n=>/^app-\d+(\.\d+)*$/.test(n)).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));}catch(e){if(!['ENOENT','ENOTDIR'].includes(e.code))throw e;}
   for(const base of [...versions.map(v=>path.join(root,v)),root,path.join(root,'discord'),path.join(root,'config',name)]){
    const resources=path.join(base,'resources');
    if((fs.existsSync(path.join(resources, "app.asar")) || fs.existsSync(path.join(resources, "xelphryn-original", "app.asar")))){results.push({channel,resources});break;}
   }
  }
 }
 return results;
}
module.exports={detect};
