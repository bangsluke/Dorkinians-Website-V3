// node render.mjs still|video [ids...]
import http from 'http';import fs from 'fs';import path from 'path';import{spawn}from'child_process';import{createRequire}from'module';const require=createRequire(import.meta.url);const{chromium}=require('playwright');
const[mode,...ids]=process.argv.slice(2),dir=path.dirname(new URL(import.meta.url).pathname),T={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2'};
fs.mkdirSync("out",{recursive:true});fs.mkdirSync("stills",{recursive:true});const srv=http.createServer((q,r)=>{const f=path.join(dir,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(0);const port=srv.address().port;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const lp=await b.newPage();lp.on("pageerror",e=>console.log("LIST",e.message));await lp.goto(`http://localhost:${port}/rig.html`);await lp.waitForFunction("window.READY",null,{timeout:15000});let list=await lp.evaluate('LIST');await lp.close();
if(ids.length)list=list.filter(s=>ids.some(i=>s.id===i||(i.endsWith('*')&&s.id.startsWith(i.slice(0,-1)))));
const FPS=mode==='video'?60:0;
async function one(s){const[w,h]=s.size||[390,844];const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:mode==='video'?2:1});const p=await c.newPage();p.on('pageerror',e=>console.log(s.id,'ERR',e.message));p.on('console',m=>m.type()==='error'&&!/404/.test(m.text())&&console.log(s.id,m.text()));
 await p.goto(`http://localhost:${port}/rig.html?scene=${s.id}`);try{await p.waitForFunction('window.READY',null,{timeout:60000})}catch{console.log(s.id,'not ready');await c.close();return}const D=await p.evaluate('DUR'),cdp=await c.newCDPSession(p);
 const grab=async(t,q=93)=>{await p.evaluate(`seek(${t})`);const r=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:q});return Buffer.from(r.data,'base64')};
 if(mode==='still'){const N=w>h?4:7;const fs_=[];for(let i=0;i<N;i++){const f=`stills/${s.id}-${i}.jpg`;fs.writeFileSync(f,await grab(D*(i+.35)/N,85));fs_.push(f)}
  await new Promise(r=>spawn('ffmpeg',['-v','error','-y',...fs_.flatMap(f=>['-i',f]),'-filter_complex',`hstack=${N},scale=${w>h?2000:1960}:-2`,`stills/${s.id}.jpg`],{stdio:'inherit'}).on('close',r));fs_.forEach(f=>fs.unlinkSync(f));console.log(s.id,D.toFixed(1)+'s')}
 else{const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',FPS,'-i','-','-vf',`scale=out_range=tv,format=yuv420p`,'-c:v','libx264','-preset','medium','-crf','21','-movflags','+faststart',`out/${s.id}.mp4`],{stdio:['pipe','inherit','inherit']});const n=Math.round(D*FPS);for(let i=0;i<n;i++){if(!ff.stdin.write(await grab(i/FPS)))await new Promise(r=>ff.stdin.once('drain',r))}ff.stdin.end();await new Promise(r=>ff.on('close',r));
  console.log(s.id,D.toFixed(1)+'s',(fs.statSync(`out/${s.id}.mp4`).size/1e6).toFixed(2)+'MB')}
 await c.close()}
const q=[...list];await Promise.all(Array.from({length:4},async()=>{while(q.length)await one(q.shift())}));await b.close();srv.close();
