// node sheet.mjs  ->  ../pilot-stickers.webp: every sticker people can keep. Place stickers, then extras.
import fs from 'fs';import {art,symbols} from './art.mjs';import {pilot} from './pilot.mjs';import {bake} from './bake.mjs';
const css=['fonts.css','style.css'].map(f=>fs.readFileSync(f,'utf8')).join('');
const all={...art,...pilot};
// Padding, filter, width and quality are build.mjs's own, so these are the images the page would ship.
const box=v=>{const [x,y,w,h]=v.split(' ').map(Number),p=Math.max(w,h)*.07;return [x-p,y-p,w+2*p,h+2*p]};
// [id, label, journal width in CSS px]. Where app.js and build.mjs give a sticker a journal width, it's that.
// The rest have none there, so theirs match the outline weight of the others.
const N=[['teaA','tea A',122],['teaB','tea B',138],['coffeeA','coffee A',116],['coffeeB','coffee B',136],['pastryA','pastry A',139],['pastryB','pastry B',125],['pizzaA','pizza A',122],['pizzaB','pizza B',131]];
const E=[['serve','soft serve',112],['dumpling','dumpling',138],['rstar','star',118],['tape','tape',146],['cat','deli cat',118],['fish','fish',166],['strip','photo strip',92],['pigeon','pigeon',128],['stamp','by the water',96],['carton','carton',112]];
const little=[['blob','blob'],['smug','trust me'],['happy','made it'],['sleepy','closed'],['bwa','bwa'],['no','not today'],['frog','frog mode']].map(e=>[...e,116]);
const others=[['rat','rat',126],['cherries','cherries',122],['dstar','denim star',128],['swirl','red swirl',124],['bswirl','blue swirl',124]];
const place=[...N,...E],order=[...place,...little,...others];
const rows=(a,...n)=>{let i=0;return n.map(k=>a.slice(i,i+=k))};
const px=k=>k==='carton'||k==='bswirl'?640:400;
const img=await bake(order.map(([id])=>{const v=all[id][0],[x,y,w,h]=v.split(' ');return {id,vb:box(v),px:px(id),markup:`<g filter="url(#stk)"><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${v}">${all[id][1]}</svg></g>`}}),symbols(),css);
for(const [id] of order)console.log(id.padEnd(9),px(id)+' px wide',(img[id].length*.75/1024).toFixed(0)+' KB');

