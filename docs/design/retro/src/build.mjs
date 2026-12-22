// node build.mjs  ->  ../larper-retro.html (one self-contained file)
import fs from 'fs';import {K} from './px.mjs';import sprites,{tv,city,wavy,floor,mini,frame,icons} from './sprites.mjs';
const R=f=>fs.readFileSync(f,'utf8'),s=(k,x='')=>`<span class="sp s-${k}" ${x} aria-hidden="true"></span>`;
const small=tv(171,104,38),big=tv(232,150,50);
const all={...sprites,tv:small.p,tvbig:big.p,...Object.fromEntries(Object.entries(icons).map(([k,p])=>['i-'+k,p]))};
const css=Object.entries(all).map(([k,p])=>`.s-${k}{width:calc(${p.w}*var(--px));height:calc(${p.h}*var(--px));background-image:url(${p.uri()})}`).join('')
 +`:root{--f-win:url(${frame(K.cream,K.white,'#e0c48c').uri()});--f-btn:url(${frame(K.butter,K.cream,K.tan,1).uri()});--f-btnd:url(${frame(K.must,K.tan,K.must).uri()});--f-go:url(${frame(K.red,K.coral,K.dred,1).uri()});--f-god:url(${frame(K.dred,K.ink,K.dred).uri()})}`;
