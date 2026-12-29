"""Lay toa do + doan tom tat Wikipedia (vi) cho danh sach dia danh Quang Ninh."""
import json, time, urllib.parse, urllib.request, urllib.error
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'data/work/wiki_landmarks.json'

# (tieu de wiki, nhom de xuat, loai)
TITLES = [
    ('Vịnh Hạ Long', 'Di sản, danh thắng', 'di sản thiên nhiên thế giới'),
    ('Vườn quốc gia Bái Tử Long', 'Di sản, danh thắng', 'vườn quốc gia'),
    ('Hang Sửng Sốt', 'Di sản, danh thắng', 'hang động'),
    ('Động Thiên Cung', 'Di sản, danh thắng', 'hang động'),
    ('Hang Đầu Gỗ', 'Di sản, danh thắng', 'hang động'),
    ('Quần thể di tích và danh thắng Yên Tử', 'Di sản, danh thắng', 'di tích quốc gia đặc biệt'),
    ('Yên Tử', 'Di sản, danh thắng', 'di tích quốc gia đặc biệt'),
    ('Bãi cọc Bạch Đằng', 'Di tích lịch sử – văn hoá', 'di tích lịch sử'),
    ('Đền An Sinh', 'Di tích lịch sử – văn hoá', 'di tích nhà Trần'),
    ('Đền Xã Tắc', 'Di tích lịch sử – văn hoá', 'di tích lịch sử'),
    ('Đền Xã Tắc (Móng Cái)', 'Di tích lịch sử – văn hoá', 'di tích lịch sử'),
    ('Đình Trà Cổ', 'Di tích lịch sử – văn hoá', 'di tích kiến trúc'),
    ('Đền Cửa Ông', 'Tâm linh', 'đền'),
    ('Chùa Ba Vàng', 'Tâm linh', 'chùa'),
    ('Chùa Cái Bầu', 'Tâm linh', 'chùa'),
    ('Chùa Long Tiên', 'Tâm linh', 'chùa'),
    ('Núi Bài Thơ', 'Thiên nhiên', 'núi'),
    ('Núi Yên Tử', 'Thiên nhiên', 'núi'),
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
    ('Hát nhà tông', 'Lễ hội', 'di sản phi vật thể'),
    ('Hát Then', 'Lễ hội', 'di sản phi vật thể'),
]
API = 'https://vi.wikipedia.org/w/api.php'
out = []
for title, group, kind in TITLES:
    q = urllib.parse.urlencode({'action': 'query', 'prop': 'coordinates|extracts|info', 'inprop': 'url', 'exintro': 1, 'explaintext': 1,
                                'redirects': 1, 'titles': title, 'format': 'json', 'colimit': 'max'})
    d = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(API + '?' + q, headers={'User-Agent': 'market-research-student/1.0 (contact: student project)'})
            with urllib.request.urlopen(req, timeout=30) as r:
                d = json.loads(r.read().decode('utf-8'))
            break
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 3:
                time.sleep(5 * (attempt + 1)); continue
            raise
    time.sleep(1.3)
    page = next(iter(d['query']['pages'].values()))
    if 'missing' in page:
        print('MISSING', title); out.append({'title': title, 'group': group, 'kind': kind, 'missing': True}); time.sleep(0.2); continue
    c = page.get('coordinates') or []
    ex = (page.get('extract') or '').strip().replace('\n', ' ')
    rec = {'title': page['title'], 'group': group, 'kind': kind, 'lon': c[0]['lon'] if c else None, 'lat': c[0]['lat'] if c else None,
           'extract': ex, 'url': page.get('fullurl')}
    out.append(rec)
    print(('OK  ' if c else 'NOCOORD '), page['title'], '|', (ex[:70] + '…') if ex else '(no extract)')
    time.sleep(0.25)
OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
print('saved', OUT, len(out), 'missing', sum(1 for x in out if x.get('missing')), 'no coord', sum(1 for x in out if not x.get('missing') and x.get('lon') is None))
