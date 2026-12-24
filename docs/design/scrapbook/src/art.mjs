// Original sticker drawings. Each entry: [viewBox, markup]. Swap a drawing by replacing its entry.
export const C={ink:'#17223b',cobalt:'#2b57a7',denim:'#27406a',deep:'#1a2a49',cherry:'#b4262c',tomato:'#d9472f',mango:'#e3b62f',moss:'#768c3f',leaf:'#a9bd6a',blush:'#e98d8d',sky:'#a9c3dc',milk:'#f6f7f4',paper:'#e9ecea',rust:'#c07f4d'};
const c=C;
const star=(cx,cy,R,r=R*.48,rot=-90)=>[...Array(10)].map((_,i)=>{const a=(rot+i*36)*Math.PI/180,q=i%2?r:R;return `${i?'L':'M'}${(cx+q*Math.cos(a)).toFixed(1)} ${(cy+q*Math.sin(a)).toFixed(1)}`}).join('')+'Z';
const spiral=(cx,cy,R,turns,w=0)=>{let d='';const n=turns*26;for(let i=0;i<=n;i++){const t=i/26*2*Math.PI,r=R*i/n+Math.sin(t*2.3)*w;d+=`${i?'L':'M'}${(cx+r*Math.cos(t)).toFixed(1)} ${(cy+r*.97*Math.sin(t)).toFixed(1)}`}return d};
const g=(s,w=4.5,x='')=>`<g stroke="${c.ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none" ${x}>${s}</g>`;
const eye=(x,y,r=5)=>`<ellipse cx="${x}" cy="${y}" rx="${r*.9}" ry="${r}" fill="${c.ink}" stroke="none"/><circle cx="${x+r*.25}" cy="${y-r*.4}" r="${r*.3}" fill="#fff" stroke="none"/>`;
const blush=(x,y,s=1,col=c.blush)=>`<path d="M${x-7*s} ${y+3*s}l${3*s} ${-6*s}M${x-1*s} ${y+3*s}l${3*s} ${-6*s}M${x+5*s} ${y+3*s}l${3*s} ${-6*s}" stroke="${col}" stroke-width="${2.8*s}"/>`;
const perf=(w,h,r,n,m)=>{const sx=w/n,sy=h/m;let d='M0 0';for(let i=0;i<n;i++)d+=`h${(sx-2*r)/2}a${r} ${r} 0 0 0 ${2*r} 0h${(sx-2*r)/2}`;for(let i=0;i<m;i++)d+=`v${(sy-2*r)/2}a${r} ${r} 0 0 0 0 ${2*r}v${(sy-2*r)/2}`;for(let i=0;i<n;i++)d+=`h${-(sx-2*r)/2}a${r} ${r} 0 0 0 ${-2*r} 0h${-(sx-2*r)/2}`;for(let i=0;i<m;i++)d+=`v${-(sy-2*r)/2}a${r} ${r} 0 0 0 0 ${-2*r}v${-(sy-2*r)/2}`;return d+'Z'};

// ---- the blob: A1's own outline, now wearing a scarf
const BLOB='M22 78C12 46 34 14 62 16C92 18 108 48 100 80C96 98 72 104 58 102C40 104 26 96 22 78Z';
const feet='<path d="M40 98q-5 8-1 12M78 98q5 7 2 12"/>';
const nose=(y=66)=>`<ellipse cx="63" cy="${y}" rx="6" ry="4.2" fill="#f0a3b1" stroke="none"/>`;
const scarf=(col=c.cobalt,li='#7ea6dd')=>`<path d="M82 94l9 27 15-5-9-27z" fill="${col}"/><path d="M93 121l1.500 6M99 119l2 6M104 117l2 6" stroke-width="3"/><path d="M19 80C40 92 82 92 103 78L102 93C84 107 40 107 22 95Z" fill="${col}"/><path d="M31 89l1 9M42 92v9M53 93.500v9M65 93.500v9M77 91.500l1 9M89 88l2 8M89 102l9-3M92 110l9-3" stroke="${li}" stroke-width="2.300"/>`;
const faces={
 idle:`${eye(49,54)}${eye(77,52)}${nose()}<path d="M56 74q7 5 14-1"/>${blush(38,65)}${blush(88,63)}`,
 smug:`<path d="M42 53h14M70 51h14" stroke-width="4"/><circle cx="51" cy="56" r="3.600" fill="${c.ink}" stroke="none"/><circle cx="79" cy="54" r="3.600" fill="${c.ink}" stroke="none"/>${nose()}<path d="M52 73q12 9 23-4"/>${blush(38,66)}${blush(90,63)}`,
 happy:`<path d="M42 56q7-9 14 0M70 54q7-9 14 0"/>${nose()}<path d="M52 71q11 14 22-1z" fill="${c.cherry}"/>${blush(37,66,1.1)}${blush(90,64,1.1)}`,
 sleepy:`<path d="M42 54q7 6 14 0M70 52q7 6 14 0"/>${nose()}<path d="M58 75q5 3 10 0"/>${blush(38,65)}${blush(89,63)}<path d="M100 22h11l-11 12h11M114 4h8l-8 9h8" stroke-width="3"/>`,
 bwa:`${eye(47,51,6)}${eye(79,49,6)}${nose(63)}<ellipse cx="63" cy="75" rx="6" ry="7" fill="${c.cherry}"/>${blush(36,64)}${blush(91,62)}`,
 no:`${eye(49,56)}${eye(77,54)}<path d="M40 45l15 5M86 43l-15 5"/>${nose(67)}<path d="M55 76h15"/>${blush(38,67)}${blush(88,65)}`,
};
const blob=(f,extra='',sc)=>['-6 0 136 130',g(feet+`<path d="${BLOB}" fill="#fff"/>`+faces[f]+(sc===null?'':scarf(...(sc||[])))+extra,3.700)];

