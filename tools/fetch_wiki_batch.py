"""Lay toa do + doan tom tat Wikipedia (vi) cho danh sach dia danh Quang Ninh — ban gom batch + cache."""
import json, time, urllib.parse, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'data/work/wiki_landmarks.json'
CACHE = ROOT / 'data/work/wiki_cache.json'

TITLES = [
    ('Vịnh Hạ Long', 'Di sản, danh thắng', 'di sản thiên nhiên thế giới'),
    ('Vườn quốc gia Bái Tử Long', 'Di sản, danh thắng', 'vườn quốc gia'),
    ('Hang Sửng Sốt', 'Di sản, danh thắng', 'hang động'),
    ('Động Thiên Cung', 'Di sản, danh thắng', 'hang động'),
    ('Hang Đầu Gỗ', 'Di sản, danh thắng', 'hang động'),
    ('Yên Tử', 'Di sản, danh thắng', 'di tích quốc gia đặc biệt'),
    ('Đền An Sinh', 'Di tích lịch sử – văn hoá', 'di tích nhà Trần'),
    ('Đình Trà Cổ', 'Di tích lịch sử – văn hoá', 'di tích kiến trúc'),
    ('Đền Cửa Ông', 'Tâm linh', 'đền'),
    ('Chùa Ba Vàng', 'Tâm linh', 'chùa'),
    ('Chùa Cái Bầu', 'Tâm linh', 'chùa'),
    ('Chùa Long Tiên', 'Tâm linh', 'chùa'),
    ('Núi Bài Thơ', 'Thiên nhiên', 'núi'),
    ('Cao Ba Lanh', 'Thiên nhiên', 'núi'),
    ('Mũi Sa Vĩ', 'Thiên nhiên', 'mũi đất'),
    ('Cô Tô', 'Thiên nhiên', 'đảo'),
    ('Quan Lạn', 'Thiên nhiên', 'đảo'),
    ('Đảo Tuần Châu', 'Du lịch, tham quan', 'đảo du lịch'),
    ('Bảo tàng Quảng Ninh', 'Du lịch, tham quan', 'bảo tàng'),
    ('Sân bay quốc tế Vân Đồn', 'Cửa ngõ', 'sân bay'),
    ('Cảng Cái Lân', 'Cửa ngõ', 'cảng biển'),
    ('Cửa khẩu quốc tế Móng Cái', 'Cửa ngõ', 'cửa khẩu'),
    ('Lễ hội đền Cửa Ông', 'Lễ hội', 'lễ hội'),
    ('Hội Yên Tử', 'Lễ hội', 'lễ hội'),
    ('Hội đình Trà Cổ', 'Lễ hội', 'lễ hội'),
]
API = 'https://vi.wikipedia.org/w/api.php'
cache = json.loads(CACHE.read_text(encoding='utf-8')) if CACHE.exists() else {}
pending = [t for t, _, _ in TITLES if t not in cache]


def call(batch):
    q = urllib.parse.urlencode({'action': 'query', 'prop': 'coordinates|extracts|info', 'inprop': 'url', 'exintro': 1, 'explaintext': 1,
                                'redirects': 1, 'titles': '|'.join(batch), 'format': 'json', 'colimit': 'max', 'exlimit': 'max'})
    req = urllib.request.Request(API + '?' + q, headers={'User-Agent': 'market-research-student/1.0 (student project, low volume)'})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.loads(r.read().decode('utf-8'))


while pending:
    batch = pending[:8]; pending = pending[8:]
    d = None
    for attempt in range(5):
        try:
            d = call(batch); break
        except urllib.error.HTTPError as e:
            if e.code == 429:
                wait = 15 + attempt * 15
                print('429 -> sleep', wait, flush=True); time.sleep(wait); continue
            raise
    if d is None:
        print('skip batch after retries', batch, flush=True); continue
    pages = d['query']['pages']
    norm = {n['from']: n['to'] for n in d['query'].get('normalized', [])}
    for p in pages.values():
        c = p.get('coordinates') or []
        cache[p['title']] = {'title': p['title'], 'missing': 'missing' in p, 'lon': c[0]['lon'] if c else None, 'lat': c[0]['lat'] if c else None,
                             'extract': (p.get('extract') or '').strip().replace('\n', ' '), 'url': p.get('fullurl')}
    for src in batch:
        if src in cache:
            continue
        target = norm.get(src, src)
        cache[src] = cache.get(target, {'title': src, 'missing': True, 'lon': None, 'lat': None, 'extract': '', 'url': None})
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding='utf-8')
    print('batch done, cache', len(cache), flush=True)
    time.sleep(3)

out = []
for title, group, kind in TITLES:
    r = dict(cache.get(title, {'missing': True}))
    r.update({'title': title, 'group': group, 'kind': kind})
    out.append(r)
OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
print('saved', len(out), 'OK:', sum(1 for x in out if not x.get('missing')), '| coords:', sum(1 for x in out if x.get('lon') is not None),
      '| missing:', [x['title'] for x in out if x.get('missing')])
