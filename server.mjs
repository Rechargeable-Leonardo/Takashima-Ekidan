import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const html=new URL('./dist/index.html',import.meta.url);
const server=createServer(async(req,res)=>{
 if(!['/','/index.html','/favicon.ico'].includes((req.url||'/').split('?')[0])){res.writeHead(404);res.end();return;}
 if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return;}
 try{const body=await readFile(html);res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(body);}catch{res.writeHead(503);res.end('Build pending');}
});
server.listen(4317,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:4317'));
