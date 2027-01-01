// ---- 听：找到每次拨弦，再分两次辨认（先快后准） ----
class Ear{
 constructor(sr,floor){this.sr=sr;this.floor=floor;this.h=[];this.on=-1;this.st=2;this.id=0;}
 // x：最近的声音；t：现在的秒数。返回 null 或 {id,t,y,c}
 push(x,t){const n=x.length,N=512;let s=0;for(let i=n-N;i<n;i++){const d=x[i]-x[i-1];s+=d*d;}const hf=Math.sqrt(s/N),l=rms(x,n-1024,n);this.level=l;
  while(this.h.length&&t-this.h[0][0]>.09)this.h.shift();
  const low=this.h.length?Math.min(...this.h.map(a=>a[1])):1;this.h.push([t,hf]);
  if(l>this.floor&&hf>low*1.6&&t-this.on>.11){this.on=t;this.st=0;this.id++;return null;}
  const d=t-this.on;
  if(this.st===0&&d>=.085||this.st===1&&d>=.165){const w=this.st?8192:4096;this.st++;return{id:this.id,t:this.on,y:yin(x,this.sr),c:chroma(x,this.sr,w)};}
  return null;}
}
function fit(c,p){let a=0,n=0;for(let i=0;i<12;i++){n+=c[i]*c[i];if(p.includes(i))a+=c[i];}return n?a/Math.sqrt(p.length*n):0;}
// ks：应弹的音（MIDI）；rivals：同一段里的其他和弦
function matches(r,ks,rivals=[]){const p=[...new Set(ks.map(k=>k%12))];
 if(p.length===1)return!!(r.y&&r.y.clear>.8&&(r.y.midi-ks[0])%12===0||r.c&&r.c[p[0]]>.5);
 if(!r.c)return false;const m=fit(r.c,p);return m>.72&&rivals.every(q=>fit(r.c,q)<=m+.01);}
