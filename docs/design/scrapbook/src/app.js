const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
if(window.top===window)document.documentElement.classList.add('solo');
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const use=(k,c='stk')=>`<svg class="${c}" aria-hidden="true"><use href="#b-${k}"/></svg>`;
const ratio=k=>{const v=$('#s-'+k).getAttribute('viewBox').split(' ');return v[3]/v[2]};
const phones={quest:$('#p-quest'),map:$('#p-map'),stick:$('#p-stick'),journal:$('#p-journal')};

// x and y are % of the page, w is px. Sample entries.
const seed=[
 {id:'strip',x:20,y:28.5,w:92,r:-7,name:'Flashbulb Room',what:'photobooth bar · lower east side',date:'fri 18 dec',note:'three poses. we panicked on the first one.',cap:'we panicked'},
 {id:'dumpling',x:76,y:27,w:138,r:5,name:'The Doyers Window',what:'pork and chive dumplings · chinatown',date:'sat 12 dec',note:'ate twelve. told everyone eight.',cap:'told them 8'},
 {id:'tape',x:29,y:76,w:146,r:-9,name:'The Basement Record Shop',what:'records and tapes · east village',date:'thu 10 dec',note:'bought a tape. do not own a tape player.',cap:'no tape player'},
 {id:'fish',x:70,y:62,w:166,r:-6,name:'Pier 9 Fish Counter',what:'tinned fish bar · red hook',date:'sun 6 dec',note:'fish.',cap:'fish.'},
 {id:'cat',x:78,y:78,w:118,r:6,name:'Fourth Street Deli',what:'egg and cheese · east village',date:'wed 2 dec',note:"the cat's name is receipt.",cap:'receipt'}];
const S={};
const serve=()=>({id:'serve',...(S.placed||{x:50,y:46}),w:112,r:5,name:'Tsuru Tea Counter',what:'hojicha soft serve · flushing',date:'mon 21 dec',note:S.note||'no note. just the sticker.'});
function go(n){
 Object.entries(phones).forEach(([k,p])=>p.classList.toggle('on',k===n));
 if(innerWidth>699&&innerWidth<1240&&window.top===window)phones[n].scrollIntoView({block:'nearest',behavior:still?'auto':'smooth'});
}
function toast(p,t){const e=$('.toast',p);if(!e)return;e.textContent=t;e.classList.add('on');clearTimeout(e.t);e.t=setTimeout(()=>e.classList.remove('on'),2400)}

// Press, lift, tilt with speed, slap down. A short press is a tap. Arrow keys move it too.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function drag(el,{tap,drop}={}){
 let sx=null,sy,ox,oy,sc,moved=false,lx;
 const place=(px,py)=>{const x=clamp(px/el.offsetParent.offsetWidth*100,8,92),y=clamp(py/el.offsetParent.offsetHeight*100,8,94);el.style.left=x+'%';el.style.top=y+'%';drop?.(x,y)};
 el.addEventListener('pointerdown',e=>{if(e.button)return;const par=el.offsetParent;sc=par.getBoundingClientRect().width/par.offsetWidth;sx=lx=e.clientX;sy=e.clientY;ox=el.offsetLeft;oy=el.offsetTop;moved=false;el.setPointerCapture(e.pointerId);el.classList.remove('slap')});
 el.addEventListener('pointermove',e=>{if(sx===null)return;const dx=(e.clientX-sx)/sc,dy=(e.clientY-sy)/sc;if(!moved&&Math.hypot(dx,dy)<6)return;moved=true;el.classList.add('up');el.style.left=ox+dx+'px';el.style.top=oy+dy+'px';el.style.setProperty('--t',clamp((e.clientX-lx)*1.6,-18,18)+'deg');lx=e.clientX});
 const end=()=>{if(sx===null)return;sx=null;el.classList.remove('up');if(!moved)return;el.classList.add('slap');navigator.vibrate?.(12);place(el.offsetLeft,el.offsetTop)};
 el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
 el.addEventListener('click',()=>{if(!moved)tap?.();moved=false});
 el.addEventListener('keydown',e=>{const k={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-14],ArrowDown:[0,14]}[e.key];if(!k)return;e.preventDefault();place(el.offsetLeft+k[0],el.offsetTop+k[1])});
}
function put(host,it,opt={}){
 const b=document.createElement('button');b.className='sticker';b.dataset.id=it.id;b.setAttribute('aria-label',opt.label);
 b.style.cssText=`left:${it.x}%;top:${it.y}%;width:${opt.w||it.w+'px'};aspect-ratio:${1/ratio(it.id)};--r:${it.r||0}deg;z-index:${it.z||3}`;
 b.innerHTML=use(it.id);host.append(b);drag(b,opt);return b;
}
const under=(it,y)=>`calc(${y}% + ${it.w*ratio(it.id)/2+1}px)`;
function cap(host,it){const c=document.createElement('span');c.className='cap';c.style.cssText=`left:${it.x}%;top:${under(it,it.y)};--r:${-it.r*.5}deg;z-index:4`;c.textContent=it.cap;host.append(c);return c}
const bg=$('#pagebg').content.firstChild.innerHTML;
function page(host){
 host.innerHTML=`<svg class="bg" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${bg}</svg>`;
 seed.forEach(it=>{const c=cap(host,it);put(host,it,{tap:()=>slip(it),label:`${it.name}. open entry`,drop(x,y){it.x=x;it.y=y;c.style.left=x+'%';c.style.top=under(it,y)}})});
}
function slip(it){const e=$('.slip');$('h3',e).textContent=it.name;$('.sub',e).textContent=`${it.what} · ${it.date}`;$('blockquote',e).textContent=it.note;e.classList.add('on')}
function journal(){
 const p=phones.journal,host=$('.page',p);$('.jh p',p).textContent=`${S.saved?'six':'five'} places so far`;page(host);
 let b;if(S.saved)b=put(host,serve(),{tap:()=>slip(serve()),label:'Tsuru Tea Counter. open entry',drop(x,y){S.placed={x,y}}});
 const all=(S.saved?[serve()]:[]).concat(seed);
 $('.list',p).innerHTML=all.map((i,k)=>`<li><button data-k="${k}">${use(i.id)}<span><b>${i.name}</b><small>${i.what.split(' · ')[0]}</small></span><small>${i.date.slice(4)}</small></button></li>`).join('');
 $$('.list button',p).forEach(q=>q.onclick=()=>slip(all[q.dataset.k]));
 return b;
}

