"""Dung bo du lieu heritage cho Quang Ninh: dia danh, lich le hoi, cua ngo, thu tuc.

Nguon:
  - Wikipedia tieng Viet (toa do + doan tom tat) : data/work/wiki_landmarks.json
  - OpenStreetMap (toa do)                        : data/work/heritage_osm.json, heritage_gates.json, heritage_keywords.json
  - Cong TTDT tinh Quang Ninh (lich le hoi)       : URL trong calendar[].source
Ket qua: data/heritage.json
"""
import json
from pathlib import Path
from shapely.geometry import shape, Point
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parent.parent
WORK = ROOT / 'data/work'
wards = json.loads((ROOT / 'GIS/03_Export/quang_ninh_wards_population.geojson').read_text(encoding='utf-8-sig'))['features']
wg = [shape(w['geometry']).buffer(0) for w in wards]
tree = STRtree(wg)
ward_name = [w['properties']['ward_name'] for w in wards]


def ward_of(lon, lat):
    pt = Point(lon, lat)
    idx = tree.query(pt, predicate='intersects')
    return ward_name[int(idx[0])] if len(idx) else ''


wiki = {r['title']: r for r in json.loads((WORK / 'wiki_landmarks.json').read_text(encoding='utf-8'))}
osm = {r['name']: r for r in json.loads((WORK / 'heritage_osm.json').read_text(encoding='utf-8'))}
gates = {r['name']: r for r in json.loads((WORK / 'heritage_gates.json').read_text(encoding='utf-8'))}
kw = {r['name']: r for r in json.loads((WORK / 'heritage_keywords.json').read_text(encoding='utf-8'))}
kw_lower = {k.lower(): v for k, v in kw.items()}


def trim(text, n=240):
    text = (text or '').strip()
    if len(text) <= n:
        return text
    cut = text[:n]
    i = max(cut.rfind('. '), cut.rfind('; '))
    return (cut[:i + 1] if i > 80 else cut.rstrip() + '…')


GROUPS = [
    ('disan', 'Di sản, danh thắng', '#1f7a6b'),
    ('lichsu', 'Di tích lịch sử – văn hoá', '#8a5a1c'),
    ('tamlinh', 'Tâm linh', '#7c3f8a'),
    ('thiennhien', 'Thiên nhiên', '#2f6b3a'),
    ('dulich', 'Du lịch, tham quan', '#21618c'),
    ('cuango', 'Cửa ngõ (cho DN ngoài tỉnh)', '#b02b4b'),
]
POINTS = []


def add(pid, name, group, kind, lon, lat, summary='', source_url='', source_kind=''):
    if lon is None or lat is None:
        return
    POINTS.append({'id': pid, 'name': name, 'group': group, 'kind': kind, 'lon': round(lon, 6), 'lat': round(lat, 6),
                   'ward': ward_of(lon, lat), 'summary': trim(summary), 'source_url': source_url, 'source': source_kind})


# --- Wikipedia coords + summary ---
for title, gid, kind in [
    ('Vịnh Hạ Long', 'disan', 'di sản thiên nhiên thế giới'),
    ('Vườn quốc gia Bái Tử Long', 'disan', 'vườn quốc gia'),
    ('Hang Sửng Sốt', 'disan', 'hang động'),
    ('Động Thiên Cung', 'disan', 'hang động'),
    ('Hang Đầu Gỗ', 'disan', 'hang động'),
    ('Yên Tử', 'disan', 'di tích quốc gia đặc biệt'),
    ('Núi Bài Thơ', 'thiennhien', 'núi'),
    ('Cao Ba Lanh', 'thiennhien', 'núi'),
    ('Mũi Sa Vĩ', 'thiennhien', 'mũi đất'),
    ('Đảo Tuần Châu', 'dulich', 'đảo du lịch'),
]:
    r = wiki.get(title) or {}
    if r.get('lon'):
        add('wiki-' + str(abs(hash(title)) % 100000), title, gid, kind, r['lon'], r['lat'], r.get('extract', ''), r.get('url', ''), 'Wikipedia tiếng Việt')

