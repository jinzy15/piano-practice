// 原样收下输入声音，并记下它对应音频时钟的哪一帧
class Rec extends AudioWorkletProcessor{
  constructor(){super();this.n=0;this.b=null;this.f=0;}
  process(inp){const c=inp[0],L=128;if(!this.b){this.b=[new Float32Array(2048),new Float32Array(2048)];this.n=0;this.f=currentFrame;}
    if(c&&c.length){this.b[0].set(c[0],this.n);this.b[1].set(c[1]||c[0],this.n);}this.n+=L;
    if(this.n>=2048){this.port.postMessage({f:this.f,c:this.b},this.b.map(x=>x.buffer));this.b=null;}return true;}
}
registerProcessor('rec',Rec);
