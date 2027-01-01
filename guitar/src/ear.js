// ---- 听：找到每次拨弦，再分两次辨认（先快后准） ----
class Ear{
 constructor(sr,floor){this.sr=sr;this.floor=floor;this.h=[];this.on=-1;this.st=2;this.id=0;this.nf=null;}
 spec(x){const N=2048,re=new Float64Array(N),im=new Float64Array(N),o=x.length-N/2;for(let i=0;i<N/2;i++)re[i]=x[o+i]*(0.5-0.5*Math.cos(4*Math.PI*i/N));fft(re,im);const a=Math.ceil(70*N/this.sr),b=Math.floor(4000*N/this.sr),m=new Float32Array(b-a);for(let k=a;k<b;k++)m[k-a]=Math.hypot(re[k],im[k]);return m;}
 // x：最近的声音；t：现在的秒数。拨弦 = 频谱里突然多出一块，持续的杂音不算
 push(x,t){const n=x.length,m=this.spec(x),l=rms(x,n-1024,n);this.level=l;
  while(this.h.length&&t-this.h[0][0]>.085)this.h.shift();
  let up=0,old=0;for(let k=0;k<m.length;k++){let q=0;for(const[,p]of this.h)q=Math.max(q,p[k]);up+=Math.max(0,m[k]-q);old+=q;}
  const full=this.h.length>3;this.h.push([t,m]);
  // nf：平时杂音的起伏，慢慢跟着变
  if(full){if(this.nf===null)this.nf=up;else if(up<this.nf*3)this.nf+=.02*(up-this.nf);}
  if(full&&up>this.nf*4+.0008&&up>old*.22&&t-this.on>.11&&l>.0006){this.on=t;this.st=0;this.id++;this.pre=x.slice(0,n-Math.round(this.sr*.03));return null;}
  const d=t-this.on;
  if(this.st===0&&d>=.085||this.st===1&&d>=.165){const w=this.st?8192:4096;this.st++;const y=yin(x,this.sr),r={id:this.id,t:this.on,y,c:chroma(x,this.sr,w),last:this.st===2};if(r.last)r.m=this.note(x,y);return r;}
  return null;}
 // 这一下弹的是哪个音：先扣掉余音和杂音，再和波形周期互相印证；拿不准就返回 null
 note(x,y){let a=activ(x,this.sr,8192,this.pre);if(!a||a.left<.12)a=activ(x,this.sr,8192);if(!a)return null;let b=LO,s=0;for(let m=LO;m<=HI;m++){s+=a[m];if(a[m]>a[b])b=m;}
  if(y&&y.clear>.8&&a[y.midi]>.6*a[b])return y.midi;return a[b]>.3*s?b:null;}
}
function fit(c,p){let a=0,n=0;for(let i=0;i<12;i++){n+=c[i]*c[i];if(p.includes(i))a+=c[i];}return n?a/Math.sqrt(p.length*n):0;}
// ks：应弹的音（MIDI）；rivals：同一段里的其他和弦
function matches(r,ks,rivals=[]){const p=[...new Set(ks.map(k=>k%12))];
 if(p.length===1)return!!(r.m&&r.m%12===p[0]||r.y&&r.y.clear>.8&&(r.y.midi-ks[0])%12===0||r.c&&r.c[p[0]]>.5);
 if(!r.c)return false;const m=fit(r.c,p);return m>.72&&rivals.every(q=>fit(r.c,q)<=m+.01);}