const W=3080,S=440,isNew=id=>id in pilot;
const pic=(id,cx,cy,w,r=0)=>{const [,,bw,bh]=box(all[id][0]),h=w*bh/bw;return `<image href="${img[id]}" x="${cx-w/2}" y="${cy-h/2}" width="${w}" height="${h}" transform="rotate(${r} ${cx} ${cy})"/>`};
const tag=(id,t,x,y)=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="Darumadrop One" font-size="38" fill="${isNew(id)?'#b4262c':'#17223b'}">${t}</text>`;
const head=(t,s,x,y,f='#17223b')=>`<text x="${x}" y="${y}" font-family="Dela Gothic One" font-size="56" fill="${f}">${t}</text><text x="${x}" y="${y+44}" font-family="Zen Maru Gothic" font-weight="700" font-size="30" fill="${f}">${s}</text>`;
const sub=(t,y,f)=>x=>`<text x="${x}" y="${y}" font-family="Dela Gothic One" font-size="40" fill="${f}">${t}</text>`;
// full size: one baked pixel is one pixel here (the carton and blue swirl bake at 640 and are shown smaller)
const line=(r,y,h)=>r.map(([id,t],i)=>{const x=W/2+(i-(r.length-1)/2)*S;return pic(id,x,y+h/2-30,id==='carton'?360:400)+tag(id,t,x,y+h-24)}).join('');
const [p1,p2,p3]=rows(place,7,7,4),ink='#17223b';
const full=sub('place stickers',250,ink)(60)+line(p1,270,570)+line(p2,850,520)+line(p3,1380,700)+sub('extras: little guys first',2170,ink)(60)+line(little,2190,500)+line(others,2700,520);
// journal size: CSS px doubled, as on a 2x phone
const top=3280,PH=3040,PW=W/2,col=PW/5;
const jr=[...rows(place,5,5,5,3).map((r,i)=>[r,top+420+i*370]),...rows(little,4,3).map((r,i)=>[r,top+2020+i*340]),[others,top+2730]];
const page=(x0,f)=>sub('place stickers',top+210,f)(x0+60)+sub('extras: little guys first',top+1800,f)(x0+60)+jr.map(([row,y])=>row.map(([id,t,w],i)=>{const x=x0+PW/2+(i-(row.length-1)/2)*col,[,,vw,vh]=all[id][0].split(' ').map(Number),[,,bw]=box(all[id][0]),r=[-5,4,-3,6,3][i%5],cy=y+w*vh/vw+30,tw=t.length*15+36;
 return pic(id,x,y,w*2*bw/vw,r)+`<g transform="rotate(${-r/2} ${x} ${cy})"><rect x="${x-tw/2}" y="${cy-20}" width="${tw}" height="44" fill="#f8f9f6"/>${tag(id,t,x,cy+14).replace('font-size="38"','font-size="32"')}</g>`}).join('')).join('');
const H=top+PH;
// crumpled paper: a jittered mesh, each facet lit by its own random tilt, each fold a thin light line
let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const nx=11,ny=21,pt=[...Array(ny+1)].map((_,j)=>[...Array(nx+1)].map((_,i)=>[PW+(i+(rnd()-.5)*.95)*PW/(nx-1)-PW/(nx-1)/2,top+(j+(rnd()-.5)*.95)*PH/(ny-1)-PH/(ny-1)/2,rnd()]));
const facet=(...p)=>{const [[ax,ay,az],[bx,by,bz],[cx,cy,cz]]=p,k=150,d=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax),sx=((bz-az)*(cy-ay)-(cz-az)*(by-ay))/d*k,sy=((cz-az)*(bx-ax)-(bz-az)*(cx-ax))/d*k,l=Math.max(-1,Math.min(1,sx*.7+sy*.7)),v=n=>Math.round(n+l*13);
 return `<path d="M${p.map(q=>q[0].toFixed(1)+' '+q[1].toFixed(1)).join('L')}Z" fill="rgb(${v(228)} ${v(231)} ${v(231)})" stroke="#fff" stroke-opacity=".55" stroke-width="2.500" stroke-linejoin="round"/>`};
let facets='';for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const A=pt[j][i],B=pt[j][i+1],D=pt[j+1][i],E=pt[j+1][i+1];facets+=rnd()<.5?facet(A,B,E)+facet(A,E,D):facet(A,B,D)+facet(B,E,D)}
const paper=`<clipPath id="pc"><rect x="${PW}" y="${top}" width="${PW}" height="${PH}"/></clipPath><filter id="crumple" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="3"/><feDisplacementMap in="SourceGraphic" scale="46" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="1.300"/></filter>`;
const sheet=`<defs>${paper}</defs><rect width="${W}" height="${H}" fill="#c8d5df"/>${head('stickers you can keep','new ones in red, existing in ink · full size: 400 px, as baked',60,100)}${full}
<foreignObject x="0" y="${top}" width="${PW/2}" height="${PH/2}" transform="translate(0 ${top}) scale(2) translate(0 ${-top})"><div xmlns="http://www.w3.org/1999/xhtml" class="cloth" style="width:100%;height:100%"></div></foreignObject>
<g clip-path="url(#pc)"><g filter="url(#crumple)">${facets}</g></g>
${head('on denim','journal size, as on a 2x phone',60,top+80,'#f8f9f6')}${head('on crumpled paper','journal size, as on a 2x phone',PW+60,top+80)}${page(0,'#f8f9f6')}${page(PW,ink)}`;
const out=await bake([{id:'sheet',vb:[0,0,W,H],px:W,q:86,markup:sheet}],'',css);
const b=Buffer.from(out.sheet.split(',')[1],'base64');fs.writeFileSync('../pilot-stickers.webp',b);console.log('sheet',W+'x'+H,(b.length/1024|0)+' KB');