# --- OSM coords (+ wiki summary when available) ---
OSM_PICK = [
    # (ten trong OSM, ten hien thi, group, kind, wiki title neu co)
    ('Hang Luồn Cave Entrance', 'Hang Luồn', 'disan', 'hang động', None),
    ('Bãi cọc Yên Giang', 'Bãi cọc Bạch Đằng (Yên Giang)', 'lichsu', 'di tích lịch sử', None),
    ('Đền Xã Tắc', 'Đền Xã Tắc', 'lichsu', 'di tích lịch sử', None),
    ('Đình Trà Cổ', 'Đình Trà Cổ', 'lichsu', 'di tích kiến trúc', 'Đình Trà Cổ'),
    ('Đền An Sinh', 'Đền An Sinh', 'lichsu', 'di tích nhà Trần', 'Đền An Sinh'),
    ('Nhà thờ Trà Cổ', 'Nhà thờ Trà Cổ', 'lichsu', 'kiến trúc cổ', None),
    ('Đền Cửa Ông', 'Đền Cửa Ông', 'tamlinh', 'đền', 'Đền Cửa Ông'),
    ('Chùa Ba Vàng', 'Chùa Ba Vàng', 'tamlinh', 'chùa', 'Chùa Ba Vàng'),
    ('Chùa Cái Bầu', 'Chùa Cái Bầu', 'tamlinh', 'chùa', None),
    ('Hùa Long Tiên', 'Chùa Long Tiên', 'tamlinh', 'chùa', None),
    ('Chùa Trúc Lâm đảo Trần', 'Chùa Trúc Lâm đảo Trần', 'tamlinh', 'chùa', None),
    ('Đền Thiên Hậu Thánh Mẫu', 'Đền Thiên Hậu Thánh Mẫu', 'tamlinh', 'đền', None),
    ('Bảo tàng Quảng Ninh', 'Bảo tàng Quảng Ninh', 'dulich', 'bảo tàng', 'Bảo tàng Quảng Ninh'),
    ('Làng đàn nông cụ Hưng Học', 'Làng đàn nông cụ Hưng Học', 'dulich', 'làng nghề', None),
    ('Động Mê Cung', 'Động Mê Cung', 'thiennhien', 'hang động', None),
    ('Hang Bồ Nâu', 'Hang Bồ Nâu', 'thiennhien', 'hang động', None),
    ('Thác sông Mooc', 'Thác sông Mooc', 'thiennhien', 'thác nước', None),
    ('Mũi Sa Vĩ', 'Mũi Sa Vĩ', 'thiennhien', 'mũi đất', 'Mũi Sa Vĩ'),
]
seen_names = {p['name'] for p in POINTS}
for osm_name, display, gid, kind, wtitle in OSM_PICK:
    r = osm.get(osm_name)
    if not r or display in seen_names:
        continue
    w = wiki.get(wtitle) if wtitle else None
    add('osm-' + r['id'].replace('/', '-'), display, gid, kind, r['lon'], r['lat'],
        (w or {}).get('extract', ''), r['id'].replace('/', '/') and ('https://www.openstreetmap.org/' + r['id']), 'OpenStreetMap' + (' + Wikipedia' if w else ''))
    seen_names.add(display)

# --- gates: san bay, cang, cua khau, pha, dao ---
for key, display, kind in [
    ('Sân bay quốc tế Vân Đồn', 'Sân bay quốc tế Vân Đồn', 'sân bay'),
    ('Cảng tàu khách quốc tế Hạ Long', 'Cảng tàu khách quốc tế Hạ Long', 'cảng tàu khách'),
    ('Phà Rừng', 'Phà Rừng (Quảng Yên – Hải Phòng)', 'phà'),
]:
    r = gates.get(key)
    if r and display not in seen_names:
        w = wiki.get(display)
        add('gate-' + r['id'].replace('/', '-'), display, 'cuango', kind, r['lon'], r['lat'], (w or {}).get('extract', ''), 'https://www.openstreetmap.org/' + r['id'], 'OpenStreetMap' + (' + Wikipedia' if w else ''))
        seen_names.add(display)

for key, display, kind in [
    ('Cửa khẩu Bắc Luân 2', 'Cửa khẩu quốc tế Móng Cái (Bắc Luân 2)', 'cửa khẩu quốc tế'),
    ('Cửa khẩu Hoành Mô', 'Cửa khẩu Hoành Mô', 'cửa khẩu'),
    ('Cửa khẩu Bắc Phong Sinh', 'Cửa khẩu Bắc Phong Sinh', 'cửa khẩu'),
    ('Đảo Cô Tô Con', 'Đảo Cô Tô', 'đảo'),
    ('Quan Lạn', 'Đảo Quan Lạn', 'đảo'),
    ('Thiền viện Trúc Lâm Yên Tử', 'Thiền viện Trúc Lâm Yên Tử', 'thiền viện'),
]:
    r = kw.get(key) or kw_lower.get(key.lower())
    if not r:
        continue
    grp = 'cuango' if kind.startswith(('cửa khẩu', 'đảo')) else 'tamlinh'
    if kind == 'đảo':
        grp = 'thiennhien'
    if display in seen_names:
        continue
    add('kw-' + r['id'].replace('/', '-'), display, grp, kind, r['lon'], r['lat'], '', 'https://www.openstreetmap.org/' + r['id'], 'OpenStreetMap')
    seen_names.add(display)

