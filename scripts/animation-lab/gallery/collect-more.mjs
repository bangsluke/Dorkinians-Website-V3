// node collect-more.mjs [more|three]: copies that gallery's clips from out/, takes a poster from each, then builds the page into gallery2/ or gallery3/.
import fs from'fs';import{execFileSync as x}from'child_process';const W=process.argv[2]||'more';const{GROUPS,META}=await import(`./ideas-${W}.js`);
const ids=GROUPS.flatMap(g=>g[3].map(i=>i[0])),O=W==='more'?'../gallery2':'../gallery3',AT=META.poster||{'wrapped-present':.27};fs.mkdirSync(O+'/v',{recursive:true});if(!fs.existsSync(O+'/f'))fs.cpSync('f',O+'/f',{recursive:true});const P={};
for(const id of ids){fs.copyFileSync(`../out/${id}.mp4`,`${O}/v/${id}.mp4`);const d=+x('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',`../out/${id}.mp4`]);
 const b=x('ffmpeg',['-v','error','-ss',String(d*(AT[id]||.62)),'-i',`../out/${id}.mp4`,'-frames:v','1','-vf','scale=340:-2','-f','webp','-quality','74','-'],{maxBuffer:1e8});P[id]='data:image/webp;base64,'+b.toString('base64')}
fs.writeFileSync(O+'/posters-more.js','window.PO='+JSON.stringify(P)+';dispatchEvent(new Event("posters"))');process.argv[2]=W;process.chdir(O);await import('./build.mjs');fs.renameSync(META.out,'index.html');console.log(ids.length,'clips');
