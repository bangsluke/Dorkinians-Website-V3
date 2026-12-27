// Copies the second gallery's clips from out/ into gallery/v, takes a poster from each, then builds the page into gallery2/.
import fs from'fs';import{execFileSync as x}from'child_process';import{GROUPS}from'./ideas-more.js';
const ids=GROUPS.flatMap(g=>g[3].map(i=>i[0])),O='../gallery2';fs.mkdirSync(O+'/v',{recursive:true});if(!fs.existsSync(O+'/f'))fs.cpSync('f',O+'/f',{recursive:true});const P={};
for(const id of ids){fs.copyFileSync(`../out/${id}.mp4`,`${O}/v/${id}.mp4`);const d=+x('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',`../out/${id}.mp4`]);
 const b=x('ffmpeg',['-v','error','-ss',String(d*(id==='wrapped-present'?.27:.62)),'-i',`../out/${id}.mp4`,'-frames:v','1','-vf','scale=340:-2','-f','webp','-quality','74','-'],{maxBuffer:1e8});P[id]='data:image/webp;base64,'+b.toString('base64')}
fs.writeFileSync(O+'/posters-more.js','window.PO='+JSON.stringify(P)+';dispatchEvent(new Event("posters"))');process.argv[2]='more';process.chdir(O);await import('./build.mjs');fs.renameSync('more.html','index.html');console.log(ids.length,'clips');
