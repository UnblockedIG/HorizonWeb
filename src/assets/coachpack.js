// Filled by the generated files in assets/models.
const coachPack={};
// Small zlib reader for those files. They decode in one step, so a car can
// appear in the same frame it is chosen.
function inflate(src,size){
  const out=new Uint8Array(size),base=[],extra=[],far=[],more=[];
  let p=2,hold=0,n=0,o=0;
  const bits=k=>{while(n<k){hold|=src[p++]<<n;n+=8}const v=hold&(1<<k)-1;hold>>>=k;n-=k;return v};
  // One lookup per code. Entries hold the symbol and its length.
  const table=lengths=>{
    const count=new Uint16Array(17),next=new Uint16Array(17);let max=1;
    for(const l of lengths)if(l){count[l]++;if(l>max)max=l}
    for(let l=1;l<16;l++)next[l+1]=next[l]+count[l]<<1;
    const t=new Uint16Array(1<<max);
    lengths.forEach((l,s)=>{
      if(!l)return;
      let c=next[l]++,r=0;for(let i=0;i<l;i++){r=r<<1|c&1;c>>=1}
      for(;r<t.length;r+=1<<l)t[r]=s<<4|l;
    });
    return t;
  };
  const read=t=>{while(n<15){hold|=(src[p++]||0)<<n;n+=8}const e=t[hold&t.length-1];hold>>>=e&15;n-=e&15;return e>>4};
  for(let i=0,b=3;i<28;i++){const e=i<8?0:(i>>2)-1;base[i]=b;extra[i]=e;b+=1<<e}
  base[28]=258;extra[28]=0;
  for(let i=0,b=1;i<30;i++){const e=i<4?0:(i>>1)-1;far[i]=b;more[i]=e;b+=1<<e}
  for(let end=0;!end;){
    end=bits(1);const kind=bits(2);let lit,dist;
    if(!kind){hold=n=0;const k=src[p]|src[p+1]<<8;p+=4;out.set(src.subarray(p,p+k),o);o+=k;p+=k;continue}
    if(kind===1){
      lit=table(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8));dist=table(Array(30).fill(5));
    }else{
      const a=bits(5)+257,b=bits(5)+1,c=bits(4)+4,l=Array(19).fill(0),all=[];
      for(let i=0;i<c;i++)l[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][i]]=bits(3);
      const t=table(l);
      while(all.length<a+b){
        const s=read(t);
        if(s<16)all.push(s);else{const v=s===16?all.at(-1):0;for(let k=s===16?3+bits(2):s===17?3+bits(3):11+bits(7);k--;)all.push(v)}
      }
      lit=table(all.slice(0,a));dist=table(all.slice(a));
    }
    for(let s;(s=read(lit))!==256;){
      if(s<256){out[o++]=s;continue}
      s-=257;let k=base[s]+bits(extra[s]);const d=read(dist);let q=o-far[d]-bits(more[d]);
      while(k--)out[o++]=out[q++];
    }
  }
  if(o!==size)throw Error('Damaged model file');
  return out;
}
