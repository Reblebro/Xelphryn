'use strict';
function updateTheme(document,css){if(typeof css!=='string'||css.length>1048576)throw Error('Invalid CSS');let style=document.getElementById('xelphryn-theme');if(!style){style=document.createElement('style');style.id='xelphryn-theme';(document.head||document.documentElement).appendChild(style);}style.textContent=css;return style;}
module.exports={updateTheme};
