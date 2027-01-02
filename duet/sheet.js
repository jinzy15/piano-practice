/* 谱面：旋律五线谱加和弦名。返回给 app 用的坐标换算 */
function drawSheet(el,S,o){
  const C=Core,g=9,W=Math.max(320,el.clientWidth-20),per=W>820?4:W>430?2:1,bpb=S.bpb,rows=Math.ceil(S.bars/per),f=o.key;
  const md=S.mel.length?S.mel.map(n=>n.p).sort((a,b)=>a-b)[S.mel.length>>1]:70,bass=md<55,bl=bass?18:30,hiS=Math.max(bl+8,...S.mel.map(n=>C.spell(n.p,f).step)),loS=Math.min(bl,...S.mel.map(n=>C.spell(n.p,f).step));
  const top=34+Math.max(0,hiS-bl-8)*g/2+22,H=top+4*g+Math.max(18,(bl-loS)*g/2+26)+6,x0=g*(4.2+Math.abs(f)*1.05),bw=(W-x0-2)/per,A=[];
  const yS=(r,s)=>r*H+top+4*g-(s-bl)*g/2,gl=(k,x,y,c='')=>`<path ${c} d="${GL[k]}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${g/250} ${-g/250})"/>`;
  const flat=(x,y,c='')=>`<path class="s ${c}" d="M${x} ${y-15}V${y+4}C${x+9} ${y-3} ${x+6} ${y-8} ${x} ${y-2}"/>`,acc=(a,x,y,c)=>a>0?gl('sh',x,y,c):a<0?flat(x+1,y,c==='class="sel"'?'sel':''):gl('na',x,y,c);
  const X=b=>{const B=Math.min(S.bars-1,Math.max(0,Math.floor(b/bpb+1e-6))),r=Math.floor(B/per),p=Math.min(1,Math.max(0,(b-B*bpb)/bpb));return[x0+(B%per)*bw+15+p*(bw-20),r,B];};
  for(let r=0;r<rows;r++){const n=Math.min(per,S.bars-r*per),xe=x0+n*bw;for(let k=0;k<5;k++)A.push(`<line class="l" x1="0" x2="${xe}" y1="${r*H+top+k*g}" y2="${r*H+top+k*g}"/>`);
    A.push(bass?gl('f',2,yS(r,24)):gl('g',2,yS(r,32)));const so=f>0?[38,35,39,36,33,37]:[34,37,33,36,32,35];for(let k=0;k<Math.abs(f);k++){const y=yS(r,so[k]-(bass?14:0)),x=g*3.3+k*g*1.05;A.push(acc(Math.sign(f),x,y));}
    for(let k=0;k<n;k++){const B=r*per+k,x=x0+k*bw;if(o.pos===B)A.push(`<rect class="pos" x="${x}" y="${r*H+4}" width="${bw}" height="${H-8}"/>`);A.push(`<line class="b" x1="${x+bw}" x2="${x+bw}" y1="${r*H+top}" y2="${r*H+top+4*g}"/><text class="no" x="${x+2}" y="${r*H+top-5}">${B+1}</text>`);}}
  if(o.sel&&o.sel.b!=null){const[x,r]=X(o.sel.b);A.push(`<rect class="csel" x="${x-6}" y="${r*H+2}" width="${Math.max(44,bw/2-16)}" height="28" rx="5"/>`);}
  for(const c of S.ch)if(c.b<S.bars*bpb&&c.n){const[x,r]=X(c.b);A.push(`<text class="c" x="${x-3}" y="${r*H+23}">${c.n.replace(/[<&]/g,'')}</text>`);}
  // 休止符
  const M=S.mel.filter(n=>n.t<S.bars*bpb-.01);let at=0;const rest=(a,b)=>{for(const[t,d]of C.pieces(a,b-a,bpb)){const[x,r]=X(t),y=yS(r,bl+4);if(d===bpb&&t%bpb<.01){A.push(gl('r2',X(t+bpb/2)[0]-5,y-g*.45));continue;}
    if(d>=2)A.push(gl('r2',x,d>=4?y-g*.45:y));else if(d>=1)A.push(gl('r1',x+2,y));else{const n=d>=.5?1:2;for(let k=0;k<n;k++)A.push(`<circle cx="${x+3}" cy="${y-4+k*g}" r="2.4" fill="#1d1014"/><path class="s" d="M${x+3} ${y-3+k*g}q5 3 8 -2"/>`);A.push(`<path class="s" d="M${x+11} ${y-5}L${x+6} ${y+6+(n-1)*g}"/>`);}
    if(d===3||d===1.5||d===.75)A.push(`<circle cx="${x+15}" cy="${y-g/2}" r="1.8" fill="#1d1014"/>`);}};
  const P=[];M.forEach((n,i)=>{if(n.t>at+.01)rest(at,n.t);const q=C.pieces(n.t,Math.min(n.d,S.bars*bpb-n.t),bpb);q.forEach(([t,d],k)=>P.push({i,t,d,p:n.p,tie:k<q.length-1,first:!k}));at=Math.max(at,n.t+n.d);});
  if(M.length||!S.ch.length)if(at<S.bars*bpb-.01)rest(at,S.bars*bpb);
  // 同一拍里的短音连成一组
  const grp=[];for(const p of P){const l=grp[grp.length-1],beat=Math.floor(p.t+.01);if(p.d<1&&l&&l[0].d<1&&Math.floor(l[0].t+.01)===beat&&Math.abs(l[l.length-1].t+l[l.length-1].d-p.t)<.01)l.push(p);else grp.push([p]);}
  let mem={},mb=-1;
  for(const G of grp){for(const p of G){p.s=C.spell(p.p,f);[p.x,p.r,p.B]=X(p.t);p.y=yS(p.r,p.s.step);}
    const up=G.reduce((a,p)=>a+p.s.step,0)/G.length<bl+4,ys=up?Math.min(...G.map(p=>p.y))-3.3*g:Math.max(...G.map(p=>p.y))+3.3*g,sx=p=>p.x+(up?g*1.16:.7);
    for(const p of G){if(p.B!==mb){mem={};mb=p.B;}const sel=o.sel&&o.sel.i===p.i?'class="sel"':'',st=p.s.step;
      for(let s=bl-2;s>=st;s-=2)A.push(`<line class="l" x1="${p.x-4}" x2="${p.x+g*1.6}" y1="${yS(p.r,s)}" y2="${yS(p.r,s)}"/>`);for(let s=bl+10;s<=st;s+=2)A.push(`<line class="l" x1="${p.x-4}" x2="${p.x+g*1.6}" y1="${yS(p.r,s)}" y2="${yS(p.r,s)}"/>`);
      const have=st in mem?mem[st]:p.s.key;if(have!==p.s.alt&&p.first)A.push(acc(p.s.alt,p.x-g*1.15,p.y,sel));mem[st]=p.s.alt;
      if(p.d>=4)A.push(`<ellipse cx="${p.x+6}" cy="${p.y}" rx="6.6" ry="4" fill="none" stroke="${sel?'#0b6ea8':'#1d1014'}" stroke-width="2.3"/>`);else{A.push(gl(p.d>=2?'hh':'hb',p.x,p.y,sel));A.push(`<line class="s" x1="${sx(p)}" x2="${sx(p)}" y1="${p.y}" y2="${ys}"/>`);}
      if(p.d===3||p.d===1.5||p.d===.75)A.push(`<circle cx="${p.x+g*1.65}" cy="${p.y-(st%2===bl%2?g*.4:0)}" r="1.9" fill="#1d1014"/>`);
      if(p.tie){const[x2,r2]=X(p.t+p.d),e=r2===p.r?x2:x0+((p.B%per)+1)*bw,d=up?7:-7;A.push(`<path class="s" d="M${p.x+7} ${p.y+d}Q${(p.x+e)/2+5} ${p.y+d*2.2} ${e+4} ${p.y+d}"/>`);}
      if(o.names)A.push(`<text class="nn" x="${p.x+6}" y="${p.r*H+H-6}">${C.pcName(p.p,f)}</text>`);}
    if(G[0].d<1){const by=k=>ys+(up?k:-k)*6.5;if(G.length>1){A.push(`<line class="bm" x1="${sx(G[0])}" x2="${sx(G[G.length-1])}" y1="${ys}" y2="${ys}"/>`);G.forEach((p,k)=>{if(p.d<.5){const q=G[k+1]&&G[k+1].d<.5?sx(G[k+1]):G[k-1]&&G[k-1].d<.5?null:sx(p)+(k?-7:7);if(q!==null)A.push(`<line class="bm" x1="${sx(p)}" x2="${q}" y1="${by(1)}" y2="${by(1)}"/>`);}});}
      else for(let k=0;k<(G[0].d<.5?2:1);k++){const x=sx(G[0]),y=by(k);A.push(`<path class="s" d="M${x} ${y}q${up?'1 6 7 9 1 5 -1 9':'1 -6 7 -9 1 -5 -1 -9'}"/>`);}}
  }
  for(let B=0;B<S.bars;B++)A.push(`<rect class="hit" data-b="${B}" x="${x0+(B%per)*bw}" y="${Math.floor(B/per)*H}" width="${bw}" height="${H}"/>`);
  el.innerHTML=`<svg viewBox="0 0 ${W} ${rows*H}" role="img" aria-label="旋律和和弦谱">${A.join('')}<line id="cur" class="cur" visibility="hidden" style="pointer-events:none"/></svg>`;
  const svg=el.firstChild,cur=svg.querySelector('#cur');
  return{H,top,cur(b){if(b==null){cur.setAttribute('visibility','hidden');return;}const[x,r]=X(b);cur.setAttribute('visibility','visible');cur.setAttribute('x1',x+4);cur.setAttribute('x2',x+4);cur.setAttribute('y1',r*H+30);cur.setAttribute('y2',r*H+top+4*g+14);return r;},
    rowTop:r=>{const q=svg.getBoundingClientRect();return[q.top+r*H*q.height/(rows*H),H*q.height/(rows*H)];},
    // 点击位置 → 第几拍、谱线位置、是不是点在和弦名那一行
    hit(e){const q=svg.getBoundingClientRect(),x=(e.clientX-q.left)*W/q.width,y=(e.clientY-q.top)*rows*H/q.height,r=Math.min(rows-1,Math.max(0,Math.floor(y/H))),k=Math.min(per-1,Math.max(0,Math.floor((x-x0)/bw))),B=Math.min(S.bars-1,r*per+k),b=B*bpb+Math.min(.999,Math.max(0,(x-x0-k*bw-15)/(bw-20)))*bpb,ly=y-r*H;
      let i=-1,bd=13;for(const p of P){if(p.r!==r)continue;const d=Math.hypot(p.x+5-x,(p.y-y)*.9);if(d<bd){bd=d;i=p.i;}}return{b,B,i,step:Math.round(bl+(top+4*g-ly)/(g/2)),chord:ly<32};}};
}
// 和弦按法小图
function drawShape(name){const s=Core.shape(name);if(!s)return'<svg viewBox="0 0 58 62"><text x="29" y="36" text-anchor="middle" font-size="12">自己定</text></svg>';const F=s.f.filter(x=>x>0),hi=Math.max(...F,1),lo=hi>4?Math.min(...F):1,A=[];
  for(let i=0;i<6;i++)A.push(`<line x1="${12+i*8}" x2="${12+i*8}" y1="14" y2="58" opacity=".6"/>`);for(let k=0;k<5;k++)A.push(`<line x1="12" x2="52" y1="${14+k*11}" y2="${14+k*11}" ${k===0&&lo===1?'stroke-width="3"':'opacity=".6"'}/>`);
  if(lo>1)A.push(`<text x="5" y="24" font-size="10" text-anchor="middle">${lo}</text>`);s.f.forEach((x,i)=>{const X=12+i*8;if(x<0)A.push(`<text x="${X}" y="10" font-size="9" text-anchor="middle">×</text>`);else if(x===0)A.push(`<text x="${X}" y="10" font-size="9" text-anchor="middle">○</text>`);else A.push(`<circle cx="${X}" cy="${14+(x-lo+.5)*11}" r="3.7"/>`);});
  return'<svg viewBox="0 0 58 62">'+A.join('')+'</svg>';}
