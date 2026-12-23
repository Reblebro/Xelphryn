const {test} = require("node:test");
const assert = require("node:assert/strict");
const {Runtime, applyTheme} = require("../src/runtime.cjs");
test("plugin lifecycle", async () => {
 const runtime = new Runtime(); let stopped = false;
 const plugin = {id:"demo", start:()=>()=>{stopped=true;}};
 await runtime.enable(plugin,{});
 await assert.rejects(runtime.enable(plugin,{}));
 assert.equal(await runtime.disable("demo"),true);
 assert.equal(stopped,true);
 assert.equal(await runtime.disable("demo"),false);
});
test("failed start permits retry", async () => {
 const runtime = new Runtime();
 await assert.rejects(runtime.enable({id:"demo",start(){throw Error("failure");}},{}));
 await runtime.enable({id:"demo",start:()=>()=>{}},{});
});
test("theme uses text and supports removal",()=>{
 let removed=false; const style={remove(){removed=true;}};
 const document={createElement:()=>style,head:{appendChild(node){assert.equal(node,style);}}};
 const stop=applyTheme(document,"body { color: purple; }");
 assert.equal(style.textContent,"body { color: purple; }");
 stop(); assert.equal(removed,true);
});
