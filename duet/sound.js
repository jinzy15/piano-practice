/* 声音：播放和导出用同一套排程，导出的就是听到的 */
let ctx=null;const SMP={m:new Map(),p:new Map(),f:new Map()},GTR=new Map();let wantP=null,wantG=null;
const addJs=s=>new Promise((y,n)=>{const e=document.createElement('script');e.src=s;e.onload=y;e.onerror=()=>n(Error('load '+s));document.head.append(e);});
const unb=(s)=>{const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u.buffer;};
async function layer(src,to){await Promise.all(Object.keys(src).map(async k=>{try{const b=await ctx.decodeAudioData(unb(src[k])),d=b.getChannelData(0);let mx=0;for(let j=0;j<b.sampleRate*.6&&j<d.length;j++)mx=Math.max(mx,Math.abs(d[j]));let i=0;while(i<d.length&&Math.abs(d[i])<mx*.02)i++;to.set(+k,{b,o:Math.max(0,i/b.sampleRate-.002),g:Math.min(14,(.25/(mx||.25))**.85)});}catch(e){}}));}
async function audioOn(){if(!ctx)ctx=new AudioContext({latencyHint:'interactive'});if(ctx.state!=='running')await ctx.resume();
  if(!wantP)wantP=(async()=>{await addJs('../piano.js');await layer(window.PIANO,SMP.m);addJs('../piano2.js').then(()=>Promise.all([layer(window.PIANO_P,SMP.p),layer(window.PIANO_F,SMP.f)])).catch(()=>{});})().catch(e=>{wantP=null;throw Error('钢琴音色没有载入，请检查网络后再试。');});
  return wantP;}
// 示范和弦用吉他采样；载入不了就用钢琴音色代替
const guitarOn=()=>wantG||(wantG=(async()=>{try{const j=await(await fetch('../guitar/src/sounds.json')).json();await Promise.all(Object.keys(j).filter(k=>/^g_\d+$/.test(k)).map(async k=>GTR.set(+k.slice(2),await ctx.decodeAudioData(unb(j[k])))));}catch(e){}})());
const near=(M,p)=>{let k=null;for(const q of M.keys())if(k===null||Math.abs(q-p)<Math.abs(k-p))k=q;return k;};
// 一个钢琴音。dur 为空时一直响到调用 off
function piano(c,to,p,v,t,dur,all,skip=0){let S=v<46&&SMP.p.size>20?SMP.p:v>80&&SMP.f.size>20?SMP.f:SMP.m;if(p<34||p>98)S=SMP.m;const k=near(S,p);if(k===null)return null;const x=S.get(k),o=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),r=2**((p-k)/12);
  o.buffer=x.b;o.playbackRate.value=r;f.type='lowpass';f.frequency.value=2200+15000*(v/127)**1.1;g.gain.setValueAtTime(1.5*x.g*(.12+.88*(v/127)**1.6),t);o.connect(f).connect(g).connect(to);o.start(t,x.o+skip*r);
  const off=z=>{g.gain.setTargetAtTime(0,z,.11);o.stop(z+.8);};if(dur!=null)off(t+Math.max(.03,dur));if(all)all.push(o);return{off};}
function gtr(c,to,p,v,t,dur,all){if(!GTR.size)return piano(c,to,p,v*70,t,dur,all);const k=near(GTR,p),o=c.createBufferSource(),g=c.createGain();o.buffer=GTR.get(k);o.playbackRate.value=2**((p-k)/12);g.gain.setValueAtTime(v,t);g.gain.setTargetAtTime(0,t+dur,.05);o.connect(g).connect(to);o.start(t);o.stop(t+dur+.4);if(all)all.push(o);}
function tick_(c,to,t,hi,all){const o=c.createOscillator(),g=c.createGain();o.frequency.value=hi?1760:1175;g.gain.setValueAtTime(.22,t);g.gain.exponentialRampToValueAtTime(.001,t+.06);o.connect(g).connect(to);o.start(t);o.stop(t+.07);if(all)all.push(o);}
let IR=null;
function room(c){if(!IR||IR.sampleRate!==c.sampleRate){const n=c.sampleRate*1.7|0;IR=c.createBuffer(2,n,c.sampleRate);for(let k=0;k<2;k++){const d=IR.getChannelData(k);let y=0;for(let i=0;i<n;i++){y+=.35*((Math.random()*2-1)-y);d[i]=y*Math.exp(-i/n*6);}}}return IR;}
// 混音台：两条轨、陪练声、总限幅
function desk(c,to){const G=(v,d)=>{const g=c.createGain();g.gain.value=v;if(d)g.connect(d);return g;},pan=(x,d)=>{const p=c.createStereoPanner();p.pan.value=x;p.connect(d);return p;};
  const lim=c.createDynamicsCompressor();lim.threshold.value=-9;lim.ratio.value=5;lim.attack.value=.004;lim.release.value=.2;lim.connect(to);const out=G(1,lim),cv=c.createConvolver();cv.buffer=room(c);cv.connect(G(.2,out));
  const p=G(1,pan(-.16,out));p.connect(cv);const hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=55;hp.connect(pan(.16,out));const g=G(1,hp);
  return{out,p,g,guide:G(.55,out),click:G(1,to),ref:G(.5,out)};}
/* R：要放什么（秒，第 0 拍为 0）。at：R.from 对应的设备时刻 */
function schedule(c,D,R,at,all){const T=s=>at+s-R.from,now=at-.001;
  for(const n of R.piano){const t=T(n.t);if(t+n.d<at)continue;const late=Math.max(0,at-t);if(late>1.5)continue;piano(c,D.p,n.p,n.v,t+late,n.d-late,all,late);}
  for(const s of R.guitar){const a=Math.max(s.a,R.from),z=s.z;if(z<=a)continue;const o=c.createBufferSource(),g=c.createGain();o.buffer=s.buf;g.gain.setValueAtTime(0,T(a));g.gain.linearRampToValueAtTime(s.g,T(a)+.008);g.gain.setValueAtTime(s.g,Math.max(T(a)+.009,T(z)-.01));g.gain.linearRampToValueAtTime(0,T(z));o.connect(g).connect(D.g);o.start(T(a),Math.max(0,a-s.t0),z-a);all&&all.push(o);}
  for(const n of R.guide){const t=T(n.t);if(t<now)continue;n.k==='g'?gtr(c,D.guide,n.p,n.v,t,n.d,all):piano(c,D.guide,n.p,n.v,t,n.d,all);}
  for(const k of R.clicks){const t=T(k.t);if(t>now-R.pre)tick_(c,D.click,t,k.hi,all);}
  if(R.ref){const o=c.createBufferSource(),s=R.from-R.ref.t0;o.buffer=R.ref.buf;o.connect(D.ref);if(s<R.ref.buf.duration)o.start(s<0?at-s:at,Math.max(0,s));all&&all.push(o);}
}
