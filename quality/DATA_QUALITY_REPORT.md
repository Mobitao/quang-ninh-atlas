# Quảng Ninh business-location data quality report

**5,044 accepted sites across 53 of 54 administrative units.** Documentary registration evidence links 3 sites to 3 legal entities. Another 45 sites have corroborated identity and location. Mapping data alone support the remaining 4,996 sites.

## Before and after

| Measure | V6 | Delivered |
|---|---:|---:|
| Accepted mapped sites | 500 | 5,044 |
| Administrative units represented | 53 / 54 | 53 / 54 |
| Documented legal entities in a dedicated table | No entity table | 3 |
| Sites with supplementary matching or registration evidence | 33, including 2 historical operator links | 48 A or B |
| Mapping-only sites | 467 | 4,996 |
| Sites with a tax code | 9 (1.8%) | 10 (0.20%) |
| Nonempty source-record ID field | 383 / 500 (mixed catalogue and mapping IDs) | 5,044 / 5,044 (mapping IDs) |
| Nonblank address after removing spatially generated labels | 395 | 4,655, including 286 locality-only |
| Rows inside both the supplied outline and their unique ward | 494 | 5,044 |
| Sites carrying a website | No website column | 1,368 |

The new release retains 486 V6 site IDs and adds 4,558 IDs. Some old IDs are now evidence links to a retained site. Others are held or excluded by the published rules. See the missing V6 ID list in the JSON and the source decision tables. The comparison uses identical project boundaries and the same Overture release. The increase reflects additional observations processed and different selection rules. It cannot measure business formation or the percentage of all enterprises mapped.

## Priority findings and corrective actions

| Priority | Audit finding | Action and remaining limitation |
|---|---|---|
| 1 | V6 selected 364 Overture additions by ward quota and formal-name priority. Selection, build and several tests depended on 500. | Examined the complete release bounding box, removed the quota from the production path, and made application checks data-driven. Provider coverage and eligibility filters still influence counts. |
| 1 | The V6 business layer mixed operators, branded locations and facility points. Two historical operator links could be misread as current relationships. | Created a separate registration-backed entity table. The two historical sites use the mapped facility names and retain historical references. Present-day legal or operating status needs separate evidence. |
| 1 | Six V6 points passed the ward test but fell outside the separate Quảng Ninh outline. The X/Y fields differed from point geometry in 32 rows at full numeric precision. | Held polygon conflicts for GIS review and derived X/Y directly from geometry. All accepted points now pass both checks. |
| 2 | V6 placed a generated ward address in 105 rows and mixed catalogue and geometry IDs. | Kept original text, separated native IDs and supporting IDs, and marked address granularity. A source freeform address can still describe a village or district. |
| 2 | The supplied catalogue had 199 observations and 27 previously mapped coordinates. Some referenced the same site or differed from the current operator. | Linked supported observations and kept 174 catalogue observations in review. No existing matched coordinate counted as independent geocoding evidence. |
| 2 | V6 included raw OSM tags next to Vietnamese industry labels. Provider categories can conflict with business names. | Added a common industry-group dimension, preserved raw categories, and held clear conflicts. Source classification remains provisional. |
| 3 | V6 CSV, GeoJSON and both business GeoPackages agreed by site ID, compared properties and point geometry. Build and tests froze the old population. | Preserved format parity, rebuilt both compatibility GeoPackages and embedded the current records in the application. |

## Source accounting

| Inputs | Observations |
|---|---:|
| Overture bbox | 73,071 |
| V6 POIs | 2,002 |
| V6 catalogue | 199 |
| V6 OSM sites | 136 |

**75,408 observations = 5,044 accepted sites + 176 linked observations + 14,346 review observations + 55,842 exclusions.** Three registration documents and one reviewed site article supply evidence outside that denominator. The V6 exports, duplicate data directory, 364 selected Overture rows and 33 matched rows are snapshots of observations already represented.

| Exclusion reason | Rows |
|---|---:|
| outside_ward_coverage | 46,124 |
| out_of_scope_category | 9,718 |

| Review reason | Rows |
|---|---:|
| low_source_confidence | 13,196 |
| province_ward_disagreement | 574 |
| missing_or_nondistinctive_name | 178 |
| unconfirmed_source_or_license | 148 |
| no_premise_address | 89 |
| address_without_geocode | 76 |
| coarse_source_point | 54 |
| name_category_conflict | 22 |
| possible_name_match | 6 |
| unconfirmed_catalogue_point | 3 |

The bounding box also covers areas outside the 54 wards. Exclusions from that rectangle should not be interpreted as rejected enterprises within Quảng Ninh. The review queue includes weak and sometimes noncommercial observations. It is excluded from all dashboard counts.

## Duplication and verification

The pipeline linked 134 repeated typed OSM observations across inputs. It inspected 85 nearby candidate pairs, merged 17 under the documented rules and retained 68 pairs for review. Distinct locations of the same chain can legitimately be close. This means the final site count may still include multiple representations of the same premises. The exact and candidate POI crosswalk includes 442 links, of which 412 refer to the same OSM object.

