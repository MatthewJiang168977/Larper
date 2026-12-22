import fs from 'fs';
const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const t=encodeURIComponent([...Array(95)].map((_,i)=>String.fromCharCode(32+i)).join('')+'·’“”–é×');
let out='';
for(const f of ['Dela+Gothic+One','Darumadrop+One','Yomogi','Zen+Maru+Gothic:wght@500','Zen+Maru+Gothic:wght@700']){
 let css=await (await fetch(`https://fonts.googleapis.com/css2?family=${f}&text=${t}`,{headers:{'User-Agent':UA}})).text();
 const u=css.match(/url\((.*?)\)/)[1];const b=Buffer.from(await(await fetch(u,{headers:{'User-Agent':UA}})).arrayBuffer());
 const fam=f.split(':')[0].replaceAll('+',' '),w=f.split('@')[1]||400;
 console.log(fam,w,b.length);out+=`@font-face{font-family:"${fam}";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b.toString('base64')}) format("woff2")}\n`}
fs.writeFileSync('fonts.css',out);
