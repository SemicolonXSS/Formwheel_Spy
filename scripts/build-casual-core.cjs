const fs=require('node:fs');
const core=fs.readFileSync('functions/core.cjs','utf8').replace("const {randomInt}=require('node:crypto');",`const randomInt=n=>{const a=new Uint32Array(1),cut=2**32-(2**32%n);do{crypto.getRandomValues(a)}while(a[0]>=cut);return a[0]%n;};`).replace('module.exports={createRoom,joinRoom,advance,projectRoom};','return {createRoom,joinRoom,advance,projectRoom,randomInt};');
const words=fs.readFileSync('functions/words.cjs','utf8').replace('module.exports=categories;','return categories;');
fs.writeFileSync('assets/casual-core.js',`/* Generated from functions/core.cjs and words.cjs; no server-only code. */\nconst SpyCore=(()=>{${core}\n})();\nconst SpyWords=(()=>{${words}\n})();\n`);