The three Level A operators are Cảng Quảng Ninh, Nhiệt điện Quảng Ninh and Than Hà Lầm. The entity export links each documentary registration to its mapped site. Their coordinates cannot establish an address for the registered head office. Filing dates are recorded because registration evidence has a different lifetime from an operating-status claim. See [the source assessment](DATA_SOURCES.md).

## Geographic coverage and sector bias

Vĩnh Thực gained a source-matched homestay. Independent local reporting identifies the establishment and island, and the point comes from Overture. Cái Chiên's V6 resort point falls inside the detailed ward and outside the coarser project outline. It remains in review. Wards without accepted sites in this release: **Xã Cái Chiên**. [Vĩnh Thực reporting](https://baoquangninh.vn/vinh-thuc-chuyen-minh-xanh-tren-hanh-trinh-phat-trien-ben-vung-3392356.html)

The three most represented units are Phường Bãi Cháy (961), Phường Hồng Gai (628), Phường Hạ Long (490). Together they contain 41.2% of accepted sites, compared with 11.8% of V6. Removing the ward quota exposes concentration in the mapping sources. Local business density, market share, and demand require independent denominators and evidence.

| Mapping source | Accepted sites |
|---|---:|
| Overture Places | 4,631 |
| OpenStreetMap | 413 |

| Standard industry group | Accepted sites |
|---|---:|
| Ăn uống | 1,640 |
| Thương mại và bán lẻ | 1,132 |
| Dịch vụ và viễn thông | 959 |
| Lưu trú | 708 |
| Xây dựng và bất động sản | 215 |
| Vận tải, du lịch và cảng biển | 95 |
| Ô tô và xe máy | 93 |
| Tài chính và bảo hiểm | 56 |
| Công nghiệp và khai khoáng | 49 |
| Năng lượng và nhiên liệu | 49 |
| Y tế và dược phẩm | 48 |

## Completeness and freshness

Every accepted row has a meaningful-name screen, native source ID, source URL, coordinates, industry and ward assignment. The spatial assignment and coordinate validation rates are both 100% of accepted rows. These tests cannot establish survey-grade accuracy. A field or phone check would be needed to establish a premises entrance.

| Selected missing fields | Accepted rows |
|---|---:|
| legal_status | 5,044 |
| operating_status | 5,042 |
| legal_company_name | 5,041 |
| tax_code | 5,034 |
| website | 3,676 |
| source_updated_at | 413 |
| address | 389 |
| subcategory | 1 |

The JSON includes missingness for every canonical column. OSM contributes 413 sites from the 2026-12-22 V6 snapshot, with no per-object edit timestamp in the supplied extracts. Overture uses release 2026-12-16.0. Accepted primary-provider timestamps span 2022-08-08T03:56:49.560Z to 2026-12-07T00:00:00.000Z. Geocoding attempts and successes are both zero. The success rate is undefined. The project held a transient map-key input and no testable geocoding credential.

## Phase handover

| Phase | Completed and validated | Output and limitation |
|---|---|---|
| 1. Audit | Inventoried 50 original files, compared business attributes and geometries, identified QGIS dependencies, inspected collection and build assumptions. | \`inputs/v6_audit.json\` includes original hashes, counts and field comparisons. V6 notes remain historical. |
| 2. Schema | Split site and entity grains, defined nullable metadata and preserved identifiers. | \`DATA_DICTIONARY.md\` and \`enterprises.csv\`. A legal identity does not determine a headquarters point. |
| 3. Collection | Screened all 16 release partition envelopes, retrieved all intersecting row groups from qualifying assets, and screened every bundled POI. | \`inputs/collection.json\` and \`inputs/overture_bbox.ndjson.gz\`. OSM scope is the V6 extract. |
| 4. Cleaning | Normalized names and addresses, formatted tax codes and retained source values. | \`scripts/common.py\`, \`scripts/sectors.py\` and canonical location files. Sector and premises accuracy depend on source detail. |
| 5. Spatial validation | Checked coordinates, province coverage and unique ward interiors. Checked WeMap configuration. | \`unresolved_records.csv\`, \`rejected_records.csv\` and \`scripts/geocode.py\`. No geocoding entitlement was available. |
| 6. Integration | Linked typed IDs, catalogue matches and high-confidence cross-source matches. Audited POI overlaps separately. | \`source_links.csv\`, \`duplicate_candidates.csv\` and \`poi_overlap.csv\`. Remaining ambiguous pairs stay visible. |
| 7. Verification | Assigned A/B/C to accepted sites and D to review observations. Used document-backed identity for the entity table. | \`enterprises.csv\`, \`inputs/registration_evidence.csv\`, \`inputs/site_evidence.csv\`. Coverage of public filings is selective. |
| 8. Quality | Reconciled source totals, validated every exported site and compared coverage across all 54 units. | \`data_quality_report.json\`, \`ward_coverage.csv\` and this report. Mapping coverage has no known census denominator. |
| 9. Export | Generated identical canonical site properties and geometry across CSV, GeoJSON and GeoPackage. Updated legacy paths and offline application data. | \`business_locations.*\`, \`GIS/02_Processed\`, \`GIS/03_Export\` and \`index.html\`. See the handover guide for native QGIS verification and application tests. |