# --- lich le hoi (nguon) ---
CAL_SRC = 'https://www.quangninh.gov.vn/Trang/ChiTietBVGioiThieu.aspx?bvid=599'
CAL = [
    {'id': 'den-cua-ong', 'title': 'Lễ hội đền Cửa Ông', 'place': 'Đền Cửa Ông, phường Cửa Ông (Cẩm Phả)', 'when': 'Mùng 3–4 tháng 2 âm lịch, kéo dài đến hết tháng 3 âm lịch; năm chẵn có phần lễ lớn (hai năm một lần)', 'month': 2, 'cal': 'am', 'status': 'official', 'source': 'https://www.quangninh.gov.vn/donvi/cuaong/Trang/ChiTietTinTuc.aspx?nid=549'},
    {'id': 'yen-tu', 'title': 'Lễ hội Xuân Yên Tử', 'place': 'Khu di tích Yên Tử, phường Yên Tử (Uông Bí)', 'when': 'Khai hội mùng 10 tháng Giêng âm lịch, mùa hội kéo dài suốt ba tháng xuân', 'month': 1, 'cal': 'am', 'status': 'official', 'source': CAL_SRC},
    {'id': 'ngoa-van', 'title': 'Lễ hội Xuân Ngọa Vân', 'place': 'Di tích Ngọa Vân (Đông Triều)', 'when': 'Khai hội ngày 9 tháng Giêng âm lịch, đến hết tháng 3 âm lịch', 'month': 1, 'cal': 'am', 'status': 'official', 'source': 'https://www.quangninh.gov.vn/chuyen-de/DH-Dang/Trang/ChiTietTinTuc.aspx?nid=132273'},
    {'id': 'tra-co', 'title': 'Lễ hội đình Trà Cổ', 'place': 'Đình Trà Cổ, phường Móng Cái 1', 'when': 'Từ ngày 30 tháng 5 đến mùng 3 tháng 6 âm lịch hằng năm', 'month': 6, 'cal': 'am', 'status': 'official', 'source': CAL_SRC},
    {'id': 'quan-lan', 'title': 'Hội đình Quan Lạn', 'place': 'Đình Quan Lạn (Vân Đồn)', 'when': 'Từ 10 đến khoảng 20 tháng 6 âm lịch, chính hội 18/6 (nguồn thứ cấp)', 'month': 6, 'cal': 'am', 'status': 'secondary', 'source': 'https://linhdia.vn/blog/chua-den-quang-ninh-ngoai-yen-tu-8-noi-va-lich-hoi-2027'},
    {'id': 'bach-dang', 'title': 'Lễ hội Bạch Đằng', 'place': 'Quảng Yên (nguồn thứ cấp)', 'when': 'Tháng 3 âm lịch (nguồn thứ cấp)', 'month': 3, 'cal': 'am', 'status': 'secondary', 'source': 'https://royalhalonghotel.com/vi/lich-le-hoi-quang-ninh-2027-top-su-kien-khong-the-bo-lo'},
    {'id': 'soong-co', 'title': 'Ngày hội Soóng Cọ', 'place': 'Bình Liêu (nguồn thứ cấp)', 'when': 'Tháng 3 âm lịch (nguồn thứ cấp)', 'month': 3, 'cal': 'am', 'status': 'secondary', 'source': 'https://royalhalonghotel.com/vi/lich-le-hoi-quang-ninh-2027-top-su-kien-khong-the-bo-lo'},
    {'id': 'carnaval', 'title': 'Carnaval Hạ Long', 'place': 'Hạ Long (nguồn thứ cấp)', 'when': 'Cuối tháng 4 – đầu tháng 5 dương lịch (nguồn thứ cấp)', 'month': 4, 'cal': 'duong', 'status': 'secondary', 'source': 'https://royalhalonghotel.com/vi/lich-le-hoi-quang-ninh-2027-top-su-kien-khong-the-bo-lo'},
    {'id': 'mua-vang', 'title': 'Hội Mùa vàng Bình Liêu', 'place': 'Bình Liêu (nguồn thứ cấp)', 'when': 'Tháng 10–11 dương lịch (nguồn thứ cấp)', 'month': 10, 'cal': 'duong', 'status': 'secondary', 'source': 'https://royalhalonghotel.com/vi/lich-le-hoi-quang-ninh-2027-top-su-kien-khong-the-bo-lo'},
]

