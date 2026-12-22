// Every sprite, drawn from scratch. Swap one by replacing its function.
import {P,K} from './px.mjs';
const k=K,sp={};
const face=(p,x,y,gap=8,mouth='smile')=>{p.rect(x,y,2,3,k.ink).rect(x+gap,y,2,3,k.ink);const m=x+gap/2;
 if(mouth==='smile')p.px(m-1,y+4,k.ink).px(m,y+5,k.ink).px(m+1,y+5,k.ink).px(m+2,y+4,k.ink);if(mouth==='flat')p.rect(m-1,y+5,4,1,k.ink);
 p.rect(x-3,y+4,2,1,k.coral).rect(x+gap+3,y+4,2,1,k.coral);return p};

// ---- the blob. 32 x 34, A1's egg shape and little feet.
export function blob(mood='idle',step=0,arms=false){const p=new P(34,36);
 const l=step===1?-2:0,r=step===2?-2:0;p.rect(11,29+l,4,4,k.ink).rect(20,29+r,4,4,k.ink);
 p.ell(17.5,16,11.5,13,k.white).ell(17.5,20.5,12.8,9.5,k.white).shade(k.white,k.lgrey,17,17,13,13,.62);
 if(arms){p.rect(3,3,3,14,k.white).rect(29,3,3,14,k.white).rect(5,14,3,5,k.white).rect(27,14,3,5,k.white)}
 p.outline();const e=(x,y)=>p.rect(x,y,2,4,k.ink);
 if(mood==='idle'||mood==='talk'){e(12,13);e(21,13)}
 if(mood==='smug'){p.rect(10,14,5,1,k.ink).rect(20,14,5,1,k.ink).rect(12,15,2,2,k.ink).rect(22,15,2,2,k.ink)}
 if(mood==='happy'){for(const x of[11,20])p.art(x,13,['.##.','#..#'],{'#':k.ink})}
 if(mood==='sleep'){for(const x of[11,20])p.art(x,14,['#..#','.##.'],{'#':k.ink})}
 if(mood==='no'){p.line(10,12,14,14,k.ink).line(21,14,25,12,k.ink);p.rect(12,15,2,3,k.ink).rect(22,15,2,3,k.ink)}
 p.rect(16,18,3,2,k.pink);p.rect(8,19,3,1,k.coral).rect(24,19,3,1,k.coral);
 if(mood==='talk')p.rect(16,22,3,3,k.dred);else if(mood==='happy')p.rect(14,22,7,1,k.ink).rect(15,23,5,2,k.dred);else if(mood==='smug')p.art(14,22,['.....#','#...#.','.###..'],{'#':k.ink});else if(mood==='no')p.rect(15,23,5,1,k.ink);else p.art(15,22,['#...#','.###.'],{'#':k.ink});
 return p}
for(const m of['idle','talk','smug','happy','sleep','no'])sp['blob-'+m]=blob(m);
sp['blob-w1']=blob('happy',1);sp['blob-w2']=blob('happy',2);sp['blob-hold']=blob('happy',0,true);

// ---- things you bring back (about 40 x 40)
sp.serve=(()=>{const p=new P(36,46);p.poly([[8,25],[28,25],[19.5,44],[16.5,44]],k.tan);p.swap(k.tan,k.wood,(x,y)=>(x+y)%5===0||(x-y+50)%5===0);
 p.ell(18,22,13,6,'#c98f6b').ell(18,15,9.5,5.5,'#dcab84').ell(18.5,9,6,4.5,'#efcfa8').poly([[14,8],[17,2],[21,1],[20,4],[24,9]],'#efcfa8');
 p.shade('#c98f6b','#a06a4a',18,22,13,6,.4).shade('#dcab84','#c98f6b',18,15,9.5,5.5,.5).shade('#efcfa8','#dcab84',18,9,6,5,.6);
 p.rect(9,19,4,1,'#efcfa8').rect(12,12,3,1,k.cream).rect(16,6,2,1,k.white);p.outline();return face(p,13,19,8)})();
