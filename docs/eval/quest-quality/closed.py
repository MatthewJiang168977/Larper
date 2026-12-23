"""How well each closed-place signal matches the city's restaurant inspections.

    python closed.py OFFER.csv INSPECTIONS.json

OFFER.csv: overture_id,name,leaf,cats,lat,lng,confidence,source of the offerable places (source is
the Overture record's first dataset). INSPECTIONS.json: NYC Open Data 43nn-pn8j, grouped by camis,
dba, latitude, longitude with max(inspection_date) as last. A match is a like name within 150 m.
Only food places can be tested this way.
"""
import collections, csv, json, math, re, sys, unicodedata
SPOTS=[(40.7536,-73.9832),(40.7527,-73.9772),(40.7638,-73.9918),(40.7465,-74.0014),(40.7359,-73.9906),(40.7265,-73.9815),(40.7308,-73.9973),(40.7185,-73.9880),(40.7155,-73.9995),(40.7233,-74.0),(40.7075,-74.0090),(40.7857,-73.9757),(40.7736,-73.9566),(40.8090,-73.9480),(40.8420,-73.9390),(40.7145,-73.9615),(40.73,-73.9545),(40.7040,-73.9210),(40.6870,-73.9440),(40.6892,-73.9745),(40.6720,-73.9780),(40.6720,-73.95),(40.6370,-74.0040),(40.5755,-73.9810),(40.7447,-73.9485),(40.7644,-73.9235),(40.7475,-73.8915),(40.7596,-73.83),(40.8547,-73.8885),(40.6430,-74.0760)]
def hav(a,b,c,d):
    k=111320;return math.hypot((a-c)*k,(b-d)*k*math.cos(math.radians(a)))
def norm(s):
    s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower().replace('&',' and ').replace("'",'')
    return [w for w in re.sub('[^a-z0-9]+',' ',s).split() if w not in('the','and','of','restaurant','cafe','bar','nyc','new','york','inc','llc','corp')]
def like(a,b):
    A,B=set(a),set(b)
    if not A or not B:return False
    return ''.join(a)==''.join(b) or len(A&B)/min(len(A),len(B))>=0.75 and len(A&B)>=min(2,min(len(A),len(B)))

D = [r for r in json.load(open(sys.argv[2])) if r.get('latitude') and float(r['latitude']) > 1 and r.get('dba')]
grid = collections.defaultdict(list)
for r in D:
    la, ln = float(r['latitude']), float(r['longitude'])
    grid[(round(la * 400), round(ln * 300))].append((la, ln, norm(r['dba'])))

def inspected(name, lat, lng):
    n = norm(name)
    return any(hav(lat, lng, a, b) <= 150 and like(n, m) for i in (-1, 0, 1) for j in (-1, 0, 1)
               for a, b, m in grid[(round(lat * 400) + i, round(lng * 300) + j)])

rows = [dict(r, lat=float(r['lat']), lng=float(r['lng']), confidence=float(r['confidence'])) for r in csv.DictReader(open(sys.argv[1], encoding='utf-8'))]
FOOD = re.compile('restaurant|cafe|coffee|bar$|pub|diner|tea|bakery|dessert|ice_cream|pizza')
food = [r for r in rows if r['cats'].startswith('food_and_drink') and FOOD.search(r['leaf'] or '') and any(hav(r['lat'], r['lng'], *s) <= 1500 for s in SPOTS)]
for r in food: r['ok'] = inspected(r['name'], r['lat'], r['lng'])
placeholder = lambda r: abs(r['confidence'] - 0.9199122) < 1e-6
band = lambda r: 'placeholder .9199122' if placeholder(r) else '.70-.80' if r['confidence'] < .8 else '.80-.90' if r['confidence'] < .9 else '.90-.97' if r['confidence'] < .97 else '.97+'
for key in (band, lambda r: r['source'], lambda r: f"{band(r)} {r['source']}"):
    t = collections.defaultdict(list)
    for r in food: t[key(r)].append(r['ok'])
    print()
    for k, v in sorted(t.items()):
        if len(v) >= 40: print(f'{k:36} {len(v):6} places  {100 * sum(v) / len(v):3.0f}% inspected')
total = sum(r['ok'] for r in food)
print()
for name, keep in {'keep all': lambda r: True, 'drop placeholder': lambda r: not placeholder(r), 'drop Foursquare': lambda r: r['source'] != 'Foursquare',
                   'floor .93': lambda r: r['confidence'] >= .93, 'floor .97': lambda r: r['confidence'] >= .97}.items():
    k = [r for r in food if keep(r)]
    print(f"{name:18} offerable {sum(map(keep, rows)):6}  food inspected {100 * sum(r['ok'] for r in k) / len(k):3.0f}%  inspected places lost {100 * (1 - sum(r['ok'] for r in k) / total):4.1f}%")
