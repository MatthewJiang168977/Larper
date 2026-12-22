// A tiny pixel-art kit: integer grid, fixed palette, PNG out. No anti-aliasing anywhere.
import zlib from 'zlib';
export const K={ink:'#2a1a20',brown:'#5b3526',wood:'#8c5430',tan:'#c98a4b',must:'#e9aa2f',butter:'#f6d27a',cream:'#fbeecb',white:'#fffaf0',red:'#c23a2c',dred:'#87231f',coral:'#ec7a5c',pink:'#f2a7a0',rose:'#c96f78',mint:'#a3d6b4',teal:'#4b9a8a',dteal:'#23544f',sky:'#8fc4dc',blue:'#3b6cae',navy:'#26345f',purp:'#6a4a8c',lilac:'#b091c8',grey:'#a79f9b',lgrey:'#d3ccc3',dgrey:'#5e5660',orange:'#e57a2a',green:'#7da447',dgreen:'#3d6634'};
export class P{
 constructor(w,h,fill=null){this.w=w;this.h=h;this.d=new Array(w*h).fill(fill)}
 px(x,y,c){x=Math.round(x);y=Math.round(y);if(x>=0&&y>=0&&x<this.w&&y<this.h)this.d[y*this.w+x]=c;return this}
 at(x,y){return x>=0&&y>=0&&x<this.w&&y<this.h?this.d[y*this.w+x]:null}
 rect(x,y,w,h,c){for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.px(x+i,y+j,c);return this}
 rr(x,y,w,h,r,c){for(let j=0;j<h;j++)for(let i=0;i<w;i++){const dx=Math.max(r-i-.5,i+.5-(w-r),0),dy=Math.max(r-j-.5,j+.5-(h-r),0);if(dx*dx+dy*dy<=r*r)this.px(x+i,y+j,c)}return this}
 ell(cx,cy,rx,ry,c){for(let y=Math.floor(cy-ry);y<=cy+ry;y++)for(let x=Math.floor(cx-rx);x<=cx+rx;x++)if(((x+.5-cx)/rx)**2+((y+.5-cy)/ry)**2<=1)this.px(x,y,c);return this}
 poly(p,c){for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++){let q=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[e,f]=p[j];if((b>y+.5)!==(f>y+.5)&&x+.5<(e-a)*(y+.5-b)/(f-b)+a)q=!q}if(q)this.px(x,y,c)}return this}
 line(a,b,x,y,c,t=1){const n=Math.max(Math.abs(x-a),Math.abs(y-b),1);for(let i=0;i<=n;i++)this.rect(Math.round(a+(x-a)*i/n),Math.round(b+(y-b)*i/n),t,t,c);return this}
 // swap colour a for b where f says so; f may dither with (x+y)%2
 swap(a,b,f){for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++)if(this.at(x,y)===a&&f(x,y))this.px(x,y,b);return this}
 // light from the top left: a dithered edge, then solid shade
 shade(a,b,cx,cy,rx,ry,k=.45){return this.swap(a,b,(x,y)=>{const v=((x-cx)/rx+(y-cy)/ry)/1.4;return v>k+.16||(v>k&&(x+y)%2===0)})}
 outline(c=K.ink){const o=[];for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++)if(!this.at(x,y)&&(this.at(x-1,y)||this.at(x+1,y)||this.at(x,y-1)||this.at(x,y+1)))o.push([x,y]);o.forEach(([x,y])=>this.px(x,y,c));return this}
 put(s,x,y){for(let j=0;j<s.h;j++)for(let i=0;i<s.w;i++){const c=s.at(i,j);if(c)this.px(x+i,y+j,c)}return this}
 art(x,y,rows,map){rows.forEach((r,j)=>[...r].forEach((ch,i)=>{if(map[ch])this.px(x+i,y+j,map[ch])}));return this}
 pad(n){const o=new P(this.w+2*n,this.h+2*n);return o.put(this,n,n)}
 png(){const {w,h}=this,raw=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=this.d[y*w+x],o=y*(w*4+1)+1+x*4;if(c){raw[o]=parseInt(c.slice(1,3),16);raw[o+1]=parseInt(c.slice(3,5),16);raw[o+2]=parseInt(c.slice(5,7),16);raw[o+3]=255}}
  const chunk=(t,b)=>{const l=Buffer.alloc(4);l.writeUInt32BE(b.length);const td=Buffer.concat([Buffer.from(t),b]),q=Buffer.alloc(4);q.writeUInt32BE(zlib.crc32(td));return Buffer.concat([l,td,q])};
  const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))])}
 uri(){return 'data:image/png;base64,'+this.png().toString('base64')}
}