sp.steamer=(()=>{const p=new P(44,40);p.rr(4,20,36,16,3,k.tan).rect(4,27,36,1,k.wood).rect(4,20,36,2,k.butter);for(let x=8;x<38;x+=6)p.rect(x,23,1,4,k.wood).rect(x+3,29,1,5,k.wood);
 p.ell(22,17,14,9,k.white).poly([[18,9],[21,4],[23,4],[26,9]],k.white).rect(4,22,36,1,k.wood).shade(k.white,k.lgrey,22,16,14,9,.45);
 p.rect(8,22,28,6,null);p.rr(4,20,36,16,3,k.tan).rect(4,20,36,3,k.butter).rect(4,28,36,1,k.wood);for(let x=8;x<38;x+=6)p.rect(x,24,1,4,k.wood).rect(x+3,30,1,5,k.wood);
 p.outline();p.line(21,7,16,13,k.grey).line(23,7,28,13,k.grey);return face(p,17,13,8)})();
sp.tape=(()=>{const p=new P(46,32);p.rr(2,2,42,28,2,k.navy).rect(3,3,40,1,k.blue);p.rect(6,5,34,15,k.cream).rect(6,5,34,3,k.red).rect(6,9,34,1,k.orange).rect(6,11,34,1,k.must);p.rr(12,13,22,6,3,k.ink);
 p.ell(16,16,2.500,2.500,k.white).ell(30,16,2.500,2.500,k.white).px(15,15,k.ink).px(29,15,k.ink).rect(20,15,6,2,k.brown);p.poly([[11,30],[14,23],[32,23],[35,30]],k.blue).rect(17,26,2,2,k.ink).rect(27,26,2,2,k.ink);return p.outline()})();
sp.camera=(()=>{const p=new P(44,34);p.rect(14,2,16,7,k.lgrey).rect(5,5,6,4,k.grey).rect(34,5,5,4,k.red);p.rr(2,8,40,24,2,k.dgrey).rect(2,8,40,5,k.lgrey).rect(2,27,40,3,k.lgrey).swap(k.dgrey,k.ink,(x,y)=>(x*3+y*5)%7===0);
 p.ell(22,20,10,10,k.lgrey).ell(22,20,8.500,8.500,k.ink).ell(22,20,6,6,k.navy).ell(22,20,3.500,3.500,k.blue).rect(18,16,2,2,k.white).rect(24,23,2,1,k.sky).rect(19,4,6,3,k.sky);return p.outline()})();
sp.fish=(()=>{const p=new P(48,26);p.ell(20,13,17,8,k.sky).poly([[33,13],[45,3],[42,13],[45,23]],k.blue);p.swap(k.sky,k.white,(x,y)=>y>14).swap(k.sky,k.blue,(x,y)=>y<9);for(const x of[17,22,27])p.art(x,10,['#..','.#.','..#','..#','.#.','#..'],{'#':k.blue});
 p.line(12,7,12,19,k.navy).rect(18,3,8,3,k.red);p.outline().rect(6,10,3,3,k.white).rect(7,11,2,2,k.ink).rect(3,15,4,1,k.ink);return p})();
sp.cat=(()=>{const p=new P(42,42);p.poly([[8,18],[7,3],[17,11]],k.ink).poly([[34,18],[35,3],[25,11]],k.ink).ell(21,18,14,11,k.ink).ell(21,33,15,12,k.ink).rect(0,39,42,3,null);p.rect(6,36,30,3,k.ink);
 p.ell(14.500,17,4,4,k.must).ell(27.500,17,4,4,k.must).rect(14,14,2,6,k.ink).rect(27,14,2,6,k.ink).rect(20,22,2,1,k.pink).rect(18,24,2,1,k.lgrey).rect(22,24,2,1,k.lgrey);
 p.rect(10,27,22,3,k.red).rect(20,29,3,3,k.must).line(9,6,11,12,k.rose).line(33,6,31,12,k.rose);p.swap(k.ink,k.dgrey,(x,y)=>(x+y*3)%11===0&&y>30);return p.outline()})();
