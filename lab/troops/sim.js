const T=require('./rules.js');function R(a){return()=>{a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const N=3000;function play(seed,smart){const s=T.newRun(R(seed));const st={join:0,steps:0,heart:0};let g=0;
while(g++<400){if(s.phase==='lost'||s.phase==='won'||s.phase==='missed')return[s,st];
if(s.phase==='prize'){const k=T.prizes(s);T.free(s,k[0]);continue}
const o=[];for(const c of [...s.room]){if(T.red(c)){for(let i=0;i<3;i++){const h=s.line[i];let u=c.v*(c.suit==='♦'?1:.8);if(h)u-=(h.hero?30:h.suit==='♦'?Math.min(h.v,(h.lim??14)):h.left*.8);const same=s.line.filter((x,j)=>x&&j!==i&&x.suit===c.suit).length;u-=same*3;o.push([u,()=>T.recruit(s,c,i)])}
if(c.suit==='♥')o.push([T.canDrink(s)?Math.min(c.v,20-s.hp)*1.1:-2,()=>T.drink(s,c)]);else o.push([-1,()=>T.toss(s,c)])}
else for(const d of[null,...s.line.filter(x=>x&&x.suit==='♦')]){const f=T.fight(s,c,d);if(f.no)continue;let u=c.v*.55-f.you*1.2-(f.dmg-f.you)*.5;if(f.you>=s.hp)u=-999;if(d)u-=Math.max(0,((d.lim??14)-f.p))*.35+(c.v===14?d.v*.6:0)+(d.hero==='A'?10:0);if(f.join){u+=5}o.push([u,()=>{const q=T.kill(s,c,d);if(q.joined)st.join++}])}}
for(const h of s.line)if(h&&h.suit==='♥'&&!h.hero&&T.canDrink(s)&&20-s.hp>=h.left)o.push([h.left*.5+(s.hp<8?6:0),()=>T.drink(s,h)]);
if(!smart){o[Math.floor(s.r()*o.length)][1]();continue}
o.sort((a,b)=>b[0]-a[0]);if(o[0][0]<-3&&T.canFlee(s)){T.flee(s);continue}o[0][1]()}throw 'stuck'}
for(const sm of[1,0]){const r={},fl=[0,0,0,0];let j=0;for(let i=0;i<N;i++){const[s,st]=play(i+1,sm);r[s.phase]=(r[s.phase]||0)+1;if(s.phase!='won')fl[s.floor]++;j+=st.join}console.log(sm?'careful':'random',r,'ended on floor',fl,'joins/run',(j/N).toFixed(2))}
