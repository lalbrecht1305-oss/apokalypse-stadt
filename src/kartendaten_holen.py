import xml.etree.ElementTree as ET, json, math, sys
t=ET.parse('/home/claude/osm/moringen.osm').getroot()
LAT0,LON0=51.69769,9.86963
KX=math.cos(math.radians(LAT0))*111320; KZ=110540
def P(lat,lon): return (round((lon-LON0)*KX,1), round(-(lat-LAT0)*KZ,1))
nodes={};ntags={}
for n in t.iter('node'):
    nodes[n.get('id')]=P(float(n.get('lat')),float(n.get('lon')))
    tg={x.get('k'):x.get('v') for x in n.findall('tag')}
    if tg: ntags[n.get('id')]=tg
RC={'primary':0,'secondary':0,'tertiary':0,'primary_link':0,'residential':1,'unclassified':1,'living_street':1,'service':2,'footway':3,'path':3,'cycleway':3,'track':3,'steps':3,'pedestrian':1}
roads=[];bld=[];areas=[];streams=[]
gid={};gpts=[]
def gi(r):
    if r not in gid: gid[r]=len(gpts); gpts.append(nodes[r])
    return gid[r]
AREA={'forest':'f','wood':'f','farmland':'a','meadow':'g','grassland':'g','grass':'g','scrub':'g','park':'g','water':'w','orchard':'g','allotments':'g','heath':'g','cemetery':'g','farmyard':'y','industrial':'y','retail':'y','commercial':'y'}
for w in t.iter('way'):
    tg={x.get('k'):x.get('v') for x in w.findall('tag')}
    refs=[r.get('ref') for r in w.findall('nd') if r.get('ref') in nodes]
    if len(refs)<2: continue
    hw=tg.get('highway')
    if hw in RC and tg.get('area')!='yes':
        roads.append({'c':RC[hw],'n':tg.get('name',''),'i':[gi(r) for r in refs]})
    elif 'building' in tg:
        pts=[nodes[r] for r in refs]
        if pts[0]==pts[-1]: pts=pts[:-1]
        if len(pts)<3: continue
        a=0
        for k in range(len(pts)):
            x1,z1=pts[k];x2,z2=pts[(k+1)%len(pts)];a+=x1*z2-x2*z1
        a=abs(a)/2
        if a<12: continue
        lv=tg.get('building:levels')
        try: h=float(lv)*3+1
        except: h=0
        bld.append({'p':[c for p in pts for c in p],'h':h,'a':round(a)})
    else:
        kind=None
        for k in ('landuse','natural','leisure'):
            if tg.get(k) in AREA: kind=AREA[tg[k]];break
        if tg.get('waterway') in ('stream','river','ditch','drain','canal'):
            streams.append({'w':1.5 if tg['waterway'] in ('ditch','drain') else 3,'p':[c for r in refs for c in nodes[r]]})
        elif kind and refs[0]==refs[-1]:
            areas.append({'k':kind,'p':[c for r in refs[:-1] for c in nodes[r]]})
# POIs (respectful selection)
want={
 'Liebfrauenkirche':'kirche','St.-Ulrich-Kirche':'kirche','Rathaus Moringen':'rathaus','Freibad Moringen':'freibad','Stadtpark':'park',
 'Schulhof KGS Moringen':'schule','Sporthalle KGS':'sport','Dirttrail Moringen (Mountainbike, BMX)':'sport','Grillhütte an der Specke':'wald',
 'Spielplatz Kastanienweg':'spielplatz','Schulhof Löwenzahnschule':'spielplatz','Gasometer Moringen':'turm','Freiwillige Feuerwehr Moringen':'feuerwehr',
 'Eisdiele Laubinger':'laden','Eichen Apotheke':'apotheke','Baumschule Rohde':'garten','Stadthalle':'halle','Heimatmuseum Moringen':'museum',
 'Aral':'tanke','RWG Moringen':'tanke','Tennishalle':'sport','Boule-Platz':'park','Postfiliale 515':'laden','Landgasthaus Drei Kronen':'laden'}
pois={}
def addp(name,lat,lon):
    if name in want and name not in pois: x,z=P(lat,lon); pois[name]={'n':name,'k':want[name],'x':x,'z':z}
for n in t.iter('node'):
    tg=ntags.get(n.get('id'),{})
    if tg.get('name') in want: addp(tg['name'],float(n.get('lat')),float(n.get('lon')))
for w in t.iter('way'):
    tg={x.get('k'):x.get('v') for x in w.findall('tag')}
    if tg.get('name') in want:
        rr=[r.get('ref') for r in w.findall('nd')]
        lat=[];lon=[]
        for n2 in rr:
            pass
        xs=[nodes[r][0] for r in rr if r in nodes]; zs=[nodes[r][1] for r in rr if r in nodes]
        if xs and tg['name'] not in pois: pois[tg['name']]={'n':tg['name'],'k':want[tg['name']],'x':round(sum(xs)/len(xs),1),'z':round(sum(zs)/len(zs),1)}
# bus stops (dedupe by name)
for i,tg in ntags.items():
    if tg.get('highway')=='bus_stop' and tg.get('name'):
        nm='Bushaltestelle '+tg['name'].replace('Moringen ','')
        if nm not in pois: x,z=nodes[i]; pois[nm]={'n':nm,'k':'bus','x':x,'z':z}
b=t.find('bounds');x0,z1=P(float(b.get('minlat')),float(b.get('minlon')));x1,z0=P(float(b.get('maxlat')),float(b.get('maxlon')))
data={'bounds':[x0,z0,x1,z1],'gp':[c for p in gpts for c in p],'roads':roads,'bld':bld,'areas':areas,'streams':streams,'pois':list(pois.values())}
s=json.dumps(data,separators=(',',':'),ensure_ascii=False)
open('/home/claude/game/moringen.json','w').write(s)
print(len(s),'bytes; roads',len(roads),'bld',len(bld),'areas',len(areas),'streams',len(streams),'pois',len(pois),'graphpts',len(gpts))
print(data['bounds'])
for p in pois.values(): print(p)