sp.ramen=(()=>{const p=new P(46,36);p.line(26,10,44,0,k.wood,2).line(24,9,40,-1,k.tan,2);p.ell(22,15,19,7,k.cream).ell(22,15,17,5.500,k.orange).ell(13,14,5,3.500,k.white).ell(13,14,2.500,1.800,k.must).ell(30,17,5,3,k.pink).ell(30,17,2,1,k.red).rect(19,11,8,3,k.dgreen);for(let x=17;x<27;x+=2)p.rect(x,15,1,3,k.butter);
 for(let y=17;y<32;y++){const w=19-(y-17)*.7-Math.max(0,y-28);p.rect(22-w,y,2*w,1,y===21||y===22?k.white:k.red)}p.ell(22,15,17,5.500,null);
 p.ell(22,15,17,5.500,k.orange).ell(13,14,5,3.500,k.white).ell(13,14,2.500,1.800,k.must).ell(30,17,5,3,k.pink).ell(30,17,2,1,k.red).rect(19,11,8,2,k.dgreen);for(let x=16;x<28;x+=2)p.rect(x,14,1,4,k.butter);
 p.swap(k.red,k.dred,(x,y)=>x>31||(x>28&&(x+y)%2===0));return p.outline()})();
sp.disco=(()=>{const p=new P(40,44);p.rect(19,0,2,5,k.dgrey).ell(20,23,18,18,k.grey);for(let y=0;y<44;y++)for(let x=0;x<40;x++)if(p.at(x,y)===k.grey){const dy=(y-23)/18,row=Math.floor((Math.asin(Math.max(-1,Math.min(1,dy)))+1.6)*5.500),hw=Math.sqrt(Math.max(0,1-dy*dy)),u=Math.asin(Math.max(-1,Math.min(1,(x-19.500)/18/Math.max(hw,.01)))),col=Math.floor((u+1.6)*4.500),h=(row*7+col*13+row*col)%9;p.px(x,y,[k.lgrey,k.grey,k.white,k.dgrey,k.lgrey,k.sky,k.grey,k.pink,k.dgrey][h])}
 p.shade(k.lgrey,k.grey,20,23,18,18,.5).shade(k.white,k.lgrey,20,23,18,18,.4);p.outline();for(const[x,y]of[[10,14],[27,30]])p.rect(x-3,y,7,1,k.white).rect(x,y-3,1,7,k.white);return p})();
sp.vinyl=(()=>{const p=new P(42,42);p.ell(21,21,19,19,k.ink);for(let y=0;y<42;y++)for(let x=0;x<42;x++)if(p.at(x,y)){const d=Math.hypot(x-20.500,y-20.500),a=Math.atan2(y-20.500,x-20.500);if(d>8&&Math.floor(d)%3===0)p.px(x,y,Math.abs(Math.sin(a*1-.8))<.3?k.grey:k.dgrey)}p.ell(21,21,7,7,k.red).ell(21,21,5,5,k.must).ell(21,21,1.500,1.500,k.ink);return p.outline(k.brown)})();
sp.flip=(()=>{const p=new P(30,52);p.rr(3,2,22,23,3,k.lgrey).rr(3,27,22,23,3,k.lgrey).rect(6,24,16,4,k.grey).rect(6,5,16,16,k.ink).rect(7,6,14,14,k.mint).shade(k.lgrey,k.grey,14,26,14,30,.6);p.rect(23,0,3,8,k.dgrey);face(p,10,10,7);p.rr(9,29,10,6,2,k.grey).rect(12,31,4,2,k.white);for(let j=0;j<4;j++)for(let i=0;i<3;i++)p.rect(6+i*6,37+j*3,4,2,j===0&&i===0?k.green:j===0&&i===2?k.red:k.white);return p.outline()})();
sp.handheld=(()=>{const p=new P(34,50);p.rr(2,2,30,46,3,k.butter).shade(k.butter,k.must,17,25,17,24,.7);p.rr(5,5,24,20,2,k.dgrey).rect(8,8,18,14,k.green).rect(8,8,18,1,k.dgreen);p.art(12,11,['..##..','.#..#.','.#..#.','######','#.##.#','..##..','.#..#.'],{'#':k.dgreen});p.rect(6,32,10,4,k.ink).rect(9,29,4,10,k.ink);p.ell(27,31,2.600,2.600,k.red).ell(22,35,2.600,2.600,k.red);p.rect(11,42,4,1,k.brown).rect(17,42,4,1,k.brown);for(let i=0;i<3;i++)p.line(24+i*2,45,26+i*2,41,k.brown);return p.outline()})();
sp.ticket=(()=>{const p=new P(48,26);p.rect(2,2,44,22,k.must).rect(4,4,40,18,k.butter).rect(5,5,38,16,k.must);for(let y=3;y<24;y+=4)p.rect(2,y,1,2,null).rect(45,y,1,2,null);for(let y=4;y<22;y+=3)p.rect(35,y,1,2,k.brown);
 const f={o:['###','#.#','###'],n:['##.','#.#','#.#'],e:['###','##.','###']};p.art(9,7,['.#..##..#...#.#.###','#.#.#.#.##.##.#..#.','###.#.#.#.#.#.#..#.','#.#.#.#.#...#.#..#.','#.#.##..#...#.#..#.'],{'#':k.brown});p.rect(9,14,20,1,k.brown).rect(9,16,14,2,k.dred);p.rect(38,8,3,9,k.dred);return p.outline()})();
