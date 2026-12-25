# Baut orte.json (alle Orte in Deutschland mit PLZ und Kreis) aus GeoNames (CC BY 4.0).
# Aufruf: python3 src/orte_bauen.py ORDNER   (darin plz/DE.txt aus export/zip/DE.zip und dump/DE.txt aus export/dump/DE.zip)
import sys, os, json, math, collections
S = os.path.dirname(os.path.abspath(__file__)); D = sys.argv[1]
plz = [l.rstrip('\n').split('\t') for l in open(os.path.join(D, 'plz/DE.txt'), encoding='utf-8')]
kreis = {}; grid = collections.defaultdict(list); byname = collections.defaultdict(list)
for r in plz:
    la, lo = float(r[9]), float(r[10]); kreis.setdefault(r[8], collections.Counter())[r[7]] += 1
    e = (r[1], r[2], la, lo); grid[(int(la * 10), int(lo * 10))].append(e); byname[r[2]].append(e)
dist = lambda a, b, c, d: math.hypot((a - c) * 111.2, (b - d) * 111.3 * math.cos(math.radians(a)))
kn = {k: v.most_common(1)[0][0] for k, v in kreis.items()}
kl = sorted(set(kn.values())); ki = {n: i for i, n in enumerate(kl)}
best = {}
for l in open(os.path.join(D, 'dump/DE.txt'), encoding='utf-8'):
    r = l.rstrip('\n').split('\t')
    if r[6] != 'P' or r[7] not in ('PPL', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4', 'PPLC', 'PPLX', 'PPLF'): continue
    n, la, lo, pop = r[1], float(r[4]), float(r[5]), int(r[14] or 0)
    c = [e for e in byname.get(n, []) if dist(la, lo, e[2], e[3]) < 12]
    if not c:
        for i in range(-1, 2):
            for j in range(-1, 2): c += grid.get((int(la * 10) + i, int(lo * 10) + j), [])
    p = min(c, key=lambda e: dist(la, lo, e[2], e[3]))[0] if c else ''
    k = ki.get(kn.get(r[12], ''), -1); key = (n, k)
    if key not in best or best[key][5] < pop: best[key] = (n, p, k, round(la, 3), round(lo, 3), pop)
o = sorted(best.values(), key=lambda e: (-e[5], e[0]))
json.dump({'k': kl, 'o': [[a, b, c, round(d * 1000), round(e * 1000), f] for a, b, c, d, e, f in o]}, open(os.path.join(S, 'daten/orte.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(o), 'Orte', os.path.getsize(os.path.join(S, 'daten/orte.json')) // 1024, 'KB', [e for e in o if e[0] in ('Moringen', 'Northeim', 'Thüdinghausen', 'Fredelsloh')])
