// Which tags fire together, and on what kind of listing.  node overlap.cjs PLACES.json
const L=require('./lib.cjs');
const places=L.loadPlaces(process.argv[2]).filter(p=>p.confidence>=0.7&&!L.elig.isBlockedCategory(p.categories));
const n={},pair={},cats={};
for(const p of places){for(const t of p.tags)n[t]=(n[t]??0)+1;const s=[...p.tags].sort();for(let i=0;i<s.length;i++)for(let j=i+1;j<s.length;j++){const k=s[i]+'|'+s[j];pair[k]=(pair[k]??0)+1;(cats[k]??={})[p.categories.at(-1)]=((cats[k]??={})[p.categories.at(-1)]??0)+1;}}
const card={};for(const c of L.VIBE_CARDS)for(const t of c.tags)(card[t]??=[]).push(c.id);
const rows=Object.entries(pair).map(([k,c])=>{const[a,b]=k.split('|');return{k,c,ov:c/Math.min(n[a],n[b]),a:n[a],b:n[b],same:(card[a]??[]).find(x=>(card[b]??[]).includes(x))??'',liked:!!card[a]&&!!card[b],top:Object.entries(cats[k]).sort((x,y)=>y[1]-x[1]).slice(0,2).map(x=>x.join(':')).join(' ')}}).filter(r=>r.c>=8&&r.ov>=0.2).sort((x,y)=>(y.liked-x.liked)||y.c*y.ov-x.c*x.ov);
console.log('places',places.length);
for(const r of rows)console.log(`${r.k} both=${r.c} (${r.a}/${r.b}) overlap=${(100*r.ov).toFixed(0)}% card=${r.same}${r.liked?' BOTH-LIKEABLE':''} ${r.top}`);
