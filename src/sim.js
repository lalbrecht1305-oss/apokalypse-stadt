const fs=require('fs');const c=['defs.js','state.js'].map(f=>fs.readFileSync(__dirname+'/'+f,'utf8')).join('\n');const M=JSON.parse(fs.readFileSync(__dirname+'/moringen.json')),W=JSON.parse(fs.readFileSync(__dirname+'/welt.json'));
new Function('MAPDATA','WORLD','localStorage','TAGE',c+`
function run(name,P,seed){const r=rng(seed);G=newState();initMapState();G.surv.rosa.rescued=G.surv.rosa.house=true;let hist=[],goal=0,ups=0,wild=0,builtAll=0,minRes=1e9,lost=0,arr=[],ev=[];
 for(let d=1;d<=TAGE;d++){const n=P.n(d,r);let done=0;
  // Funksprüche ablaufen
  G.map.funk.slice().forEach(f=>{if(r()<P.lauf){completeTask('karte_lauf',900);rescue(f.id)}});
  if(r()<P.lauf*0.5){const f=G.map.fund.find(x=>!x.taken);if(f){completeTask("karte_lauf",900);collectFund(f.id)}}
  if(r()<P.lauf*0.5)completeTask("laufen",1500+r()*3000*P.mehr);
  // am dringendsten zuerst
  const bs=BUILDINGS.filter(b=>G.b[b.id].built).sort((a,b)=>(graceDays(a.id)-daysSince(a.id))-(graceDays(b.id)-daysSince(b.id)));
  for(const b of bs){if(done>=n)break;const o=offers(b.id).filter(t=>!taskDoneToday(t.id));const t=o.find(t=>t.leicht&&t.pruef!=='ehrlich')||o[0];if(!t)continue;const x=completeTask(t.id,t.typ==='screen'?3:t.typ==='mess'?t.min*(1+r()*P.mehr):0);if(x&&!x.err)done++}
  if(G.today.goalPaid)goal++;
  // Ausgeben
  for(let k=0;k<6;k++){let did=false;for(const s of SURVIVORS)if(hasSurv(s.id)&&!G.surv[s.id].house&&canPay(HOUSE_COST)){buildHouse(s.id);did=true}
   for(const b of BUILDINGS)if(!G.b[b.id].built&&hasSurv(b.survivor)&&canPay(REBUILD_COST)){rebuild(b.id);did=true}
   const u=BUILDINGS.filter(b=>G.b[b.id].built&&G.b[b.id].level<5).sort((a,b)=>G.b[a.id].level-G.b[b.id].level)[0];for(const [a,b] of [['holz','stein'],['stein','holz']])if(G.deko.includes('markt')&&u){const c=upgradeCost(G.b[u.id].level,works('kurt'));if(G.res[b]<c[b]&&G.res[a]>c[a]+(c[b]-G.res[b])*2)trade(a,Math.ceil((c[b]-G.res[b])*2))}
   if(u&&canPay(upgradeCost(G.b[u.id].level,works('kurt')))){upgrade(u.id);ups++;did=true}const dk=DEKO.find(d=>!G.deko.includes(d.id));if(dk&&canPay(dk.cost)&&(d>8||!u)){buildDeko(dk.id);did=true}if(!did)break}
  if(P.exp&&onExped().length<1){const s=SURVIVORS.find(s=>works(s.id));if(s&&s.id!=='kurt')sendExpedition(s.id,1)}
  if(!G.travel.to){const o=WORLD.orte.filter(o=>levelOpen(o.e)&&!G.travel.visited.includes(o.id)).map(o=>travelInfo(o.id)).sort((a,b)=>(b.o.e-a.o.e)||(a.km-b.km))[0];if(o)startTravel(o.o.id)}
  const e=advanceDay();ev=ev.concat(e.filter(x=>x.k==='bad'));wild+=BUILDINGS.filter(b=>G.b[b.id].built&&G.b[b.id].status==='verwildert').length;
  if(!builtAll&&BUILDINGS.every(b=>G.b[b.id].built))builtAll=d;
  for(const k in G.res)if(!(G.res[k]>=0)||!isFinite(G.res[k]))throw name+' '+k+' '+G.res[k];
  if([3,7,14,21,30,42].includes(d))hist.push(d+': L'+BUILDINGS.map(b=>G.b[b.id].built?G.b[b.id].level:'-').join('')+' H'+Math.round(G.res.holz)+' S'+Math.round(G.res.stein)+' Sch'+G.res.schrott+' E'+residents());
  if(G.lv5===undefined&&BUILDINGS.every(b=>G.b[b.id].built&&G.b[b.id].level===5))G.lv5=d;}
 console.log('\\n'+name,'| Ziel',goal+'/'+TAGE,'| alles gebaut Tag',builtAll,'| alles St.5 Tag',G.lv5||'-','| Ausbauten',ups,'| verwilderte Gebäudetage',wild,'| Schlechtes',ev.length,'| Reiseziele',G.travel.visited.length,'| Punkte',score(),'| Deko',G.deko.length,'| Pass-XP',G.stats.tasks*20+G.verifiedPoints);console.log(hist.join('\\n'));}
run('Faul (0-2 Aufgaben)',{n:(d,r)=>Math.floor(r()*3),lauf:.25,mehr:.5},1);
run('Normal (3-4)',{n:(d,r)=>3+Math.floor(r()*2),lauf:.6,mehr:1,exp:1},2);
run('Normal mit Aussetzern',{n:(d,r)=>r()<.25?0:3+Math.floor(r()*2),lauf:.5,mehr:1,exp:1},3);
run('Fleißig (6-8)',{n:(d,r)=>6+Math.floor(r()*3),lauf:.95,mehr:2,exp:1},4);
`)(M,W,{setItem(){},getItem(){return null}},42);
