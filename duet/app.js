const $=i=>document.getElementById(i),C=Core,esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const mmss=t=>{t=Math.max(0,t);return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');};
const cfg=(()=>{const d={arm:'p',click:true,mel:false,chd:true,ref:true,mon:false,nud:{},song:'',gid:''};try{return{...d,...JSON.parse(localStorage.getItem('duet.cfg')||'{}')};}catch(e){return d;}})();
const saveCfg=()=>{try{localStorage.setItem('duet.cfg',JSON.stringify(cfg));}catch(e){}};
/* ── 本机存储 ── */
let DB=null;
const db=()=>DB||(DB=new Promise((y,n)=>{const r=indexedDB.open('duet',1);r.onupgradeneeded=()=>{r.result.createObjectStore('songs',{keyPath:'id'});r.result.createObjectStore('blobs');};r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error);}));
const tx=async(mode,f)=>{const d=await db();return new Promise((y,n)=>{const t=d.transaction(['songs','blobs'],mode);let r;t.oncomplete=()=>y(r&&r.result);t.onerror=t.onabort=()=>n(t.error||Error('存储失败'));r=f(t.objectStore('songs'),t.objectStore('blobs'));});};
// puts：和歌一起写进去的大块数据，同一次事务，不会只存一半
async function save(puts={}){if(!S)return;S.at=Date.now();const s=S;try{await tx('readwrite',(a,b)=>{a.put(s);for(const k in puts)b.put(puts[k],k);});}catch(e){say((e&&e.name==='QuotaExceededError'?'电脑给 Chrome 的存储空间满了':'没能存下来')+'。刚才这遍还在页面里，请马上导出或下载，再删掉些旧录音。',1);}}
const load=k=>tx('readonly',(a,b)=>b.get(k));
/* ── 状态 ── */
let S=null,songs=[],pos=0,spd=1,run=null,rec=null,view=null,sel=null,editing=false,hist=[],busy=false;
const sp=()=>60/(S.bpm*spd),bpmNow=()=>S.bpm*spd,secBar=()=>S.bpb*sp();
const same=t=>t.kind==='midi'||Math.abs(t.bpm-bpmNow())<.02;
const rng=t=>{const q=t.kind==='midi'?sp():1,n=(t.nud||0)/1000;return[t.a*q+n,t.z*q+n];};
const ins=l=>S.takes.filter(t=>t.lane===l&&t.on&&same(t));
const songEnd=()=>S.bars*secBar();
const allEnd=()=>Math.max(songEnd(),...S.takes.map(t=>rng(t)[1]));
function say(t,bad){$('say').textContent=t;$('say').style.color=bad?'#ffb3a8':'';}
let toT;function toast(t,undo){const e=$('toast');e.hidden=false;e.firstElementChild.textContent=t;const b=e.lastElementChild;b.hidden=!undo;b.onclick=()=>{e.hidden=true;undo();};clearTimeout(toT);toT=setTimeout(()=>e.hidden=true,8000);}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const blank=(o={})=>({id:uid(),name:'新的歌',bpm:90,bpb:4,bars:16,off:0,capo:0,mel:[],ch:[],takes:[],vp:100,vg:100,...o});
function demo(){const m=[[3,1,62],[4,1.5,67],[5.5,.5,66],[6,1,67],[7,1,71],[8,1.5,69],[9.5,.5,67],[10,1,69],[11,1,71],[12,1.5,67],[13.5,.5,67],[14,1,71],[15,1,74],[16,3,76],[19,1,76],[20,1.5,74],[21.5,.5,71],[22,1,71],[23,1,67],[24,1.5,69],[25.5,.5,67],[26,1,69],[27,.5,71],[27.5,.5,69],[28,1.5,67],[29.5,.5,64],[30,1,64],[31,1,62],[32,3,67]];
  return blank({id:'demo',name:'友谊地久天长',bpm:92,bars:9,mel:m.map(([t,d,p])=>({t,d,p})),ch:[[4,'G'],[8,'D'],[12,'G'],[16,'C'],[20,'G'],[24,'D'],[28,'Em'],[30,'D'],[32,'G']].map(([b,n])=>({b,n}))});}
