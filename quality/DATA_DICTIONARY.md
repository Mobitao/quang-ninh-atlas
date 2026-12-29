# Data dictionary

**One row in business_locations represents one accepted mapped site. One row in enterprises represents one documented legal entity.** The CSV, GeoJSON and GeoPackage business-location exports carry the same attributes. Text is UTF-8. JSON and GeoPackage encode missing values as null. CSV uses empty cells. Import identifiers as text to retain leading zeros.

| Fields | Meaning |
|---|---|
| `record_id` | Stable site key. OSM uses object type plus ID. Overture uses its Places ID. A merged source retains a crosswalk to its surviving site. |
| `business_name`, `business_name_raw` | Display name with Vietnamese Unicode NFC, normalized spaces and surrounding separators, and the input name. Matching additionally ignores case, accents and punctuation. Legal and branch terms are retained. |
| `longitude`, `latitude`, geometry | EPSG:4326 longitude first. These exactly match the point geometry. An area-derived representative point can fall well away from the entrance. |
| `ward_code`, `ward_name` | Project administrative code and label from a unique strict polygon interior. Includes wards, communes and special zones. |
| `source_dataset`, `source_record_id`, `source_url` | Primary mapping source, its native ID and access URL. Use the ID and release to find an Overture observation in the frozen NDJSON. OSM IDs include node, way or relation. |
| `verification_status` | A = documented registered operator linked to this site. B = identity and location corroborated at the precision described in the evidence. C = mapped named site. D = uncertain candidate in the review CSV. |
| `industry_group`, `industry`, `category`, `subcategory`, `industry_raw` | Harmonized V6 sector group, assigned industry, source category or V6 fallback, more specific tag if available, and source or legacy industry value. These describe the site and are independent of registered business-activity codes. |
| `address`, `address_raw`, `address_detail` | Cleaned source address, input text and its granularity. A generated spatial-join address becomes null in the clean field. Source freeform can be imprecise. Locality-only values are explicitly labelled. |
| `location_type` | Named business location, operating facility, branch or headquarters. A head office needs explicit wording, a branch needs a branch designation, and a brand alone supports a named site. Registered enterprise is used at entity grain and uncertain candidate in review. |
| `collected_at`, `source_release`, `source_updated_at` | Date the mapping source was acquired, pinned release, latest primary-provider update timestamp where supplied. None independently establishes the last date of operation. |
| `coordinate_method`, `position_type` | Origin of the point and its source or V6 role. Operations use OSM nodes, points on surface and native Overture points. |
| `source_confidence`, `source_details` | Nullable source existence score and serialized Overture provider records, including licenses, IDs and update times. Independent evidence may support a lower-confidence source point. |
| `tax_code`, `tax_code_raw` | Format-checked 10-digit number with optional three-digit unit suffix, and original legacy value. Format validation alone does not establish registration. Blank values are valid. |
| `legal_company_name`, `enterprise_id`, `registry_source`, `evidence_date` | Documentary legal name, entity join key, filing URL and date or year. A site can name an operator without identifying a headquarters. A B record may carry an evidence date for non-registry corroboration. |
| `supplementary_source`, `supplementary_id`, `notes` | Supporting URL(s), reference or linked observation, and limitations. Some old source fields contain multiple URLs separated by a vertical bar. |
| `legal_status`, `operating_status`, `website` | Legal status when separately evidenced, provider-supplied operating flag and source-listed website. Unknown status stays blank. Website ownership and availability were not tested. |
| `legacy_company_id`, `legacy_status`, `legacy_scope` | Original V6 identifiers and interpretation where available. These fields support comparison with earlier reports. |

## Other tables

- `enterprises.csv` carries one row per evidenced operator, with `linked_location_ids` separated by vertical bars. Entity geometry and ward fields remain empty unless a registered location has its own evidence. Join to sites for facility mapping.
- `unresolved_records.csv` holds D observations, reasons, source coordinates where available and possible related IDs. A proposed ward in a boundary-conflict row comes from the detailed polygon. `rejected_records.csv` records exclusions from the collection scope.
- `source_links.csv` accounts for repeat input observations or supporting catalogue rows. Exact OSM IDs also link a repeated POI observation to the original site observation when that site is held in review.
- `duplicate_candidates.csv` records both point IDs, approximate local distance in metres, detection method and disposition. IDs of merged observations remain resolvable in the snapshot and crosswalk.
- `poi_overlap.csv` links accepted business sites to typed OSM POI URLs. The original POI layer keeps its analytical role. `ward_coverage.csv` includes all 54 units with before and after counts.
- `data_quality_report.json` records separate counts for observations, merged or linked inputs, accepted sites, reviewed candidates, exclusions and supporting documents. The zero-attempt geocoding success rate is null.