const starp=(R,r,c,s=44)=>{const p=new P(s,s),pts=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r:R;pts.push([s/2+q*Math.cos(a),s/2+1+q*Math.sin(a)])}return p.poly(pts,c)};
sp.star=(()=>{const p=starp(21,10,k.red);p.put(starp(16,7.500,k.cream),0,0).put(starp(11.500,5.500,k.red),0,0).put(starp(7,3.300,k.cream),0,0);return p.outline()})();
sp.soda=(()=>{const p=new P(18,48);p.rect(7,2,5,4,k.red).rect(7,6,5,8,k.dteal).poly([[7,13],[12,13],[16,21],[16,44],[3,44],[3,21]],k.dteal).rect(3,23,13,10,k.red).rect(3,25,13,1,k.cream).rect(3,31,13,1,k.cream).rect(6,27,7,2,k.cream).rect(4,18,2,4,k.teal).rect(4,34,2,8,k.teal);return p.outline()})();
sp.phone=(()=>{const p=new P(24,50);p.rr(5,2,14,12,4,k.red).rr(5,36,14,12,4,k.red).rr(4,8,7,34,3,k.red).shade(k.red,k.dred,11,24,9,26,.62).rect(6,5,3,3,k.coral).rect(5,14,1,18,k.coral);p.rect(15,6,2,1,k.ink).rect(15,9,2,1,k.ink).rect(15,41,2,1,k.ink).rect(15,44,2,1,k.ink);return p.outline()})();
sp.walkman=(()=>{const p=new P(38,46);p.rr(3,6,30,36,2,k.blue).rect(3,6,30,3,k.sky).rect(4,37,28,3,k.navy);p.rect(7,12,22,18,k.navy).rect(9,14,18,14,k.must).rect(9,14,18,3,k.cream);p.ell(14,22,3,3,k.ink).ell(22,22,3,3,k.ink).px(13,21,k.white).px(21,21,k.white);p.rect(8,32,9,2,k.white);p.rect(33,12,2,5,k.orange).rect(33,19,2,5,k.lgrey).rect(33,26,2,5,k.lgrey);p.rect(26,2,3,4,k.dgrey);return p.outline()})();
sp.orange=(()=>{const p=new P(36,36);p.ell(18,18,16,16,k.orange).ell(18,18,14,14,k.cream).ell(18,18,12.500,12.500,k.must);for(let i=0;i<4;i++){const a=i*Math.PI/4;p.line(18+12*Math.cos(a),18+12*Math.sin(a),18-12*Math.cos(a),18-12*Math.sin(a),k.cream)}p.swap(k.must,k.orange,(x,y)=>(x*5+y*3)%8===0);return p.outline()})();
sp.lamp=(()=>{const p=new P(24,60);p.poly([[8,3],[16,3],[20,40],[4,40]],k.purp);p.ell(12,14,3,4,k.coral).ell(11,25,4,5,k.orange).ell(14,35,4,4,k.coral).rect(10,12,1,2,k.pink).rect(8,22,1,3,k.butter);p.rect(8,1,8,4,k.grey).poly([[4,40],[20,40],[16,48],[21,57],[3,57],[8,48]],k.grey).shade(k.grey,k.dgrey,12,48,9,20,.4);return p.outline()})();
sp.plant=(()=>{const p=new P(34,56);p.rect(16,20,2,20,k.dgreen).line(17,34,8,28,k.green,2).line(17,32,26,26,k.green,2);for(let i=0;i<12;i++){const a=i*Math.PI/6;p.ell(17+9*Math.cos(a),14+9*Math.sin(a),3.500,3.500,i%2?k.must:k.butter)}p.ell(17,14,6.500,6.500,k.brown).swap(k.brown,k.wood,(x,y)=>(x+y)%2===0&&y<22);p.poly([[7,40],[27,40],[24,54],[10,54]],k.red).rect(6,38,22,4,k.coral);return p.outline()})();
sp.console=(()=>{const p=new P(64,30);p.poly([[6,8],[58,8],[62,18],[2,18]],k.cream).rect(2,18,60,9,k.lgrey).rect(2,20,60,2,k.dred).rect(20,3,24,8,k.navy).rect(22,1,20,6,k.must).rect(24,3,16,2,k.red);p.rect(8,11,6,4,k.red).rect(50,11,6,4,k.dgrey).rect(7,23,9,2,k.ink).rect(48,23,9,2,k.ink).rect(30,24,4,1,k.red);return p.outline()})();
sp.pad=(()=>{const p=new P(40,20);p.rr(2,3,36,14,2,k.dred).rect(4,5,32,10,k.butter).rect(8,8,7,3,k.ink).rect(10,6,3,7,k.ink).ell(26,11,2.500,2.500,k.red).ell(32,11,2.500,2.500,k.red).rect(18,11,4,1,k.ink);return p.outline()})();
sp.tapes=(()=>{const p=new P(52,40),c=[[k.red,k.cream],[k.must,k.brown],[k.teal,k.cream],[k.navy,k.orange],[k.cream,k.red]];c.forEach(([a,b],i)=>{const x=[3,1,4,2,5][i];p.rect(x,2+i*7.500,46,7,a).rect(x+5,4+i*7.500,24,3,b).rect(x+36,4+i*7.500,3,3,k.ink).rect(x+41,4+i*7.500,3,3,k.ink)});return p.outline()})();
sp.lantern=(()=>{const p=new P(36,48);p.rect(17,0,1,6,k.ink).ell(18,24,15,16,k.red);for(const d of[4,9,13])p.swap(k.red,k.dred,(x,y)=>Math.abs(Math.abs(x-17.500)-d*Math.sqrt(Math.max(0,1-((y-24)/16)**2)))<.6);p.rect(11,6,14,4,k.ink).rect(11,38,14,4,k.ink).rect(17,42,2,5,k.must).rect(9,15,3,6,k.coral);return p.outline()})();

