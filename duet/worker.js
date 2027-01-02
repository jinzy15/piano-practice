// 后台线程：扒谱、放慢、压 MP3。全部在本机计算
importScripts('core.js');
// 识谱模型的运行库默认在网页里跑，这里补上它要读的几个值
self.window=self;self.devicePixelRatio=1;self.screen={width:1920,height:1080};
addEventListener('unhandledrejection',e=>postMessage({err:String(e.reason&&e.reason.message||e.reason)}));
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
  for(let L=2;L<=n;L<<=1){const h=L>>1,w=-2*Math.PI/L;for(let k=0;k<h;k++){const C=Math.cos(w*k),S=Math.sin(w*k);for(let a=k;a<n;a+=L){const b=a+h,r=re[b]*C-im[b]*S,m=re[b]*S+im[b]*C;re[b]=re[a]-r;im[b]=im[a]-m;re[a]+=r;im[a]+=m;}}}}
// 起音强弱：各频段突然变响的总量，每秒 86.13 个
function flux(x){const N=1024,H=256,n=Math.max(0,Math.floor((x.length-N)/H)),env=new Float32Array(n),w=new Float32Array(N);for(let i=0;i<N;i++)w[i]=.5-.5*Math.cos(2*Math.PI*i/N);let pv=null;
  for(let j=0;j<n;j++){const re=new Float64Array(N),im=new Float64Array(N);for(let i=0;i<N;i++)re[i]=x[j*H+i]*w[i];fft(re,im);const m=new Float32Array(40);for(let k=1;k<400;k++)m[Math.min(39,Math.floor(Math.log2(k)*4.6))]+=Math.hypot(re[k],im[k]);for(let k=0;k<40;k++)m[k]=Math.log(1+20*m[k]/N*8);
    if(pv)for(let k=0;k<40;k++)env[j]+=Math.max(0,m[k]-pv[k]);pv=m;}
  // 减去附近的平均值，只留突起
  const o=new Float32Array(n);for(let j=0;j<n;j++){let s=0,c=0;for(let i=Math.max(0,j-20);i<Math.min(n,j+21);i++){s+=env[i];c++;}o[j]=Math.max(0,env[j]-s/c);}return o;}
const J={
  async scribe({x}){const say=t=>postMessage({say:t});say('载入识谱模型…');if(!self.Pitch)importScripts('vendor/pitch.js');
    const raw=(await Pitch.run(x,'vendor/model/model.json',p=>postMessage({pct:p}))).map(n=>({s:+n.startTimeSeconds.toFixed(3),e:+(n.startTimeSeconds+n.durationSeconds).toFixed(3),p:n.pitchMidi,a:+n.amplitude.toFixed(3)}));
    say('找节拍…');const T=Core.tempo(flux(x),22050/256),dur=x.length/22050,ph=T.phase+512/22050;
    return{raw,bpm:T.bpm,phase:ph,off:raw.length?Core.downbeat(raw,T.bpm,ph,4,dur):0,dur,be:Pitch.backend()};},
  stretch({ch,sr,rate}){const o=Core.stretch(ch,sr,rate).map(a=>a.slice());return{ch:o,_t:o.map(a=>a.buffer)};},
  mp3({ch,sr}){if(!self.lamejs)importScripts('vendor/lame.js');const e=new lamejs.Mp3Encoder(2,sr,192),o=[],q=c=>{const r=new Int16Array(c.length);for(let i=0;i<c.length;i++)r[i]=Math.max(-1,Math.min(1,c[i]))*32767;return r;},L=q(ch[0]),R=q(ch[1]);
    for(let i=0;i<L.length;i+=1152){const b=e.encodeBuffer(L.subarray(i,i+1152),R.subarray(i,i+1152));if(b.length)o.push(new Uint8Array(b));if(i%(1152*200)===0)postMessage({pct:i/L.length});}const z=e.flush();if(z.length)o.push(new Uint8Array(z));return{blob:new Blob(o,{type:'audio/mpeg'})};}
};
onmessage=async e=>{try{const r=await J[e.data.job](e.data),t=r._t||[];delete r._t;postMessage({ok:r},t);}catch(x){postMessage({err:String(x&&x.message||x)});}};