/* ── 换歌 ── */
const pcm=new Map(),slow=new Map();let refB=null;
async function open(id){stop();S=songs.find(s=>s.id===id)||songs[0];cfg.song=S.id;saveCfg();pos=0;spd=1;sel=null;hist=[];editing=false;pcm.clear();slow.clear();refB=null;ui();}
function songList(){$('songs').replaceChildren(...songs.map(s=>new Option(s.name,s.id,false,s===S)));}
const free=()=>!S.bars;
function keyF(){const h=Array(12).fill(0);S.mel.forEach(n=>h[n.p%12]+=n.d);S.ch.forEach((c,i)=>{const k=C.chord(c.n);if(k)k.pcs.forEach((p,j)=>h[p]+=(Math.min(8,(S.ch[i+1]?.b??S.bars*S.bpb)-c.b))*(j?.35:.55));});return C.keyOf(h);}
let kf=0;
function ui(){songList();const f=free();$('paper').hidden=f;$('spdL').hidden=f;$('hear').hidden=f;$('spd').value=spd;$('title').textContent=S.name;$('nD').hidden=$('dDh').hidden=S.id==='demo';
  for(const[k,i]of[['click','oC'],['mel','oM'],['chd','oG'],['ref','oR']])$(i).checked=cfg[k];$('oRL').hidden=$('xrL').hidden=!S.ref;$('mon').checked=cfg.mon;$('vp').value=S.vp;$('vg').value=S.vg;
  document.querySelectorAll('#arm button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===cfg.arm));
  if(!f)paper();lanes();btns();clockAt(pos*secBar());}
function paper(){kf=keyF();$('info').textContent=`每分钟 ${+(S.bpm).toFixed(1)} 拍，${S.bars} 小节`;
  const nm=[...new Set(S.ch.map(c=>c.n).filter(n=>C.chord(n)))],b=nm.length?C.bestCapo(nm):0;$('capL').hidden=!nm.length;$('cap').replaceChildren(...Array.from({length:8},(_,i)=>new Option((i?i+' 品':'不夹')+(i===b&&nm.length?'（横按最少）':''),i,false,i===S.capo)));
  $('chs').innerHTML=nm.slice(0,16).map(n=>{const k=S.capo?C.shiftChord(n,-S.capo):n;return`<div data-n="${esc(n)}">${drawShape(k)}${esc(n)}${S.capo?`<br><span style="font-size:12px;font-weight:400">按 ${esc(k)}</span>`:''}</div>`;}).join('');
  sheet();edUi();}
function sheet(){view=drawSheet($('sheet'),S,{key:kf,pos:run?-1:pos,sel:editing?sel:null});}
/* ── 两条轨 ── */
function lanes(){for(const l of['p','g']){const T=S.takes.filter(t=>t.lane===l),box=$('t'+l);let n=0;
  box.innerHTML=T.map(t=>({t,n:++n})).reverse().map(({t,n})=>{const[a,z]=rng(t),d=new Date(t.at),ok=same(t);return`<div class="take" data-id="${t.id}"><label><input type="checkbox" data-t="on" ${t.on?'checked':''}>第 ${n} 遍</label><span class="soft">${d.getMonth()+1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}，${free()?'':`从第 ${Math.max(1,Math.floor(a/secBar()+.3)+1)} 小节，`}${mmss(z-a)}</span>${ok?'':`<button data-t="spd">按 ${Math.round(t.bpm/S.bpm*100)}% 速度录的，切过去听</button>`}<span class="nud"><button data-t="er" aria-label="早 10 毫秒">早一点</button>${(t.nud||0)>0?'+':''}${t.nud||0} 毫秒<button data-t="la" aria-label="晚 10 毫秒">晚一点</button></span><button data-t="dl">下载${t.kind==='midi'?' MIDI':' WAV'}</button>${t.kind==='midi'&&t.notes.length>5?`<button data-t="sc">写成谱</button>`:''}<button data-t="rm">删除</button></div>`;}).join('');}
  draw();}
document.querySelectorAll('#tp,#tg').forEach(b=>{b.onclick=e=>{const k=e.target.dataset.t,r=e.target.closest('.take');if(!k||!r||rec)return;const t=S.takes.find(x=>x.id===r.dataset.id);
  if(k==='on')t.on=e.target.checked;
  if(k==='er'||k==='la'){t.nud=(t.nud||0)+(k==='er'?-10:10);cfg.nud[t.dev||t.lane]=t.nud;saveCfg();}
  if(k==='spd'){setSpd(t.bpm/S.bpm);return;}
  if(k==='rm'){const i=S.takes.indexOf(t),s=S;S.takes.splice(i,1);toast('删掉了一遍录音',()=>{s.takes.splice(i,0,t);if(s===S){save();lanes();}else tx('readwrite',a=>a.put(s));});}
  if(k==='dl')return void down(t);if(k==='sc')return void scoreFrom(t);
  save();lanes();btns();again();};});
async function down(t){const n=`${S.name}-${t.lane==='p'?'钢琴':'吉他'}-${stamp(t.at)}`;if(t.kind==='midi')return give(new Blob([C.writeMidi(t.notes.map(x=>({...x,t:x.t-Math.min(0,t.a)})),(t.ped||[]).map(([a,v])=>[a-Math.min(0,t.a),v]),t.bpm)],{type:'audio/midi'}),n+'.mid');
  try{const r=await raw(t);give(new Blob([C.wav(r.ch.map(c=>{const f=new Float32Array(c.length);for(let i=0;i<f.length;i++)f[i]=c[i]*r.k;return f;}),r.sr)],{type:'audio/wav'}),n+'.wav');}catch(e){say('这遍录音读不出来了。',1);}}
const stamp=a=>{const d=new Date(a),z=n=>String(n).padStart(2,'0');return`${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`;};
function give(b,n){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n.replace(/[\\/:*?"<>|]/g,'_');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);}
const fresh=new Map();
async function raw(t){const r=fresh.get(t.id)||await load(t.id);if(!r)throw Error('缺录音');return r;}
async function buf(t){if(pcm.has(t.id))return pcm.get(t.id);const r=await raw(t),b=ctx.createBuffer(r.ch.length,r.ch[0].length,r.sr);r.ch.forEach((c,i)=>{const d=b.getChannelData(i);for(let k=0;k<d.length;k++)d[k]=c[k]*r.k;});pcm.set(t.id,b);return b;}
/* 轨道缩略图 */
function draw(at){for(const l of['p','g']){const c=$('l'+l),w=c.clientWidth,h=58,r=devicePixelRatio||1;if(c.width!==Math.round(w*r)){c.width=Math.round(w*r);c.height=h*r;}const x=c.getContext('2d');x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,w,h);const L=span(),X=s=>s/L*w,col=l==='p'?'#86cdf5':'#ffb185';
  if(!free()){x.fillStyle='#ffffff1c';const e=S.bars>60?4:1;for(let b=0;b<=S.bars;b+=e)x.fillRect(X(b*secBar()),0,1,h);}
  for(const s of C.cover(ins(l).map(t=>{const[a,z]=rng(t);return{id:t.id,a,z};}))){const t=S.takes.find(q=>q.id===s.id);x.fillStyle=col+'2e';x.fillRect(X(s.a),0,X(s.z)-X(s.a)-1,h);x.fillStyle=col;const[a0]=rng(t);
    if(t.kind==='midi'){const n0=(t.nud||0)/1000;for(const n of t.notes){const a=n.t*sp()+n0;if(a>=s.a-.001&&a<s.z)x.fillRect(X(a),h-4-(n.p-30)/72*(h-8),Math.max(2,X(a+n.d*sp())-X(a)-1),2.5);}}
    else if(t.pk){const q=(t.z-t.a)/t.pk.length;t.pk.forEach((v,i)=>{const a=a0+i*q;if(a>=s.a&&a<s.z){const H=Math.max(1,v/255*(h-8));x.fillRect(X(a),(h-H)/2,Math.max(1,X(q)-.5),H);}});}}
  if(rec&&(rec.arm===l||rec.arm==='b')){x.fillStyle='#ff5a6e44';x.fillRect(X(rec.from),0,Math.max(0,X(at||0)-X(rec.from)),h);}
  if(!run){x.fillStyle='#fff6ee';x.fillRect(X(pos*secBar()),0,2,h);}if(at!=null){x.fillStyle='#fff';x.fillRect(X(at),0,2,h);}}}
const span=()=>Math.max(free()?30:4,allEnd()+(rec&&free()?Math.max(0,here()+10-allEnd()):0));
document.querySelectorAll('.lane canvas').forEach(c=>c.onclick=e=>{const r=c.getBoundingClientRect(),s=(e.clientX-r.left)/r.width*span();seek(free()?s/secBar():Math.min(S.bars-1,Math.floor(s/secBar())));});
function seek(b){if(rec)return;pos=Math.max(0,b);if(run){start();return;}if(!free())sheet();draw();clockAt(pos*secBar());}
function clockAt(s){const b=Math.floor(s/secBar()+1e-6);$('clock').textContent=free()?mmss(s):s<0?'预备 '+Math.max(1,Math.ceil(-s/sp()-1e-6)):`第 ${Math.min(S.bars,b+1)} 小节`;}
/* ── 放和录 ── */
const lat=()=>Math.min(.5,(ctx.outputLatency||ctx.baseLatency||0));
const here=()=>run?ctx.currentTime-lat()-run.at+run.from:pos*secBar();
// 耳朵此刻听到的设备时刻，换算到某个事件发生的时候
function evT(ts){const f=ctx.currentTime-lat()+(ts-performance.now())/1000;try{const o=ctx.getOutputTimestamp();if(o.performanceTime>0&&o.contextTime>0){const c=o.contextTime+(ts-o.performanceTime)/1000;if(Math.abs(c-f)<.25)return c;}}catch(e){}return f;}
function pianoNotes(from=-9){const T=ins('p'),out=[],seg=C.cover(T.map(t=>{const[a,z]=rng(t);return{id:t.id,a,z};})),q=sp();for(const s of seg){const t=T.find(x=>x.id===s.id),d=(t.nud||0)/1000;for(const n of C.pedal(t.notes,t.ped)){const a=n.t*q+d;if(a>=s.a-.001&&a<s.z)out.push({t:a,d:Math.min(n.d*q,s.z-a+.15),p:n.p,v:n.v});}}return out.filter(n=>n.t+n.d>from).sort((a,b)=>a.t-b.t);}
async function guitarSegs(){const T=ins('g').concat(),out=[];for(const s of C.cover(T.map(t=>{const[a,z]=rng(t);return{id:t.id,a,z};}))){const t=T.find(x=>x.id===s.id);try{out.push({a:s.a,z:s.z,t0:rng(t)[0],g:t.g||1,buf:await buf(t)});}catch(e){say('有一遍吉他录音读不出来，先跳过它。',1);}}return out;}
function guides(m,g){const q=sp(),G=[];if(m)S.mel.forEach(n=>G.push({t:n.t*q,d:n.d*q*.97,p:n.p,v:72}));
  if(g)S.ch.forEach((c,i)=>{const N=C.shapeNotes(c.n,S.capo);if(!N.length)return;const e=Math.min(S.bars*S.bpb,S.ch[i+1]?S.ch[i+1].b:1e9);for(let b=c.b;b<e-.01;b+=1){const st=Math.abs(b-c.b)<.01||Math.abs(b%S.bpb)<.01;if(!st&&b%2===1&&S.bpb===4)continue;const top=st?N:N.slice(-3),d=Math.min(e-b,st?2:1.9)*q;top.forEach((p,k)=>G.push({t:b*q+k*.011,d:d-.02,p,v:st?.34:.2,k:'g'}));}});return G;}
async function refBuf(){if(S.raw&&S.raw[0]&&S.raw[0].k!=null)return null;if(!S.ref)return null;if(!refB)refB=await ctx.decodeAudioData(await(await load('ref-'+S.id)).arrayBuffer());if(Math.abs(spd-1)<.001)return refB;
  if(!slow.has(spd)){say('正在把原曲放慢…');const r=await job({job:'stretch',ch:Array.from({length:refB.numberOfChannels},(_,i)=>refB.getChannelData(i).slice()),sr:refB.sampleRate,rate:spd});const b=ctx.createBuffer(r.ch.length,r.ch[0].length,refB.sampleRate);r.ch.forEach((c,i)=>b.copyToChannel(c,i));slow.clear();slow.set(spd,b);say('');}return slow.get(spd);}
// MIDI 导入的“原曲”：把其他声部用钢琴弹出来
const midiRef=()=>S.raw&&S.raw[0]&&S.raw[0].k!=null?S.raw.filter(n=>!n.dr).map(n=>({t:(n.s-S.off)/spd,d:(n.e-n.s)/spd,p:n.p,v:Math.round(30+45*n.a)})):[];
async function plan(from,mode){const r=mode!=='play'&&mode!=='out',mp=mode==='p'||mode==='b',mg=mode==='g'||mode==='b',hp=!mp&&ins('p').length>0,hg=!mg&&ins('g').length>0,f=free();
  const R={from,pre:0,piano:hp?pianoNotes(from):[],guitar:hg?await guitarSegs():[],guide:[],clicks:[],ref:null};
  if(!f&&mode!=='out'){if(cfg.chd&&!hg)await guitarOn();R.guide=guides(cfg.mel&&!hp,cfg.chd&&!hg);if(cfg.click&&(r||!hp&&!hg&&!(S.ref&&cfg.ref)))for(let b=Math.ceil(from/sp()-.01);b<S.bars*S.bpb;b++)R.clicks.push({t:b*sp(),hi:b%S.bpb===0});}
  if(S.ref&&!f&&(mode==='out'?$('xr').checked:cfg.ref)){const b=await refBuf();if(b)R.ref={buf:b,t0:-S.off/spd};else R.guide.push(...midiRef());}
  return R;}
let token=0;
async function start(mode='play'){const my=++token;halt();await audioOn();const from=pos*secBar(),R=await plan(from,mode);if(my!==token)return false;
  const cnt=mode!=='play'&&!free()?S.bpb:0;for(let i=1;i<=cnt;i++)R.clicks.push({t:from-i*sp(),hi:i===cnt});R.pre=cnt*sp()+1;
  const D=desk(ctx,ctx.destination);D.p.gain.value=S.vp/100;D.g.gain.value=S.vg/100;const at=ctx.currentTime+.12+cnt*sp(),all=[];schedule(ctx,D,R,at,all);
  const last=Math.max(R.ref?songEnd():0,...R.guide.map(n=>n.t+n.d),...R.piano.map(n=>n.t+n.d),...R.guitar.map(s=>s.z),mode==='play'?0:songEnd());
  if(mode==='play'&&last<=from){halt();D.out.disconnect();say(free()?'这里还没有录音。点“录音”，想弹什么弹什么。':'这里没有可放的声音。勾上“示范旋律”或“示范和弦”，或者先录一遍。');return false;}
  run={D,all,at,from,end:mode!=='play'&&free()?900:last+(mode==='play'?.6:1.2),mode};btns();if(!free())sheet();frame();return true;}
function halt(){if(!run)return;const r=run;run=null;r.D.out.gain.setTargetAtTime(0,ctx.currentTime,.03);r.D.click.gain.setTargetAtTime(0,ctx.currentTime,.01);setTimeout(()=>{r.all.forEach(o=>{try{o.stop();}catch(e){}});r.D.out.disconnect();r.D.click.disconnect();},250);}
function stop(){token++;if(rec)return endRec();if(run){halt();if(!free()){sheet();view.cur(null);}draw();btns();document.querySelectorAll('#chs .on').forEach(d=>d.className='');clockAt(pos*secBar());}}
// 播放中改了选项，就从原处接着放
function again(){if(run&&!rec){const p=pos;pos=Math.max(0,here()/secBar());start().then(()=>pos=p);}}
let seenRow=-1;
function frame(){if(!run)return;requestAnimationFrame(frame);const s=here();if(s>run.end){const k=rec;stop();if(!k)say('');return;}clockAt(s);draw(s);if(free()||!view)return;const b=s/sp();if(b<0)return;const r=view.cur(Math.min(b,S.bars*S.bpb-.01));
  if(r!==seenRow){seenRow=r;const[t,h]=view.rowTop(r),bh=$('bar').offsetHeight;if(!editing&&(t<bh||t+h>innerHeight))scrollBy({top:t-bh-12,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
  let c='';for(const x of S.ch)if(x.b<=b+.01)c=x.n;document.querySelectorAll('#chs div').forEach(d=>d.className=d.dataset.n===c?'on':'');}
function btns(){$('rec').textContent=rec?'停止录音':S.takes.length?'再录一遍':'录音';$('rec').classList.toggle('on',!!rec);$('play').textContent=run&&!rec?'停':'播放';for(const i of['play','home','songs','ren','add','spd','edB','xb','gD'])$(i).disabled=!!rec;document.querySelectorAll('#arm button,#hear input').forEach(b=>b.disabled=!!rec);}
/* ── 录音 ── */
let midi=null,inS=null,inN=null,inId='',inNm='',peak=0;const isAmp=d=>/THR/i.test(d.name||''),pianos=()=>midi?[...midi.inputs.values()].filter(i=>i.state==='connected'&&!isAmp(i)):[];
async function record(){if(busy)return;busy=true;try{let arm=cfg.arm;await audioOn();
    if(arm!=='p'&&!live()){await guitarIn();if(!live()){say('吉他还没接上，所以没有开始录。可以先选“录钢琴”。',1);return;}}
    if(arm!=='g'&&!midi&&navigator.requestMIDIAccess)try{if((await navigator.permissions.query({name:'midi'})).state==='granted')await pianoIn();}catch(e){}
    if(free())pos=S.takes.length?pos:0;say('');if(!await start(arm))return;
    rec={arm,from:run.from,bpm:bpmNow(),on:new Map(),notes:[],ped:[],ch:[],f0:null,pk:0,sr:ctx.sampleRate};btns();navigator.storage?.persist?.();
    if(arm!=='g'&&!pianos().length)say('没接琴，正在记电脑键盘。A 到 \' 是白键。');else if(arm!=='p')say('正在录：'+inNm+(/THR/i.test(inNm)?'':'。戴上耳机，不然伴奏会一起录进去。'));
  }catch(e){say(e.message||'没能开始录音。',1);halt();}finally{busy=false;btns();}}
const IN=()=>{const t=inS?.getAudioTracks()[0]?.getSettings();return Math.min(.2,+t?.latency||0);};
async function endRec(){const r=rec,R=run,now=here(),q=sp();rec=null;halt();if(!r||!R){btns();return;}const z=Math.max(r.from,now),made=[],puts={};
  const nud=d=>cfg.nud[d]||0;
  if(r.arm!=='g'){for(const[p,n]of r.on)r.notes.push({...n,p,d:Math.max(.05,now/q-n.t)});const N=r.notes.filter(n=>n.t*q>=r.from-.35).sort((a,b)=>a.t-b.t);if(N.length){const a=Math.min(r.from,N[0].t*q);made.push({id:uid(),lane:'p',kind:'midi',on:true,at:Date.now(),bpm:r.bpm,a:a/q,z:(free()?Math.max(...N.map(n=>n.t+n.d))*q+.5:z)/q,notes:N,ped:r.ped.filter(x=>x[0]*q>=r.from-.5),nud:nud('p')});}}
  if(r.arm!=='p'&&r.ch.length){const t0=r.f0/r.sr-R.at+R.from-lat()-IN(),n=r.ch.length*2048,a=Math.max(t0,r.from-.2),i0=Math.round((a-t0)*r.sr),i1=Math.min(n,Math.round((z-t0)*r.sr)),L=i1-i0;
    if(L>r.sr*.3){const two=[0,1].map(c=>{const o=new Float32Array(n);r.ch.forEach((b,k)=>o.set(b[c],k*2048));return o.subarray(i0,i1);});let pk=0,df=0;for(let i=0;i<L;i++){const x=two[0][i],y=two[1][i];pk=Math.max(pk,Math.abs(x),Math.abs(y));df=Math.max(df,Math.abs(x-y));}
      // 只有一边有声音的输入，当成单声道
      let chs=two;if(df<1e-5)chs=[two[0]];else{const e=two.map(c=>{let s=0;for(const v of c)s+=v*v;return s;});if(e[0]<e[1]*1e-4)chs=[two[1]];else if(e[1]<e[0]*1e-4)chs=[two[0]];}
      const k=(pk||1)/32767,ch=chs.map(c=>{const o=new Int16Array(L);for(let i=0;i<L;i++)o[i]=Math.round(c[i]/k);return o;}),W=Math.round(r.sr*.05),E=[];for(let i=0;i+W<=L;i+=W){let s=0;for(let j=i;j<i+W;j++)s+=chs[0][j]**2;E.push(Math.sqrt(s/W));}
      const so=[...E].sort((x,y)=>y-x),loud=so[Math.floor(so.length*.25)]||pk,m=Math.max(...E,1e-9),B=240,pv=Array.from({length:Math.min(B,E.length)},(_,i)=>{const A=Math.floor(i*E.length/Math.min(B,E.length)),Z=Math.max(A+1,Math.floor((i+1)*E.length/Math.min(B,E.length)));return Math.round(255*Math.max(...E.slice(A,Z))/m);});
      const t={id:uid(),lane:'g',kind:'audio',on:true,at:Date.now(),bpm:r.bpm,a,z:a+L/r.sr,dev:inNm,pk:pv,g:Math.min(40,.85/(pk||1),.1/(loud||1)),nud:nud(inNm)};puts[t.id]={ch,k,sr:r.sr};fresh.set(t.id,puts[t.id]);made.push(t);if(pk<.002)say('这遍几乎没有声音。看看琴和音箱的音量，还有上面选的输入对不对。',1);}}
  S.takes.push(...made);if(!free()){sheet();view.cur(null);}ui();if(!made.length){say('没有收到按键，所以没留下这遍。',1);return;}
  await save(puts);if(!/几乎没有/.test($('say').textContent))if(!$('say').style.color)say('录好了，已经存在这台电脑里。点“播放”听听。');
  for(const k in puts)if(await load(k).catch(()=>null))fresh.delete(k);}
/* 钢琴 */
const held=new Map();let oct=0;
function down_(p,v,ts,snd){if(held.has(p))up_(p,ts);held.set(p,snd&&ctx&&ctx.state==='running'?piano(ctx,mon(),p,v,ctx.currentTime,null):null);if(rec&&rec.arm!=='g'&&run){const t=(evT(ts)-run.at+run.from)/sp();if(rec.on.has(p))keyUp(p,t);rec.on.set(p,{t,v});}if(!rec&&!run)$('pS').textContent=(pianos()[0]?.name||'电脑键盘')+'：收到按键';}
function keyUp(p,t){const n=rec.on.get(p);if(!n)return;rec.on.delete(p);rec.notes.push({...n,p,d:Math.max(.03,t-n.t)});}
function up_(p,ts){const h=held.get(p);if(h)h.off(ctx.currentTime);held.delete(p);if(rec&&run)keyUp(p,(evT(ts)-run.at+run.from)/sp());}
let monG=null;const mon=()=>{if(!monG){const d=desk(ctx,ctx.destination);monG=d.p;}return monG;};
function hook(){for(const i of midi.inputs.values())i.onmidimessage=isAmp(i)?null:e=>{const[s,a,v]=e.data,c=s&0xf0;if(s>=0xf0)return;if(c===0x90&&v)down_(a,v,e.timeStamp,cfg.mon);else if(c===0x80||c===0x90)up_(a,e.timeStamp);else if(c===0xb0&&a===64&&rec&&run)rec.ped.push([(evT(e.timeStamp)-run.at+run.from)/sp(),v]);};
  const n=pianos();$('pS').textContent=n.length?'已连接 '+n[0].name:'没发现钢琴。插好 USB、打开电源后会自动连上';$('pB').hidden=!!n.length;if(!n.length&&rec&&rec.arm!=='g'&&run)say('钢琴断开了，录音还在继续。',1);}
async function pianoIn(){if(!navigator.requestMIDIAccess){$('pS').textContent='这个浏览器读不到钢琴，请用 Chrome';return;}try{midi=await navigator.requestMIDIAccess();midi.onstatechange=hook;hook();}catch(e){$('pS').textContent='没有拿到权限。点地址栏左侧的图标，把 MIDI 设备改成允许';}}
$('pB').onclick=()=>{audioOn().catch(()=>{});pianoIn();};
const KM={KeyA:0,KeyW:1,KeyS:2,KeyE:3,KeyD:4,KeyF:5,KeyT:6,KeyG:7,KeyY:8,KeyH:9,KeyU:10,KeyJ:11,KeyK:12,KeyO:13,KeyL:14,KeyP:15,Semicolon:16,Quote:17},kb=new Map();
const typing=e=>/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&!/^(checkbox|range)$/.test(e.target.type)||$('dlg').open;
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey){if(e.code==='KeyZ'&&editing&&!typing(e)){e.preventDefault();undo();}return;}if(e.altKey||typing(e))return;
  if(editing&&sel&&!rec){const k={ArrowUp:'up',ArrowDown:'dn',ArrowLeft:'lf',ArrowRight:'rt',Backspace:'del',Delete:'del'}[e.key];if(k&&sel.i!=null){e.preventDefault();edit(k);return;}}
  if(e.code==='Space'&&!/BUTTON|SUMMARY|^A$/.test(e.target.tagName)&&e.target.type!=='checkbox'){e.preventDefault();rec?stop():$('play').click();return;}
  if(e.repeat)return;if(e.code==='KeyZ')oct=Math.max(-2,oct-1);if(e.code==='KeyX')oct=Math.min(2,oct+1);if(e.code in KM){const p=60+oct*12+KM[e.code];kb.set(e.code,p);if(!ctx||!SMP.m.size)audioOn().catch(()=>{});down_(p,80,e.timeStamp,true);}});
addEventListener('keyup',e=>{const p=kb.get(e.code);if(p!=null){kb.delete(e.code);up_(p,e.timeStamp);}});
addEventListener('blur',()=>{for(const[k,p]of kb)up_(p,performance.now());kb.clear();});
/* 吉他 */
const live=()=>inS?.getAudioTracks()[0]?.readyState==='live';let wkl=null;
async function guitarIn(id,auto=true){if(!ctx)ctx=new AudioContext({latencyHint:'interactive'});ctx.resume();try{if(!navigator.mediaDevices)throw Object.assign(Error(),{name:'不支持'});
    const want=id||cfg.gid,ask=d=>navigator.mediaDevices.getUserMedia({audio:{deviceId:d?{exact:d}:undefined,echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:{ideal:2}}});let s;try{s=await ask(want);}catch(e){if(id||!want||e.name==='NotAllowedError')throw e;s=await ask('');}
    inS?.getTracks().forEach(t=>t.stop());inN?.disconnect();inS=s;const tr=s.getAudioTracks()[0];inId=tr.getSettings().deviceId||'';inNm=tr.label||'声音输入';tr.onended=()=>{$('gS').textContent='声音输入断开了';$('gB').hidden=false;if(rec&&rec.arm!=='p'){stop();say('吉他的声音断开了，断开前录到的已经留下。',1);}};
    if(!wkl)wkl=ctx.audioWorklet.addModule('rec-worklet.js');await wkl;const w=new AudioWorkletNode(ctx,'rec',{numberOfInputs:1,numberOfOutputs:1,channelCount:2,channelCountMode:'explicit'});w.port.onmessage=e=>{if(w!==inN)return;const{f,c}=e.data;let m=0;for(const v of c[0])m=Math.max(m,Math.abs(v));for(const v of c[1])m=Math.max(m,Math.abs(v));peak=Math.max(m,peak*.8);$('lev').firstElementChild.style.width=Math.max(0,Math.min(100,100+1.6*20*Math.log10(peak+1e-5)))+'%';
      if(rec&&rec.arm!=='p'){if(rec.f0===null)rec.f0=f;else{const gap=Math.round((f-rec.f0)/2048)-rec.ch.length;for(let i=0;i<gap&&i<2000;i++)rec.ch.push([new Float32Array(2048),new Float32Array(2048)]);}rec.ch.push(c);rec.pk=Math.max(rec.pk,m);if(rec.ch.length===Math.round(ctx.sampleRate*7/2048)&&rec.pk<.002)say('到现在几乎没有收到吉他声。正在听的是：'+inNm,1);}};
    ctx.createMediaStreamSource(s).connect(w);w.connect(ctx.destination);inN=w;$('lev').hidden=false;const th=await devs();if(auto&&!id&&th&&th.deviceId!==inId)return guitarIn(th.deviceId,false);if(id){cfg.gid=id;saveCfg();}
  }catch(e){$('gS').textContent='';$('gH').textContent=e.name==='NotAllowedError'?'没有拿到麦克风权限。请点 Chrome 地址栏左侧的图标，允许麦克风；再到“系统设置 → 隐私与安全性 → 麦克风”里打开 Chrome。':'打不开声音输入（'+(e.name||'未知原因')+'）。请检查连接后再试。';if(live())devs();}}
async function devs(){const L=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'),th=L.find(d=>/THR/i.test(d.label));$('gD').replaceChildren(...L.map(d=>new Option(d.label||'声音输入',d.deviceId,false,d.deviceId===inId)));$('gD').hidden=false;$('gB').hidden=live();const t=/THR/i.test(inNm);$('gS').textContent='正在听：'+inNm;
  $('gH').textContent=t?'录的是 THR10II 直接送来的声音，带着你调好的音色。':th?'现在听的不是 THR10II，可以在上面换过去。':'没找到 THR10II 的声音输入，现在用的是“'+inNm+'”。这样也能录：音箱开响一点，靠近 Mac，戴耳机听伴奏。想直接录音箱，请关掉音箱等 6 秒再打开，USB 线直接插 Mac，接好后这里会自动更新。';return th;}
navigator.mediaDevices?.addEventListener('devicechange',async()=>{if(!inS||rec)return;const had=[...$('gD').options].some(o=>/THR/i.test(o.text)),th=await devs();if(th&&!had&&th.deviceId!==inId)guitarIn(th.deviceId,false);});
$('gB').onclick=()=>guitarIn();$('gD').onchange=()=>guitarIn($('gD').value,false);
/* ── 改谱 ── */
const gsz=()=>S.mel.some(n=>Math.abs(n.t*2%1)>.01||Math.abs(n.d*2%1)>.01)?.25:.5;
function snap(){hist.push(JSON.stringify({mel:S.mel,ch:S.ch,bars:S.bars,bpm:S.bpm,bpb:S.bpb,off:S.off,part:S.part}));if(hist.length>80)hist.shift();}
function undo(){const h=hist.pop();if(!h)return;Object.assign(S,JSON.parse(h));sel=null;pos=Math.min(pos,S.bars-1);done();}
function done(){save();ui();}
function tidy(){S.mel.sort((a,b)=>a.t-b.t);S.mel.forEach((n,i)=>{const x=S.mel[i+1],e=x?x.t:S.bars*S.bpb;n.d=Math.max(.25,Math.min(n.d,e-n.t));});S.mel=S.mel.filter((n,i)=>!S.mel[i+1]||S.mel[i+1].t-n.t>.01);S.ch.sort((a,b)=>a.b-b.b);}
function edUi(){$('edit').hidden=!editing;$('edB').setAttribute('aria-pressed',editing);if(!editing)return;const n=sel&&sel.i!=null,c=sel&&sel.b!=null;$('nTools').hidden=!n;$('cTools').hidden=!c;$('undo').disabled=!hist.length;
  $('selT').textContent=n?'选中了一个音，也可以用方向键':c?`第 ${Math.floor(sel.b/S.bpb)+1} 小节`:'点一个音来改，点空白处加一个音，点谱子上方改和弦';if(c&&document.activeElement!==$('cIn'))$('cIn').value=S.ch.find(x=>x.b===sel.b)?.n||'';
  $('bpm').value=+S.bpm.toFixed(2);$('bpb').value=S.bpb;$('bo').hidden=!S.raw;$('ptL').hidden=!S.parts;if(S.parts)$('pt').replaceChildren(...S.parts.map((p,i)=>new Option(p,i,false,i===S.part)));$('bw').textContent=S.raw?'改这里会按新的节拍重新写一遍谱，手改过的地方会没掉，可以撤销。':'';if(S.takes.some(t=>t.kind==='audio'))$('bw').textContent+='已经录的吉他是按原来的速度录的，改了速度就对不上。';}
$('sheet').onclick=e=>{if(rec||!view)return;const h=view.hit(e);if(!editing){seek(h.B);return;}
  if(h.chord){const H=S.bpb%2?S.bpb:S.bpb/2,b=Math.floor(h.b/H+1e-6)*H,x=S.ch.filter(c=>Math.floor(c.b/S.bpb)===h.B&&Math.abs(c.b-h.b)<1)[0];sel={b:x?x.b:b};pos=h.B;sheet();edUi();$('cIn').focus();$('cIn').select();return;}
  if(h.i>=0)sel={i:h.i};else{const g=gsz(),t=Math.floor(h.b/g+.35)*g,i=S.mel.findIndex(n=>Math.abs(n.t-t)<.01);if(i>=0)sel={i};else{snap();const under=S.mel.find(n=>n.t<t&&n.t+n.d>t+.01);if(under)under.d=t-under.t;const nx=S.mel.find(n=>n.t>t),n={t,d:Math.min(1,(nx?nx.t:S.bars*S.bpb)-t),p:Math.max(36,Math.min(96,C.unspell(h.step,kf)))};S.mel.push(n);tidy();sel={i:S.mel.indexOf(n)};peep(n.p);done();return;}}
  pos=h.B;peep(S.mel[sel.i].p);sheet();edUi();};
function peep(p){audioOn().then(()=>piano(ctx,mon(),p,75,ctx.currentTime,.5)).catch(()=>{});}
function edit(k){if(k==='more'||k==='less'){snap();S.bars=Math.max(1,S.bars+(k==='more'?4:-4));S.mel=S.mel.filter(n=>n.t<S.bars*S.bpb-.01);S.ch=S.ch.filter(c=>c.b<S.bars*S.bpb);sel=null;pos=Math.min(pos,S.bars-1);tidy();done();return;}
  const n=sel&&S.mel[sel.i];if(!n)return;const g=gsz();snap();if(k==='up')n.p=Math.min(108,n.p+1);if(k==='dn')n.p=Math.max(21,n.p-1);if(k==='lo'||k==='sh'){const V=[.25,.5,.75,1,1.5,2,3,4,6,8],i=V.findIndex(v=>v>=n.d-.01);n.d=V[Math.max(0,Math.min(V.length-1,i+(k==='lo'?1:-1)))];}
  if(k==='lf'||k==='rt'){const i=sel.i,t=n.t+(k==='rt'?g:-g),a=S.mel[i-1],b=S.mel[i+1];if(t<0||t>=S.bars*S.bpb||a&&t<=a.t||b&&t>=b.t){hist.pop();return;}n.t=t;}
  if(k==='del'){S.mel.splice(sel.i,1);sel=null;}tidy();if(sel)sel.i=S.mel.indexOf(n);if(k==='up'||k==='dn')peep(n.p);done();}
document.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>edit(b.dataset.e));$('undo').onclick=undo;$('edB').onclick=()=>{editing=!editing;sel=null;if(run)stop();sheet();edUi();};
$('cIn').onchange=()=>{const v=$('cIn').value.trim(),c=C.chord(v);if(v&&!c){$('selT').textContent='认不出“'+v+'”，可以写成 C、Am、G7、F♯m 这样';return;}if(!sel||sel.b==null)return;snap();S.ch=S.ch.filter(x=>x.b!==sel.b);if(c)S.ch.push({b:sel.b,n:c.name});tidy();done();};
$('csB').onclick=()=>{const L=$('cs').value.trim().split(/[\s|]+/).filter(Boolean).map(x=>x.split(/[,，]/)),bad=L.flat().filter(x=>!C.chord(x)&&x!=='-');if(!L.length)return;if(bad.length){$('selT').textContent='认不出：'+bad.join('、');return;}snap();const a=pos|0;if(a+L.length>S.bars)S.bars=a+L.length;const z=(a+L.length)*S.bpb;
  const keep=S.ch.filter(c=>c.b<=z).pop();S.ch=S.ch.filter(c=>c.b<a*S.bpb||c.b>=z);if(keep&&keep.b>=a*S.bpb&&keep.b<z&&!S.ch.some(c=>c.b===z)&&z<S.bars*S.bpb)S.ch.push({b:z,n:keep.n});L.forEach((x,i)=>x.forEach((n,k)=>n!=='-'&&S.ch.push({b:(a+i)*S.bpb+Math.round(k*S.bpb/x.length),n:C.chord(n).name})));tidy();pos=Math.min(S.bars-1,a+L.length);done();$('selT').textContent='填好了。光标已经移到后面，可以接着填';};
function redraft(o){snap();Object.assign(S,o);if(S.raw){while(S.off>.02)S.off-=S.bpb*60/S.bpm;while(S.off<=-S.bpb*60/S.bpm+.02)S.off+=S.bpb*60/S.bpm;if(S.off>.02)S.off-=S.bpb*60/S.bpm;Object.assign(S,C.draft(S.raw,{bpm:S.bpm,off:S.off,bpb:S.bpb,part:S.parts?S.part:null,dur:S.dur}));}else if(o.bpb){S.ch=S.ch.filter(c=>c.b<S.bars*S.bpb);S.mel=S.mel.filter(n=>n.t<S.bars*S.bpb);tidy();}sel=null;pos=Math.min(pos,S.bars-1);done();again();}
document.querySelectorAll('[data-b]').forEach(b=>{if(b.tagName!=='BUTTON')return;b.onclick=()=>{const k=b.dataset.b,q=60/S.bpm;redraft(k==='half'?{bpm:S.bpm/2}:k==='dbl'?{bpm:S.bpm*2}:{off:S.off+(k==='one'?q:q/2)});};});
$('bpm').onchange=()=>{const v=+$('bpm').value;if(v>=30&&v<=260)redraft({bpm:v});else $('bpm').value=S.bpm;};$('bpb').onchange=()=>redraft({bpb:+$('bpb').value});$('pt').onchange=()=>redraft({part:+$('pt').value});
/* ── 加歌、扒谱 ── */
let W=null;
function job(m,pct,sy){return new Promise((y,n)=>{if(!W)W=new Worker('worker.js');const w=W;w.onmessage=({data:d})=>{if(d.pct!=null)pct&&pct(d.pct);else if(d.say)sy&&sy(d.say);else if(d.err)n(Error(d.err));else y(d.ok);};w.onerror=e=>{W=null;n(Error(e.message||'后台线程出错'));};w.postMessage(m,(m.ch||[m.x]).map(a=>a.buffer));});}
function cancelJob(){if(W){W.terminate();W=null;}}
const show=(a)=>{$('dM').hidden=a;$('dP').hidden=!a;};
$('add').onclick=()=>{stop();show(false);$('dE').textContent='';$('dlg').showModal();};$('dX').onclick=()=>$('dlg').close();$('dlg').onclose=()=>{if(!$('dP').hidden){jobNo++;cancelJob();}$('fl').value='';};
let jobNo=0;
async function put(s,puts={}){songs.push(s);S=s;await save(puts);$('dP').hidden=true;$('dlg').close();await open(s.id);}

$('nB').onclick=()=>put(blank({name:fresh_('空白谱')})).then(()=>{editing=true;edUi();$('cs').focus();});$('nF').onclick=()=>put(blank({name:fresh_('即兴'),bars:0,bpm:100}));
function fresh_(b){let n=b,i=2;while(songs.some(s=>s.name===n))n=b+' '+i++;return n;}
$('nD').onclick=async()=>{const s=S;if(s.id==='demo')return;songs=songs.filter(x=>x!==s);await tx('readwrite',a=>a.delete(s.id));$('dlg').close();await open(songs[0].id);toast('删掉了《'+s.name+'》',()=>{songs.push(s);S=s;save();open(s.id);});};
$('fl').onchange=async()=>{const f=$('fl').files[0];if(!f)return;const my=++jobNo;$('dE').textContent='';show(true);$('dG').removeAttribute('value');$('dS').textContent='读文件…';const name=fresh_(f.name.replace(/\.[^.]+$/,'').slice(0,60)||'新的歌');
  try{const ab=await f.arrayBuffer(),u=new Uint8Array(ab,0,Math.min(4,ab.byteLength));if(String.fromCharCode(...u)==='MThd'){await put(fromMidi(name,ab));return;}
    await audioOn().catch(()=>{});let a;try{a=await ctx.decodeAudioData(ab.slice(0));}catch(e){throw Error('这个文件打不开。QQ 音乐、网易云或 Apple Music 下载的加密文件不行，请换成 MP3、M4A、WAV 或 MIDI。');}
    if(a.duration<3)throw Error('这段太短了，至少要 3 秒。');if(a.duration>900)throw Error('太长了，请剪到 15 分钟以内。');
    const o=new OfflineAudioContext(1,Math.ceil(a.duration*22050),22050),b=o.createBufferSource();b.buffer=a;b.connect(o.destination);b.start();const x=(await o.startRendering()).getChannelData(0).slice();const t0=Date.now();
    const r=await job({job:'scribe',x},p=>{$('dG').value=p;const e=(Date.now()-t0)/1000;$('dS').textContent='正在听这首歌…'+(p>.06&&p<1?` 大约还要 ${Math.max(1,Math.ceil(e/p*(1-p)))} 秒`:'');},t=>$('dS').textContent=t);if(my!==jobNo)return;
    if(!r.raw.length)throw Error('没有听出音高。换一段旋律清楚的试试。');
    const s=blank({name,bpm:r.bpm,off:r.off,raw:r.raw,dur:r.dur,ref:true});Object.assign(s,C.draft(r.raw,{bpm:s.bpm,off:s.off,bpb:4,part:null,dur:r.dur}));
    await put(s,{['ref-'+s.id]:new Blob([ab],{type:f.type})});say('草稿写好了。先点“播放”，跟着原曲看小节线对不对；不对就点“改谱”里的“节拍对不上”。');
  }catch(e){if(my===jobNo){show(false);$('dE').textContent=e.message||'没能读出来。';$('fl').value='';}}};
function fromMidi(name,ab){const m=C.parseMidi(ab),bpm=m.tempos[0].bpm,q=60/bpm,part=C.guessPart(m.parts),bpb=m.sigs[0]?.len||4,ok=[2,3,4,6].includes(bpb)?bpb:4,raw=m.parts.flatMap((p,k)=>p.notes.map(n=>({s:n.t*q,e:(n.t+n.d)*q,p:n.p,a:n.v/127,k,...(p.ch===9?{dr:1}:{})})));if(part<0)throw Error('这个 MIDI 里没找到旋律。');
  const s=blank({name,bpm,bpb:ok,raw,ref:true,part,parts:m.parts.map((p,i)=>(p.name||'声部 '+(i+1))+(p.ch===9?'（鼓）':'')),dur:0});return Object.assign(s,C.draft(raw,{bpm,off:0,bpb:ok,part,dur:0}));}
// 把一遍钢琴写成谱：有小节线就对着它取整，没有就先听出节拍
function scoreFrom(t){const q=60/t.bpm,raw=C.pedal(t.notes,[]).map(n=>({s:n.t*q,e:(n.t+n.d)*q,p:n.p,a:n.v/127,k:0}));
  if(!free()){snap();const r=C.draft(raw.map(n=>({...n,s:n.s*t.bpm/S.bpm,e:n.e*t.bpm/S.bpm})),{bpm:S.bpm,off:0,bpb:S.bpb,part:0,dur:0});S.mel=r.mel.filter(n=>n.t<S.bars*S.bpb-.01);tidy();if(!S.ch.length)S.ch=r.ch.filter(c=>c.b<S.bars*S.bpb);editing=true;done();toast('旋律换成了你弹的',undo);return;}
  const end=Math.max(...raw.map(n=>n.e)),fps=86,env=new Float32Array(Math.ceil((end+1)*fps));for(const n of raw)for(let i=-3;i<=3;i++){const k=Math.round(n.s*fps)+i;if(k>=0&&k<env.length)env[k]+=(.4+n.a)*Math.exp(-i*i/3);}
  const T=C.tempo(env,fps),off=C.downbeat(raw,T.bpm,T.phase,4,end),D=C.draft(raw,{bpm:T.bpm,off,bpb:4,part:0,dur:end}),f=q*T.bpm/60;
  const s=blank({name:fresh_(S.name+'的谱'),bpm:T.bpm,off,raw,parts:['你弹的'],part:0,dur:end,...D,takes:S.takes.map(x=>x.kind==='midi'?{...x,id:uid(),bpm:T.bpm,a:(x.a*q-off)*T.bpm/60,z:(x.z*q-off)*T.bpm/60,notes:x.notes.map(n=>({...n,t:(n.t*q-off)*T.bpm/60,d:n.d*f})),ped:(x.ped||[]).map(([a,v])=>[(a*q-off)*T.bpm/60,v])}:null).filter(Boolean)});
  put(s).then(()=>say('按你弹的写了一份，原来的即兴也还在。节拍不对就点“改谱”。'));}
/* ── 导出 ── */
let xu=null;
$('xb').onclick=async()=>{if(rec||busy)return;stop();busy=true;$('xb').disabled=true;$('xo').hidden=true;const w=$('xw').value,fm=$('xf').value,T=t=>$('xs').textContent=t;try{await audioOn();T('正在合成…');
    const R=await plan(-99,'out');if(w==='g')R.piano=[];if(w==='p')R.guitar=[];if(!R.piano.length&&!R.guitar.length){T(w==='b'?'还没有录音，先录一遍。':'这一轨还没有录音。');return;}
    if(SMP.f.size<20&&R.piano.length){T('正在载入轻重音色…');for(let i=0;i<60&&(SMP.p.size<20||SMP.f.size<20);i++)await new Promise(y=>setTimeout(y,250));}
    const A=Math.min(...R.piano.map(n=>n.t),...R.guitar.map(s=>s.a)),Z=Math.max(...R.piano.map(n=>n.t+n.d),...R.guitar.map(s=>s.z)),sr=44100,o=new OfflineAudioContext(2,Math.ceil((Z-A+2.3)*sr),sr);R.from=A;const D=desk(o,o.destination);D.p.gain.value=S.vp/100;D.g.gain.value=S.vg/100;R.guitar.forEach(s=>s.a=Math.max(s.a,A));schedule(o,D,R,.25);
    const b=await o.startRendering(),ch=[b.getChannelData(0),b.getChannelData(1)];let pk=0;for(const c of ch)for(const v of c)pk=Math.max(pk,Math.abs(v));const k=Math.min(6,.89/(pk||1));for(const c of ch)for(let i=0;i<c.length;i++)c[i]*=k;
    const left=S.takes.filter(t=>t.on&&!same(t)&&(w==='b'||w===t.lane)).length,dur=b.duration;let bl;if(fm==='wav')bl=new Blob([C.wav(ch,sr)],{type:'audio/wav'});else bl=(await job({job:'mp3',ch:ch.map(c=>c.slice()),sr},p=>T('正在压成 MP3… '+Math.round(p*100)+'%'))).blob;
    if(xu)URL.revokeObjectURL(xu);xu=URL.createObjectURL(bl);$('xa').src=xu;$('xd').href=xu;$('xd').download=`${S.name}-${w==='b'?'合奏':w==='p'?'钢琴':'吉他'}-${stamp(Date.now())}.${fm}`.replace(/[\\/:*?"<>|]/g,'_');$('xo').hidden=false;T(`好了，${mmss(dur)}，${(bl.size/1048576).toFixed(1)} MB。`+(left?`有 ${left} 遍是按别的速度录的，没有放进来。`:''));
  }catch(e){T('没能导出：'+(e.message||e));}finally{busy=false;$('xb').disabled=false;}};
/* ── 按钮 ── */
function setSpd(v){const p=pos;if(run)stop();spd=v;if(![...$('spd').options].some(o=>Math.abs(o.value-v)<.001))$('spd').add(new Option(Math.round(v*100)+'%',v));$('spd').value=[...$('spd').options].find(o=>Math.abs(o.value-v)<.001).value;pos=p;lanes();}
$('rec').onclick=()=>rec?stop():record();$('play').onclick=()=>{if(run){stop();return;}say('');start().catch(e=>say(e.message,1));};$('home').onclick=()=>seek(0);$('spd').onchange=()=>setSpd(+$('spd').value);
$('songs').onchange=()=>open($('songs').value);$('ren').onclick=()=>{$('nm').value=S.name;$('nm').hidden=false;$('songs').hidden=$('ren').hidden=true;$('nm').focus();$('nm').select();};
$('nm').onblur=()=>{const v=$('nm').value.trim();$('nm').hidden=true;$('songs').hidden=$('ren').hidden=false;if(v&&v!==S.name){S.name=v;save();ui();}};$('nm').onkeydown=e=>{if(e.key==='Enter')$('nm').blur();if(e.key==='Escape'){$('nm').value=S.name;$('nm').blur();}};
document.querySelectorAll('#arm button').forEach(b=>b.onclick=()=>{cfg.arm=b.dataset.v;saveCfg();ui();});
for(const[k,i]of[['click','oC'],['mel','oM'],['chd','oG'],['ref','oR'],['mon','mon']])$(i).onchange=()=>{cfg[k]=$(i).checked;saveCfg();if(k!=='mon')again();};
for(const[k,i]of[['vp','p'],['vg','g']])$(k).oninput=()=>{S[k]=+$(k).value;if(run)run.D[i].gain.value=S[k]/100;clearTimeout($(k).t);$(k).t=setTimeout(save,400);};
$('cap').onchange=()=>{S.capo=+$('cap').value;save();paper();again();};
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(S){if(!free())sheet();draw();}},150);});
addEventListener('beforeunload',e=>{if(rec||fresh.size)e.preventDefault();});
/* ── 开始 ── */
(async()=>{let okDb=false;try{songs=(await tx('readonly',a=>a.getAll()))||[];okDb=true;}catch(e){say('这个窗口存不了东西（可能是无痕模式），录音关掉就没了，记得导出。',1);}
  if(!songs.some(s=>s.id==='demo'))songs.unshift(demo());songs.sort((a,b)=>(a.id==='demo')-(b.id==='demo')||b.at-a.at);await open(songs.some(s=>s.id===cfg.song)?cfg.song:songs[0].id);
  // 清掉已经删除的歌和录音留下的大块数据
  if(okDb)try{const keep=new Set(songs.flatMap(s=>['ref-'+s.id,...s.takes.map(t=>t.id)]));await tx('readwrite',(a,b)=>{const r=b.getAllKeys();r.onsuccess=()=>r.result.forEach(k=>keep.has(k)||b.delete(k));return r;});}catch(e){}
  try{if((await navigator.permissions.query({name:'midi'})).state==='granted')pianoIn();}catch(e){}
})();