// ---- big furniture
export function cabinet(a,b,c){const p=new P(84,150);p.poly([[10,12],[74,12],[74,34],[80,40],[80,146],[4,146],[4,40],[10,34]],a);p.poly([[74,12],[74,34],[80,40],[80,146],[70,146],[70,12]],b);p.rect(12,4,60,17,k.ink).rect(14,6,56,13,k.butter).rect(14,6,56,2,k.white);
 p.art(22,9,['###.###.###.#.#.###.##.','#...#.#.#.#.#.#.#...#.#','###.#.#.###.##..##..#.#','..#.#.#.#...#.#.#...#.#'].map(()=>''),{});p.put(starp(5,2.400,k.red,12),20,6).put(starp(5,2.400,k.red,12),52,6).rect(34,10,16,2,k.red).rect(34,14,16,2,k.orange);
 p.rect(12,26,56,46,k.ink).rr(16,29,48,38,3,c);for(let y=30;y<66;y+=2)p.swap(c,k.navy,(x,yy)=>yy===y&&(x+y)%4===0);
 for(const[x,y,q]of[[22,34,k.red],[32,34,k.must],[42,34,k.red],[52,34,k.must],[27,42,k.mint],[37,42,k.pink],[47,42,k.mint]])p.art(x,y,['.##.','####','#..#'],{'#':q});p.art(38,58,['..#..','.###.','#####'],{'#':k.white}).rect(40,52,1,3,k.white);
 p.poly([[6,72],[70,72],[76,86],[2,86]],k.cream).rect(2,86,74,4,k.lgrey).rect(18,76,2,6,k.ink).ell(19,75,3,3,k.red).ell(42,79,2.600,2.600,k.red).ell(50,79,2.600,2.600,k.must).ell(58,79,2.600,2.600,k.blue);
 p.rect(14,96,46,38,b).rect(16,98,42,34,a).rect(28,104,18,14,k.dgrey).rect(31,107,4,6,k.ink).rect(39,107,4,6,k.ink).rect(32,109,2,2,k.red).rect(40,109,2,2,k.red);p.rect(4,140,72,6,k.brown);return p.outline()}
