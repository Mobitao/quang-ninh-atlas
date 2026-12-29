"""Produce the human-readable audit and handover from the verified data-quality counts."""
from collections import Counter
from common import QUALITY, INPUT, read_csv, read_json


def table(mapping):
    return "\n".join(f"| {k} | {v:,} |" for k,v in sorted(mapping.items(),key=lambda t:(-t[1],t[0])))


def report():
    q=read_json(QUALITY/"data_quality_report.json")
    b=q["baseline"]
    n=q["total_accepted"]
    v=q["accepted_by_level"]
    m=q["missing_fields"]
    src=q["source_distribution"]
    compare=q["comparison"]
    ward=read_csv(QUALITY/"ward_coverage.csv")
    leading=sorted(ward,key=lambda r:-int(r["after"]))[:3]
    conc=sum(int(w["after"]) for w in leading)
    original_conc=sum(int(w["before"]) for w in leading)
    pairs=read_csv(QUALITY/"duplicate_candidates.csv")
    merged=sum(p["decision"].startswith("merge_into_") for p in pairs)
    catalog=Counter(r["reason"] for r in read_csv(QUALITY/"unresolved_records.csv") if r["input_set"]=="V6 catalogue")
    historic=read_json(INPUT/"v6_audit.json")
    retained=compare["retained_site_ids"]
    missing_wards=", ".join(w["ward_name"] for w in q["zero_coverage_wards"]) or "None"
    mapped_address=b["rows"]-b["missing"]["raw_address"]-b["synthetic_addresses"]
    before_native=b["rows"]-b["missing"]["source_record_id"]
    text=f"""# Quảng Ninh business-location data quality report

**{n:,} accepted sites across {q['wards_covered']} of {q['wards_total']} administrative units.** Documentary registration evidence links {v.get('A',0)} sites to {q['registered_entities']} legal entities. Another {v.get('B',0)} sites have corroborated identity and location. Mapping data alone support the remaining {v.get('C',0):,} sites.

## Before and after

| Measure | V6 | Delivered |
|---|---:|---:|
| Accepted mapped sites | {b['rows']:,} | {n:,} |
| Administrative units represented | {b['wards']} / 54 | {q['wards_covered']} / 54 |
| Documented legal entities in a dedicated table | No entity table | {q['registered_entities']} |
| Sites with supplementary matching or registration evidence | 33, including 2 historical operator links | {v.get('A',0)+v.get('B',0)} A or B |
| Mapping-only sites | 467 | {v.get('C',0):,} |
| Sites with a tax code | {b['tax_codes']} ({b['tax_codes']/b['rows']:.1%}) | {q['tax_code_availability']['count']} ({q['tax_code_availability']['fraction']:.2%}) |
| Nonempty source-record ID field | {before_native} / {b['rows']} (mixed catalogue and mapping IDs) | {n:,} / {n:,} (mapping IDs) |
| Nonblank address after removing spatially generated labels | {mapped_address} | {n-m['address']:,}, including {q['address_detail'].get('locality_only',0)} locality-only |
| Rows inside both the supplied outline and their unique ward | {b['rows']-sum(v for k,v in b['spatial_issues'].items() if k!='xy_fields_differ')} | {n:,} |
| Sites carrying a website | No website column | {n-m['website']:,} |

The new release retains {retained} V6 site IDs and adds {compare['new_site_ids']:,} IDs. Some old IDs are now evidence links to a retained site. Others are held or excluded by the published rules. See the missing V6 ID list in the JSON and the source decision tables. The comparison uses identical project boundaries and the same Overture release. The increase reflects additional observations processed and different selection rules. It cannot measure business formation or the percentage of all enterprises mapped.

## Priority findings and corrective actions

| Priority | Audit finding | Action and remaining limitation |
|---|---|---|
| 1 | V6 selected 364 Overture additions by ward quota and formal-name priority. Selection, build and several tests depended on 500. | Examined the complete release bounding box, removed the quota from the production path, and made application checks data-driven. Provider coverage and eligibility filters still influence counts. |
| 1 | The V6 business layer mixed operators, branded locations and facility points. Two historical operator links could be misread as current relationships. | Created a separate registration-backed entity table. The two historical sites use the mapped facility names and retain historical references. Present-day legal or operating status needs separate evidence. |
| 1 | Six V6 points passed the ward test but fell outside the separate Quảng Ninh outline. The X/Y fields differed from point geometry in 32 rows at full numeric precision. | Held polygon conflicts for GIS review and derived X/Y directly from geometry. All accepted points now pass both checks. |
| 2 | V6 placed a generated ward address in {b['synthetic_addresses']} rows and mixed catalogue and geometry IDs. | Kept original text, separated native IDs and supporting IDs, and marked address granularity. A source freeform address can still describe a village or district. |
| 2 | The supplied catalogue had 199 observations and 27 previously mapped coordinates. Some referenced the same site or differed from the current operator. | Linked supported observations and kept {sum(catalog.values())} catalogue observations in review. No existing matched coordinate counted as independent geocoding evidence. |
| 2 | V6 included raw OSM tags next to Vietnamese industry labels. Provider categories can conflict with business names. | Added a common industry-group dimension, preserved raw categories, and held clear conflicts. Source classification remains provisional. |
| 3 | V6 CSV, GeoJSON and both business GeoPackages agreed by site ID, compared properties and point geometry. Build and tests froze the old population. | Preserved format parity, rebuilt both compatibility GeoPackages and embedded the current records in the application. |

## Source accounting

| Inputs | Observations |
|---|---:|
{table(q['source_inputs'])}

**{q['total_source_observations']:,} observations = {n:,} accepted sites + {q['total_linked_observations']:,} linked observations + {q['total_unresolved']:,} review observations + {q['total_rejected']:,} exclusions.** Three registration documents and one reviewed site article supply evidence outside that denominator. The V6 exports, duplicate data directory, 364 selected Overture rows and 33 matched rows are snapshots of observations already represented.

| Exclusion reason | Rows |
|---|---:|
{table(q['rejection_reasons'])}

| Review reason | Rows |
|---|---:|
{table(q['review_reasons'])}

The bounding box also covers areas outside the 54 wards. Exclusions from that rectangle should not be interpreted as rejected enterprises within Quảng Ninh. The review queue includes weak and sometimes noncommercial observations. It is excluded from all dashboard counts.

## Duplication and verification

The pipeline linked {q['linked_by_method'].get('same_typed_osm_object',0)} repeated typed OSM observations across inputs. It inspected {len(pairs)} nearby candidate pairs, merged {merged} under the documented rules and retained {len(pairs)-merged} pairs for review. Distinct locations of the same chain can legitimately be close. This means the final site count may still include multiple representations of the same premises. The exact and candidate POI crosswalk includes {q['cross_layer_links']} links, of which {q['within_poi_layer_same_object']} refer to the same OSM object.

The three Level A operators are Cảng Quảng Ninh, Nhiệt điện Quảng Ninh and Than Hà Lầm. The entity export links each documentary registration to its mapped site. Their coordinates cannot establish an address for the registered head office. Filing dates are recorded because registration evidence has a different lifetime from an operating-status claim. See [the source assessment](DATA_SOURCES.md).

## Geographic coverage and sector bias

Vĩnh Thực gained a source-matched homestay. Independent local reporting identifies the establishment and island, and the point comes from Overture. Cái Chiên's V6 resort point falls inside the detailed ward and outside the coarser project outline. It remains in review. Wards without accepted sites in this release: **{missing_wards}**. [Vĩnh Thực reporting](https://baoquangninh.vn/vinh-thuc-chuyen-minh-xanh-tren-hanh-trinh-phat-trien-ben-vung-3392356.html)

The three most represented units are {', '.join(w['ward_name']+' ('+format(int(w['after']),',')+')' for w in leading)}. Together they contain {conc/n:.1%} of accepted sites, compared with {original_conc/b['rows']:.1%} of V6. Removing the ward quota exposes concentration in the mapping sources. Local business density, market share, and demand require independent denominators and evidence.

| Mapping source | Accepted sites |
|---|---:|
{table(src)}

| Standard industry group | Accepted sites |
|---|---:|
{table(q['industry_groups'])}

## Completeness and freshness

Every accepted row has a meaningful-name screen, native source ID, source URL, coordinates, industry and ward assignment. The spatial assignment and coordinate validation rates are both 100% of accepted rows. These tests cannot establish survey-grade accuracy. A field or phone check would be needed to establish a premises entrance.

| Selected missing fields | Accepted rows |
|---|---:|
{table({k:m[k] for k in ('address','subcategory','website','tax_code','legal_company_name','operating_status','legal_status','source_updated_at')})}

The JSON includes missingness for every canonical column. OSM contributes {src.get('OpenStreetMap',0)} sites from the 2026-12-22 V6 snapshot, with no per-object edit timestamp in the supplied extracts. Overture uses release {q['freshness']['release']}. Accepted primary-provider timestamps span {q['freshness']['provider_update_min']} to {q['freshness']['provider_update_max']}. Geocoding attempts and successes are both zero. The success rate is undefined. The project held a transient map-key input and no testable geocoding credential.

## Phase handover

| Phase | Completed and validated | Output and limitation |
|---|---|---|
| 1. Audit | Inventoried {len(historic['inventory'])} original files, compared business attributes and geometries, identified QGIS dependencies, inspected collection and build assumptions. | \`inputs/v6_audit.json\` includes original hashes, counts and field comparisons. V6 notes remain historical. |
| 2. Schema | Split site and entity grains, defined nullable metadata and preserved identifiers. | \`DATA_DICTIONARY.md\` and \`enterprises.csv\`. A legal identity does not determine a headquarters point. |
| 3. Collection | Screened all 16 release partition envelopes, retrieved all intersecting row groups from qualifying assets, and screened every bundled POI. | \`inputs/collection.json\` and \`inputs/overture_bbox.ndjson.gz\`. OSM scope is the V6 extract. |
| 4. Cleaning | Normalized names and addresses, formatted tax codes and retained source values. | \`scripts/common.py\`, \`scripts/sectors.py\` and canonical location files. Sector and premises accuracy depend on source detail. |
| 5. Spatial validation | Checked coordinates, province coverage and unique ward interiors. Checked WeMap configuration. | \`unresolved_records.csv\`, \`rejected_records.csv\` and \`scripts/geocode.py\`. No geocoding entitlement was available. |
| 6. Integration | Linked typed IDs, catalogue matches and high-confidence cross-source matches. Audited POI overlaps separately. | \`source_links.csv\`, \`duplicate_candidates.csv\` and \`poi_overlap.csv\`. Remaining ambiguous pairs stay visible. |
| 7. Verification | Assigned A/B/C to accepted sites and D to review observations. Used document-backed identity for the entity table. | \`enterprises.csv\`, \`inputs/registration_evidence.csv\`, \`inputs/site_evidence.csv\`. Coverage of public filings is selective. |
| 8. Quality | Reconciled source totals, validated every exported site and compared coverage across all 54 units. | \`data_quality_report.json\`, \`ward_coverage.csv\` and this report. Mapping coverage has no known census denominator. |
| 9. Export | Generated identical canonical site properties and geometry across CSV, GeoJSON and GeoPackage. Updated legacy paths and offline application data. | \`business_locations.*\`, \`GIS/02_Processed\`, \`GIS/03_Export\` and \`index.html\`. See the handover guide for native QGIS verification and application tests. |
"""
    (QUALITY/"DATA_QUALITY_REPORT.md").write_text(text,encoding="utf-8")


if __name__=="__main__":
    report()
