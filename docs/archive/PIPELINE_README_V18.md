# Quảng Ninh GIS and market-research handover

Open `index.html` at the project root for the offline dashboard. Open `GIS/Quang_Ninh_FIXED.qgz` for the six-layer QGIS project. All project references are relative, so extract the full archive before opening either file.

| Consumer | Use | Join key |
|---|---|---|
| GIS engineer | `quality/business_locations.gpkg`, layer `business_locations`, EPSG:4326 Point | `record_id` for sites, string `ward_code` for polygons |
| Analyst | `quality/business_locations.csv` for sites and `quality/enterprises.csv` for documented legal entities | Nullable site `enterprise_id` joins to entity `enterprise_id` |
| Web developer | Existing `GIS/03_Export/quang_ninh_companies.geojson` and `build.py` | Legacy `site_id` equals canonical `record_id` |
| Data steward | `unresolved_records.csv`, `rejected_records.csv`, `duplicate_candidates.csv`, `source_links.csv`, `poi_overlap.csv` | Source dataset plus native ID, or the site ID on a match edge |

## Rebuild offline

Use Python 3.14, a virtual environment, and the pinned GIS dependencies. The release was tested on Windows with CPython 3.14.3 and Node.js 26.13.0. The shipped data, HTML and QGIS project can be opened without Python. From the project root in PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r quality/requirements.txt
.\.venv\Scripts\python tools/expand_companies.py
.\.venv\Scripts\python tools/verify_v6.py
node tests/test-logic.cjs
```

The rebuild reads the frozen inputs, creates canonical tables in a temporary directory, verifies them, publishes the legacy exports, rebuilds the dashboard, renders the quality report and then checks integration. Run one publisher at a time and close editable GeoPackages before publication. If interrupted, rerun the same command. The input ZIP and all original raw project datasets remain available. GDAL can change internal GeoPackage metadata timestamps on recreation. Compare rows, geometry and stable CSV content for reproducibility.

### Optional source refresh and baseline audit

```powershell
.\.venv\Scripts\python quality/scripts/collect.py
.\.venv\Scripts\python tools/expand_companies.py
.\.venv\Scripts\python quality/scripts/audit_v6.py "C:\path\to\Quang_Ninh_Market_Research_v6.zip"
.\.venv\Scripts\python tools/verify_data.py "C:\path\to\Quang_Ninh_Market_Research_v6.zip"
```

Collection reads the public, pinned Overture release. It obtains the bounding box from all 54 project polygons, reads STAC item bounds and Parquet row-group bounds, and fetches only selected data columns using HTTP ranges. The resulting gzip file holds one source observation per line and retains nested metadata. The manifest lists each tested item and extracted group. A network failure leaves a partial file and does not publish an incomplete point snapshot. A refresh updates the acquisition date. To migrate to a different Overture release, update the pinned release, recheck schema and provider licenses, and reconcile retired or changed V6 IDs before publishing. No production step targets a particular row count.

`quality/inputs/v6_locations.geojson` is a byte copy of the V6 business export. `v6_audit.json` inventories the ZIP, including historical scripts, validation results, data sources, mirrors, GeoPackages, QGIS project, web assets and exported layers. The V3 and selected-364 raw files remain under `GIS/01_Raw`. Existing V6 summary JSON and historical text files describe the supplied baseline. Use the quality report for current counts.

## Rules for accepting a site

1. Parse source identity and preserve the original observation. OSM ways, nodes and relations have distinct namespaces. V6 catalogue IDs are separate from geometry IDs.
2. Clean Unicode and normalize text for matching. Screen named commercial categories, closures, missing or generic names, clearly noncommercial names and identifiable category conflicts. Preserve a clean industry and the harmonized V6 industry group. A sector is a provisional classification.
3. For a mapping-only Overture point, require primary-provider provenance, accepted row licenses, source confidence of at least 0.78, and a point that is not coarsely rounded in both axes. An individually reviewed entry in `site_evidence.csv` can establish identity and industry with independent source and ward evidence. The release preserves its actual provider score. OSM has no corresponding score.
4. Test WGS84 coordinate validity, intersection with a unique ward interior and coverage by the separate Quảng Ninh outline. Assign the polygon's code and name. Hold ambiguous and conflicting boundaries. A point-on-surface represents the mapped facility footprint. Never move a point to force a match.
5. Link identical typed OSM observations. Search up to approximately 120 m for normalized-name equality, similar names, shared tax code or corroborating address/category. For a unique cross-source pair, require the same normalized name, industry and ward within 20 m, with independent OSM and Meta/Microsoft source lineage. Conflicting detailed addresses or tax IDs block merges. A same-provider-family candidate can merge at 5 m only with exact normalized name, category, industry, ward and matching detailed address. Other candidates retain separate sites with a review edge. Distances are local equirectangular approximations used only for candidate matching.
6. Link catalogue observations by a prior source ID or exact normalized name and existing project coordinate. A name-only match goes to review. Store legal registration evidence separately. The type and status dictionary explains the A–D levels.
7. Export canonical attributes and re-read CSV, GeoJSON and GeoPackage with GDAL/Arrow. Validate all required fields, geometry, ward, tax-code syntax, entity joins, source accounting and point parity. The original 2,002 POIs remain in their own layer.

## Address-only candidates

The project uses a user-entered WeMap map-display token in memory. No reusable WeMap credential or demonstrated geocoding entitlement was found. The delivered batch made zero geocoding calls.

`quality/scripts/geocode.py` is an optional client for a separately authorised Openmap.vn forward-geocoding account. Use it only if the account permits storing results for this project. It reads `OPENMAP_GEOCODING_KEY` from the environment and optionally `GEOCODING_INTERVAL_SECONDS` for the account's allowed cadence. Run `python quality/scripts/geocode.py` after providing that credential through the local environment. The script queries catalogue rows with a source address and no coordinate, resumes completed ID/address pairs and stops on provider or transport errors. It writes the returned coordinates, source, timestamp, hit count, label, confidence when present and spatial checks to `geocoding_review.csv`. Multiple hits, no hits, boundary conflicts and single unverified address matches remain in that file. Review the actual premises and evidence before promoting any point. The optional client has not undergone a live credentialed test. [API response contract](https://docs.openmap.vn/docs/rest-apis/forward-geocode/)

## Migration and verification

- **QGIS.** The two legacy business GeoPackages use the existing `quang_ninh_companies` layer name. The QGIS project can retain its styling and joins. The canonical file adds full evidence attributes. Use the delimited-text importer with X = longitude and Y = latitude only for the site CSV. Load the enterprise CSV as a nonspatial table.
- **Web.** The compatibility layer keeps `company_name`, `company_id`, `site_id`, `raw_address`, `industry`, `record_scope` and long-form status values. It also exposes `verification_level`, `location_type` and `enterprise_id`. The app's matched filter counts Levels A and B. Mapping-only C uses the existing OSM or Overture style. Read `quality/business_locations.*` for the A/B/C status directly. Resolve older IDs through `source_links.csv`. The build accepts the actual set of distinct sites.
- **Analysis.** Count sites for geographic analysis and unique entity IDs for documented operators. Use `industry_group` for cross-provider summaries. Keep lower-confidence evidence, recent operation and legal registration as separate concepts. Review the overlap file before combining POI and site counts.
- **Checks.** `tools/verify_data.py` reopens every canonical row, both legacy GeoPackages and all six data sources referenced by the QGIS project. Its optional V6 ZIP argument checks original raw and non-business files. `tools/verify_v6.py` checks the offline bundle, HTML structure and road-input hashes. The Node test exercises the offline dashboard, filters, exports, comparisons and a mock map SDK. Native QGIS rendering and live WeMap authentication were unavailable in the delivery environment. To run the native project check in a QGIS-enabled Python shell, use `python tools/verify.py GIS`.