const bg=(p,px)=>`background-image:url(${p.uri()});background-size:${p.w*px}px ${p.h*px}px`;
const warm=[K.must,K.butter,K.must,K.orange,K.red,K.orange];
const box=(b,u)=>`left:calc(${b.x}*${u});top:calc(${b.y}*${u});width:calc(${b.w}*${u});height:calc(${b.h}*${u})`;
const dock=a=>`<nav class="dock" aria-label="larper">${[['quest','quest'],['shelf','shelf'],['you','you']].map(([k,l])=>`<button data-t="${k}" ${k===a?'aria-current="page"':''}>${s('i-'+k)}${l}</button>`).join('')}</nav><p class="toast" role="status"></p>`;
const top=t=>`<header class="top">larper<time>${t}</time></header>`;
const at=(k,x,y,z=1)=>s(k,`style="--x:${x};--y:${y};z-index:${z}"`);
const pos=(k,bgc,ink,h,p)=>`<article class="pos" style="background-color:${bgc};color:${ink}"><h3>${h}</h3>${s(k)}<p>${p}</p></article>`;
const names={'blob-idle':'blob','blob-talk':'talking','blob-smug':'trust me','blob-happy':'made it','blob-sleep':'closed','blob-no':'not today','blob-hold':'got one',serve:'soft serve',steamer:'dumplings',tape:'tape',camera:'photobooth',fish:'fish.',cat:'receipt',ramen:'ramen',disco:'dancing',vinyl:'records',flip:'he called',handheld:'handheld',ticket:'admit you',star:'star',soda:'soda',phone:'still ringing',walkman:'walkman',orange:'orange',lamp:'lava lamp',plant:'plant',console:'console',pad:'player two',tapes:'be kind',lantern:'lantern','cab-mint':'cabinet','cab-pink':'cabinet, pink'};
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Larper · retro pixel</title><style>${R('fonts.css')}${R('style.css')}${css}</style></head><body>
<div class="bar"><div role="tablist" style="display:flex;gap:4px"><button role="tab" data-v="app" aria-selected="true">the app</button><button role="tab" data-v="door" aria-selected="false">front door</button><button role="tab" data-v="kit" aria-selected="false">sprites</button></div><button class="again">start over</button></div>
<main><section class="view" id="v-app"><div class="phones">
<article class="phone on" id="p-quest" aria-label="today's quest"><div class="bg" style="${bg(wavy(195,422,warm),2)}"></div>${top('4:02 pm')}
<div class="set">${s('tv')}<div class="screen scan" style="${box(small.s,'2px')}"><canvas id="tv" width="${small.s.w}" height="${small.s.h}" style="width:100%;height:100%" role="img" aria-label="today's quest on a small TV"></canvas><p class="cc" role="status"><span></span></p></div></div>
<div class="win card"><div class="yes"><h2>find the counter under the escalator</h2><b>Tsuru Tea Counter</b><p class="sub">hojicha soft serve, flushing</p>
<ul class="stats"><li>walk<i></i>12 min</li><li>closes<i></i>9 pm</li><li>tea spots you saved this month<i></i>2</li><li>times you've been to flushing<i></i>0</li></ul>
<div class="row"><button class="btn" id="no">not today</button><button class="btn go" id="yes">accept quest</button></div></div>
<div class="why" hidden><h2 aria-live="polite">why not?</h2><div class="chips"><button class="chip">too far</button><button class="chip">been there</button><button class="chip">not my thing</button><button class="chip">busy</button></div><button class="link undo"></button></div></div>
${dock('quest')}</article>
<article class="phone" id="p-map" aria-label="map">${top('4:06 pm')}<div class="town" role="img" aria-label="pixel map from you to Tsuru Tea Counter" style="${bg(city(),2)};image-rendering:pixelated"><canvas id="walk" width="195" height="422"></canvas></div>
<div class="win sheet"><div class="talk">${s('blob-talk')}<p role="status"></p></div><b>Tsuru Tea Counter</b><p class="sub"></p><div class="row"><button class="btn" id="drop">drop it</button><button class="btn go" id="here"></button></div></div>${dock('quest')}</article>
<article class="phone" id="p-get" aria-label="check in">${top('4:21 pm')}<div class="get"><div class="bg" style="${bg(wavy(98,220,[K.navy,'#2f3f70',K.purp,'#2f3f70'],12,7,22),4)}"></div>
${s('blob-hold','style="left:calc(50% - 68px);top:276px"')}<div class="rise" style="left:calc(50% - 72px);top:86px">${s('serve')}</div>
${[[44,122,0],[300,90,.4],[318,260,.8],[30,300,.2]].map(([x,y,d])=>`<svg class="tw" style="left:${x}px;top:${y}px;animation-delay:${d}s" width="28" height="28" shape-rendering="crispEdges" aria-hidden="true"><path fill="#f6d27a" d="M12 0h4v8h-4zM12 20h4v8h-4zM0 12h8v4H0zM20 12h8v4h-8zM8 8h12v12H8z"/></svg>`).join('')}</div>
<div class="win note"><h2>you got: soft serve!</h2><textarea aria-label="note for your shelf" maxlength="140" placeholder="anything to remember? get the swirl."></textarea><div class="row"><button class="btn" id="skip">skip</button><button class="btn go" id="save">put it on the shelf</button></div></div></article>
<article class="phone" id="p-shelf" aria-label="shelf" style="background:#5b3526">${top('4:24 pm')}<div class="head"><div><h2>december</h2><p></p></div><div class="seg"><button data-v="shelf" aria-pressed="true">shelf</button><button data-v="list" aria-pressed="false">list</button></div></div>
<div class="shelf"></div><div class="win desc" aria-live="polite"><b></b><p class="sub"></p><p class="q"></p></div><div class="win list" hidden><ul></ul></div>${dock('shelf')}</article>
</div></section>
<section class="view door" id="v-door" hidden><div class="room"><div class="bg" style="${bg(wavy(640,190,warm,15,13,44),3)}"></div><div class="fl" style="${bg(floor(640,67,K.brown,K.wood),3)}"></div>
<div class="tvbox">${s('tvbig')}<div class="screen scan" style="${box(big.s,'var(--px)')}"><h1>one quest a day, picked for you.</h1><p>A photobooth bar. Soft serve in a mall basement. A dumpling counter with no sign.</p>${s('blob-smug')}</div><div class="cta"><button class="btn go" data-app>get today's quest</button><button class="btn" data-app>try the demo</button></div></div>
${at('cab-pink',146,42,1)}${at('cab-mint',66,34,1)}${at('lamp',-206,44)}${at('plant',-238,40,1)}${at('tapes',-232,14,3)}${at('console',-150,10,3)}${at('pad',-78,6,3)}${at('soda',-30,14,3)}${at('flip',-6,6,3)}${at('vinyl',34,8,3)}${at('ticket',86,8,3)}${at('cat',150,10,3)}${at('blob-smug',200,12,3)}${at('disco',-222,206,1)}${at('lantern',84,200,1)}${at('lantern',178,206,1)}</div>
<div class="guide"><h2>now showing</h2><div class="trio">${pos('serve',K.must,K.ink,'find the counter under the escalator','hojicha soft serve, flushing')}${pos('camera',K.red,'#fff','sit on the stool. four tries.','photobooth bar, lower east side')}${pos('steamer',K.mint,K.ink,'knock on the window, not the door','pork and chive dumplings, chinatown')}</div></div><footer class="foot">New York City, for now</footer></section>
<section class="view kit" id="v-kit" hidden><div class="grid">${Object.entries(names).map(([k,n])=>`<figure>${s(k)}<figcaption>${n}</figcaption></figure>`).join('')}</div><div class="pal" aria-label="the palette">${Object.values(K).map(c=>`<div style="background:${c}"></div>`).join('')}</div></section></main>
<script>const ART=${JSON.stringify({serve:sprites.serve.uri(),'blob-sleep':sprites['blob-sleep'].uri(),m0:mini(0).uri(),m1:mini(1).uri(),m2:mini(2).uri()})};
${R('app.js')}</script></body></html>`;
fs.writeFileSync('../larper-retro.html',html);console.log((html.length/1024|0)+' KB');
