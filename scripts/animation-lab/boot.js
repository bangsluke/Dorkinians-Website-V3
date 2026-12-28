import{frames}from'./rig.js';
const id=new URLSearchParams(location.search).get('scene');
const mods=['open','volley','global','home','player','team','totw','club','profile','wrapped','more1','more2','more3','more4','more5','more6','more7','more8'];
const S={};for(const m of mods){try{Object.assign(S,(await import(`./scenes/${m}.js`)).default)}catch(e){if(!/fetch/.test(e.message))throw e}}
window.LIST=Object.keys(S).map(k=>({id:k,size:S[k].size}));
if(id){const tl=gsap.timeline({paused:true});const r=await S[id].build(tl);window.DUR=S[id].dur||tl.duration()+(S[id].tail??.9);await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));
 window.seek=t=>{tl.time(Math.min(t,tl.duration()),false);for(const f of frames)f(t)};seek(0);
 if(new URLSearchParams(location.search).has('live')){const t0=performance.now();(function f(){seek(((performance.now()-t0)/1000)%DUR);requestAnimationFrame(f)})()}}
window.READY=1;
