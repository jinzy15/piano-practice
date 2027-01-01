// ---- 识别部分：全部在本机计算 ----
const NAMES=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const pcName=p=>NAMES[((p%12)+12)%12];
const noteName=m=>pcName(m)+(Math.floor(m/12)-1);
const hz=m=>440*Math.pow(2,(m-69)/12);
function rms(x,a,b){let s=0;for(let i=a;i<b;i++)s+=x[i]*x[i];return Math.sqrt(s/(b-a));}
// 单音：YIN。x 为最近的声音，只看末尾一小段
function yin(x,sr,win=0.042){
  const W=Math.round(sr*win),T=Math.ceil(sr/75),o=x.length-W-T;if(o<0)return null;
  const d=new Float32Array(T+1);let sum=0;d[0]=1;
  for(let t=1;t<=T;t++){let s=0;for(let i=o;i<o+W;i++){const k=x[i]-x[i+t];s+=k*k;}sum+=s;d[t]=sum>0?s*t/sum:1;}
  const lo=Math.floor(sr/1400);let best=-1;
  for(let t=lo;t<T;t++)if(d[t]<0.15){while(t+1<T&&d[t+1]<d[t])t++;best=t;break;}
  if(best<0){let m=1;for(let t=lo;t<T;t++)if(d[t]<m){m=d[t];best=t;}if(m>0.35)return null;}
  const a=d[best-1],b=d[best],c=d[best+1],q=a+c-2*b,tt=best+(q>0?(a-c)/(2*q):0);
  const mf=69+12*Math.log2(sr/tt/440),midi=Math.round(mf);
  return {midi,cents:Math.round((mf-midi)*100),clear:1-b};
}
function fft(re,im){
  const n=re.length;
  for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
  for(let L=2;L<=n;L<<=1){const h=L>>1,w=-2*Math.PI/L,C=new Float64Array(h),S=new Float64Array(h);
    for(let k=0;k<h;k++){C[k]=Math.cos(w*k);S[k]=Math.sin(w*k);}
    for(let i=0;i<n;i+=L)for(let k=0;k<h;k++){const a=i+k,b=a+h,r=re[b]*C[k]-im[b]*S[k],m=re[b]*S[k]+im[b]*C[k];re[b]=re[a]-r;im[b]=im[a]-m;re[a]+=r;im[a]+=m;}}
}
// 和弦：把频谱拆成一组可能的音（带泛音），再合并成 12 个音名的强度
const LO=38,HI=80,BIN=3,B0=38,NB=(100-B0)*BIN,HARM=8;
let TPL=null;
function templates(){
  if(TPL)return TPL;TPL=[];
  for(const dec of [0.55,0.85])for(let m=LO;m<=HI;m++){const t=new Float32Array(NB);
    for(let h=1;h<=HARM;h++){const p=(m+12*Math.log2(h)-B0)*BIN,a=Math.pow(dec,h-1);
      for(let b=Math.max(0,Math.floor(p-3));b<=Math.min(NB-1,p+3);b++)t[b]+=a*Math.exp(-0.5*Math.pow((b-p)/0.9,2));}
    let s=0;for(const v of t)s+=v;for(let b=0;b<NB;b++)t[b]/=s;TPL.push({m,t});}
  return TPL;
}
function chroma(x,sr,w=16384){
  const N=16384,re=new Float64Array(N),im=new Float64Array(N),o=x.length-w;if(o<0)return null;
  for(let i=0;i<w;i++)re[i]=x[o+i]*(0.5-0.5*Math.cos(2*Math.PI*i/w));
  fft(re,im);
  const v=new Float32Array(NB),mag=k=>Math.hypot(re[k],im[k]);
  let p2=mag(1),p1=mag(2);
  for(let k=3;k<N/2&&k*sr/N<2700;k++){const c=mag(k);
    if(p1>p2&&p1>=c){const q=p2+c-2*p1,d=q<0?(p2-c)/(2*q):0,f=(k-1+d)*sr/N,pos=(69+12*Math.log2(f/440)-B0)*BIN;
      if(pos>-1&&pos<NB){const a=Math.sqrt(p1);for(let b=Math.max(0,Math.floor(pos-2));b<=Math.min(NB-1,pos+2);b++)v[b]=Math.max(v[b],a*Math.exp(-0.5*Math.pow((b-pos)/0.9,2)));}}
    p2=p1;p1=c;}
  let mx=0;for(const a of v)mx=Math.max(mx,a);if(!mx)return null;
  for(let b=0;b<NB;b++)v[b]=v[b]<mx*0.06?0:v[b]/mx;
  const T=templates(),g=new Float32Array(T.length).fill(0.1),est=new Float32Array(NB);
  for(let it=0;it<60;it++){est.fill(1e-6);T.forEach((t,j)=>{if(g[j]>1e-5)for(let b=0;b<NB;b++)est[b]+=g[j]*t.t[b];});
    T.forEach((t,j)=>{if(g[j]<=1e-5)return;let s=0;for(let b=0;b<NB;b++)if(t.t[b])s+=t.t[b]*v[b]/est[b];g[j]*=s/1.03;});}
  const c=new Float32Array(12);T.forEach((t,j)=>c[t.m%12]+=g[j]);
  const m=Math.max(...c);return Array.from(c,a=>a/m);
}
