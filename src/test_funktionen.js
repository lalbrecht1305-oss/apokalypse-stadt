const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const srv=http.createServer((q,r)=>{let f='dist/PWA'+decodeURIComponent(q.url.split('?')[0]);if(f.endsWith('/'))f+='index.html';if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.png':'image/png','.webmanifest':'application/manifest+json'}[path.extname(f)]});r.end(fs.readFileSync(f))}).listen(8123);
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const c=await b.newContext({viewport:{width:900,height:560}});const p=await c.newPage();const err=[];p.on('pageerror',e=>err.push(e.message+' '+e.stack.slice(0,250)));p.on('console',m=>m.type()=='error'&&err.push(m.text().slice(0,200)));
const ok=(n,v)=>console.log(v?'OK  ':'FEHLER',n);
await p.goto('http://localhost:8123/');await p.waitForTimeout(3500);await p.click('#tskip');await p.evaluate(()=>{UI.closeModal();G.echt={an:false,gefragt:true};save();UI.setView('city');UI.refreshAll()});
await p.evaluate(()=>{G.settings.grafik='niedrig';G.settings.zeit='nacht';Main.quality();City.snapTime();G.res={holz:9000,stein:9000,schrott:200};SURVIVORS.forEach(s=>{G.surv[s.id].rescued=true;G.surv[s.id].house=true});BUILDINGS.forEach(b=>{G.b[b.id].built=true;G.b[b.id].level=4});G.schutz=90;UI.refreshAll()});
// Deko
await p.click('#btndeko');await p.click('[data-deko=tanne]');await p.waitForTimeout(400);ok('Deko gebaut',await p.evaluate(()=>G.deko.includes('tanne')));await p.evaluate(()=>{DEKO.forEach(d=>buildDeko(d.id));UI.refreshAll()});await p.waitForTimeout(3500);await p.evaluate(()=>{City.home();City.showLabels(false);City.ctl.tr=30});await p.waitForTimeout(2500);await p.screenshot({path:'d_nacht.png'});await p.evaluate(()=>{G.settings.zeit='tag';City.snapTime()});await p.waitForTimeout(600);await p.screenshot({path:'d_tag.png'});await p.evaluate(()=>City.showLabels(true));
// Tausch
await p.click('#btndeko');const h0=await p.evaluate(()=>G.res.stein);await p.click('[data-tr^="holz"]');ok('Tausch 100 zu 50',await p.evaluate(()=>G.res.stein)-h0===50);
// Expedition
await p.evaluate(()=>UI.openSurvivor('nora'));await p.waitForTimeout(300);await p.screenshot({path:'d_nora.png'});await p.click('[data-ex="0"]');ok('Expedition läuft',await p.evaluate(()=>!!G.surv.nora.away&&!works('nora')));
await p.click('#nav [data-v=heute]');await p.screenshot({path:'d_heute.png'});await p.click('#btnday');await p.waitForTimeout(400);await p.screenshot({path:'d_morgen.png'});ok('Expedition zurück',(await p.textContent('#modalbox')).includes('Nora ist zurück'));await p.click('#mclose');
// Urlaub
await p.evaluate(()=>{G.streak=4});await p.click('#btnurl');const before=await p.evaluate(()=>JSON.stringify(BUILDINGS.map(b=>daysSince(b.id))));await p.click('#btnday');await p.click('#mclose');ok('Urlaubsschild hält Serie+Verfall',await p.evaluate(b=>G.streak===4&&JSON.stringify(BUILDINGS.map(x=>daysSince(x.id)))===b&&G.urlaub.rest===4,before));await p.click('#btnurl');
// Reise
await p.evaluate(()=>{startTravel('hardegsen')});const r=await p.evaluate(()=>{const a=travelAdd(500),b=travelAdd(5000);return [a.left>0,b.arrived&&b.arrived.n,G.travel.at]});ok('Reise '+JSON.stringify(r),r[1]==='Hardegsen');
// Export / Import
const code=await p.evaluate(()=>exportSave());await p.evaluate(()=>{G.day=99;save()});ok('Kaputter Code abgelehnt',await p.evaluate(()=>importSave('APO1:abc')===false&&importSave('x')===false&&G.day===99));ok('Import',await p.evaluate(c=>importSave(c)&&G.day===3,code));
// Zeitraffer, Besuch
await p.click('#nav [data-v=heute]');await p.click('#btntl');await p.waitForTimeout(1500);await p.screenshot({path:'d_tl.png'});await p.evaluate(()=>{const e=document.getElementById('tlx');e&&e.click()});await p.waitForTimeout(300);ok('Zeitraffer Ende',(await p.textContent('#modalbox')).includes('Deine Woche'));await p.click('#mclose');ok('Leiste wieder da',await p.evaluate(()=>document.getElementById('nav').style.visibility===''));
await p.click('#nav [data-v=rang]');await p.click('[data-visit]');await p.waitForTimeout(800);await p.screenshot({path:'d_visit.png'});await p.click('#vback');ok('Eigene Stadt nach Besuch',await p.evaluate(()=>G.b.zuhause.level>=1&&!document.getElementById('visit')));
// PWA offline
ok('Service Worker aktiv',await p.evaluate(()=>navigator.serviceWorker.ready.then(r=>!!r.active)));await p.waitForTimeout(800);await c.setOffline(true);srv.close();srv.closeAllConnections&&srv.closeAllConnections();await p.reload();await p.waitForTimeout(3500);ok('Offline-Start mit Spielstand',await p.evaluate(()=>typeof G==='object'&&G.day===3&&G.deko.length===7));
console.log('Fehler:',err);await b.close();process.exit()})()
