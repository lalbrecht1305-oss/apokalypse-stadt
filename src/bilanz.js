// Woher kommt der Fortschritt? Vergleicht zwei Stände: node src/bilanz.js [ordner mit alten defs.js/state.js]
const fs=require('fs');const W=JSON.parse(fs.readFileSync(__dirname+'/welt.json'));
function lauf(dir,health,tage,n,seed){const c=['defs.js','state.js'].map(f=>fs.readFileSync(dir+'/'+f,'utf8')).join('\n');let aus;
new Function('WORLD','localStorage','ENDE',c+`
const r=rng(${seed});G=newState();G.heim=Object.assign({},ALT_HEIM);G.map.orte=ALT_ORTE.slice();initMapState();G.surv.rosa.rescued=G.surv.rosa.house=true;const q={aufgaben:0,ziel:0,wege:0,funde:0,schrottFund:0,schrottZiel:0},neu=typeof STUFE!=='undefined';let ziel=0,fund=0,max5=0,geb=0,ehr=0;
const st=t=>t.pruef!=='auto'?t.pruef:${health}?'auto':t.id==='spazieren'?'auto':t.tm?'timer':'ehrlich';
for(let d=1;d<=${tage};d++){
 if(r()<.55){const w=600+r()*900,x=completeTask('karte_lauf',w);q.wege+=x.r.holz+x.r.stein;const l=G.map.funk[0];if(l&&r()<.6)rescue(l.id);let k=0;for(const f of G.map.fund.slice()){if(f.taken||k>=1+(r()<.4))continue;k++;fund++;const y=collectFund(f.id);q.funde+=y.holz+y.stein;q.schrottFund+=y.schrott}}
 const bs=BUILDINGS.filter(b=>G.b[b.id].built).sort((a,b)=>(graceDays(a.id)-daysSince(a.id))-(graceDays(b.id)-daysSince(b.id)));let m=0;
 for(const b of bs){if(m>=${n})break;const o=offers(b.id).filter(t=>!taskDoneToday(t.id)).map(t=>({t,s:neu?st(t):t.pruef})).filter(x=>x.s!=='ehrlich'||G.today.ehrlich<1).sort((a,b)=>(b.s!=='ehrlich')-(a.s!=='ehrlich')||(b.t.leicht?1:0)-(a.t.leicht?1:0))[0];if(!o)continue;const vor=G.res.schrott,x=completeTask(o.t.id,o.t.typ==='screen'?3:o.t.typ==='mess'?Math.round(o.t.min*(1+r()*1.5)):0,neu?o.s:undefined);if(!x||x.err)continue;m++;q.aufgaben+=x.r.holz+x.r.stein;if(x.goal){q.ziel+=x.goal.holz*2;q.schrottZiel+=x.goal.schrott||0}}
 if(goalCount()>=3)ziel++;
 for(let k=0;k<6;k++){let did=false;for(const s of SURVIVORS)if(hasSurv(s.id)&&!G.surv[s.id].house&&canPay(HOUSE_COST)){buildHouse(s.id);did=true}for(const b of BUILDINGS)if(!G.b[b.id].built&&hasSurv(b.survivor)&&canPay(REBUILD_COST)){rebuild(b.id);did=true}const u=BUILDINGS.filter(b=>G.b[b.id].built&&G.b[b.id].level<5).sort((a,b)=>G.b[a.id].level-G.b[b.id].level)[0];if(u&&canPay(upgradeCost(G.b[u.id].level,works('kurt')))){upgrade(u.id);did=true}if(!did)break}
 advanceDay();if(!max5&&BUILDINGS.every(b=>G.b[b.id].built&&G.b[b.id].level===5))max5=d}
ENDE({q,ziel,fund,max5,stufen:BUILDINGS.map(b=>G.b[b.id].built?G.b[b.id].level:'-').join(''),punkte:G.verifiedPoints});`)(W,{setItem(){},getItem(){return null}},x=>{aus=x});return aus}
const alt=process.argv[2],zeig=(name,dir,h,n)=>{const N=12,s={};let z=0,fu=0,st='',p=0;for(let i=1;i<=N;i++){const a=lauf(dir,h,30,n,i);for(const k in a.q)s[k]=(s[k]||0)+a.q[k]/N;z+=a.ziel/N;fu+=a.fund/N;p+=a.punkte/N;st=a.stufen}const g=s.aufgaben+s.ziel+s.wege+s.funde,pr=x=>Math.round(x/g*100)+' %';
console.log(name.padEnd(34),'Ziel '+z.toFixed(1)+'/30 | Aufgaben '+pr(s.aufgaben)+', Tagesziel '+pr(s.ziel)+', Wege '+pr(s.wege)+', Fundorte '+pr(s.funde)+' | Material '+Math.round(g)+' | Schrott Funde '+Math.round(s.schrottFund)+', Ziel '+Math.round(s.schrottZiel)+' | Fundorte '+fu.toFixed(1)+' | Punkte '+Math.round(p)+' | Stufen '+st)};
for(const n of [3,4]){if(alt)zeig('ALT '+n+' Aufgaben',alt,true,n);zeig('NEU '+n+' Aufgaben mit Health',__dirname,true,n);zeig('NEU '+n+' Aufgaben ohne Health',__dirname,false,n)}
