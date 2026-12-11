import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import worker from '../dist/server/index.js';
const sql=new DatabaseSync(':memory:');
const journal=JSON.parse(await readFile(new URL('../drizzle/meta/_journal.json',import.meta.url),'utf8'));
for(const {tag} of journal.entries)sql.exec(await readFile(new URL('../drizzle/'+tag+'.sql',import.meta.url),'utf8'));
const DB={prepare(q){const s=sql.prepare(q);return {bind(...args){return {all:()=>({results:s.all(...args)}),first:()=>s.get(...args),run:()=>s.run(...args)}}}},batch(items){return items.map(i=>i.run())}};
function option(name) {
  const args=process.argv.slice(2);
  for(let i=0;i<args.length;i++){
    if(args[i]===name && args[i+1] && !args[i+1].startsWith('--'))return args[i+1];
    if(args[i].startsWith(name+'='))return args[i].slice(name.length+1);
  }
}
const port=Number(option('--port')||process.env.PORT||5173);
const host=option('--host')||'0.0.0.0';
http.createServer(async(req,res)=>{
 try{const chunks=[];for await(const c of req)chunks.push(c);
 const method=req.method;const url='http://'+req.headers.host+req.url;
 const headers=new Headers(req.headers);if(headers.has('origin'))headers.set('origin',new URL(url).origin);
 const response=await worker.fetch(new Request(url,{method,headers,body:method==='POST'?Buffer.concat(chunks):undefined}),{DB});
 res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));}
 catch(e){res.writeHead(500);res.end(String(e))}
}).listen(port,host,()=>console.log('Ready at http://'+host+':'+port));
