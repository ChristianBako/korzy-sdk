# Recipe 05: Provenance, Coverage & Missing-Data Verification

The most common failure mode for geospatial AI agents is treating "no records returned" as "no hazard exists" or citing stale facts without a date. Korzy's response schema is designed to prevent both.

## Step 1 — Discover Available Layers & Freshness (`list_layers`, Free)

Before spending credits, an agent can inspect every layer's exact `id`, `relations`, `coverage` class (`national`, `partial`, `states`), `near` defaults/limits, typed `fields`, and live `as_of` date:

```json
{
  "tool": "list_layers",
  "arguments": {}
}
```

## Step 2 — Interpret `at`, `near`, and `coverage` Correctly

| What Korzy returns | Meaning | Credits | How the agent should report it |
|---|---|---|---|
| `at.protected_areas: []` or `near.superfund_sites.items: []` | Checked a `national` layer (or `parcel`) and found nothing there | Charged | **"Confirmed none within the search area (as of `<date>`)."** |
| `coverage.wetlands.status === "unknown"` | Layer has `partial` or `states` coverage and found no feature here | Charged | **"Unmapped / unknown — do NOT claim no wetlands exist."** |
| `coverage.fiber_routes.status === "not_covered"` | Layer has no data for this state/region | **Refunded** | **"Outside dataset coverage (refunded)."** |
| `coverage.<layer>.status === "unavailable"` | Transient read error or timeout for that layer | **Refunded** | **"Layer temporarily unavailable (refunded); retry if needed."** |

## Step 3 — Always Cite Record IDs and `as_of` Dates

Every feature in `at` and `near` carries:
- `id`: `<layer>:<record id>` (can be passed directly to `get_record` for verification)
- `as_of`: exact date of the underlying source record
- Top-level `request_id`: unique trace ID for auditability and support tickets

## Step 4 — Report Missing or Stale Records (`support_request`, Free)

If a user spots a county zoning change or missing parcel boundary, the agent can file a structured ticket directly with `request_id` context at zero credit cost:

```json
{
  "tool": "support_request",
  "arguments": {
    "type": "data",
    "message": "Parcel zoning recently rezoned from R-10 to PD-C by city council ordinance.",
    "context": {
      "request_id": "52b959c1-7698-4e06-b375-6c993945efdb",
      "korzy_id": "37183-676db8ae68362b7a3685",
      "endpoint": "/v1/lookup"
    }
  }
}
```