const waffle=(id,a,b)=>'';
export const defs=`
<pattern id="gRed" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#f4efec"/><path d="M0 0h7v14H0z" fill="${c.cherry}" opacity=".5"/><path d="M0 0h14v7H0z" fill="${c.cherry}" opacity=".62"/></pattern>
<pattern id="gBlue" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="#dfe8f0"/><path d="M0 0h12v26H0z" fill="#5a83ae" opacity=".45"/><path d="M0 0h26v12H0z" fill="#5a83ae" opacity=".5"/><path d="M19 0v26M0 19h26" stroke="#fff" stroke-width="1.500"/><path d="M6 0v26M0 6h26" stroke="${c.cherry}" stroke-width="1" opacity=".6"/></pattern>
<pattern id="twill" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="4" height="4" fill="#33548a"/><rect width="4" height="1.600" fill="#5b7fb0"/><rect width="1" height="4" fill="#274373" opacity=".6"/></pattern>
<pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(48)"><path d="M0 0v5" stroke="${c.cobalt}" stroke-width="1.700"/></pattern>
<pattern id="dots" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(20)"><circle cx="3" cy="3" r="1.500" fill="${c.ink}" opacity=".28"/></pattern>
<filter id="stk" x="-15%" y="-15%" width="130%" height="135%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="1" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.400" xChannelSelector="R" yChannelSelector="G" result="a"/><feGaussianBlur in="a" stdDeviation="2.600" result="b"/><feComponentTransfer in="b" result="k"><feFuncA type="linear" slope="26" intercept="-1.200"/></feComponentTransfer><feFlood flood-color="#fdfdfb"/><feComposite in2="k" operator="in" result="w"/><feGaussianBlur in="k" stdDeviation="1.800"/><feOffset dx="1" dy="3" result="s"/><feFlood flood-color="#0b1630" flood-opacity=".42"/><feComposite in2="s" operator="in" result="sh"/><feMerge><feMergeNode in="sh"/><feMergeNode in="w"/><feMergeNode in="a"/></feMerge></filter>
<filter id="ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="9"/><feDisplacementMap in="SourceGraphic" scale="3.500" xChannelSelector="R" yChannelSelector="G"/></filter>`;