sp['cab-mint']=cabinet(k.mint,k.teal,k.navy);sp['cab-pink']=cabinet(k.pink,k.rose,k.dteal);

// A TV with a hole for a live screen. Returns the sprite and the screen's box.
export function tv(W,H,panel){const p=new P(W,H+34),y0=22,cx=W*.42;p.line(cx,y0,cx-W*.17,1,k.lgrey,2).line(cx,y0,cx+W*.17,3,k.lgrey,2).ell(cx,y0+1,W*.07,5,k.dgrey);p.rect(cx-W*.17,0,3,3,k.red).rect(cx+W*.17,2,3,3,k.red);
 p.rr(1,y0,W-2,H,5,k.wood);for(let y=y0;y<y0+H;y++)for(let x=0;x<W;x++)if(p.at(x,y)===k.wood){const g=Math.sin(y*.9+Math.sin(x*.045)*2.200);if(g>.75)p.px(x,y,k.brown);else if(g<-.85)p.px(x,y,k.tan)}
 p.rect(4,y0+1,W-8,1,k.tan);const sx=7,sy=y0+7,sw=W-panel-14,sh=H-14;p.rr(sx,sy,sw,sh,5,k.ink).rr(sx+2,sy+2,sw-4,sh-4,5,k.dgrey);const s={x:sx+5,y:sy+5,w:sw-10,h:sh-10};p.rr(s.x-1,s.y-1,s.w+2,s.h+2,5,k.ink);
 const px=W-panel-2,pw=panel-5;p.rect(px,sy,pw,sh,k.ink).rect(px+1,sy+1,pw-2,sh-2,k.lgrey);const mid=px+pw/2,R=Math.min(pw/2-3,sh*.13);
 [[sy+sh*.18,-.8],[sy+sh*.48,.6]].forEach(([y,a])=>{p.ell(mid,y,R,R,k.ink).ell(mid,y,R-1.500,R-1.500,k.grey).line(mid-.5,y,mid+(R-2)*Math.sin(a),y-(R-2)*Math.cos(a),k.white,R>7?2:1)});for(let y=Math.round(sy+sh*.68);y<sy+sh-4;y+=3)p.rect(px+4,y,pw-8,1,k.dgrey);
 p.rect(W*.1,y0+H,W*.08,8,k.brown).rect(W*.82,y0+H,W*.08,8,k.brown);p.outline();return {p,s}}

