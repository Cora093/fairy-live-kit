// Optional, single-user loopback only. No outbound requests or OBS integration.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const files=new Set(['control.html','control.js','overlay.html','overlay.js','manual.js','overlay.css','studio.css','simulation.html','simulation.js','demo.html','demo.js','skyline.js']);
const types={html:'text/html',js:'text/javascript',css:'text/css'};
const local='127.0.0.1';
export function checked(s){
  if(!s || !['ready','running','pause','done'].includes(s.phase))return null;
  const {phase,done,total,queue,hidden,compact}=s;
  if(![total,done,queue].every(Number.isInteger)||total<1||total>20||done<0||done>total||queue<0||queue>999)return null;
  if(phase==='done'&&done!==total)return null;
  if(typeof hidden!=='boolean'||typeof compact!=='boolean')return null;
  if(typeof s.title!=='string'||typeof s.hint!=='string')return null;
  const clean=t=>t.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
  const title=clean(s.title),hint=clean(s.hint);
  if(!title||title.length>10||hint.length>26)return null;
  return {phase,title,done,total,queue,hint,compact,hidden};
}
export function create(){
  let state={phase:'offline'};
  const viewers=new Set();
  const push=res=>res.write('data: '+JSON.stringify(state)+'\n\n');
  const server=http.createServer(async(req,res)=>{
    const host=local+':'+server.address().port;
    const reply=(code,text,mime='text/plain')=>res.writeHead(code,{'Content-Type':mime+'; charset=utf-8'}).end(text);
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:");
    if(req.headers.host!==host||(req.headers.origin&&req.headers.origin!=='http://'+host))return reply(403,'仅限同源本机请求');
    const route=req.url.split('?')[0];
    if(req.method==='GET'&&route==='/events'){
      res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'});
      viewers.add(res);push(res);
      res.on('close',()=>viewers.delete(res));return;
    }
    if(req.method==='POST'&&route==='/state'){
      if(req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return reply(403,'只接受本机控制台的 JSON');
      let json='';
      try{
        req.setEncoding('utf8');
        for await(const chunk of req){
          if(json.length+chunk.length>2048)return reply(413,'请求过长');
          json+=chunk;
        }
        const next=checked(JSON.parse(json));
        if(!next)return reply(400,'请检查任务名和数量。已完成数不能超过总数，结算时两者应相等。');
        state=next;
        viewers.forEach(push);
        return reply(200,'已更新');
      }catch{return reply(400,'状态格式有误')}
    }
    if(req.method!=='GET')return reply(405,'方法不支持');
    const file=route==='/'?'control.html':route.slice(1);
    if(!files.has(file))return reply(404,'无此页面');
    try{return reply(200,await readFile(new URL(file,import.meta.url)),types[file.split('.').pop()])}
    catch{return reply(404,'文件缺失')}
  });
  const ping=setInterval(()=>viewers.forEach(r=>r.write(': ping\n\n')),15000);
  ping.unref();
  server.on('close',()=>clearInterval(ping));
  return server;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const port=17846;
  create().listen(port,local,()=>console.log('控制台 http://'+local+':'+port+'/control.html\n透明源 http://'+local+':'+port+'/overlay.html\n按 Ctrl+C 停止。'));
}
