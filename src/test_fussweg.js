// Fußwege aus dem echten Leben (Test vom 25.12.2026): Handy in der Tasche, GPS-Sprung, zwei Ziele nah beieinander. Und die Gegenprobe mit Auto, Stau und Rad.
const fs=require('fs');const S=__dirname+'/';global.G={heim:{name:'x',lat:51.7,lon:9.87},gang:null,lauf:null,echt:{},map:{}};global.save=()=>{};global.MapView={gelaufen(){}};global.ALT_HEIM=G.heim;
eval(fs.readFileSync(S+'geo.js','utf8').replace('const Geo','global.Geo'));eval(fs.readFileSync(S+'lauf.js','utf8').replace('const Lauf','global.Lauf'));
let bad=0;const chk=(n,v,x)=>{if(!v)bad++;console.log(v?'OK  ':'FEHLER',n,JSON.stringify(x))};
const KL=111195*Math.cos(51.7*Math.PI/180);
// abschnitte: [{v, sek, sps (Schritte pro Sekunde, null = kein Sensor), zu (Seite schläft), sprung (Meter daneben), acc, takt}]
function weg(ab,o={}){Lauf._neu();G.lauf=null;G.gang=o.gang||null;let t=1e6,x=0,s=0,war=false,zeigt=[];let a=7;const R=()=>{a=a*16807%2147483647;return a/2147483647-.5};
 for(const q of ab){for(let i=0;i<q.sek;i++){x+=q.v;t+=1000;s+=q.sps||0;if(q.zu)continue;const p={lat:51.7+R()*5/111195,lon:9.87+(x+(q.sprung||0)+R()*5)/KL,acc:q.acc||10,t};if(o.nativ){p.nativ=true;p.schritte=Math.round(s)}else if(q.sps!==null&&q.sps!==undefined&&!q.zu){war=(war||0)+q.sps;p.schritte=Math.round(war)}if(q.takt&&i%q.takt)continue;Lauf.punkt(p);zeigt.push(Lauf.zustand)}}
 return {echt:Math.round(x),zaehlt:Math.round(G.lauf?G.lauf.m:0),auto:zeigt.filter(z=>z==='auto').length}}
let r;const geh={v:1.35,sps:1.8};
r=weg([{...geh,sek:60},{...geh,sek:480,zu:1},{...geh,sek:30}]);chk('Tasche 8 Min., ohne „Ich geh los“',r.zaehlt>r.echt*.75&&!r.auto,r);
r=weg([{...geh,sek:60},{...geh,sek:480,zu:1},{...geh,sek:30}],{gang:{m:900}});chk('Tasche 8 Min., mit „Ich geh los“',r.zaehlt>r.echt*.75&&!r.auto,r);
r=weg([{...geh,sek:60},{...geh,sek:480,zu:1},{...geh,sek:30}],{nativ:1});chk('Tasche 8 Min., App mit Schrittzähler',r.zaehlt>r.echt*.75&&!r.auto,r);
r=weg([{v:1.35,sek:60},{v:1.35,sek:40,zu:1},{v:1.35,sek:3,sprung:260,acc:45},{v:1.35,sek:120}]);chk('GPS-Sprung beim Aufwachen, ohne Sensor',r.zaehlt>r.echt*.7&&r.zaehlt<r.echt*1.3&&!r.auto,r);
r=weg([{...geh,sek:60},{...geh,sek:5,sprung:180,acc:40},{...geh,sek:120}]);chk('GPS-Sprung mitten im Gehen, Sensor',r.zaehlt>r.echt*.7&&r.zaehlt<r.echt*1.3&&r.auto<6,r);
r=weg([{v:1.35,sek:90},{v:1.35,sek:5,sprung:180,acc:40},{v:1.35,sek:120}]);chk('GPS-Sprung mitten im Gehen, ohne Sensor',r.zaehlt>r.echt*.7&&r.zaehlt<r.echt*1.35&&r.auto<6,r);
r=weg([{v:1.3,sps:.7,sek:600}]);chk('Schrittsensor zählt nur 40 % (Handy ruhig in der Hand)',r.zaehlt>r.echt*.8,r);
r=weg([{...geh,sek:300,acc:35,takt:4}]);chk('Schlechtes GPS zwischen Häusern',r.zaehlt>r.echt*.75,r);
r=weg([{v:1.2,sek:200,sps:1.7},{v:0,sek:300,sps:0},{v:1.2,sek:200,sps:1.7}]);chk('Mit Pause dazwischen',r.zaehlt>r.echt*.8,r);
// Gegenprobe
r=weg([{v:12,sek:200,sps:.05}]);chk('Auto',r.zaehlt<40&&r.auto>100,r);
r=weg([{v:12,sek:200}]);chk('Auto ohne Sensor',r.zaehlt<40&&r.auto>100,r);
r=weg([{v:12,sek:200,sps:.05}],{nativ:1});chk('Auto in der App',r.zaehlt<40,r);
r=weg([{...geh,sek:30},{v:10,sek:300,zu:1,sps:0},{...geh,sek:20}]);chk('Auto mit gesperrtem Handy',r.zaehlt<130,r);
r=weg([{...geh,sek:30},{v:10,sek:120,zu:1,sps:0},{v:0,sek:2400,zu:1,sps:0},{...geh,sek:20}],{nativ:1});chk('Auto gesperrt, danach lange geparkt, App',r.zaehlt<130,r);
r=weg([{v:2,sek:300,sps:0}]);chk('Stau',r.zaehlt<=30,r);
r=weg([{v:5.2,sek:300,sps:.1}]);chk('Fahrrad',r.zaehlt<60,r);r=weg([{v:4.2,sek:300}]);chk('Fahrrad langsam, ohne Sensor',r.zaehlt<150,r);
r=weg([{v:9,sek:120},{...geh,sek:400}]);chk('Erst Auto, dann zu Fuß',r.zaehlt>380&&r.zaehlt<620,r);
console.log(bad?bad+' FEHLER':'ALLES OK');process.exitCode=bad?1:0;
