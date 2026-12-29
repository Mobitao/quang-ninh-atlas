"""Commercial category rules adapted from the supplied V6 classifier."""
import re
from common import key

def business(p,name):
    h=(p.get('taxonomy') or {}).get('hierarchy') or []
    root=h[0] if h else ''; cat=p.get('basic_category') or ''; sub=(p.get('taxonomy') or {}).get('primary') or cat
    nn=key(name)
    formal=bool(re.search(r'\b(cong ty|cty|tnhh|ctcp|co phan|jsc|corporation|company|ltd|tap doan)\b', nn))
    if re.search(r'^(nha cua|nha rieng|nha toi|trang ca nhan|hoi nhom|hoi dong|uy ban|ubnd|cong an|tram y te|nha van hoa|chua |den |dinh |truong |ban quan ly )',nn):return None
    if re.search(r'\b(closed permanently|da dong cua|nghi kinh doanh)\b',nn):return None
    if cat in ('government_office','social_or_community_service','religious_organization','association','public_service','post_office'):return None
    if root=='services_and_business':
        if cat in ('corporate_or_business_office','manufacturer','b2b_service','professional_service','building_or_construction_service','real_estate_service','home_service','shipping_or_delivery_service','financial_service','insurance_service','automotive_service','event_or_party_service','marketing_service','it_service','employment_service','business_service','energy_service','security_service','printing_service','legal_service') or formal:
            if 'manufactur' in cat:return 'Sản xuất'
            if 'construct' in cat:return 'Xây dựng'
            if 'real_estate' in cat:return 'Bất động sản'
            if 'shipping' in cat:return 'Vận tải và logistics'
            if 'financ' in cat or 'insurance' in cat:return 'Tài chính và bảo hiểm'
            if 'automotive' in cat:return 'Dịch vụ ô tô'
            return 'Dịch vụ doanh nghiệp'
        return None
    if root=='shopping' and cat not in ('shopping','market','marketplace'):
        if cat=='auto_dealer':return 'Ô tô và xe máy'
        return 'Bán lẻ và thương mại'
    if root=='food_and_drink' and cat in ('restaurant','casual_eatery','coffee_shop','cafe','fast_food','bakery','bar','non_alcoholic_beverage_venue','food_and_beverage_store','ice_cream_shop'):return 'Ẩm thực'
    if root=='lodging' and cat in ('hotel','resort','guest_house','motel','hostel','bed_and_breakfast','vacation_rental'):return 'Lưu trú'
    if root=='travel_and_transportation' and cat in ('travel_service','taxi_or_ride_share_service','car_rental','transportation_service','tour_operator','shipping_or_delivery_service','gas_station'):return 'Du lịch và vận tải'
    if root=='lifestyle_services' and cat in ('personal_or_beauty_service','wellness_service','animal_or_pet_service','laundry_service','photography_service'):return 'Dịch vụ cá nhân'
    if root=='health_care' and cat in ('pharmacy_and_drug_store','dental_clinic','optometrist','veterinary_clinic'):return 'Y tế và dược phẩm'
    if root in ('industrial','industry','manufacturing','industrial_and_manufacturing'):return 'Công nghiệp'
    # Make an exception only for clearly named firms in a non-public category.
    if formal and root in ('shopping','travel_and_transportation','lifestyle_services','health_care','lodging','food_and_drink'):return 'Dịch vụ thương mại'
    return None