// quest
const face=(k,t)=>{$('.hi use').setAttribute('href','#b-'+k);$('.hi .say').textContent=t};
$('#no').onclick=()=>{$('.card').classList.add('no');face('no','fine.');$('.why li button').focus({preventScroll:true})};
function back(){$('.card').classList.remove('no');face('smug',"ok this one's good. trust me");$('.why h3').textContent='why not?';$('.why ul').hidden=false;$('.undo').textContent='wait, show me again'}
$$('.why li button').forEach(b=>b.onclick=()=>{$('.why h3').textContent=`${b.textContent}. noted. next one's tomorrow.`;$('.why ul').hidden=true;face('sleepy','i had a whole thing planned');$('.undo').textContent='undo';$('.undo').focus({preventScroll:true})});
$('.undo').onclick=()=>{back();$('#no').focus({preventScroll:true})};
$('#yes').onclick=()=>{S.accepted=true;face('happy','on it!');setTimeout(()=>go('map'),still?0:550)};

// map
const route=$('#route'),len=route.getTotalLength(),walker=$('#walker'),talk=$('.talk'),here=$('#here'),left=$('#p-map .sub');
$('#gone').style.strokeDasharray=len;
function step(t,moving){const p=route.getPointAtLength(len*t),s=moving?Math.sin(t*60):0;walker.setAttribute('transform',`translate(${p.x} ${p.y-Math.abs(s)*5}) rotate(${14+s*6})`);$('#gone').style.strokeDashoffset=len*(1-t);$('#dot').setAttribute('cx',12+t*300)}
let run=0;
function walk(to,done){const from=S.at,t0=performance.now(),d=still?1:Math.abs(to-from)*3400,me=++run;
 (function f(n){if(me!==run)return;const k=clamp((n-t0)/d,0,1);S.at=from+(to-from)*k;step(S.at,k<1);k<1?requestAnimationFrame(f):done()})(t0)}
here.onclick=()=>{
 if(S.stage===0){here.disabled=true;walk(.55,()=>{talk.innerHTML='<p class="say me">i\'m here</p><p class="say">380 m away. not yet.</p>';left.textContent='380 m to go · 5 min walk';here.textContent='keep walking';S.stage=1;here.disabled=false})}
 else if(S.stage===1){here.disabled=true;talk.innerHTML='';walk(.93,()=>{talk.innerHTML='<p class="say">under that escalator.</p>';left.textContent='40 m away. that counts.';here.textContent='check in';S.stage=2;here.disabled=false})}
 else go('stick')};
$('#drop').onclick=()=>{mapReset();S.accepted=false;go('quest');face('no','put it back. no hard feelings.')};
function mapReset(){run++;S.stage=0;S.at=0;step(0);here.disabled=false;talk.innerHTML='<p class="say">this way. i\'m fairly sure.</p>';here.textContent="i'm here";left.textContent='850 m · 12 min walk · closes 9 pm'}