PROCEDURES = [
    {'step': 1, 'title': 'Xác định dự án có thuộc diện chấp thuận chủ trương đầu tư', 'body': 'Dự án ngoài khu công nghiệp, khu kinh tế và thuộc danh mục phải chấp thuận thì trình cơ quan có thẩm quyền (Thủ tướng Chính phủ hoặc UBND cấp tỉnh) chấp thuận chủ trương đầu tư trước khi cấp Giấy chứng nhận đăng ký đầu tư.', 'who': 'Sở Kế hoạch và Đầu tư tỉnh (đầu mối tiếp nhận)', 'url': 'https://quangninh.gov.vn/'},
    {'step': 2, 'title': 'Làm thủ tục cấp Giấy chứng nhận đăng ký đầu tư', 'body': 'Nộp hồ sơ đề nghị cấp Giấy chứng nhận đăng ký đầu tư tại cơ quan đăng ký đầu tư (theo Luật Đầu tư). Với dự án trong khu công nghiệp, khu kinh tế, làm việc với Ban quản lý khu kinh tế.', 'who': 'Sở Kế hoạch và Đầu tư / Ban quản lý KKT tỉnh', 'url': 'https://quangninh.gov.vn/'},
    {'step': 3, 'title': 'Thu xếp mặt bằng: thuê đất, giao đất, giải phóng mặt bằng', 'body': 'Đề nghị thuê đất/giao đất theo Luật Đất đai; ký hợp đồng thuê đất hạ tầng khu công nghiệp nếu thuê lại nhà xưởng; thỏa thuận về giải phóng mặt bằng với địa phương.', 'who': 'Sở Nông nghiệp và Môi trường / Ban quản lý KKT / UBND xã, phường', 'url': 'https://quangninh.gov.vn/'},
    {'step': 4, 'title': 'Thủ tục xây dựng: quy hoạch, thiết kế, giấy phép xây dựng', 'body': 'Lập quy hoạch chi tiết, thẩm duyệt thiết kế cơ sở/thiết kế xây dựng, xin giấy phép xây dựng (hoặc miễn giấy phép theo quy định) và thẩm duyệt phòng cháy chữa cháy trước khi khởi công.', 'who': 'Sở Xây dựng / Ban quản lý KKT', 'url': 'https://quangninh.gov.vn/'},
    {'step': 5, 'title': 'Đi vào hoạt động: đăng ký thuế, hải quan, lao động', 'body': 'Đăng ký doanh nghiệp và mã số thuế, làm thủ tục hải quan (nếu xuất nhập khẩu), đăng ký sử dụng lao động, báo cáo vận hành thử nghiệm và cam kết tiến độ đầu tư.', 'who': 'Cục Thuế / Hải quan / Sở Nội vụ (lao động)', 'url': 'https://quangninh.gov.vn/'},
]

CONTACTS = [
    {'name': 'Cổng thông tin điện tử tỉnh Quảng Ninh', 'url': 'https://quangninh.gov.vn/', 'what': 'Văn bản, thủ tục, tin đầu tư'},
    {'name': 'Cổng du lịch Quảng Ninh', 'url': 'https://dulich.quangninh.gov.vn/', 'what': 'Điểm đến, lễ hội, thông tin du lịch'},
]

out = {
    'note': 'Dữ liệu địa danh: toạ độ từ OSM/Wikipedia; mô tả trích Wikipedia tiếng Việt (cắt ngắn); lễ hội theo ngày âm lịch — ngày dương thay đổi theo năm, cần đối chiếu lịch năm hiện tại. Không phải bản đồ bảo vệ di sản: chỉ là điểm tham chiếu.',
    'checked_on': '2026-12-25',
    'groups': [{'id': g, 'name': n, 'color': c} for g, n, c in GROUPS],
    'points': POINTS,
    'calendar': CAL,
    'procedures': PROCEDURES,
    'contacts': CONTACTS,
}
(ROOT / 'data/heritage.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
from collections import Counter
print('points', len(POINTS), Counter(p['group'] for p in POINTS))
print('no ward', sum(1 for p in POINTS if not p['ward']), '| no summary', sum(1 for p in POINTS if not p['summary']))
print('calendar', len(CAL), 'official', sum(1 for c in CAL if c['status'] == 'official'))
for p in POINTS:
    if p['group'] == 'cuango':
        print('  gate:', p['name'], p['lon'], p['lat'], '|', p['ward'])
