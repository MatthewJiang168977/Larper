// Renders filtered SVG to transparent WebP once, at build time, so no live filters ship.
// items: [{id, vb:[x,y,w,h], markup, px, q}] -> {id: dataURI}. px is the output width.
import {spawn} from 'child_process';import fs from 'fs';import os from 'os';import path from 'path';
export async function bake(items,symbols,css){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bake-')),file=path.join(dir,'b.html');
 fs.writeFileSync(file,`<!doctype html><meta charset=utf-8><style>${css}body{margin:0;background:none}svg.i{position:absolute;left:0;top:0;display:none}</style>${symbols}${items.map(i=>`<svg class="i" id="i-${i.id}" width="${i.vb[2]}" height="${i.vb[3]}" viewBox="${i.vb.join(' ')}">${i.markup}</svg>`).join('')}`);
 const p=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+path.join(dir,'p'),'--hide-scrollbars','--no-first-run','about:blank']);
 const url=await new Promise(r=>{let s='';p.stderr.on('data',d=>{s+=d;const m=s.match(/ws:\/\/\S+/);if(m)r(m[0])})});
 const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let id=0,sid;const pend={};ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id)pend[m.id](m)};
 const s=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params,sessionId:sid}))});
 const t=await s('Target.createTarget',{url:'about:blank'});sid=(await s('Target.attachToTarget',{targetId:t.result.targetId,flatten:true})).result.sessionId;
 await s('Page.enable');await s('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
 await s('Page.navigate',{url:'file:///'+file.replaceAll('\\','/')});await new Promise(r=>setTimeout(r,1200));
 const out={};
 for(const i of items){const [,,w,h]=i.vb;
  await s('Emulation.setDeviceMetricsOverride',{width:Math.ceil(w),height:Math.ceil(h),deviceScaleFactor:i.px/w,mobile:false});
  await s('Runtime.evaluate',{expression:`document.querySelectorAll('svg.i').forEach(e=>e.style.display=e.id==='i-${i.id}'?'block':'none');new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`,awaitPromise:true});
  const r=await s('Page.captureScreenshot',{format:'webp',quality:i.q||82});out[i.id]='data:image/webp;base64,'+r.result.data}
 ws.close();p.kill();return out;
}