// check in: the sticker comes off its backing and goes wherever you put it
function stick(){
 const p=phones.stick,host=$('.page',p),tray=$('.tray',p);page(host);$$('.sticker',host).forEach(b=>b.inert=true);
 tray.innerHTML=`<h3>that counts. it's yours.</h3><p class="sub">drag it anywhere on your page.</p><div class="backing">${use('serve','ghost')}</div><div class="row"><button class="btn go" id="auto">stick it for me</button></div>`;
 // measured from the bottom, so it works while this phone is hidden
 const over=document.createElement('div');over.className='over';p.querySelector('.over')?.remove();p.append(over);
 const b=put(over,{...serve(),x:50,y:50,z:14},{label:'your new sticker. drag it, or move it with the arrow keys',drop(x,y){
  const H=host.offsetHeight,lim=(tray.offsetTop-50)/H*100;
  if(!S.placed&&y>lim+6)return home();
  y=Math.min(y,lim);b.style.top=y+'%';landed(x,y)}});
 const home=()=>{b.style.left='50%';b.style.top='calc(100% - 173px)'};home();
 
 function landed(x,y){
  const first=!S.placed;S.placed={x,y};if(!first)return;
  tray.innerHTML=`<h3>anything to remember?</h3><textarea aria-label="note for your journal" maxlength="140" placeholder="get the swirl. the line moves fast."></textarea><div class="row"><button class="btn" id="skip">skip</button><button class="btn go" id="save">save to journal</button></div>`;
  const save=n=>{S.note=n;S.saved=true;journal().classList.add('slap');go('journal');toast(phones.journal,'six. look at you.');
   b.inert=true;tray.innerHTML=`<h3>stuck. it's in december.</h3><p class="sub">tomorrow's quest comes in the morning.</p><div class="row" style="margin-top:14px"><button class="btn go" id="see">see the page</button></div>`;$('#see').onclick=()=>go('journal')};
  $('#save').onclick=()=>save($('textarea',tray).value.trim());$('#skip').onclick=()=>save('')}
 $('#auto').onclick=()=>{b.style.left='50%';b.style.top='45%';b.classList.add('slap');landed(50,45)};
}

// journal, dock, tabs
$('.slip .x').onclick=()=>$('.slip').classList.remove('on');
$$('.seg button').forEach(b=>b.onclick=()=>{const l=b.dataset.v==='list';$$('.seg button').forEach(q=>q.setAttribute('aria-pressed',q===b));$('.list').hidden=!l;$('.page',phones.journal).style.visibility=l?'hidden':'';$('.slip').classList.remove('on')});
$$('.dock').forEach(d=>d.onclick=e=>{const b=e.target.closest('button');if(!b)return;const t=b.dataset.t;t==='you'?toast(d.closest('.phone'),"your account page isn't drawn yet."):go(t==='quest'&&S.accepted&&!S.saved?'map':t)});
function tab(n){$$('.view').forEach(v=>v.hidden=v.id!=='v-'+n);$$('.bar [role=tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===n));if(window.top===window)scrollTo(0,0);if(n==='door')door()}
$$('.bar [role=tab]').forEach(b=>b.onclick=()=>tab(b.dataset.v));
function reset(){Object.assign(S,{accepted:false,placed:null,note:'',saved:false});mapReset();back();$('.slip').classList.remove('on');journal();stick();go('quest')}
$('.again').onclick=()=>{tab('app');reset()};
$$('[data-app]').forEach(b=>b.onclick=()=>{tab('app');go('quest')});
let built=false;
function door(){if(built)return;built=true;
 [['bswirl',55,46,76,0,1],['carton',52,52,42,-6,4],['stamp',85,22,23,8,3],['serve',20,30,24,-12,5],['rat',82,70,35,5,6],['fish',24,84,38,-10,6],['dstar',14,60,26,12,3],['rstar',61,91,14,-14,7],['cherries',46,10,19,-8,3],['frog',94,47,18,9,5]].forEach(([id,x,y,w,r,z])=>put($('.pile'),{id,x,y,r,z},{w:w+'%',label:id+' sticker. drag it'}));
 [['strip',13,33,14,-6],['dumpling',37,26,23,5],['cat',85,71,21,5],['tape',26,75,27,-8],['serve',61,40,17,8],['fish',59,83,28,-5],['pigeon',85,26,24,3]].forEach(([id,x,y,w,r])=>put($('.spread'),{id,x,y,r},{w:w+'%',label:id+' sticker. drag it'}))}
// sticker tab: place stickers, then extras with the little guys first
const names=[
 {strip:'photobooth',serve:'soft serve',dumpling:'dumpling',fish:'fish.',cat:'receipt',pizza:'pizza',pastry:'pastry',boba:'boba',tea:'tea',tape:'no tape player',pigeon:'on break',stamp:'by the water',carton:'100% odd',coffee:'coffee',rstar:'star'},
 {blob:'blob',smug:'trust me',happy:'made it',sleepy:'closed',bwa:'bwa',no:'not today',frog:'frog mode',rat:'rat, level 9',cherries:'one is fine',dstar:'denim',swirl:'swirl',bswirl:'swirl, but blue'}];
$$('.sheetgrid').forEach((g,i)=>{g.innerHTML=Object.entries(names[i]).map(([k,n])=>`<figure>${use(k)}<figcaption>${n}</figcaption></figure>`).join('')});
reset();if(location.hash)tab(location.hash.slice(1));
