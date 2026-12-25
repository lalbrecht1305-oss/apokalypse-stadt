const fs=require('fs');const S=__dirname+'/';global.G={heim:{name:'x',lat:51.7,lon:9.87},gang:null,lauf:null,echt:{}};global.save=()=>{};global.MapView={gelaufen(){}};global.ALT_HEIM=G.heim;global.performance=performance;
eval(fs.readFileSync(S+'geo.js','utf8').replace('const Geo','global.Geo'));eval(fs.readFileSync(S+'lauf.js','utf8').replace('const Lauf','global.Lauf'));
let bad=0;const chk=(n,v,x)=>{if(!v)bad++;console.log(v?'OK  ':'FEHLER',n,x)};
// fährt/läuft geradeaus: v m/s, dauer s, schritte pro s (null = kein Sensor), rauschen
function fahrt(v,dauer,sps,o={}){Lauf._neu();G.lauf=null;let t=1e6,x=0,s=0,m=0;const st=o.takt||1,R=(()=>{let a=7;return()=>{a=a*16807%2147483647;return a/2147483647-.5}})();for(let i=0;i<=dauer;i+=st){const vv=typeof v==='function'?v(i):v;x+=vv*st;s+=(sps||0)*st;const n=o.rausch||0;const p={lat:51.7+(R()*n)/111195,lon:9.87+(x+R()*n)/(111195*Math.cos(51.7*Math.PI/180)),acc:o.acc||8,t:t+i*1000};if(sps!==null)p.schritte=Math.round(s);m+=Lauf.punkt(p)}return {echt:Math.round(x),zaehlt:Math.round(G.lauf?G.lauf.m:0),z:Lauf.zustand}}
let r;r=fahrt(1.4,600,1.9,{rausch:6});chk('Gehen mit Schritten',r.zaehlt>r.echt*.9&&r.zaehlt<r.echt*1.15,r);
r=fahrt(1.4,600,null,{rausch:6});chk('Gehen ohne Sensor',r.zaehlt>r.echt*.9&&r.zaehlt<r.echt*1.15,r);
r=fahrt(3,600,2.8);chk('Joggen mit Schritten',r.zaehlt>r.echt*.9,r);
r=fahrt(13.9,120,0.05);chk('Auto 50 km/h mit Sensor',r.zaehlt<20,r);r=fahrt(13.9,120,null);chk('Auto 50 km/h ohne Sensor',r.zaehlt<20,r);
r=fahrt(8.3,120,0.1);chk('Auto 30 km/h',r.zaehlt<30,r);r=fahrt(5,100,.2);chk('500 m mit 20 Schritten',r.zaehlt<=30,r);
r=fahrt(i=>i%60<30?11:0,400,0.05);chk('Stadtverkehr mit Ampeln',r.zaehlt<40,r);r=fahrt(i=>i%60<30?11:0,400,null);chk('Stadtverkehr ohne Sensor',r.zaehlt<120,r);
r=fahrt(2,300,0);chk('Stau, Sensor sagt 0 Schritte',r.zaehlt<=30,r);r=fahrt(5.5,300,0.1);chk('Fahrrad',r.zaehlt<60,r);
r=fahrt(0,900,0,{rausch:14,acc:15});chk('Stehen, GPS zittert, Sensor',r.zaehlt<20,r);r=fahrt(0,900,null,{rausch:14,acc:15});chk('Stehen, GPS zittert, ohne Sensor',r.zaehlt<60,r);
G.gang={m:1600};r=fahrt(1.3,900,0,{takt:300});chk('Gesperrtes Handy, zu Fuß',r.zaehlt>r.echt*.6,r);G.gang={m:1600};r=fahrt(8,900,0,{takt:300});chk('Gesperrtes Handy, Auto',r.zaehlt===0,r);G.gang=null;
r=fahrt(i=>i<120?14:1.4,900,null);chk('Erst Auto, dann zu Fuß',r.zaehlt>700&&r.zaehlt<1150,r);
// Schrittzähler: Gehen 1,8 Hz, Ruhe, Autobrummen
const sim=(f,a,sek,n)=>{Lauf._neu();for(let i=0;i<sek*60;i++){const t=i/60;Lauf.Schritte.sample(9.8+a*Math.sin(2*Math.PI*f*t)+n*Math.sin(t*91)*.5,1e5+t*1000)}return Lauf.schritte};
r=sim(1.8,2.6,60,.6);chk('Schritte 60 s gehen (soll 108)',Math.abs(r-108)<8,r);r=sim(1.8,.4,60,.3);chk('Ruhig halten',r===0,r);r=sim(9,.9,60,.5);chk('Auto-Vibration',r<8,r);
console.log(bad?bad+' FEHLER':'ALLES OK');
