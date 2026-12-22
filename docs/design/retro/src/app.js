const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
if(window.top===window)document.documentElement.classList.add('solo');
const still=matchMedia('(prefers-reduced-motion: reduce)').matches,wait=t=>new Promise(r=>setTimeout(r,still?0:t));
const sp=k=>`<span class="sp s-${k}" aria-hidden="true"></span>`;
const phones={quest:$('#p-quest'),map:$('#p-map'),get:$('#p-get'),shelf:$('#p-shelf')};
const seed=[
 {id:'camera',name:'Flashbulb Room',what:'photobooth bar, lower east side',date:'18 dec',note:'three poses. we panicked on the first one.'},
 {id:'steamer',name:'The Doyers Window',what:'pork and chive dumplings, chinatown',date:'12 dec',note:'ate twelve. told everyone eight.'},
 {id:'tape',name:'The Basement Record Shop',what:'records and tapes, east village',date:'10 dec',note:'bought a tape. do not own a tape player.'},
 {id:'fish',name:'Pier 9 Fish Counter',what:'tinned fish bar, red hook',date:'6 dec',note:'fish.'},
 {id:'cat',name:'Fourth Street Deli',what:'egg and cheese, east village',date:'2 dec',note:"the cat's name is receipt."}];
const S={};
const img={};const load=Promise.all(Object.entries(ART).map(([k,u])=>new Promise(r=>{const i=img[k]=new Image();i.onload=r;i.src=u})));
function go(n){Object.entries(phones).forEach(([k,p])=>p.classList.toggle('on',k===n))}
function toast(p,t){const e=$('.toast',p);e.textContent=t;e.classList.add('on');clearTimeout(e.t);e.t=setTimeout(()=>e.classList.remove('on'),2200)}

// ---- the TV: 8 frames a second, like it should be
const tv=$('#tv'),T=tv.getContext('2d'),W=tv.width,H=tv.height,stars=[...Array(16)].map((_,i)=>[(i*37+9)%W,(i*23+5)%(H-22),i%4]);
let ch='quest',f=0;
function noise(){for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2){T.fillStyle=['#5e5660','#6f6770','#827a80','#4d4650'][Math.random()*4|0];T.fillRect(x,y,2,2)}}
function draw(){
 if(ch==='static')noise();
 else if(ch==='off'){T.fillStyle='#26345f';T.fillRect(0,0,W,H);T.drawImage(img['blob-sleep'],W/2-17|0,18);T.fillStyle='#f6d27a';[[0,0],[4,-6]].forEach(([a,b],i)=>{if((f>>2)%3>i){const x=(W/2|0)+18+a*2,y=20+b;T.fillRect(x,y,4,1);T.fillRect(x+2,y+1,1,1);T.fillRect(x+1,y+2,1,1);T.fillRect(x,y+3,4,1)}})}
 else{['#26345f','#3b3f75','#6a4a8c','#c96f78','#ec7a5c'].forEach((c,i)=>{T.fillStyle=c;T.fillRect(0,i*H/5|0,W,H/5+1|0)});
  stars.forEach(([x,y,q])=>{if((f+q*3)%12<9&&y<H*.55){T.fillStyle='#fbeecb';T.fillRect(x,y,1,1);if(q===0&&f%12<4)T.fillRect(x-1,y,3,1),T.fillRect(x,y-1,1,3)}});
  T.drawImage(img.serve,(W-36)/2|0,8+((f>>2)%2))}
 f++}
function channel(c,cc){ch=c;$('.cc span').textContent=cc;if(still)draw()}
async function flip(c,cc){channel('static','...');await wait(520);channel(c,cc)}

const quest=$('.yes'),why=$('.why');
function offer(){quest.hidden=false;why.hidden=true;$('.why h2').textContent='why not?';$('.chips').hidden=false;$('.undo').textContent='wait, show me again'}
$('#no').onclick=()=>{quest.hidden=true;why.hidden=false;flip('off','fine.');$('.chip').focus({preventScroll:true})};
$$('.chip').forEach(b=>b.onclick=()=>{$('.why h2').textContent=`${b.textContent}. noted. next one's tomorrow.`;$('.chips').hidden=true;$('.undo').textContent='undo';$('.undo').focus({preventScroll:true})});
$('.undo').onclick=()=>{offer();flip('quest',"trust me on this one");$('#no').focus({preventScroll:true})};
$('#yes').onclick=async()=>{S.accepted=true;channel('quest','on it!');await wait(600);go('map')};

