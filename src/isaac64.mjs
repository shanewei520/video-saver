// ISAAC-64 compatibility implementation. Algorithm/port attribution and terms:
// see THIRD_PARTY_NOTICES.md and LICENSE.isaac64. No downloaded executable is used.
const U64 = x => BigInt.asUintN(64, x);

function mix(v) {
  let [a,b,c,d,e,f,g,h] = v;
  a=U64(a-e); f^=h>>9n; h=U64(h+a);
  b=U64(b-f); g=U64(g^(a<<9n)); a=U64(a+b);
  c=U64(c-g); h^=b>>23n; b=U64(b+c);
  d=U64(d-h); a=U64(a^(c<<15n)); c=U64(c+d);
  e=U64(e-a); b^=d>>14n; d=U64(d+e);
  f=U64(f-b); c=U64(c^(e<<20n)); e=U64(e+f);
  g=U64(g-c); d^=f>>17n; f=U64(f+g);
  h=U64(h-d); e=U64(e^(g<<14n)); g=U64(g+h);
  return [a,b,c,d,e,f,g,h];
}

export class Isaac64 {
  constructor(seed) {
    if (!/^\d{1,20}$/.test(String(seed)) || BigInt(seed)>0xffffffffffffffffn) throw new Error('无效的 64 位解码参数');
    this.memory=Array(256).fill(0n); this.results=Array(256).fill(0n);
    this.a=0n; this.b=0n; this.c=0n; this.index=255;
    const seeds=Array(256).fill(0n); seeds[0]=BigInt(seed);
    let v=Array(8).fill(0x9e3779b97f4a7c13n);
    for(let i=0;i<4;i++) v=mix(v);
    for(const source of [seeds,this.memory]) {
      for(let i=0;i<256;i+=8) {
        v=mix(v.map((x,j)=>U64(x+source[i+j])));
        for(let j=0;j<8;j++) this.memory[i+j]=v[j];
      }
    }
    this.generate();
  }
  generate() {
    this.c=U64(this.c+1n); this.b=U64(this.b+this.c);
    for(let i=0;i<256;i++) {
      const x=this.memory[i];
      switch(i%4) {
        case 0:this.a=U64(~(this.a^(this.a<<21n)));break;
        case 1:this.a^=this.a>>5n;break;
        case 2:this.a=U64(this.a^(this.a<<12n));break;
        case 3:this.a^=this.a>>33n;break;
      }
      this.a=U64(this.a+this.memory[(i+128)&255]);
      const y=U64(this.memory[Number((x>>3n)&255n)]+this.a+this.b);
      this.memory[i]=y;
      this.b=U64(this.memory[Number((y>>11n)&255n)]+x);
      this.results[i]=this.b;
    }
  }
  next() {
    const out=this.results[this.index];
    if(this.index===0){this.generate();this.index=255;} else this.index--;
    return out;
  }
}

export function keystream(seed, length=131072) {
  const rng=new Isaac64(seed), out=Buffer.alloc(length);
  for(let i=0;i<length;i+=8) {
    const word=Buffer.alloc(8); word.writeBigUInt64BE(rng.next());
    word.copy(out,i,0,Math.min(8,length-i));
  }
  return out;
}

export function xorPrefix(chunk, offset, mask) {
  for(let i=0;i<chunk.length && offset+i<mask.length;i++) chunk[i]^=mask[offset+i];
  return chunk;
}

export function isMP4(buffer) {
  return buffer.length>=12 && ['ftyp','styp'].includes(buffer.toString('ascii',4,8));
}