const cone=`<path d="M56 122L95 189Q100 196 105 189L147 122Z" fill="#e2b36c"/><path d="M68 128l42 50M88 128l30 36M110 128l18 22M134 128l-42 52M112 128l-28 36M90 128l-16 20" stroke="#9a6430" stroke-width="3"/>`;
const shine=d=>`<path d="${d}" stroke="#fff" stroke-width="5" opacity=".75"/>`;
// a round handle: ink underneath, color on top
const handle=(d,col)=>`<path d="${d}" stroke-width="18"/><path d="${d}" stroke="${col}" stroke-width="9"/>`;
const pearls=[[74,178],[92,179],[110,178],[127,177],[82,163],[101,164],[119,162]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="8" fill="#6d4a3d" stroke-width="3"/>`).join('');
const sprinkles=[[52,74,40,c.cobalt],[74,48,-20,c.milk],[104,38,15,c.mango],[134,54,60,c.cobalt],[152,82,-30,c.milk],[43,98,-50,c.mango],[155,108,30,c.mango],[54,117,20,c.milk]].map(([x,y,r,f])=>`<path d="M-5 0h10" transform="translate(${x} ${y}) rotate(${r})" stroke="${f}" stroke-width="6"/>`).join('');
const pep=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c.tomato}" stroke-width="3.500"/>`;
const dot=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c.ink}" stroke="none"/>`;
// the later stickers' faces, around (x,y): eyes d to either side, blush o further out
const bigEye=(x,y)=>eye(x,y,6.5);
const cheeks=(x,y,d,o,col)=>blush(x-d-o,y+13,1,col)+blush(x+d+o,y+13,1,col);
const happyFace=(x,y,d=18,o=15,col)=>`<path d="M${x-d-8} ${y+3}q8-11 16 0M${x+d-8} ${y+3}q8-11 16 0" stroke-width="5"/><path d="M${x-10} ${y+10}q10 15 20 0z" fill="${c.cherry}"/>${cheeks(x,y,d,o,col)}`;
const blankFace=(x,y,d=18,o=15,col)=>`${bigEye(x-d,y)}${bigEye(x+d,y)}<path d="M${x-6} ${y+13}h12" stroke-width="5"/>${cheeks(x,y,d,o,col)}`;
const smugFace=(x,y,d=18,o=15,col)=>`<path d="M${x-d-9} ${y-3}h18M${x+d-9} ${y-3}h18" stroke-width="5"/>${dot(x-d+1,y+1,5)}${dot(x+d+1,y+1,5)}<path d="M${x-9} ${y+12}q11 9 20-3" stroke-width="5"/>${cheeks(x,y,d,o,col)}`;
const sleepyFace=(x,y,d=18,o=15,col)=>`<path d="M${x-d-8} ${y-2}q8 9 16 0M${x+d-8} ${y-2}q8 9 16 0" stroke-width="5"/><path d="M${x-5} ${y+13}q5 4 10 0" stroke-width="4.500"/>${cheeks(x,y,d,o,col)}`;
const twinkle=(x,y,r,f)=>`<path d="M${x} ${y-r}Q${x+r*.2} ${y-r*.2} ${x+r} ${y}Q${x+r*.2} ${y+r*.2} ${x} ${y+r}Q${x-r*.2} ${y+r*.2} ${x-r} ${y}Q${x-r*.2} ${y-r*.2} ${x} ${y-r}Z" fill="${f}" stroke-width="3.500"/>`;
const column=(x)=>`<path d="M${x} 94h15v66H${x}z" fill="#fff" stroke-width="4"/><path d="M${x+7.5} 104v46" stroke="${c.sky}" stroke-width="3"/>`;
// one noodle: ink underneath, color on top
const noodle=d=>`<path d="${d}" stroke-width="13"/><path d="${d}" stroke="#f1d774" stroke-width="6.500"/>`;
// the disco ball's tiles: rows cut by the lines of a globe
const globeX=(r,y)=>(100+r*Math.sqrt(Math.max(0,1-((y-114)/74)**2))).toFixed(1);
const tile=(l,r,y1,y2,f)=>{const side=(q,y,down)=>q?`A${Math.abs(q)} 74 0 0 ${(q>0)===down?1:0} ${globeX(q,y)} ${y}`:`L100 ${y}`;return `<path d="M${globeX(l,y1)} ${y1}L${globeX(r,y1)} ${y1}${side(r,y2,true)}L${globeX(l,y2)} ${y2}${side(l,y1,false)}Z" fill="${f}" stroke-width="3"/>`};
const tiles=[[40,63,'bmbs'],[63,88,'sbsb'],[88,126,'bsmb'],[126,162,'msmb'],[162,188,'bmbs']].map(([y1,y2,row])=>[...row].map((k,i)=>tile(-74+i*37,-37+i*37,y1,y2,{b:c.cobalt,m:c.milk,s:c.sky}[k])).join('')).join('');
export const art={
 blob:blob('idle'),smug:blob('smug'),happy:blob('happy'),sleepy:blob('sleepy'),bwa:blob('bwa'),no:blob('no'),
 frog:['-6 -6 136 130',g(feet+`<path d="${BLOB}" fill="${c.leaf}"/><path d="M28 26a13 13 0 1 1 25-5M73 19a13 13 0 1 1 24 7" fill="${c.leaf}"/><path d="M35 16h9M80 14h9" /><path d="M32 66C28 42 44 34 63 35C84 35 96 44 93 65C90 82 76 86 62 86C48 86 35 82 32 66Z" fill="#fff"/><path d="M46 57q6 5 12 0M70 56q6 5 12 0"/>${nose(66)}<path d="M57 74q3 4 6 0q3 4 6 0" stroke-width="3"/>${blush(42,68,.9)}${blush(84,67,.9)}<circle cx="57" cy="94" r="2" fill="${c.ink}"/><circle cx="69" cy="94" r="2" fill="${c.ink}"/>`,3.700)],
 serve:['20 0 160 204',g(`${cone}<path d="M44 118C32 102 46 86 66 88C90 92 118 90 138 84C160 82 170 104 156 118C130 132 72 132 44 118Z" fill="#d9a273"/><path d="M62 90C50 77 62 62 80 64C98 66 112 64 126 60C144 60 150 78 138 87C116 97 82 98 62 90Z" fill="#e3b48a"/><path d="M78 66C70 54 80 42 92 39C101 35 103 24 96 11C118 16 134 38 124 57C112 70 90 72 78 66Z" fill="#efcaa6"/><path d="M92 58q16 0 22-10M84 82q26 4 44-6" stroke="#fff" stroke-width="4" opacity=".75"/><path d="M58 104l2 3M146 100l-2 4M136 112l3 2M74 74l2 2M130 70l2 3M66 114l3 1" stroke-width="3.500"/>${eye(86,104,5.500)}${eye(118,102,5.500)}<path d="M97 109q5 5 10-1"/>${blush(74,112)}${blush(130,110)}`)],
 strip:['0 0 130 210',`<g transform="rotate(5 65 105)">${g(`<path d="M22 8h86v194H22z" fill="#fff"/><path d="M31 17h68v54H31z" fill="${c.cobalt}"/><path d="M31 78h68v54H31z" fill="${c.cherry}"/><path d="M31 139h68v54H31z" fill="${c.mango}"/>`,3.500)}<svg x="31" y="17" width="68" height="54"><use href="#s-blob" x="2" y="6" width="64" height="60"/></svg><svg x="31" y="78" width="68" height="54"><use href="#s-bwa" x="-12" y="-2" width="92" height="88"/></svg><svg x="31" y="139" width="68" height="54"><use href="#s-smug" x="16" y="8" width="60" height="58"/><use href="#s-frog" x="-14" y="12" width="60" height="58"/></svg>${g(`<path d="M31 17h68v54H31zM31 78h68v54H31zM31 139h68v54H31z"/>`,3.500)}</g>`],
 dumpling:['6 6 188 184',g(`<path d="M22 132h156v34q0 14-14 14H36q-14 0-14-14z" fill="#d9ab63"/><path d="M22 156h156M52 134v20M88 134v20M124 134v20M156 134v20" stroke-width="3"/><path d="M34 134C24 104 58 78 88 60C94 54 92 44 100 42C108 44 106 54 112 60C142 78 176 104 166 134Z" fill="#fbf7ec"/><path d="M88 60q12 8 24 0M88 61C70 76 58 84 52 98M94 64C86 78 82 84 80 96M106 64C114 78 118 84 120 96M112 61C130 76 142 84 148 98" stroke-width="3.500"/><path d="M14 126h172v12H14z" fill="#edc98a"/>${eye(82,110,5.500)}${eye(118,110,5.500)}<path d="M94 116q6 6 12 0"/>${blush(66,116)}${blush(134,116)}<path d="M64 40q-9-8 0-17t0-13M136 40q-9-8 0-17t0-13" stroke="${c.sky}" stroke-width="5"/>`)],
 tape:['4 24 196 150',g(`<path d="M60 140C50 176 96 172 90 152S120 176 134 160S156 142 170 164" stroke="#6d4a3d" stroke-width="5"/><path d="M14 40q0-6 6-6h160q6 0 6 6v96q0 6-6 6H20q-6 0-6-6z" fill="${c.cobalt}"/><path d="M28 48h144v58H28z" fill="${c.milk}"/><path d="M28 48h144v12H28z" fill="${c.cherry}"/><path d="M56 72h88q12 0 12 13t-12 13H56q-12 0-12-13t12-13z" fill="${c.mango}"/><circle cx="62" cy="85" r="10" fill="#fff"/><circle cx="138" cy="85" r="10" fill="#fff"/><path d="M62 78v3M62 89v3M55 85h3M66 85h3M138 78v3M138 89v3M131 85h3M142 85h3" stroke-width="3"/><path d="M50 142l8-22h84l8 22" fill="#7ea6dd"/>${eye(90,83,4)}${eye(110,83,4)}<path d="M97 90q3 2 6 0" stroke-width="3"/>`,4)],
 fish:['4 6 192 92',g(`<path d="M12 54C38 20 98 14 142 42L180 14C173 38 175 62 188 88L142 66C100 94 40 88 12 54Z" fill="#fff"/><path d="M12 54C38 20 98 14 142 42L180 14C176 28 175 42 177 56C120 40 60 40 12 54Z" fill="#8fb1d8"/><path d="M52 30q14 22 0 48" /><path d="M66 38q8 7 0 14M66 56q8 7 0 14M80 34q8 8 0 16M80 52q8 8 0 16M94 36q8 7 0 14M94 54q8 7 0 14M108 40q7 6 0 12M108 57q7 6 0 11M122 45q6 5 0 10" stroke="${c.cobalt}" stroke-width="3"/><path d="M160 34l14-10M160 46h16M158 60l18 12" stroke="${c.cobalt}" stroke-width="3"/><circle cx="34" cy="48" r="8" fill="#fff"/><circle cx="35" cy="49" r="4" fill="${c.ink}" stroke="none"/><path d="M14 58q8 4 14 2"/><path d="M72 22q14-14 30-2M78 84q8 9 20 0" fill="${c.cherry}"/>`,3.800)],
 dstar:['8 8 184 180',`<path d="${star(100,104,88)}" fill="url(#twill)" stroke="#c6d6e8" stroke-width="9" stroke-dasharray="1.500 2.200"/><path d="${star(100,104,84)}" fill="url(#twill)" stroke="#33548a" stroke-width="3"/><path d="${star(100,104,66)}" fill="none" stroke="#e8c884" stroke-width="3" stroke-dasharray="8 5" stroke-linecap="round"/>`],
 rstar:['8 8 184 180',g(`<path d="${star(100,104,84,44)}" fill="${c.cherry}"/><path d="M60 88l20-4M72 108l16-6M66 148l12-20M100 40l-6 24" stroke="#e98a7c" stroke-width="4"/>${eye(88,104,5)}${eye(114,104,5)}<path d="M97 113q4 4 8 0"/>`,5)],
 swirl:['0 0 200 200',`<circle cx="100" cy="100" r="92" fill="#f8f6f1"/><path d="${spiral(100,100,84,4,1.500)}" fill="none" stroke="${c.cherry}" stroke-width="12" stroke-linecap="round"/>`],
 bswirl:['0 0 200 200',`<circle cx="100" cy="100" r="92" fill="#dfe6ea"/><path d="${spiral(100,100,82,3.5,2)}" fill="none" stroke="${c.denim}" stroke-width="13" stroke-linecap="round"/>`],
 stamp:['-4 -4 168 208',`<path d="${perf(160,200,5,10,12)}" fill="#f3f2ea"/><path d="M14 14h132v172H14z" fill="#d7e1ec"/>${g(`<circle cx="112" cy="48" r="17" fill="#f3f2ea"/><path d="M14 112V92h14V74h16v18h10V62h8v-9l8-9 8 9v9h8v36h12V80h18v22h12V90h18v24z" fill="url(#hatch)"/><path d="M62 62h24M66 62l-6 22M82 62l6 22" /><path d="M14 116C40 108 60 122 84 114S124 122 146 112V186H14Z" fill="${c.cobalt}"/><path d="M24 132q12-6 24 0t24 0M88 128q12-6 24 0t24 0M20 172q12-6 24 0t24 0M100 174q10-6 20 0t18 0" stroke="#d7e1ec" stroke-width="2.500"/><path d="M50 152c12-14 34-14 50-2l14-9q-3 9 2 19l-16-7c-14 12-38 11-50-1z" fill="#f3f2ea"/><circle cx="62" cy="150" r="2.500" fill="${c.cobalt}"/><path d="M14 14h132v172H14z"/>`,2.600).replaceAll(c.ink,c.cobalt)}<text x="22" y="38" font-family="Dela Gothic One" font-size="21" fill="${c.cherry}">1</text><text x="35" y="37" font-family="Zen Maru Gothic" font-weight="700" font-size="11" fill="${c.cherry}">quest</text>`],
 carton:['14 8 210 312',`${g(`<path d="M64 48V24l104 13v25z" fill="#f1d774"/><path d="M40 100L64 48l104 14-18 56z" fill="${c.mango}"/><path d="M150 118l18-56 38 36z" fill="#b98c1e"/><path d="M40 100l110 18v184L40 282z" fill="${c.mango}"/><path d="M150 118l56-20v180l-56 24z" fill="#cfa024"/><path d="M40 226C62 178 122 180 150 238V302L40 282Z" fill="${c.tomato}"/><path d="M40 262q14-9 28 2t28 3 28 5 26 3v27L40 282z" fill="#f8efd2"/><path d="M160 132l38-14v112l-38 15z" fill="#f8efd2"/><path d="M165 148l28-10" stroke-width="6"/><path d="M165 160l28-10M165 170l28-10M165 180l28-10M165 190l28-10M165 200l28-10M165 210l28-10M165 222l28-10" stroke-width="2.500"/>`,5)}<g transform="matrix(1 .164 0 1 40 100)"><g font-family="Dela Gothic One" font-size="35" text-anchor="middle" stroke="${c.ink}" stroke-width="9" stroke-linejoin="round" fill="#f8efd2" paint-order="stroke"><text x="55" y="40">side</text><text x="55" y="70">quest</text></g><use href="#s-peek" x="16" y="76" width="78" height="74"/><text x="55" y="177" text-anchor="middle" font-family="Dela Gothic One" font-size="12" fill="${c.ink}">100% odd</text></g>`],
 peek:['-6 0 136 130',g(`<path d="${BLOB}" fill="#fff"/>${faces.idle}<path d="M10 128V88C36 76 90 76 116 88V128Z" fill="${c.tomato}" stroke="none"/><path d="M12 88C36 77 90 77 114 88"/><path d="M34 92q-3-15 7-15t7 13M78 90q-1-14 8-13t6 15" fill="#fff"/>`,4.500)],
 pigeon:['14 14 180 176',g(`<path d="M92 154l-4 26M88 180l-14 3M88 180l10 5M116 154l2 24M118 178l-13 5M118 178l12 4" stroke="${c.tomato}" stroke-width="5"/><path d="M40 52C40 34 54 23 68 25C84 27 91 42 91 56C112 62 152 92 187 126L160 135C140 157 96 165 70 151C44 138 37 104 46 78C41 70 40 62 40 52Z" fill="#b5c2d2"/><path d="M46 78C56 86 82 80 91 58C95 82 74 104 43 100C42 92 44 84 46 78Z" fill="${c.moss}"/><path d="M52 90l22-10M52 97l30-15" stroke="#b7a0cf" stroke-width="3"/><path d="M84 96C112 90 142 106 164 130C132 140 92 132 84 96Z" fill="#8295ae"/><path d="M118 100q-4 16 6 32M134 108q-3 12 5 24" stroke-width="6"/><path d="M41 50L22 57l20 6z" fill="${c.mango}"/><path d="M40 47q6-5 10 0" fill="#fff"/><circle cx="62" cy="49" r="8" fill="${c.tomato}"/><circle cx="59" cy="50" r="3" fill="${c.ink}"/><path d="M52 42l20 1" stroke-width="5"/>`)],
 rat:['16 0 178 200',g(`<path d="M134 172C170 186 192 160 174 146S154 126 168 116" stroke="#e0a097" stroke-width="7"/><path d="M56 184C42 150 60 126 98 126C136 126 152 150 142 184Z" fill="#8b8e9c"/><path d="M82 184c-3-26 4-38 16-38s22 14 18 38z" fill="#d5d6db"/><ellipse cx="46" cy="96" rx="21" ry="20" fill="#8b8e9c"/><ellipse cx="46" cy="98" rx="12" ry="11" fill="#eeb0a8"/><ellipse cx="152" cy="96" rx="21" ry="20" fill="#8b8e9c"/><ellipse cx="152" cy="98" rx="12" ry="11" fill="#eeb0a8"/><path d="M60 98C62 78 80 74 99 74C118 74 136 78 138 98C138 116 120 126 112 138Q99 150 86 138C78 126 60 116 60 98Z" fill="#a4a7b3"/><path d="M93 140h12v11h-12zM99 140v11" fill="#fff" stroke-width="3"/><ellipse cx="99" cy="130" rx="9" ry="7" fill="#ee9f9b"/>${eye(80,104,6)}${eye(118,104,6)}<path d="M80 128l-26-6M81 134l-24 5M118 128l26-6M117 134l24 5" stroke-width="2.600"/><path d="M32 84C60 64 140 64 168 82C146 93 58 95 32 84Z" fill="#5f7434"/><path d="M62 76C72 50 84 26 116 8C112 18 122 22 134 22C120 30 126 52 136 75C114 82 82 82 62 76Z" fill="${c.moss}"/><path d="M64 69q34 10 70-1l3 9q-36 10-76 0z" fill="${c.cherry}"/><path d="M34 124v66" stroke-width="11"/><path d="M34 124v66" stroke="#b98248" stroke-width="5"/><circle cx="34" cy="126" r="9" fill="${c.mango}"/><circle cx="44" cy="160" r="8" fill="#e8b5ab"/><path d="M126 154l6 7M122 168l7 4M66 156l6 5M64 170l7 3" stroke-width="3"/>`)],
 cat:['14 24 176 166',g(`<path d="M22 146h156v36H22z" fill="${c.cobalt}"/><path d="M36 158h22v12H36zM72 158h22v12H72zM108 158h22v12h-22zM144 158h22v12h-22z" fill="${c.deep}"/><path d="M40 146C34 110 44 90 58 80L52 38L82 62C94 58 110 58 120 62L148 36L146 80C162 94 170 122 164 146Z" fill="#1d2130"/><path d="M50 130c10-30 8 14 18-14s6 22 18-8 4 24 18-6 8 26 18-4 6 20 18-10 2 20 14-6M64 72c10 6 4-8 16-2M118 70c8 8 8-8 20-4" stroke="#4b5470" stroke-width="3"/><circle cx="80" cy="92" r="14" fill="${c.mango}"/><circle cx="122" cy="92" r="14" fill="${c.mango}"/><ellipse cx="82" cy="93" rx="4" ry="9" fill="${c.ink}" stroke="none"/><ellipse cx="120" cy="93" rx="4" ry="9" fill="${c.ink}" stroke="none"/><path d="M94 111q3.500 5 7 0q3.500 5 7 0" stroke="#fff" stroke-width="3"/><path d="M50 124q50 20 104 0" stroke="${c.cherry}" stroke-width="8"/><circle cx="101" cy="136" r="7" fill="${c.mango}"/>`)],
 cherries:['14 12 174 176',g(`<path d="M66 116C70 76 92 44 128 28C130 62 136 90 142 112" stroke="#51652a" stroke-width="7"/><path d="M128 28C150 12 176 22 182 44C160 54 138 48 128 28Z" fill="${c.moss}"/><path d="M138 33q18 0 32 8" stroke-width="3"/><circle cx="62" cy="142" r="38" fill="${c.cherry}"/><circle cx="142" cy="140" r="36" fill="${c.tomato}"/><path d="M36 128q6-12 16-14M118 126q5-10 14-13" stroke="#f3b3a6" stroke-width="5"/>${eye(52,144,5)}${eye(76,144,5)}<path d="M60 153q4 4 8 0"/><path d="M124 142q5 4 10 0M146 142q5 4 10 0"/><path d="M136 153h8"/>`)],
 tea:['0 14 194 170',g(`${handle('M148 100C186 84 190 142 146 146',c.leaf)}<path d="M50 140C24 134 28 106 10 94L28 82C44 92 42 106 54 110Z" fill="${c.leaf}"/><path d="M70 164h58v12H70z" fill="${c.moss}"/><path d="M42 120C42 86 66 72 99 72C132 72 156 86 156 120C156 152 134 168 99 168C64 168 42 152 42 120Z" fill="${c.leaf}"/><path d="M64 80C68 58 130 58 134 80Q99 92 64 80Z" fill="${c.moss}"/><circle cx="99" cy="54" r="9" fill="${c.mango}"/>${shine('M56 112q3-12 12-17')}${eye(82,120,5.5)}${eye(114,120,5.5)}<path d="M93 130h10"/>${blush(68,131)}${blush(128,131)}<path d="M16 72q-9-8 0-17t0-13M36 62q-9-8 0-17t0-13" stroke="${c.sky}" stroke-width="5"/>`)],
 boba:['14 0 172 200',g(`<path d="M108 52L122 8l16 5-14 42z" fill="${c.cherry}"/><path d="M50 62C52 32 148 32 150 62Z" fill="#dfe8f0"/><path d="M48 70L61 181Q62 190 71 190H129Q138 190 139 181L152 70Z" fill="#d9a273"/><path d="M48 70L51 92Q76 100 100 92T149 92L152 70Z" fill="#efcaa6" stroke="none"/><path d="M48 70L61 181Q62 190 71 190H129Q138 190 139 181L152 70Z"/>${pearls}<path d="M46 60h108q5 0 5 6t-5 6H46q-5 0-5-6t5-6z" fill="${c.milk}"/>${shine('M62 86l5 44')}${eye(86,116,5.5)}${eye(116,116,5.5)}<path d="M96 125h10"/>${blush(75,127)}${blush(128,127)}`)],
 coffee:['18 4 164 192',g(`<path d="M46 50L62 180Q63 190 73 190H127Q137 190 138 180L154 50Z" fill="${c.cobalt}"/><path d="M51 92L58 150H142L149 92Z" fill="${c.milk}"/><path d="M58 81V67h12v14h12V67h12v14h12V67h12v14h12V67h12v14" stroke="${c.milk}" stroke-width="3"/><path d="M67 169h66" stroke="${c.mango}" stroke-width="6"/><path d="M56 34L62 16Q63 12 68 12H132Q137 12 138 16L144 34Z" fill="${c.milk}"/><path d="M42 34H158Q163 34 163 40V48Q163 54 158 54H42Q37 54 37 48V40Q37 34 42 34Z" fill="${c.milk}"/><path d="M112 23h12"/>${eye(84,117,5.5)}${eye(116,117,5.5)}<path d="M95 127h10"/>${blush(72,129)}${blush(128,129)}`)],
 pastry:['12 12 176 176',g(`<path d="M100 20A80 80 0 1 1 99.900 20ZM100 72A16 16 0 1 0 100.100 72Z" fill="#e2b36c" fill-rule="evenodd"/><path d="M100 27C140 26 170 56 170 92C171 106 164 110 164 122C163 134 150 130 144 142C138 154 126 148 116 158C106 166 96 154 84 158C72 160 70 148 58 146C46 142 48 130 38 124C28 116 32 104 30 94C31 56 62 27 100 27ZM100 61A27 27 0 1 0 100.100 61Z" fill="#f0a3b1" fill-rule="evenodd"/>${sprinkles}${eye(85,127,5.5)}${eye(115,127,5.5)}<path d="M95 137h10"/>${blush(67,130).replace(c.blush,c.tomato)}${blush(130,130).replace(c.blush,c.tomato)}`)],
 pizza:['14 14 172 188',g(`<path d="M36 58L59 108C57 122 55 142 63 142C70 142 70 134 73 136L96 188Q100 196 104 188L124 144C126 152 125 168 133 168C142 168 138 140 141 110L164 58Z" fill="#f1d774"/><path d="M44 66Q100 88 156 66L152 78Q100 98 49 78Z" fill="${c.tomato}" stroke="none"/><path d="M24 48C22 26 46 22 100 22S178 26 176 48C176 68 158 72 100 72S24 68 24 48Z" fill="#d9a273"/>${shine('M44 40q12-6 32-6')}${pep(70,96,10)}${pep(134,94,9)}${pep(100,158,9)}${eye(87,116,5.5)}${eye(114,116,5.5)}<path d="M96 126h9"/>${blush(78,127,.9)}${blush(124,127,.9)}`)],
 noodles:['4 0 200 196',g(`
  <path d="M34 34q-9-8 0-17M54 26q-9-8 0-17" stroke="${c.sky}" stroke-width="5"/>
  <path d="M112 74L176 8l9 7-52 66zM128 80L190 30l6 9-50 48z" fill="${c.rust}"/>
  <path d="M20 98C20 76 44 62 74 64C84 54 112 52 124 64C152 60 180 74 180 98Z" fill="#f1d774"/>
  <path d="M96 98q-4-18 10-26M112 98q-4-14 8-24M128 98q0-12 12-18t24 4M144 98q2-8 10-9t12 5M30 90q2-8 10-12" stroke-width="3.500"/>
  ${noodle('M118 74C116 62 132 52 142 40M133 76C132 66 146 58 154 48')}
  <path d="M42 84C40 62 56 50 72 54C88 58 92 74 86 86Q64 96 42 84Z" fill="#fff"/><ellipse cx="66" cy="73" rx="12" ry="10" fill="${c.mango}" stroke-width="3.500"/>
  <path d="M94 88l6-26 16 4-5 24z" fill="${c.moss}" stroke-width="3.500"/>
  <path d="M14 96H186C186 136 162 164 134 172H66C38 164 14 136 14 96Z" fill="${c.cherry}"/>
  <path d="M16 106q0 5 1 8H183q1-4 1-8" fill="${c.milk}" stroke-width="3"/>
  <path d="M64 172h72l-5 16H69z" fill="${c.deep}"/>
  ${eye(84,134)}${eye(116,134)}<path d="M94 143q6 6 12 0"/>${blush(66,144)}${blush(134,144)}${shine('M28 126q4 12 12 20')}`)],
 plate:['2 6 196 188',g(`
  <path d="M8 24q0-6 4-6t4 6v26h5V24q0-6 4-6t4 6v26h5V24q0-6 4-6t4 6v36q0 12-9 17v101q0 8-7.500 8t-7.500-8V77q-10-5-10-17Z" fill="${c.sky}"/>
  <path d="M172 24C190 36 194 78 186 108H178V178q0 7-6 7t-6-7V30q0-6 6-6Z" fill="${c.sky}"/>
  <circle cx="104" cy="104" r="68" fill="${c.milk}"/>
  <circle cx="104" cy="104" r="58" stroke="${c.cobalt}" stroke-width="7" stroke-dasharray="9 11.250" stroke-linecap="butt"/>
  <circle cx="104" cy="104" r="46" fill="#fff" stroke-width="3.500"/>
  ${eye(89,100)}${eye(119,100)}<path d="M99 111h10"/>${blush(75,112)}${blush(134,112)}
  <path d="M90 78q12-7 26-1" stroke="${c.sky}" stroke-width="4"/>`)],
 drink:['14 0 172 196',g(`
  <path d="M94 116h12v56h-12z" fill="#dfe8f0"/>
  <path d="M58 186q0-14 42-14t42 14q0 5-6 5H64q-6 0-6-5Z" fill="#dfe8f0"/>
  <path d="M20 38H180L112 120Q100 132 88 120Z" fill="#eef3f6"/>
  <path d="M33 53H167L112 116Q100 127 88 116Z" fill="#ea755b" stroke-width="3.500"/>
  <path d="M20 38H180L112 120Q100 132 88 120Z"/>
  <path d="M132 56L168 6" stroke-width="9"/><path d="M132 56L168 6" stroke="${c.rust}" stroke-width="3.500"/>
  <circle cx="158" cy="20" r="12" fill="${c.leaf}"/><circle cx="162" cy="16" r="4" fill="${c.cherry}" stroke-width="2.500"/>
  <circle cx="142" cy="42" r="12" fill="${c.leaf}"/><circle cx="146" cy="38" r="4" fill="${c.cherry}" stroke-width="2.500"/>
  <path d="M71 69h20M107 69h20" stroke-width="5.500"/>${dot(82,74,5.6)}${dot(118,74,5.6)}
  <path d="M89 90q13 10 24-3" stroke-width="5.500"/>${blush(70,87,.95,'#ffd0c4')}${blush(131,87,.95,'#ffd0c4')}`)],
 taco:['4 20 194 156',g(`
  <path d="M34 146C34 84 70 42 116 42S192 84 192 140Q192 150 182 152Z" fill="#cf9a3f"/>
  <path d="M20 118Q8 104 24 96Q18 78 38 76Q38 56 58 58Q64 38 84 46Q98 28 112 44Q132 34 138 54Q158 52 160 72Q178 76 172 94Q186 104 176 120Z" fill="${c.leaf}"/>
  <circle cx="58" cy="76" r="13" fill="${c.tomato}" stroke-width="4"/><circle cx="104" cy="58" r="13" fill="${c.tomato}" stroke-width="4"/><circle cx="146" cy="84" r="12" fill="${c.tomato}" stroke-width="4"/>
  <path d="M12 160C12 106 50 74 92 74S172 106 172 160Q172 168 164 168H20Q12 168 12 160Z" fill="#f1c95c"/>
  ${shine('M30 134q6-22 24-34')}<path d="M80 90l3 2M118 96l-2 3M146 140l3 2M40 152l3-1M136 118l3 1" stroke="#b98c1e" stroke-width="4"/>
  ${happyFace(92,126)}`)],
 disco:['12 0 180 196',g(`
  <path d="M100 4v38" stroke-width="5"/><circle cx="100" cy="34" r="6" fill="${c.mango}" stroke-width="3.500"/>
  ${tiles}<path d="M100 132V156" stroke="${c.sky}" stroke-width="5" stroke-linecap="butt"/><path d="M101.500 132V156" stroke="${c.milk}" stroke-width="3" stroke-linecap="butt"/>
  <circle cx="100" cy="114" r="74"/>
  <path d="M42 92H158V100Q156 124 134 124Q114 124 107 104Q100 99 93 104Q86 124 66 124Q44 124 42 100Z" fill="${c.ink}"/><path d="M56 102l8 12M68 101l5 8M122 102l8 12M134 101l5 8" stroke="#fff" stroke-width="4"/>
  <path d="M87 140q14 11 26-4" stroke-width="5.500"/>${blush(77,146)}${blush(124,146)}
  ${twinkle(30,38,16,'#fff')}${twinkle(174,52,12,'#fff')}${twinkle(172,178,14,'#fff')}`)],
 ticket:['0 20 200 160',`<g transform="rotate(-12 100 100)">${g(`
  <path d="M14 50H186V82A18 18 0 0 0 186 118V150H14V118A18 18 0 0 0 14 82Z" fill="#f1d774"/>
  <path d="M126 50H186V82A18 18 0 0 0 186 118V150H126Z" fill="${c.cherry}"/>
  <path d="M126 58V146" stroke="#fff" stroke-width="5" stroke-dasharray="1 12"/>
  <path d="M28 62H112M28 138H112" stroke="${c.cherry}" stroke-width="5"/>
  <path d="${star(147,101,15,7)}" fill="${c.mango}" stroke-width="3.500"/>
  ${blankFace(74,94)}`)}</g>`],
 game:['0 24 200 150',g(`
  <path d="M100 58C100 40 122 46 122 30" stroke-width="6"/>
  <path d="M46 62Q50 48 66 50M154 62Q150 48 134 50" fill="${c.deep}" stroke-width="10"/>
  <path d="M56 58H144C172 58 182 84 190 126C195 156 170 172 152 150L138 134H62L48 150C30 172 5 156 10 126C18 84 28 58 56 58Z" fill="#7ea6dd"/>
  <path d="M38 78h12v11h11v12H50v11H38v-11H27V89h11z" fill="${c.deep}" stroke-width="3.500"/>
  <circle cx="156" cy="80" r="7.500" fill="${c.mango}" stroke-width="3.500"/><circle cx="156" cy="110" r="7.500" fill="${c.tomato}" stroke-width="3.500"/><circle cx="141" cy="95" r="7.500" fill="${c.leaf}" stroke-width="3.500"/><circle cx="171" cy="95" r="7.500" fill="#fff" stroke-width="3.500"/>
  ${smugFace(99,94,16,6,'#f6c3c3')}${shine('M24 124q-3 10 0 18')}`)],
 sport:['8 2 186 194',g(`
  <circle cx="138" cy="140" r="50" fill="${c.cobalt}"/><circle cx="150" cy="112" r="6.500" fill="${c.ink}" stroke="none"/><circle cx="169" cy="120" r="6.500" fill="${c.ink}" stroke="none"/><circle cx="153" cy="132" r="6.500" fill="${c.ink}" stroke="none"/>${shine('M176 152q-4 14-16 21')}
  <g transform="rotate(-9 70 190)"><path d="M70 6C88 6 96 20 94 36C92 54 90 60 96 76C104 94 114 108 114 134C114 158 106 176 98 190H42C34 176 26 158 26 134C26 108 36 94 44 76C50 60 48 54 46 36C44 20 52 6 70 6Z" fill="#fff"/>
  <path d="M48.500 52H91.500M47 66H93" stroke="${c.cherry}" stroke-width="8" stroke-linecap="butt"/>
  ${happyFace(70,124,17,13)}</g>`)],
 book:['2 22 196 160',g(`
  <path d="M8 52Q8 46 14 46H186Q192 46 192 52V160Q192 166 186 166H112Q100 176 88 166H14Q8 166 8 160Z" fill="${c.cobalt}"/>
  <path d="M124 152v28l9-7 9 7v-28z" fill="${c.cherry}" stroke-width="4"/>
  <path d="M100 48C80 28 48 28 20 38V150C48 140 80 142 100 158C120 142 152 140 180 150V38C152 28 120 28 100 48Z" fill="#fbf7ec"/>
  <path d="M100 48V84M100 134V158"/>
  <path d="M36 54q24-7 46 4M36 68q22-6 42 2M164 54q-24-7-46 4M164 68q-22-6-42 2" stroke="${c.sky}" stroke-width="5"/>
  ${sleepyFace(100,104,30,16)}`)],
 art:['4 4 202 188',g(`
  <path d="M100 34C152 28 190 62 188 106C186 128 168 130 154 130C138 130 134 142 140 154C146 170 134 184 104 184C52 184 12 152 12 108C12 66 50 38 100 34Z" fill="#e2b36c"/>
  <circle cx="117" cy="156" r="11" fill="#fff" stroke-width="4"/>
  <circle cx="48" cy="78" r="14" fill="${c.cobalt}" stroke-width="4"/><circle cx="86" cy="58" r="14" fill="${c.cherry}" stroke-width="4"/><circle cx="60" cy="150" r="13" fill="${c.moss}" stroke-width="4"/><circle cx="166" cy="106" r="12" fill="${c.sky}" stroke-width="4"/>
  <g transform="translate(22 -12)"><path d="M122 82L160 32Q168 26 174 32Q178 38 172 44L134 92Z" fill="${c.tomato}"/><path d="M118 78l20 16-10 12-20-16z" fill="${c.sky}"/><path d="M108 90l20 16Q116 122 96 116Q104 108 108 90Z" fill="${c.mango}"/></g>
  ${smugFace(70,110,18,12,c.tomato)}`)],
 plant:['14 0 174 198',g(`
  <path d="M96 128Q92 90 62 72M102 128Q104 80 104 60M108 128Q116 104 136 94" stroke="${c.ink}" stroke-width="11"/><path d="M96 128Q92 90 62 72M102 128Q104 80 104 60M108 128Q116 104 136 94" stroke="${c.moss}" stroke-width="4"/>
  <path d="M74 84C44 92 20 76 20 44C50 40 76 54 74 84Z" fill="${c.moss}"/><path d="M32 54Q54 62 66 76" stroke-width="3.500"/>
  <path d="M104 80C78 64 76 26 102 6C130 22 132 62 104 80Z" fill="${c.leaf}"/><path d="M103 24V66M103 40l-10-8M103 40l10-8M103 56l-11-9M103 56l11-9" stroke-width="3.500"/>
  <path d="M126 106Q150 108 166 94Q186 74 172 54Q156 38 142 54Q134 68 148 74Q158 74 157 65" stroke-width="20"/><path d="M126 106Q150 108 166 94Q186 74 172 54Q156 38 142 54Q134 68 148 74Q158 74 157 65" stroke="${c.moss}" stroke-width="11"/>
  <path d="M46 134H158L146 186Q144 192 138 192H66Q60 192 58 186Z" fill="#dc8f62"/><path d="M38 116H166V136H38z" fill="#e8a67c"/>
  ${bigEye(84,157)}${bigEye(120,157)}<path d="M95 168q7 8 14 0" stroke-width="5"/>${cheeks(102,157,18,16,c.tomato)}`)],
 mystic:['14 6 172 188',g(`
  <path d="M50 160H150L164 186Q165 190 160 190H40Q35 190 36 186Z" fill="${c.mango}"/><path d="M60 146H140V162H60z" fill="${c.cherry}"/>
  <circle cx="100" cy="84" r="70" fill="#cdb9e2"/>
  <path d="M34 106C50 90 66 118 86 106S130 124 166 104C158 138 132 154 100 154S42 138 34 106Z" fill="#a98bc9" stroke="none"/>
  <circle cx="100" cy="84" r="70"/>${shine('M46 72q6-24 26-34')}
  <path d="${star(128,42,12,5.5)}" fill="${c.mango}" stroke-width="3"/>${twinkle(150,68,9,'#fff')}${twinkle(94,36,8,'#fff')}
  ${blankFace(100,88,20,17,'#f3a9bd')}<path d="M78 176h.1M100 176h.1M122 176h.1" stroke-width="8"/>`)],
 bath:['0 6 200 184',g(`
  <path d="M168 96V44Q168 26 152 26T136 42" stroke-width="15"/><path d="M168 96V44Q168 26 152 26T136 42" stroke="${c.mango}" stroke-width="6"/><path d="M136 58v.1M136 74v.1" stroke="${c.sky}" stroke-width="8"/>
  <path d="M42 160l-10 22h20l8-18zM158 160l10 22h-20l-8-18z" fill="${c.mango}"/>
  <circle cx="44" cy="80" r="18" fill="#fff"/><circle cx="112" cy="82" r="17" fill="#fff"/><circle cx="78" cy="68" r="24" fill="#fff"/><path d="M66 64q3-9 12-10" stroke="${c.sky}" stroke-width="4"/>
  <circle cx="40" cy="38" r="10" fill="${c.sky}" stroke-width="4"/><circle cx="104" cy="28" r="7.500" fill="${c.sky}" stroke-width="4"/>
  <path d="M18 98H182C182 142 166 168 140 168H60C34 168 18 142 18 98Z" fill="${c.sky}"/>
  <path d="M14 88H186Q194 88 194 96T186 104H14Q6 104 6 96T14 88Z" fill="#fff"/>
  ${sleepyFace(100,128,20,17,c.tomato)}`)],
 find:['4 2 192 192',g(`
  <path d="M100 52V40Q116 36 116 22Q114 8 99 9Q86 11 86 23" stroke-width="12"/><path d="M100 52V40Q116 36 116 22Q114 8 99 9Q86 11 86 23" stroke="${c.sky}" stroke-width="4"/>
  <path d="M72 50Q100 70 128 50L158 62Q166 66 169 76L190 146L164 156L148 112V188H52V112L36 156L10 146L31 76Q34 66 42 62Z" fill="${c.moss}"/>
  <path d="M72 50Q100 70 128 50L134 53Q100 84 66 53Z" fill="${c.mango}" stroke-width="4"/>
  <path d="M52 174H148V188H52zM14 134L10 146L36 156L41 143zM186 134L190 146L164 156L159 143z" fill="${c.mango}" stroke-width="4"/>
  <path d="M52 88l12 10 12-10 12 10 12-10 12 10 12-10 12 10 12-10" stroke="${c.milk}" stroke-width="6"/>
  ${blankFace(100,122,19,16,'#f4b8ae')}
  <path d="M126 148h16v16h-16z" fill="${c.tomato}" stroke-width="3.500"/>`)],
 landmark:['2 2 196 190',g(`
  <path d="M100 8L194 62V72H6V62Z" fill="${c.milk}"/><circle cx="100" cy="46" r="11" fill="${c.mango}" stroke-width="4"/>
  <path d="M24 72H176V92H24z" fill="${c.sky}"/>
  <path d="M34 92H166V162H34z" fill="${c.deep}"/><path d="M52 92H148V162H52z" fill="#fff" stroke-width="4"/>${[32,153].map(column).join('')}
  <path d="M22 160H178V174H22z" fill="${c.milk}"/><path d="M10 174H190V188H10z" fill="${c.sky}"/>
  ${sleepyFace(100,122,19,14)}
  <path d="M150 188Q146 172 158 170Q160 156 172 160Q184 156 184 170Q196 174 190 188Z" fill="${c.moss}" stroke-width="4"/>`)],
};
export const symbols=()=>`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${defs}</defs>${Object.entries(art).map(([k,[v,m]])=>`<symbol id="s-${k}" viewBox="${v}">${m}</symbol>`).join('')}</svg>`;