// ---- grounds
export function wavy(w,h,cols,band=11,amp=9,len=34){const p=new P(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=y+x*.32+amp*Math.sin(x/len*2+y/60)+amp*.5*Math.sin(x/len*.9+1);const t=v/band,i=Math.floor(t),n=cols.length;p.px(x,y,cols[((i%n)+n)%n])}return p}
export function floor(w,h,a,b,s=.055){const p=new P(w,h);for(let y=0;y<h;y++){const z=1/(y+46);for(let x=0;x<w;x++){const u=Math.floor((x-w/2)*z*4.2+100.5),v=Math.floor(z*620+100);p.px(x,y,(u+v)%2?a:b)}}for(let x=0;x<w;x++)p.px(x,0,k.ink);return p}
export function city(){const W=195,H=422,p=new P(W,H,k.tan);
 const vs=[[58,78],[150,170]],hs=[[60,80],[170,190],[290,310],[390,410]];
 p.swap(k.tan,k.butter,(x,y)=>x%8===0||y%8===0);
 const road=k.dgrey;vs.forEach(([a,b])=>p.rect(a,0,b-a,H,road));hs.forEach(([a,b])=>p.rect(0,a,W,b-a,road));
 vs.forEach(([a,b])=>{for(let y=0;y<H;y+=10)if(!hs.some(([c,d])=>y>c-8&&y<d+4))p.rect((a+b)/2-1,y,1,5,k.must);p.swap(k.tan,k.cream,(x)=>x===a-1||x===b).swap(k.butter,k.cream,(x)=>x===a-1||x===b)});
 hs.forEach(([a,b])=>{for(let x=0;x<W;x+=10)if(!vs.some(([c,d])=>x>c-8&&x<d+4))p.rect(x,(a+b)/2-1,5,1,k.must)});
 vs.forEach(([a,b])=>hs.forEach(([c,d])=>{for(let i=a+2;i<b-2;i+=4)p.rect(i,c-6,2,5,k.cream).rect(i,d+1,2,5,k.cream);for(let j=c+2;j<d-2;j+=4)p.rect(a-6,j,5,2,k.cream).rect(b+1,j,5,2,k.cream)}));
 const bld=(x,y,w,h,r,r2,wall,o={})=>{const f=16;p.rect(x-1,y-1,w+2,h+2,k.ink).rect(x,y,w,h-f,r).rect(x,y,w,2,r2).rect(x,y,2,h-f,r2).rect(x+3,y+3,w-6,h-f-6,r).swap(r,r2,(a,b)=>a>x+3&&a<x+w-4&&b>y+3&&b<y+h-f-3&&(a+b)%6===0&&(a-b+400)%4===0);
  p.rect(x,y+h-f,w,f,wall).rect(x,y+h-f,w,1,k.ink);const n=Math.floor((w-4)/8);for(let i=0;i<n;i++)p.rect(x+4+i*8,y+h-f+3,4,5,o.lit&&i%2?k.butter:k.navy).rect(x+4+i*8,y+h-f+3,4,1,k.sky);
  const d=x+Math.floor(w/2)-3;p.rect(d,y+h-7,6,7,k.ink).rect(d+1,y+h-6,4,6,k.brown);if(o.awn)for(let i=0;i<w;i++)p.rect(x+i,y+h-f+9,1,3-(i%4===0?1:0),Math.floor(i/3)%2?k.cream:o.awn);
  if(o.tank){const q=x+w-15,z=y+3;p.rect(q,z+2,10,9,k.wood).poly([[q-1,z+3],[q+5,z-3],[q+11,z+3]],k.brown).rect(q+2,z+3,1,8,k.brown).rect(q+6,z+3,1,8,k.brown)}if(o.ac)p.rect(x+6,y+6,8,6,k.lgrey).rect(x+7,y+8,6,1,k.dgrey).rect(x+7,y+10,6,1,k.dgrey)};
 bld(3,4,24,46,k.rose,k.pink,k.dred,{ac:1});bld(30,12,22,38,k.teal,k.mint,k.dteal);bld(84,18,24,32,k.purp,k.lilac,k.navy);bld(111,14,34,38,k.must,k.butter,k.red,{awn:k.red,lit:1});bld(176,6,24,44,k.coral,k.pink,k.dred,{ac:1});
 bld(3,88,24,34,k.must,k.butter,k.orange,{awn:k.teal});bld(30,86,22,36,k.lgrey,k.white,k.grey,{ac:1});bld(3,128,48,34,k.red,k.coral,k.dred,{tank:1,lit:1});
 bld(176,88,24,72,k.teal,k.mint,k.dteal,{ac:1});bld(3,198,48,40,k.lilac,k.white,k.purp,{tank:1});bld(3,244,22,38,k.coral,k.pink,k.red,{awn:k.must});bld(29,244,22,38,k.sky,k.white,k.blue);
 bld(84,198,28,42,k.coral,k.pink,k.dred,{awn:k.cream,ac:1});bld(115,198,29,42,k.mint,k.white,k.teal,{lit:1});bld(84,246,60,38,k.must,k.butter,k.brown,{tank:1,lit:1,awn:k.red});bld(176,198,24,84,k.rose,k.pink,k.dred,{ac:1});
 bld(3,318,48,64,k.teal,k.mint,k.dteal,{tank:1});bld(84,318,60,64,k.red,k.coral,k.dred,{tank:1,ac:1});bld(176,318,24,64,k.must,k.butter,k.orange);
 // park with a pond
 p.rect(82,86,64,78,k.green).swap(k.green,k.dgreen,(x,y)=>(x*7+y*13)%23===0);p.ell(114,126,22,15,k.ink).ell(114,126,21,14,k.blue).ell(113,124,18,11,k.sky).swap(k.sky,k.white,(x,y)=>(y%5===0&&(x+y)%9<3));p.rect(106,125,6,2,k.orange).rect(105,124,1,4,k.orange).rect(120,130,5,2,k.red).rect(125,129,1,4,k.red);
 const tree=(x,y)=>{p.rect(x-1,y+5,3,4,k.brown).ell(x+.5,y+.5,6.500,6,k.ink).ell(x+.5,y+.5,5.500,5,k.dgreen).ell(x-.5,y-.5,4,3.500,k.green).rect(x-2,y-3,2,1,k.butter)};[[90,94],[104,97],[138,95],[89,112],[139,112],[90,152],[104,155],[122,154],[138,150]].forEach(a=>tree(...a));
 const car=(x,y,c,d,v)=>{const q=v?[9,15]:[15,9];p.rr(x-1,y-1,q[0]+2,q[1]+2,2,k.ink).rr(x,y,q[0],q[1],2,c);v?p.rect(x+1,y+3,7,3,k.sky).rect(x+1,y+10,7,2,k.sky).rect(x+1,y,2,1,k.butter).rect(x+6,y,2,1,k.butter):p.rect(x+3,y+1,3,7,k.sky).rect(x+10,y+1,2,7,k.sky)};car(20,62,k.orange,0);car(116,181,k.mint,0);car(59,216,k.red,0,1);car(160,96,k.must,0,1);car(100,292,k.pink,0);
 // the place: a cone on the roof
 const q=new P(18,21);q.poly([[4,11],[14,11],[9.500,20],[8.500,20]],k.butter).ell(9,10,7,3.500,'#c98f6b').ell(9,6.500,5,3,'#dcab84').ell(9,3.500,3,2.500,'#efcfa8').outline();p.put(q,119,6);return p}