// ---- the town: walk the dots, eat the dots
const M=$('#walk').getContext('2d'),way=[[160,212],[160,180],[68,180],[68,70],[128,70],[128,62]];
const path=[];way.slice(1).forEach(([x,y],i)=>{let [a,b]=way[i];while(a!==x||b!==y){path.push([a,b]);a+=Math.sign(x-a);b+=Math.sign(y-b)}});path.push(way.at(-1));
function town(n){M.clearRect(0,0,195,422);for(let i=8;i<path.length-6;i+=8)if(i>n+4){const[x,y]=path[i];M.fillStyle='#2a1a20';M.fillRect(x-2,y-2,4,4);M.fillStyle=i%40===0?'#ec7a5c':'#f6d27a';M.fillRect(x-1,y-1,2,2)}
 const[x,y]=path[n];M.fillStyle='rgba(42,26,32,.45)';M.fillRect(x-6,y+3,12,2);M.drawImage(img[n&&S.walking?(n>>2)%2?'m1':'m2':'m0'],x-9,y-16)}
let run=0;
function walk(to,done){const me=++run;S.walking=true;let last=0;(function s(t){if(me!==run)return;if(still)S.n=to;if(t-last>15){last=t;S.n=Math.min(to,S.n+1);town(S.n)}if(S.n<to)requestAnimationFrame(s);else{S.walking=false;town(S.n);done()}})(0)}
const here=$('#here'),left=$('#p-map .sub'),talk=t=>{$('#p-map .talk p').textContent=t},far=Math.round(path.length*.55);
function mapReset(){run++;Object.assign(S,{n:0,stage:0,walking:false});town(0);here.disabled=false;here.textContent="i'm here";left.textContent='850 m. 12 min walk. closes 9 pm.';talk("this way. i'm fairly sure.")}
here.onclick=()=>{
 if(S.stage===0){here.disabled=true;talk('walking...');walk(far,()=>{talk('380 m away. not yet.');left.textContent='380 m to go. 5 min walk.';here.textContent='keep walking';S.stage=1;here.disabled=false})}
 else if(S.stage===1){here.disabled=true;talk('walking...');walk(path.length-1,()=>{talk('40 m away. that counts.');left.textContent='under the escalator. look for the cone.';here.textContent='check in';S.stage=2;here.disabled=false})}
 else{go('get');const r=$('.rise');r.style.animation='none';r.offsetWidth;r.style.animation=''}};
$('#drop').onclick=()=>{mapReset();S.accepted=false;go('quest');channel('quest','put it back. no hard feelings.')};

// ---- item get
const save=n=>{if(!S.saved){S.saved=true;S.note=n}shelf(0);go('shelf');toast(phones.shelf,'six. look at you.')};
$('#save').onclick=()=>save($('textarea').value.trim());$('#skip').onclick=()=>save('');

// ---- shelf
const all=()=>(S.saved?[{id:'serve',name:'Tsuru Tea Counter',what:'hojicha soft serve, flushing',date:'21 dec',note:S.note||'no note. just the cone.'}]:[]).concat(seed);
function shelf(sel){const a=all();$('.head p').textContent=`${a.length} of 31 days`;
 $('.shelf').innerHTML=[...Array(9)].map((_,i)=>a[i]?`<button class="slot ${i===sel?'sel':''}" data-i="${i}" aria-pressed="${i===sel}" aria-label="${a[i].name}">${sp(a[i].id)}</button>`:'<span class="slot"></span>').join('');
 $$('.shelf button').forEach(b=>b.onclick=()=>{shelf(+b.dataset.i);$(`.shelf [data-i="${b.dataset.i}"]`).focus({preventScroll:true})});
 const d=$('.desc'),it=a[sel];$('b',d).textContent=it.name;$('.sub',d).textContent=`${it.what}. ${it.date}.`;$('.q',d).textContent=it.note;
 $('.list ul').innerHTML=a.map(i=>`<li>${sp(i.id)}<span><b>${i.name}</b><span class="sub">${i.what}</span></span><span class="sub">${i.date}</span></li>`).join('')}
$$('.seg button').forEach(b=>b.onclick=()=>{const l=b.dataset.v==='list';$$('.seg button').forEach(q=>q.setAttribute('aria-pressed',q===b));$('.list').hidden=!l;$('.shelf').hidden=$('.desc').hidden=l});

$$('.dock').forEach(d=>d.onclick=e=>{const b=e.target.closest('button');if(!b)return;const t=b.dataset.t;t==='you'?toast(d.closest('.phone'),"your page isn't drawn yet."):go(t==='quest'&&S.accepted&&!S.saved?'map':t)});
function tab(n){$$('.view').forEach(v=>v.hidden=v.id!=='v-'+n);$$('.bar [role=tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===n));if(window.top===window)scrollTo(0,0)}
$$('.bar [role=tab]').forEach(b=>b.onclick=()=>tab(b.dataset.v));
function reset(){Object.assign(S,{accepted:false,saved:false,note:''});$('textarea').value='';offer();channel('quest',"trust me on this one");mapReset();shelf(0);go('quest')}
$('.again').onclick=()=>{tab('app');reset()};$$('[data-app]').forEach(b=>b.onclick=()=>{tab('app');go('quest')});
load.then(()=>{reset();draw();if(!still)setInterval(()=>{if(tv.offsetParent&&!document.hidden)draw()},125);document.documentElement.dataset.ready=1});
if(location.hash)tab(location.hash.slice(1));
