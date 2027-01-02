/* 合奏页的纯计算部分：不碰界面和声音设备，页面、后台线程和测试共用 */
(function(G){
'use strict';
const mod=(a,n)=>((a%n)+n)%n;

/* ── 和弦 ── */
const Q={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],m7:[0,3,7,10],maj7:[0,4,7,11],sus4:[0,5,7],sus2:[0,2,7],'5':[0,7],dim:[0,3,6],aug:[0,4,8],'6':[0,4,7,9],m6:[0,3,7,9],add9:[0,2,4,7],'9':[0,2,4,7,10],m7b5:[0,3,6,10],'7sus4':[0,5,7,10],dim7:[0,3,6,9]};
const LET={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
// 认出 “Am7”“F♯m”“C/G” 这类写法；认不出返回 null
function chord(s){
  const m=String(s||'').trim().replace(/♯/g,'#').replace(/♭/g,'b').match(/^([A-Ga-g])([#b]?)([^/]*)(?:\/([A-Ga-g])([#b]?))?$/);if(!m)return null;
  let q=m[3].trim();
  if(/^(M7|Maj7|△7?|major7)$/.test(q))q='maj7';else if(/^(min7|-7)$/.test(q))q='m7';else if(/^(min|-|minor)$/.test(q))q='m';else if(/^(M|maj|major)$/.test(q))q='';else if(q==='sus')q='sus4';else if(q==='°'||q==='o')q='dim';else if(q==='+')q='aug';else if(q==='ø')q='m7b5';
  if(!Q[q])return null;
  const pc=(a,b)=>mod(LET[a.toUpperCase()]+(b==='#'?1:b==='b'?-1:0),12),root=pc(m[1],m[2]),bass=m[4]?pc(m[4],m[5]):root;
  const nm=m[1].toUpperCase()+m[2].replace('#','♯').replace('b','♭')+q+(m[4]?'/'+m[4].toUpperCase()+m[5].replace('#','♯').replace('b','♭'):'');
  return{root,q,bass,pcs:Q[q].map(x=>(x+root)%12),name:nm};
}
const SH=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'],FL=['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
const MIX=['C','C♯','D','E♭','E','F','F♯','G','G♯','A','B♭','B'];
const pcName=(pc,f=0)=>(f>1?SH:f<0?FL:MIX)[mod(pc,12)];
function shiftChord(name,n,f){const c=chord(name);if(!c)return name;return pcName(c.root+n,f)+c.q+(c.bass!==c.root?'/'+pcName(c.bass+n,f):'');}

/* ── 吉他按法：从第 6 弦到第 1 弦，x 是不弹 ── */
const OPEN=[40,45,50,55,59,64];
const SHP={C:'x32010',A:'x02220',G:'320003',E:'022100',D:'xx0232',Am:'x02210',Em:'022000',Dm:'xx0231',F:'133211',Bm:'x24432',B7:'x21202',G7:'320001',C7:'x32310',D7:'xx0212',A7:'x02020',E7:'020100',Am7:'x02010',Em7:'020000',Dm7:'xx0211',Cmaj7:'x32000',Fmaj7:'xx3210',Gmaj7:'320002',Amaj7:'x02120',Dmaj7:'xx0222',Dsus4:'xx0233',Asus4:'x02230',Esus4:'022200',Gsus4:'330013',Csus4:'x33011',Dsus2:'xx0230',Asus2:'x02200',A5:'x022xx',E5:'022xxx',D5:'xx023x',Cadd9:'x32030',Gadd9:'3x0203',Dadd9:'x54230',C6:'x32210',G6:'320000',A6:'x02222',D6:'xx0202',E6:'022120',Am6:'x02212',Em6:'022020',Dm6:'xx0201',E9:'020102',A9:'x02423'};
const EF={'':'022100',m:'022000','7':'020100',m7:'020000',maj7:'0x110x',sus4:'022200','5':'022xxx','7sus4':'020200',aug:'0x2110',m6:'022020','6':'022120'};
const AF={'':'x02220',m:'x02210','7':'x02020',m7:'x02010',maj7:'x02120',sus4:'x02230',sus2:'x02200','5':'x022xx',dim:'x0121x',m7b5:'x0101x','7sus4':'x02030',add9:'x02420','9':'x02423',dim7:'x01212','6':'x02222',m6:'x02212'};
// 返回 {f:[6 个品位或 -1], barre:是否要横按}
function shape(name){
  const c=chord(name);if(!c)return null;
  const P=s=>[...s].map(x=>x==='x'?-1:+x),k=MIX[c.root]+c.q;
  if(SHP[k])return{f:P(SHP[k]),barre:k==='F'||k==='Bm'};
  const e=mod(c.root-4,12),a=mod(c.root-9,12),L=[];
  if(EF[c.q])L.push([e,EF[c.q]]);if(AF[c.q])L.push([a,AF[c.q]]);
  if(!L.length)return null;L.sort((x,y)=>(x[0]||12)-(y[0]||12));const[n,s]=L[0];
  return{f:P(s).map(x=>x<0?-1:x+n),barre:n>0&&c.q!=='5'};
}
const shapeNotes=(name,capo=0)=>{const s=shape(capo?shiftChord(name,-capo):name);return s?s.f.map((x,i)=>x<0?0:OPEN[i]+x+capo).filter(x=>x):[];};
// 夹几品时横按最少
function bestCapo(names){let b=0,bs=1e9;for(let n=0;n<8;n++){const s=names.reduce((a,x)=>{const h=shape(shiftChord(x,-n));return a+(!h?1.5:h.barre?1:0);},0)+n*.08;if(s<bs-1e-9){bs=s;b=n;}}return b;}

/* ── 调号和谱面拼写 ── */
const KMAJ=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],KMIN=[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
// 返回升降号个数（升为正、降为负）
function keyOf(h){const s=h.reduce((a,b)=>a+b,0);if(!s)return 0;const mu=s/12;let best=-9,f=0;
  const cor=(K,r)=>{const km=K.reduce((a,b)=>a+b)/12;let a=0,b=0,c=0;for(let i=0;i<12;i++){const x=h[(i+r)%12]-mu,y=K[i]-km;a+=x*y;b+=x*x;c+=y*y;}return b?a/Math.sqrt(b*c):0;};
  for(let r=0;r<12;r++)for(const[K,o]of[[KMAJ,0],[KMIN,3]]){const v=cor(K,r);if(v>best){best=v;const maj=(r+o)%12;f=mod(maj*7+5,12)-5;}}
  return f;}
const ORD='FCGDAEB';
const keyAlt=(L,f)=>f>0?(ORD.indexOf(L)<f?1:0):f<0?(ORD.indexOf(L)>6+f?-1:0):0;
function spell(p,f){const pc=mod(p,12);let b=null,bs=9;'CDEFGAB'.split('').forEach((L,i)=>{const a=mod(pc-LET[L]+6,12)-6;if(Math.abs(a)>1)return;const s=a===keyAlt(L,f)?0:a===0?1:(f<0?a<0:a>0)?2:3;if(s<bs){bs=s;b={L,a,i};}});
  return{step:Math.floor((p-b.a)/12)*7-7+b.i,alt:b.a,key:keyAlt(b.L,f)};}
function unspell(step,f){const L='CDEFGAB'[mod(step,7)];return Math.floor(step/7)*12+12+LET[L]+keyAlt(L,f);}
// 一段时值拆成能写的音符
function pieces(t,d,bpb){const V=[4,3,2,1.5,1,.75,.5,.25],o=[];let g=0;
  while(d>.01&&g++<200){const r=bpb-mod(t,bpb),fr=mod(t,1);let m=Math.min(d,r);if(fr>.01&&m>1-fr+.01&&!(Math.abs(fr-.5)<.01&&m<=1.01))m=1-fr;const v=V.find(x=>x<=m+.01)||.25;o.push([t,v]);t+=v;d-=v;}
  return o;}

/* ── 从一堆音（秒）写出草稿：旋律 + 和弦 ── */
// raw: [{s,e,p,a,k?}] s/e 秒，a 强度 0–1；o: {bpm,off,bpb,part,dur}
function draft(raw,o){
  const sp=60/o.bpm,B=t=>(t-o.off)/sp,bpb=o.bpb,N=raw.filter(n=>!n.dr).map(n=>({b:B(n.s),e:B(n.e),p:n.p,a:n.a,k:n.k})).filter(n=>n.e>0);
  const end=Math.max(bpb,B(o.dur||0),...[N.reduce((m,n)=>Math.max(m,n.e),0)]),bars=Math.max(1,Math.ceil(end/bpb-.13));
  return{bars,ch:chords(N,bars*bpb,bpb),mel:melody(o.part==null?N:N.filter(n=>n.k===o.part),o.bpm,bars*bpb,o.part!=null)};
}
function beatChroma(N,len){const C=Array.from({length:len},()=>new Float64Array(12)),low=Array.from({length:len},()=>[]);
  for(const n of N)for(let b=Math.max(0,Math.floor(n.b+.06));b<len&&b<n.e-.06;b++){const ov=Math.min(n.e,b+1)-Math.max(n.b,b);if(ov<=.1)continue;const w=ov*n.a;C[b][mod(n.p,12)]+=w*(n.p>76?.6:1);if(n.p<55)low[b].push([n.p,w]);}
  low.forEach((l,b)=>{if(!l.length)return;const mx=Math.max(...l.map(x=>x[1])),q=l.filter(x=>x[1]>mx*.4).sort((x,y)=>x[0]-y[0])[0];C[b][mod(q[0],12)]+=q[1]*.9;});return C;}
const CT=[['',0],['m',0],['7',.045],['m7',.045],['maj7',.055],['sus4',.07]];
function chords(N,len,bpb){
  const C=beatChroma(N,len),S=[],H=new Array(12).fill(0);C.forEach(c=>c.forEach((v,k)=>H[k]+=v));const kf=keyOf(H),scale=new Set([0,2,4,5,7,9,11].map(x=>mod(x+kf*7,12)));for(const[q,c]of CT)for(let r=0;r<12;r++){const v=new Float64Array(12);Q[q].forEach((x,i)=>v[(x+r)%12]=i===0?1.15:i===3?.75:1);const n=Math.hypot(...v);S.push({n:pcName(r)+q,v:v.map(x=>x/n),c:c+.07*Q[q].filter(x=>!scale.has((x+r)%12)).length});}
  const M=S.length,half=bpb%2===0?bpb/2:0;let D=new Float64Array(M),bp=[];
  for(let b=0;b<len;b++){const n=Math.hypot(...C[b]),pos=b%bpb,cost=pos===0?.1:half&&pos===half?.28:.62,nd=new Float64Array(M),pb=new Int16Array(M);let g=0;for(let i=1;i<M;i++)if(D[i]>D[g])g=i;
    for(let i=0;i<M;i++){let e=0;if(n>1e-6)for(let k=0;k<12;k++)e+=S[i].v[k]*C[b][k]/n;const sw=b?D[g]-cost:0;const stay=D[i];pb[i]=stay>=sw?i:g;nd[i]=Math.max(stay,sw)+e-S[i].c;}
    D=nd;bp.push(pb);}
  let i=0;for(let k=1;k<M;k++)if(D[k]>D[i])i=k;const path=[];for(let b=len-1;b>=0;b--){path[b]=i;i=bp[b][i];}
  const out=[];let quiet=0;for(let b=0;b<len;b++){const em=Math.hypot(...C[b])<1e-6;quiet=em?quiet+1:0;const n=em&&(!out.length||quiet>=bpb)?'':S[path[b]].n;if(!out.length?n:n!==out[out.length-1].n&&n)out.push({b,n});}
  return out;
}
function melody(N,bpm,len,only){
  const g=bpm>=100?.5:.25,T=Math.round(len/g);if(!N.length)return[];
  if(!only){const o=[],L={};[...N].sort((a,b)=>a.b-b.b).forEach(n=>{const l=L[n.p];if(l&&n.b-l.e<.03*bpm/60&&n.a<l.a*1.15){l.e=Math.max(l.e,n.e);l.a=Math.max(l.a,n.a);}else o.push(L[n.p]={...n});});N=o;}
  const am=N.map(n=>n.a).sort((a,b)=>a-b),ref=am[Math.floor(am.length*.9)]||1,cand=Array.from({length:T},()=>[]);
  N.forEach((n,i)=>{n.q=Math.round(n.b/g);n.z=Math.max(n.q+1,Math.round(n.e/g));if(n.p<(only?36:54)||n.p>(only?100:90))return;for(let t=Math.max(0,n.q);t<Math.min(T,n.z);t++)cand[t].push(i);});
  const em=n=>Math.min(1.15,n.a/ref)+(only?.03:.016)*Math.max(-12,Math.min(20,n.p-64)),none=only?-.6:.5;
  let P=[{i:-1,s:0,f:null}];
  for(let t=0;t<T;t++){const best=P.reduce((a,b)=>b.s>a.s?b:a),L=[];const st=[-1,...cand[t]];
    for(const i of st){let b=null,bs=-1e9;for(const q of P){let c=0;if(q.i!==i){c=i<0||q.i<0?.12:.1+.022*Math.abs(N[i].p-N[q.i].p);if(i>=0&&N[i].q!==t)c+=.35;}if(q.s-c>bs){bs=q.s-c;b=q;}}
      L.push({i,s:bs+(i<0?none:em(N[i])),f:b});}
    P=L;}
  let q=P.reduce((a,b)=>b.s>a.s?b:a);const path=[];for(let t=T-1;t>=0;t--){path[t]=q.i;q=q.f;}
  const out=[];for(let t=0;t<T;t++){const i=path[t];if(i<0)continue;const l=out[out.length-1];if(l&&l.i===i&&Math.abs(l.t+l.d-t*g)<.01)l.d+=g;else out.push({i,t:t*g,d:g,p:N[i].p});}
  // 弹奏里的小空隙并进前一个音，谱子不会碎
  out.forEach((n,i)=>{const x=out[i+1];if(x){const gap=x.t-n.t-n.d;if(gap>.01&&gap<=.51&&n.d>=g)n.d+=gap;}delete n.i;});return out;
}

/* ── 听速度和重拍 ── */
// env：起音强弱，每秒 fps 个。返回 {bpm,phase(秒)}
function tempo(env,fps){
  const n=env.length,m=env.reduce((a,b)=>a+b,0)/n,x=env.map(v=>v-m);
  let best=null;const R=[];for(let bpm=55;bpm<=190;bpm*=1.01){const L=60/bpm*fps;let s=0;for(const[k,w]of[[1,1],[2,.5],[4,.35]]){const l=L*k,a=Math.floor(l),f=l-a;let c=0,e=0;for(let i=0;i+a+1<n;i++){c+=x[i]*(x[i+a]*(1-f)+x[i+a+1]*f);e+=x[i]*x[i];}s+=w*c/(e||1);}R.push([bpm,s*Math.exp(-.5*(Math.log2(bpm/108)/.75)**2)]);}
  R.sort((a,b)=>b[1]-a[1]);const at=t=>{const a=Math.floor(t);return a<0||a+1>=n?0:x[a]*(a+1-t)+x[a+1]*(t-a);};
  const comb=(bpm,ph)=>{const L=60/bpm*fps;let s=0,c=0;for(let t=ph;t<n;t+=L){s+=at(t)+.3*at(t+L/2);c++;}return s/c;};
  const c0=R[0][0],scan=(lo,hi,st)=>{for(let b=lo;b<=hi;b+=st){const L=60/b*fps;for(let ph=0;ph<L;ph+=1){const s=comb(b,ph);if(!best||s>best.s)best={s,bpm:b,ph};}}};
  scan(c0*.975,c0*1.025,Math.max(.02,c0*c0/60/(n/fps)*.12));
  // 再拿每一拍附近真正的起音做直线拟合，整首歌下来不会越走越偏
  let L=60/best.bpm*fps,ph=best.ph;for(const w of[5,3.5,2.5]){let W=0,X=0,Y=0,XX=0,XY=0;for(let k=0,t=ph;t<n-1;k++,t=ph+k*L){let m=-1,v=0;for(let i=Math.max(1,Math.ceil(t-w));i<=Math.min(n-2,t+w);i++)if(env[i]>v){v=env[i];m=i;}if(m<0)continue;const p=env[m-1],q=env[m+1],d=p+q-2*v,y=m+(d<0?Math.max(-.5,Math.min(.5,(p-q)/(2*d))):0);v=Math.sqrt(v);W+=v;X+=v*k;Y+=v*y;XX+=v*k*k;XY+=v*k*y;}
    const D=W*XX-X*X;if(!(D>1e-9))break;const sl=(W*XY-X*Y)/D;if(Math.abs(sl/L-1)>.02)break;L=sl;ph=(Y-sl*X)/W;}
  best={bpm:60*fps/L,ph};
  return{bpm:Math.round(best.bpm*1000)/1000,phase:best.ph/fps};
}
// 哪一拍是小节第一拍：低音和和声换得最多的那一拍
function downbeat(raw,bpm,phase,bpb,dur){const sp=60/bpm,N=raw.filter(n=>!n.dr).map(n=>({b:(n.s-phase)/sp,e:(n.e-phase)/sp,p:n.p,a:n.a})).filter(n=>n.b>-.5),len=Math.ceil((dur-phase)/sp)+1,C=beatChroma(N,len),s=new Float64Array(bpb);
  for(let b=1;b<len;b++){const x=C[b-1],y=C[b],a=Math.hypot(...x),c=Math.hypot(...y);if(a<1e-6&&c<1e-6)continue;let d=0;for(let k=0;k<12;k++)d+=x[k]*y[k];s[b%bpb]+=a*c?1-d/(a*c):.6;}
  for(const n of N)if(n.p<52){const b=Math.round(n.b);if(Math.abs(n.b-b)<.15&&b>=0)s[b%bpb]+=.12*n.a*Math.min(2,n.e-n.b);}
  let k=0;for(let i=1;i<bpb;i++)if(s[i]>s[k])k=i;let off=phase+k*sp;while(off>.02)off-=bpb*sp;return off;}

/* ── 录音取用：后录的盖住先录的，被盖的那段不响 ── */
// takes: 按录制先后 [{id,a,z}]（秒）→ [{id,a,z}]
function cover(takes){let out=[];for(const t of takes){const n=[];for(const s of out){if(s.z<=t.a||s.a>=t.z){n.push(s);continue;}if(s.a<t.a-.01)n.push({id:s.id,a:s.a,z:t.a});if(s.z>t.z+.01)n.push({id:s.id,a:t.z,z:s.z});}n.push({id:t.id,a:t.a,z:t.z});out=n;}return out.sort((x,y)=>x.a-y.a);}
// 踏板：踩着时松开的键继续响
function pedal(notes,ped){if(!ped||!ped.length)return notes.map(n=>({...n}));const P=[...ped].sort((a,b)=>a[0]-b[0]),S=[...notes].sort((a,b)=>a.t-b.t);
  return S.map(n=>{const e=n.t+n.d;let dn=false;for(const[t,v]of P){if(t>e)break;dn=v>=64;}if(!dn)return{...n};const up=P.find(([t,v])=>t>e&&v<64),nx=S.find(m=>m.p===n.p&&m.t>n.t+.001);let z=up?up[0]:e+4;if(nx)z=Math.min(z,nx.t);return{...n,d:Math.max(n.d,z-n.t)};});}

/* ── 文件 ── */
function parseMidi(buf){
  const u=new Uint8Array(buf);let i=0;
  const str=n=>{let s='';while(n--)s+=String.fromCharCode(u[i++]);return s;},num=n=>{let v=0;while(n--)v=v*256+u[i++];return v;};
  const vlq=()=>{let v=0,c,k=0;do{c=u[i++];v=v*128+(c&127);}while(c&128&&++k<4);return v;};
  if(str(4)!=='MThd')throw Error('这不是标准 MIDI 文件');
  const hl=num(4);num(2);const nt=num(2),div=num(2);i=8+hl;if(div&0x8000||!div)throw Error('这个 MIDI 用的时间格式暂不支持');
  const parts=new Map(),tempos=[],sigs=[];
  for(let k=0;k<nt&&i<u.length;){const id=str(4),len=num(4),stop=Math.min(i+len,u.length);if(id!=='MTrk'){i=stop;continue;}
    let tick=0,st=0,name='';const open={};
    while(i<stop){tick+=vlq();let c=u[i];if(c&128){i++;if(c<0xf0)st=c;}else c=st;
      if(c===0xff){const ty=u[i++],n=vlq(),e=i+n;if(ty===0x51&&n>=3)tempos.push({t:tick/div,bpm:6e7/num(3)});else if(ty===0x58&&n>=2)sigs.push({t:tick/div,len:u[i]*4/2**u[i+1]});else if(ty===3&&!name)name=new TextDecoder().decode(u.subarray(i,e)).trim();i=e;if(ty===0x2f)break;}
      else if(c===0xf0||c===0xf7){const n=vlq();i+=n;}else if(c<0x80)throw Error('文件内容损坏');
      else{const hi=c>>4,ch=c&15,a=u[i++],v=hi===12||hi===13?0:u[i++];if(hi===9||hi===8){const key=ch*128+a,q=open[key]||(open[key]=[]);if(hi===9&&v)q.push([tick,v]);else if(q.length){const[s,w]=q.shift(),pk=k+'-'+ch;if(!parts.has(pk))parts.set(pk,{name:'',ch,notes:[],track:k});parts.get(pk).notes.push({t:s/div,d:Math.max(.05,(tick-s)/div),p:a,v:w});}}}}
    for(const p of parts.values())if(p.track===k)p.name=name;i=stop;k++;}
  const ps=[...parts.values()];if(!ps.length)throw Error('文件里没有音符');
  tempos.sort((a,b)=>a.t-b.t);sigs.sort((a,b)=>a.t-b.t);if(!tempos.length||tempos[0].t>0)tempos.unshift({t:0,bpm:120});
  return{parts:ps,tempos,sigs};
}
// 猜哪个声部是主旋律
function guessPart(ps){let b=-1,bs=-1e9;ps.forEach((p,i)=>{if(p.ch===9||p.notes.length<4)return;const S=[...p.notes].sort((a,c)=>a.t-c.t),avg=S.reduce((s,n)=>s+n.p,0)/S.length;let ov=0;for(let k=1;k<S.length;k++)if(S[k].t<S[k-1].t+S[k-1].d-.1)ov++;
  let s=-2.5*ov/S.length-Math.abs(avg-71)/14+Math.min(1,S.length/80);if(/melod|vocal|voice|sing|lead|旋律|主唱|人声|右手|right/i.test(p.name))s+=2;if(/bass|drum|贝斯|鼓|左手|left/i.test(p.name))s-=3;if(s>bs){bs=s;b=i;}});return b;}
function writeMidi(notes,ped,bpm){const D=480,E=[];for(const n of notes){const a=Math.max(0,Math.round(n.t*D)),z=Math.max(a+1,Math.round((n.t+n.d)*D));E.push([a,1,[0x90,n.p,n.v]],[z,0,[0x80,n.p,0]]);}for(const[t,v]of ped||[])E.push([Math.max(0,Math.round(t*D)),2,[0xb0,64,v]]);E.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const vl=n=>{const o=[n&127];while(n>>=7)o.unshift(n&127|128);return o;},us=Math.round(6e7/bpm),T=[0,0xff,0x51,3,us>>16&255,us>>8&255,us&255];let l=0;for(const[t,,d]of E){T.push(...vl(t-l),...d);l=t;}T.push(0,0xff,0x2f,0);
  const be=(n,k)=>{const o=[];while(k--)o.push(n>>>8*k&255);return o;};return new Uint8Array([0x4d,0x54,0x68,0x64,...be(6,4),...be(0,2),...be(1,2),...be(D,2),0x4d,0x54,0x72,0x6b,...be(T.length,4),...T]);}
function wav(ch,sr,bits=24){const n=ch[0].length,k=ch.length,by=bits/8,b=new DataView(new ArrayBuffer(44+n*k*by)),w=(o,t)=>[...t].forEach((c,i)=>b.setUint8(o+i,c.charCodeAt(0)));
  w(0,'RIFF');b.setUint32(4,36+n*k*by,true);w(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,k,true);b.setUint32(24,sr,true);b.setUint32(28,sr*k*by,true);b.setUint16(32,k*by,true);b.setUint16(34,bits,true);w(36,'data');b.setUint32(40,n*k*by,true);
  let o=44;for(let i=0;i<n;i++)for(let c=0;c<k;c++){const v=Math.max(-1,Math.min(1,ch[c][i]));if(bits===24){const x=Math.round(v*8388607);b.setUint16(o,x&65535,true);b.setInt8(o+2,x>>16);}else b.setInt16(o,Math.round(v*32767),true);o+=by;}return b.buffer;}

/* ── 放慢不变调（WSOLA） ── */
function stretch(ch,sr,rate){const W=Math.round(sr*.06)&~1,H=W/2,S=Math.round(sr*.012),n=ch[0].length,N=Math.floor(n/rate),out=ch.map(()=>new Float32Array(N+W)),win=new Float32Array(W);for(let i=0;i<W;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/W);
  const x=ch[0];let prev=-1;for(let o=0;o<N;o+=H){const want=Math.max(0,Math.round((o+H)*rate-H));let p=want;if(prev>=0){const nat=prev+H;let b=-1e9;for(let d=-S;d<=S;d+=4){const q=want+d;if(q<0||q+W>=n||nat+W>=n)continue;let s=0;for(let i=0;i<H;i+=8)s+=x[q+i]*x[nat+i];if(s>b){b=s;p=q;}}}
    for(let c=0;c<ch.length;c++)for(let i=0;i<W;i++)out[c][o+i]+=(ch[c][p+i]||0)*win[i];prev=p;}
  return out.map(a=>a.subarray(0,N));}

G.Core={mod,chord,pcName,shiftChord,shape,shapeNotes,bestCapo,keyOf,keyAlt,spell,unspell,pieces,draft,tempo,downbeat,cover,pedal,parseMidi,guessPart,writeMidi,wav,stretch,OPEN};
if(typeof module!=='undefined')module.exports=G.Core;
})(typeof self!=='undefined'?self:globalThis);