export function mini(step=0){const p=new P(18,21);p.rect(5,17-(step===1?1:0),3,3,k.ink).rect(10,17-(step===2?1:0),3,3,k.ink).ell(9,9.500,6.500,8,k.white).ell(9,12,7.300,5.500,k.white).shade(k.white,k.lgrey,9,10,7.500,8,.6).outline();return p.rect(6,8,1,3,k.ink).rect(11,8,1,3,k.ink).rect(8,11,2,1,k.pink).rect(8,13,2,1,k.ink).rect(4,11,1,1,k.coral).rect(13,11,1,1,k.coral)}
// 9-slice window and button frames
export function frame(fill,hi,lo,btn){const p=new P(12,12,fill);p.rect(0,0,12,1,k.ink).rect(0,11,12,1,k.ink).rect(0,0,1,12,k.ink).rect(11,0,1,12,k.ink).rect(1,1,10,1,hi).rect(1,1,1,10,hi).rect(1,btn?9:10,10,btn?2:1,lo).rect(10,1,1,10,lo);for(const[x,y]of[[0,0],[11,0],[0,11],[11,11]])p.px(x,y,null);for(const[x,y]of[[1,1],[10,1],[1,10],[10,10]])p.px(x,y,k.ink);return p}
export const icons={quest:new P(16,14).rect(1,4,14,10,k.brown).rect(3,6,8,6,k.sky).rect(12,6,2,2,k.must).rect(12,9,2,2,k.must).line(7,3,4,0,k.ink).line(8,3,11,0,k.ink),
 shelf:new P(16,14).rect(1,2,3,9,k.red).rect(5,1,3,10,k.must).rect(9,3,3,8,k.teal).rect(13,4,2,7,k.navy).rect(0,11,16,2,k.brown),
 you:new P(16,14).ell(8,7,6,7,k.white).outline().rect(5,6,1,3,k.ink).rect(10,6,1,3,k.ink).rect(7,9,2,1,k.pink)};
export default sp;
